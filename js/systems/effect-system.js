import { STATUS_REGISTRY } from '../data/status-effects.js';
import { Enemy } from '../entities/enemy.js';

export const EffectSystem = {
    /**
     * Apply an effect definition to a target
     * @param {Object} effect - The effect definition from ITEM_MASTER
     * @param {Entity} target - The entity applying the effect to
     * @param {Item} item - The item being used (optional, for context)
     * @param {Game} game - The game instance (required for map/spawn effects)
     * @returns {string|null} - Log message result
     */
    apply(effect, target, item, game) {
        if (!effect) return null;

        switch (effect.type) {
            case 'heal':
                return this.applyHeal(effect, target);
            case 'damage':
                return this.applyDamage(effect, target, item);
            case 'status':
                return this.applyStatus(effect, target);
            case 'remove_status':
                return this.applyRemoveStatus(effect, target);
            case 'teleport':
                return this.applyTeleport(effect, target, game);
            case 'summon':
                return this.applySummon(effect, target, game);
            case 'rust':
                return this.applyRust(effect, target);
            case 'pleasure':
                return this.applyPleasure(effect, target, game);
            case 'vision':
                // Increase base vision range
                if (target.baseVisionRange !== undefined) {
                    target.baseVisionRange += effect.amount;
                    target.recalculateStats(); // Apply to current visionRange

                    if (target === game.player) {
                        game.log("目が良くなった気がする！");
                    }
                    return null;
                }
            case 'scent':
                return this.applyScent(effect, target, game);
            case 'levelup':
                return this.applyLevelUp(effect, target, game);
            default:
                console.warn(`Unknown effect type: ${effect.type}`);
                return null;
        }
    },

    /**
     * Handle Scent (Trap)
     */
    applyScent(effect, target, game) {
        const amount = effect.amount || 5;
        // Only works if target has scent property/method
        if (typeof target.modifyScent === 'function') {
            target.modifyScent(amount);
            return '強烈な匂いがこびりついた！';
        } else if (target.scent !== undefined) {
            target.scent += amount;
            return '強烈な匂いがこびりついた！';
        }
        return null;
    },

    /**
     * Handle Rust (Trap)
     * Degrades equipment enhancement
     */
    applyRust(effect, target) {
        if (!target.equipment) return 'しかし何も起こらなかった。';

        // Find valid equipment (weapon, armor)
        const candidates = [];
        if (target.equipment.weapon && target.equipment.weapon.enhanceLevel > -99) candidates.push(target.equipment.weapon);
        if (target.equipment.armor && target.equipment.armor.enhanceLevel > -99) candidates.push(target.equipment.armor);

        if (candidates.length === 0) return 'しかし何も起こらなかった。';

        // Select random equipment
        const item = candidates[Math.floor(Math.random() * candidates.length)];
        const amount = effect.amount || 1;
        item.enhanceLevel -= amount;

        if (typeof target.recalculateStats === 'function') target.recalculateStats();

        return `${item.name}がサビてしまった！（強化値 -${amount}）`;
    },

    /**
     * Handle Pleasure (Trap)
     */
    applyPleasure(effect, target, game) {
        const amount = effect.amount || 10;

        if (typeof target.increasePleasure === 'function') {
            // Player: Increase pleasure
            const msg = target.increasePleasure(amount);
            if (msg === 'gameover') {
                game.triggerGameOver('climax', { name: "快楽の罠" });
                return '絶頂してしまった...';
            }
            return '体が熱くなった...';
        } else if (typeof target.reducePleasure === 'function') {
            // Enemy: Reduce pleasure (Damage/Stun)
            const result = target.reducePleasure(amount);
            if (result === 'climax') {
                target.triggerClimaxDefeat(game);
                return `${target.name}は絶頂した！`;
            } else if (result === 'stunned') {
                return `${target.name}は恍惚としている...`;
            }
            return `${target.name}は身をよじった。`;
        }
        return null;
    },

    /**
     * Handle Level Up (Trap/Item)
     */
    applyLevelUp(effect, target, game) {
        if (typeof target.levelUp === 'function') {
            return target.levelUp();
        }
        return 'しかし何も起こらなかった。';
    },

    /**
    * Handle Summon (Trap)
    */
    applySummon(effect, target, game) {
        const room = game.dungeon.getRoomAt(target.x, target.y);
        // Can only summon inside a room
        if (!room) return 'しかし何も現れなかった。';

        const count = effect.count || 1;
        let spawned = 0;

        for (let i = 0; i < count; i++) {
            const pos = room.getRandomPosition();
            const tile = game.dungeon.tiles[pos.y][pos.x];

            // Check if tile is empty force spawn
            if (tile.type === 'floor' && !tile.entity) {
                const enemyType = game.dungeon.selectEnemyType();
                const enemy = new Enemy(pos.x, pos.y, enemyType, 'active');
                enemy.spawnRoomId = room.id;
                game.turnManager.addEntity(enemy);
                tile.entity = enemy;
                spawned++;
            }
        }

        return spawned > 0 ? 'モンスターが召喚された！' : 'しかし何も現れなかった。';
    },

    /**
     * Handle Teleport (Trap)
     */
    applyTeleport(effect, target, game) {
        const dungeon = game.dungeon;
        let attempts = 0;

        // Try to find a random floor tile
        while (attempts < 50) {
            const x = Math.floor(Math.random() * dungeon.width);
            const y = Math.floor(Math.random() * dungeon.height);
            const tile = dungeon.tiles[y][x];

            // Must be floor, no entity, no item, no trap
            if (tile.type === 'floor' && !tile.entity && !tile.item && !tile.trap) {
                // Remove from old tile
                const oldTile = dungeon.tiles[target.y][target.x];
                if (oldTile.entity === target) {
                    oldTile.entity = null;
                }

                // Update position
                target.x = x;
                target.y = y;

                // Place on new tile
                tile.entity = target;

                // Update camera if player
                if (target === game.player) {
                    game.renderer.centerCamera();
                    game.updateFOV();
                }

                return 'どこかへ転送された！';
            }
            attempts++;
        }
        return '転送に失敗した。';
    },

    /**
     * Handle HP Recovery
     */
    applyHeal(effect, target) {
        // Validation: If already full HP
        if (target.hp >= target.maxHp) {
            return 'HPは満タンだ。';
        }

        const oldHp = target.hp;
        const amount = effect.amount || 0;

        target.hp = Math.min(target.maxHp, target.hp + amount);
        const healed = target.hp - oldHp;

        return `HPが${healed}回復した。`;
    },

    /**
     * Handle Status Application
     */
    applyStatus(effect, target) {
        const statusId = effect.id;
        const duration = effect.duration || 5;

        // Apply to entity
        target.applyStatus(statusId, duration);

        // Generate log message
        // Try to get message from registry or default
        const regDef = STATUS_REGISTRY[statusId];
        if (regDef && regDef.onApplyMessage) {
            return regDef.onApplyMessage(target);
        }

        // Generic fallback if not defined in registry yet
        const statusName = regDef ? regDef.name : statusId;
        const name = target.isPlayer ? '' : target.name + 'は';
        return `${name}${statusName}になった！`;
        // Note: This fallback might need adjustment to match EXACT existing logs if any exist.
        // For Potion rework, we don't have existing status items yet, so this is forward-compatible.
    },

    /**
     * Handle Status Removal
     */
    applyRemoveStatus(effect, target) {
        const statusId = effect.id;
        if (target.hasStatus(statusId)) {
            target.removeStatus(statusId);

            // Log is usually handled by entity.removeStatus -> registry.onRemove
            // But if we want an explicit "Used item to cure" message:
            const regDef = STATUS_REGISTRY[statusId];
            const statusName = regDef ? regDef.name : statusId;
            return `${statusName}が治った。`;
        }
        return '何も起こらなかった。';
    },

    /**
     * Handle Damage
     */
    applyDamage(effect, target, source) {
        const amount = effect.amount || 0;
        if (amount <= 0) return null;

        // Use entity's takeDamage method
        // source is the item or user passed to apply()
        const actualDamage = target.takeDamage(amount, source);

        return `${target.name}に${actualDamage}のダメージ！`;
    }
};

