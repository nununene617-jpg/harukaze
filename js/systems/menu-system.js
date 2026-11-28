/**
 * menu-system.js
 * Handles menu rendering and input processing.
 * Extracted from Game.js to separate concerns.
 */
import { MENU_TABS, getAvailableActions, getActionLabels } from '../data/menu-config.js';
import { KOTONOHA_MASTER } from '../data/kotonoha-master.js';
import { getMessage } from '../data/message-config.js';
import { isValidTransferBase, onBaseSelected, closeTransferUI, isValidTransferMaterial, onSubSelected, cancelSubSelect, openTransferUI } from '../core/game-transfer.js';
import { isValidShirakamiTarget, onShirakamiTargetSelected, closeShirakamiUI, openShirakamiUI } from '../core/game-shirakami.js';
import { sortInventory } from '../items/item-sort.js';


export class MenuSystem {
    constructor(game) {
        this.game = game;
    }

    /**
     * Handle input for menu states
     * @param {Object} action - The input action object
     * @returns {boolean} - True if input was handled, false otherwise
     */
    handleInput(action) {
        // Map action.type to menuAction
        let menuAction = null;
        if (action.type === 'menu') {
            menuAction = 'cancel';
        } else if (action.type === 'confirm' || action.type === 'attack') {
            menuAction = 'confirm';
        } else if (action.type === 'move') {
            // Map movement to menu navigation
            if (action.dy < 0) menuAction = 'up';
            else if (action.dy > 0) menuAction = 'down';
            else if (action.dx < 0) menuAction = 'left';
            else if (action.dx > 0) menuAction = 'right';
        } else if (action.type === 'page_next') {
            menuAction = 'page_next';
        } else if (action.type === 'page_prev' || action.type === 'fire') {
            menuAction = 'page_prev';
        }

        // D key (foot_menu) in MENU state on the inventory tab → sort inventory
        if (action.type === 'foot_menu' &&
            this.game.gameState === 'MENU' &&
            this.game.menuState.activeTab === 0) {
            this._executeSort();
            return true;
        }

        if (!menuAction) return false;

        // Handle MENU state and item selection states
        if (['MENU', 'TRANSFER_BASE_SELECT', 'TRANSFER_SUB_SELECT', 'SHIRAKAMI_SELECT', 'TARGET_SELECT'].includes(this.game.gameState)) {
            if (menuAction === 'cancel') {
                if (this.game.gameState === 'TRANSFER_BASE_SELECT') {
                    closeTransferUI(this.game);
                } else if (this.game.gameState === 'TRANSFER_SUB_SELECT') {
                    cancelSubSelect(this.game);
                } else if (this.game.gameState === 'SHIRAKAMI_SELECT') {
                    closeShirakamiUI(this.game);
                } else if (this.game.gameState === 'TARGET_SELECT') {
                    this.game.exitTargetSelectMode(true);
                } else {
                    this.closeMenu();
                }
                return true;
            }
        } else if (this.game.gameState === 'TARGET_CONFIRM') {
            // Handle confirmation screen
            if (menuAction === 'cancel') {
                // Return to target select
                this.game.gameState = 'TARGET_SELECT';
                this.render();
                return true;
            }

            if (menuAction === 'up' || menuAction === 'down') {
                this.game.menuState.confirmIndex = this.game.menuState.confirmIndex === 0 ? 1 : 0;
                this.game.renderTargetConfirm();
                return true;
            }

            if (menuAction === 'confirm') {
                if (this.game.menuState.confirmIndex === 0) {
                    // Yes - apply effect
                    this.game.applyTargetEffect(
                        this.game.menuState.targetSelectedItem,
                        this.game.menuState.targetSelectedLocation,
                        this.game.menuState.targetSelectedLocationData
                    );
                } else {
                    // No - return to target select
                    this.game.gameState = 'TARGET_SELECT';
                    this.render();
                }
                return true;
            }
            return true;
        }
        // Handle TARGET_SELECT cancel (return to menu)
        if (this.game.gameState === 'TARGET_SELECT' && menuAction === 'cancel') {
            this.game.exitTargetSelectMode(true);
            return true;
        }

        if (this.game.gameState === 'EQUIP_ITEM_SELECT') {
            return this.handleEquipItemSelect(action);
        }

        // Common menu navigation for MENU, TARGET_SELECT, TRANSFER_BASE/SUB, and SHIRAKAMI
        if (['MENU', 'TARGET_SELECT', 'TRANSFER_BASE_SELECT', 'TRANSFER_SUB_SELECT', 'SHIRAKAMI_SELECT'].includes(this.game.gameState)) {
            // Page navigation (A/S keys) for Inventory
            if (menuAction === 'page_prev' && this.game.menuState.activeTab === 0) {
                const itemsPerPage = this.game.menuState.itemsPerPage;
                const totalPages = Math.max(1, Math.ceil(this.game.player.inventory.length / itemsPerPage));
                if (totalPages > 1) {
                    this.game.menuState.currentPage = (this.game.menuState.currentPage - 1 + totalPages) % totalPages;
                    this.game.menuState.selectedIndex = 0;
                    this.render();
                }
                return true;
            }
            if (menuAction === 'page_next' && this.game.menuState.activeTab === 0) {
                const itemsPerPage = this.game.menuState.itemsPerPage;
                const totalPages = Math.max(1, Math.ceil(this.game.player.inventory.length / itemsPerPage));
                if (totalPages > 1) {
                    this.game.menuState.currentPage = (this.game.menuState.currentPage + 1) % totalPages;
                    this.game.menuState.selectedIndex = 0;
                    this.render();
                }
                return true;
            }

            // Page navigation (A/S keys) for Kotonoha Book
            if (menuAction === 'page_prev' && this.game.menuState.activeTab === 2) {
                const itemsPerPage = this.game.menuState.itemsPerPage;
                const kotonohaList = this.game.player.getAllKotonoha();
                const totalPages = Math.max(1, Math.ceil(kotonohaList.length / itemsPerPage));
                if (totalPages > 1) {
                    this.game.menuState.kotonohaPage = (this.game.menuState.kotonohaPage - 1 + totalPages) % totalPages;
                    this.game.menuState.selectedIndex = 0;
                    this.render();
                }
                return true;
            }
            if (menuAction === 'page_next' && this.game.menuState.activeTab === 2) {
                const itemsPerPage = this.game.menuState.itemsPerPage;
                const kotonohaList = this.game.player.getAllKotonoha();
                const totalPages = Math.max(1, Math.ceil(kotonohaList.length / itemsPerPage));
                if (totalPages > 1) {
                    this.game.menuState.kotonohaPage = (this.game.menuState.kotonohaPage + 1) % totalPages;
                    this.game.menuState.selectedIndex = 0;
                    this.render();
                }
                return true;
            }

            // Tab navigation (Q/E keys)
            let maxTabs = 4;
            if (['TRANSFER_BASE_SELECT', 'TRANSFER_SUB_SELECT', 'SHIRAKAMI_SELECT'].includes(this.game.gameState)) {
                maxTabs = 1; // Only Inventory allowed for these modes
            } else if (this.game.gameState === 'TARGET_SELECT') {
                maxTabs = 2; // Inventory and Foot allowed
            }

            if (menuAction === 'right') {
                this.game.menuState.activeTab = (this.game.menuState.activeTab + 1) % maxTabs;
                this.game.menuState.selectedIndex = 0;
                this.game.menuState.currentPage = 0; // Reset page when changing tabs
                this.game.menuState.kotonohaPage = 0; // Reset kotonoha page when changing tabs
                this.render();
                return true;
            }
            if (menuAction === 'left') {
                this.game.menuState.activeTab = (this.game.menuState.activeTab + maxTabs - 1) % maxTabs;
                this.game.menuState.selectedIndex = 0;
                this.game.menuState.currentPage = 0; // Reset page when changing tabs
                this.game.menuState.kotonohaPage = 0; // Reset kotonoha page when changing tabs
                this.render();
                return true;
            }

            // List Navigation (Up/Down)
            if (this.game.menuState.activeTab === 0) { // Inventory
                const itemsPerPage = this.game.menuState.itemsPerPage;
                const startIdx = this.game.menuState.currentPage * itemsPerPage;
                const pageItems = this.game.player.inventory.slice(startIdx, startIdx + itemsPerPage);
                const max = pageItems.length;
                if (max === 0) return true;
                if (menuAction === 'up') {
                    this.game.menuState.selectedIndex = (this.game.menuState.selectedIndex - 1 + max) % max;
                    this.render();
                } else if (menuAction === 'down') {
                    this.game.menuState.selectedIndex = (this.game.menuState.selectedIndex + 1) % max;
                    this.render();
                } else if (menuAction === 'confirm') {
                    // Check if in transfer base select mode
                    if (this.game.gameState === 'TRANSFER_BASE_SELECT') {
                        const itemsPerPage = this.game.menuState.itemsPerPage;
                        const startIdx = this.game.menuState.currentPage * itemsPerPage;
                        const actualIndex = startIdx + this.game.menuState.selectedIndex;
                        const item = this.game.player.inventory[actualIndex];

                        if (item && isValidTransferBase(item)) {
                            onBaseSelected(this.game, item, 'inventory', actualIndex);
                        } else {
                            // Optional: Error sound
                            console.log("Invalid transfer base");
                        }
                        return true;
                    }

                    // Check if in transfer sub select mode
                    if (this.game.gameState === 'TRANSFER_SUB_SELECT') {
                        const itemsPerPage = this.game.menuState.itemsPerPage;
                        const startIdx = this.game.menuState.currentPage * itemsPerPage;
                        const actualIndex = startIdx + this.game.menuState.selectedIndex;
                        const item = this.game.player.inventory[actualIndex];
                        const baseInfo = this.game.menuState.transferBaseEquip;

                        if (item && isValidTransferMaterial(item, baseInfo)) {
                            onSubSelected(this.game, item, 'inventory', actualIndex);
                        } else {
                            console.log("Invalid transfer material");
                        }
                        return true;
                    }

                    // Check if in shirakami select mode
                    if (this.game.gameState === 'SHIRAKAMI_SELECT') {
                        const itemsPerPage = this.game.menuState.itemsPerPage;
                        const startIdx = this.game.menuState.currentPage * itemsPerPage;
                        const actualIndex = startIdx + this.game.menuState.selectedIndex;
                        const item = this.game.player.inventory[actualIndex];
                        const book = this.game.menuState.shirakamiBookItem;

                        if (item && isValidShirakamiTarget(item, book)) {
                            onShirakamiTargetSelected(this.game, item, 'inventory', actualIndex);
                        } else {
                            console.log("Invalid shirakami target");
                        }
                        return true;
                    }

                    // Check if in target select mode
                    if (this.game.gameState === 'TARGET_SELECT') {
                        // Store selected item and show confirmation
                        const actualIndex = startIdx + this.game.menuState.selectedIndex;
                        const selectedItem = this.game.player.inventory[actualIndex];

                        if (selectedItem) {
                            this.game.menuState.targetSelectedItem = selectedItem;
                            this.game.menuState.targetSelectedLocation = 'inventory';
                            this.game.menuState.targetSelectedLocationData = actualIndex;
                            this.game.menuState.confirmIndex = 0;
                            this.game.gameState = 'TARGET_CONFIRM';
                            this.game.renderTargetConfirm();
                        }
                    } else {
                        // Open Action Menu for Item
                        this.game.gameState = 'ACTION_MENU';
                        this.game.menuState.selectedActionIndex = 0;
                        this.render();
                    }
                }
            } else if (this.game.menuState.activeTab === 1) { // Foot (Moved to 1)
                // Get items at foot
                const playerTile = this.game.dungeon.tiles[this.game.player.y][this.game.player.x];
                const footItems = [];

                if (playerTile.item) {
                    footItems.push({ type: 'item', data: playerTile.item });
                }
                if (playerTile.type === 'stairs') {
                    footItems.push({ type: 'stairs', data: null });
                }
                if (playerTile.trap) {
                    footItems.push({ type: 'trap', data: playerTile.trap });
                }

                const max = footItems.length;
                if (max === 0) return true;

                if (menuAction === 'up') {
                    this.game.menuState.selectedIndex = (this.game.menuState.selectedIndex - 1 + max) % max;
                    this.render();
                } else if (menuAction === 'down') {
                    this.game.menuState.selectedIndex = (this.game.menuState.selectedIndex + 1) % max;
                    this.render();
                } else if (menuAction === 'confirm') {
                    const selected = footItems[this.game.menuState.selectedIndex];

                    // Check if in target select mode
                    if (this.game.gameState === 'TARGET_SELECT' && selected.type === 'item') {
                        this.game.menuState.targetSelectedItem = selected.data;
                        this.game.menuState.targetSelectedLocation = 'foot';
                        this.game.menuState.targetSelectedLocationData = null;
                        this.game.menuState.confirmIndex = 0;
                        this.game.gameState = 'TARGET_CONFIRM';
                        this.game.renderTargetConfirm();
                    } else {
                        // Normal foot item action menu
                        if (selected.type === 'item') {
                            this.game.gameState = 'ACTION_MENU';
                            this.game.menuState.selectedActionIndex = 0;
                            this.render();
                        } else if (selected.type === 'stairs') {
                            this.closeMenu();
                            this.game.startStairsConfirm();
                        } else if (selected.type === 'trap') {
                            if (selected.data.discovered) {
                                this.closeMenu();
                                selected.data.activate(this.game.player, this.game);
                            }
                        }
                    }
                }
            } else if (this.game.menuState.activeTab === 2) { // Kotonoha Book (Read-Only)
                const itemsPerPage = this.game.menuState.itemsPerPage;
                const kotonohaList = this.game.player.getAllKotonoha();
                const startIdx = this.game.menuState.kotonohaPage * itemsPerPage;
                const pageItems = kotonohaList.slice(startIdx, startIdx + itemsPerPage);
                const max = pageItems.length;
                if (max === 0) return true;

                if (menuAction === 'up') {
                    this.game.menuState.selectedIndex = (this.game.menuState.selectedIndex - 1 + max) % max;
                    this.render();
                } else if (menuAction === 'down') {
                    this.game.menuState.selectedIndex = (this.game.menuState.selectedIndex + 1) % max;
                    this.render();
                }
            } else if (this.game.menuState.activeTab === 3) { // Others
                const options = ['save', 'log', 'monster_book'];
                const max = options.length;

                if (menuAction === 'up') {
                    this.game.menuState.selectedIndex = (this.game.menuState.selectedIndex - 1 + max) % max;
                    this.render();
                } else if (menuAction === 'down') {
                    this.game.menuState.selectedIndex = (this.game.menuState.selectedIndex + 1) % max;
                    this.render();
                } else if (menuAction === 'confirm') {
                    const selected = options[this.game.menuState.selectedIndex];
                    if (selected === 'save') {
                        this.game.executeItemAction('save');
                    } else if (selected === 'log') {
                        this.game.log("ログ確認（未実装）");
                    } else if (selected === 'monster_book') {
                        this.game.log("モンスター図鑑（未実装）");
                    }
                }
            }
            return true;
        }

        // Handle ACTION_MENU state
        if (this.game.gameState === 'ACTION_MENU') {
            // ... This part is usually handled in game.js in legacy code, 
            // but if we are moving everything, we should move this too.
            // However, Action Menu Logic in game.js is HUGE and intertwined.
            // For Step 1, I should probably respect the fact that game.js MIGHT handle ACTION_MENU logic?
            // Checking game.js again... yes, ACTION_MENU logic is inside handleMenuInput.
            // I will copy it here.

            if (menuAction === 'cancel') {
                this.game.gameState = 'MENU';
                this.render();
                return true;
            }

            // Determine available actions based on active tab
            let availableActions = [];
            let item = null;
            let equipSlot = null;

            if (this.game.menuState.activeTab === 0) { // Inventory
                const itemsPerPage = this.game.menuState.itemsPerPage;
                const startIdx = this.game.menuState.currentPage * itemsPerPage;
                const actualIndex = startIdx + this.game.menuState.selectedIndex;
                item = this.game.player.inventory[actualIndex];
                if (!item) return true;

                const playerTile = this.game.dungeon.tiles[this.game.player.y][this.game.player.x];
                const hasFootItem = playerTile.item !== null && playerTile.item !== undefined;

                // Determine if equipped
                const isEquipped = this.game.player.isEquipped(item);

                availableActions = getAvailableActions(item, { hasFootItem, location: 'inventory', isEquipped });
            } else if (this.game.menuState.activeTab === 1) { // Foot
                const playerTile = this.game.dungeon.tiles[this.game.player.y][this.game.player.x];
                const footItems = [];

                if (playerTile.item) footItems.push({ type: 'item', data: playerTile.item });
                // Only items have action menu here

                const selected = footItems[this.game.menuState.selectedIndex];
                if (!selected || selected.type !== 'item') return true;

                item = selected.data;
                availableActions = getAvailableActions(item, { location: 'foot' });
            }

            const max = availableActions.length;
            if (max === 0) return true;

            if (menuAction === 'up') {
                this.game.menuState.selectedActionIndex = (this.game.menuState.selectedActionIndex - 1 + max) % max;
                this.render();
            } else if (menuAction === 'down') {
                this.game.menuState.selectedActionIndex = (this.game.menuState.selectedActionIndex + 1) % max;
                this.render();
            } else if (menuAction === 'confirm') {
                const actionId = availableActions[this.game.menuState.selectedActionIndex];

                if (actionId === 'kotonoha') {
                    // Open kotonoha management for weapon
                    this.game.kotonohaSystem.openKotonohaMenu(item);
                } else if (actionId === 'swap') {
                    if (this.game.menuState.activeTab === 0) {
                        // Inventory tab: direct swap with foot item
                        this.game.executeItemAction('swap');
                    } else if (this.game.menuState.activeTab === 1) {
                        // Foot tab: enter swap item selection mode
                        this.game.gameState = 'SWAP_ITEM';
                        this.game.menuState.swapItemIndex = 0;
                        this.game.menuState.swapItemPage = 0;
                        this.render();
                    }
                } else if (actionId === 'unequip' || actionId === 'equip') {
                    // Item knows its own slot
                    this.game.executeItemAction(actionId, item.equipSlot, item);
                } else {
                    this.game.executeItemAction(actionId, null, item);
                }
            }
            return true;
        }

        return false;
    }

