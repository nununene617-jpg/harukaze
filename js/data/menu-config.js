/**
 * Menu Configuration
 * Defines menu tabs, actions, and UI labels
 */

/**
 * Menu Tab Definitions
 * Each tab has:
 * - id: unique identifier
 * - name: display name (Japanese)
 * - visibleInTargetSelect: whether to show this tab in target selection mode
 */
export const MENU_TABS = [
    { id: 'inventory', name: '所持品', visibleInTargetSelect: true },
    { id: 'foot', name: '足元', visibleInTargetSelect: true },
    { id: 'kotonoha', name: 'コトノハ', visibleInTargetSelect: false },
    { id: 'others', name: 'その他', visibleInTargetSelect: false }
];

/**
 * Action ID to Label Mapping
 * Maps internal action IDs to display labels
 */
export const ACTION_LABELS = {
    use: '使う',
    throw: '投げる',
    drop: '置く',
    equip: '装備',
    unequip: '外す',
    swap: '交換',
    kotonoha: 'コトノハ',
    cancel: 'やめる',
    pickup: '拾う'
};

/**
 * Item Action Definitions
 * Defines available actions for each item type/context
 */
export const ITEM_ACTIONS = {
    // Potions, scrolls, consumables
    potion: {
        base: ['use', 'throw', 'drop', 'cancel'],
        withFootItem: ['use', 'throw', 'drop', 'swap', 'cancel']
    },
    scroll: {
        base: ['use', 'throw', 'drop', 'cancel'],
        withFootItem: ['use', 'throw', 'drop', 'swap', 'cancel']
    },
    book: {
        base: ['use', 'throw', 'drop', 'cancel'],
        withFootItem: ['use', 'throw', 'drop', 'swap', 'cancel']
    },
    transfer_book: {
        base: ['use', 'throw', 'drop', 'cancel'],
        withFootItem: ['use', 'throw', 'drop', 'swap', 'cancel']
    },

    // Fude (Brush)
    fude: {
        base: ['equip', 'throw', 'drop', 'cancel'],
        withFootItem: ['equip', 'throw', 'drop', 'swap', 'cancel']
    },


    // Equipment with kotonoha slots
    weapon: {
        base: ['equip', 'throw', 'drop', 'cancel'],
        withFootItem: ['equip', 'throw', 'drop', 'swap', 'cancel'],
        withKotonoha: ['equip', 'throw', 'drop', 'kotonoha', 'cancel'],
        withBoth: ['equip', 'throw', 'drop', 'swap', 'kotonoha', 'cancel']
    },

    // Other equipment (armor, ring, shield)
    armor: {
        base: ['equip', 'throw', 'drop', 'cancel'],
        withFootItem: ['equip', 'throw', 'drop', 'swap', 'cancel']
    },
    shield: {
        base: ['equip', 'throw', 'drop', 'cancel'],
        withFootItem: ['equip', 'throw', 'drop', 'swap', 'cancel']
    },
    ring: {
        base: ['equip', 'throw', 'drop', 'cancel'],
        withFootItem: ['equip', 'throw', 'drop', 'swap', 'cancel']
    },

    // Special items
    money: {
        base: ['throw', 'drop', 'cancel'],
        withFootItem: ['throw', 'drop', 'swap', 'cancel']
    },

    // Equipment slot actions (when already equipped)
    equipped: {
        base: ['unequip', 'throw', 'drop', 'cancel'],
        withFootItem: ['unequip', 'throw', 'drop', 'swap', 'cancel'],
        withKotonoha: ['unequip', 'throw', 'drop', 'kotonoha', 'cancel'],
        withKotonohaAndFoot: ['unequip', 'throw', 'drop', 'swap', 'kotonoha', 'cancel']
    },

    // Foot item actions
    foot: {
        base: ['pickup', 'use', 'throw', 'swap', 'cancel'],
        equipable: ['pickup', 'equip', 'throw', 'swap', 'cancel'],
        money: ['pickup', 'throw', 'swap', 'cancel']
    }
};

/**
 * Helper function to get available actions for an item
 * @param {Object} item - The item object
 * @param {Object} context - Context information
 * @param {boolean} context.hasFootItem - Whether there's an item at player's feet
 * @param {boolean} context.isEquipped - Whether the item is currently equipped
 * @param {string} context.location - 'inventory', 'equipment', or 'foot'
 * @returns {Array<string>} Array of action IDs
 */
export function getAvailableActions(item, context = {}) {
    const { hasFootItem = false, isEquipped = false, location = 'inventory' } = context;

    // Handle foot items separately
    if (location === 'foot') {
        if (item.type === 'money') {
            return ITEM_ACTIONS.foot.money;
        }
        if (item.equipSlot) {
            return ITEM_ACTIONS.foot.equipable;
        }
        return ITEM_ACTIONS.foot.base;
    }

    // Handle equipped items
    // Handle equipped items
    if (isEquipped) {
        const hasKotonoha = item.equipSlot === 'weapon' && item.kotonohaSlots;
        if (hasKotonoha) {
            return hasFootItem ? ITEM_ACTIONS.equipped.withKotonohaAndFoot : ITEM_ACTIONS.equipped.withKotonoha;
        }
        return hasFootItem ? ITEM_ACTIONS.equipped.withFootItem : ITEM_ACTIONS.equipped.base;
    }

    // Get base actions for item type
    const itemType = item.equipSlot || item.type;
    const actionDef = ITEM_ACTIONS[itemType];

    if (!actionDef) {
        // Fallback for unknown item types
        return hasFootItem ? ['use', 'throw', 'drop', 'swap', 'cancel'] : ['use', 'throw', 'drop', 'cancel'];
    }

    // For weapons, check if they have kotonoha slots
    if (itemType === 'weapon' && item.kotonohaSlots) {
        if (hasFootItem) {
            return actionDef.withBoth;
        }
        return actionDef.withKotonoha;
    }

    // For fude, return appropriate action set
    if (itemType === 'fude') {
        return hasFootItem ? actionDef.withFootItem : actionDef.base;
    }

    // For fude, return appropriate action set
    if (itemType === 'fude') {
        return hasFootItem ? actionDef.withFootItem : actionDef.base;
    }

    // For other items, return appropriate action set
    return hasFootItem ? actionDef.withFootItem : actionDef.base;
}

/**
 * Convert action IDs to display labels
 * @param {Array<string>} actionIds - Array of action IDs
 * @returns {Array<string>} Array of display labels
 */
export function getActionLabels(actionIds) {
    return actionIds.map(id => ACTION_LABELS[id] || id);
}
