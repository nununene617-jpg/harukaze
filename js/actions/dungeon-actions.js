
import { getMessage } from '../data/message-config.js';

export class DescendAction {
    static async execute(actor, action, game, turnManager) {
        const tile = game.dungeon.tiles[actor.y][actor.x];
        if (tile.type === 'stairs') {
            if (actor === game.player) {
                // Trigger Event Window confirmation
                if (game.startStairsConfirm) {
                    game.startStairsConfirm();
                } else {
                    console.error("game.startStairsConfirm not found");
                }
                return false; // Pause turn for confirmation
            } else {
                // Enemies descending? (Not implemented)
                return false;
            }
        } else {
            if (actor === game.player) {
                game.log(getMessage('DUNGEON.NO_STAIRS'));
            }
            return false;
        }
    }
}
