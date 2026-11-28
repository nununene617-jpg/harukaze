/**
 * item-sort.js
 * Provides sortInventory() - a pure function that sorts a player's inventory
 * into the canonical category order for this game.
 *
 * Sort order (main categories):
 *   1. Currently equipped items (weapon / armor / ring / fude)
 *   2. Weapons         (type === 'weapon')
 *   3. Armor           (type === 'armor')
 *   4. Rings           (type === 'ring')
 *   5. Brushes / Staves(type === 'fude')
 *   6. Recovery items  (type === 'potion')
 *   7. Everything else
 *
 * Sub-category (same main category): ITEM_MASTER definition order (id order).
 * This gives the designer full control over visual ordering just by editing
 * item-master.js, and avoids locale / browser quirks of localeCompare.
 *
 * To add a new genre in the future, insert it into SORT_CATEGORIES below.
 * Items whose type is not listed will automatically fall into the 'other' bucket.
 */

import { ITEM_MASTER } from '../data/item-master.js';

// ── Category order ────────────────────────────────────────────────────────────
// 'equipped' is a pseudo-category resolved at runtime via player.isEquipped()
const SORT_CATEGORIES = [
    'equipped',
    'weapon',
    'shield',
    'armor',
    'ring',
    'fude',
    'potion',
    'book',
    // ↑ Add new genres here as the game grows
    'other',   // fallback – always kept last
];

// ── Sub-category order: ITEM_MASTER definition order ─────────────────────────
// Build an index map once (module load time) so sort comparisons are O(1).
const ITEM_ID_ORDER = Object.fromEntries(
    Object.keys(ITEM_MASTER).map((id, i) => [id, i])
);

/**
 * Return the main-category rank of an item (lower = earlier in list).
 * @param {import('../entities/item.js').Item} item
 * @param {import('../entities/player.js').Player} player
 * @returns {number}
 */
function getCategoryRank(item, player) {
    // Rank 0: currently equipped – use the existing isEquipped() helper
    if (player.isEquipped(item)) return 0;

    const idx = SORT_CATEGORIES.indexOf(item.type);
    if (idx === -1) {
        // Type not listed → 'other' bucket (second to last index, 0-based)
        return SORT_CATEGORIES.indexOf('other');
    }
    return idx;
}

/**
 * Sort the player's inventory in-place (and return it) according to the
 * canonical category order defined above.
 *
 * @param {import('../entities/item.js').Item[]} inventory - The raw inventory array
 * @param {import('../entities/player.js').Player} player   - Used for isEquipped()
 * @returns {import('../entities/item.js').Item[]}          - The sorted array (same reference)
 */
export function sortInventory(inventory, player) {
    inventory.sort((a, b) => {
        // 1. Compare main category
        const rankA = getCategoryRank(a, player);
        const rankB = getCategoryRank(b, player);
        if (rankA !== rankB) return rankA - rankB;

        // 2. Same category → ITEM_MASTER definition order
        const orderA = ITEM_ID_ORDER[a.id] ?? 9999;
        const orderB = ITEM_ID_ORDER[b.id] ?? 9999;
        return orderA - orderB;
    });

    return inventory;
}
