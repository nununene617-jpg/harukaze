

import { getMessage } from '../data/message-config.js';

export class CombatEffectSystem {
    /**
     * Apply HP damage to a target
     * @param {Entity} target - The target entity
     * @param {number} amount - Damage amount (before defense)
     * @param {Game} game - The game instance
     * @returns {Object} result - { damage, message }
     */
    static applyDamage(target, amount, game, source = null) {
        if (!target || target.dead) return { damage: 0, message: null };

        const damage = target.takeDamage(amount, source);
        const message = getMessage('COMBAT.HIT', { target: target.name, damage: damage });

        return { damage, message };
    }

    /**
     * Apply Pleasure damage to a target
     * @param {Entity} target - The target entity
     * @param {number} amount - Pleasure amount
     * @param {Game} game - The game instance
     * @returns {Object} result - { result: 'climax'|'stunned'|true, message }
     */
    static applyPleasureDamage(target, amount, game) {
        if (!target || target.dead) return { result: false, message: null };
        if (typeof target.reducePleasure !== 'function') return { result: false, message: null };

        // Always log the numeric pleasure damage value first
        game.log(getMessage('COMBAT.PLEASURE_HIT', { target: target.name, damage: amount }));

        const result = target.reducePleasure(amount);
        let message = null;

        if (result === 'climax') {
            message = getMessage('SKILL.CLIMAX_SUBMIT', { target: target.name });
            target.triggerClimaxDefeat(game);
        } else if (result === 'stunned') {
            message = getMessage('SKILL.CLIMAX_STUN', { target: target.name });
        }

        return { result, message };
    }

    /**
     * Process kotonoha special effects (e.g., random multi-hit)
     * @param {Entity} attacker - The attacking entity
     * @param {Entity} mainTarget - The main target that was attacked
     * @param {number} totalAtk - Total HP attack power
     * @param {number} pleasureAtk - Total pleasure attack power
     * @param {Game} game - The game instance
     * @param {TurnManager} turnManager - The turn manager instance
     * @param {Object} kotonohaMaster - Reference to KOTONOHA_MASTER
     */
    static processKotonohaSpecialEffects(attacker, mainTarget, totalAtk, pleasureAtk, game, turnManager, kotonohaMaster) {
        const weapon = attacker.equipment.weapon;
        if (!weapon || !weapon.getKotonohaSpecialEffects) return;

        const specialEffects = weapon.getKotonohaSpecialEffects(kotonohaMaster);
        if (!specialEffects.front && !specialEffects.back) return;

        // Combine front and back effects
        const effects = [];
        if (specialEffects.front) effects.push(specialEffects.front);
        if (specialEffects.back) effects.push(specialEffects.back);

        // Process each special effect
        for (const effect of effects) {
            if (effect.type === 'randomMultiHit') {
                this.processRandomMultiHit(attacker, mainTarget, totalAtk, pleasureAtk, effect, game, turnManager);
            } else if (effect.type === 'knockback') {
                this.processKnockback(attacker, mainTarget, totalAtk, pleasureAtk, effect, game);
            } else if (effect.type === 'pull') {
                this.processPull(attacker, mainTarget, totalAtk, pleasureAtk, effect, game);
            } else if (effect.type === 'charge') {
                this.processCharge(attacker, mainTarget, totalAtk, pleasureAtk, effect, game);
            } else if (effect.type === 'explode') {
                this.processExplode(attacker, mainTarget, totalAtk, pleasureAtk, effect, game);
            } else if (effect.type === 'paralysis') {
                this.processParalysis(attacker, mainTarget, effect, game);
            } else if (effect.type === 'poison') {
                this.processPoison(attacker, mainTarget, effect, game);
            }
        }
    }

