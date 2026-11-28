

import { getMessage } from '../data/message-config.js';

export class SwapUpdatedFootAction {
    static async execute(actor, action, game, turnManager) {
        const tile = game.dungeon.tiles[actor.y][actor.x];
        const { inventoryIndex } = action;

        // 1. Validation
        if (!tile.item) {
            if (actor === game.player) game.log(getMessage('ACTION.FOOT_EMPTY'));
            return false;
        }

        const inventoryItem = actor.inventory[inventoryIndex];
        if (!inventoryItem) {
            if (actor === game.player) game.log(getMessage('ACTION.ITEM_NOT_FOUND'));
            return false;
        }

        const footItem = tile.item;

        // 2. Perform Swap
        actor.removeItem(inventoryItem);
        tile.item = inventoryItem;
        actor.addItem(footItem);

        game.log(getMessage('ACTION.SWAP', { item1: inventoryItem.name, item2: footItem.name }));

        // 3. Post-Process (Shop Logic)
        if (actor === game.player) {
            const room = game.dungeon.getRoomAt(actor.x, actor.y);
            if (room && room.type === 'shop') {
                this.handleShopSwap(room, footItem, game, turnManager);
            }
        }

        return true;
    }

    static handleShopSwap(room, footItem, game, turnManager) {
        // Check Pickup (Foot -> Inventory)
        if (footItem.isUnpaid) {
            const shopkeeper = turnManager.entities.find(e =>
                e.isShopkeeper && !e.dead && !e.isAngered &&
                e.spawnRoomId === game.dungeon.rooms.indexOf(room)
            );
            if (shopkeeper && !shopkeeper.isGuarding) {
                shopkeeper.isGuarding = true;
                game.log(getMessage('ACTION.SHOP_GUARD', { name: shopkeeper.name }));
            }
        }

        // Check Drop (Inventory -> Foot) and Release
        turnManager.checkShopkeeperRelease();
    }
}

export class UseFootItemAction {
    static async execute(actor, action, game, turnManager) {
        const item = action.item;

        // 1. Validation
        if (!item) {
            if (actor === game.player) game.log(getMessage('ACTION.ITEM_NOT_FOUND'));
            return false;
        }
        if (typeof item.use !== 'function') {
            if (actor === game.player) game.log(getMessage('ACTION.USE_FAIL', { item: item.name }));
            return false;
        }

        // 2. Execution
        const msg = item.use(actor);
        if (actor === game.player) game.log(msg);

        // Remove from tile
        const tile = game.dungeon.tiles[actor.y][actor.x];
        tile.item = null;

        return true;
    }
}

export class EquipFootItemAction {
    static async execute(actor, action, game, turnManager) {
        const item = action.item;

        // 1. Validation
        if (!item) {
            if (actor === game.player) game.log(getMessage('ACTION.ITEM_NOT_FOUND'));
            return false;
        }
        if (typeof actor.equipItem !== 'function') return false;

        // 2. Execution
        // Pick up temporarily
        actor.addItem(item);
        const tile = game.dungeon.tiles[actor.y][actor.x];
        tile.item = null;

        // Equip
        const msg = actor.equipItem(item);
        if (actor === game.player) game.log(msg);
        game.updateUI();

        return true;
    }
}

export class ThrowFootItemAction {
    static async execute(actor, action, game, turnManager) {
        const item = action.item;

        // 1. Validation
        if (!item) {
            if (actor === game.player) game.log(getMessage('ACTION.ITEM_NOT_FOUND'));
            return false;
        }

        // 2. Remove from tile
        const tile = game.dungeon.tiles[actor.y][actor.x];
        tile.item = null;

        // 3. Delegate to standard throw implementation
        // Note: Using TurnManager's throwItem? No, we moved it to ItemActions.ThrowItemAction.
        // We should use that, OR call TurnManager if we kept it as a delegate? 
        // Plan: TurnManager still has the delegate? Or we should use ThrowItemAction logic.
        // Since we moved logic to ThrowItemAction, we should probably instantiate/call shared logic.
        // However, ThrowItemAction.execute expects an action object.
        // Let's create a shared helper or just call ActionManager again?
        // Easiest: Call ActionManager with 'throw_item' action.

        // BUT: Actor doesn't HAVE the item in inventory. ThrowItemAction removes it from inventory.
        // MoveAction logic: "actor.removeItem(item)".
        // Here we already removed from tile. Actor doesn't have it.
        // We can't reuse ThrowItemAction directly if it assumes inventory removal.

        // Solution: Create a generic throw helper in a utility or duplicate logic?
        // Let's defer to TurnManager.throwItem if it still exists?
        // User asked to move logic. So TurnManager.throwItem is deprecated.
        // Let's import ThrowItemAction and use a static helper if possible, or duplicate for now.
        // Actually, ThrowItemAction code I wrote: "actor.removeItem(item)".
        // If we just add it to inventory first?

        // actor.addItem(item); // Add to inventory temporarily so ThrowItemAction can remove it?
        // No, 'addItem' might trigger pickup logic/logs.

        // Let's just create a shared static method in ThrowItemAction?
        // Or better: Just duplicate the throw loop logic here? It's cleaner to keep deps low.
        // Or: import ThrowItemAction and call a new static helper 'performThrow'.

        // For now, I will assume we can use the ActionManager to trigger a regular throw,
        // but since the item isn't in inventory, "removeItem" might fail/warn.
        // Correct approach: Refactor ThrowItemAction to separate "preparation" from "execution".

        // I'll leave a TODO or just copy the throw loop logic for robustness here,
        // tailored for foot items (no inventory removal).

        // ... Copied Throw Logic ...
        return this.performThrow(actor, item, game, turnManager);
    }

