import { MAP_WIDTH, MAP_HEIGHT } from '../core/constants.js';
import { Tile } from './tile.js';
import { Room } from './room.js';
import { Corridor } from './corridor.js';
import { ActionManager } from '../systems/action-manager.js';
import { SpawnSystem } from '../systems/spawn-system.js';
import { getDungeonConfig } from '../data/dungeon-config.js';

export class Dungeon {
    constructor(width, height, floor = 1) {
        this.width = width;
        this.height = height;
        this.floor = floor; // Current floor number (1-25)
        this.tiles = [];
        this.rooms = [];
        this.startPos = { x: 0, y: 0 };
    }

    /**
     * Get enemy spawn interval (turns)
     * Default: 25 turns
     */
    getEnemySpawnInterval() {
        // Can be modified based on floor, items, or events
        let interval = 50;

        // Example: if (this.floor > 20) interval = 15;

        return interval;
    }

    /**
     * Serialize dungeon state for snapshot save
     * @param {SaveDataManager} saveManager - Reference to save manager for item serialization
     * @returns {Object} Serialized dungeon data
     */
    serialize(saveManager) {
        return {
            width: this.width,
            height: this.height,
            floor: this.floor,
            startPos: this.startPos,
            // 部屋情報を保存（IDと拡張タイルも保存）
            rooms: this.rooms.map(r => ({
                id: r.id,
                x: r.x,
                y: r.y,
                width: r.width,
                height: r.height,
                type: r.type,
                extraTiles: r.extraTiles // 拡張されたタイルのリスト
            })),

            // タイルの全状態を保存
            tiles: this.tiles.map(row => row.map(tile => {
                const tileData = {
                    type: tile.type,
                    explored: tile.explored,
                    discovered: tile.discovered, // Added to persist visibility state
                    visible: false, // ロード時は視界リセット
                    isShop: tile.isShop,
                    isIndestructible: tile.isIndestructible, // Added
                    itemSeen: tile.itemSeen,
                    trapSeen: tile.trapSeen,
                    stairsSeen: tile.stairsSeen,
                    roomId: tile.roomId // 重要：部屋IDの紐付けを保存
                };

                // アイテムの保存
                if (tile.item) {
                    tileData.item = saveManager.serializeItem(tile.item);
                }

                // 罠の保存
                if (tile.trap) {
                    tileData.trap = {
                        type: tile.trap.type,
                        discovered: tile.trap.discovered,
                        alwaysVisible: tile.trap.alwaysVisible
                    };
                }

                return tileData;
            }))
        };
    }

    /**
     * Select random enemy type from floor's table(s)
     */
    selectEnemyType() {
        return SpawnSystem.selectEnemyID(this.floor);
    }

    /**
     * Apply floor scaling to enemy stats
     * Note: This is for testing purposes - actual implementation will have per-table base stats
     */
    applyFloorScaling(enemy) {
        // Floor scaling is already built into the table base stats
        // No additional scaling needed for test enemies
        // In future: enemy stats will scale within each table based on floor depth
        return enemy;
    }

    generate() {
        // Initialize with walls
        this.tiles = Array.from({ length: this.height }, () =>
            Array.from({ length: this.width }, () => new Tile('wall'))
        );

        // Mark outer boundary as indestructible safety walls
        for (let y = 0; y < this.height; y++) {
            for (let x = 0; x < this.width; x++) {
                if (x === 0 || x === this.width - 1 || y === 0 || y === this.height - 1) {
                    this.tiles[y][x].isIndestructible = true;
                }
            }
        }

        this.rooms = [];
        this.generateGridDungeon();
    }

