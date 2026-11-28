import { Entity } from './entity.js';
import { STATUS_REGISTRY } from '../data/status-effects.js';
import { COLORS, DEFAULT_VISION_RANGE } from '../core/constants.js';
import { KOTONOHA_MASTER, MAX_KOTONOHA_STACK } from '../data/kotonoha-master.js';
import { InkManager } from '../systems/ink-manager.js';
import { KILL_REWARDS } from '../data/reward-settings.js';

export class Player extends Entity {
    constructor(x, y) {
        super(x, y, 'Player', COLORS.PLAYER);

        // Player visual representation
        this.symbol = '@';
        this.color = '#0f0';
        this.isPlayer = true;

        // Ink System (Bokuju)
        this.maxInk = InkManager.MAX_INK;
        this.currentInk = 0;


        // Direction player is facing (for attack range display)
        this.direction = { x: 0, y: -1 }; // Default facing up

        // Vision System
        this.baseVisionRange = DEFAULT_VISION_RANGE;
        this.visionRange = DEFAULT_VISION_RANGE;

        this.baseMaxHp = 30; // Base max HP (increased by level ups)
        this.maxHp = 30;
        this.hp = 30;
        // Base stats (equipment bonuses are applied on top)
        this.maxTechnique = 6; // Maximum technique value (can be increased by events)
        this.technique = 6;    // Current technique value (affects attack power)
        this.baseDef = 1;
        this.def = this.baseDef;

        this.level = 1;
        this.exp = 0;
        this.nextLevelExp = 50; // New curve: 20 + level × 30 (easier early game)

        // Scent system: affects enemy tracking
        this.scent = 3;        // Current scent level (default 3, no upper limit)
        this.minScent = 0;     // Minimum scent level (invisible to enemies)


        // Lewdness system (18+)
        this.pleasure = 0;     // Pleasure value (0-100, climax at 100)
        this.climaxCount = 0;      // Total climax count (self)
        this.climaxKillCount = 0;  // Enemies defeated by climax
        this.climaxPenaltyTurns = 0; // Turns player can't move (2 climax = 1 turn penalty)
        this.hasClimax10Debuff = false; // "イキ癖" debuff (pleasure × 1.5) after 10 climaxes

        // Sensitivity stages system (new)
        // Each part has 1-4 stages, increases pleasure damage taken
        this.sensitivityStages = {
            mouth: 0,    // 口 (red)
            chest: 0,    // 胸 (skin/beige)
            secret: 0    // 秘所 (pink)
        };

        this.inventory = [];
        this.maxInventorySize = 20; // Default inventory limit
        this.money = 0;

        // Kotonoha Book (コトノハ帳)
        // Key: kotonoha ID, Value: { id, count }
        this.kotonohaBook = {};

        // Equipment (Placeholders)
        this.equipment = {
            weapon: null,
            armor: null,
            shield: null,
            ring: null,
            fude: null
        };

        // Special abilities
        this.xrayVision = false; // Can see all entities and items regardless of position

        // Status effects - Map-based extensible system
        // Note: This overrides Entity's initialization, but ensures Player has Map
        if (!(this.statusEffects instanceof Map)) {
            this.statusEffects = new Map();
        }

        // Dash mode - prevents automatic item pickup and stairs confirmation
        this.isDashing = false;

        this.recalculateStats();
    }

    addItem(item) {
        this.inventory.push(item);
        return true;
    }

    removeItem(item) {
        const idx = this.inventory.indexOf(item);
        if (idx >= 0) this.inventory.splice(idx, 1);
    }

    gainExp(amount) {
        this.exp += amount;
        if (this.exp >= this.nextLevelExp) {
            const msg = this.levelUp();
            return msg; // Return level up message for game log
        }
        return null;
    }

    levelUp() {
        this.level++;
        this.exp -= this.nextLevelExp;

        // New curve: nextLevelExp = 20 + currentLevel × 30
        this.nextLevelExp = 20 + this.level * 30;

        // Stat gains on level up
        const hpGain = 5;

        this.baseMaxHp += hpGain;
        this.maxHp = this.baseMaxHp;
        this.hp = this.maxHp; // Full heal on level up

        this.recalculateStats();

        // Return message for game log
        return `レベルアップ！ Lv${this.level} (HP+${hpGain})`;
    }

