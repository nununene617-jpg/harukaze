
export class UseSkillAction {
    static async execute(actor, action, game, turnManager) {
        await turnManager.skillManager.execute(actor, action);
        return true;
    }
}
