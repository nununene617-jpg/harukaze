export class Tile {
    constructor(type) {
        this.type = type; // 'wall', 'floor', 'stairs'
        this.visible = false;
        this.explored = false;
        this.entity = null; // Reference to entity standing here
        this.item = null;   // Reference to item here
        this.trap = null;   // Reference to trap here

        // Track if item/trap/stairs were seen (for minimap persistence)
        this.itemSeen = false;
        this.trapSeen = false;
        this.stairsSeen = false;

        // Shop tile
        this.isShop = false;

        // Indestructible tile (cannot be dug)
        this.isIndestructible = false;

        // Room ID (if part of a room)
        this.roomId = null;
    }

    isWalkable() {
        return this.type !== 'wall' && !this.entity;
    }

    // Check if it blocks line of sight
    isTransparent() {
        return this.type !== 'wall';
    }
}