    /**
     * Get natural HP regeneration rate based on level
     * @returns {number} - Turns per HP regen
     */
    getRegenInterval() {
        if (this.level >= 20) return 0.25; // 1 turn = 4 HP
        if (this.level >= 15) return 0.33; // 1 turn = 3 HP
        if (this.level >= 10) return 0.5;  // 1 turn = 2 HP
        if (this.level >= 5) return 1;     // 1 turn = 1 HP
        return 2;                           // 2 turns = 1 HP (base)
    }

    recalculateStats() {
        // Reset to base stats
        this.def = this.baseDef;
        this.maxHp = this.baseMaxHp; // Reset maxHp to base value
        this.xrayVision = false; // Reset xray vision
        this.visionRange = this.baseVisionRange; // Reset vision range

        // Apply equipment bonuses (with enhance level)
        if (this.equipment.armor) {
            const actualBonuses = this.equipment.armor.getActualBonuses ?
                this.equipment.armor.getActualBonuses() :
                this.equipment.armor.bonuses;
            this.def += actualBonuses.def || 0;
            if (actualBonuses.vision) this.visionRange += actualBonuses.vision;
        }
        if (this.equipment.shield) {
            const actualBonuses = this.equipment.shield.getActualBonuses ?
                this.equipment.shield.getActualBonuses() :
                this.equipment.shield.bonuses;
            this.def += actualBonuses.def || 0;
        }
        if (this.equipment.ring) {
            const actualBonuses = this.equipment.ring.getActualBonuses ?
                this.equipment.ring.getActualBonuses() :
                this.equipment.ring.bonuses;
            this.def += actualBonuses.def || 0;

            // Vision bonus from ring
            if (actualBonuses.vision) {
                this.visionRange += actualBonuses.vision;
            }

            // Check for xray ring
            if (this.equipment.ring.bonuses && this.equipment.ring.bonuses.xray) {
                this.xrayVision = true;
            }
        }

        // Apply kotonoha effects from weapon (def, maxHp)
        if (this.equipment.weapon && this.equipment.weapon.getKotonohaEffects) {
            const kotonohaEffects = this.equipment.weapon.getKotonohaEffects(KOTONOHA_MASTER);

            // Apply def bonus/penalty
            if (kotonohaEffects.def) {
                this.def += kotonohaEffects.def;
            }

            // Apply maxHp bonus/penalty (preserve current HP ratio)
            if (kotonohaEffects.maxHp) {
                const hpRatio = this.hp / this.maxHp;
                this.maxHp += kotonohaEffects.maxHp;
                this.hp = Math.floor(this.maxHp * hpRatio);
                // Ensure HP doesn't go below 1
                if (this.hp < 1) this.hp = 1;
            }
        }

        // Clamp current HP to new maxHp if it exceeds
        if (this.hp > this.maxHp) {
            this.hp = this.maxHp;
        }
    }

    equipItem(item) {
        if (!item || !item.equipSlot) {
            return "装備できない。";
        }

        const slot = item.equipSlot;
        const prev = this.equipment[slot] || null;

        // E-mark style: Item stays in inventory
        // Just update the reference

        // If swapping, remove effects of previous item
        if (prev) {
            this.removeSpecialEffects(prev);
        }

        this.equipment[slot] = item;
        this.recalculateStats();

        // Apply special effects from new item
        this.applySpecialEffects(item);

        if (prev) {
            return `${item.name}を装備した。（${prev.name}を外した）`;
        }
        return `${item.name}を装備した。`;
    }

    unequip(slot) {
        if (!slot || !this.equipment[slot]) {
            return "外すものがない。";
        }
        const item = this.equipment[slot];
        this.equipment[slot] = null;
        // E-mark style: Item stays in inventory
        this.recalculateStats();

        // Remove special effects
        this.removeSpecialEffects(item);

        return `${item.name}を外した。`;
    }

    /**
     * Check if an item is currently equipped
     * @param {Item} item - Item to check
     * @returns {boolean} - True if equipped
     */
    isEquipped(item) {
        if (!item) return false;
        return (this.equipment.weapon === item ||
            this.equipment.armor === item ||
            this.equipment.shield === item ||
            this.equipment.ring === item ||
            this.equipment.fude === item);
    }

    applySpecialEffects(item) {
        if (!item || !item.specialEffect) return;

        if (item.specialEffect === 'xray_vision') {
            this.xrayVision = true;
        }
    }

