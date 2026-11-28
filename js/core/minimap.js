export class Minimap {
    constructor(game) {
        this.game = game;
        this.width = game.canvas.width; // Use game canvas dimensions for positioning
        this.ctx = game.ctx;
        this.minimapSize = 150;
        this.margin = 10;

        // Offscreen canvas for static elements (walls, floors, stairs, seen items)
        this.staticCanvas = document.createElement('canvas');
        this.staticCanvas.width = this.minimapSize;
        this.staticCanvas.height = this.minimapSize;
        this.staticCtx = this.staticCanvas.getContext('2d');

        this.needsUpdate = true;
        this.lastDungeonFloor = -1;
    }

    invalidate() {
        this.needsUpdate = true;
    }

    /**
     * Update the static part of the minimap (expensive, call only when needed)
     */
    updateStaticMap() {
        if (!this.game.dungeon) return;

        this.staticCtx.clearRect(0, 0, this.minimapSize, this.minimapSize);

        // Background
        this.staticCtx.fillStyle = 'rgba(0, 0, 0, 0.7)';
        this.staticCtx.fillRect(0, 0, this.minimapSize, this.minimapSize);

        this.staticCtx.strokeStyle = '#666';
        this.staticCtx.lineWidth = 2;
        this.staticCtx.strokeRect(0, 0, this.minimapSize, this.minimapSize);

        const scale = this.minimapSize / Math.max(this.game.dungeon.width, this.game.dungeon.height);

        // Draw discovered tiles
        for (let y = 0; y < this.game.dungeon.height; y++) {
            for (let x = 0; x < this.game.dungeon.width; x++) {
                const tile = this.game.dungeon.tiles[y][x];
                if (!tile.explored) continue;

                const px = x * scale;
                const py = y * scale;
                const size = Math.max(1, scale);

                // Floor/Wall
                if (tile.type === 'floor' || tile.type === 'stairs') {
                    this.staticCtx.fillStyle = tile.visible ? '#888' : '#333';
                    this.staticCtx.fillRect(px, py, size, size);
                } else if (tile.type === 'wall') {
                    this.staticCtx.fillStyle = tile.visible ? '#aaa' : '#555';
                    this.staticCtx.fillRect(px, py, size, size);
                }

                // Stairs
                if (tile.stairsSeen) {
                    this.staticCtx.fillStyle = tile.visible ? '#0ff' : '#088';
                    this.staticCtx.fillRect(px, py, Math.max(2, scale), Math.max(2, scale));
                }

                // Items
                if (tile.itemSeen) {
                    this.staticCtx.fillStyle = tile.visible ? '#ff0' : '#880';
                    this.staticCtx.fillRect(px, py, Math.max(2, scale), Math.max(2, scale));
                }

                // Traps
                if (tile.trapSeen) {
                    this.staticCtx.fillStyle = tile.visible ? '#f90' : '#630';
                    this.staticCtx.fillRect(px, py, Math.max(2, scale), Math.max(2, scale));
                }
            }
        }

        this.needsUpdate = false;
        this.lastDungeonFloor = this.game.dungeon.floor;
    }

    /**
     * Render the minimap
     */
    render() {
        if (!this.game.dungeon) return;

        // Check if floor changed (force update)
        if (this.game.dungeon.floor !== this.lastDungeonFloor) {
            this.needsUpdate = true;
        }

        // Update static map if needed
        if (this.needsUpdate) {
            this.updateStaticMap();
        }

        const minimapX = this.game.canvas.width - this.minimapSize - this.margin;
        const minimapY = this.margin;

        // Draw static map
        this.ctx.drawImage(this.staticCanvas, minimapX, minimapY);

        // Scale for dynamic entities
        const scale = this.minimapSize / Math.max(this.game.dungeon.width, this.game.dungeon.height);

        // Draw Enemies (Dynamic)
        if (this.game.turnManager && this.game.turnManager.entities) {
            this.game.turnManager.entities.forEach(entity => {
                if (entity === this.game.player) return; // Skip player (drawn later)
                if (entity.dead) return;

                // Only draw if on a visible tile
                if (this.game.dungeon.tiles[entity.y] &&
                    this.game.dungeon.tiles[entity.y][entity.x] &&
                    this.game.dungeon.tiles[entity.y][entity.x].visible) {

                    const ex = minimapX + entity.x * scale;
                    const ey = minimapY + entity.y * scale;
                    this.ctx.fillStyle = '#f00'; // Red for enemies
                    this.ctx.fillRect(ex, ey, Math.max(2, scale), Math.max(2, scale));
                }
            });
        }

        // Draw Player (Dynamic)
        if (this.game.player) {
            const playerPx = minimapX + this.game.player.x * scale;
            const playerPy = minimapY + this.game.player.y * scale;
            this.ctx.fillStyle = '#0f0';
            this.ctx.fillRect(playerPx - 1, playerPy - 1, Math.max(3, scale * 2), Math.max(3, scale * 2));
        }
    }
}
