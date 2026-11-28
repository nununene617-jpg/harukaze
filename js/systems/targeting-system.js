export const TargetingSystem = {
    /**
     * Get valid targets based on targeting definition
     * @param {Entity} user 
     * @param {Object} targetingDef 
     * @param {Game} game 
     * @returns {Array<Entity>}
     */
    getTargets(user, targetingDef, game) {
        if (!targetingDef) return [];

        switch (targetingDef.type) {
            case 'line':
                return this.getLineTargets(user, targetingDef.range, game);
            case 'room':
                return this.getRoomTargets(user, game);
            case 'floor':
                return this.getFloorTargets(user, game);
            case 'self':
                return [user];
            case 'adjacent':
                return this.getAdjacentTarget(user, game);
            default:
                console.warn(`Unknown targeting type: ${targetingDef.type}`);
                return [];
        }
    },

    /**
     * Get targets in a line (penetrating, blocked by walls)
     * Matches logic from SkillManager.executeLineAttack
     */
    getLineTargets(user, range = 5, game) {
        const targets = [];
        const dx = user.direction.x;
        const dy = user.direction.y;

        for (let r = 1; r <= range; r++) {
            const tx = user.x + (dx * r);
            const ty = user.y + (dy * r);

            // Bounds check
            if (tx < 0 || tx >= game.dungeon.width || ty < 0 || ty >= game.dungeon.height) break;

            const tile = game.dungeon.tiles[ty][tx];
            if (tile.type === 'wall') {
                break; // Wall blocks line
            }

            if (tile.entity && tile.entity !== user) {
                targets.push(tile.entity);
            }
        }
        return targets;
    },

    /**
     * Get targets in the same room
     * Matches logic from SkillManager.executeRoomAttack
     */
    getRoomTargets(user, game) {
        // Find room user is in
        const room = game.dungeon.getRoomAt(user.x, user.y);
        if (!room) return []; // Not in a room

        const targets = [];

        // Check against all entities in TurnManager
        for (const entity of game.turnManager.entities) {
            if (entity === user || entity.dead) continue;

            // Check if entity is inside the room rect
            if (entity.x >= room.x && entity.x < room.x + room.width &&
                entity.y >= room.y && entity.y < room.y + room.height) {
                targets.push(entity);
            }
        }

        // Check player separately (if TurnManager doesn't include player in entities list usually)
        // Note: TurnManager.entities DOES include player in some implementations, but let's be safe 
        // and check simple existence. If player is in entities, set check avoids dupe.
        // Actually TurnManager.entities usually only has enemies? 
        // Checking TurnManager.js: "this.entities = []" populated with enemies. Player is separate "this.player".

        const player = game.player;
        if (player && player !== user && !player.dead) {
            if (player.x >= room.x && player.x < room.x + room.width &&
                player.y >= room.y && player.y < room.y + room.height) {

                // Avoid duplication if player somehow in entities
                if (!targets.includes(player)) {
                    targets.push(player);
                }
            }
        }

        return targets;
    },

    /**
     * Get all targets on the floor
     * Matches logic from SkillManager.executeFloorAttack
     */
    getFloorTargets(user, game) {
        const targets = [];

        // All enemies
        for (const entity of game.turnManager.entities) {
            if (entity === user || entity.dead) continue;
            targets.push(entity);
        }

        // Player
        const player = game.player;
        if (player && player !== user && !player.dead) {
            if (!targets.includes(player)) {
                targets.push(player);
            }
        }

        return targets;
    },

    /**
     * Get target in front (adjacent)
     */
    getAdjacentTarget(user, game) {
        const tx = user.x + user.direction.x;
        const ty = user.y + user.direction.y;

        if (tx >= 0 && tx < game.dungeon.width && ty >= 0 && ty < game.dungeon.height) {
            const tile = game.dungeon.tiles[ty][tx];
            if (tile.entity && tile.entity !== user) {
                return [tile.entity];
            }
        }
        return [];
    }
};
