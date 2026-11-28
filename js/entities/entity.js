import { STATUS_REGISTRY } from '../data/status-effects.js';

export class Entity {
    constructor(x, y, name, color) {
        this.x = x;
        this.y = y;
        this.name = name;
        this.color = color;
        this.dead = false;

        // Common stats
        this.maxHp = 10;
        this.hp = 10;
        this.atk = 1;
        this.def = 0;

        this.direction = { x: 0, y: 1 }; // Default facing South
        this.attackRange = 1;

        // Animation properties
        this.prevX = x;
        this.prevY = y;
        this.moveProgress = 1.0; // 0.0 to 1.0, where 1.0 means animation complete
        this.moveSpeed = 0.15; // How much progress to add per frame (higher = faster)

        // Status effects management
        // Map<statusName, { duration, data }>
        // duration: 0 = permanent until removed, >0 = turns remaining
        this.statusEffects = new Map();
    }

    /**
     * Get the interpolated render position for smooth movement animation
     * @returns {{x: number, y: number}}
     */
    getRenderPosition() {
        if (this.moveProgress >= 1.0) {
            return { x: this.x, y: this.y };
        }

        // Linear interpolation (lerp)
        const renderX = this.prevX + (this.x - this.prevX) * this.moveProgress;
        const renderY = this.prevY + (this.y - this.prevY) * this.moveProgress;

        return { x: renderX, y: renderY };
    }

    /**
     * Start a movement animation
     * @param {number} newX - New X position
     * @param {number} newY - New Y position
     */
    startMove(newX, newY) {
        // Use current render position as the starting point
        // This ensures smooth transitions even if animation was interrupted
        const currentRenderPos = this.getRenderPosition();
        this.prevX = currentRenderPos.x;
        this.prevY = currentRenderPos.y;
        this.x = newX;
        this.y = newY;
        this.moveProgress = 0.0;
    }

    /**
     * Update animation progress
     * @param {number} deltaTime - Time since last update (in ms)
     */
    updateAnimation(deltaTime) {
        if (this.moveProgress < 1.0) {
            this.moveProgress += this.moveSpeed;
            if (this.moveProgress > 1.0) {
                this.moveProgress = 1.0;
            }
        }
    }


    takeDamage(amount, source) {
        const damage = Math.max(1, Math.floor(amount - this.def));
        this.hp -= damage;

        // Trigger onTakeDamage for all active statuses
        if (this.statusEffects) {
            for (const [statusId, status] of this.statusEffects) {
                const def = STATUS_REGISTRY[statusId];
                if (def && def.onTakeDamage) {
                    def.onTakeDamage(this, amount, source, null); // Game instance not available here directly, might need to pass it or null
                }
            }
        }

        if (this.hp <= 0) {
            this.hp = 0;
            this.dead = true;
        }
        return damage;
    }

    /**
     * Get current attack power with status effects applied
     * @returns {number}
     */
    getAttack() {
        let atk = this.atk;

        // Apply Status Effect modifiers
        if (this.statusEffects) {
            for (const [statusId, status] of this.statusEffects) {
                const def = STATUS_REGISTRY[statusId];
                if (def && def.modifyStat) {
                    atk = def.modifyStat('atk', atk, this);
                }
            }
        }

        return atk;
    }

    setPosition(x, y) {
        this.x = x;
        this.y = y;
    }

    // ========================================
    // Status Effects System
    // ========================================

    /**
     * Apply a status effect
     * @param {string} statusName - Name of status ('paralysis', 'poison', etc.)
     * @param {number} duration - Duration in turns (0 = permanent until removed)
     * @param {Object} data - Additional data (optional)
     */
    applyStatus(statusName, duration = 0, data = {}) {
        this.statusEffects.set(statusName, {
            duration: duration,
            data: data
        });
    }

    /**
     * Remove a status effect
     * @param {string} statusName - Name of status to remove
     */
    removeStatus(statusName) {
        this.statusEffects.delete(statusName);
    }

    /**
     * Cure a status effect (alias for removeStatus)
     * @param {string} statusName
     */
    cureStatus(statusName) {
        this.removeStatus(statusName);
    }

    /**
     * Check if entity has a specific status
     * @param {string} statusName
     * @returns {boolean}
     */
    hasStatus(statusName) {
        // Safety check: ensure statusEffects is a Map
        if (!(this.statusEffects instanceof Map)) {
            this.statusEffects = new Map();
            return false;
        }
        return this.statusEffects.has(statusName);
    }

    /**
     * Get status effect data
     * @param {string} statusName
     * @returns {Object|null}
     */
    getStatus(statusName) {
        return this.statusEffects.get(statusName) || null;
    }

    /**
     * Get list of active status effect names
     * @returns {Array<string>}
     */
    getActiveStatuses() {
        if (!(this.statusEffects instanceof Map)) {
            return [];
        }
        return Array.from(this.statusEffects.keys());
    }

    /**
     * Update status durations (called each turn)
     * @param {Game} game - Game instance for callbacks
     * @returns {Array<string>} - Expired status names
     */
    tickStatusEffects(game) {
        const expired = [];
        for (const [statusName, status] of this.statusEffects) {
            if (status.duration > 0) {
                status.duration--;
                if (status.duration === 0) {
                    this.removeStatus(statusName);

                    // Trigger onRemove hook
                    const def = STATUS_REGISTRY[statusName];
                    if (def && def.onRemove && game) {
                        def.onRemove(this, game);
                    }

                    expired.push(statusName);
                }
            }
        }
        return expired;
    }

    /**
     * Check if entity can act this turn
     * @param {Game} game
     * @returns {Object} { canAct: boolean, message: string }
     */
    canAct(game) {
        for (const [statusName, status] of this.statusEffects) {
            const def = STATUS_REGISTRY[statusName];
            if (def && def.onTurnStart) {
                const result = def.onTurnStart(this, game);
                if (result && result.canAct === false) {
                    return result;
                }
            }
        }
        return { canAct: true };
    }

    // ========================================
    // Convenience Methods for Specific Statuses
    // ========================================

    /**
     * Check if paralyzed
     * @returns {boolean}
     */
    isParalyzed() {
        return this.hasStatus('paralysis');
    }

    /**
     * Check if poisoned
     * @returns {boolean}
     */
    isPoisoned() {
        return this.hasStatus('poison');
    }

    /**
     * Apply paralysis (permanent until damage)
     */
    applyParalysis() {
        this.applyStatus('paralysis', 0);  // 0 = until removed
    }

    /**
     * Apply poison
     * @param {number} turns - Duration (default: 5)
     */
    applyPoison(turns = 5) {
        const existing = this.getStatus('poison');
        const newDuration = existing ? Math.max(existing.duration, turns) : turns;
        this.applyStatus('poison', newDuration);
    }

    /**
     * Remove paralysis
     */
    removeParalysis() {
        this.removeStatus('paralysis');
    }
}