    /**
     * Generate dungeon using Grid Partitioning (Shiren-style)
     * Improved: supports big rooms (2-cell span) and extra corridors (branching loops).
     */
    generateGridDungeon() {
        const MIN_ROOM_SIZE = getDungeonConfig(this.floor, 'minRoomSize') || 4;
        const PADDING = 2; // Wall padding between room and cell boundary
        const EXTRA_CORRIDOR_CHANCE = getDungeonConfig(this.floor, 'extraCorridorChance') ?? 0.45;
        const BIG_ROOM_CHANCE = getDungeonConfig(this.floor, 'bigRoomChance') ?? 0.35;
        const BIG_ROOM_MAX = getDungeonConfig(this.floor, 'bigRoomMaxCount') ?? 2;

        // 1. Determine Grid Dimensions
        let gridCols = Math.max(2, Math.floor(this.width / 16));
        let gridRows = Math.max(2, Math.floor(this.height / 16));

        const MAX_ROOMS = getDungeonConfig(this.floor, 'maxRooms');
        if (MAX_ROOMS < 6) {
            gridCols = Math.min(gridCols, 3);
            gridRows = Math.min(gridRows, 2);
        }

        const cellWidth = Math.floor(this.width / gridCols);
        const cellHeight = Math.floor(this.height / gridRows);

        // 2. Pre-determine big room slots (Case B)
        // A big room occupies two horizontally adjacent cells (c, c+1).
        // Track which cells are "absorbed" into a big room.
        const bigRoomSlots = new Set(); // keys: "r,c" of the LEFT cell of the big room pair
        const absorbedCells = new Set(); // keys: "r,c" of cells consumed by a big room (both left and right)
        let bigRoomCount = 0;

        if (Math.random() < BIG_ROOM_CHANCE && gridCols >= 2) {
            // Shuffle candidate left-cells and pick up to BIG_ROOM_MAX non-overlapping slots
            const candidates = [];
            for (let r = 0; r < gridRows; r++) {
                for (let c = 0; c < gridCols - 1; c++) {
                    candidates.push({ r, c });
                }
            }
            // Fisher-Yates shuffle
            for (let i = candidates.length - 1; i > 0; i--) {
                const j = Math.floor(Math.random() * (i + 1));
                [candidates[i], candidates[j]] = [candidates[j], candidates[i]];
            }
            for (const { r, c } of candidates) {
                if (bigRoomCount >= BIG_ROOM_MAX) break;
                const leftKey = `${r},${c}`;
                const rightKey = `${r},${c + 1}`;
                if (!absorbedCells.has(leftKey) && !absorbedCells.has(rightKey)) {
                    bigRoomSlots.add(leftKey);
                    absorbedCells.add(leftKey);
                    absorbedCells.add(rightKey);
                    bigRoomCount++;
                }
            }
        }

        // 3. Initialize Grid and Place Rooms
        const grid = []; // 2D array of cell objects
        let roomCount = 0;

        for (let r = 0; r < gridRows; r++) {
            const rowCells = [];
            for (let c = 0; c < gridCols; c++) {
                const cellX = c * cellWidth;
                const cellY = r * cellHeight;
                const cellKey = `${r},${c}`;

                let room = null;

                if (bigRoomSlots.has(cellKey) && roomCount < MAX_ROOMS) {
                    // ---- Big Room: spans this cell and the cell to the right ----
                    const spanW = cellWidth * 2 - PADDING * 2;
                    const spanH = cellHeight - PADDING * 2;

                    if (spanW >= MIN_ROOM_SIZE && spanH >= MIN_ROOM_SIZE) {
                        const xOffset = PADDING;
                        const yOffset = Math.floor(Math.random() * (spanH - MIN_ROOM_SIZE + 1) / 2) + PADDING;
                        const w = spanW;
                        const h = Math.max(MIN_ROOM_SIZE, spanH - Math.floor(Math.random() * (spanH - MIN_ROOM_SIZE)));

                        const x = cellX + xOffset;
                        const y = cellY + yOffset;

                        room = new Room(roomCount, x, y, w, h);
                        room.isBigRoom = true;
                        this.createRoom(room);
                        this.rooms.push(room);
                        roomCount++;
                    }
                } else if (!absorbedCells.has(cellKey)) {
                    // ---- Normal Room ----
                    const hasRoom = Math.random() < 0.7 || (roomCount < 2 && (r * gridCols + c) === gridRows * gridCols - 1);

                    if (hasRoom && roomCount < MAX_ROOMS) {
                        const maxW = cellWidth - PADDING * 2;
                        const maxH = cellHeight - PADDING * 2;

                        if (maxW >= MIN_ROOM_SIZE && maxH >= MIN_ROOM_SIZE) {
                            const w = Math.floor(Math.random() * (maxW - MIN_ROOM_SIZE + 1)) + MIN_ROOM_SIZE;
                            const h = Math.floor(Math.random() * (maxH - MIN_ROOM_SIZE + 1)) + MIN_ROOM_SIZE;
                            const xOffset = Math.floor(Math.random() * (maxW - w + 1)) + PADDING;
                            const yOffset = Math.floor(Math.random() * (maxH - h + 1)) + PADDING;

                            const x = cellX + xOffset;
                            const y = cellY + yOffset;

                            room = new Room(roomCount, x, y, w, h);
                            this.createRoom(room);
                            this.rooms.push(room);
                            roomCount++;
                        }
                    }
                }
                // Right cell of a big room pair: store reference to the big room
                // so corridor routing can still use it
                let effectiveRoom = room;
                if (absorbedCells.has(cellKey) && !bigRoomSlots.has(cellKey)) {
                    // This is the RIGHT cell of a big room – find the big room placed in the left cell
                    const leftKey = `${r},${c - 1}`;
                    if (bigRoomSlots.has(leftKey)) {
                        effectiveRoom = this.rooms.find(rm => rm.isBigRoom && rowCells[c - 1] && rowCells[c - 1].room === this.rooms.find(rm2 => bigRoomSlots.has(`${r},${c - 1}`) && rm2.isBigRoom)) || null;
                    }
                }

                rowCells.push({ r, c, x: cellX, y: cellY, w: cellWidth, h: cellHeight, room: room, effectiveRoom });
            }
            // Patch the effectiveRoom for right cells of big rooms
            for (let c = 0; c < gridCols; c++) {
                const cellKey = `${r},${c}`;
                if (absorbedCells.has(cellKey) && !bigRoomSlots.has(cellKey)) {
                    // Right cell of a big room: point to the big room from the left cell
                    const leftCell = rowCells[c - 1];
                    if (leftCell && leftCell.room && leftCell.room.isBigRoom) {
                        rowCells[c].effectiveRoom = leftCell.room;
                    }
                } else {
                    rowCells[c].effectiveRoom = rowCells[c].room;
                }
            }
            grid.push(rowCells);
        }

        // Helper to get the room responsible for a cell (handles big room right-cells)
        const cellRoom = (cell) => cell.effectiveRoom;

        // 4. Connect Rooms — primary connections (MST spanning)
        // Union-Find
        const sets = new Map();
        this.rooms.forEach(r => sets.set(r, r.id));
        const find = (r) => {
            if (sets.get(r) === r.id) return r.id;
            const root = find(this.rooms.find(room => room.id === sets.get(r)));
            sets.set(r, root);
            return root;
        };
        const union = (r1, r2) => {
            const root1 = find(r1);
            const root2 = find(r2);
            if (root1 !== root2) {
                for (const [room, id] of sets) {
                    if (find(room) === root2) sets.set(room, root1);
                }
            }
        };

        // Horizontal primary connections
        for (let r = 0; r < gridRows; r++) {
            for (let c = 0; c < gridCols - 1; c++) {
                const cur = grid[r][c];
                const nxt = grid[r][c + 1];
                const rA = cellRoom(cur);
                const rB = cellRoom(nxt);
                if (rA && rB && rA !== rB) {
                    this.connectGridRooms(rA, rB, 'horizontal');
                    union(rA, rB);
                }
            }
        }

        // Vertical primary connections
        for (let r = 0; r < gridRows - 1; r++) {
            for (let c = 0; c < gridCols; c++) {
                const cur = grid[r][c];
                const nxt = grid[r + 1][c];
                const rA = cellRoom(cur);
                const rB = cellRoom(nxt);
                if (rA && rB && rA !== rB) {
                    this.connectGridRooms(rA, rB, 'vertical');
                    union(rA, rB);
                }
            }
        }

        // 5. Island repair
        // Strategy: keep looping until all rooms are in one connected component.
        // Each iteration: try diagonal bridges first, then pick any two rooms from
        // different components and connect them.  Re-check after each union so that
        // stale component IDs never cause a missed connection.
        let safetyLimit = this.rooms.length + 5; // prevent infinite loop
        while (safetyLimit-- > 0) {
            // Rebuild component set fresh every iteration
            const compSet = new Set();
            this.rooms.forEach(r => compSet.add(find(r)));
            if (compSet.size <= 1) break; // fully connected

            let bridged = false;

            // --- Diagonal bridge (handles checkerboard isolation) ---
            outer:
            for (let r = 0; r < gridRows - 1; r++) {
                for (let c = 0; c < gridCols - 1; c++) {
                    const tl = cellRoom(grid[r][c]);
                    const tr = cellRoom(grid[r][c + 1]);
                    const bl = cellRoom(grid[r + 1][c]);
                    const br = cellRoom(grid[r + 1][c + 1]);

                    if (tl && br && !tr && !bl && find(tl) !== find(br)) {
                        this.connectGridRooms(tl, br, 'horizontal');
                        union(tl, br);
                        bridged = true;
                        break outer;
                    }
                    if (tr && bl && !tl && !br && find(tr) !== find(bl)) {
                        this.connectGridRooms(tr, bl, 'horizontal');
                        union(tr, bl);
                        bridged = true;
                        break outer;
                    }
                }
            }
            if (bridged) continue;

            // --- Brute force: find closest pair from different components ---
            // Recompute components fresh (union may have changed things)
            const freshComps = new Set(this.rooms.map(r => find(r)));
            if (freshComps.size <= 1) break;

            const compList = Array.from(freshComps);
            const compA = compList[0];
            const compB = compList[1];
            const roomA = this.rooms.find(r => find(r) === compA);
            const roomB = this.rooms.find(r => find(r) === compB);
            if (roomA && roomB) {
                this.connectGridRooms(roomA, roomB, 'horizontal');
                union(roomA, roomB);
            } else {
                break; // shouldn't happen
            }
        }

        // 6. Extra corridors for branching (Case A)
        // Add additional connections between adjacent room pairs using random wall exit points.
        // This creates loops/branches so the map is not a single path.
        for (let r = 0; r < gridRows; r++) {
            for (let c = 0; c < gridCols - 1; c++) {
                const rA = cellRoom(grid[r][c]);
                const rB = cellRoom(grid[r][c + 1]);
                if (rA && rB && rA !== rB && Math.random() < EXTRA_CORRIDOR_CHANCE) {
                    this.connectGridRoomsRandom(rA, rB, 'horizontal');
                }
            }
        }
        for (let r = 0; r < gridRows - 1; r++) {
            for (let c = 0; c < gridCols; c++) {
                const rA = cellRoom(grid[r][c]);
                const rB = cellRoom(grid[r + 1][c]);
                if (rA && rB && rA !== rB && Math.random() < EXTRA_CORRIDOR_CHANCE) {
                    this.connectGridRoomsRandom(rA, rB, 'vertical');
                }
            }
        }

        // 7. Set Start Position
        if (this.rooms.length > 0) {
            const startRoom = this.rooms[Math.floor(Math.random() * this.rooms.length)];
            this.startPos = startRoom.getCenter();
        }
    }

