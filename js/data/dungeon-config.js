
/**
 * Dungeon Generation Configuration
 * Defines parameters for dungeon layout, room generation, and entity spawning.
 */
export const DUNGEON_CONFIG = {
    // Default settings applicable to all floors unless overridden
    default: {
        // Room Generation
        maxRooms: 8,           // Maximum number of rooms per floor
        minRoomSize: 6,        // Minimum width/height of a room
        maxRoomSize: 12,       // Maximum width/height of a room
        maxAttempts: 20,       // Max attempts to place a room without overlap

        // Map Branching & Big Rooms
        extraCorridorChance: 0.45, // Probability of adding an extra corridor between adjacent rooms (creates loops/branches)
        bigRoomChance: 0.35,       // Probability that a big room (2-cell span) generates on this floor
        bigRoomMaxCount: 2,        // Max number of big rooms per floor

        // Shop Generation
        shopChance: 0.20,      // Probability of a shop generating on the floor (0.0 - 1.0)

        // Entity Spawning (per room)
        // Note: Actual spawn counts are random between min and max
        enemiesPerRoom: { min: 1, max: 2 },
        itemsPerRoom: { min: 1, max: 2 },
        trapsPerRoom: { min: 1, max: 2 },

        // Spawn Logic Safety Limits
        maxEnemySpawnAttempts: 50, // Max attempts to find valid spot for enemy
        maxTrapSpawnAttempts: 30,  // Max attempts to find valid spot for trap

        // Enemy AI State
        enemyDormantChance: 0.70, // Probability of enemy starting in 'dormant' state

        // Monster House (Big Room) Chance - Currently not implemented in main logic but good to have
        bigRoomChance: 0.0
    },

    // Floor-specific overrides (Example)
    // floors: {
    //     5: { maxRooms: 5, enemiesPerRoom: { min: 2, max: 3 } } // Boss floor?
    // }
};

/**
 * Helper to get config for a specific floor
 * @param {number} floor - Current floor number
 * @param {string} key - Configuration key (e.g., 'maxRooms')
 * @returns {any} - Configured value or default
 */
export function getDungeonConfig(floor, key) {
    // Check for floor-specific override
    if (DUNGEON_CONFIG.floors && DUNGEON_CONFIG.floors[floor] && DUNGEON_CONFIG.floors[floor][key] !== undefined) {
        return DUNGEON_CONFIG.floors[floor][key];
    }
    // Return default
    return DUNGEON_CONFIG.default[key];
}