    /**
     * Process random multi-hit effect
     * @param {Entity} attacker - The attacking entity
     * @param {Entity} mainTarget - The main target
     * @param {number} totalAtk - Total HP attack power
     * @param {number} pleasureAtk - Total pleasure attack power
     * @param {Object} effect - Special effect parameters
     * @param {Game} game - The game instance
     * @param {TurnManager} turnManager - The turn manager instance
     */
    static processRandomMultiHit(attacker, mainTarget, totalAtk, pleasureAtk, effect, game, turnManager) {
        const { rangeWidth, rangeHeight, baseHits, scaleAffectsHits, scaleMultiplier } = effect;

        // Calculate number of hits (scale affects hit count if enabled)
        let hitCount = baseHits;
        if (scaleAffectsHits && scaleMultiplier) {
            hitCount = Math.floor(baseHits * scaleMultiplier);
        }

        // Get attack range area in front of attacker
        const dx = attacker.direction.x;
        const dy = attacker.direction.y;

        // Calculate range center (in front of attacker)
        const centerX = attacker.x + dx;
        const centerY = attacker.y + dy;

        // Collect all valid tiles in range (excluding main target if it exists)
        const validTiles = [];
        const halfWidth = Math.floor(rangeWidth / 2);
        const halfHeight = Math.floor(rangeHeight / 2);

        for (let ry = -halfHeight; ry <= halfHeight; ry++) {
            for (let rx = -halfWidth; rx <= halfWidth; rx++) {
                const tx = centerX + rx;
                const ty = centerY + ry;

                // Check bounds
                if (tx < 0 || tx >= game.dungeon.width ||
                    ty < 0 || ty >= game.dungeon.height) continue;

                const tile = game.dungeon.tiles[ty][tx];

                // Skip walls
                if (tile.type === 'wall') continue;

                // Skip main target position if main target exists
                if (mainTarget && tx === mainTarget.x && ty === mainTarget.y) continue;

                validTiles.push({ x: tx, y: ty, tile });
            }
        }

        if (validTiles.length === 0) return;

        // Randomly select tiles to attack
        const selectedTiles = [];
        const tilesToSelect = Math.min(hitCount, validTiles.length);

        // Shuffle and select
        for (let i = 0; i < tilesToSelect; i++) {
            const randomIndex = Math.floor(Math.random() * validTiles.length);
            selectedTiles.push(validTiles[randomIndex]);
            validTiles.splice(randomIndex, 1); // Remove to avoid duplicates
        }

        // Attack each selected tile
        for (const { x, y, tile } of selectedTiles) {
            // Check if there's an enemy at this tile
            if (tile.entity && tile.entity !== attacker) {
                const target = tile.entity;

                // Apply HP damage
                if (totalAtk > 0) {
                    const randomMultiplier = (90 + Math.random() * 20) / 100;
                    const finalAtk = totalAtk * randomMultiplier;
                    const hpDamage = target.takeDamage(finalAtk, attacker);
                    game.addEffect(x, y, 'extra_slash');
                    game.log(getMessage('SKILL.EXTRA_HIT', { target: target.name, damage: hpDamage }));

                    // Reduce player's pleasure
                    if (attacker.pleasure > 0) {
                        const pleasureReduction = Math.max(0.5, attacker.pleasure * 0.005);
                        attacker.pleasure = Math.max(0, attacker.pleasure - pleasureReduction);
                    }
                }

                // Apply pleasure damage (if target is not dead)
                if (pleasureAtk > 0 && !target.dead) {
                    const pleasureResult = target.reducePleasure(pleasureAtk);
                    game.addEffect(x, y, 'extra_pleasure');

                    if (pleasureResult === 'climax') {
                        game.log(getMessage('SKILL.CLIMAX_SUBMIT', { target: target.name }));
                        target.triggerClimaxDefeat(game);
                        game.dungeon.tiles[target.y][target.x].entity = null;

                        if (attacker === game.player) {
                            attacker.increaseClimaxKillCount();
                            const InkManager = turnManager.game.inkManager || { onEnemyKilled: () => { } }; // Fallback or imported? Ideally imported or accessed via Game
                            // Note: InkManager is static, so we can't access it via game instance easily unless attached.
                            // Assuming InkManager logic is handled in TurnManager or we need to import it.
                            // For minimal refactor, let's assume we can import it or handle it via callback?
                            // Actually, TurnManager.tryDropKotonoha is needed.

                            // Re-implementing logic here for now, but ideally TurnManager exposes a handleKill method.
                            // But TurnManager passed as arg.

                            const expGained = target.expValue || 0;
                            game.log(getMessage('COMBAT.EXP_GAIN', { exp: expGained }));
                            const lvlUpMsg = game.player.gainExp(expGained);
                            if (lvlUpMsg) game.log(lvlUpMsg);

                            const kotonoha = turnManager.tryDropKotonoha('pleasure');
                            if (kotonoha) {
                                const added = attacker.addKotonoha(kotonoha.id);
                                if (added) {
                                    game.log(getMessage('ITEM.PICKUP', { item: `コトノハ「${kotonoha.displayName}」` }));
                                }
                            }
                        }
                    } else if (pleasureResult === 'stunned') {
                        game.log(getMessage('SKILL.CLIMAX_STUN', { target: target.name }));
                    } else {
                        game.log(getMessage('COMBAT.PLEASURE_HIT', { target: target.name, damage: pleasureAtk }));
                    }
                }

                // Check if target died from HP damage
                if (target.dead) {
                    game.log(getMessage('COMBAT.DEFEAT', { target: target.name }));
                    game.dungeon.tiles[target.y][target.x].entity = null;

                    if (attacker === game.player) {
                        const expGained = target.expValue || 0;
                        game.log(getMessage('COMBAT.EXP_GAIN', { exp: expGained }));
                        const lvlUpMsg = game.player.gainExp(expGained);
                        if (lvlUpMsg) game.log(lvlUpMsg);

                        const kotonoha = turnManager.tryDropKotonoha('physical');
                        if (kotonoha) {
                            const added = attacker.addKotonoha(kotonoha.id);
                            if (added) {
                                game.log(getMessage('ITEM.PICKUP', { item: `コトノハ「${kotonoha.displayName}」` }));
                            }
                        }
                    }
                }

                // Wake up enemy
                if (target !== game.player && typeof target.wakeUp === 'function') {
                    target.wakeUp();
                }
            } else {
                // No enemy at this tile - show miss effects
                if (totalAtk > 0) {
                    game.addEffect(x, y, 'extra_slash');
                }
                if (pleasureAtk > 0) {
                    game.addEffect(x, y, 'extra_pleasure');
                }
            }
        }
    }