    /**
     * Open menu
     */
    openMenu() {
        this.game.gameState = 'MENU';
        this.game.menuState.activeTab = 0;
        this.game.menuState.selectedIndex = 0;
        this.game.menuState.selectedActionIndex = 0;
        this.game.menuState.currentPage = 0;
        this.game.menuState.kotonohaPage = 0;
        this.render();

        const container = document.getElementById('menu-container');
        if (container) {
            container.style.display = 'block';
        }
    }

    /**
     * Close menu
     */
    closeMenu() {
        this.game.gameState = 'PLAY';
        const container = document.getElementById('menu-container');
        if (container) {
            container.style.display = 'none';
        }
    }

    /**
     * Sort the player's inventory and refresh the display.
     * Triggered by D key while the inventory tab is active.
     */
    _executeSort() {
        sortInventory(this.game.player.inventory, this.game.player);
        this.game.menuState.selectedIndex = 0;
        this.game.menuState.currentPage = 0;
        this.game.log('アイテムを整理した。');
        this.render();
    }

    /**
     * Execute item action
     */
    executeItemAction(actionType, equipSlotOrIndex, swapItem, swapItemIndex) {
        let item = null;
        let location = null;
        let actualIndex = -1;

        // Determine item and location
        if (this.game.menuState.activeTab === 0) { // Inventory
            const itemsPerPage = this.game.menuState.itemsPerPage;
            const startIdx = this.game.menuState.currentPage * itemsPerPage;
            actualIndex = startIdx + this.game.menuState.selectedIndex;
            item = this.game.player.inventory[actualIndex];
            location = 'inventory';
        } else if (this.game.menuState.activeTab === 1) { // Foot
            const playerTile = this.game.dungeon.tiles[this.game.player.y][this.game.player.x];
            item = playerTile.item;
            location = 'foot';
        }

        if (!item && actionType !== 'unequip') {
            this.closeMenu();
            return;
        }

        // Auto-unequip if action is throw or drop or swap on an equipped item
        // (Unequip action handles itself)
        if (item && this.game.player.isEquipped(item) && (actionType === 'throw' || actionType === 'drop' || actionType === 'swap')) {
            this.game.player.unequip(item.equipSlot);
        }

        // Special handling for items that require target selection
        if (actionType === 'use' && item.type === 'book' && item.itemData?.subType === 'enhancement_sand') {
            console.log("Enhancement Sand detected, entering target select mode"); // DEBUG
            // Enhancement Sand: Show category selection first
            this.game.menuState.selectedActionIndex = 0;
            this.showTargetSelect('enhance', item);
            return;
        }

        // Special handling for transfer book
        if (actionType === 'use' && item.type === 'book' && item.itemData?.subType === 'transfer_book') {
            console.log("Transfer Book detected, opening transfer UI"); // DEBUG
            this.game.menuState.selectedActionIndex = 0;
            openTransferUI(this.game, item, actualIndex, location);
            return;
        }

        // Special handling for Shirakami Book
        if (actionType === 'use' && item.type === 'book' && item.itemData?.subType === 'shirakami_book') {
            this.game.menuState.selectedActionIndex = 0;
            openShirakamiUI(this.game, item, actualIndex, location);
            return;
        }

        // Close menu first (for normal actions)
        this.game.gameState = 'PLAY';
        this.closeMenu();

        // Create appropriate action for turn manager
        let action = null;

        if (actionType === 'pickup') {
            action = { type: 'pickup' };
        } else if (actionType === 'use') {
            if (location === 'foot') {
                action = { type: 'use_foot_item', item: item };
            } else {
                action = { type: 'use_item', item: item };
            }
        } else if (actionType === 'throw') {
            if (location === 'foot') {
                action = { type: 'throw_foot_item', item: item };
            } else {
                action = { type: 'throw_item', index: actualIndex, item: item };
            }
        } else if (actionType === 'drop') {
            action = { type: 'drop_item', index: actualIndex, item: item };
        } else if (actionType === 'equip') {
            if (location === 'foot') {
                action = { type: 'equip_foot_item', item: item };
            } else {
                action = { type: 'equip_item', item: item };
            }
        } else if (actionType === 'unequip') {
            const equipSlots = ['weapon', 'armor', 'shield', 'fude', 'ring'];
            const equipSlot = equipSlotOrIndex || equipSlots[this.game.menuState.selectedIndex];
            action = { type: 'unequip_item', equipSlot: equipSlot };
        } else if (actionType === 'swap') {
            if (location === 'foot') {
                action = { type: 'swap_foot_item', inventoryIndex: swapItemIndex };
            } else if (location === 'inventory') {
                action = { type: 'swap_inventory_foot', inventoryIndex: actualIndex };
            }
        }

        if (action) {
            this.game.turnManager.processTurn(action);
        }
    }

