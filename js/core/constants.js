export const TILE_SIZE = 16;
export const MAP_WIDTH = 50;
export const MAP_HEIGHT = 50;
export const VIEWPORT_WIDTH = 64; // Tiles visible horizontally (1024px)
export const VIEWPORT_HEIGHT = 48; // Tiles visible vertically (768px)

// Gameplay Constants
export const DEFAULT_VISION_RANGE = 1;

export const CANVAS_WIDTH = VIEWPORT_WIDTH * TILE_SIZE;
export const CANVAS_HEIGHT = VIEWPORT_HEIGHT * TILE_SIZE;

export const COLORS = {
    WALL: '#444',
    FLOOR: '#222',
    PLAYER: '#0f0',
    ENEMY: '#f00',
    ITEM: '#ff0',
    STAIRS: '#0ff',
    VISIBLE_MASK: 'rgba(0, 0, 0, 0)',
    EXPLORED_MASK: 'rgba(0, 0, 0, 0.5)',
    UNSEEN_MASK: 'rgba(0, 0, 0, 1)'
};

export const DIRECTIONS = {
    N: { x: 0, y: -1 },
    NE: { x: 1, y: -1 },
    E: { x: 1, y: 0 },
    SE: { x: 1, y: 1 },
    S: { x: 0, y: 1 },
    SW: { x: -1, y: 1 },
    W: { x: -1, y: 0 },
    NW: { x: -1, y: -1 },
    NONE: { x: 0, y: 0 }
};
