/**
 * Base Action Class
 */
export class Action {
    constructor(game, turnManager) {
        this.game = game;
        this.turnManager = turnManager;
    }

    /**
     * Execute the action
     * @param {Entity} actor - The entity performing the action
     * @param {Object} action - Action parameters
     * @returns {Promise<boolean>} - True if action consumed a turn
     */
    async execute(actor, action) {
        return false;
    }
}
