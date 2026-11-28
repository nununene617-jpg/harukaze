import { ENEMY_SPAWN_TABLE, ITEM_SPAWN_TABLE, TRAP_SPAWN_TABLE } from '../data/spawn-tables.js';
import { Item } from '../entities/item.js';
import { Enemy } from '../entities/enemy.js';
import { Trap } from '../items/trap.js';
import { getDungeonConfig } from '../data/dungeon-config.js';
import { Shopkeeper } from '../entities/shopkeeper.js';

export class SpawnSystem {
    /**
     * Spawn all entities (Enemies, Items, Traps, Shops) for the dungeon
     * @param {Dungeon} dungeon
     * @param {Game} game
     */
    static spawnEntities(dungeon, game) {
        const floor = dungeon.floor;
        const shopChance = getDungeonConfig(floor, 'shopChance');
        const enemiesPerRoom = getDungeonConfig(floor, 'enemiesPerRoom');
        const itemsPerRoom = getDungeonConfig(floor, 'itemsPerRoom');
        const trapsPerRoom = getDungeonConfig(floor, 'trapsPerRoom');
        const enemyDormantChance = getDungeonConfig(floor, 'enemyDormantChance');

        const maxEnemySpawnAttempts = getDungeonConfig(floor, 'maxEnemySpawnAttempts');
        const maxTrapSpawnAttempts = getDungeonConfig(floor, 'maxTrapSpawnAttempts');

        dungeon.rooms.forEach((room, index) => {
            if (index === 0) return; // Skip start room

            // Shop Generation
            if (!dungeon.hasShop && Math.random() < shopChance && index !== dungeon.rooms.length - 1) {
                dungeon.hasShop = true;
                this.createShop(room, dungeon, game);
                return;
            }

            // Enemies
            const numEnemies = Math.floor(Math.random() * (enemiesPerRoom.max - enemiesPerRoom.min + 1)) + enemiesPerRoom.min;
            let enemiesSpawned = 0;
            let attempts = 0;

            while (enemiesSpawned < numEnemies && attempts < maxEnemySpawnAttempts) {
                attempts++;
                const pos = room.getRandomPosition();

                if (!dungeon.tiles[pos.y][pos.x].entity && !dungeon.tiles[pos.y][pos.x].item) {
                    const enemyType = this.selectEnemyID(floor);
                    const aiState = Math.random() < enemyDormantChance ? 'dormant' : 'active';

                    const enemy = new Enemy(pos.x, pos.y, enemyType, aiState);
                    enemy.spawnRoomId = index;
                    game.turnManager.addEntity(enemy);
                    dungeon.tiles[pos.y][pos.x].entity = enemy;
                    enemiesSpawned++;
                }
            }

            // Items
            const numItems = Math.floor(Math.random() * (itemsPerRoom.max - itemsPerRoom.min + 1)) + itemsPerRoom.min;
            for (let i = 0; i < numItems; i++) {
                const pos = room.getRandomPosition();
                if (!dungeon.tiles[pos.y][pos.x].entity && !dungeon.tiles[pos.y][pos.x].item) {
                    const item = this.generateItem(floor);
                    dungeon.tiles[pos.y][pos.x].item = item;
                }
            }

            // Traps
            const numTraps = Math.floor(Math.random() * (trapsPerRoom.max - trapsPerRoom.min + 1)) + trapsPerRoom.min;
            let trapsSpawned = 0;
            let trapAttempts = 0;

            while (trapsSpawned < numTraps && trapAttempts < maxTrapSpawnAttempts) {
                trapAttempts++;
                const pos = room.getRandomPosition();

                if (!dungeon.tiles[pos.y][pos.x].entity &&
                    !dungeon.tiles[pos.y][pos.x].item &&
                    !dungeon.tiles[pos.y][pos.x].trap) {

                    // Check Entrance
                    if (this.isEntrance(dungeon, room, pos.x, pos.y)) continue;

                    const trap = this.generateTrap(floor);
                    dungeon.tiles[pos.y][pos.x].trap = trap;
                    trapsSpawned++;
                }
            }
        });

        // Place Stairs
        if (dungeon.rooms.length > 0) {
            let roomIndex = dungeon.rooms.length - 1;
            if (roomIndex === 0 && dungeon.rooms.length > 1) roomIndex = 1;

            const room = dungeon.rooms[roomIndex];
            const center = room.getCenter();

            dungeon.tiles[center.y][center.x].type = 'stairs';
            dungeon.tiles[center.y][center.x].entity = null;
            dungeon.tiles[center.y][center.x].item = null;
            dungeon.tiles[center.y][center.x].trap = null;
        }
    }

    static isEntrance(dungeon, room, x, y) {
        const neighbors = [
            { x: x + 1, y: y }, { x: x - 1, y: y },
            { x: x, y: y + 1 }, { x: x, y: y - 1 }
        ];

        for (const n of neighbors) {
            if (n.x >= 0 && n.x < dungeon.width && n.y >= 0 && n.y < dungeon.height) {
                if (dungeon.tiles[n.y][n.x].isWalkable() && !room.containsFloor(n.x, n.y)) {
                    return true;
                }
            }
        }
        return false;
    }