    /**
     * Show target select window (directly to item selection)
     * @param {string} mode - 'enhance', 'identify', 'bless', etc.
     * @param {Item} item - The item being used
     */
    showTargetSelect(mode, item) {
        console.log("showTargetSelect called, mode:", mode); // DEBUG

        // Set state and targeting info
        this.game.gameState = 'TARGET_SELECT';
        this.game.menuState.targetingMode = mode;
        this.game.menuState.targetingItem = item;
        this.game.menuState.activeTab = 0; // Start with Inventory
        this.game.menuState.selectedIndex = 0; // Reset selection
        this.game.menuState.currentPage = 0; // Reset page

        // Render the menu (will show only Inventory/Equipment/Foot tabs)
        this.render();

        const messages = {
            'enhance': getMessage('MENU.ENHANCE_PROMPT'),
            'identify': getMessage('MENU.IDENTIFY_PROMPT'),
            'bless': getMessage('MENU.BLESS_PROMPT')
        };
        this.game.log(messages[mode] || getMessage('MENU.TARGET_PROMPT'));
    }

    /**
     * Render target confirmation window
     */
    renderTargetConfirm() {
        const container = document.getElementById('menu-container');
        if (!container) return;

        container.style.display = 'block';

        const list = document.getElementById('selection-list');
        if (!list) return;

        list.innerHTML = '';

        // Show page info with title
        const pageInfo = document.getElementById('page-info');
        if (pageInfo) {
            pageInfo.textContent = getMessage('MENU.CONFIRM_TITLE');
        }

        // Hide tabs in confirmation mode
        const tabs = document.querySelectorAll('.tab');
        tabs.forEach(t => {
            t.style.display = 'none';
        });

        // Show selected item info
        const itemInfo = document.createElement('div');
        itemInfo.style.cssText = 'padding: 15px; margin-bottom: 15px; border-bottom: 1px solid #444; color: #ffd700;';
        const itemName = this.game.menuState.targetSelectedItem.getDisplayName ?
            this.game.menuState.targetSelectedItem.getDisplayName() :
            this.game.menuState.targetSelectedItem.name;
        itemInfo.textContent = `${itemName}`;
        list.appendChild(itemInfo);

        // Show action message
        const actionMsg = document.createElement('div');
        actionMsg.style.cssText = 'padding: 10px 15px; margin-bottom: 20px; text-align: center; color: #aaa;';
        const actionMessages = {
            'enhance': getMessage('MENU.CONFIRM_ENHANCE'),
            'identify': getMessage('MENU.CONFIRM_IDENTIFY'),
            'bless': getMessage('MENU.CONFIRM_BLESS')
        };
        actionMsg.textContent = actionMessages[this.game.menuState.targetingMode] || getMessage('MENU.CONFIRM_USE');
        list.appendChild(actionMsg);

        // Show yes/no options
        const options = ['はい', 'いいえ'];
        options.forEach((opt, index) => {
            const li = document.createElement('li');
            li.textContent = opt;
            li.style.padding = '10px';
            li.style.textAlign = 'center';
            li.style.fontSize = '1.2em';
            if (index === this.game.menuState.confirmIndex) {
                li.classList.add('selected');
            }
            list.appendChild(li);
        });

        // Show controls
        const controls = document.createElement('div');
        controls.style.cssText = 'margin-top: 20px; padding-top: 10px; border-top: 1px solid #444; text-align: center; color: #888; font-size: 0.9em;';
        controls.textContent = getMessage('MENU.CONFIRM_CONTROLS');
        list.appendChild(controls);
    }

