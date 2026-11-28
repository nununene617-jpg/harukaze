
import { Tile } from './tile.js';
import { Room } from './room.js';
import { Shopkeeper } from '../entities/shopkeeper.js';
import { Villager } from '../entities/villager.js';
import { Dungeon } from './dungeon.js'; // Import parent

/**
 * Village Class
 * A static map representing the player's hub.
 */
export class Village extends Dungeon {
    constructor(width, height) {
        super(width, height, 0); // floor 0
        this.floor = 0;

        // Special locations
        this.startPos = { x: 5, y: 5 };
        this.dungeonEntrance = { x: 0, y: 0 };
        this.warehousePos = { x: 0, y: 0 };

        // Scent map is initialized in Dungeon constructor
    }

    // REMOVED: serialize (Use Dungeon.serialize)

    /**
     * Generate the fixed village layout
     */
    generate() {
        // Initialize empty grid
        this.tiles = [];
        for (let y = 0; y < this.height; y++) {
            const row = [];
            for (let x = 0; x < this.width; x++) {
                // Default to grass/floor
                row.push(new Tile('floor'));
            }
            this.tiles.push(row);
        }

        // Apply ASCII map template
        const mapTemplate = [
            "####################",
            "#..................#",
            "#..W...............#", // W: Warehouse NPC
            "#..................#",
            "#..................#",
            "#........S.........#", // S: Start position
            "#..................#",
            "#..................#",
            "#.........D........#", // D: Dungeon Entrance
            "#..................#",
            "####################"
        ];

        const mapHeight = mapTemplate.length;
        const mapWidth = mapTemplate[0].length;

        // Center the map in the grid
        const offsetX = Math.floor((this.width - mapWidth) / 2);
        const offsetY = Math.floor((this.height - mapHeight) / 2);

        for (let y = 0; y < mapHeight; y++) {
            for (let x = 0; x < mapWidth; x++) {
                const char = mapTemplate[y][x];
                const tileX = offsetX + x;
                const tileY = offsetY + y;

                if (tileX < 0 || tileX >= this.width || tileY < 0 || tileY >= this.height) continue;

                const tile = this.tiles[tileY][tileX];

                switch (char) {
                    case '#':
                        tile.type = 'wall';
                        tile.visible = true; // Village is always visible
                        tile.explored = true;
                        break;
                    case 'W':
                        this.warehousePos = { x: tileX, y: tileY };
                        tile.type = 'floor';
                        tile.visible = true;
                        tile.explored = true;
                        break;
                    case 'S':
                        this.startPos = { x: tileX, y: tileY };
                        tile.type = 'floor';
                        tile.visible = true;
                        tile.explored = true;
                        break;
                    case 'D':
                        this.dungeonEntrance = { x: tileX, y: tileY };
                        tile.type = 'stairs'; // Use stairs visual for entrance
                        tile.visible = true;
                        tile.explored = true;
                        break;
                    default:
                        tile.type = 'floor';
                        tile.visible = true;
                        tile.explored = true;
                        break;
                }
            }
        }

        // Define a "Room" for the whole village
        const villageRoom = new Room(0, offsetX, offsetY, mapWidth, mapHeight);
        villageRoom.type = 'village';
        this.rooms.push(villageRoom);

        // Assign roomId to all tiles within the village room area
        for (let y = 0; y < mapHeight; y++) {
            for (let x = 0; x < mapWidth; x++) {
                const tileX = offsetX + x;
                const tileY = offsetY + y;
                if (tileX >= 0 && tileX < this.width && tileY >= 0 && tileY < this.height) {
                    this.tiles[tileY][tileX].roomId = villageRoom.id;

                    // Village walls are indestructible
                    if (this.tiles[tileY][tileX].type === 'wall') {
                        this.tiles[tileY][tileX].isIndestructible = true;
                    }
                }
            }
        }
    }

    // REMOVED: dig (Use Dungeon.dig for consistency logic, though Indestructible check handles walls)

    /**
     * Spawn static entities (NPCs)
     * Called by game setup
     */
    spawnEntities(game) {
        // Warehouse Keeper
        const warehouseNPC = new Shopkeeper(this.warehousePos.x, this.warehousePos.y);
        warehouseNPC.name = "倉庫番";
        warehouseNPC.symbol = '倉';
        warehouseNPC.isShopkeeper = false;
        warehouseNPC.isWarehouseKeeper = true;
        warehouseNPC.aiState = 'stationary';

        // Link entity to tile
        if (this.tiles[this.warehousePos.y] && this.tiles[this.warehousePos.y][this.warehousePos.x]) {
            this.tiles[this.warehousePos.y][this.warehousePos.x].entity = warehouseNPC;
        }

        // Add to game
        game.turnManager.addEntity(warehouseNPC);

        // Villager NPC
        const villager = new Villager(10, 5);
        if (this.tiles[5] && this.tiles[5][10]) {
            this.tiles[5][10].entity = villager;
            game.turnManager.addEntity(villager);
        }
    }

    // REMOVED: helpers like getRoomAt, hasLineOfSight, addScent etc. (Inherited from Dungeon)
}
