
import { GuardDog } from '../entities/guard_dog.js';
import { getMessage } from '../data/message-config.js';

export class ShopSystem {
    constructor(game, turnManager) {
        this.game = game;
        this.turnManager = turnManager;
    }

    /**
     * Interact with Shopkeeper
     * @param {Shopkeeper} shopkeeper 
     * @param {Player} player 
     */
    interactWithShopkeeper(shopkeeper, player) {
        // Warehouse Keeper Interaction
        if (shopkeeper.isWarehouseKeeper) {
            this.game.warehouseSystem.openWarehouseMenu();
            return;
        }

        // 1. Identify Items
        const buyItems = player.inventory.filter(i => i.isUnpaid);
        const buyTotal = buyItems.reduce((sum, item) => sum + item.buyPrice, 0);

        let room = null;
        if (shopkeeper.spawnRoomId !== undefined) {
            room = this.game.dungeon.rooms[shopkeeper.spawnRoomId];
        } else {
            room = this.game.dungeon.getRoomAt(shopkeeper.x, shopkeeper.y);
        }

        const sellItems = [];
        let sellTotal = 0;

        if (room) {
            for (let y = room.y; y < room.y + room.height; y++) {
                for (let x = room.x; x < room.x + room.width; x++) {
                    const tile = this.game.dungeon.tiles[y][x];
                    if (tile.item && !tile.item.isUnpaid) {
                        sellItems.push({
                            item: tile.item,
                            x: x,
                            y: y
                        });
                        sellTotal += (tile.item.sellPrice || 0);
                    }
                }
            }
        }

        // Case 1: Welcome (Nothing to buy/sell)
        if (buyItems.length === 0 && sellItems.length === 0) {
            this.game.eventWindowSystem.showDialogue(
                shopkeeper.name,
                getMessage('SHOP.WELCOME', { name: shopkeeper.name }),
                () => this.game.eventWindowSystem.closeEventWindow()
            );
            return;
        }

        // Start Transaction Flow
        let transactionHappened = false;

        const startBuyPhase = () => {
            if (buyItems.length > 0) {
                // Buy Phase
                const buyMsg = getMessage('SHOP.CONFIRM_BUY', { name: shopkeeper.name, amount: buyTotal });
                this.game.eventWindowSystem.showDialogue(shopkeeper.name, buyMsg, () => {
                    this.game.eventWindowSystem.showConfirmation(
                        "システム",
                        "購入しますか？",
                        () => {
                            // Yes
                            if (player.money >= buyTotal) {
                                this.processBuy(player, buyTotal, buyItems);
                                transactionHappened = true;
                                finishInteraction();
                            } else {
                                this.game.eventWindowSystem.showDialogue(
                                    shopkeeper.name,
                                    "店主:「お金が足りないようだね...」",
                                    () => finishInteraction()
                                );
                            }
                        },
                        () => {
                            // No
                            finishInteraction();
                        }
                    );
                });
            } else {
                finishInteraction();
            }
        };

        const finishInteraction = () => {
            if (transactionHappened) {
                this.game.eventWindowSystem.showDialogue(
                    shopkeeper.name,
                    "店主:「毎度あり！」",
                    () => {
                        this.game.eventWindowSystem.closeEventWindow();
                        this.game.updateUI();
                        this.checkShopkeeperRelease(player);
                    }
                );
            } else {
                this.game.eventWindowSystem.showDialogue(
                    shopkeeper.name,
                    "店主:「冷やかしなら帰ってくれ。」",
                    () => this.game.eventWindowSystem.closeEventWindow()
                );
            }
        };

        // Sell Phase matches first
        if (sellItems.length > 0) {
            const sellMsg = getMessage('SHOP.CONFIRM_SELL', { name: shopkeeper.name, amount: sellTotal });
            this.game.eventWindowSystem.showDialogue(shopkeeper.name, sellMsg, () => {
                this.game.eventWindowSystem.showConfirmation(
                    "システム",
                    "売却しますか？",
                    () => {
                        // Yes
                        this.processSell(player, sellTotal, sellItems);
                        transactionHappened = true;
                        startBuyPhase();
                    },
                    () => {
                        // No
                        startBuyPhase();
                    }
                );
            });
        } else {
            startBuyPhase();
        }
    }

    processSell(player, total, items) {
        player.money += total;
        items.forEach(data => {
            data.item.isUnpaid = true;
        });
        this.game.log(`${total} 銭を受け取った。`);
        this.game.updateUI();
    }

    processBuy(player, total, items) {
        player.money -= total;
        items.forEach(item => {
            item.isUnpaid = false;
        });
        this.game.log(`${total} 銭を支払った。`);
        this.game.updateUI();
    }

    /**
     * Check for theft when leaving a shop
     * @param {Player} player 
     */
    checkTheft(player) {
        const unpaidItems = player.inventory.filter(i => i.isUnpaid);
        if (unpaidItems.length > 0) {
            // Theft detected!
            this.game.log(getMessage('SHOP.THIEF'));

            // Angered all shopkeepers
            this.turnManager.entities.forEach(entity => {
                if (entity.isShopkeeper) {
                    if (entity.anger()) {
                        this.game.log(getMessage('SHOP.ANGRY', { name: entity.name }));
                    }
                }
            });

            // Spawn 5 Guard Dogs
            this.spawnGuardDogs(5);
        }
    }

    /**
     * Spawn Guard Dogs around the map
     * @param {number} count 
     */
    spawnGuardDogs(count) {
        const dungeon = this.game.dungeon;
        const availableTiles = [];

        // Find all walkable floor tiles without entities
        for (let y = 0; y < dungeon.height; y++) {
            for (let x = 0; x < dungeon.width; x++) {
                const tile = dungeon.tiles[y][x];
                if (tile.type === 'floor' && !tile.entity && tile.isWalkable()) {
                    availableTiles.push({ x, y });
                }
            }
        }

        // Shuffle available tiles
        for (let i = availableTiles.length - 1; i > 0; i--) {
            const j = Math.floor(Math.random() * (i + 1));
            [availableTiles[i], availableTiles[j]] = [availableTiles[j], availableTiles[i]];
        }

        // Spawn dogs
        let spawnedCount = 0;
        for (let i = 0; i < availableTiles.length && spawnedCount < count; i++) {
            const pos = availableTiles[i];

            const dog = new GuardDog(pos.x, pos.y);
            // Mark as active immediately
            dog.aiState = 'active';

            dungeon.tiles[pos.y][pos.x].entity = dog;
            this.turnManager.addEntity(dog);
            spawnedCount++;
        }

        if (spawnedCount > 0) {
            this.game.log(getMessage('DUNGEON.WATCHDOG_APPEAR'));
        }
    }

    /**
     * Check if shopkeeper should stop guarding (if player has no unpaid items)
     * @param {Player} player 
     */
    checkShopkeeperRelease(player) {
        const hasUnpaid = player.inventory.some(i => i.isUnpaid);
        if (!hasUnpaid) {
            this.turnManager.entities.forEach(e => {
                if (e.isShopkeeper && e.isGuarding) {
                    e.isGuarding = false;
                    this.game.log(getMessage('DUNGEON.ENEMY_ALERT_OFF', { name: e.name }));
                }
            });
        }
    }
}