    /**
     * Connect two adjacent grid-cell rooms using their center points.
     * Guaranteed to be safe from overlaps if rooms are padded.
     */
    connectGridRooms(room1, room2, direction) {
        const c1 = room1.getCenter();
        const c2 = room2.getCenter();
        const horizontalFirst = (direction === 'horizontal');
        const corridor = new Corridor(c1.x, c1.y, c2.x, c2.y);
        const tiles = corridor.getTiles(horizontalFirst);

        tiles.forEach(tile => {
            if (tile.x >= 0 && tile.x < this.width && tile.y >= 0 && tile.y < this.height) {
                this.tiles[tile.y][tile.x].type = 'floor';
            }
        });
    }

    /**
     * Connect two rooms using a randomised exit point on each room's wall edge.
     * Creates an alternative corridor that differs from the centre-to-centre path,
     * producing branching loops in the dungeon layout.
     */
    connectGridRoomsRandom(room1, room2, direction) {
        let p1, p2;

        if (direction === 'horizontal') {
            // Pick Y from the OVERLAP of both rooms' safe floor Y-ranges.
            // This avoids the horizontal segment hitting corner tiles of room2
            // (which happen when the segment's Y equals room2.y or room2.y+height-1).
            const r1MinY = room1.y + 2;
            const r1MaxY = room1.y + room1.height - 3;
            const r2MinY = room2.y + 2;
            const r2MaxY = room2.y + room2.height - 3;

            // Shared Y band (both rooms' safe zone)
            const sharedMinY = Math.max(r1MinY, r2MinY);
            const sharedMaxY = Math.min(r1MaxY, r2MaxY);

            // Use shared band if it exists; otherwise fall back to each room's own safe zone.
            const p1Y = sharedMinY <= sharedMaxY
                ? sharedMinY + Math.floor(Math.random() * (sharedMaxY - sharedMinY + 1))
                : Math.max(r1MinY, Math.min(r1MaxY, r1MinY + Math.floor(Math.random() * Math.max(1, r1MaxY - r1MinY + 1))));
            const p2Y = sharedMinY <= sharedMaxY
                ? p1Y  // same row → perfectly straight horizontal
                : Math.max(r2MinY, Math.min(r2MaxY, r2MinY + Math.floor(Math.random() * Math.max(1, r2MaxY - r2MinY + 1))));

            p1 = { x: room1.x + room1.width - 2, y: p1Y };
            p2 = { x: room2.x + 1, y: p2Y };

        } else {
            // Vertical connection — same idea in X.
            const r1MinX = room1.x + 2;
            const r1MaxX = room1.x + room1.width - 3;
            const r2MinX = room2.x + 2;
            const r2MaxX = room2.x + room2.width - 3;

            const sharedMinX = Math.max(r1MinX, r2MinX);
            const sharedMaxX = Math.min(r1MaxX, r2MaxX);

            const p1X = sharedMinX <= sharedMaxX
                ? sharedMinX + Math.floor(Math.random() * (sharedMaxX - sharedMinX + 1))
                : Math.max(r1MinX, Math.min(r1MaxX, r1MinX + Math.floor(Math.random() * Math.max(1, r1MaxX - r1MinX + 1))));
            const p2X = sharedMinX <= sharedMaxX
                ? p1X
                : Math.max(r2MinX, Math.min(r2MaxX, r2MinX + Math.floor(Math.random() * Math.max(1, r2MaxX - r2MinX + 1))));

            p1 = { x: p1X, y: room1.y + room1.height - 2 };
            p2 = { x: p2X, y: room2.y + 1 };
        }

        const horizontalFirst = (direction === 'horizontal');

        // Abort if this corridor would run parallel to an existing corridor
        // (which would create an unwanted double-wide passage).
        if (this._wouldCreateDoubleWideCorridor(p1, p2, horizontalFirst)) {
            return;
        }

        const corridor = new Corridor(p1.x, p1.y, p2.x, p2.y);
        const tiles = corridor.getTiles(horizontalFirst);

        tiles.forEach(tile => {
            if (tile.x >= 0 && tile.x < this.width && tile.y >= 0 && tile.y < this.height) {
                this.tiles[tile.y][tile.x].type = 'floor';
            }
        });
    }


