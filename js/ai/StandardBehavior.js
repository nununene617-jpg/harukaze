import { EnemyBehavior } from './EnemyBehavior.js';

/**
 * StandardBehavior.js
 * Implements the standard enemy AI (Patrol -> Detect -> Pursue).
 * This replaces the hardcoded logic in TurnManager.getEnemyAction.
 */
export class StandardBehavior extends EnemyBehavior {
    constructor() {
        super();
        this.name = 'standard';
    }

    getAction(enemy, game) {
        // 1. Status Effects Check
        if (enemy.isParalyzed && enemy.isParalyzed()) {
            return { type: 'wait' };
        }
        if (enemy.climaxStunTurns > 0) {
            enemy.climaxStunTurns--;
            return { type: 'wait' };
        }
        if (enemy.hasStatus('sleep')) {
            return { type: 'wait' };
        }

        const player = game.player;
        const dungeon = game.dungeon;

        // AI State Management (Wake up check)
        this.updateState(enemy, game);

        if (enemy.aiState === 'dormant' || enemy.aiState === 'stationary') {
            return { type: 'wait' };
        }

        // --- Active State Logic ---

        // 2. Vision Check & Destination Update
        const canSeePlayer = this.checkVision(enemy, player, dungeon);
        if (canSeePlayer) {
            // Player visible: Set destination to player's current position
            enemy.destination = { x: player.x, y: player.y };

            // Face player
            const dx = player.x - enemy.x;
            const dy = player.y - enemy.y;
            if (dx !== 0 || dy !== 0) {
                enemy.direction = { x: Math.sign(dx), y: Math.sign(dy) };
            }
        }

        // 3. Attack Logic
        // Attack if adjacent to PLAYER (not just destination)
        const distToPlayer = Math.max(Math.abs(player.x - enemy.x), Math.abs(player.y - enemy.y));
        if (distToPlayer <= 1 && !game.player.dead) {
            // Check for corner cutting on diagonal attacks
            const dx = player.x - enemy.x;
            const dy = player.y - enemy.y;
            if (!this.isCornerBlocked(game, enemy.x, enemy.y, dx, dy)) {
                return { type: 'attack' };
            }
            // If blocked by corner, fall through to Movement Logic to reposition
        }

        // 4. Movement Logic

        // If we have a destination:
        if (enemy.destination) {
            // Check if we reached it
            if (enemy.x === enemy.destination.x && enemy.y === enemy.destination.y) {
                // Reached destination. 
                enemy.destination = null;

                // Continue to Wander logic immediately this turn
                // This handles the case where we reached the "Last Known Position" or "Room Exit".
                // Now we wander/patrol from here.
                return this.performWander(enemy, game);
            }

            // Move towards destination
            return this.moveTowards(enemy, game, enemy.destination.x, enemy.destination.y);
        }

        // If no destination: Wander
        return this.performWander(enemy, game);
    }

    /**
     * Check if a position (x, y) is a corridor tile that connects to a specific room.
     * This is the "entrance" logic: a corridor tile adjacent to a room tile.
     */
    isAtRoomEntrance(x, y, room, dungeon) {
        if (!dungeon.isInCorridor(x, y)) return false;

        const neighbors = [
            { x: x + 1, y: y }, { x: x - 1, y: y },
            { x: x, y: y + 1 }, { x: x, y: y - 1 }
        ];

        for (const n of neighbors) {
            const neighborRoom = dungeon.getRoomAt(n.x, n.y);
            if (neighborRoom && neighborRoom === room) {
                return true;
            }
        }
        return false;
    }

