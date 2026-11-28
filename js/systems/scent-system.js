
export class ScentSystem {
    constructor(game) {
        this.game = game;
        // Scent map: tracks player scent on tiles
        // Map<"x,y", { strength: number, turnsRemaining: number, type: string, sourceEntity: Entity, timestamp: number }>
        this.scentMap = new Map();

        // Configuration
        this.scentDurationDivisor = 4; // strength / 4 = turns
        this.maxScentDuration = 8;     // max turns

        // Turn counter for timestamps
        this.currentTurn = 0;
    }

    /**
     * Clear all scents (e.g., on floor change)
     */
    reset() {
        this.scentMap.clear();
    }

    /**
     * Add scent to a tile using BFS flood-fill (respects walls)
     * @param {number} x - X position
     * @param {number} y - Y position
     * @param {number} strength - Scent strength
     * @param {string} type - Type of scent (default: 'player')
     * @param {Entity} sourceEntity - Entity that left the scent (optional)
     */
    addScent(x, y, strength, type = 'player', sourceEntity = null) {
        const dungeon = this.game.dungeon;
        if (!dungeon) return;

        // Constants for new rules
        const SCENT_DECAY_PER_STEP = 3; // Decay per tile distance

        if (strength === 0) return;

        // BFS Initialization
        const queue = [{ x, y, strength }];
        const visited = new Set();
        const startKey = `${x},${y}`;

        visited.add(startKey);

        // Apply initial scent at source (with current timestamp)
        this.updateScentAt(x, y, strength, type, sourceEntity, this.currentTurn);

        while (queue.length > 0) {
            const current = queue.shift();

            // Calculate next strength magnitude
            const nextStrengthMag = Math.abs(current.strength) - SCENT_DECAY_PER_STEP;

            // If strength dissipates completely, stop this branch
            if (nextStrengthMag <= 0) continue;

            const nextStrength = Math.sign(current.strength) * nextStrengthMag;

            const directions = [
                { dx: 0, dy: -1 }, { dx: 1, dy: -1 }, { dx: 1, dy: 0 }, { dx: 1, dy: 1 },
                { dx: 0, dy: 1 }, { dx: -1, dy: 1 }, { dx: -1, dy: 0 }, { dx: -1, dy: -1 }
            ];

            for (const dir of directions) {
                const nx = current.x + dir.dx;
                const ny = current.y + dir.dy;
                const key = `${nx},${ny}`;

                // Bounds check
                if (nx < 0 || nx >= dungeon.width || ny < 0 || ny >= dungeon.height) continue;

                // Visited check
                if (visited.has(key)) continue;

                // Wall check
                const tile = dungeon.tiles[ny][nx];
                if (tile.type === 'wall') continue;

                // Diagonal Corner Check
                if (dir.dx !== 0 && dir.dy !== 0) {
                    const t1 = dungeon.tiles[current.y][nx]; // Horizontal neighbor
                    const t2 = dungeon.tiles[ny][current.x]; // Vertical neighbor

                    // If either cardinal neighbor is a wall, diagonal is blocked
                    if (t1.type === 'wall' || t2.type === 'wall') continue;
                }

                visited.add(key);

                // Apply scent to map (with current timestamp)
                this.updateScentAt(nx, ny, nextStrength, type, sourceEntity, this.currentTurn);

                // Add to queue
                queue.push({ x: nx, y: ny, strength: nextStrength });
            }
        }
    }

