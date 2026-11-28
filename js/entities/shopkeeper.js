import { Enemy } from './enemy.js';

export class Shopkeeper extends Enemy {
    constructor(x, y) {
        super(x, y, 'Shopkeeper', 'stationary'); // Starts stationary

        this.name = '店主';
        this.symbol = '店';
        this.color = '#ffd700'; // Gold color

        // Shopkeeper stats - extremely high to discourage theft
        this.maxHp = 999;
        this.hp = 999;
        this.atk = 255; // One-hit kill range
        this.def = 99;
        this.expValue = 1000;

        // Behavior state
        this.isAngered = false; // True if player stole or attacked

        // Combat stats
        this.attackType = 'power';
        this.attackWeights = [100, 0, 0]; // Pure physical force
        this.sensitivityTarget = null;
        this.damageMultipliers = { hp: 1.0, pleasure: 0.1 }; // Resistant to pleasure

        // Interaction
        this.isShopkeeper = true;

        // Guarding behavior
        this.guardPosition = null; // Coordinates of the shop entrance {x, y}
        this.initialPosition = { x, y }; // Where they stand normally
        this.isGuarding = false; // True if blocking the entrance
    }

    takeDamage(amount, source) {
        const damage = super.takeDamage(amount, source);

        // If damaged by player, get angry
        if (source && source.isPlayer) {
            if (this.anger()) {
                // Determine valid message logging context if possible, 
                // but since Entity doesn't have game reference, we rely on the caller to log "Angered!"
                // effectively, checking return value of anger() at call site is still useful, 
                // but this ensures the state change happens regardless.
            }
        }

        return damage;
    }

    /**
     * Trigger Anger (Thief mode)
     */
    anger() {
        if (!this.isAngered) {
            this.isAngered = true;
            this.aiState = 'active'; // Start hunting
            this.name = '激怒した店主';
            this.color = '#ff0000'; // Red
            return true;
        }
        return false;
    }

    /**
     * Custom message when attacking
     */
    getAttackMessage() {
        return this.isAngered ? "「泥棒は許さん！」" : "「いらっしゃいませ！」";
    }
}
