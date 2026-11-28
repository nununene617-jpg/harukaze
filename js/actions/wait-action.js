
export class WaitAction {
    static async execute(actor, action, game, turnManager) {
        if (actor === game.player) game.log("その場で待機した。");
        return true;
    }
}

export class FaceAction {
    static async execute(actor, action, game, turnManager) {
        actor.direction = { x: action.dx, y: action.dy };
        return false;
    }
}