    /**
     * Check whether a proposed corridor would create a double-wide passage.
     * Returns true if >= 40% of the corridor's tiles have a neighbour that is
     * already a corridor floor tile (i.e. floor with roomId === null).
     * @param {{x:number,y:number}} p1 - Start point
     * @param {{x:number,y:number}} p2 - End point
     * @param {boolean} horizontalFirst
     * @returns {boolean}
     */
    _wouldCreateDoubleWideCorridor(p1, p2, horizontalFirst) {
        const corridor = new Corridor(p1.x, p1.y, p2.x, p2.y);
        const tiles = corridor.getTiles(horizontalFirst);

        const PARALLEL_THRESHOLD = 0.40; // abort if 40%+ tiles are adjacent to existing corridors
        let parallelCount = 0;

        for (const tile of tiles) {
            // Skip if tile is inside a room (room walls/entries are expected to be adjacent to floor)
            if (tile.x >= 0 && tile.x < this.width && tile.y >= 0 && tile.y < this.height) {
                const self = this.tiles[tile.y][tile.x];
                // If the tile itself will land in a room, ignore it (expected overlap at entry/exit)
                if (self.roomId !== null) continue;
            }

            // Check 4-directional neighbours for existing corridor tiles
            const neighbors = [
                { x: tile.x + 1, y: tile.y },
                { x: tile.x - 1, y: tile.y },
                { x: tile.x, y: tile.y + 1 },
                { x: tile.x, y: tile.y - 1 },
            ];

            for (const n of neighbors) {
                if (n.x >= 0 && n.x < this.width && n.y >= 0 && n.y < this.height) {
                    const nt = this.tiles[n.y][n.x];
                    // Neighbour is a corridor tile (floor, not inside any room)
                    if (nt.type === 'floor' && nt.roomId === null) {
                        parallelCount++;
                        break; // only count each proposed tile once
                    }
                }
            }
        }

        return tiles.length > 0 && (parallelCount / tiles.length) >= PARALLEL_THRESHOLD;
    }