    /**
     * Process knockback effect - push enemies away
     * @param {Entity} attacker - The attacking entity
     * @param {Entity} mainTarget - The main target (can be null)
     * @param {number} totalAtk - Total HP attack power
     * @param {number} pleasureAtk - Total pleasure attack power
     * @param {Object} effect - Effect parameters
     * @param {Game} game - The game instance
     */
    static processKnockback(attacker, mainTarget, totalAtk, pleasureAtk, effect, game) {
        if (!mainTarget) return; // Need a target for knockback
        if (mainTarget.dead) return; // Don't knockback dead enemies

        const { distance, scaleAffectsDistance, scaleMultiplier, selfRecoil } = effect;

        // Calculate knockback distance
        let knockbackDist = distance;
        if (scaleAffectsDistance && scaleMultiplier) {
            knockbackDist = Math.floor(distance * scaleMultiplier);
        }

        // Determine knockback direction (away from attacker)
        const dx = mainTarget.x - attacker.x;
        const dy = mainTarget.y - attacker.y;
        const dirX = dx === 0 ? 0 : (dx > 0 ? 1 : -1);
        const dirY = dy === 0 ? 0 : (dy > 0 ? 1 : -1);

        // Push target
        let pushedDistance = 0;
        for (let i = 0; i < knockbackDist; i++) {
            const oldX = mainTarget.x;
            const oldY = mainTarget.y;
            const newX = oldX + dirX;
            const newY = oldY + dirY;

            // Check bounds and wall
            if (newX < 0 || newX >= game.dungeon.width ||
                newY < 0 || newY >= game.dungeon.height) break;

            const tile = game.dungeon.tiles[newY][newX];
            if (tile.type === 'wall' || tile.entity) break;

            // Move target
            game.dungeon.tiles[oldY][oldX].entity = null;
            mainTarget.x = newX;
            mainTarget.y = newY;
            game.dungeon.tiles[newY][newX].entity = mainTarget;
            pushedDistance++;
        }

        if (pushedDistance > 0) {
            game.log(getMessage('SKILL.KNOCKBACK', { target: mainTarget.name, distance: pushedDistance }));
            game.addEffect(mainTarget.x, mainTarget.y, 'wave');
        }

        // Self recoil
        if (selfRecoil && pushedDistance > 0) {
            const recoilX = attacker.x - dirX;
            const recoilY = attacker.y - dirY;

            if (recoilX >= 0 && recoilX < game.dungeon.width &&
                recoilY >= 0 && recoilY < game.dungeon.height) {

                const recoilTile = game.dungeon.tiles[recoilY][recoilX];
                if (recoilTile.type !== 'wall' && !recoilTile.entity) {
                    game.dungeon.tiles[attacker.y][attacker.x].entity = null;
                    attacker.x = recoilX;
                    attacker.y = recoilY;
                    game.dungeon.tiles[recoilY][recoilX].entity = attacker;
                    game.log(getMessage('SKILL.RECOIL_BACK'));
                }
            }
        }
    }