    updateState(enemy, game) {
        if (enemy.aiState === 'stationary') return;

        const player = game.player;
        const dungeon = game.dungeon;
        const playerRoom = dungeon.getRoomAt(player.x, player.y);
        const enemyRoom = dungeon.getRoomAt(enemy.x, enemy.y);

        if (enemy.aiState === 'dormant') {
            // Wake condition: Player enters same room
            let shouldWake = false;
            if (playerRoom && enemyRoom && playerRoom === enemyRoom) {
                shouldWake = true;
            } else if (enemyRoom && this.isAtRoomEntrance(player.x, player.y, enemyRoom, dungeon)) {
                // Wake condition: Player at room entrance
                shouldWake = true;
            }

            if (shouldWake) {
                enemy.activate();
                enemy.destination = { x: player.x, y: player.y }; // Immediately target player
                game.log(`${enemy.name}が目を覚ました！`);
            }
            // Wake condition: Adjacent? 
            const dist = Math.max(Math.abs(player.x - enemy.x), Math.abs(player.y - enemy.y));
            if (dist <= 1) {
                enemy.activate();
                enemy.destination = { x: player.x, y: player.y };
                game.log(`${enemy.name}が目を覚ました！`);
            }
        }
    }

    checkVision(enemy, player, dungeon) {
        // Standard Shiren Vision
        const playerRoom = dungeon.getRoomAt(player.x, player.y);
        const enemyRoom = dungeon.getRoomAt(enemy.x, enemy.y);

        // 1. Same Room
        if (playerRoom && enemyRoom && playerRoom === enemyRoom) {
            return true;
        }

        // 1b. Player at Room Entrance (Visible to enemies IN the room)
        if (enemyRoom && this.isAtRoomEntrance(player.x, player.y, enemyRoom, dungeon)) {
            return true;
        }

        // 2. Hallway Vision (Line of Sight with Range)
        const dx = player.x - enemy.x;
        const dy = player.y - enemy.y;
        const dist = Math.max(Math.abs(dx), Math.abs(dy));

        if (dist <= enemy.visionRange) {
            if (dungeon.hasLineOfSight(enemy.x, enemy.y, player.x, player.y)) {
                return true;
            }
        }

        return false;
    }

    moveTowards(enemy, game, targetX, targetY) {
        const dx = targetX - enemy.x;
        const dy = targetY - enemy.y;

        if (dx === 0 && dy === 0) return { type: 'wait' };

        const signX = Math.sign(dx);
        const signY = Math.sign(dy);

        // Priority 1: Diagonal Move
        if (signX !== 0 && signY !== 0) {
            if (!this.isCornerBlocked(game, enemy.x, enemy.y, signX, signY)) {
                if (this.isValidMove(game, enemy, signX, signY)) {
                    // Update patrol direction to maintain momentum
                    enemy.lastPatrolDir = { x: signX, y: signY };
                    return { type: 'move', dx: signX, dy: signY };
                }
            }
        }

        // Priority 2: Axis Priority (Larger Distance)
        const absDx = Math.abs(dx);
        const absDy = Math.abs(dy);

        // Build candidates list for Wiggle/Side-step
        let candidates = [];

        if (absDx >= absDy) {
            // Primary: X
            candidates.push({ dx: signX, dy: 0 });
            // Secondary: Y (if needed/valid)
            if (signY !== 0) candidates.push({ dx: 0, dy: signY });

            // Wiggle: If blocked on X, try Y+1 / Y-1 (Side steps)
            // Only if we are NOT already trying to move diagonally (signY == 0)
            if (signY === 0) {
                candidates.push({ dx: signX, dy: 1 });
                candidates.push({ dx: signX, dy: -1 });
            }
        } else {
            // Primary: Y
            candidates.push({ dx: 0, dy: signY });
            // Secondary: X
            if (signX !== 0) candidates.push({ dx: signX, dy: 0 });

            // Wiggle
            if (signX === 0) {
                candidates.push({ dx: 1, dy: signY });
                candidates.push({ dx: -1, dy: signY });
            }
        }

        for (const dir of candidates) {
            // Check corner block for diagonal wiggles
            if (dir.dx !== 0 && dir.dy !== 0) {
                if (this.isCornerBlocked(game, enemy.x, enemy.y, dir.dx, dir.dy)) continue;
            }

            if (this.isValidMove(game, enemy, dir.dx, dir.dy)) {
                enemy.lastPatrolDir = { x: dir.dx, y: dir.dy };
                return { type: 'move', dx: dir.dx, dy: dir.dy };
            }
        }

        // Blocked? Wait.
        return { type: 'wait' };
    }

