
import { getMessage } from '../data/message-config.js';

export class PickupAction {
    static async execute(actor, action, game, turnManager) {
        const tile = game.dungeon.tiles[actor.y][actor.x];
        const item = tile.item;

        // 1. Validation
        if (!item) {
            if (actor === game.player) {
                game.log("足元にアイテムはない。");
            }
            return false;
        }

        // 2. Execution
        let success = false;

        if (item.type === 'money') {
            // Money
            if (actor === game.player) {
                actor.money += item.amount; // Assuming item.amount or value
                game.log(`${item.amount}文拾った。`);
                success = true;
            } else {
                // Enemies pick up money? Maybe they steal it.
                // For now, only player logic
                success = true;
            }
        } else {
            // Normal Item Check
            // Check if it's a shop item (unpaid) => Confirm first
            if (item.isUnpaid && actor === game.player) {
                // Trigger Confirmation State
                // Trigger Confirmation (Event Window)
                if (game.startShopPickupConfirm) {
                    game.startShopPickupConfirm(item);
                } else {
                    console.error("game.startShopPickupConfirm not found");
                }
                return false; // Valid action, but paused for confirmation
            }

            // Normal Pickup
            if (actor.addItem(item)) {
                if (actor === game.player) {
                    if (item.isUnpaid) {
                        // Logic for picking up unpaid item (after confirmation)
                        game.log(getMessage('ITEM.PICKUP', { item: item.name }));
                        game.log(`（商品 ${item.buyPrice}銭）`);
                        // Trigger Shop Guard
                        game.turnManager.shopSystem.checkTheft(actor);
                    } else {
                        game.log(getMessage('ITEM.PICKUP', { item: item.name }));
                    }
                }
                success = true;
            } else {
                if (actor === game.player) {
                    game.log(getMessage('ITEM.FULL_INVENTORY'));
                }
                return false;
            }
        }

        // 3. Post-Process
        if (success) {
            tile.item = null;
            game.updateUI();
        }

        return true;
    }
}