    /**
     * Create a room by setting its tiles to floor
     * Note: Only the inner area becomes floor, leaving a 1-tile wall border
     * @param {Room} room - The room to create
     */
    createRoom(room) {
        // Create floor only in the inner area, leaving walls on the perimeter
        for (let y = room.y + 1; y < room.y + room.height - 1; y++) {
            for (let x = room.x + 1; x < room.x + room.width - 1; x++) {
                this.tiles[y][x].type = 'floor';
                this.tiles[y][x].roomId = room.id;
            }
        }
    }



    spawnEntities(game) {
        SpawnSystem.spawnEntities(this, game);
    }



    /**
     * Get the room that contains the given coordinates
     * Includes room floor and corridor connections at room boundaries
     * @param {number} x - X coordinate
     * @param {number} y - Y coordinate
     * @returns {Room|null} The room containing the coordinates, or null if not in any room
     */
    getRoomAt(x, y) {
        if (x < 0 || x >= this.width || y < 0 || y >= this.height) return null;

        const tile = this.tiles[y][x];
        const tileType = tile.type;

        // Check if position is a floor or stairs tile
        if (tileType !== 'floor' && tileType !== 'stairs') {
            return null;
        }

        // 1. Check direct tile room ID (Supports irregular shapes & big rooms)
        if (tile.roomId !== null) {
            return this.rooms.find(r => r.id === tile.roomId) || null;
        }

        // 2. Fallback: Check geometric containment (for legacy/initial generation safety)
        for (const room of this.rooms) {
            if (room.containsFloor(x, y)) {
                return room;
            }
        }
        return null;
    }

    /**
     * Convert the entire floor to a single big room (Monster House / Scroll effect)
     */
    createBigRoom() {
        // 1. Define the big room
        const bigRoom = new Room(999, 1, 1, this.width - 2, this.height - 2);
        this.rooms = [bigRoom]; // Replace all rooms with this one

        // 2. Update all tiles
        for (let y = 1; y < this.height - 1; y++) {
            for (let x = 1; x < this.width - 1; x++) {
                const tile = this.tiles[y][x];

                // Turn walls to floor
                if (tile.type === 'wall') {
                    tile.type = 'floor';
                }

                // Assign to big room
                if (tile.type === 'floor' || tile.type === 'stairs') {
                    tile.roomId = bigRoom.id;
                }
            }
        }

        // Note: Border walls remain as walls
    }

    /**
     * Check if a position is in a corridor (floor tile not in any room)
     * @param {number} x - X coordinate
     * @param {number} y - Y coordinate
     * @returns {boolean}
     */
    isInCorridor(x, y) {
        if (x < 0 || x >= this.width || y < 0 || y >= this.height) return false;
        const tileType = this.tiles[y][x].type;
        if (tileType !== 'floor' && tileType !== 'stairs') return false;
        return this.getRoomAt(x, y) === null;
    }



    /**
     * Find nearest empty tile (no item, no trap, walkable) spiraling out from center
     * @param {number} startX - Center X
     * @param {number} startY - Center Y
     * @param {number} maxRadius - Maximum search radius
     * @returns {Object|null} - {x, y} or null if not found
     */
    findNearestEmptyTile(startX, startY, maxRadius = 5) {
        // Spiral search
        // r=1 to maxRadius
        // For each radius, check perimeter

        // Check center first (if valid)
        if (this.isValidDropTile(startX, startY)) {
            return { x: startX, y: startY };
        }

        for (let r = 1; r <= maxRadius; r++) {
            // Top row
            for (let x = startX - r; x <= startX + r; x++) {
                if (this.isValidDropTile(x, startY - r)) return { x: x, y: startY - r };
            }
            // Bottom row
            for (let x = startX - r; x <= startX + r; x++) {
                if (this.isValidDropTile(x, startY + r)) return { x: x, y: startY + r };
            }
            // Left column (excluding corners already checked)
            for (let y = startY - r + 1; y <= startY + r - 1; y++) {
                if (this.isValidDropTile(startX - r, y)) return { x: startX - r, y: y };
            }
            // Right column (excluding corners already checked)
            for (let y = startY - r + 1; y <= startY + r - 1; y++) {
                if (this.isValidDropTile(startX + r, y)) return { x: startX + r, y: y };
            }
        }

        return null;
    }

