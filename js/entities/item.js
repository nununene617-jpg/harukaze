import { COLORS } from '../core/constants.js';
import { ITEM_MASTER } from '../data/item-master.js';
import { EffectSystem } from '../systems/effect-system.js';

export class Item {
    constructor(id) {
        // Handle direct instantiation for non-master items (like Money constructor calls that might not use create yet)
        // But ideally everything uses create.

        let data = ITEM_MASTER[id];

        if (!data) {
            // Fallback for special items like Money that might be instantiated directly or if ID is missing
            if (id === 'money') {
                data = ITEM_MASTER['money'];
            } else {
                console.error(`Item ID not found in master data: ${id}`);
                this.name = 'Unknown Item';
                this.type = 'misc';
                this.symbol = '?';
                this.color = '#fff';
                return;
            }
        }

        this.id = id;
        this.name = data.name;
        this.type = data.type;
        this.symbol = data.symbol || '?';
        this.color = data.color || COLORS.ITEM;
        this.buyPrice = data.buyPrice || 0;
        this.sellPrice = Math.floor(this.buyPrice / 3);
        this.isUnpaid = false; // True if item belongs to a shop and hasn't been bought

        // Store reference to master data
        this.itemData = data;

        // Copy specific properties
        if (data.healAmount) this.healAmount = data.healAmount;
    }

    /**
     * Use the item
     * @param {Entity} target 
     * @param {Game} game
     * @returns {string} - Log message
     */
    use(target, game) {
        // If item has defined effects, use EffectSystem
        if (this.itemData && this.itemData.effects) {
            const results = [];
            for (const effect of this.itemData.effects) {
                const msg = EffectSystem.apply(effect, target, this, game);
                if (msg) results.push(msg);
            }

            if (results.length > 0) {
                return results.join(' ');
            }
        }

        // Default fallback
        return '何も起こらなかった。';
    }

    /**
     * Factory method to create items from Master Data ID
     * @param {string} id - Item ID from ITEM_MASTER
     * @param {any} extraData - Optional extra data (e.g. enhanceLevel for equipment, amount for money)
     */
    static create(id, extraData = null) {
        // Special case for Money
        if (id === 'money') {
            return new Money(extraData || 10);
        }

        const data = ITEM_MASTER[id];
        if (!data) {
            console.error(`Item ID not found: ${id}`);
            return null;
        }

        switch (data.type) {
            case 'weapon':
                return new Weapon(id, extraData || 0);
            case 'armor':
                return new Armor(id, extraData || 0);
            case 'shield':
                return new Shield(id, extraData || 0);
            case 'ring':
                return new Ring(id);
            case 'potion':
                return new Potion(id);
            case 'book':
                if (data.subType === 'enhancement_sand') return new EnhancementSand();
                if (data.subType === 'transfer_book') return new TransferBook();
                if (data.subType === 'shirakami_book') return new ShirakamiBook();
                return new Item(id);
            case 'fude':
                return new Fude(id, extraData || 0);
            default:
                return new Item(id);
        }
    }
}

// Shirakami Book (White God's Book)
export class ShirakamiBook extends Item {
    constructor() {
        super('shirakami_book');
    }

    use(target) {
        // This requires special UI
        return { requiresShirakamiUI: true };
    }
}

// Equipment base class
export class Equipment extends Item {
    constructor(id, enhanceLevel = 0) {
        super(id);
        const data = ITEM_MASTER[id];

        // Store reference to master data (for status effects, etc.)
        this.itemData = data;

        this.equipSlot = data.equipSlot; // 'weapon' | 'armor' | 'ring'
        this.bonuses = {
            atk: data.bonuses?.atk || 0,
            def: data.bonuses?.def || 0,
            pleasureAtk: data.bonuses?.pleasureAtk || 0
        };
        this.enhanceLevel = enhanceLevel; // -99 to +99
        this.canEnhance = data.canEnhance !== false;

        // Special effects
        if (data.specialEffect) this.specialEffect = data.specialEffect;
        if (data.canPleasureAttack) this.canPleasureAttack = true;

        // Kotonoha slots (only for weapons)
        if (this.equipSlot === 'weapon') {
            // Initialize as array of slot objects
            // Default: 3 standard slots if not specified in master data
            const defaultSlots = [
                { type: 'scale' },
                { type: 'nature_front' },
                { type: 'nature_back' }
            ];

            const slotDefinitions = data.kotonohaSlots || defaultSlots;

            // Create slot array: each slot has {type, kotonohaId}
            this.kotonohaSlots = slotDefinitions.map(slotDef => ({
                type: slotDef.type,
                kotonohaId: null  // Initially empty
            }));
        }
        // Hitomoji system (一文字) - for weapons and armor
        if (this.equipSlot === 'weapon' || this.equipSlot === 'armor') {
            this.maxHitomojiSlots = data.maxHitomojiSlots || 0;
            this.hitomojiList = []; // Currently synthesized hitomoji characters
            this.innateHitomoji = data.innateHitomoji || null; // Innate hitomoji
        }
    }

