import { HITOMOJI_EFFECTS } from '../data/item-master.js';
import { InkManager } from '../systems/ink-manager.js';
import { KOTONOHA_MASTER } from '../data/kotonoha-master.js';
import { getMessage } from '../data/message-config.js';


export class AttackAction {
    static async execute(actor, action, game, turnManager) {
        // 1. Interaction Check (Player talking to Shopkeeper)
        if (actor === game.player) {
            if (this.handleInteraction(actor, game, turnManager)) {
                return false; // Turn not consumed
            }
        }

        // 2. Perform Attack
        return this.performAttack(actor, game, turnManager);
    }

    // --- Sub-methods ---

    static handleInteraction(actor, game, turnManager) {
        const tx = actor.x + actor.direction.x;
        const ty = actor.y + actor.direction.y;

        if (tx >= 0 && tx < game.dungeon.width && ty >= 0 && ty < game.dungeon.height) {
            const tile = game.dungeon.tiles[ty][tx];
            if (tile.entity) {
                // Shopkeeper Interaction
                if ((tile.entity.isShopkeeper || tile.entity.isWarehouseKeeper) && !tile.entity.isAngered) {
                    turnManager.interactWithShopkeeper(tile.entity);
                    return true;
                }
                // Villager Interaction
                if (tile.entity.isVillager) {
                    turnManager.interactWithVillager(tile.entity);
                    return true;
                }
            }
        }
        return false;
    }

    static performAttack(attacker, game, turnManager) {
        const range = attacker.attackRange || 1;
        let target = null;
        let trapsDetected = 0;

        // 1. Scan Attack Range
        for (let r = 1; r <= range; r++) {
            const tx = attacker.x + (attacker.direction.x * r);
            const ty = attacker.y + (attacker.direction.y * r);

            // Bounds Check
            if (tx < 0 || tx >= game.dungeon.width || ty < 0 || ty >= game.dungeon.height) break;

            // Corner Check
            if (r === 1 && attacker.direction.x !== 0 && attacker.direction.y !== 0) {
                if (turnManager.isCornerBlocked(attacker.x, attacker.y, attacker.direction.x, attacker.direction.y)) {
                    // Range 1 is blocked. Ranged attacks might pass? (Logic preserved from TurnManager)
                    if (range === 1) {
                        if (attacker === game.player) game.log("壁が邪魔で攻撃できない！");
                        return true; // Turn consumed
                    }
                }
            }

            const tile = game.dungeon.tiles[ty][tx];

            // Trap Detection (Player specific)
            if (attacker === game.player && r <= 3 && tile.trap && !tile.trap.discovered) {
                tile.trap.discovered = true;
                trapsDetected++;
            }

            // Entity Found
            if (tile.entity && tile.entity !== attacker) {
                target = tile.entity;
                break;
            }

            // Wall Found
            if (tile.type === 'wall') {
                // Digging logic
                if (attacker === game.player &&
                    game.player.equipment.weapon &&
                    game.player.equipment.weapon.specialEffect === 'digging') {

                    const msg = game.dungeon.dig(tx, ty);
                    game.log(msg);
                    return true;
                }
                break;
            }
        }

        if (trapsDetected > 0 && attacker === game.player) {
            game.log(`${trapsDetected}個の罠を発見した！`);
        }

        // 2. Resolve Attack on Target
        if (target) {
            if (attacker === game.player && target !== game.player) {
                this.handlePlayerAttack(attacker, target, game, turnManager);
            } else if (attacker !== game.player && target === game.player && attacker.attackWeights) {
                this.handleEnemyAttack(attacker, target, game, turnManager);
            }

            // Wake Up
            if (target !== game.player && typeof target.wakeUp === 'function') {
                target.wakeUp();
            }

            // Death Handling
            if (target.dead && !target.defeatHandled) {
                this.handleDeath(attacker, target, game, turnManager);
            }
        } else {
            // Miss / Empty Swing
            this.handleMiss(attacker, game);
        }

        // 3. Post-Attack Effects (Hitomoji / Kotonoha)
        if (attacker === game.player && attacker.equipment.weapon) {
            // Hitomoji Effects (On valid target)
            if (target && !target.dead) {
                this.processHitomojiEffects(attacker, target, game);
            }
            // Kotonoha Effects (Always trigger for Player)
            if (attacker.equipment.weapon.getKotonohaSpecialEffects) {
                const totalAtk = attacker.getAttack();
                const pleasureAtk = attacker.getPleasureAttack();
                turnManager.processKotonohaSpecialEffects(attacker, target, totalAtk, pleasureAtk);
            }
        }

        return true;
    }