    /**
     * Check if a tile is valid for dropping an item (in bounds, floor, no item, no trap)
     */
    isValidDropTile(x, y) {
        if (x < 0 || x >= this.width || y < 0 || y >= this.height) return false;

        const tile = this.tiles[y][x];

        // specific check: wall or stairs blocks items? 
        // User said: "Empty mass (traps and other items are not allowed)"
        // Assuming wall is not allowed either. Stairs... usually items can exist on stairs in some roguelikes, but simpler to avoid "blocking" stairs if logic complicates.
        // Let's assume: floor/corridor only.

        if (tile.type !== 'floor') return false; // Block walls, stairs (maybe?)
        if (tile.item) return false;
        if (tile.trap) return false;

        // Entity? User said "empty mass (no trap or other item)". 
        // Usually you can drop items under entities.

        return true;
    }

    /**
     * Check if there is a clear Line of Sight between two points (blocked by walls)
     * using Bresenham's Line Algorithm.
     * @param {number} x0 - Start X
     * @param {number} y0 - Start Y
     * @param {number} x1 - End X
     * @param {number} y1 - End Y
     * @returns {boolean} - True if clear, false if blocked by wall
     */
    hasLineOfSight(x0, y0, x1, y1) {
        let dx = Math.abs(x1 - x0);
        let dy = Math.abs(y1 - y0);
        let sx = (x0 < x1) ? 1 : -1;
        let sy = (y0 < y1) ? 1 : -1;
        let err = dx - dy;

        let x = x0;
        let y = y0;

        while (true) {
            // Check current tile for wall
            // (Note: we don't check start/end points for 'entity' blocking, usually only walls block sight in roguelikes)
            if (x >= 0 && x < this.width && y >= 0 && y < this.height) {
                if (this.tiles[y][x].type === 'wall') {
                    // Exception: If this is the very first or very last tile, it might be weird if they are walls?
                    // But usually x0,y0 are entity positions, so they shouldn't be walls.
                    // If they are walls (e.g. tunneling), then yes, sight is blocked.
                    return false;
                }
            } else {
                return false; // Out of bounds
            }

            if (x === x1 && y === y1) break;

            let e2 = 2 * err;
            if (e2 > -dy) {
                err -= dy;
                x += sx;
            }
            if (e2 < dx) {
                err += dx;
                y += sy;
            }
        }

        return true;
    }

    /**
     * Dig a wall at the given coordinates
     * @param {number} x
     * @param {number} y
     * @returns {string} Message describing the result
     */
    dig(x, y) {
        if (x <= 0 || x >= this.width - 1 || y <= 0 || y >= this.height - 1) {
            return "ここは掘れない。（外壁）";
        }

        const tile = this.tiles[y][x];

        if (tile.isIndestructible) {
            return "この壁は硬すぎて掘れない。";
        }

        if (tile.type === 'floor') {
            return "そこは既に床だ。";
        }

        // Change to floor (Corridor by default, roomId is null)
        tile.type = 'floor';
        tile.roomId = null; // Ensure it's treated as corridor initially

        // Check if this new corridor segment connects 
        // to a room and forms a large enough space to be annexed
        this.checkRoomExpansion(x, y);

        return "壁を掘った。";
    }