    /**
     * Get display name with enhance level
     */
    getDisplayName() {
        let displayName = this.name;

        // Add enhance level
        if (this.enhanceLevel > 0) {
            displayName = `${displayName}+${this.enhanceLevel}`;
        } else if (this.enhanceLevel < 0) {
            displayName = `${displayName}${this.enhanceLevel}`;
        }

        return displayName;
    }

    /**
     * Get display name with kotonoha and hitomoji
     * Format: [Kotonoha adjectives][Hitomoji concatenation] + equipment name + enhance level
     * @param {Object} KOTONOHA_MASTER - Kotonoha master data
     * @returns {string} - Display name with kotonoha and hitomoji
     */
    getKotonohaDisplayName(KOTONOHA_MASTER) {
        let result = '';

        // Add Kotonoha adjectives (for weapons only)
        // Add Kotonoha adjectives (for weapons only)
        if (this.kotonohaSlots && KOTONOHA_MASTER) {
            // Find specific slots
            const scaleSlot = this.kotonohaSlots.find(s => s.type === 'scale');
            const frontSlot = this.kotonohaSlots.find(s => s.type === 'nature_front');
            const backSlot = this.kotonohaSlots.find(s => s.type === 'nature_back');

            // Check if both nature slots are filled (required for effect activation)
            if (frontSlot && frontSlot.kotonohaId && backSlot && backSlot.kotonohaId) {
                // Add scale kotonoha
                if (scaleSlot && scaleSlot.kotonohaId) {
                    const kotonoha = KOTONOHA_MASTER[scaleSlot.kotonohaId];
                    result += kotonoha ? kotonoha.name : '?';
                }

                // Add nature front kotonoha
                if (frontSlot && frontSlot.kotonohaId) {
                    const kotonoha = KOTONOHA_MASTER[frontSlot.kotonohaId];
                    result += kotonoha && kotonoha.front ? kotonoha.front.name : '?';
                }

                // Add nature back kotonoha
                if (backSlot && backSlot.kotonohaId) {
                    const kotonoha = KOTONOHA_MASTER[backSlot.kotonohaId];
                    result += kotonoha && kotonoha.back ? kotonoha.back.name : '?';
                }
            }
        }

        // Add Hitomoji characters (for weapons and armor)
        if (this.hitomojiList && this.hitomojiList.length > 0) {
            result += this.hitomojiList.join('');
        }

        return result + this.getDisplayName();
    }

    /**
     * Check if kotonoha skill is active
     * Condition: All nature slots must be filled
     * @returns {boolean}
     */
    get isKotonohaActive() {
        if (!this.kotonohaSlots || !Array.isArray(this.kotonohaSlots)) {
            return false;
        }

        // Extract all nature slots (front and back)
        const natureSlots = this.kotonohaSlots.filter(slot =>
            slot.type === 'nature_front' || slot.type === 'nature_back'
        );

        // No nature slots = no activation
        if (natureSlots.length === 0) {
            return false;
        }

        // All nature slots must be filled
        return natureSlots.every(slot => slot.kotonohaId !== null);
    }

