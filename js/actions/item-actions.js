
import { InkManager } from '../systems/ink-manager.js';
import { getMessage } from '../data/message-config.js';

export class UseItemAction {
    static async execute(actor, action, game, turnManager) {
        const item = action.item;

        // 1. Validation
        if (!item || typeof item.use !== 'function') {
            if (actor === game.player) {
                game.log(item ? getMessage('ACTION.USE_FAIL', { item: item.name }) : getMessage('ACTION.ITEM_NOT_FOUND'));
            }
            return false;
        }

        // 2. Execution
        const msg = item.use(actor, game);
        if (actor === game.player) {
            game.log(msg);
        }
        actor.removeItem(item);

        return true;
    }
}

export class EquipItemAction {
    static async execute(actor, action, game, turnManager) {
        const item = action.item;

        // 1. Validation
        if (!item) {
            if (actor === game.player) game.log(getMessage('ACTION.ITEM_NOT_FOUND'));
            return false;
        }
        if (typeof actor.equipItem !== 'function') return false;

        // 2. Execution
        const msg = actor.equipItem(item);
        if (actor === game.player) game.log(msg);
        game.updateUI();

        return true;
    }
}

export class UnequipItemAction {
    static async execute(actor, action, game, turnManager) {
        const slot = action.equipSlot || action.slot;

        // 1. Validation
        if (!slot) {
            if (actor === game.player) game.log(getMessage('ACTION.SLOT_MISSING'));
            return false;
        }
        if (typeof actor.unequip !== 'function') return false;

        // 2. Execution
        const msg = actor.unequip(slot);
        if (actor === game.player) game.log(msg);
        game.updateUI();

        return true;
    }
}

export class ThrowItemAction {
    static async execute(actor, action, game, turnManager) {
        const item = action.item;
        const tx = actor.x;
        const ty = actor.y;
        const dx = actor.direction.x;
        const dy = actor.direction.y;

        actor.removeItem(item);

        // Shop Check: Throwing unpaid item
        if (actor === game.player) {
            turnManager.checkShopkeeperRelease();
        }

        game.log(getMessage('ACTION.THROW', { actor: actor.name, item: item.name }));

        let cx = tx;
        let cy = ty;
        let hit = false;
        const THROW_RANGE = 7;

        // 1. Fly Loop
        for (let i = 0; i < THROW_RANGE; i++) {
            const nx = cx + dx;
            const ny = cy + dy;

            // Out of bounds check
            if (nx < 0 || nx >= game.dungeon.width || ny < 0 || ny >= game.dungeon.height) break;

            const tile = game.dungeon.tiles[ny][nx];

            // Hit Wall
            if (tile.type === 'wall') {
                this.handleWallHit(cx, cy, item, game);
                hit = true;
                break;
            }

            // Hit Entity
            if (tile.entity && tile.entity !== actor) {
                this.handleEntityHit(tile.entity, item, actor, game, turnManager);
                hit = true;
                break;
            }

            cx = nx;
            cy = ny;
            game.addEffect(cx, cy, 'slash'); // Trail effect
        }

        // 2. Drop if no hit
        if (!hit) {
            this.handleDrop(cx, cy, item, game);
        }

        game.updateFOV(); // Update minimap immediately

        return true;
    }

    // --- Sub-methods ---

    static handleWallHit(px, py, item, game) {
        game.log(getMessage('ACTION.THROW_HIT_WALL'));
        // Fallback to previous tile
        const fallTile = game.dungeon.tiles[py][px];

        if (!fallTile.item && !fallTile.trap && fallTile.type !== 'stairs') {
            fallTile.item = item;
            game.log(getMessage('ACTION.ITEM_DROP', { item: item.name }));
        } else {
            // Search nearby
            const emptyPos = game.dungeon.findNearestEmptyTile(px, py, 5);
            if (emptyPos) {
                game.dungeon.tiles[emptyPos.y][emptyPos.x].item = item;
                game.log(getMessage('ACTION.ITEM_ROLL', { item: item.name }));
            } else {
                game.log(getMessage('ACTION.ITEM_VANISH', { item: item.name }));
            }
        }
    }

