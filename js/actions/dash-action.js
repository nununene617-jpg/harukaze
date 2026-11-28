
import { VIEWPORT_WIDTH, VIEWPORT_HEIGHT } from '../core/constants.js';

export class DashAction {
    static async execute(actor, action, game, turnManager) {
        // Dash is only for player
        if (actor !== game.player) return false;

        const { dx, dy } = action;
        actor.direction = { x: dx, y: dy };
        actor.isDashing = true;

        let stepCount = 0;
        let currentX = actor.x;
        let currentY = actor.y;


        stepCount = 0;

        // Pre-calculation: Check if dashing towards a special tile
        const nextX = currentX + dx;
        const nextY = currentY + dy;
        let dashToSpecialTile = this.checkSpecialTile(nextX, nextY, game);

        const MAX_DASH_STEPS = 50;

        // --- Dash Loop ---
        while (stepCount < MAX_DASH_STEPS) {
            const result = await this.performDashStep(actor, dx, dy, currentX, currentY, game, turnManager);

            if (result.stopped) {
                if (result.message) game.log(result.message);
                break;
            }

            // Update current position for next iteration
            currentX = actor.x;
            currentY = actor.y;
            stepCount++;

            // Animation Wait
            await new Promise(resolve => setTimeout(resolve, 50));

            // Process Turn
            await turnManager.endPlayerTurn();

            // Check Stop Conditions
            if (this.shouldStopDash(actor, currentX, currentY, dx, dy, game)) {
                break;
            }

            if (actor.dead) {
                game.log("ダッシュ中に倒れた...");
                break;
            }

            if (dashToSpecialTile) {
                game.log("対象の上に乗った。");
                break;
            }
        }

        actor.isDashing = false;
        return stepCount > 0;
    }

    // --- Sub-methods ---

    static checkSpecialTile(x, y, game) {
        if (x >= 0 && x < game.dungeon.width && y >= 0 && y < game.dungeon.height) {
            const tile = game.dungeon.tiles[y][x];
            if (tile.type === 'stairs' || tile.item || (tile.trap && tile.trap.discovered)) {
                return true;
            }
        }
        return false;
    }

    static async performDashStep(actor, dx, dy, currentX, currentY, game, turnManager) {
        const nextX = currentX + dx;
        const nextY = currentY + dy;

        // 1. Collision Checks
        if (nextX < 0 || nextX >= game.dungeon.width || nextY < 0 || nextY >= game.dungeon.height) {
            return { stopped: true, message: "壁にぶつかった！" };
        }

        const nextTile = game.dungeon.tiles[nextY][nextX];
        if (nextTile.type === 'wall') {
            return { stopped: true, message: "壁にぶつかった！" };
        }

        if (dx !== 0 && dy !== 0) {
            if (turnManager.isCornerBlocked(currentX, currentY, dx, dy)) {
                return { stopped: true, message: "角に阻まれた！" };
            }
        }

        if (nextTile.entity) {
            return { stopped: true, message: "敵がいる！" };
        }

        // 2. Move Actor
        const oldTile = game.dungeon.tiles[currentY][currentX];
        oldTile.entity = null;

        actor.startMove(nextX, nextY);
        nextTile.entity = actor;

        // 3. Post Move
        game.onPlayerMove();

        return { stopped: false };
    }

    static shouldStopDash(player, x, y, dx, dy, game) {
        // 1. Low HP Check (30%)
        const hpPercent = player.hp / player.maxHp;
        if (hpPercent <= 0.3) {
            game.log("体力が少ない！");
            return true;
        }

        // 2. Room/Corridor Transitions
        if (this.checkRoomTransition(x, y, dx, dy, game)) return true;

        // 3. Enemy Visibility Check (Adjacent)
        if (this.checkAdjacentEnemies(player, x, y, game)) return true;

        // 4. Enemy Visibility Check (Ranged Attack Path)
        if (this.checkRangedEnemies(player, x, y, dx, dy, game)) return true;

        // 5. Side Path Check (Walls ending)
        if (this.checkSidePaths(x, y, dx, dy, game)) return true;

        // 6. Item/Stairs/Trap Check (Adjacent)
        if (this.checkAdjacentItems(x, y, game)) return true;

        // 7. On Trap Check
        // 7. On Trap Check
        if (game.dungeon.isValid(x, y)) {
            const currentTile = game.dungeon.tiles[y][x];
            if (currentTile.trap && currentTile.trap.discovered) {
                game.log("罠の上に到達！");
                return true;
            }
        }

        return false;
    }

