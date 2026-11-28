import { Item } from '../entities/item.js';

/**
 * Warehouse Class
 * Manages item storage (persistent across runs).
 */
export class Warehouse {
    constructor() {
        this.items = []; // List of Item objects
        this.maxSize = 999; // Maximum number of items
    }

    /**
     * Add item to warehouse
     * @param {Item} item
     * @returns {string|true} - true if success, error message if fail
     */
    deposit(item) {
        if (this.items.length >= this.maxSize) {
            return "倉庫がいっぱいです。";
        }
        this.items.push(item);
        return true;
    }

    /**
     * Remove item from warehouse
     * @param {number} index
     * @returns {Item|null}
     */
    withdraw(index) {
        if (index < 0 || index >= this.items.length) {
            return null;
        }
        const item = this.items.splice(index, 1)[0];
        return item;
    }

    /**
     * Sort items
     * @param {string} type - 'type', 'name', 'newest'
     */
    sort(type = 'type') {
        if (type === 'newest') {
            // Reverse current order? Or assumed added at end.
            this.items.reverse();
            return;
        }

        this.items.sort((a, b) => {
            if (type === 'type') {
                // Priority: Weapon > Armor > Ring > Potion > Scroll > Food > Other
                const typePriority = {
                    'weapon': 1, 'armor': 2, 'ring': 3,
                    'potion': 4, 'scroll': 5, 'food': 6, 'money': 99
                };
                // Get general category
                const getCat = (i) => {
                    if (i.type === 'weapon') return 1;
                    if (i.type === 'armor') return 2;
                    if (i.type === 'ring') return 3;
                    if (i.type.includes('potion')) return 4;
                    if (i.type.includes('scroll')) return 5; // trap/scroll
                    if (i.type.includes('food')) return 6;
                    return 10;
                };

                const pa = getCat(a);
                const pb = getCat(b);
                if (pa !== pb) return pa - pb;
            }
            // Secondary sort by name
            return a.name.localeCompare(b.name, 'ja');
        });
    }

    /**
     * Serialize for saving
     */
    serialize(saveManager) {
        return this.items.map(i => saveManager.serializeItem(i));
    }

    /**
     * Deserialize from save data
     */
    deserialize(data, saveManager) {
        this.items = data.map(iData => saveManager.deserializeItem(iData)).filter(i => i);
    }
}