    /**
     * Render colored HTML for kotonoha and hitomoji display name
     * Format: [Kotonoha adjectives][Hitomoji concatenation] + equipment name + enhance level
     * @param {Object} KOTONOHA_MASTER - Kotonoha master data
     * @returns {HTMLElement} - Span element with colored kotonoha and hitomoji names
     */
    renderKotonohaName(KOTONOHA_MASTER) {
        const container = document.createElement('span');

        // Only display kotonoha if skill is active (all nature slots filled)
        if (this.isKotonohaActive && KOTONOHA_MASTER) {
            // Iterate through all slots to display equipped kotonoha
            for (const slot of this.kotonohaSlots) {
                if (!slot.kotonohaId) continue; // Skip empty slots

                const kotonoha = KOTONOHA_MASTER[slot.kotonohaId];
                if (!kotonoha) continue;

                const span = document.createElement('span');

                // Determine color and text based on slot type
                if (slot.type === 'scale') {
                    span.style.color = '#ff8800'; // Orange
                    span.textContent = kotonoha.name || '?';
                } else if (slot.type === 'nature_front') {
                    span.style.color = '#ff4444'; // Red
                    span.textContent = kotonoha.front ? kotonoha.front.name : '?';
                } else if (slot.type === 'nature_back') {
                    span.style.color = '#aa44ff'; // Purple
                    span.textContent = kotonoha.back ? kotonoha.back.name : '?';
                }

                container.appendChild(span);
            }
        }

        // Add Hitomoji characters (for weapons and armor)
        if (this.hitomojiList && this.hitomojiList.length > 0) {
            const hitomojiSpan = document.createElement('span');
            hitomojiSpan.style.color = '#00ffaa'; // Cyan for hitomoji
            hitomojiSpan.textContent = this.hitomojiList.join('');
            container.appendChild(hitomojiSpan);
        }

        // Add base weapon name
        const baseName = document.createElement('span');
        baseName.textContent = this.getDisplayName();
        container.appendChild(baseName);

        return container;
    }

    /**
     * Attach kotonoha to weapon slot
     * @param {number} slotIndex - Index in kotonohaSlots array
     * @param {string} kotonohaId - ID of kotonoha to attach
     * @returns {boolean} - Success
     */
    attachKotonoha(slotIndex, kotonohaId) {
        if (!this.kotonohaSlots || !Array.isArray(this.kotonohaSlots)) return false;
        if (slotIndex < 0 || slotIndex >= this.kotonohaSlots.length) return false;

        this.kotonohaSlots[slotIndex].kotonohaId = kotonohaId;
        return true;
    }

    /**
     * Check if a kotonoha can be attached to a slot (prevents same nature in both front/back)
     * @param {number} slotIndex - Index in kotonohaSlots array
     * @param {string} kotonohaId - ID of kotonoha to attach
     * @param {Object} KOTONOHA_MASTER - Kotonoha master data
     * @returns {boolean} - True if can attach, false if blocked by same-nature rule
     */
    canAttachKotonoha(slotIndex, kotonohaId, KOTONOHA_MASTER) {
        if (!this.kotonohaSlots || !Array.isArray(this.kotonohaSlots) || !KOTONOHA_MASTER) return false;
        if (slotIndex < 0 || slotIndex >= this.kotonohaSlots.length) return false;

        const kotonoha = KOTONOHA_MASTER[kotonohaId];
        if (!kotonoha) return false;

        // Scale can always be attached
        if (kotonoha.type === 'scale') return true;

        // For nature types, check if the same concept is already in any other nature slot
        if (kotonoha.type === 'nature') {
            const targetSlot = this.kotonohaSlots[slotIndex];

            // Check all other nature slots for the same kotonoha ID
            for (let i = 0; i < this.kotonohaSlots.length; i++) {
                if (i === slotIndex) continue; // Skip the target slot itself

                const otherSlot = this.kotonohaSlots[i];
                if ((otherSlot.type === 'nature_front' || otherSlot.type === 'nature_back') &&
                    otherSlot.kotonohaId === kotonohaId) {
                    return false; // Same kotonoha already in another nature slot
                }
            }
        }

        return true;
    }

    /**
     * Detach kotonoha from weapon slot
     * @param {number} slotIndex - Index in kotonohaSlots array
     * @returns {string|null} - Detached kotonoha ID
     */
    detachKotonoha(slotIndex) {
        if (!this.kotonohaSlots || !Array.isArray(this.kotonohaSlots)) return null;
        if (slotIndex < 0 || slotIndex >= this.kotonohaSlots.length) return null;

        const detached = this.kotonohaSlots[slotIndex].kotonohaId;
        this.kotonohaSlots[slotIndex].kotonohaId = null;
        return detached;
    }

