import { KOTONOHA_MASTER } from '../data/kotonoha-master.js';

/**
 * WarehouseSystem Class
 * Handles the UI and input logic for the Warehouse (倉庫) system.
 * Extracted from game.js to improve maintainability.
 */
export class WarehouseSystem {
    constructor(game) {
        this.game = game;
    }

    /**
     * Initializes the warehouse menu state and opens it.
     */
    openWarehouseMenu() {
        this.game.gameState = 'WAREHOUSE_MENU';
        this.game.menuState.selectedIndex = 0;
        this.game.menuState.warehousePage = 0;
        this.game.menuState.itemsPerPage = 10;
        this.render();
    }

    /**
     * Closes the warehouse menu and returns to 'PLAY' state.
     */
    closeWarehouseMenu() {
        this.game.gameState = 'PLAY';
        const container = document.getElementById('menu-container');
        if (container) container.style.display = 'none';

        // Ensure UI is refreshed to hide menu remnants if necessary
        this.game.updateUI();
    }

    /**
     * Renders the warehouse menus (Main, Deposit, Withdraw, Discard).
     */
    render() {
        const container = document.getElementById('menu-container');
        if (!container) return;

        container.style.display = 'block';

        // Hide tabs
        const tabs = document.querySelectorAll('.tab');
        tabs.forEach(t => t.style.display = 'none');

        const list = document.getElementById('selection-list');
        const pageInfo = document.getElementById('page-info');
        list.innerHTML = '';
        pageInfo.textContent = '';

        // Hide Kotonoha windows
        const kotonohaDetailWindow = document.getElementById('kotonoha-detail-window');
        if (kotonohaDetailWindow) kotonohaDetailWindow.style.display = 'none';

        // Render based on sub-state
        if (this.game.gameState === 'WAREHOUSE_MENU') {
            const options = [
                '預ける (Deposit)',
                '引き出す (Withdraw)',
                '捨てる (Discard)',
                '整頓 (Sort)',
                '戻る (Return)'
            ];

            options.forEach((opt, index) => {
                const li = document.createElement('li');
                li.textContent = opt;
                if (index === this.game.menuState.selectedIndex) li.classList.add('selected');
                list.appendChild(li);
            });

            pageInfo.textContent = `倉庫番: 「何か用かね？」 [Z: 決定 X: 戻る]`;

        } else if (this.game.gameState === 'WAREHOUSE_DEPOSIT') {
            // Show Inventory
            const totalItems = this.game.player.inventory.length;
            const totalPages = Math.max(1, Math.ceil(totalItems / this.game.menuState.itemsPerPage));

            pageInfo.textContent = `預けるアイテムを選択 (${this.game.menuState.warehousePage + 1}/${totalPages}) [A/S: ページ切替]`;

            const startIdx = this.game.menuState.warehousePage * this.game.menuState.itemsPerPage;
            const pageItems = this.game.player.inventory.slice(startIdx, startIdx + this.game.menuState.itemsPerPage);

            if (totalItems === 0) {
                const li = document.createElement('li');
                li.textContent = "(持ち物なし)";
                list.appendChild(li);
            } else {
                pageItems.forEach((item, pageIndex) => {
                    const li = document.createElement('li');

                    const isEquipped = (item === this.game.player.equipment.weapon ||
                        item === this.game.player.equipment.armor ||
                        item === this.game.player.equipment.ring ||
                        item === this.game.player.equipment.fude);

                    let name = item.name;

                    if (item.kotonohaSlots && item.renderKotonohaName) {
                        const nameElement = item.renderKotonohaName(KOTONOHA_MASTER);
                        if (isEquipped) {
                            const span = document.createElement('span');
                            span.textContent = " [装]";
                            nameElement.appendChild(span);
                        }
                        li.appendChild(nameElement);
                    } else {
                        if (isEquipped) name += " [装]";
                        li.textContent = name;
                    }

                    // Style
                    if (isEquipped) li.style.color = '#aaf';

                    if (pageIndex === this.game.menuState.selectedIndex) li.classList.add('selected');
                    list.appendChild(li);
                });
            }

        } else if (this.game.gameState === 'WAREHOUSE_WITHDRAW' || this.game.gameState === 'WAREHOUSE_DISCARD') {
            // Show Warehouse Items (Shared Logic for Withdraw/Discard)
            const totalItems = this.game.warehouse.items.length;
            const totalPages = Math.max(1, Math.ceil(totalItems / this.game.menuState.itemsPerPage));

            const actionName = (this.game.gameState === 'WAREHOUSE_DISCARD') ? '捨てる' : '引き出す';
            pageInfo.textContent = `${actionName}アイテムを選択 (${this.game.menuState.warehousePage + 1}/${totalPages}) [A/S: ページ切替]`;

            const startIdx = this.game.menuState.warehousePage * this.game.menuState.itemsPerPage;
            const pageItems = this.game.warehouse.items.slice(startIdx, startIdx + this.game.menuState.itemsPerPage);

            if (totalItems === 0) {
                const li = document.createElement('li');
                li.textContent = "(倉庫は空です)";
                list.appendChild(li);
            } else {
                pageItems.forEach((item, pageIndex) => {
                    const li = document.createElement('li');

                    // Render name logic
                    if (item.kotonohaSlots && item.renderKotonohaName) {
                        const nameElement = item.renderKotonohaName(KOTONOHA_MASTER);
                        li.appendChild(nameElement);
                    } else {
                        li.textContent = item.name;
                    }

                    if (pageIndex === this.game.menuState.selectedIndex) li.classList.add('selected');
                    list.appendChild(li);
                });
            }
        }
    }