    /**
     * Process pull effect - pull enemies closer
     * @param {Entity} attacker - The attacking entity
     * @param {Entity} mainTarget - The main target (can be null)
     * @param {number} totalAtk - Total HP attack power
     * @param {number} pleasureAtk - Total pleasure attack power
     * @param {Object} effect - Effect parameters
     * @param {Game} game - The game instance
     */
    static processPull(attacker, mainTarget, totalAtk, pleasureAtk, effect, game) {
        const { rangeWidth, rangeHeight, distance, scaleAffectsDistance, scaleMultiplier, pullsSelf } = effect;

        // Calculate pull distance
        let pullDist = distance;
        if (scaleAffectsDistance && scaleMultiplier) {
            pullDist = Math.floor(distance * scaleMultiplier);
        }

        // Get attack range area in front of attacker
        const dx = attacker.direction.x;
        const dy = attacker.direction.y;
        const centerX = attacker.x + dx;
        const centerY = attacker.y + dy;

        const halfWidth = Math.floor(rangeWidth / 2);
        const halfHeight = Math.floor(rangeHeight / 2);

        // Collect enemies in range
        const enemies = [];
        for (let ry = -halfHeight; ry <= halfHeight; ry++) {
            for (let rx = -halfWidth; rx <= halfWidth; rx++) {
                const tx = centerX + rx;
                const ty = centerY + ry;

                if (tx < 0 || tx >= game.dungeon.width ||
                    ty < 0 || ty >= game.dungeon.height) continue;

                const tile = game.dungeon.tiles[ty][tx];
                if (tile.entity && tile.entity !== attacker && !tile.entity.dead) {
                    enemies.push(tile.entity);
                }
            }
        }

        // Pull each enemy
        let pulledCount = 0;
        for (const enemy of enemies) {
            // Skip if enemy is already dead
            if (enemy.dead) continue;

            for (let i = 0; i < pullDist; i++) {
                const oldX = enemy.x;
                const oldY = enemy.y;
                const dirX = attacker.x - oldX;
                const dirY = attacker.y - oldY;
                const moveX = dirX === 0 ? 0 : (dirX > 0 ? 1 : -1);
                const moveY = dirY === 0 ? 0 : (dirY > 0 ? 1 : -1);

                const newX = oldX + moveX;
                const newY = oldY + moveY;

                if (newX < 0 || newX >= game.dungeon.width ||
                    newY < 0 || newY >= game.dungeon.height) break;

                const tile = game.dungeon.tiles[newY][newX];
                if (tile.type === 'wall' || tile.entity) break;

                game.dungeon.tiles[oldY][oldX].entity = null;
                enemy.x = newX;
                enemy.y = newY;
                game.dungeon.tiles[newY][newX].entity = enemy;
            }
            pulledCount++;
            game.addEffect(enemy.x, enemy.y, 'wave');
        }

        if (pulledCount > 0) {
            game.log(getMessage('SKILL.PULL_HIT', { count: pulledCount }));
        }

        // Self pull
        if (pullsSelf) {
            const selfX = attacker.x + dx;
            const selfY = attacker.y + dy;

            if (selfX >= 0 && selfX < game.dungeon.width &&
                selfY >= 0 && selfY < game.dungeon.height) {

                const selfTile = game.dungeon.tiles[selfY][selfX];
                if (selfTile.type !== 'wall' && !selfTile.entity) {
                    game.dungeon.tiles[attacker.y][attacker.x].entity = null;
                    attacker.x = selfX;
                    attacker.y = selfY;
                    game.dungeon.tiles[selfY][selfX].entity = attacker;
                    game.log(getMessage('SKILL.PULL_SELF'));
                }
            }
        }
    }