    /**
     * Get kotonoha effects for this weapon
     * @param {Object} KOTONOHA_MASTER - Master data
     * @returns {Object} - Combined effects { atk, pleasureAtk, def, maxHp, ... }
     */
    getKotonohaEffects(KOTONOHA_MASTER) {
        const effects = { atk: 0, pleasureAtk: 0, def: 0, maxHp: 0 };

        if (!KOTONOHA_MASTER) {
            console.log("[Kotonoha] No master data");
            return effects;
        }

        console.log("[Kotonoha] Slots:", this.kotonohaSlots);
        console.log("[Kotonoha] isKotonohaActive:", this.isKotonohaActive);

        // Use centralized activation check
        if (!this.isKotonohaActive) {
            console.log("[Kotonoha] All nature slots must be filled for effects to activate");
            return effects;
        }

        let scaleMultiplier = 1.0;

        // Apply scale multiplier
        const scaleSlot = this.kotonohaSlots.find(s => s.type === 'scale');
        if (scaleSlot && scaleSlot.kotonohaId) {
            const scale = KOTONOHA_MASTER[scaleSlot.kotonohaId];
            if (scale && scale.multiplier) {
                scaleMultiplier = scale.multiplier;
                console.log("[Kotonoha] Scale multiplier:", scaleMultiplier);
            }
        }

        // Apply effects from all nature slots dynamically
        for (const slot of this.kotonohaSlots) {
            if (!slot.kotonohaId) continue;
            if (slot.type !== 'nature_front' && slot.type !== 'nature_back') continue;

            const nature = KOTONOHA_MASTER[slot.kotonohaId];
            if (!nature) continue;

            // Determine which side to use based on slot type
            const side = slot.type === 'nature_front' ? nature.front : nature.back;
            if (!side || !side.effects) continue;

            console.log(`[Kotonoha] ${slot.type} effects:`, side.effects);

            console.log(`[Kotonoha] ${slot.type} effects:`, side.effects);

            for (const key in side.effects) {
                // Multipliers are handled differently (usually not scaled, or handled specifically)
                // For now, we do NOT scale multipliers to avoid "Very" making penalties lighter (0.5 * 1.5 = 0.75)
                // If we wanted "Very" to make it worse, we'd need specific logic (e.g. power(0.5, 1.5))
                if (key.endsWith('Multiplier')) {
                    // Initialize multiplier to 1.0 if not set
                    if (effects[key] === undefined) effects[key] = 1.0;
                    // Apply multiplier (multiply them together)
                    effects[key] *= side.effects[key];
                } else {
                    // Standard additive effect (Subject to scaling)
                    effects[key] = (effects[key] || 0) + side.effects[key] * scaleMultiplier;
                }
            }
        }

        // Round to integer (only for non-multiplier values)
        for (const key in effects) {
            if (!key.endsWith('Multiplier')) {
                effects[key] = Math.floor(effects[key]);
            }
        }

        console.log("[Kotonoha] Final effects:", effects);
        return effects;
    }

    /**
     * Get kotonoha special effects for this weapon
     * @param {Object} KOTONOHA_MASTER - Master data
     * @returns {Object} - Combined special effects { front: {...}, back: {...} }
     */
    getKotonohaSpecialEffects(KOTONOHA_MASTER) {
        const specialEffects = { front: null, back: null };

        if (!KOTONOHA_MASTER) return specialEffects;

        // Use centralized activation check
        if (!this.isKotonohaActive) {
            return specialEffects;
        }

        // Get scale multiplier for hit count scaling
        let scaleMultiplier = 1.0;
        const scaleSlot = this.kotonohaSlots.find(s => s.type === 'scale');
        if (scaleSlot && scaleSlot.kotonohaId) {
            const scale = KOTONOHA_MASTER[scaleSlot.kotonohaId];
            if (scale && scale.multiplier) {
                scaleMultiplier = scale.multiplier;
            }
        }

        // Collect special effects from all nature slots dynamically
        for (const slot of this.kotonohaSlots) {
            if (!slot.kotonohaId) continue;
            if (slot.type !== 'nature_front' && slot.type !== 'nature_back') continue;

            const nature = KOTONOHA_MASTER[slot.kotonohaId];
            if (!nature) continue;

            // Determine which side to use based on slot type
            const side = slot.type === 'nature_front' ? nature.front : nature.back;
            if (!side || !side.specialEffect) continue;

            // Store special effect with scale multiplier
            const effectCopy = { ...side.specialEffect, scaleMultiplier };

            // Store in corresponding slot (front or back)
            if (slot.type === 'nature_front') {
                specialEffects.front = effectCopy;
            } else {
                specialEffects.back = effectCopy;
            }
        }

        return specialEffects;
    }

    /**
     * Get actual bonuses with enhance level applied
     */
    getActualBonuses() {
        const actual = { ...this.bonuses };

        // Enhance level affects atk/def/pleasureAtk bonuses
        if (actual.atk !== undefined && actual.atk > 0) {
            actual.atk += this.enhanceLevel;
        }
        if (actual.def !== undefined && actual.def > 0) {
            actual.def += this.enhanceLevel;
        }
        if (actual.pleasureAtk !== undefined && actual.pleasureAtk > 0) {
            actual.pleasureAtk += this.enhanceLevel;
        }

        return actual;
    }