    /**
     * Internal helper to update scent at a single tile
     * @param {number} timestamp - Turn when this scent was created
     */
    updateScentAt(x, y, strength, type, sourceEntity, timestamp) {
        const key = `${x},${y}`;

        // Get existing scent
        const existingScent = this.scentMap.get(key);

        // Decision: Replace if new scent is fresher OR stronger (and same freshness)
        let shouldReplace = false;

        if (!existingScent) {
            shouldReplace = true;
        } else {
            // Prioritize freshness (newer timestamp)
            if (timestamp > existingScent.timestamp) {
                shouldReplace = true;
            } else if (timestamp === existingScent.timestamp) {
                // Same freshness: Replace if stronger
                if (Math.abs(strength) > Math.abs(existingScent.strength)) {
                    shouldReplace = true;
                } else {
                    // Add to existing if same timestamp (e.g., multiple scent sources on same turn)
                    strength = existingScent.strength + strength;
                    shouldReplace = true;
                }
            }
            // If older timestamp, ignore this scent
        }

        if (!shouldReplace) return;

        // Neutralization check
        if (strength === 0) {
            this.scentMap.delete(key);
            return;
        }

        // Calculate turns: 1 turn per 3 strength
        const SCENT_PER_TURN = 3;
        const turnsRemaining = Math.floor(Math.abs(strength) / SCENT_PER_TURN);

        if (turnsRemaining <= 0) {
            // Remove if < 1 turn
            this.scentMap.delete(key);
            return;
        }

        // Cap max duration
        const effectiveTurns = Math.min(this.maxScentDuration, turnsRemaining);

        // Overwrite/Update existing scent
        this.scentMap.set(key, {
            strength: strength,
            turnsRemaining: effectiveTurns,
            timestamp: timestamp,
            x: x,
            y: y,
            type: type,
            sourceEntity: sourceEntity
        });
    }

    /**
     * Decay all scents by 1 turn
     * Remove scents with 0 turns remaining
     */
    decayScents() {
        const toDelete = [];

        for (const [key, scent] of this.scentMap.entries()) {
            scent.turnsRemaining--;

            if (scent.turnsRemaining <= 0) {
                toDelete.push(key);
            }
        }

        // Remove expired scents
        for (const key of toDelete) {
            this.scentMap.delete(key);
        }

        // Increment turn counter
        this.currentTurn++;
    }

    /**
     * Get scent at a specific position
     * @param {number} x - X position
     * @param {number} y - Y position
     * @returns {Object|null} - Scent data or null
     */
    getScentAt(x, y) {
        const key = `${x},${y}`;
        return this.scentMap.get(key) || null;
    }

    /**
     * Get the strongest adjacent scent (for enemy tracking)
     * Prioritizes freshness, with distance to player as tiebreaker
     * @param {number} x - Current X position
     * @param {number} y - Current Y position
     * @param {number} playerX - Player's X position (for distance tiebreaker)
     * @param {number} playerY - Player's Y position (for distance tiebreaker)
     * @returns {Object|null} - { x, y, scent } or null
     */
    getStrongestAdjacentScent(x, y, playerX = null, playerY = null) {
        const dungeon = this.game.dungeon;
        if (!dungeon) return null;

        const directions = [
            { dx: -1, dy: -1 }, { dx: 0, dy: -1 }, { dx: 1, dy: -1 },
            { dx: -1, dy: 0 }, { dx: 1, dy: 0 },
            { dx: -1, dy: 1 }, { dx: 0, dy: 1 }, { dx: 1, dy: 1 }
        ];

        let bestScent = null;
        let bestPos = null;
        let bestDistance = Infinity;

        for (const dir of directions) {
            const nx = x + dir.dx;
            const ny = y + dir.dy;

            // Bounds check
            if (nx < 0 || nx >= dungeon.width || ny < 0 || ny >= dungeon.height) continue;

            const scent = this.getScentAt(nx, ny);

            if (scent) {
                // Calculate distance to player (if player position provided)
                let distance = Infinity;
                if (playerX !== null && playerY !== null) {
                    const dx = nx - playerX;
                    const dy = ny - playerY;
                    distance = Math.sqrt(dx * dx + dy * dy);
                }

                // Prioritize by:
                // 1. Newest timestamp
                // 2. If same timestamp, closest to player
                if (!bestScent || scent.timestamp > bestScent.timestamp) {
                    // Newer scent found
                    bestScent = scent;
                    bestPos = { x: nx, y: ny };
                    bestDistance = distance;
                } else if (scent.timestamp === bestScent.timestamp && distance < bestDistance) {
                    // Same freshness, but closer to player
                    bestScent = scent;
                    bestPos = { x: nx, y: ny };
                    bestDistance = distance;
                }
            }
        }

        return bestPos ? { x: bestPos.x, y: bestPos.y, scent: bestScent } : null;
    }
}
