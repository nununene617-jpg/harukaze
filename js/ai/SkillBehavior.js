import { StandardBehavior } from './StandardBehavior.js';
import { SKILL_MASTER } from '../data/skill-master.js';

export class SkillBehavior extends StandardBehavior {

    getAction(enemy, game) {
        // Check for Paralysis
        if (enemy.isParalyzed && enemy.isParalyzed()) {
            return { type: 'wait' };
        }

        // Check if enemy has skills
        if (enemy.skills && enemy.skills.length > 0) {

            // Iterate through skills and try to use one
            for (const skillId of enemy.skills) {
                const skill = SKILL_MASTER[skillId];
                if (!skill) continue;

                if (this.canUseSkill(enemy, skill, game)) {
                    // Skill check passed!
                    // console.log(`[SkillBehavior] ${enemy.name} uses ${skill.name}`);

                    // FORCE FACING UPDATE: Ensure enemy faces the target (player) before using skill
                    // This fixes the issue where enemies shoot diagonally while player is orthogonal
                    const player = game.player;
                    const dx = player.x - enemy.x;
                    const dy = player.y - enemy.y;

                    // Only update facing if not self-targeted and distance > 0
                    const targetingType = skill.targeting ? skill.targeting.type : skill.type;
                    if (targetingType !== 'self' && (dx !== 0 || dy !== 0)) {
                        enemy.direction = {
                            x: Math.sign(dx),
                            y: Math.sign(dy)
                        };
                    }

                    return {
                        type: 'use_skill',
                        skillId: skillId,
                        target: game.player // For simple targeting
                    };
                }
            }
        }

        // Fallback to Standard Behavior (move/attack)
        return super.getAction(enemy, game);
    }

    canUseSkill(enemy, skill, game) {
        // 1. Check Rate (Probability)
        if (Math.random() > skill.rate) return false;

        // 2. Check Range/Conditions based on Type
        const player = game.player;
        const dx = player.x - enemy.x;
        const dy = player.y - enemy.y;
        const dist = Math.abs(dx) + Math.abs(dy);

        const targetingType = skill.targeting ? skill.targeting.type : skill.type;
        const range = skill.targeting ? skill.targeting.range : skill.range;

        switch (targetingType) {
            case 'line':
                // Check if aligned and within range
                if (dx === 0 || dy === 0) {
                    if (dist <= range) {
                        // Check LOS (Line of Sight) / Obstacles
                        if (game.dungeon.hasLineOfSight(enemy.x, enemy.y, player.x, player.y)) {
                            return true;
                        }
                    }
                }
                return false;

            case 'room':
                // Check if both in same room
                const enemyRoom = game.dungeon.getRoomAt(enemy.x, enemy.y);
                const playerRoom = game.dungeon.getRoomAt(player.x, player.y);

                if (enemyRoom) {
                    if (playerRoom === enemyRoom) return true;
                    // Also allowed if player is at the entrance of the enemy's room
                    if (this.isAtRoomEntrance(player.x, player.y, enemyRoom, game.dungeon)) {
                        return true;
                    }
                }
                return false;

            case 'floor':
                // Always valid if on same floor (which they are)
                return true;

            case 'self':
                // Always valid (unless HP full check etc. needed)
                return true;

            default:
                return false;
        }
    }


}