    performWander(enemy, game) {
        const dungeon = game.dungeon;
        const room = dungeon.getRoomAt(enemy.x, enemy.y);
        const inCorridor = dungeon.isInCorridor(enemy.x, enemy.y);

        // --- Room Logic: Go to Random Exit ---
        if (room) {
            // We are in a room but have NO destination (lost player or just spawned/woke up without seeing player).
            const exits = this.findRoomExits(room, dungeon);
            if (exits.length > 0) {
                // Filter out current position if we are standing on an exit
                const candidateExits = exits.filter(e => e.x !== enemy.x || e.y !== enemy.y);

                if (candidateExits.length > 0) {

                    // Prioritize "Forward" exits to avoid U-turns.
                    if (enemy.lastPatrolDir) {
                        const forwardExits = [];
                        const otherExits = [];

                        for (const exit of candidateExits) {
                            const dx = exit.x - enemy.x;
                            const dy = exit.y - enemy.y;
                            // Dot product with last movement direction
                            const dot = dx * enemy.lastPatrolDir.x + dy * enemy.lastPatrolDir.y;
                            if (dot > 0) {
                                forwardExits.push(exit);
                            } else {
                                otherExits.push(exit);
                            }
                        }

                        // If we have forward exits, pick from them
                        // User request: "Shortest distance". So pick Nearest of the Forward group.
                        let targetGroup = forwardExits.length > 0 ? forwardExits : otherExits;

                        targetGroup.sort((a, b) => {
                            const distA = Math.abs(a.x - enemy.x) + Math.abs(a.y - enemy.y);
                            const distB = Math.abs(b.x - enemy.x) + Math.abs(b.y - enemy.y);
                            return distA - distB;
                        });
                        enemy.patrolGoal = targetGroup[0];

                    } else {
                        // No direction history (e.g. spawned in room), just pick Nearest
                        candidateExits.sort((a, b) => {
                            const distA = Math.abs(a.x - enemy.x) + Math.abs(a.y - enemy.y);
                            const distB = Math.abs(b.x - enemy.x) + Math.abs(b.y - enemy.y);
                            return distA - distB;
                        });
                        enemy.patrolGoal = candidateExits[0];
                    }

                    // Move to the chosen goal
                    const goal = enemy.patrolGoal;
                    enemy.destination = goal;
                    return this.moveTowards(enemy, game, goal.x, goal.y);

                } else {
                    // We are in a room with exits, but candidates are empty.
                    // This means we are ON the only exit (or all exits).
                    // We should step OUT into the corridor to continue wandering.

                    const neighbors = [
                        { x: enemy.x + 1, y: enemy.y }, { x: enemy.x - 1, y: enemy.y },
                        { x: enemy.x, y: enemy.y + 1 }, { x: enemy.x, y: enemy.y - 1 }
                    ];
                    // Find a neighbor that is strictly a Corridor (and valid move)
                    const corridorNeighbor = neighbors.find(n =>
                        dungeon.isInCorridor(n.x, n.y) && this.isValidMove(game, enemy, n.x - enemy.x, n.y - enemy.y)
                    );

                    if (corridorNeighbor) {
                        const dx = corridorNeighbor.x - enemy.x;
                        const dy = corridorNeighbor.y - enemy.y;
                        enemy.lastPatrolDir = { x: dx, y: dy };
                        return { type: 'move', dx: dx, dy: dy };
                    }
                }
            }
        }

        // --- Corridor / Fallback Logic: Left-Hand Rule Patrol ---
        // If in room with no exits (isolated), or in corridor.

        // Initialize direction if null
        if (!enemy.lastPatrolDir) {
            const dirs = [{ x: 0, y: -1 }, { x: 0, y: 1 }, { x: -1, y: 0 }, { x: 1, y: 0 }];
            const valid = dirs.filter(d => this.isValidMove(game, enemy, d.x, d.y));
            if (valid.length > 0) {
                // Pick random to start
                enemy.lastPatrolDir = valid[Math.floor(Math.random() * valid.length)];
            } else {
                return { type: 'wait' };
            }
        }

        const currentDir = enemy.lastPatrolDir; // {x, y}

        // Determine directions relative to current facing (Left-Hand Rule Priority)
        // Order: Straight -> Left -> Right -> Back

        const straight = currentDir;
        const left = { x: currentDir.y, y: -currentDir.x }; // 90 deg CCW
        const right = { x: -currentDir.y, y: currentDir.x }; // 90 deg CW
        const back = { x: -currentDir.x, y: -currentDir.y };

        // Identify Valid Directions (Wall check AND Entity check)
        // We now check `isValidMove` which includes `!tile.entity`.
        // This means if a path is blocked by a friend, we consider it "blocked" and try the next priority (Turn/Back).
        // This prevents the "Waiting in line" dumpling.

        const priorities = [straight, left, right, back];

        for (const dir of priorities) {
            if (this.isValidMove(game, enemy, dir.x, dir.y)) {

                enemy.lastPatrolDir = { x: dir.x, y: dir.y };
                return { type: 'move', dx: dir.x, dy: dir.y };
            }
        }

        // If ALL directions are blocked (Surrounded by walls and friends), then Wait.
        return { type: 'wait' };
    }