    removeSpecialEffects(item) {
        if (!item || !item.specialEffect) return;

        if (item.specialEffect === 'xray_vision') {
            this.xrayVision = false;
        }
    }

    /**
     * Modify scent level (affects enemy tracking)
     * @param {number} amount - Amount to add/subtract (can be negative)
     * @returns {number} - New scent level
     */
    modifyScent(amount) {
        this.scent += amount;
        // Allow negative scent (anti-scent / masking)
        // if (this.scent < this.minScent) this.scent = this.minScent;
        return this.scent;
    }

    /**
     * Set scent to a specific value
     * @param {number} value - New scent value
     */
    setScent(value) {
        this.scent = value;
        // Math.max(this.minScent, value);
    }

    /**
     * Increase sensitivity stage for a specific part
     * @param {string} part - 'mouth', 'chest', or 'secret'
     * @returns {number} - New stage (1-4)
     */
    increaseSensitivityStage(part) {
        if (!this.sensitivityStages.hasOwnProperty(part)) return 0;

        if (this.sensitivityStages[part] < 4) {
            this.sensitivityStages[part]++;
        }

        return this.sensitivityStages[part];
    }

    /**
     * Get sensitivity multiplier for pleasure damage
     * @param {string} part - 'mouth', 'chest', or 'secret' (optional)
     * @returns {number} - Damage multiplier (1.0 - 2.5)
     */
    getSensitivityMultiplier(part = null) {
        // If no specific part is targeted, use the highest stage
        let stage = 0;
        if (part && this.sensitivityStages.hasOwnProperty(part)) {
            stage = this.sensitivityStages[part];
        } else {
            // Use highest stage among all parts
            stage = Math.max(
                this.sensitivityStages.mouth,
                this.sensitivityStages.chest,
                this.sensitivityStages.secret
            );
        }

        // Convert stage to multiplier
        // Stage 0: 1.0x (no bonus)
        // Stage 1: 1.25x
        // Stage 2: 1.50x
        // Stage 3: 1.75x
        // Stage 4: 2.50x
        if (stage === 0) return 1.0;
        if (stage === 4) return 2.5;
        return 1.0 + (stage * 0.25);
    }

    /**
     * Decrease sensitivity stages on climax (by 2 stages)
     */
    decreaseSensitivityOnClimax() {
        for (const part in this.sensitivityStages) {
            this.sensitivityStages[part] = Math.max(0, this.sensitivityStages[part] - 2);
        }
    }

    /**
     * Increase pleasure with sensitivity stage multiplier
     * @param {number} baseAmount - Base pleasure damage
     * @param {string} part - Target part ('mouth', 'chest', 'secret') or null for highest
     * @returns {string|boolean} - 'gameover' if climax during penalty, true if climaxed, false otherwise
     */
    increasePleasure(baseAmount, part = null) {
        let actualIncrease = baseAmount;

        // Apply sensitivity stage multiplier
        const sensMultiplier = this.getSensitivityMultiplier(part);
        actualIncrease *= sensMultiplier;

        // Apply "イキ癖" debuff (x1.5 pleasure) if 10+ climaxes
        if (this.hasClimax10Debuff) {
            actualIncrease *= 1.5;
        }

        this.pleasure += actualIncrease;

        // Check for climax
        if (this.pleasure >= 100) {
            this.pleasure = 100; // Cap at 100

            // Check if climaxing during penalty period (game over)
            if (this.climaxPenaltyTurns > 0) {
                return 'gameover'; // Climax game over
            }

            return true; // Normal climax
        }

        return false;
    }

    /**
     * Trigger climax - reset values and apply effects
     * @returns {string} - Message
     */
    triggerClimax() {
        this.climaxCount++;

        // Reset pleasure
        this.pleasure = 0;

        // Decrease sensitivity stages by 2
        this.decreaseSensitivityOnClimax();

        // Update penalty turns (min 1 turn, max 5 turns)
        // 1 climax = 1 turn, 2 climax = 1 turn, 3 climax = 2 turns, etc.
        this.climaxPenaltyTurns = Math.min(5, Math.max(1, Math.floor(this.climaxCount / 2)));

        // Check for "イキ癖" debuff at 10 climaxes
        let debuffMsg = '';
        if (this.climaxCount === 10 && !this.hasClimax10Debuff) {
            this.hasClimax10Debuff = true;
            debuffMsg = ' 身体に「イキ癖」がついてしまった！';
        }

        // Recover Ink on Climax
        InkManager.onClimax(this);

        return `絶頂した！(${this.climaxCount}回目)${debuffMsg}`;
    }