    /**
     * Exit target select mode
     */
    exitTargetSelectMode(cancelled) {
        if (cancelled) {
            this.game.log(getMessage('MENU.CANCELLED'));
        }

        this.game.menuState.targetingMode = null;
        this.game.menuState.targetingItem = null;
        this.game.menuState.targetSelectedItem = null;
        this.game.menuState.targetSelectedLocation = null;
        this.game.menuState.targetSelectedLocationData = null;

        // Restore tab visibility
        const tabs = document.querySelectorAll('.tab');
        tabs.forEach(t => {
            t.style.display = '';
            t.style.opacity = '1.0';
        });

        this.game.gameState = 'MENU';
        this.render();
    }

    /**
     * Apply target effect to selected item
     */
    applyTargetEffect(targetItem, location, locationData) {
        const mode = this.game.menuState.targetingMode;
        const sourceItem = this.game.menuState.targetingItem;

        if (!targetItem || !mode || !sourceItem) {
            this.exitTargetSelectMode(true);
            return;
        }

        let success = false;
        let message = '';

        switch (mode) {
            case 'enhance':
                // Enhancement Sand: increase enhancement level
                if (!targetItem.equipSlot) {
                    message = getMessage('MENU.ENHANCE_FAIL_TYPE');
                    break;
                }

                if (targetItem.canEnhance === false) {
                    message = getMessage('MENU.ENHANCE_FAIL_ACCESSORY');
                    break;
                }

                success = targetItem.enhance();
                if (success) {
                    // Remove enhancement sand from inventory
                    const sandIndex = this.game.player.inventory.indexOf(sourceItem);
                    if (sandIndex !== -1) {
                        this.game.player.inventory.splice(sandIndex, 1);
                    }

                    const displayName = targetItem.getDisplayName ? targetItem.getDisplayName() : targetItem.name;
                    message = getMessage('MENU.ENHANCE_SUCCESS', { item: displayName });
                    this.game.log(message);

                    // If item is equipped, recalculate player stats
                    if (location === 'equipment') {
                        this.game.player.recalculateStats();
                    }
                } else {
                    message = getMessage('MENU.ENHANCE_LIMIT');
                }
                break;

            case 'identify':
                // Identify item
                targetItem.identified = true;
                message = getMessage('MENU.IDENTIFY_SUCCESS', { item: targetItem.name });
                success = true;
                break;

            case 'bless':
                // Bless item
                targetItem.blessed = true;
                message = getMessage('MENU.BLESS_SUCCESS', { item: targetItem.name });
                success = true;
                break;
        }

        if (message) {
            this.game.log(message);
        }

        // Exit target select mode
        this.exitTargetSelectMode(false);
    }

