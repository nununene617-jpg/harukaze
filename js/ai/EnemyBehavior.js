/**
 * EnemyBehavior.js
 * Base class for all enemy behaviors.
 * Enemies delegate their turn logic to a Behavior instance.
 */
export class EnemyBehavior {
    constructor() {
        this.name = 'base';
    }

    /**
     * Determines the enemy's action for the current turn.
     * @param {Enemy} enemy - The enemy entity
     * @param {Game} game - The game instance
     * @returns {Object} Action object (e.g., { type: 'move', dx: 1, dy: 0 } or { type: 'attack' })
     */
    getAction(enemy, game) {
        // Default behavior: do nothing
        return { type: 'wait' };
    }
}
