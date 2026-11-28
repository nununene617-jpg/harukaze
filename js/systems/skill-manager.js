import { SKILL_MASTER } from '../data/skill-master.js';
import { TargetingSystem } from './targeting-system.js';
import { EffectSystem } from './effect-system.js';

export class SkillManager {
    constructor(game) {
        this.game = game;
    }

    /**
     * Execute a skill action
     * @param {Enemy} attacker 
     * @param {Object} action - { type: 'use_skill', skillId: '...' }
     */
    async execute(attacker, action) {
        const skillId = action.skillId;
        const skill = SKILL_MASTER[skillId];

        if (!skill) {
            console.error(`Skill ${skillId} not found.`);
            return;
        }

        // Log usage
        if (skill.logMessage) {
            this.game.log(skill.logMessage.replace('{attacker}', attacker.name));
        } else {
            this.game.log(`${attacker.name}は${skill.name}を使った！`);
        }

        // Animation/Delay - Removed for performance
        // await new Promise(resolve => setTimeout(resolve, 300));

        // 1. Get Targets
        const targets = TargetingSystem.getTargets(attacker, skill.targeting, this.game);

        // 2. Apply Effects
        let hitSomething = false;

        // Visual Effects Handling (Backward compatibility / preservation)
        if (skill.targeting && skill.targeting.type === 'line') {
            // Replicate generic line visual logic if needed, or rely on EffectSystem?
            // Original code had line tracing visuals. 
            // TargetingSystem.getLineTargets DOES NOT draw visuals. 
            // We need to handle line visuals here.
            this.showLineVisuals(attacker, skill.targeting.range || 5);
        } else if (skill.targeting && skill.targeting.type === 'room') {
            // Room visuals are usually explosions on targets?
            // Original: game.addEffect(entity.x, entity.y, 'explosion') for each target
        } else if (skill.targeting && skill.targeting.type === 'floor') {
            // Original: screen shake
            this.game.addEffect(this.game.player.x, this.game.player.y, 'screen_shake');
        }

        // Apply effects to each target
        if (targets.length > 0) {
            hitSomething = true;
            for (const target of targets) {
                // Apply specific visuals per target
                if (skill.particleEffect) {
                    this.game.addEffect(target.x, target.y, skill.particleEffect);
                }

                // Apply all effects
                if (skill.effects) {
                    for (const effect of skill.effects) {
                        const msg = EffectSystem.apply(effect, target, attacker);
                        // Log message if returned
                        if (msg) {
                            this.game.log(msg);
                        }
                    }
                } else {
                    // Fallback for old style if any (though we updated master)
                    console.warn(`Skill ${skillId} has no effects defined.`);
                }
            }
        } else {
            // Missed?
            // this.game.log('しかし何も起きなかった！'); // Optional
        }
    }

    /**
     * Helper to show line visuals (replicated from old executeLineAttack)
     */
    showLineVisuals(attacker, range) {
        const dx = attacker.direction.x;
        const dy = attacker.direction.y;

        for (let r = 1; r <= range; r++) {
            const tx = attacker.x + (dx * r);
            const ty = attacker.y + (dy * r);

            if (tx < 0 || tx >= this.game.dungeon.width || ty < 0 || ty >= this.game.dungeon.height) break;

            const tile = this.game.dungeon.tiles[ty][tx];
            if (tile.type === 'wall') {
                this.game.addEffect(tx, ty, 'hit_wall');
                break;
            }

            this.game.addEffect(tx, ty, 'fire_trail');
        }
    }
}
