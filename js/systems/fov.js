import { MAP_WIDTH, MAP_HEIGHT } from '../core/constants.js';

export class FOV {
    constructor(dungeon) {
        this.dungeon = dungeon;
    }

    update(playerX, playerY, radius) {
        if (!this.dungeon.tiles || !this.dungeon.tiles[playerY] || !this.dungeon.tiles[playerY][playerX]) {
            console.error("Invalid dungeon tiles or player position");
            return;
        }

        // ... Existing logic ...
        // (Truncated for tool efficiency, relying on finding Game.updateFOV instead)
        // Wait, I am replacing FOV.js content here? No, I should check Game.js first.
        // ABORT REPLACE.


        const width = this.dungeon.width;
        const height = this.dungeon.height;

        // Reset visibility
        for (let y = 0; y < height; y++) {
            for (let x = 0; x < width; x++) {
                this.dungeon.tiles[y][x].visible = false;
            }
        }

        this.dungeon.tiles[playerY][playerX].visible = true;
        this.dungeon.tiles[playerY][playerX].discovered = true;
        this.dungeon.tiles[playerY][playerX].explored = true;

        // Check if player is in a room
        const playerRoom = this.dungeon.getRoomAt(playerX, playerY);

        if (playerRoom) {
            // Player is in a room: reveal entire room
            this.revealRoom(playerRoom);
            // Also reveal adjacent corridor tiles (1 tile into corridors)
            this.revealAdjacentCorridors(playerRoom);

            // NEW: Check for adjacent DIFFERENT rooms (e.g. rooms merged/connected by digging)
            const adjacentRooms = new Set();
            for (let dy = -1; dy <= 1; dy++) {
                for (let dx = -1; dx <= 1; dx++) {
                    if (dx === 0 && dy === 0) continue;

                    const nx = playerX + dx;
                    const ny = playerY + dy;

                    if (nx >= 0 && nx < width && ny >= 0 && ny < height) {
                        const tile = this.dungeon.tiles[ny][nx];
                        // If neighbor is part of a room AND it is NOT current room
                        if (tile.roomId !== null && tile.roomId !== playerRoom.id) {
                            const neighborRoom = this.dungeon.rooms.find(r => r.id === tile.roomId);
                            if (neighborRoom) {
                                adjacentRooms.add(neighborRoom);
                            }
                        }
                    }
                }
            }
            // Reveal them
            adjacentRooms.forEach(room => this.revealRoom(room));
        } else {
            // Player is in corridor: reveal 'radius' tiles in all 8 directions
            this.revealCorridor(playerX, playerY, radius);

            // NEW: Check if adjacent to any room (e.g. standing in doorway or dug tunnel)
            // If so, reveal that room
            const adjacentRooms = new Set();
            for (let dy = -1; dy <= 1; dy++) {
                for (let dx = -1; dx <= 1; dx++) {
                    if (dx === 0 && dy === 0) continue;

                    const nx = playerX + dx;
                    const ny = playerY + dy;

                    if (nx >= 0 && nx < width && ny >= 0 && ny < height) {
                        const tile = this.dungeon.tiles[ny][nx];
                        // If neighbor is part of a room
                        if (tile.roomId !== null) {
                            const room = this.dungeon.rooms.find(r => r.id === tile.roomId);
                            if (room) {
                                adjacentRooms.add(room);
                            }
                        }
                    }
                }
            }

            // Reveal all adjacent rooms
            adjacentRooms.forEach(room => this.revealRoom(room));
        }
    }