    static handleEntityHit(target, item, attacker, game, turnManager) {
        game.log(getMessage('ACTION.THROW_HIT', { target: target.name }));

        if (item.type === 'potion' && typeof item.use === 'function') {
            // Potion Effect
            const msg = item.use(target, game);
            game.log(msg);
        } else if (item.type === 'food' && typeof item.use === 'function') {
            // Food Effect
            const msg = item.use(target, game);
            game.log(msg);
        } else {
            // Damage Calculation
            // Equipment deals more damage? Logic from original TurnManager:
            // "Weapon/Armor/Ring: thrower.atk + item.atk"
            // "Others: 1 damage"
            let damage = 1;

            if (['weapon', 'armor', 'ring'].includes(item.type)) {
                const throwerAtk = attacker.atk || 1;
                const itemAtkBonus = (item.bonuses && item.bonuses.atk) ? item.bonuses.atk : 0;
                damage = throwerAtk + itemAtkBonus;
            }

            game.log(getMessage('ACTION.THROW_HIT_DAMAGE', { actor: attacker.name, item: item.name, target: target.name }));
            const dealtDamage = target.takeDamage(damage, attacker);
            game.log(getMessage('COMBAT.HIT', { target: target.name, damage: dealtDamage }));

            // Reduce Pleasure (Player)
            if (attacker === game.player && attacker.pleasure > 0) {
                const pleasureReduction = Math.max(0.5, attacker.pleasure * 0.005);
                attacker.pleasure = Math.max(0, attacker.pleasure - pleasureReduction);
            }
        }

        // Wake up
        if (target !== game.player && typeof target.wakeUp === 'function') {
            target.wakeUp();
        }

        // Check Death
        if (target.dead) {
            this.handleDeath(target, attacker, game, turnManager);
        }
    }

    static handleDeath(target, attacker, game, turnManager) {
        game.log(getMessage('COMBAT.DEFEAT', { target: target.name }));
        game.dungeon.tiles[target.y][target.x].entity = null;

        if (attacker === game.player) {
            InkManager.onEnemyKilled(game.player);
            const expGained = target.expValue || 0;
            game.log(getMessage('COMBAT.EXP_GAIN', { exp: expGained }));

            const lvlUpMsg = game.player.gainExp(expGained);
            if (lvlUpMsg) game.log(lvlUpMsg);

            // Drop Kotonoha
            const kotonoha = turnManager.tryDropKotonoha('physical');
            if (kotonoha) {
                if (game.player.addKotonoha(kotonoha.id)) {
                    game.log(getMessage('ITEM.PICKUP', { item: `コトノハ「${kotonoha.displayName}」` }));
                } else {
                    game.log(getMessage('SKILL.KOTONOHA_FULL', { name: kotonoha.displayName }));
                }
            }
            game.updateUI();
        }
    }

    static handleDrop(x, y, item, game) {
        const landTile = game.dungeon.tiles[y][x];

        if (landTile.type === 'wall') {
            game.log(getMessage('ACTION.ITEM_VANISH_SIMPLE', { item: item.name }));
        } else if (!landTile.item && !landTile.trap && landTile.type !== 'stairs') {
            landTile.item = item;
            game.log(getMessage('ACTION.ITEM_DROP', { item: item.name }));
        } else {
            const emptyPos = game.dungeon.findNearestEmptyTile(x, y, 5);
            if (emptyPos) {
                game.dungeon.tiles[emptyPos.y][emptyPos.x].item = item;
                game.log(getMessage('ACTION.ITEM_ROLL', { item: item.name }));
            } else {
                game.log(getMessage('ACTION.ITEM_VANISH', { item: item.name }));
            }
        }
    }
}

export class DropItemAction {
    static async execute(actor, action, game, turnManager) {
        const tile = game.dungeon.tiles[actor.y][actor.x];

        // 1. Validation
        if (tile.item) {
            game.log(getMessage('ACTION.FOOT_DROP_FAIL'));
            return false;
        }

        // 2. Execution
        tile.item = action.item;
        actor.removeItem(action.item);
        game.log(getMessage('ACTION.FOOT_DROP', { item: action.item.name }));

        // 3. Post-Process (Shop Logic)
        if (actor === game.player) {
            this.handlePlayerDrop(actor, action.item, game, turnManager);
        }

        game.updateFOV(); // Update minimap immediately

        return true;
    }

    static handlePlayerDrop(actor, item, game, turnManager) {
        const room = game.dungeon.getRoomAt(actor.x, actor.y);

        // Shop Check
        if (room && room.type === 'shop') {
            if (item.isUnpaid) {
                turnManager.checkShopkeeperRelease();
            }
        } else {
            // Outside shop
            turnManager.checkShopkeeperRelease();
        }
    }
}