    /**
     * Enhance this equipment (+1)
     */
    enhance() {
        // Check if this equipment can be enhanced
        if (this.canEnhance === false) {
            return false;
        }
        if (this.enhanceLevel < 99) {
            this.enhanceLevel++;
            return true;
        }
        return false;
    }

    /**
     * Transfer (synthesize) from another equipment (転写)
     * @param {Equipment} subEquipment - The equipment to transfer from (will be consumed)
     * @returns {Object} - Result with success flag and message
     */
    transferFrom(subEquipment) {
        // Validation: Only weapons and armor can use transfer system
        if (!this.maxHitomojiSlots || this.maxHitomojiSlots === 0) {
            return { success: false, message: 'この装備は転写できない。' };
        }

        // Validation: Can only transfer from same equipment type
        if (this.equipSlot !== subEquipment.equipSlot) {
            return { success: false, message: '同じ種類の装備にのみ転写できる。' };
        }

        // 1. Add enhance levels
        const oldEnhanceLevel = this.enhanceLevel;
        this.enhanceLevel += subEquipment.enhanceLevel;

        // Cap at +99
        if (this.enhanceLevel > 99) {
            this.enhanceLevel = 99;
        }

        // 2. Collect all hitomoji from sub equipment
        const candidateHitomoji = [];

        // Add sub's synthesized hitomoji list
        if (subEquipment.hitomojiList && subEquipment.hitomojiList.length > 0) {
            candidateHitomoji.push(...subEquipment.hitomojiList);
        }

        // Add sub's innate hitomoji if exists
        if (subEquipment.innateHitomoji) {
            candidateHitomoji.push(subEquipment.innateHitomoji);
        }

        // 3. Merge with base's hitomoji list (FIFO - push to end, remove from front)
        if (candidateHitomoji.length > 0) {
            // Add all candidates to the end
            this.hitomojiList.push(...candidateHitomoji);

            // If exceeds max capacity, remove oldest (from front)
            if (this.hitomojiList.length > this.maxHitomojiSlots) {
                const overflow = this.hitomojiList.length - this.maxHitomojiSlots;
                this.hitomojiList.splice(0, overflow);
            }
        }

        // Note: Kotonoha slots are NOT modified (base's kotonoha is preserved)

        return {
            success: true,
            message: `転写成功！強化値が ${oldEnhanceLevel} → ${this.enhanceLevel} になった。`,
            enhanceChange: this.enhanceLevel - oldEnhanceLevel,
            hitomojiAdded: candidateHitomoji
        };
    }
}

export class Weapon extends Equipment {
    constructor(id, enhanceLevel = 0) {
        super(id, enhanceLevel);
    }
}

export class Armor extends Equipment {
    constructor(id, enhanceLevel = 0) {
        super(id, enhanceLevel);
    }
}

export class Shield extends Equipment {
    constructor(id, enhanceLevel = 0) {
        super(id, enhanceLevel);
    }
}

export class Ring extends Equipment {
    constructor(id) {
        super(id);
    }
}

export class Potion extends Item {
    constructor(id) {
        super(id);
    }

    use(target, game) {
        return super.use(target, game);
    }
}

// Enhancement Sand
export class EnhancementSand extends Item {
    constructor() {
        super('enhancement_sand');
    }

    use(target) {
        // This requires special UI for equipment selection
        // Will be handled in game.js
        return { requiresEquipmentSelection: true };
    }
}

// Transfer Book
export class TransferBook extends Item {
    constructor() {
        super('transfer_book');
    }

    use(target) {
        // This requires special UI for equipment transfer
        // Will be handled in game.js
        return { requiresTransferUI: true };
    }
}

export class Money extends Item {
    constructor(amount) {
        // Money is special, it doesn't really use stats from master except symbol/color
        super('money');
        this.amount = amount;
    }
}

// Fude (Brush)
export class Fude extends Equipment {
    constructor(id, enhanceLevel = 0) {
        super(id, enhanceLevel);
        const data = this.itemData;

        this.resourceType = data.resourceType || 'ink';
        this.resourceCost = data.resourceCost || 1;
        this.range = data.range || 10;
        this.effect = data.effect || { type: 'damage', value: 1 };
    }
}