    /**
     * Open item selection for equipping to a specific slot
     * @param {string} slotName - 'weapon', 'armor', 'ring'
     */
    openEquipItemSelect(slotName) {
        this.game.gameState = 'EQUIP_ITEM_SELECT';
        this.game.menuState.equipTargetSlot = slotName;
        this.game.menuState.equipSelectIndex = 0;
        this.game.menuState.equipSelectPage = 0;
        this.renderEquipItemSelect();
    }

    /**
     * Render item selection for equipping
     */
    renderEquipItemSelect() {
        const container = document.getElementById('menu-container');
        if (!container) return;
        container.style.display = 'block';

        const list = document.getElementById('selection-list');
        const pageInfo = document.getElementById('page-info');
        if (!list || !pageInfo) return;

        list.innerHTML = '';

        const slotName = this.game.menuState.equipTargetSlot;
        const slotDisplayNames = { 'weapon': '武器', 'armor': '防具', 'shield': '盾', 'fude': '筆', 'ring': '装飾' };

        const allItems = this.game.player.inventory;
        const itemsPerPage = this.game.menuState.itemsPerPage || 10;
        const totalPages = Math.max(1, Math.ceil(allItems.length / itemsPerPage));
        const currentPage = (this.game.menuState.equipSelectPage || 0) + 1;

        pageInfo.textContent = `${slotDisplayNames[slotName]}を装備 (${currentPage}/${totalPages}) [A/S: ページ Z: 装備 X: 戻る]`;

        const startIdx = (this.game.menuState.equipSelectPage || 0) * itemsPerPage;
        const pageItems = allItems.slice(startIdx, startIdx + itemsPerPage);

        if (pageItems.length === 0) {
            const li = document.createElement('li');
            li.textContent = "(持ち物なし)";
            list.appendChild(li);
        } else {
            pageItems.forEach((item, index) => {
                const li = document.createElement('li');
                const displayName = item.getDisplayName ? item.getDisplayName() : item.name;
                li.textContent = displayName;

                // Check compatibility
                let isCompatible = false;
                if (slotName === 'weapon' && item.type === 'weapon') isCompatible = true;
                if (slotName === 'armor' && item.type === 'armor') isCompatible = true;
                if (slotName === 'shield' && item.type === 'shield') isCompatible = true;
                if (slotName === 'ring' && item.type === 'ring') isCompatible = true;
                if (slotName === 'fude' && item.type === 'fude') isCompatible = true;

                if (!isCompatible) {
                    li.classList.add('disabled');
                    // Add type hint
                    const typeSpan = document.createElement('span');
                    typeSpan.style.fontSize = '0.8em';
                    typeSpan.style.marginLeft = '5px';
                    typeSpan.textContent = `(${item.type})`;
                    li.appendChild(typeSpan);
                }

                if (index === this.game.menuState.equipSelectIndex) {
                    li.classList.add('selected');
                }

                list.appendChild(li);
            });
        }
    }