    // Helper: Check if tile is a wall (or out of bounds)
    isWall(game, x, y) {
        const tile = game.dungeon.tiles[y]?.[x];
        return !tile || tile.type === 'wall';
    }

    // Helper: Check if tile has an entity
    isBlockedByEntity(game, x, y) {
        const tile = game.dungeon.tiles[y]?.[x];
        return tile && tile.entity;
    }

    isValidMove(game, enemy, dx, dy) {
        const destX = enemy.x + dx;
        const destY = enemy.y + dy;
        const tile = game.dungeon.tiles[destY]?.[destX];
        return tile && tile.type !== 'wall' && !tile.entity;
    }

    isCornerBlocked(game, x, y, dx, dy) {
        const tiles = game.dungeon.tiles;
        const height = tiles.length;
        const width = tiles[0].length;

        // Diagonal only
        if (dx === 0 || dy === 0) return false;

        const t1x = x + dx;
        const t2y = y + dy;

        const c1Tile = tiles[y]?.[t1x];
        const c2Tile = tiles[t2y]?.[x];

        const c1Blocked = !c1Tile || c1Tile.type === 'wall';
        const c2Blocked = !c2Tile || c2Tile.type === 'wall';

        return c1Blocked || c2Blocked;
    }

    findRoomExits(room, dungeon) {
        const exits = [];
        const startX = room.x;
        const startY = room.y;
        const endX = room.x + room.width - 1;
        const endY = room.y + room.height - 1;

        for (let y = startY; y <= endY; y++) {
            for (let x = startX; x <= endX; x++) {
                const neighbors = [
                    { x: x + 1, y: y }, { x: x - 1, y: y },
                    { x: x, y: y + 1 }, { x: x, y: y - 1 }
                ];

                for (const n of neighbors) {
                    if (dungeon.isInCorridor(n.x, n.y)) {
                        // Push CORRIDOR tile
                        exits.push({ x: n.x, y: n.y });
                    }
                }
            }
        }

        // Return unique exits
        const uniqueExits = [];
        const seen = new Set();
        for (const e of exits) {
            const key = `${e.x},${e.y}`;
            if (!seen.has(key)) {
                seen.add(key);
                uniqueExits.push(e);
            }
        }
        return uniqueExits;
    }
}