    /**
     * Process charge effect - rush forward attacking enemies
     * @param {Entity} attacker - The attacking entity
     * @param {Entity} mainTarget - The main target (can be null)
     * @param {number} totalAtk - Total HP attack power
     * @param {number} pleasureAtk - Total pleasure attack power
     * @param {Object} effect - Effect parameters
     * @param {Game} game - The game instance
     */
    static processCharge(attacker, mainTarget, totalAtk, pleasureAtk, effect, game) {
        const { distance, scaleAffectsDistance, scaleMultiplier, damageOnWall, unstoppable } = effect;

        // Calculate charge distance
        let chargeDist = distance;
        if (scaleAffectsDistance && scaleMultiplier) {
            chargeDist = Math.floor(distance * scaleMultiplier);
        }

        const dx = attacker.direction.x;
        const dy = attacker.direction.y;

        let currentX = attacker.x;
        let currentY = attacker.y;
        let hitWall = false;
        let enemiesHit = [];

        game.log(getMessage('SKILL.CHARGE_START'));

        // Move forward and attack enemies
        for (let i = 0; i < chargeDist; i++) {
            const nextX = currentX + dx;
            const nextY = currentY + dy;

            // Check bounds
            if (nextX < 0 || nextX >= game.dungeon.width ||
                nextY < 0 || nextY >= game.dungeon.height) {
                hitWall = true;
                break;
            }

            const tile = game.dungeon.tiles[nextY][nextX];

            // Hit wall
            if (tile.type === 'wall') {
                hitWall = true;
                break;
            }

            // Hit enemy
            if (tile.entity && tile.entity !== attacker) {
                const enemy = tile.entity;
                enemiesHit.push(enemy);

                // Deal damage
                if (totalAtk > 0) {
                    const randomMultiplier = (90 + Math.random() * 20) / 100;
                    const finalAtk = totalAtk * randomMultiplier;
                    const hpDamage = enemy.takeDamage(finalAtk, attacker);
                    game.addEffect(nextX, nextY, 'extra_slash');
                    game.log(getMessage('COMBAT.HIT', { target: enemy.name, damage: hpDamage }));

                    if (enemy.dead) {
                        game.log(getMessage('COMBAT.DEFEAT', { target: enemy.name }));
                        tile.entity = null;
                    }
                }

                if (pleasureAtk > 0 && !enemy.dead) {
                    const pleasureResult = enemy.reducePleasure(pleasureAtk);
                    game.addEffect(nextX, nextY, 'extra_pleasure');
                    if (pleasureResult === 'climax') {
                        game.log(getMessage('SKILL.CLIMAX_SUBMIT', { target: enemy.name }));
                        enemy.triggerClimaxDefeat(game);
                        tile.entity = null;
                    } else if (pleasureResult === 'stunned') {
                        game.log(getMessage('SKILL.CLIMAX_STUN', { target: enemy.name }));
                    } else {
                        game.log(getMessage('COMBAT.PLEASURE_HIT', { target: enemy.name, damage: pleasureAtk }));
                    }
                }

                // Stop if not unstoppable
                if (!unstoppable) break;
            }

            // Move attacker
            game.dungeon.tiles[currentY][currentX].entity = null;
            currentX = nextX;
            currentY = nextY;
            if (!tile.entity) {
                game.dungeon.tiles[currentY][currentX].entity = attacker;
            }
            attacker.x = currentX;
            attacker.y = currentY;

            game.addEffect(currentX, currentY, 'wave');
        }

        // Hit wall damage
        if (hitWall) {
            const wallDamage = attacker.takeDamage(damageOnWall, null);
            game.log(getMessage('SKILL.WALL_HIT', { damage: wallDamage }));
            game.addEffect(attacker.x, attacker.y, 'slash');
        }
    }