    /**
     * Handle input for Equip Item Select state
     */
    handleEquipItemSelect(action) {
        let menuAction = null;
        if (action.type === 'menu') {
            menuAction = 'cancel';
        } else if (action.type === 'confirm' || action.type === 'attack') {
            menuAction = 'confirm';
        } else if (action.type === 'move') {
            if (action.dy < 0) menuAction = 'up';
            else if (action.dy > 0) menuAction = 'down';
        } else if (action.type === 'page_prev') {
            menuAction = 'page_prev';
        } else if (action.type === 'page_next') {
            menuAction = 'page_next';
        }

        if (menuAction === 'cancel') {
            this.game.gameState = 'MENU';
            this.game.menuState.activeTab = 1; // Return to Equipment tab
            this.render();
            return true;
        }

        const allItems = this.game.player.inventory;
        const itemsPerPage = this.game.menuState.itemsPerPage || 10;
        const totalPages = Math.max(1, Math.ceil(allItems.length / itemsPerPage));

        if (menuAction === 'page_prev') {
            if (totalPages > 1) {
                this.game.menuState.equipSelectPage = (this.game.menuState.equipSelectPage - 1 + totalPages) % totalPages;
                this.game.menuState.equipSelectIndex = 0;
                this.renderEquipItemSelect();
            }
            return true;
        }

        if (menuAction === 'page_next') {
            if (totalPages > 1) {
                this.game.menuState.equipSelectPage = (this.game.menuState.equipSelectPage + 1) % totalPages;
                this.game.menuState.equipSelectIndex = 0;
                this.renderEquipItemSelect();
            }
            return true;
        }

        const startIdx = (this.game.menuState.equipSelectPage || 0) * itemsPerPage;
        const pageItems = allItems.slice(startIdx, startIdx + itemsPerPage);

        if (menuAction === 'up') {
            this.game.menuState.equipSelectIndex = (this.game.menuState.equipSelectIndex - 1 + pageItems.length) % pageItems.length;
            this.renderEquipItemSelect();
        } else if (menuAction === 'down') {
            this.game.menuState.equipSelectIndex = (this.game.menuState.equipSelectIndex + 1) % pageItems.length;
            this.renderEquipItemSelect();
        } else if (menuAction === 'confirm') {
            if (pageItems.length === 0) return true;

            const selectedItem = pageItems[this.game.menuState.equipSelectIndex];
            const slotName = this.game.menuState.equipTargetSlot;

            // Check compatibility again just in case
            let isCompatible = false;
            if (slotName === 'weapon' && selectedItem.type === 'weapon') isCompatible = true;
            if (slotName === 'armor' && selectedItem.type === 'armor') isCompatible = true;
            if (slotName === 'ring' && selectedItem.type === 'ring') isCompatible = true;
            if (slotName === 'fude' && selectedItem.type === 'fude') isCompatible = true;

            if (isCompatible) {
                // Equip the item
                this.game.player.equipItem(selectedItem);
                this.game.log(`${selectedItem.name}を装備した。`);

                // Return to menu
                this.game.gameState = 'MENU';
                this.game.menuState.activeTab = 1;
                this.render();
            } else {
                // Play error sound or give feedback (visual only for now)
                console.log("Cannot equip this item in this slot");
            }
        }
        return true;
    }

