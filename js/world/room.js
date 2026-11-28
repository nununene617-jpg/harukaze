export class Room {
    constructor(id, x, y, width, height) {
        this.id = id; // Unique Room ID
        this.x = x;
        this.y = y;
        this.width = width;
        this.height = height;

        // Calculate center coordinates
        this.centerX = Math.floor(x + width / 2);
        this.centerX = Math.floor(x + width / 2);
        this.centerY = Math.floor(y + height / 2);

        this.type = 'normal'; // 'normal', 'shop', etc.
        this.extraTiles = []; // Tiles added via expansion
    }

    /**
     * Get the center point of the room
     * @returns {{x: number, y: number}}
     */
    getCenter() {
        return {
            x: Math.floor(this.x + this.width / 2),
            y: Math.floor(this.y + this.height / 2)
        };
    }

    /**
     * Get a random position inside the room (excluding walls)
     * @returns {{x: number, y: number}}
     */
    getRandomPosition() {
        return {
            x: Math.floor(Math.random() * (this.width - 2)) + this.x + 1,
            y: Math.floor(Math.random() * (this.height - 2)) + this.y + 1
        };
    }

    /**
     * Check if this room intersects with another room
     * @param {Room} other - The other room to check
     * @param {number} padding - Minimum distance between rooms (default: 1)
     * @returns {boolean}
     */
    intersects(other, padding = 1) {
        return !(
            other.x > this.x + this.width + padding ||
            other.x + other.width + padding < this.x ||
            other.y > this.y + this.height + padding ||
            other.y + other.height + padding < this.y
        );
    }

    /**
     * Check if a point is inside this room
     * @param {number} x - X coordinate
     * @param {number} y - Y coordinate
     * @returns {boolean}
     */
    contains(x, y) {
        return x >= this.x && x < this.x + this.width &&
            y >= this.y && y < this.y + this.height;
    }

    /**
     * Get all floor tiles in this room (excluding walls)
     * @returns {Array<{x: number, y: number}>}
     */
    getFloorTiles() {
        const tiles = [];
        for (let y = this.y + 1; y < this.y + this.height - 1; y++) {
            for (let x = this.x + 1; x < this.x + this.width - 1; x++) {
                tiles.push({ x, y });
            }
        }
        return tiles;
    }

    /**
     * Check if a point is on the perimeter (outer edge floor) of the room
     * @param {number} x - X coordinate
     * @param {number} y - Y coordinate
     * @returns {boolean}
     */
    isOnPerimeter(x, y) {
        // Check if point is on the outer floor tiles (not walls)
        const isInnerFloor = x > this.x && x < this.x + this.width - 1 &&
            y > this.y && y < this.y + this.height - 1;

        if (!isInnerFloor) return false;

        // Is on perimeter if it's one tile away from the wall
        return x === this.x + 1 || x === this.x + this.width - 2 ||
            y === this.y + 1 || y === this.y + this.height - 2;
    }

    /**
     * Check if a point is inside the room floor (excluding walls)
     * @param {number} x - X coordinate
     * @param {number} y - Y coordinate
     * @returns {boolean}
     */
    containsFloor(x, y) {
        // Check rect
        if (x > this.x && x < this.x + this.width - 1 &&
            y > this.y && y < this.y + this.height - 1) {
            return true;
        }

        // Check extra tiles
        return this.extraTiles.some(t => t.x === x && t.y === y);
    }

    /**
     * Check if a point is on the room's wall (perimeter)
     * @param {number} x
     * @param {number} y
     * @returns {boolean}
     */
    isWall(x, y) {
        // Basic rectangular check
        if (x < this.x || x >= this.x + this.width || y < this.y || y >= this.y + this.height) {
            return false;
        }

        // It's inside bounds. It's a wall if it's NOT floor (and not extra tiles, though extra tiles are usually floor)
        // Simplification: just check the rect perimeter
        return (x === this.x || x === this.x + this.width - 1 ||
            y === this.y || y === this.y + this.height - 1);
    }

    /**
     * Add an extra tile to this room (expansion)
     * @param {number} x
     * @param {number} y
     */
    addTile(x, y) {
        if (!this.containsFloor(x, y)) {
            this.extraTiles.push({ x, y });
        }
    }

    /**
     * Get all floor tiles belonging to this room (Ref + Extra)
     */
    getAllTiles() {
        const tiles = this.getFloorTiles();
        return tiles.concat(this.extraTiles);
    }
}