    static async performThrow(actor, item, game, turnManager) {
        // Basically same as ThrowItemAction but without removeItem
        const tx = actor.x;
        const ty = actor.y;
        const dx = actor.direction.x;
        const dy = actor.direction.y;

        game.log(getMessage('ACTION.THROW', { actor: actor.name, item: item.name }));

        let cx = tx;
        let cy = ty;
        let hit = false;
        const THROW_RANGE = 7;

        for (let i = 0; i < THROW_RANGE; i++) {
            const nx = cx + dx;
            const ny = cy + dy;

            if (nx < 0 || nx >= game.dungeon.width || ny < 0 || ny >= game.dungeon.height) break;

            const tile = game.dungeon.tiles[ny][nx];

            if (tile.type === 'wall') {
                // Import/Copy logic from ThrowItemAction? 
                // To avoid circular dependency or code duplication hell, I will just implement basic hit logic here.
                // In a real project, strict "ThrowSystem" would be better.
                game.log(getMessage('ACTION.THROW_HIT_WALL'));
                const fallTile = game.dungeon.tiles[cy][cx];
                if (!fallTile.item && !fallTile.trap && fallTile.type !== 'stairs') {
                    fallTile.item = item;
                    game.log(getMessage('ACTION.ITEM_DROP', { item: item.name }));
                } else {
                    const emptyPos = game.dungeon.findNearestEmptyTile(cx, cy, 5);
                    if (emptyPos) {
                        game.dungeon.tiles[emptyPos.y][emptyPos.x].item = item;
                        game.log(getMessage('ACTION.ITEM_ROLL', { item: item.name }));
                    } else {
                        game.log(getMessage('ACTION.ITEM_VANISH', { item: item.name }));
                    }
                }
                hit = true;
                break;
            }

            if (tile.entity && tile.entity !== actor) {
                // Entity Hit Logic
                if (item.type === 'potion' && item.use) {
                    game.log(item.use(tile.entity));
                } else {
                    let damage = 1;
                    if (['weapon', 'armor', 'ring'].includes(item.type)) {
                        damage = (actor.atk || 1) + ((item.bonuses && item.bonuses.atk) || 0);
                    }

                    game.log(getMessage('ACTION.THROW_HIT_DAMAGE', { actor: actor.name, item: item.name, target: tile.entity.name }));
                    const dealtDamage = tile.entity.takeDamage(damage, actor);
                    game.log(getMessage('COMBAT.HIT', { target: tile.entity.name, damage: dealtDamage }));

                    if (tile.entity.dead) {
                        game.dungeon.tiles[tile.entity.y][tile.entity.x].entity = null;
                        game.log(getMessage('COMBAT.DEFEAT', { target: tile.entity.name }));
                        // EXP logic...
                        if (actor === game.player) {
                            // Simplified for foot item throw
                            const exp = tile.entity.expValue || 0;
                            game.player.gainExp(exp);
                            game.updateUI();
                        }
                    }
                }
                hit = true;
                break;
            }

            cx = nx;
            cy = ny;
            game.addEffect(cx, cy, 'slash');
        }

        if (!hit) {
            const landTile = game.dungeon.tiles[cy][cx];
            if (!landTile.item && !landTile.trap && landTile.type !== 'stairs') {
                landTile.item = item;
                game.log(getMessage('ACTION.ITEM_DROP', { item: item.name }));
            } else {
                const emptyPos = game.dungeon.findNearestEmptyTile(cx, cy, 5);
                if (emptyPos) {
                    game.dungeon.tiles[emptyPos.y][emptyPos.x].item = item;
                    game.log(getMessage('ACTION.ITEM_ROLL', { item: item.name }));
                } else {
                    game.log(getMessage('ACTION.ITEM_VANISH', { item: item.name }));
                }
            }
        }

        game.updateFOV(); // Update minimap immediately

        return true;
    }
}