    /**
     * Check if corridor tiles connected to (x, y) should be merged into an adjacent room
     * Merge condition: Connected corridor count >= 4 AND adjacent to an existing room.
     */
    /**
     * Check if corridor tiles connected to (x, y) should be merged into an adjacent room
     * Merge condition: A line of 3+ corridor tiles adjacent and parallel to a room.
     */
    checkRoomExpansion(startX, startY) {
        // 1. Flood Fill to find connected corridor tiles
        const visited = new Set();
        const queue = [{ x: startX, y: startY }];
        const corridorTiles = [];

        visited.add(`${startX},${startY}`);

        while (queue.length > 0) {
            const { x, y } = queue.shift();
            corridorTiles.push({ x, y });

            const directions = [
                { dx: 1, dy: 0 }, { dx: -1, dy: 0 },
                { dx: 0, dy: 1 }, { dx: 0, dy: -1 }
            ];

            for (const dir of directions) {
                const nx = x + dir.dx;
                const ny = y + dir.dy;

                if (nx < 0 || nx >= this.width || ny < 0 || ny >= this.height) continue;

                const neighborRequest = this.tiles[ny][nx];

                // If neighbor is a floor/stairs and is CORRIDOR (roomId === null)
                if ((neighborRequest.type === 'floor' || neighborRequest.type === 'stairs') &&
                    neighborRequest.roomId === null) {

                    if (!visited.has(`${nx},${ny}`)) {
                        visited.add(`${nx},${ny}`);
                        queue.push({ x: nx, y: ny });
                    }
                }
            }
        }

        const MERGE_THRESHOLD = 3;
        const tilesToMerge = new Map(); // Map<RoomID, Array<{x,y}>>

        // 2. Check for Horizontal Segments
        const rows = {};
        for (const t of corridorTiles) {
            if (!rows[t.y]) rows[t.y] = [];
            rows[t.y].push(t.x);
        }

        for (const yStr in rows) {
            const y = parseInt(yStr);
            const xs = rows[y].sort((a, b) => a - b);

            let segment = [];
            for (let i = 0; i < xs.length; i++) {
                if (segment.length === 0 || xs[i] === segment[segment.length - 1] + 1) {
                    segment.push(xs[i]);
                } else {
                    this.checkHorizontalSegment(segment, y, tilesToMerge, MERGE_THRESHOLD);
                    segment = [xs[i]];
                }
            }
            this.checkHorizontalSegment(segment, y, tilesToMerge, MERGE_THRESHOLD);
        }

        // 3. Check for Vertical Segments
        const cols = {};
        for (const t of corridorTiles) {
            if (!cols[t.x]) cols[t.x] = [];
            cols[t.x].push(t.y);
        }

        for (const xStr in cols) {
            const x = parseInt(xStr);
            const ys = cols[x].sort((a, b) => a - b);

            let segment = [];
            for (let i = 0; i < ys.length; i++) {
                if (segment.length === 0 || ys[i] === segment[segment.length - 1] + 1) {
                    segment.push(ys[i]);
                } else {
                    this.checkVerticalSegment(segment, x, tilesToMerge, MERGE_THRESHOLD);
                    segment = [ys[i]];
                }
            }
            this.checkVerticalSegment(segment, x, tilesToMerge, MERGE_THRESHOLD);
        }

        // 4. Apply Merges
        if (tilesToMerge.size > 0) {
            // Sort by Room ID to prioritize smaller/older rooms
            const sortedMerges = Array.from(tilesToMerge.entries()).sort((a, b) => a[0] - b[0]);

            for (const [roomId, tiles] of sortedMerges) {
                const targetRoom = this.rooms.find(r => r.id === roomId);
                if (!targetRoom) continue;

                console.log(`Expansion Triggered! Merging ${tiles.length} tiles into Room ${roomId}`);

                for (const t of tiles) {
                    const tile = this.tiles[t.y][t.x];
                    // Verify correct priority: only merge if still null (not taken by higher priority room)
                    if (tile.roomId === null) {
                        tile.roomId = roomId;
                        targetRoom.addTile(t.x, t.y);
                    }
                }
            }
        }
    }

    /**
     * Check if coordinates are within dungeon bounds
     * @param {number} x
     * @param {number} y
     * @returns {boolean}
     */
    isValid(x, y) {
        return x >= 0 && x < this.width && y >= 0 && y < this.height;
    }

    /**
     * Check horizontal segment of tiles and merge if exceeds threshold
     */
    checkHorizontalSegment(xs, y, tilesToMerge, threshold) {
        if (xs.length === 0) return;

        // Check North Adjacency (Look at y-1)
        this.checkAdjacencyAndCollectFullLength(xs.map(x => ({ x, y })), 0, -1, tilesToMerge, threshold, 'horizontal');

        // Check South Adjacency (Look at y+1)
        this.checkAdjacencyAndCollectFullLength(xs.map(x => ({ x, y })), 0, 1, tilesToMerge, threshold, 'horizontal');
    }

    checkVerticalSegment(ys, x, tilesToMerge, threshold) {
        if (ys.length === 0) return;

        // Check West Adjacency (Look at x-1)
        this.checkAdjacencyAndCollectFullLength(ys.map(y => ({ x, y })), -1, 0, tilesToMerge, threshold, 'vertical');

        // Check East Adjacency (Look at x+1)
        this.checkAdjacencyAndCollectFullLength(ys.map(y => ({ x, y })), 1, 0, tilesToMerge, threshold, 'vertical');
    }