    static handlePlayerAttack(attacker, target, game, turnManager) {
        const totalAtk = attacker.getAttack();
        const basePleasureAtk = attacker.getPleasureAttack();
        // フロア効果による快楽倍率を取得（効果なしなら 1.0）
        const floorPleasureMult = game.floorEffectManager?.getPleasureMultiplier() ?? 1.0;
        const pleasureAtk = basePleasureAtk * floorPleasureMult;
        const hasHpAtk = totalAtk > 0;
        const hasPleasureAtk = pleasureAtk > 0;

        // Visuals
        if (hasHpAtk) game.addEffect(target.x, target.y, 'slash');
        if (hasPleasureAtk) game.addEffect(target.x, target.y, 'pleasure');

        // Message
        if (hasHpAtk && hasPleasureAtk) {
            game.log(`${attacker.name}の二重攻撃！`);
        } else if (hasPleasureAtk) {
            game.log(`${attacker.name}の淫猥な攻撃！`);
        } else {
            game.log(`${attacker.name}の攻撃！`);
        }

        // HP Damage
        if (hasHpAtk) {
            const randomMultiplier = (90 + Math.random() * 20) / 100;
            const finalAtk = totalAtk * randomMultiplier;
            const hpDamage = target.takeDamage(finalAtk, attacker);
            game.log(`${target.name}に${hpDamage}のダメージ！`);

            // Self-Pleasure Reduction
            if (attacker.pleasure > 0) {
                const pleasureReduction = Math.max(0.5, attacker.pleasure * 0.005);
                attacker.pleasure = Math.max(0, attacker.pleasure - pleasureReduction);
            }
        }

        // Pleasure Damage
        if (hasPleasureAtk) {
            // Always show the pleasure damage amount, even if the enemy was killed by the physical hit
            game.log(getMessage('COMBAT.PLEASURE_HIT', { target: target.name, damage: pleasureAtk }));

            if (!target.dead) {
                const pleasureResult = target.reducePleasure(pleasureAtk);
                if (pleasureResult === 'climax') {
                    game.log(`${target.name}は快楽に屈し、絶頂した！`);
                    target.triggerClimaxDefeat(game);
                    game.dungeon.tiles[target.y][target.x].entity = null;
                    target.defeatHandled = true; // Prevent handleDeath from running again

                    attacker.increaseClimaxKillCount();

                    // Calculate Rewards (Pleasure Kill)
                    const rewards = attacker.getKillRewards('pleasure');

                    // Apply Ink Reward
                    if (rewards.ink !== 0) {
                        attacker.currentInk = Math.min(attacker.maxInk, attacker.currentInk + rewards.ink);
                    }

                    // Apply Pleasure Reward (Likely 0 or specific effect)
                    if (rewards.pleasure !== 0) {
                        attacker.increasePleasure(rewards.pleasure);
                    }

                    // Apply Scent Reward (Increase)
                    if (rewards.scent !== 0) {
                        attacker.modifyScent(rewards.scent);
                    }

                    const expGained = target.expValue || 0;
                    game.log(`${expGained}の経験値を得た！`);
                    const lvlUpMsg = attacker.gainExp(expGained);
                    if (lvlUpMsg) game.log(lvlUpMsg);

                    // Drop Kotonoha (Pleasure)
                    const kotonoha = turnManager.tryDropKotonoha('pleasure');
                    if (kotonoha) {
                        if (attacker.addKotonoha(kotonoha.id)) {
                            game.log(`コトノハ「${kotonoha.displayName}」を手に入れた！`);
                        } else {
                            game.log(`コトノハ「${kotonoha.displayName}」はスタック上限だ。`);
                        }
                    }
                } else if (pleasureResult === 'stunned') {
                    game.log(`${target.name}は快楽に耐えきれず、動けなくなった！(5ターン)`);
                }
            }
        }
    }

    static handleEnemyAttack(attacker, target, game, turnManager) {
        const attackType = turnManager.selectAttackType(attacker);
        const effectType = attackType === 'hp' ? 'slash' : attackType;
        game.addEffect(target.x, target.y, effectType);

        if (attackType === 'hp') {
            game.log(`${attacker.name}の攻撃！`);
            const randomMultiplier = (90 + Math.random() * 20) / 100;
            const finalAtk = attacker.atk * randomMultiplier;
            const damage = target.takeDamage(finalAtk);
            game.log(`${target.name}に${damage}のダメージ！`);

            if (target.hp <= 0) {
                game.triggerGameOver('normal', attacker);
            }
        } else if (attackType === 'pleasure') {
            let targetPart = attacker.sensitivityTarget;
            if (!targetPart) {
                const parts = ['mouth', 'chest', 'secret'];
                targetPart = parts[Math.floor(Math.random() * parts.length)];
            }
            const partName = turnManager.getPartName(targetPart);

            game.log(`${attacker.name}の淫猥な攻撃！`);
            game.log(`${partName}を責められている...`);

            const baseCoefficient = 8;
            const typeMultiplier = attacker.damageMultipliers?.pleasure || 1.0;
            // フロア効果による「敵→プレイヤー」快楽倍率を取得（効果なしなら 1.0）
            const floorPleasureMult = game.floorEffectManager?.getEnemyPleasureMultiplier() ?? 1.0;
            const basePleasure = Math.floor(Math.sqrt(attacker.atk) * baseCoefficient * typeMultiplier * floorPleasureMult);

            const climaxResult = target.increasePleasure(basePleasure, targetPart);

            if (climaxResult === 'gameover') {
                game.triggerGameOver('climax', attacker);
            } else if (climaxResult === true) {
                game.log('快楽が限界を超えた！');
                const climaxMsg = target.triggerClimax();
                game.log(climaxMsg);
            } else {
                game.log('快楽が上昇！');
            }
        } else if (attackType === 'sensitivity') {
            if (attacker.sensitivityTarget) {
                const part = attacker.sensitivityTarget;
                const partName = turnManager.getPartName(part);
                game.log(`${attacker.name}の感度攻撃！`);
                const newStage = target.increaseSensitivityStage(part);
                game.log(`${partName}の感度が上昇した！(段階 ${newStage})`);
            }
        }

        if (attackType !== 'hp') {
            game.updateUI();
        }
    }