    /**
     * Get active status effects for display
     * @returns {Array} - List of active effects
     */
    getStatusEffects() {
        const effects = [];

        // Existing effects (climax debuff, body fluid)
        if (this.hasClimax10Debuff) {
            effects.push('イキ癖');
        }

        // Status effects from Map (using Registry)
        for (const [statusName, status] of this.statusEffects) {
            const def = STATUS_REGISTRY[statusName];
            if (def) {
                if (def.getDisplayName) {
                    effects.push(def.getDisplayName(this, status));
                } else if (def.name) {
                    effects.push(def.name);
                }
            }
        }

        return effects;
    }

    /**
     * Get base attack power (level-based, hidden stat)
     * Formula: 2 + (level × 0.3)
     */
    getBaseAttackPower() {
        return 2 + (this.level * 0.3);
    }

    /**
     * Get climax bonus multiplier
     * Formula: 
     *   0-5 climaxes: 1.0 + (climaxCount × 0.06)
     *   6+ climaxes: 1.3 + ((climaxCount - 5) × 0.14)
     */
    getClimaxBonus() {
        if (this.climaxCount <= 5) {
            return 1.0 + (this.climaxCount * 0.06);
        } else {
            return 1.3 + ((this.climaxCount - 5) * 0.14);
        }
    }

    /**
     * Get total attack power for normal weapons
     * Formula: {(weapon ÷ 2) + (technique ÷ 6)} × baseAttackPower × climaxBonus
     * Unarmed is treated as weapon power 1
     * Pure pleasure weapons (atk=0, pleasureAtk>0) return 0
     */
    getAttack() {
        let weaponPower = 0;
        let kotonohaAtk = 0;
        let kotonohaEffects = {};

        if (this.equipment.weapon) {
            const bonuses = this.equipment.weapon.getActualBonuses();
            weaponPower = bonuses.atk || 0;
            const pleasureAtk = bonuses.pleasureAtk || 0;

            // Add kotonoha effects
            // Use locally scoped variable, but we need it outside
            const effects = this.equipment.weapon.getKotonohaEffects(KOTONOHA_MASTER);
            kotonohaAtk = effects.atk || 0;
            kotonohaEffects = effects; // Assign to outer variable

            // Pure pleasure weapon: no normal attack
            if (weaponPower === 0 && pleasureAtk > 0 && kotonohaAtk === 0) {
                return 0;
            }
        } else {
            // Unarmed: treat as weapon power 1
            weaponPower = 1;
        }

        const baseAttackPower = this.getBaseAttackPower();
        const climaxBonus = this.getClimaxBonus();

        // Add kotonoha bonus directly (not affected by ÷2)
        let attackPower = ((weaponPower / 2) + (this.technique / 6)) * baseAttackPower * climaxBonus + kotonohaAtk;

        // Apply Kotonoha Multipliers (e.g. 0.5 for Centipede)
        if (kotonohaEffects.atkMultiplier !== undefined) {
            attackPower *= kotonohaEffects.atkMultiplier;
        }

        // Apply status effect modifiers (generic)
        if (this.statusEffects) {
            for (const [statusId, status] of this.statusEffects) {
                const def = STATUS_REGISTRY[statusId];
                if (def && def.modifyStat) {
                    attackPower = def.modifyStat('atk', attackPower, this);
                }
            }
        }

        return Math.floor(attackPower);
    }

    /**
     * Get total defense (base defense + armor bonus + ring bonus + enhancement + kotonoha effects)
     * Returns the def value calculated by recalculateStats()
     */
    getDefense() {
        return this.def;
    }