    /**
     * Handles keyboard input when the game state is in a WAREHOUSE state.
     * @param {Object} action - The input action from input handler
     */
    handleInput(action) {
        let menuAction = null;
        if (action.type === 'menu') menuAction = 'cancel';
        else if (action.type === 'confirm' || action.type === 'attack') menuAction = 'confirm';
        else if (action.type === 'move') {
            if (action.dy < 0) menuAction = 'up';
            else if (action.dy > 0) menuAction = 'down';
        } else if (action.type === 'page_next') menuAction = 'page_next';
        else if (action.type === 'page_prev') menuAction = 'page_prev';

        if (menuAction === 'cancel') {
            if (this.game.gameState === 'WAREHOUSE_MENU') {
                this.closeWarehouseMenu();
            } else {
                // Return to top menu
                this.game.gameState = 'WAREHOUSE_MENU';
                this.game.menuState.selectedIndex = 0;
                this.game.menuState.warehousePage = 0;
                this.render();
            }
            return;
        }

        if (this.game.gameState === 'WAREHOUSE_MENU') {
            if (menuAction === 'up') {
                this.game.menuState.selectedIndex = (this.game.menuState.selectedIndex - 1 + 5) % 5;
                this.render();
            } else if (menuAction === 'down') {
                this.game.menuState.selectedIndex = (this.game.menuState.selectedIndex + 1) % 5;
                this.render();
            } else if (menuAction === 'confirm') {
                const sel = this.game.menuState.selectedIndex;
                if (sel === 0) { // Deposit
                    this.game.gameState = 'WAREHOUSE_DEPOSIT';
                    this.game.menuState.selectedIndex = 0;
                    this.game.menuState.warehousePage = 0;
                    this.render();
                } else if (sel === 1) { // Withdraw
                    this.game.gameState = 'WAREHOUSE_WITHDRAW';
                    this.game.menuState.selectedIndex = 0;
                    this.game.menuState.warehousePage = 0;
                    this.render();
                } else if (sel === 2) { // Discard
                    this.game.gameState = 'WAREHOUSE_DISCARD';
                    this.game.menuState.selectedIndex = 0;
                    this.game.menuState.warehousePage = 0;
                    this.render();
                } else if (sel === 3) { // Sort
                    this.game.warehouse.sort();
                    this.game.log("倉庫を整頓しました。");
                    this.render();
                } else if (sel === 4) { // Return
                    this.closeWarehouseMenu();
                }
            }
            return;
        }

        // Helper for pagination
        const handlePagination = (totalItems) => {
            const totalPages = Math.max(1, Math.ceil(totalItems / this.game.menuState.itemsPerPage));
            if (menuAction === 'page_prev') {
                this.game.menuState.warehousePage = (this.game.menuState.warehousePage - 1 + totalPages) % totalPages;
                this.game.menuState.selectedIndex = 0;
                this.render();
                return true;
            }
            if (menuAction === 'page_next') {
                this.game.menuState.warehousePage = (this.game.menuState.warehousePage + 1) % totalPages;
                this.game.menuState.selectedIndex = 0;
                this.render();
                return true;
            }
            return false;
        };

        if (this.game.gameState === 'WAREHOUSE_DEPOSIT') {
            const items = this.game.player.inventory;
            if (handlePagination(items.length)) return;

            const pageItemsCount = Math.min(items.length - this.game.menuState.warehousePage * this.game.menuState.itemsPerPage, this.game.menuState.itemsPerPage);

            if (menuAction === 'up') {
                if (pageItemsCount > 0) {
                    this.game.menuState.selectedIndex = (this.game.menuState.selectedIndex - 1 + pageItemsCount) % pageItemsCount;
                    this.render();
                }
            } else if (menuAction === 'down') {
                if (pageItemsCount > 0) {
                    this.game.menuState.selectedIndex = (this.game.menuState.selectedIndex + 1) % pageItemsCount;
                    this.render();
                }
            } else if (menuAction === 'confirm') {
                if (items.length === 0) return;

                const index = this.game.menuState.warehousePage * this.game.menuState.itemsPerPage + this.game.menuState.selectedIndex;
                const item = items[index];

                // Prevent depositing equipped items
                if (this.game.player.isEquipped(item)) {
                    this.game.log("装備中のアイテムは預けられません。");
                    return;
                }

                const result = this.game.warehouse.deposit(item);
                if (result === true) {
                    this.game.player.removeItem(item);
                    this.game.log(`${item.name}を預けました。`);
                    // Adjust selection if needed
                    if (this.game.menuState.selectedIndex >= Math.min(this.game.player.inventory.length, this.game.menuState.itemsPerPage) && this.game.menuState.selectedIndex > 0) {
                        this.game.menuState.selectedIndex--;
                    }
                    this.render();
                } else {
                    this.game.log(result); // Error message
                }
            }

        } else if (this.game.gameState === 'WAREHOUSE_WITHDRAW') {
            const items = this.game.warehouse.items;
            if (handlePagination(items.length)) return;

            const pageItemsCount = Math.min(items.length - this.game.menuState.warehousePage * this.game.menuState.itemsPerPage, this.game.menuState.itemsPerPage);

            if (menuAction === 'up') {
                if (pageItemsCount > 0) {
                    this.game.menuState.selectedIndex = (this.game.menuState.selectedIndex - 1 + pageItemsCount) % pageItemsCount;
                    this.render();
                }
            } else if (menuAction === 'down') {
                if (pageItemsCount > 0) {
                    this.game.menuState.selectedIndex = (this.game.menuState.selectedIndex + 1) % pageItemsCount;
                    this.render();
                }
            } else if (menuAction === 'confirm') {
                if (items.length === 0) return;

                if (this.game.player.inventory.length >= this.game.player.maxInventorySize) {
                    this.game.log("持ち物がいっぱいです。");
                    return;
                }

                const index = this.game.menuState.warehousePage * this.game.menuState.itemsPerPage + this.game.menuState.selectedIndex;
                const item = this.game.warehouse.withdraw(index);

                if (item) {
                    this.game.player.addItem(item);
                    this.game.log(`${item.name}を引き出しました。`);
                    // Adjust selection
                    if (this.game.menuState.selectedIndex >= Math.min(this.game.warehouse.items.length, this.game.menuState.itemsPerPage) && this.game.menuState.selectedIndex > 0) {
                        this.game.menuState.selectedIndex--;
                    }
                    this.render();
                }
            }

        } else if (this.game.gameState === 'WAREHOUSE_DISCARD') {
            const items = this.game.warehouse.items;
            if (handlePagination(items.length)) return;

            const pageItemsCount = Math.min(items.length - this.game.menuState.warehousePage * this.game.menuState.itemsPerPage, this.game.menuState.itemsPerPage);

            if (menuAction === 'up') {
                if (pageItemsCount > 0) {
                    this.game.menuState.selectedIndex = (this.game.menuState.selectedIndex - 1 + pageItemsCount) % pageItemsCount;
                    this.render();
                }
            } else if (menuAction === 'down') {
                if (pageItemsCount > 0) {
                    this.game.menuState.selectedIndex = (this.game.menuState.selectedIndex + 1) % pageItemsCount;
                    this.render();
                }
            } else if (menuAction === 'confirm') {
                if (items.length === 0) return;

                const index = this.game.menuState.warehousePage * this.game.menuState.itemsPerPage + this.game.menuState.selectedIndex;
                const item = this.game.warehouse.items[index];

                if (item) {
                    this.game.warehouse.items.splice(index, 1);
                    this.game.log(`${item.name}を廃棄しました。`);

                    // Adjust selection
                    if (this.game.menuState.selectedIndex >= Math.min(this.game.warehouse.items.length, this.game.menuState.itemsPerPage) && this.game.menuState.selectedIndex > 0) {
                        this.game.menuState.selectedIndex--;
                    }
                    this.render();
                }
            }
        }
    }
}