    static handleMiss(attacker, game) {
        if (attacker === game.player) {
            const targetX = attacker.x + attacker.direction.x;
            const targetY = attacker.y + attacker.direction.y;

            if (targetX >= 0 && targetX < game.dungeon.width &&
                targetY >= 0 && targetY < game.dungeon.height) {

                const totalAtk = attacker.getAttack();
                const pleasureAtk = attacker.getPleasureAttack();

                if (totalAtk > 0) game.addEffect(targetX, targetY, 'slash');
                if (pleasureAtk > 0) game.addEffect(targetX, targetY, 'pleasure');
            }
        }
    }

    static handleDeath(attacker, target, game, turnManager) {
        game.log(`${target.name}を倒した！`);
        game.dungeon.tiles[target.y][target.x].entity = null;

        if (attacker === game.player) {
            // Calculate Rewards (Standard Kill)
            const rewards = attacker.getKillRewards('standard');

            // Apply Ink Reward
            if (rewards.ink !== 0) {
                const oldInk = attacker.currentInk;
                attacker.currentInk = Math.min(attacker.maxInk, attacker.currentInk + rewards.ink);
                // game.log(`墨汁を${attacker.currentInk - oldInk}回収した。`); // Optional log
            }

            // Apply Pleasure Reward (Reduction)
            if (rewards.pleasure !== 0) {
                attacker.pleasure = Math.max(0, attacker.pleasure + rewards.pleasure);
                // game.log(`快楽が少し治まった。`);
            }

            // Apply Scent Reward (Reduction)
            if (rewards.scent !== 0) {
                attacker.modifyScent(rewards.scent);
            }

            const expGained = target.expValue || 0;
            game.log(`${expGained}の経験値を得た！`);
            const lvlUpMsg = attacker.gainExp(expGained);
            if (lvlUpMsg) game.log(lvlUpMsg);

            // Drop Kotonoha (Physical)
            const kotonoha = turnManager.tryDropKotonoha('physical');
            if (kotonoha) {
                if (attacker.addKotonoha(kotonoha.id)) {
                    game.log(`コトノハ「${kotonoha.displayName}」を手に入れた！`);
                } else {
                    game.log(`コトノハ「${kotonoha.displayName}」はスタック上限だ。`);
                }
            }
            // ボス撃破通知（isBoss と bossId が設定された敵のみ）
            if (target.isBoss && target.bossId && game.storyManager) {
                game.storyManager.notify('BOSS_DEFEATED', { bossId: target.bossId });
            }
            game.updateUI();
        }
    }

    static processHitomojiEffects(attacker, target, game) {
        const weapon = attacker.equipment.weapon;
        const allHitomoji = [...(weapon.hitomojiList || [])];
        if (weapon.innateHitomoji) {
            allHitomoji.push(weapon.innateHitomoji);
        }

        for (const hitomoji of allHitomoji) {
            const effectData = HITOMOJI_EFFECTS[hitomoji];
            if (effectData) {
                const roll = Math.random();
                if (roll < effectData.chance) {
                    if (effectData.effect === 'paralysis') {
                        target.applyParalysis();
                        game.log(effectData.message.replace('{hitomoji}', hitomoji).replace('{target}', target.name));
                        game.addEffect(target.x, target.y, effectData.particleEffect);
                    } else if (effectData.effect === 'poison') {
                        const duration = effectData.duration || 5;
                        target.applyPoison(duration);
                        game.log(effectData.message.replace('{hitomoji}', hitomoji).replace('{target}', target.name));
                        game.addEffect(target.x, target.y, effectData.particleEffect);
                    }
                }
            }
        }
    }
}
