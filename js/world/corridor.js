export class Corridor {
    constructor(startX, startY, endX, endY) {
        this.startX = startX;
        this.startY = startY;
        this.endX = endX;
        this.endY = endY;
    }

    /**
     * Create an L-shaped corridor (horizontal then vertical, or vertical then horizontal)
     * @param {boolean} horizontalFirst - If true, create horizontal corridor first, then vertical
     * @returns {Array<{x: number, y: number}>} Array of tile coordinates
     */
    createLShaped(horizontalFirst = true) {
        const tiles = [];
        
        if (horizontalFirst) {
            // Horizontal first, then vertical
            const minX = Math.min(this.startX, this.endX);
            const maxX = Math.max(this.startX, this.endX);
            
            // Horizontal segment
            for (let x = minX; x <= maxX; x++) {
                tiles.push({ x, y: this.startY });
            }
            
            // Vertical segment
            const minY = Math.min(this.startY, this.endY);
            const maxY = Math.max(this.startY, this.endY);
            for (let y = minY; y <= maxY; y++) {
                tiles.push({ x: this.endX, y });
            }
        } else {
            // Vertical first, then horizontal
            const minY = Math.min(this.startY, this.endY);
            const maxY = Math.max(this.startY, this.endY);
            
            // Vertical segment
            for (let y = minY; y <= maxY; y++) {
                tiles.push({ x: this.startX, y });
            }
            
            // Horizontal segment
            const minX = Math.min(this.startX, this.endX);
            const maxX = Math.max(this.startX, this.endX);
            for (let x = minX; x <= maxX; x++) {
                tiles.push({ x, y: this.endY });
            }
        }
        
        return tiles;
    }

    /**
     * Create a straight corridor (horizontal or vertical)
     * @returns {Array<{x: number, y: number}>} Array of tile coordinates
     */
    createStraight() {
        const tiles = [];
        
        if (this.startX === this.endX) {
            // Vertical corridor
            const minY = Math.min(this.startY, this.endY);
            const maxY = Math.max(this.startY, this.endY);
            for (let y = minY; y <= maxY; y++) {
                tiles.push({ x: this.startX, y });
            }
        } else if (this.startY === this.endY) {
            // Horizontal corridor
            const minX = Math.min(this.startX, this.endX);
            const maxX = Math.max(this.startX, this.endX);
            for (let x = minX; x <= maxX; x++) {
                tiles.push({ x, y: this.startY });
            }
        }
        
        return tiles;
    }

    /**
     * Get all tiles in this corridor
     * @param {boolean} horizontalFirst - For L-shaped corridors, which direction first
     * @returns {Array<{x: number, y: number}>} Array of tile coordinates
     */
    getTiles(horizontalFirst = true) {
        // Check if it's a straight corridor
        if (this.startX === this.endX || this.startY === this.endY) {
            return this.createStraight();
        } else {
            return this.createLShaped(horizontalFirst);
        }
    }
}