    /**
     * Get pleasure attack power for pleasure weapons
     * Formula: {(pleasureWeapon ÷ 2) + (technique ÷ 6)} × baseAttackPower × climaxBonus
     */
    getPleasureAttack() {
        let weaponPleasurePower = 0;
        let kotonohaPleasureAtk = 0;
        let kotonohaEffects = {};

        if (this.equipment.weapon) {
            weaponPleasurePower = this.equipment.weapon.getActualBonuses().pleasureAtk || 0;

            // Add kotonoha effects
            const effects = this.equipment.weapon.getKotonohaEffects(KOTONOHA_MASTER);
            kotonohaPleasureAtk = effects.pleasureAtk || 0;
            kotonohaEffects = effects;
        }

        if (weaponPleasurePower === 0 && kotonohaPleasureAtk === 0) return 0;

        const baseAttackPower = this.getBaseAttackPower();
        const climaxBonus = this.getClimaxBonus();

        // Add kotonoha bonus directly (not affected by ÷2)
        let attackPower = ((weaponPleasurePower / 2) + (this.technique / 6)) * baseAttackPower * climaxBonus + kotonohaPleasureAtk;

        // Apply Kotonoha Multipliers
        if (kotonohaEffects.pleasureAtkMultiplier !== undefined) {
            attackPower *= kotonohaEffects.pleasureAtkMultiplier;
        }

        return Math.floor(attackPower);
    }

    /**
     * Get rewards for defeating an enemy
     * @param {string} type - 'standard' or 'pleasure'
     * @returns {Object} - { ink: number, pleasure: number, scent: number }
     */
    getKillRewards(type) {
        const rewards = {
            ink: 0,
            pleasure: 0,
            scent: 0
        };

        let setting = null;
        if (type === 'standard') {
            setting = KILL_REWARDS.STANDARD;
        } else if (type === 'pleasure') {
            setting = KILL_REWARDS.PLEASURE;
        }

        if (setting) {
            rewards.ink = setting.INK || 0;
            rewards.pleasure = setting.PLEASURE || 0;
            rewards.scent = setting.SCENT || 0;
        }

        return rewards;
    }

    /**
     * Increase climax kill count (called when enemy is defeated by climax)
     */
    increaseClimaxKillCount() {
        this.climaxKillCount++;
        // No longer affects technique stat
        return false;
    }

    /**
     * Get HP regeneration rate per turn
     */
    getRegenRate() {
        // Base regen: 1 + (level / 5)
        // Example: Lv1 = 1, Lv5 = 2, Lv10 = 3, Lv25 = 6
        return Math.floor(1 + this.level / 5);
    }

    /**
     * Get pleasure regeneration interval (turns)
     * Default: 5 turns
     */
    /**
     * Get pleasure regeneration interval (turns)
     * Default: 5 turns
     */
    getPleasureRegenInterval() {
        let interval = 5;

        // Check equipment bonuses
        if (this.equipment.ring) {
            const bonuses = this.equipment.ring.getActualBonuses ?
                this.equipment.ring.getActualBonuses() :
                this.equipment.ring.bonuses;
            if (bonuses && bonuses.pleasureRegenInterval) {
                interval -= bonuses.pleasureRegenInterval;
            }
        }

        // Status effects check could be added here

        return Math.max(1, interval);
    }

    /**
     * Get pleasure recovery amount per trigger
     * Default: 1
     */
    getPleasureRecoveryAmount() {
        let amount = 1;

        // Check equipment bonuses
        if (this.equipment.ring) {
            const bonuses = this.equipment.ring.getActualBonuses ?
                this.equipment.ring.getActualBonuses() :
                this.equipment.ring.bonuses;
            if (bonuses && bonuses.pleasureRecovery) {
                amount += bonuses.pleasureRecovery;
            }
        }

        return Math.max(0, amount);
    }

    /**
     * Get all currently held kotonoha as an array
     * @returns {Array} Array of kotonoha objects {id, count}
     */
    getAllKotonoha() {
        return Object.values(this.kotonohaBook);
    }

    /**
     * Add a kotonoha to the player's kotonoha book
     * @param {string} kotonohaId - ID of the kotonoha to add
     * @returns {boolean} - True if added successfully
     */
    addKotonoha(kotonohaId) {
        if (!KOTONOHA_MASTER[kotonohaId]) {
            console.error(`Unknown kotonoha ID: ${kotonohaId}`);
            return false;
        }

        if (!this.kotonohaBook[kotonohaId]) {
            this.kotonohaBook[kotonohaId] = {
                id: kotonohaId,
                count: 0
            };
        }

        if (this.kotonohaBook[kotonohaId].count < MAX_KOTONOHA_STACK) {
            this.kotonohaBook[kotonohaId].count++;
            return true;
        }

        return false; // Already at max stack
    }