    checkAdjacencyAndCollectFullLength(segmentTiles, dx, dy, tilesToMerge, threshold, type) {
        // New Logic: Scan through the segment and identify SUB-SEGMENTS adjacent to specific rooms.
        // This allows a long corridor to partially merge into a room, or merge into multiple rooms.

        let currentRoomId = null;
        let currentRun = [];

        const processRun = (run, roomId) => {
            if (run.length === 0) return;

            // Check neighbors to determine effective length (including existing room tiles)
            let totalLength = run.length;

            // Scan Backwards
            let current = (type === 'horizontal') ? run[0].x - 1 : run[0].y - 1;
            while (true) {
                const cx = (type === 'horizontal') ? current : run[0].x;
                const cy = (type === 'horizontal') ? run[0].y : current;

                if (cx < 0 || cy < 0 || cx >= this.width || cy >= this.height) break;

                const tile = this.tiles[cy][cx];
                const nx = cx + dx;
                const ny = cy + dy;

                if (nx < 0 || ny < 0 || nx >= this.width || ny >= this.height) break;
                const neighbor = this.tiles[ny][nx];

                const isJoined = (tile.roomId === roomId);
                const isAdjacent = (tile.roomId === null && (tile.type === 'floor' || tile.type === 'stairs') && neighbor.roomId === roomId);

                if (isJoined || isAdjacent) {
                    totalLength++;
                    current--;
                } else {
                    break;
                }
            }

            // Scan Forwards
            current = (type === 'horizontal') ? run[run.length - 1].x + 1 : run[run.length - 1].y + 1;
            while (true) {
                const cx = (type === 'horizontal') ? current : run[0].x;
                const cy = (type === 'horizontal') ? run[0].y : current;

                if (cx < 0 || cy < 0 || cx >= this.width || cy >= this.height) break;

                const tile = this.tiles[cy][cx];
                const nx = cx + dx;
                const ny = cy + dy;

                if (nx < 0 || ny < 0 || nx >= this.width || ny >= this.height) break;
                const neighbor = this.tiles[ny][nx];

                const isJoined = (tile.roomId === roomId);
                const isAdjacent = (tile.roomId === null && (tile.type === 'floor' || tile.type === 'stairs') && neighbor.roomId === roomId);

                if (isJoined || isAdjacent) {
                    totalLength++;
                    current++;
                } else {
                    break;
                }
            }

            if (totalLength >= threshold) {
                if (!tilesToMerge.has(roomId)) {
                    tilesToMerge.set(roomId, []);
                }
                const list = tilesToMerge.get(roomId);
                for (const t of run) {
                    if (!list.some(existing => existing.x === t.x && existing.y === t.y)) {
                        list.push(t);
                    }
                }
            }
        };

        for (const t of segmentTiles) {
            const nx = t.x + dx;
            const ny = t.y + dy;

            let neighborRoomId = null;

            if (nx >= 0 && nx < this.width && ny >= 0 && ny < this.height) {
                const neighbor = this.tiles[ny][nx];
                if ((neighbor.type === 'floor' || neighbor.type === 'stairs') && neighbor.roomId !== null) {
                    neighborRoomId = neighbor.roomId;
                }
            }

            if (neighborRoomId !== currentRoomId) {
                if (currentRoomId !== null) {
                    processRun(currentRun, currentRoomId);
                }
                currentRoomId = neighborRoomId;
                currentRun = (neighborRoomId !== null) ? [t] : [];
            } else {
                if (currentRoomId !== null) {
                    currentRun.push(t);
                }
            }
        }

        // Process final run
        if (currentRoomId !== null) {
            processRun(currentRun, currentRoomId);
        }
    }

    /**
     * Check if a proposed corridor has issues:
     * 1. Overlaps room walls (destroys walls)
     * 2. Runs adjacent/parallel to existing corridors (double-wide corridors)
     * @param {Object} c1 - Start point
     * @param {Object} c2 - End point
     * @param {boolean} horizontalFirst
     * @returns {boolean} True if issues detected
     */
    checkCorridorIssues(c1, c2, horizontalFirst) {
        const corridor = new Corridor(c1.x, c1.y, c2.x, c2.y);
        const tiles = corridor.getTiles(horizontalFirst);

        let wallOverlapCount = 0;
        let parallelAdjacencyCount = 0;

        for (const tile of tiles) {
            // 1. Wall Overlap Check
            for (const room of this.rooms) {
                if (room.isWall(tile.x, tile.y)) {
                    wallOverlapCount++;
                }
            }

            // 2. Parallel Adjacency Check
            const neighbors = [
                { x: tile.x + 1, y: tile.y },
                { x: tile.x - 1, y: tile.y },
                { x: tile.x, y: tile.y + 1 },
                { x: tile.x, y: tile.y - 1 }
            ];

            for (const n of neighbors) {
                if (n.x >= 0 && n.x < this.width && n.y >= 0 && n.y < this.height) {
                    const neighborTile = this.tiles[n.y][n.x];

                    // If neighbor is floor/stairs
                    if (neighborTile.type === 'floor' || neighborTile.type === 'stairs') {
                        // Ignore if neighbor is in a room (rooms naturally have floors)
                        // We only care if we are running next to an EXISTING CORRIDOR (roomId === null)
                        if (neighborTile.roomId === null) {

                            // Also, we must ignore the connection points to the current rooms.
                            const inStartRoom = this.getRoomAt(tile.x, tile.y) === this.getRoomAt(c1.x, c1.y);
                            const inEndRoom = this.getRoomAt(tile.x, tile.y) === this.getRoomAt(c2.x, c2.y);

                            if (!inStartRoom && !inEndRoom) {
                                parallelAdjacencyCount++;
                            }
                        }
                    }
                }
            }
        }

        // Tolerance:
        // Wall Overlaps: > 2 (Entry + Exit = 2 overlaps is normal)
        // Parallel: > 1 (Single touch is fine, consecutive is not)
        return wallOverlapCount > 2 || parallelAdjacencyCount > 1;
    }
}