    static checkRoomTransition(x, y, dx, dy, game) {
        const nextX = x + dx;
        const nextY = y + dy;

        if (nextX < 0 || nextX >= game.dungeon.width || nextY < 0 || nextY >= game.dungeon.height) return false;

        const currentRoom = game.dungeon.getRoomAt(x, y);
        const nextRoom = game.dungeon.getRoomAt(nextX, nextY);
        const currentInCorridor = game.dungeon.isInCorridor(x, y);

        // Room -> Corridor/Other
        if (currentRoom && nextRoom !== currentRoom) {
            return true;
        }

        // Corridor -> Room
        if (currentInCorridor && nextRoom !== null) {
            return true;
        }

        return false;
    }

    static checkAdjacentEnemies(player, x, y, game) {
        for (let dyCheck = -1; dyCheck <= 1; dyCheck++) {
            for (let dxCheck = -1; dxCheck <= 1; dxCheck++) {
                if (dxCheck === 0 && dyCheck === 0) continue;

                const checkX = x + dxCheck;
                const checkY = y + dyCheck;
                if (!game.dungeon.isValid(checkX, checkY)) continue;

                const tile = game.dungeon.tiles[checkY][checkX];
                if (tile.entity && tile.entity !== player && game.isEntityOrItemVisible(checkX, checkY)) {
                    game.log("敵を発見！");
                    return true;
                }
            }
        }
        return false;
    }

    static checkRangedEnemies(player, x, y, dx, dy, game) {
        const range = player.attackRange || 1;
        if (range <= 1) return false;

        for (let r = 2; r <= range; r++) {
            const checkX = x + (dx * r);
            const checkY = y + (dy * r);
            if (!game.dungeon.isValid(checkX, checkY)) break;

            const tile = game.dungeon.tiles[checkY][checkX];
            if (tile.type === 'wall') break;

            if (tile.entity && tile.entity !== player) {
                game.log("攻撃範囲に敵を発見！");
                return true;
            }
        }
        return false;
    }

    static checkSidePaths(x, y, dx, dy, game) {
        // Check Left (-dy, dx) and Right (dy, -dx)
        const perpDirs = [
            { dx: -dy, dy: dx },
            { dx: dy, dy: -dx }
        ];

        for (const pDir of perpDirs) {
            const prevSideX = (x - dx) + pDir.dx;
            const prevSideY = (y - dy) + pDir.dy;
            const currSideX = x + pDir.dx;
            const currSideY = y + pDir.dy;

            if (!game.dungeon.isValid(prevSideX, prevSideY) || !game.dungeon.isValid(currSideX, currSideY)) continue;

            const prevSideTile = game.dungeon.tiles[prevSideY][prevSideX];
            const currSideTile = game.dungeon.tiles[currSideY][currSideX];

            // If path opens up (Wall -> Non-Wall)
            if (prevSideTile.type === 'wall' && currSideTile.type !== 'wall') {
                return true;
            }
        }
        return false;
    }

    static checkAdjacentItems(x, y, game) {
        for (let dy = -1; dy <= 1; dy++) {
            for (let dx = -1; dx <= 1; dx++) {
                if (dx === 0 && dy === 0) continue;

                const checkX = x + dx;
                const checkY = y + dy;
                if (!game.dungeon.isValid(checkX, checkY)) continue;

                const tile = game.dungeon.tiles[checkY][checkX];

                if (tile.item && game.isEntityOrItemVisible(checkX, checkY)) {
                    game.log("アイテムを発見！");
                    return true;
                }
                if (tile.type === 'stairs') {
                    game.log("階段を発見！");
                    return true;
                }
                if (tile.trap && tile.trap.discovered) {
                    game.log("罠を発見！");
                    return true;
                }
            }
        }
        return false;
    }
}