    /**
     * Remove a kotonoha from the player's kotonoha book
     * @param {string} kotonohaId - ID of the kotonoha to remove
     * @returns {boolean} - True if removed successfully
     */
    removeKotonoha(kotonohaId) {
        if (!this.kotonohaBook[kotonohaId] || this.kotonohaBook[kotonohaId].count <= 0) {
            return false;
        }

        this.kotonohaBook[kotonohaId].count--;
        if (this.kotonohaBook[kotonohaId].count <= 0) {
            delete this.kotonohaBook[kotonohaId];
        }
        return true;
    }

    /**
     * Check if player has a specific kotonoha
     * @param {string} kotonohaId 
     * @returns {boolean}
     */
    hasKotonoha(kotonohaId) {
        return !!this.kotonohaBook[kotonohaId] && this.kotonohaBook[kotonohaId].count > 0;
    }

    /**
     * Process natural regeneration (HP and Pleasure)
     * @param {number} currentTurn 
     */
    processTurnRegen(currentTurn) {
        if (this.hp >= this.maxHp) return;

        // HP Regen logic
        const regenInterval = this.getRegenInterval();
        let hpHealed = 0;

        if (this.hp < this.maxHp) {
            if (regenInterval >= 1) {
                // Slow regen
                if (currentTurn % Math.floor(regenInterval) === 0) {
                    hpHealed = 1;
                }
            } else {
                // Fast regen (interval < 1)
                // e.g. 0.5 => 2 HP/turn
                hpHealed = Math.round(1 / regenInterval);
            }

            if (hpHealed > 0) {
                this.hp = Math.min(this.maxHp, this.hp + hpHealed);

                // Pleasure Recovery (Synchronized with HP recovery)
                // HP回復時かつ、快楽回復インターバルごとのみ回復する
                if (this.pleasure > 0) {
                    const pleasureInterval = this.getPleasureRegenInterval();
                    if (currentTurn % pleasureInterval === 0) {
                        const pleasureAmount = this.getPleasureRecoveryAmount();
                        this.pleasure = Math.max(0, this.pleasure - pleasureAmount);
                    }
                }
            }
        }
    }

    // ==========================================
    // Kotonoha Management
    // ==========================================

    /**
     * Get the count of a specific Kotonoha in the book
     * @param {string} kotonohaId 
     * @returns {number}
     */
    getKotonohaCount(kotonohaId) {
        if (!this.kotonohaBook) return 0;
        return this.kotonohaBook[kotonohaId] || 0;
    }

    /**
     * Add a Kotonoha to the book
     * @param {string} kotonohaId 
     * @param {number} amount 
     */
    addKotonoha(kotonohaId, amount = 1) {
        if (!this.kotonohaBook) this.kotonohaBook = {};
        if (!this.kotonohaBook[kotonohaId]) {
            this.kotonohaBook[kotonohaId] = 0;
        }
        this.kotonohaBook[kotonohaId] += amount;
    }

    /**
     * Remove a Kotonoha from the book
     * @param {string} kotonohaId 
     * @param {number} amount 
     * @returns {boolean} True if successfully removed
     */
    removeKotonoha(kotonohaId, amount = 1) {
        if (!this.kotonohaBook || !this.kotonohaBook[kotonohaId]) return false;

        if (this.kotonohaBook[kotonohaId] >= amount) {
            this.kotonohaBook[kotonohaId] -= amount;
            if (this.kotonohaBook[kotonohaId] <= 0) {
                delete this.kotonohaBook[kotonohaId];
            }
            return true;
        }
        return false;
    }

    /**
     * Get list of all owned Kotonoha
     * @returns {Array} Array of {id, count, data}
     */
    getAllKotonoha() {
        if (!this.kotonohaBook) return [];

        const list = [];
        for (const [id, count] of Object.entries(this.kotonohaBook)) {
            // Check if KOTONOHA_MASTER is available globally
            const data = (typeof KOTONOHA_MASTER !== 'undefined') ? KOTONOHA_MASTER[id] : null;
            if (data) {
                // Return combined object
                list.push(Object.assign({ id, count }, data));
            } else {
                list.push({ id, count, name: id }); // Fallback
            }
        }
        return list;
    }
}
