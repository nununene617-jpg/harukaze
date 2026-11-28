
import { getMessage } from '../data/message-config.js';

export class MoveAction {
    static async execute(actor, action, game, turnManager) {
        const destX = actor.x + action.dx;
        const destY = actor.y + action.dy;

        // 1. Move Capability Check
        if (!this.canMove(actor, destX, destY, action, game, turnManager)) {
            return false;
        }

        const oldTile = game.dungeon.tiles[actor.y] ? game.dungeon.tiles[actor.y][actor.x] : null;

        if (!oldTile) {
            console.error(`MoveAction: Invalid actor position (${actor.x}, ${actor.y}) for ${actor.name}`);
            return false;
        }

        const newTile = game.dungeon.tiles[destY][destX];

        // 2. Perform Move (Update coordinates & animation)
        this.performMove(actor, destX, destY, oldTile, newTile, game, turnManager);

        // 3. Post-Move Processing (Common for Player/Enemy)
        // Item Pickup
        if (newTile.item) {
            this.handleItemPickup(actor, newTile, game, turnManager);
        }

        // Trap Trigger
        if (newTile.trap && !actor.isDashing) {
            this.handleTrap(actor, newTile, game);
        }

        // 4. Player-Specific Post-Move Processing
        if (actor === game.player) {
            this.handlePlayerPostMove(actor, oldTile, newTile, game, turnManager);
        }

        return true;
    }

    // --- Sub-methods ---

    static canMove(actor, destX, destY, action, game, turnManager) {
        // Update facing direction
        if (action.dx !== 0 || action.dy !== 0) {
            actor.direction = { x: action.dx, y: action.dy };
        }

        // Corner Blocking Check for Diagonal Move
        if (action.dx !== 0 && action.dy !== 0) {
            if (turnManager.isCornerBlocked(actor.x, actor.y, action.dx, action.dy)) {
                if (actor === game.player) game.log("角に阻まれて進めない。");
                return false;
            }
        }

        // Bounds Check
        if (destY < 0 || destY >= game.dungeon.height || destX < 0 || destX >= game.dungeon.width) {
            return false;
        }

        const tile = game.dungeon.tiles[destY][destX];

        // Wall Check
        if (tile.type === 'wall') {
            return false;
        }

        // Entity Collision Check
        if (tile.entity && tile.entity !== actor) {
            if (actor === game.player) {
                // Shopkeeper Interaction
                if (tile.entity.isShopkeeper || tile.entity.isWarehouseKeeper) {
                    const shopkeeper = tile.entity;
                    if (!shopkeeper.isAngered) {
                        turnManager.interactWithShopkeeper(shopkeeper);
                        return false;
                    }
                }

                // Villager Interaction
                if (tile.entity.isVillager) {
                    turnManager.interactWithVillager(tile.entity);
                    return false;
                }

                game.log("敵がいる。攻撃(Z)キーで攻撃だ！");
            }
            return false;
        }

        return true;
    }

    static performMove(actor, destX, destY, oldTile, newTile, game, turnManager) {
        oldTile.entity = null;

        // Animation Control
        if (actor === game.player || turnManager.isActorOnScreen(destX, destY)) {
            actor.startMove(destX, destY);
        } else {
            // Instant move for off-screen actors
            actor.x = destX;
            actor.y = destY;
            actor.moveProgress = 1.0;
        }

        newTile.entity = actor;
    }

    static handleItemPickup(actor, tile, game, turnManager) {
        // Don't pickup while dashing
        if (actor.isDashing) return;

        const item = tile.item;

        // Player-specific logging and logic
        if (actor === game.player) {
            if (item.type === 'money') {
                game.log(`${item.amount}銭を拾った。`);
                game.player.money += item.amount;
                tile.item = null;
                game.updateUI();
                return; // Money is consumed immediately
            } else {
                if (item.isUnpaid) {
                    // Shop Item: Do NOT pick up automatically
                    // Just show info
                    game.log(getMessage('SHOP.ITEM_INFO', { item: item.name, price: item.buyPrice }));
                    return;
                } else {
                    game.log(`${item.name}を拾った。`);
                }
            }
        } else {
            // Enemy pickup logic (if any) could go here
            // Currently enemies don't pickup items, or logic is elsewhere?
            // If money, maybe they take it? implementation details depend on game design.
            if (item.type === 'money') {
                // For now, enemies ignore money or walk over it?
                // Original code only had logic for player.
                return;
            }
        }

        // Only player picks up items for now
        if (actor === game.player) {
            actor.addItem(item);
            tile.item = null;
        }
    }

    static handleTrap(actor, tile, game) {
        const result = tile.trap.trigger(actor, game);

        if (actor === game.player) {
            game.log(result.message);
        }

        if (result.shouldRemove) {
            tile.trap = null;
        }

        // Check for death
        if (actor.hp <= 0) {
            // Original code specifically checked player death here.
            // Enemies dying from traps handled in endPlayerTurn cleanup?
            if (actor === game.player) {
                game.triggerGameOver('normal', { name: "罠" });
            }
        }
    }

    static handlePlayerPostMove(actor, oldTile, newTile, game, turnManager) {
        // Scent generation moved to TurnManager (constant emission)

        // Shop Theft Check (Moving out of shop)
        if (oldTile.isShop && !newTile.isShop) {
            turnManager.checkTheft(oldTile);
        }

        game.onPlayerMove();
    }
}
