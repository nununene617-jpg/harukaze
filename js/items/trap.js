import { TRAP_MASTER } from '../data/trap-master.js';
import { EffectSystem } from '../systems/effect-system.js';

/**
 * Trap class - represents various types of traps in the dungeon
 */
export class Trap {
    constructor(type) {
        this.type = type; // 'spike', 'teleport', 'sleep', 'pleasure', 'summon', 'rust'
        this.discovered = false; // Whether the trap has been seen/stepped on

        const data = TRAP_MASTER[type];
        if (data) {
            this.name = data.name;
            this.description = data.description;
            this.color = data.color || '#fff';
            this.effects = data.effects || [];
            this.logMessage = data.message || '{target}は罠を踏んだ。';
        } else {
            console.error(`Trap data not found for type: ${type}`);
            this.name = '未知の罠';
            this.description = '詳細不明';
            this.color = '#fff';
            this.effects = [];
            this.logMessage = '未知の罠を踏んだ。';
        }

        this.durability = Math.floor(Math.random() * 3) + 1; // 1-3 uses before breaking
        this.maxDurability = this.durability;
    }

    /**
     * Trigger the trap effect on an entity
     * @param {Entity} entity - The entity that triggered the trap
     * @param {Game} game - The game instance
     * @returns {Object} - Object with message and shouldRemove flag
     */
    trigger(entity, game) {
        this.discovered = true; // Mark as discovered once triggered
        this.durability--; // Reduce durability

        let fullMessage = '';

        // 1. Log generic message (e.g., "stepped on trap")
        const baseMsg = this.logMessage.replace('{target}', entity === game.player ? 'あなた' : entity.name);
        fullMessage += baseMsg;

        // 2. Apply all effects
        if (this.effects) {
            for (const effect of this.effects) {
                const resultMsg = EffectSystem.apply(effect, entity, this, game);
                if (resultMsg) {
                    fullMessage += ' ' + resultMsg;
                }
            }
        }

        // 3. Check if trap should be removed
        const shouldRemove = this.durability <= 0;
        if (shouldRemove) {
            fullMessage += ' 罠は壊れた。';
        }

        // 4. Visual effects matches (backward compatibility / additional polish)
        if (this.type === 'spike') {
            game.addEffect(entity.x, entity.y, 'damage'); // Reuse 'damage' visual or specific 'explosion'
        }

        return { message: fullMessage, shouldRemove };
    }
}
