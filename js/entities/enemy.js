import { Entity } from './entity.js';
import { BehaviorFactory } from '../ai/BehaviorFactory.js';
import { COLORS } from '../core/constants.js';
import { ENEMY_MASTER } from '../data/enemy-master.js';

export class Enemy extends Entity {
    constructor(x, y, type, aiState = 'dormant') {
        super(x, y, type, COLORS.ENEMY);
        this.type = type; // Save the type ID for persistence

        const data = ENEMY_MASTER[type] || ENEMY_MASTER['Slime']; // Fallback to Slime if not found

        // Enemy visual representation
        this.symbol = data.symbol || 'E';
        this.color = data.color || '#f00';

        // Stats
        this.name = data.name || type;
        this.maxHp = data.maxHp;
        this.hp = data.maxHp;
        this.atk = data.atk;
        this.expValue = data.expValue;

        // Attack configuration
        this.attackType = data.attackType;
        this.attackWeights = data.attackWeights;
        this.sensitivityTarget = data.sensitivityTarget;
        this.damageMultipliers = data.damageMultipliers;
        this.pleasureResistance = data.pleasureResistance;

        // Pleasure system
        this.maxPleasure = this.maxHp * this.pleasureResistance;
        this.pleasure = this.maxPleasure;
        this.climaxStunTurns = data.climaxStunTurns || 0;

        // Optional properties
        if (data.attackRange) this.attackRange = data.attackRange;

        // Direction enemy is facing (for attack range display)
        this.direction = { x: 0, y: 1 }; // Default facing down

        // AI State: 'stationary' (never moves until attacked), 'dormant' (waiting), or 'active' (roaming/pursuing)
        this.aiState = aiState;
        this.spawnRoomId = null; // Room where enemy spawned (set by dungeon generator)

        // Destination System (Replaces old tracking)
        this.destination = null; // {x, y} target (Player position or Room Exit)

        // Patrol System
        this.lastPatrolDir = null; // Last movement direction {x, y} for corridor patrol

        // Behavior System
        const behaviorName = data.behavior || 'standard';
        this.behavior = BehaviorFactory.get(behaviorName);
        this.skills = data.skills || []; // Load skills if present

        // Vision System
        this.visionRange = data.visionRange !== undefined ? data.visionRange : 2; // Default 2 for corridor
        this.visionType = data.visionType || 'standard'; // 'standard', 'darkvision', etc.
    }

    /**
     * Activate enemy (transition from dormant to active)
     * Note: stationary enemies do not activate through this method
     */
    activate() {
        if (this.aiState === 'dormant') {
            this.aiState = 'active';
        }
    }

    /**
     * Wake up stationary enemy when attacked
     */
    wakeUp() {
        if (this.aiState === 'stationary') {
            this.aiState = 'active';
        }
    }

    /**
     * Reduce enemy's pleasure value (decreasing system)
     * @param {number} amount - Amount to decrease
     * @returns {string} - 'climax' if pleasure reaches 0
     */
    reducePleasure(amount) {
        this.pleasure -= amount;

        if (this.pleasure <= 0) {
            this.pleasure = 0;
            return 'climax'; // Immediate climax/defeat
        }

        return false;
    }

    /**
     * Trigger enemy climax defeat and apply climax action
     * @param {Game} game - Game instance
     * @returns {string} - Climax action type (default: 'body_fluid')
     */
    triggerClimaxDefeat(game) {
        this.dead = true;

        // Default climax action: body fluid debuff
        const climaxAction = this.climaxAction || 'body_fluid';

        if (climaxAction === 'body_fluid') {
            // Apply body fluid debuff to player (15 turns)
            game.player.bodyFluidDebuffTurns = 15;
            game.log(`${this.name}の体液がプレイヤーに付着した！`);
        }

        return climaxAction;
    }
}