    /**
     * Reveal entire room (floor and walls)
     */
    revealRoom(room) {
        // Get all floor tiles (original rect + extra tiles from expansion)
        const allTiles = room.getAllTiles();

        for (const pos of allTiles) {
            // Reveal the floor tile itself
            if (pos.x >= 0 && pos.x < this.dungeon.width && pos.y >= 0 && pos.y < this.dungeon.height) {
                const tile = this.dungeon.tiles[pos.y][pos.x];
                tile.visible = true;
                tile.discovered = true;
                tile.explored = true;

                // Mark items/traps/stairs as seen for minimap
                // Update: Set flag to mimic current state
                tile.itemSeen = !!tile.item;
                tile.trapSeen = (tile.trap && tile.trap.discovered);
                tile.stairsSeen = (tile.type === 'stairs');
            }

            // Reveal surrounding walls (including corners)
            for (let dy = -1; dy <= 1; dy++) {
                for (let dx = -1; dx <= 1; dx++) {
                    const wx = pos.x + dx;
                    const wy = pos.y + dy;

                    if (wx >= 0 && wx < this.dungeon.width && wy >= 0 && wy < this.dungeon.height) {
                        const wallTile = this.dungeon.tiles[wy][wx];
                        // If it's a wall, reveal it
                        // (Note: we reveal visible walls around the room floor)
                        if (wallTile.type === 'wall') {
                            wallTile.visible = true;
                            wallTile.discovered = true;
                            wallTile.explored = true;
                        }
                    }
                }
            }
        }
    }

    /**
     * Reveal 1 tile into adjacent corridors from room
     */
    revealAdjacentCorridors(room) {
        // Get all floor tiles (original rect + extra tiles)
        const allTiles = room.getAllTiles();

        for (const pos of allTiles) {
            // Check 8 directions from this floor tile
            const dirs = [
                [-1, -1], [0, -1], [1, -1],
                [-1, 0], [1, 0],
                [-1, 1], [0, 1], [1, 1]
            ];

            for (const [dx, dy] of dirs) {
                const checkX = pos.x + dx;
                const checkY = pos.y + dy;

                if (checkX >= 0 && checkX < this.dungeon.width &&
                    checkY >= 0 && checkY < this.dungeon.height) {

                    // If it's a corridor tile (floor not in ANY room)
                    if (this.dungeon.isInCorridor(checkX, checkY)) {
                        const tile = this.dungeon.tiles[checkY][checkX];
                        tile.visible = true;
                        tile.discovered = true;
                        tile.explored = true;

                        // Mark items/traps/stairs as seen for minimap
                        // Update: Set flag to mimic current state
                        tile.itemSeen = !!tile.item;
                        tile.trapSeen = (tile.trap && tile.trap.discovered);
                        tile.stairsSeen = (tile.type === 'stairs');

                        // Also reveal surrounding walls of this corridor tile
                        for (let wy = -1; wy <= 1; wy++) {
                            for (let wx = -1; wx <= 1; wx++) {
                                const wallX = checkX + wx;
                                const wallY = checkY + wy;

                                if (wallX >= 0 && wallX < this.dungeon.width &&
                                    wallY >= 0 && wallY < this.dungeon.height) {
                                    const wallTile = this.dungeon.tiles[wallY][wallX];
                                    if (wallTile.type === 'wall') {
                                        wallTile.visible = true;
                                        wallTile.discovered = true;
                                        wallTile.explored = true;
                                    }
                                }
                            }
                        }
                    }
                }
            }
        }
    }

    /**
     * Reveal corridor in a square area (Chebyshev distance)
     */
    revealCorridor(cx, cy, range) {
        // Optimization: Clamp to dungeon bounds to avoid excessive iterations
        const startY = Math.max(0, cy - range);
        const endY = Math.min(this.dungeon.height - 1, cy + range);
        const startX = Math.max(0, cx - range);
        const endX = Math.min(this.dungeon.width - 1, cx + range);

        for (let y = startY; y <= endY; y++) {
            for (let x = startX; x <= endX; x++) {
                const tile = this.dungeon.tiles[y][x];
                tile.visible = true;
                tile.discovered = true;
                tile.explored = true;

                // Mark items/traps/stairs as seen for minimap
                // Update: Set flag to mimic current state
                tile.itemSeen = !!tile.item;
                tile.trapSeen = (tile.trap && tile.trap.discovered);
                tile.stairsSeen = (tile.type === 'stairs');
            }
        }
    }

}