    static createShop(room, dungeon, game) {
        room.type = 'shop';

        // 1. Mark tiles
        const floorTiles = room.getFloorTiles();
        floorTiles.forEach(pos => {
            dungeon.tiles[pos.y][pos.x].isShop = true;
        });

        // 2. Find Entrances and Place Shopkeeper
        const entrances = [];
        floorTiles.forEach(pos => {
            if (this.isEntrance(dungeon, room, pos.x, pos.y)) {
                entrances.push(pos);
            }
        });

        if (entrances.length > 0) {
            const ent = entrances[0];
            let shopkeeperPos = { x: ent.x, y: ent.y };

            const neighbors = [
                { x: ent.x + 1, y: ent.y }, { x: ent.x - 1, y: ent.y },
                { x: ent.x, y: ent.y + 1 }, { x: ent.x, y: ent.y - 1 },
                { x: ent.x + 1, y: ent.y + 1 }, { x: ent.x + 1, y: ent.y - 1 },
                { x: ent.x - 1, y: ent.y + 1 }, { x: ent.x - 1, y: ent.y - 1 }
            ];

            const validSpots = neighbors.filter(pos => room.containsFloor(pos.x, pos.y));

            // Prefer tiles on the perimeter (wall-side)
            const perimeterSpots = validSpots.filter(pos => room.isOnPerimeter(pos.x, pos.y));

            if (perimeterSpots.length > 0) {
                shopkeeperPos = perimeterSpots[0];
            } else if (validSpots.length > 0) {
                shopkeeperPos = validSpots[0];
            }

            const shopkeeper = new Shopkeeper(shopkeeperPos.x, shopkeeperPos.y);
            shopkeeper.spawnRoomId = dungeon.rooms.indexOf(room);
            shopkeeper.guardPosition = { x: ent.x, y: ent.y };

            dungeon.tiles[shopkeeperPos.y][shopkeeperPos.x].entity = shopkeeper;
            game.turnManager.addEntity(shopkeeper);
        }

        // 3. Spawn Items
        const centerX = room.x + Math.floor(room.width / 2);
        const centerY = room.y + Math.floor(room.height / 2);

        const itemCandidates = [];
        for (let dy = -1; dy <= 1; dy++) {
            for (let dx = -1; dx <= 1; dx++) {
                const tx = centerX + dx;
                const ty = centerY + dy;

                if (tx >= 0 && tx < dungeon.width && ty >= 0 && ty < dungeon.height) {
                    const tile = dungeon.tiles[ty][tx];
                    if (tile.type === 'floor' && !tile.entity && !tile.type.includes('stairs')) {
                        itemCandidates.push({ x: tx, y: ty });
                    }
                }
            }
        }

        const numItems = Math.min(itemCandidates.length, 9);
        for (let i = 0; i < numItems; i++) {
            const pos = itemCandidates[i];
            const item = this.generateItem(dungeon.floor, true);
            if (item) {
                dungeon.tiles[pos.y][pos.x].item = item;
            }
        }
    }
    /**
     * Select an enemy ID based on the current floor
     * @param {number} floor - Current dungeon floor
     * @returns {string} Enemy ID
     */
    static selectEnemyID(floor) {
        // Find the table that matches the floor
        const entry = ENEMY_SPAWN_TABLE.find(e => floor <= e.maxFloor) || ENEMY_SPAWN_TABLE[ENEMY_SPAWN_TABLE.length - 1];
        return this.rollWeighted(entry.weights);
    }

    /**
     * Generate a random item
     * @param {number} floor - Current floor (unused for now, but good for scaling)
     * @param {boolean} isShop - Whether this is for a shop (can adjust logic if needed)
     * @returns {Item} Generated item instance
     */
    static generateItem(floor, isShop = false) {
        // 1. Roll category
        let categoryType = this.rollWeighted(ITEM_SPAWN_TABLE.categories, 'type');

        // In shops: prevent money and scent bottles, reroll to weapon or book
        if (isShop && (categoryType === 'money' || categoryType === 'scent')) {
            const shopCategories = ITEM_SPAWN_TABLE.categories.filter(c => c.type !== 'money' && c.type !== 'scent');
            categoryType = this.rollWeighted(shopCategories, 'type');
        }

        // 2. Roll specific item ID from category
        if (categoryType === 'money') {
            const amount = Math.floor(Math.random() * 50) + 10;
            return Item.create('money', amount);
        }

        const subTable = ITEM_SPAWN_TABLE.subTables[categoryType];
        if (!subTable) {
            // Fallback: generate sand if subTable is missing
            return Item.create('enhancement_sand');
        }

        const itemId = this.rollWeighted(subTable);
        let item;

        // 3. Determine enhancement level (if weapon or shield)
        let enhanceLevel = 0;
        if (categoryType === 'weapon' || categoryType === 'shield') {
            enhanceLevel = this.rollWeighted(ITEM_SPAWN_TABLE.enhanceChances, 'level');
        }

        item = Item.create(itemId, enhanceLevel);

        if (isShop) {
            item.isUnpaid = true;
        }

        return item;
    }

    /**
     * Generate a random trap
     * @param {number} floor - Current floor
     * @returns {Trap} Generated trap instance
     */
    static generateTrap(floor) {
        const trapType = this.rollWeighted(TRAP_SPAWN_TABLE);
        return new Trap(trapType);
    }

    /**
     * Helper to select an item from a weighted list
     * @param {Array} list - Array of objects with 'weight' property
     * @param {string} valueKey - Key to return (default: 'id')
     */
    static rollWeighted(list, valueKey = 'id') {
        const totalWeight = list.reduce((sum, item) => sum + item.weight, 0);
        let roll = Math.random() * totalWeight;

        for (const item of list) {
            roll -= item.weight;
            if (roll < 0) {
                return item[valueKey];
            }
        }
        return list[list.length - 1][valueKey];
    }
}