    /**
     * Process explode effect - damage all around
     * @param {Entity} attacker - The attacking entity
     * @param {Entity} mainTarget - The main target (can be null)
     * @param {number} totalAtk - Total HP attack power
     * @param {number} pleasureAtk - Total pleasure attack power
     * @param {Object} effect - Effect parameters
     * @param {Game} game - The game instance
     */
    static processExplode(attacker, mainTarget, totalAtk, pleasureAtk, effect, game) {
        const { pattern, damageMultiplier, selfDamage, scaleAffectsDamage, scaleMultiplier } = effect;

        // Calculate damage multiplier
        let finalMultiplier = damageMultiplier;
        if (scaleAffectsDamage && scaleMultiplier) {
            finalMultiplier *= scaleMultiplier;
        }

        const explodeTotalAtk = totalAtk * finalMultiplier;
        const explodePleasureAtk = pleasureAtk * finalMultiplier;

        // Determine explosion pattern
        const directions = pattern === 'cross'
            ? [[0, -1], [0, 1], [-1, 0], [1, 0]]  // 十字
            : [[-1, -1], [0, -1], [1, -1], [-1, 0], [1, 0], [-1, 1], [0, 1], [1, 1]]; // 全方向

        game.log(getMessage('SKILL.EXPLODE'));

        // Damage all targets in pattern
        for (const [dx, dy] of directions) {
            const tx = attacker.x + dx;
            const ty = attacker.y + dy;

            if (tx < 0 || tx >= game.dungeon.width ||
                ty < 0 || ty >= game.dungeon.height) continue;

            const tile = game.dungeon.tiles[ty][tx];

            // Visual effect
            game.addEffect(tx, ty, 'wave');

            if (tile.entity && tile.entity !== attacker) {
                const target = tile.entity;

                // Deal damage
                if (explodeTotalAtk > 0) {
                    const randomMultiplier = (90 + Math.random() * 20) / 100;
                    const finalAtk = explodeTotalAtk * randomMultiplier;
                    const hpDamage = target.takeDamage(finalAtk, attacker);
                    game.addEffect(tx, ty, 'extra_slash');
                    game.log(getMessage('COMBAT.HIT', { target: target.name, damage: hpDamage }));

                    if (target.dead) {
                        game.log(getMessage('COMBAT.DEFEAT', { target: target.name }));
                        tile.entity = null;
                    }
                }

                if (explodePleasureAtk > 0 && !target.dead) {
                    const pleasureResult = target.reducePleasure(explodePleasureAtk);
                    game.addEffect(tx, ty, 'extra_pleasure');
                    if (pleasureResult === 'climax') {
                        game.log(getMessage('SKILL.CLIMAX_SUBMIT', { target: target.name }));
                        target.triggerClimaxDefeat(game);
                        tile.entity = null;
                    } else if (pleasureResult === 'stunned') {
                        game.log(getMessage('SKILL.CLIMAX_STUN', { target: target.name }));
                    } else {
                        game.log(getMessage('COMBAT.PLEASURE_HIT', { target: target.name, damage: Math.floor(explodePleasureAtk) }));
                    }
                }
            }
        }

        // Self damage
        if (selfDamage > 0) {
            const actualDamage = attacker.takeDamage(selfDamage);
            game.log(getMessage('SKILL.EXPLODE_RECOIL', { damage: actualDamage }));
            game.addEffect(attacker.x, attacker.y, 'slash');
        }
    }

    /**
     * Process paralysis effect
     */
    static processParalysis(attacker, target, effect, game) {
        if (!target || target.dead) return;

        const { chance } = effect;
        if (Math.random() < chance) {
            target.applyParalysis();
            game.log(getMessage('SKILL.PARALYSIS_APPLIED', { target: target.name }));
            game.addEffect(target.x, target.y, 'paralysis');
        }
    }

    /**
     * Process poison effect
     */
    static processPoison(attacker, target, effect, game) {
        if (!target || target.dead) return;

        const { chance, duration } = effect;
        if (Math.random() < chance) {
            target.applyPoison(duration || 5);
            game.log(getMessage('SKILL.POISON_APPLIED', { target: target.name }));
            game.addEffect(target.x, target.y, 'poison');
        }
    }
}
