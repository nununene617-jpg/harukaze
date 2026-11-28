import { Action } from './action.js';
import { CombatEffectSystem } from '../systems/combat-effect-system.js';
import { getMessage } from '../data/message-config.js';

export class FireAction {
    static async execute(actor, action, game, turnManager) {
        // 1. Check if actor has a Fude equipped
        if (!actor.equipment || !actor.equipment.fude) {
            game.log(getMessage('SKILL.FUDE_NO_EQUIP'));
            return false;
        }

        const fude = actor.equipment.fude;

        // 2. Resource Consumption Logic
        let inkConsumed = 0;
        let pleasureIncrease = 0;

        if (fude.resourceType === 'ink') {
            const cost = fude.resourceCost;
            if (actor.currentInk >= cost) {
                // Sufficient Ink
                inkConsumed = cost;
            } else {
                // Insufficient Ink - Pay deficit with Pleasure (Risk)
                inkConsumed = actor.currentInk;
                const deficit = cost - inkConsumed;
                pleasureIncrease = deficit * 2;

                // Safety Check: If paying this pleasure cost would cause defeat (reach 100), prevent usage.
                if (actor.pleasure + pleasureIncrease >= 100) {
                    game.log(getMessage('SKILL.FUDE_LIMIT'));
                    return false;
                }
            }
        } else if (fude.resourceType === 'pleasure') {
            // For pure pleasure items (if any), assume it strictly costs pleasure (reduces it? or increases risk?)
            // Based on previous code: actor.pleasure -= cost. 
            // Stick to previous behavior for non-ink types for now, or assume it's not used yet.
            if (actor.pleasure < fude.resourceCost) {
                game.log(getMessage('SKILL.FUDE_NO_PLEASURE')); // Unlikely logic if pleasure is "bad", but keeping safe fallback
                return false;
            }
            actor.pleasure -= fude.resourceCost;
        }

        // 3. Apply Consumption
        if (inkConsumed > 0) {
            actor.currentInk -= inkConsumed;
        }

        if (pleasureIncrease > 0) {
            game.log(getMessage('SKILL.FUDE_COST_PLEASURE', { value: pleasureIncrease }));

            // Apply Pleasure Increase
            // We can use CombatEffectSystem.applyPleasureDamage logic or direct modification?
            // Direct modification is safer for self-inflicted cost, but we need to check for Climax.

            // Using logic similar to CombatEffectSystem receipt
            if (typeof actor.increasePleasure === 'function') {
                // If player has helper method
                actor.increasePleasure(pleasureIncrease);
            } else {
                // Fallback
                const result = CombatEffectSystem.applyPleasureDamage(actor, pleasureIncrease, game);
                if (result && result.message) game.log(result.message);
                if (result.result === 'climax') {
                    // If climax triggered by using item, loop ends here usually?
                    // Return true to allow projectile to fire? 
                    // Or block firing? "Approaching climax" implies it's dangerous but allowed until defeat.
                    // If defeat happens, game over triggers.
                    return true; // Fire the shot as the last act?
                }
            }
        }

        // Calculate actual path length first
        const dx = actor.direction.x;
        const dy = actor.direction.y;
        let x = actor.x;
        let y = actor.y;
        let hitTarget = null;
        let hitWall = false;

        let travelDist = 0;
        let pX = actor.x;
        let pY = actor.y;

        // Peek loop to find hit
        for (let i = 0; i < fude.range; i++) {
            pX += dx;
            pY += dy;
            if (pX < 0 || pX >= game.dungeon.width || pY < 0 || pY >= game.dungeon.height) break;
            const tile = game.dungeon.tiles[pY][pX];
            travelDist++;
            if (tile.type === 'wall') { hitWall = true; break; }
            if (tile.entity) { hitTarget = tile.entity; break; }
        }

        // 5. Visual Effect - Projectile Trail
        // Total time = 300ms. Time per step = 300 / travelDist.
        const totalDurationMs = 300;
        const stepDelay = Math.max(1, totalDurationMs / travelDist);

        let pathX = actor.x;
        let pathY = actor.y;

        for (let i = 0; i < travelDist; i++) {
            pathX += dx;
            pathY += dy;
            const currentX = pathX;
            const currentY = pathY;

            setTimeout(() => {
                // Check if game still exists/scene is valid (basic check)
                if (game && game.effects) {
                    const effectName = fude.projectileEffect || 'projectile_fire';
                    game.addEffect(currentX, currentY, effectName);
                }
            }, i * stepDelay);
        }

        // 5. Apply Effect
        if (hitTarget) {
            game.log(getMessage('SKILL.FUDE_HIT', { item: fude.name, target: hitTarget.name }));
            game.addEffect(hitTarget.x, hitTarget.y, 'hit_magic');

            // Special: Anger Shopkeeper on hit (regardless of damage)
            if (actor.isPlayer && hitTarget.isShopkeeper) {
                if (hitTarget.anger()) {
                    // Custom message for this specific interaction
                    game.log(getMessage('SHOP.ANGRY', { name: hitTarget.name }) + "「お客様...覚悟はできていますね？」");
                }
            }

            // Apply effect based on fude data
            if (fude.effect) {
                if (fude.effect.type === 'damage') {
                    // Regular damage
                    const damage = fude.effect.value;
                    const result = CombatEffectSystem.applyDamage(hitTarget, damage, game, actor);
                    if (result && result.message) game.log(result.message);
                } else if (fude.effect.type === 'pleasure') {
                    // Pleasure damage
                    const damage = fude.effect.value;
                    const result = CombatEffectSystem.applyPleasureDamage(hitTarget, damage, game);
                    if (result && result.message) game.log(result.message);
                } else if (fude.effect.type === 'status') {
                    // Status effect
                    if (hitTarget.applyStatus) {
                        hitTarget.applyStatus(fude.effect.id, fude.effect.duration);
                        const statusName = fude.effect.id === 'paralysis' ? getMessage('SKILL.STATUS_PARALYSIS') :
                            fude.effect.id === 'poison' ? getMessage('SKILL.STATUS_POISON') : getMessage('SKILL.STATUS_GENERIC');
                        game.log(getMessage('SKILL.STATUS_APPLIED', { target: hitTarget.name, status: statusName }));
                    }
                } else if (fude.effect.type === 'magic_damage') {
                    // Magic damage (Scaling based on actor's stats)
                    const damage = Math.floor(actor.technique * (fude.effect.scaling || 1.0));
                    // Check element (placeholder for now, just direct damage)
                    // Future: Apply elemental weaknesses/resistances
                    const result = CombatEffectSystem.applyDamage(hitTarget, damage, game, actor);
                    if (result && result.message) game.log(result.message);

                    // Visual effect for fire
                    if (fude.effect.element === 'fire') {
                        game.log(getMessage('SKILL.ELEMENT_FIRE_HIT', { target: hitTarget.name }));
                        game.addEffect(hitTarget.x, hitTarget.y, 'hit_fire');
                    }
                }
            }

            // Check death
            if (hitTarget.dead) {
                game.log(getMessage('COMBAT.DEFEAT', { target: hitTarget.name }));

                // Award EXP and Ink
                if (actor === game.player) {
                    const expGained = hitTarget.expValue || 0;
                    game.log(getMessage('COMBAT.EXP_GAIN', { exp: expGained }));
                    const lvlUpMsg = game.player.gainExp(expGained);
                    if (lvlUpMsg) game.log(lvlUpMsg);

                    // Restore Ink (+1)
                    if (actor.currentInk < actor.maxInk) {
                        actor.currentInk++;
                        game.log(getMessage('SKILL.FUDE_INK_RECOVER'));
                    }
                }
            }

        } else if (hitWall) {
            game.log(getMessage('SKILL.FUDE_HIT_WALL'));
            game.addEffect(x, y, 'hit_wall'); // Assuming 'hit_wall' effect exists or handled gracefully
        } else {
            game.log(getMessage('SKILL.FUDE_MISS'));
        }

        return true;
    }
}
