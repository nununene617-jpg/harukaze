
export class ActionManager {
    constructor(game, turnManager) {
        this.game = game;
        this.turnManager = turnManager;
        this.actions = new Map();
    }

    register(type, actionHandler) {
        this.actions.set(type, actionHandler);
    }

    async process(actor, action) {
        if (!action) return false;

        const handler = this.actions.get(action.type);
        if (!handler) {
            console.warn(`No handler registered for action type: ${action.type}`);
            return false;
        }

        return await handler.execute(actor, action, this.game, this.turnManager);
    }
}