    /**
     * Render menu content
     */
    render() {
        const container = document.getElementById('menu-container');
        if (!container) return;

        container.style.display = 'block';

        // Update equipment status display
        const weaponSpan = document.getElementById('equip-weapon');
        const armorSpan = document.getElementById('equip-armor');
        const shieldSpan = document.getElementById('equip-shield');
        const ringSpan = document.getElementById('equip-ring');
        const fudeSpan = document.getElementById('equip-fude');

        if (weaponSpan) weaponSpan.textContent = this.game.player.equipment.weapon ? this.game.player.equipment.weapon.getDisplayName() : 'なし';
        if (armorSpan) armorSpan.textContent = this.game.player.equipment.armor ? this.game.player.equipment.armor.getDisplayName() : 'なし';
        if (shieldSpan) shieldSpan.textContent = this.game.player.equipment.shield ? this.game.player.equipment.shield.getDisplayName() : 'なし';
        if (ringSpan) ringSpan.textContent = this.game.player.equipment.ring ? this.game.player.equipment.ring.getDisplayName() : 'なし';
        if (fudeSpan) fudeSpan.textContent = this.game.player.equipment.fude ? this.game.player.equipment.fude.getDisplayName() : 'なし';


        // Render Tabs
        const tabsContainer = document.querySelector('.menu-tabs');
        if (tabsContainer && tabsContainer.children.length === 0) {
            MENU_TABS.forEach(config => {
                const tab = document.createElement('div');
                tab.className = 'tab';
                tab.textContent = config.name;
                tabsContainer.appendChild(tab);
            });
        }

        const tabs = document.querySelectorAll('.tab');
        tabs.forEach((tab, index) => {
            // In TARGET_SELECT mode, use visibleInTargetSelect from MENU_TABS
            if (this.game.gameState === 'TARGET_SELECT') {
                const tabConfig = MENU_TABS[index];
                if (tabConfig && tabConfig.visibleInTargetSelect) {
                    tab.style.display = '';
                } else {
                    tab.style.display = 'none';
                }
            } else {
                tab.style.display = '';
            }

            if (index === this.game.menuState.activeTab) {
                tab.classList.add('selected');
            } else {
                tab.classList.remove('selected');
            }
        });

        // Render Selection List
        const list = document.getElementById('selection-list');
        const pageInfo = document.getElementById('page-info');

        if (!list) return;

        list.innerHTML = '';

        // Kotonoha Detail Window
        const kotonohaDetailWindow = document.getElementById('kotonoha-detail-window');
        const kotonohaDetailContent = document.getElementById('kotonoha-detail-content');

        if (kotonohaDetailWindow) {
            kotonohaDetailWindow.style.display = (this.game.menuState.activeTab === 2) ? 'block' : 'none';
        }

        // Inventory / Swap / Target items / Transfer Base / Sub / Shirakami
        if (this.game.menuState.activeTab === 0 || this.game.gameState === 'SWAP_ITEM' || this.game.gameState === 'TRANSFER_BASE_SELECT' || this.game.gameState === 'TRANSFER_SUB_SELECT' || this.game.gameState === 'SHIRAKAMI_SELECT') {
            const isSwapMode = this.game.gameState === 'SWAP_ITEM';
            const isTransferBase = this.game.gameState === 'TRANSFER_BASE_SELECT';
            const isTransferSub = this.game.gameState === 'TRANSFER_SUB_SELECT';
            const isShirakami = this.game.gameState === 'SHIRAKAMI_SELECT';

            const currentPage = (isSwapMode || isTransferBase || isTransferSub || isShirakami) ? (this.game.menuState.currentPage || 0) : this.game.menuState.currentPage;
            const selectedIndex = (isSwapMode || isTransferBase || isTransferSub || isShirakami) ? (this.game.menuState.selectedIndex || 0) : this.game.menuState.selectedIndex;

            const itemsPerPage = this.game.menuState.itemsPerPage;
            const totalItems = this.game.player.inventory.length;
            const totalPages = Math.max(1, Math.ceil(totalItems / itemsPerPage));

            if (isSwapMode) {
                pageInfo.textContent = `【交換するアイテムを選択】 [Z: 決定 X: キャンセル] (${currentPage + 1}/${totalPages})`;
            } else if (this.game.gameState === 'TARGET_SELECT') {
                pageInfo.textContent = `【どれに？】 [←/→: タブ Z: 決定 X: キャンセル]`;
            } else if (isTransferBase) {
                pageInfo.textContent = `【転写：ベース装備を選択】 [Z: 決定 X: キャンセル] (${currentPage + 1}/${totalPages})`;
            } else if (isTransferSub) {
                const baseName = this.game.menuState.transferBaseEquip ? this.game.menuState.transferBaseEquip.name : 'Unknown';
                pageInfo.textContent = `【転写：素材を選択 (Base: ${baseName})】 (${currentPage + 1}/${totalPages})`;
            } else if (isShirakami) {
                pageInfo.textContent = `【白神：捧げる供物を選択】 [Z: 決定 X: キャンセル] (${currentPage + 1}/${totalPages})`;
            } else {
                pageInfo.textContent = `所持品 [↑↓: 選択 Z: 決定 A/S: ページ] (${currentPage + 1}/${totalPages})`;
            }

            const startIdx = currentPage * itemsPerPage;
            const pageItems = this.game.player.inventory.slice(startIdx, startIdx + itemsPerPage);

            if (this.game.player.inventory.length === 0) {
                const li = document.createElement('li');
                li.textContent = "(持ち物なし)";
                list.appendChild(li);
            } else {
                pageItems.forEach((item, pageIndex) => {
                    const index = startIdx + pageIndex; // Actual inventory index
                    const li = document.createElement('li');

                    if (item.kotonohaSlots && item.renderKotonohaName) {
                        const nameElement = item.renderKotonohaName(KOTONOHA_MASTER);
                        li.appendChild(nameElement);
                    } else {
                        const displayName = item.getDisplayName ? item.getDisplayName() : item.name;
                        const nameSpan = document.createElement('span');
                        nameSpan.textContent = displayName;
                        li.appendChild(nameSpan);
                    }

                    // Prepend [E] icon if equipped
                    const isEquipped = this.game.player.isEquipped ? this.game.player.isEquipped(item) : false;
                    if (isEquipped) {
                        const equipIcon = document.createElement('span');
                        equipIcon.textContent = 'E ';
                        equipIcon.style.color = '#ffcc00';
                        li.prepend(equipIcon);
                    }

                    // Transfer Base Filtering
                    if (this.game.gameState === 'TRANSFER_BASE_SELECT') {
                        if (!isValidTransferBase(item)) {
                            li.style.color = '#666'; // Gray out
                            const invalidSpan = document.createElement('span');
                            invalidSpan.textContent = " (不可)";
                            invalidSpan.style.color = '#888';
                            li.appendChild(invalidSpan);
                        }
                    }

                    // Transfer Sub Filtering
                    if (this.game.gameState === 'TRANSFER_SUB_SELECT') {
                        const baseInfo = this.game.menuState.transferBaseEquip;
                        if (!isValidTransferMaterial(item, baseInfo)) {
                            li.style.color = '#666'; // Gray out
                            const invalidSpan = document.createElement('span');
                            invalidSpan.textContent = " (不可)";
                            invalidSpan.style.color = '#888';
                            li.appendChild(invalidSpan);
                        }
                    }

                    // Shirakami Filtering
                    if (this.game.gameState === 'SHIRAKAMI_SELECT') {
                        const book = this.game.menuState.shirakamiBookItem;
                        if (item === book) {
                            li.style.color = '#666';
                            li.innerHTML = `${item.name} <span style="color:#888;">(使用中)</span>`;
                        } else if (!isValidShirakamiTarget(item, book)) {
                            li.style.color = '#666';
                            li.innerHTML = `${item.name} <span style="color:#666;">(無効)</span>`;
                        }
                    }

                    // Show price if unpaid
                    if (item.isUnpaid) {
                        const priceSpan = document.createElement('span');
                        priceSpan.textContent = ` (${item.buyPrice}銭)`;
                        priceSpan.style.color = '#ffd700';
                        li.appendChild(priceSpan);
                    }

                    // Highlight selected item (but not during action menu)
                    if (pageIndex === selectedIndex && this.game.gameState !== 'ACTION_MENU') {
                        li.classList.add('selected');
                    }

                    // Show action menu popup (ONLY in ACTION_MENU state and NOT in SWAP_ITEM mode)
                    if (this.game.gameState === 'ACTION_MENU' && pageIndex === selectedIndex && !isSwapMode) {
                        const item = this.game.player.inventory[index];
                        li.classList.add('selected');

                        const playerTile = this.game.dungeon.tiles[this.game.player.y][this.game.player.x];
                        const hasFootItem = playerTile.item !== null && playerTile.item !== undefined;

                        const isEquipped = this.game.player.isEquipped ? this.game.player.isEquipped(item) : false;
                        const actionIds = getAvailableActions(item, { hasFootItem, location: 'inventory', isEquipped });
                        const actionLabels = getActionLabels(actionIds);

                        // Render action menu using helper (requires game.renderer to be accessible)
                        // game.renderer is public
                        const actionUl = this.game.renderer.renderActionMenu(actionLabels, this.game.menuState.selectedActionIndex);
                        li.appendChild(actionUl);
                    }

                    list.appendChild(li);
                });
            }
        } else if (this.game.menuState.activeTab === 1) { // Foot (Moved to 1)
            const playerTile = this.game.dungeon.tiles[this.game.player.y][this.game.player.x];
            const footItems = [];
            if (playerTile.item) footItems.push({ type: 'item', data: playerTile.item });
            if (playerTile.type === 'stairs') footItems.push({ type: 'stairs', data: null });
            if (playerTile.trap) footItems.push({ type: 'trap', data: playerTile.trap });

            if (footItems.length === 0) {
                const li = document.createElement('li');
                li.textContent = "(足元になし)";
                list.appendChild(li);
            } else {
                footItems.forEach((obj, idx) => {
                    const li = document.createElement('li');
                    if (obj.type === 'item') {
                        if (obj.data.renderKotonohaName) {
                            li.appendChild(obj.data.renderKotonohaName(KOTONOHA_MASTER));
                        } else {
                            const name = obj.data.getDisplayName ? obj.data.getDisplayName() : obj.data.name;
                            li.textContent = name;
                        }
                    } else if (obj.type === 'stairs') {
                        li.textContent = '階段';
                    } else if (obj.type === 'trap') {
                        li.textContent = `罠(${obj.data.name})`; // Should be hidden if not discovered? assuming visible here
                    }

                    if (idx === this.game.menuState.selectedIndex && this.game.gameState !== 'ACTION_MENU') {
                        li.classList.add('selected');
                    }

                    if (this.game.gameState === 'ACTION_MENU' && idx === this.game.menuState.selectedIndex && obj.type === 'item') {
                        li.classList.add('selected');
                        const item = obj.data;
                        const actionIds = getAvailableActions(item, { location: 'foot' });
                        const actionLabels = getActionLabels(actionIds);
                        const actionUl = this.game.renderer.renderActionMenu(actionLabels, this.game.menuState.selectedActionIndex);
                        li.appendChild(actionUl);
                    }

                    list.appendChild(li);
                });
            }
        } else if (this.game.menuState.activeTab === 2) { // Kotonoha
            const itemsPerPage = this.game.menuState.itemsPerPage;
            const kotonohaList = this.game.player.getAllKotonoha();
            const startIdx = this.game.menuState.kotonohaPage * itemsPerPage;
            const pageItems = kotonohaList.slice(startIdx, startIdx + itemsPerPage);
            const totalItems = kotonohaList.length;
            const totalPages = Math.max(1, Math.ceil(totalItems / itemsPerPage));

            pageInfo.textContent = `収集したコトノハ [A/S: ページ] (${this.game.menuState.kotonohaPage + 1}/${totalPages})`;

            if (kotonohaList.length === 0) {
                const li = document.createElement('li');
                li.textContent = "(なし)";
                list.appendChild(li);
            } else {
                pageItems.forEach((k, pageIndex) => {
                    const li = document.createElement('li');

                    if (k.type === 'nature') {
                        li.textContent = `[性質] ${k.conceptName}の言葉`;
                        li.style.color = '#88ff88';
                    } else {
                        li.textContent = `[概念] ${k.name}`;
                        li.style.color = '#88ffff';
                    }

                    if (pageIndex === this.game.menuState.selectedIndex) {
                        li.classList.add('selected');
                        // Update Detail View
                        if (kotonohaDetailContent) {
                            let html = `<div style="color:${li.style.color}; font-size:1.1em; margin-bottom:5px;">${li.textContent}</div>`;
                            html += `<div style="font-size:0.9em; color:#ccc;">${k.description || '詳細なし'}</div>`;
                            // Special handling for Nature type (Front/Back skills)
                            if (k.type === 'nature') {
                                if (k.front) {
                                    html += `<div style="margin-top:10px; color:#ffd700; font-size:0.9em;">【表】${k.front.name}</div>`;
                                    html += `<div style="font-size:0.85em; color:#bbb; padding-left:10px;">${k.front.description}</div>`;
                                }
                                if (k.back) {
                                    html += `<div style="margin-top:5px; color:#ff6b6b; font-size:0.9em;">【裏】${k.back.name}</div>`;
                                    html += `<div style="font-size:0.85em; color:#bbb; padding-left:10px;">${k.back.description}</div>`;
                                }
                            }

                            // Stats
                            html += `<div style="margin-top:10px; font-size:0.85em;">`;
                            if (k.attackMod) html += `<div>攻撃修正: ${k.attackMod > 0 ? '+' : ''}${k.attackMod}</div>`;
                            if (k.defenseMod) html += `<div>防御修正: ${k.defenseMod > 0 ? '+' : ''}${k.defenseMod}</div>`;
                            if (k.techniquePoint) html += `<div>技量pt: ${k.techniquePoint}</div>`;
                            html += `</div>`;

                            kotonohaDetailContent.innerHTML = html;
                        }
                    }
                    list.appendChild(li);
                });
            }

        } else if (this.game.menuState.activeTab === 3) { // Others
            const options = ['セーブ', 'ログ確認', 'モンスター図鑑'];
            options.forEach((opt, idx) => {
                const li = document.createElement('li');
                li.textContent = opt;
                if (idx === this.game.menuState.selectedIndex) {
                    li.classList.add('selected');
                }
                list.appendChild(li);
            });
        }

        // Render Status Window
        const statsContent = document.getElementById('menu-stats-content');
        if (statsContent) {
            const effects = this.game.player.getStatusEffects();
            const effectsStr = effects.length > 0 ? `<div style="color: #ff1493;">効果: ${effects.join(', ')}</div>` : '';

            statsContent.innerHTML = `
                <div>Lv: ${this.game.player.level}</div>
                <div>HP: ${this.game.player.hp}/${this.game.player.maxHp}</div>
                <div>匂い: ${this.game.player.scent}</div>
                <div style="color: #ff69b4;">快楽: ${Math.floor(this.game.player.pleasure)}/100</div>
                <div style="color: #ff69b4;">絶頂: ${this.game.player.climaxCount}回</div>
                <div style="color: #88ffff;">技: ${this.game.player.technique}/${this.game.player.maxTechnique}</div>
                ${effectsStr}
                <div>経験値: ${this.game.player.exp}/${this.game.player.nextLevelExp}</div>
                <div>お金: ${this.game.player.money} 銭</div>
            `;
        }

        // Render Detail Stats
        const detailPower = document.getElementById('detail-power');
        if (detailPower) detailPower.textContent = `技: ${this.game.player.technique}/${this.game.player.maxTechnique}`;
        const detailTechnique = document.getElementById('detail-technique');
        if (detailTechnique) detailTechnique.textContent = `絶頂: ${this.game.player.climaxCount}回 (×${this.game.player.getClimaxBonus().toFixed(2)})`;

        const totalDef = this.game.player.getDefense();
        const totalAtk = this.game.player.getAttack();
        const pleasureAtk = this.game.player.getPleasureAttack();

        let attackDisplay = '';
        if (totalAtk > 0 && pleasureAtk > 0) {
            attackDisplay = `攻撃: ${totalAtk} / <span style="color: #ff69b4;">快楽: ${pleasureAtk}</span>`;
        } else if (pleasureAtk > 0) {
            attackDisplay = `<span style="color: #ff69b4;">快楽攻撃: ${pleasureAtk}</span>`;
        } else if (totalAtk > 0) {
            attackDisplay = `攻撃力: ${totalAtk}`;
        } else {
            attackDisplay = `攻撃力: 0`;
        }

        const detailAttack = document.getElementById('detail-attack');
        if (detailAttack) detailAttack.innerHTML = attackDisplay;

        const detailDefense = document.getElementById('detail-defense');
        if (detailDefense) detailDefense.textContent = `防御力: ${totalDef}`;

        const detailRegen = document.getElementById('detail-regen');
        if (detailRegen) detailRegen.textContent = `自然回復: ${this.game.player.getRegenRate()}/ターン`;
    }
}
