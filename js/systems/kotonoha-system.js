import { KOTONOHA_MASTER } from '../data/kotonoha-master.js';
import { InkManager } from '../systems/ink-manager.js';

export class KotonohaSystem {
    constructor(game) {
        this.game = game;
    }

    /**
     * Open kotonoha management menu for a weapon
     * @param {Equipment} weapon - The weapon to manage kotonoha for
     */
    openKotonohaMenu(weapon) {
        if (!weapon || !weapon.kotonohaSlots) {
            this.game.log("この武器にはコトノハをセットできない。");
            return;
        }

        console.log("Opening kotonoha menu for:", weapon.name);

        // Set state
        this.game.gameState = 'KOTONOHA_SLOT_SELECT';
        this.game.menuState.kotonohaWeapon = weapon;
        this.game.menuState.kotonohaSelectedSlot = 0; // 0: scale, 1: nature
        this.game.menuState.preselectedKotonohaId = null; // Clear any preselection

        this.renderKotonohaSlotSelect();
    }

    /**
     * Open kotonoha slot selection from kotonoha book
     * @param {Equipment} weapon - The weapon to attach kotonoha to
     * @param {string} kotonohaId - ID of the kotonoha to attach
     */
    openKotonohaSlotSelectFromBook(weapon, kotonohaId) {
        if (!weapon || !weapon.kotonohaSlots) {
            this.game.log("この武器にはコトノハをセットできない。");
            return;
        }

        console.log("Opening slot select for weapon:", weapon.name, "kotonoha:", kotonohaId);

        const kotonoha = KOTONOHA_MASTER[kotonohaId];
        if (!kotonoha) {
            this.game.log("コトノハデータが見つからない。");
            return;
        }

        // Set state
        this.game.gameState = 'KOTONOHA_SLOT_SELECT';
        this.game.menuState.kotonohaWeapon = weapon;
        this.game.menuState.preselectedKotonohaId = kotonohaId; // Store preselected kotonoha

        // Auto-select appropriate slot index based on kotonoha type
        if (kotonoha.type === 'scale') {
            // Find first scale slot
            const scaleIndex = weapon.kotonohaSlots.findIndex(s => s.type === 'scale');
            this.game.menuState.kotonohaSelectedSlot = scaleIndex >= 0 ? scaleIndex : 0;
        } else if (kotonoha.type === 'nature') {
            // For nature, select the first empty nature slot, or front if both are full
            const frontIndex = weapon.kotonohaSlots.findIndex(s => s.type === 'nature_front');
            const backIndex = weapon.kotonohaSlots.findIndex(s => s.type === 'nature_back');

            if (frontIndex >= 0 && !weapon.kotonohaSlots[frontIndex].kotonohaId) {
                this.game.menuState.kotonohaSelectedSlot = frontIndex;
            } else if (backIndex >= 0 && !weapon.kotonohaSlots[backIndex].kotonohaId) {
                this.game.menuState.kotonohaSelectedSlot = backIndex;
            } else if (frontIndex >= 0) {
                this.game.menuState.kotonohaSelectedSlot = frontIndex; // default to front if both full
            } else {
                this.game.menuState.kotonohaSelectedSlot = 0; // fallback
            }
        }

        this.renderKotonohaSlotSelect();
    }

    /**
     * Render Kotonoha-related UI based on current state
     */
    render() {
        if (this.game.gameState === 'KOTONOHA_SLOT_SELECT') {
            this.renderKotonohaSlotSelect();
        } else if (this.game.gameState === 'KOTONOHA_SELECT') {
            this.renderKotonohaSelect();
        }
    }

    /**
     * Handle input for Kotonoha-related UI based on current state
     */
    handleInput(action) {
        if (this.game.gameState === 'KOTONOHA_SLOT_SELECT') {
            this.handleKotonohaSlotSelect(action);
        } else if (this.game.gameState === 'KOTONOHA_SELECT') {
            this.handleKotonohaSelect(action);
        }
    }

    /**
     * Render kotonoha slot selection UI
     */
    renderKotonohaSlotSelect() {
        console.log("renderKotonohaSlotSelect called");

        const container = document.getElementById('menu-container');
        if (!container) {
            console.error("menu-container not found!");
            return;
        }

        container.style.display = 'block';

        const list = document.getElementById('selection-list');
        const pageInfo = document.getElementById('page-info');

        if (!list || !pageInfo) {
            console.error("selection-list or page-info not found!");
            return;
        }

        list.innerHTML = '';
        pageInfo.textContent = 'コトノハ管理 [↑↓: 選択 Z: 装着/取外 X: 戻る]';

        const weapon = this.game.menuState.kotonohaWeapon;
        console.log("Current weapon:", weapon);
        if (!weapon) {
            console.error("No weapon in menuState!");
            return;
        }

        // Show weapon name
        const titleLi = document.createElement('li');
        titleLi.style.color = '#ffff00';

        const labelSpan = document.createElement('span');
        labelSpan.textContent = '武器: ';
        titleLi.appendChild(labelSpan);

        if (weapon.renderKotonohaName) {
            const nameElement = weapon.renderKotonohaName(KOTONOHA_MASTER);
            titleLi.appendChild(nameElement);
        } else {
            const nameSpan = document.createElement('span');
            nameSpan.textContent = weapon.getDisplayName();
            titleLi.appendChild(nameSpan);
        }

        list.appendChild(titleLi);

        // Show slots - iterate through weapon's slot array
        if (!weapon.kotonohaSlots || !Array.isArray(weapon.kotonohaSlots)) {
            console.error("weapon.kotonohaSlots is not an array!");
            return;
        }

        weapon.kotonohaSlots.forEach((slot, index) => {
            const li = document.createElement('li');

            // Get slot type name
            const slotTypeNames = {
                'scale': '規模スロット',
                'nature_front': '性質表スロット',
                'nature_back': '性質裏スロット'
            };
            const slotName = slotTypeNames[slot.type] || `${slot.type}スロット`;

            // Get equipped kotonoha
            const kotonohaId = slot.kotonohaId;

            if (kotonohaId) {
                const kotonoha = KOTONOHA_MASTER[kotonohaId];
                let displayName = kotonohaId;

                if (kotonoha) {
                    if (kotonoha.type === 'nature') {
                        // Nature type: show appropriate face
                        if (slot.type === 'nature_front') {
                            displayName = kotonoha.front.name;
                        } else if (slot.type === 'nature_back') {
                            displayName = kotonoha.back.name;
                        } else {
                            displayName = kotonoha.conceptName;
                        }
                    } else {
                        // Scale type
                        displayName = kotonoha.name;
                    }
                }

                li.textContent = `${slotName}: ［${displayName}］`;
            } else {
                li.textContent = `${slotName}: (空)`;
            }

            if (index === this.game.menuState.kotonohaSelectedSlot) {
                li.classList.add('selected');
            }

            list.appendChild(li);
        });

        // --- Detail Window Logic ---
        const kotonohaDetailWindow = document.getElementById('kotonoha-detail-window');
        const kotonohaDetailContent = document.getElementById('kotonoha-detail-content');

        if (kotonohaDetailWindow) {
            kotonohaDetailWindow.style.display = 'block';
        }

        if (kotonohaDetailContent) {
            kotonohaDetailContent.innerHTML = '';
            const slots = [
                { key: 'scale', name: '規模スロット' },
                { key: 'nature_front', name: '性質表スロット' },
                { key: 'nature_back', name: '性質裏スロット' }
            ];
            const selectedSlot = slots[this.game.menuState.kotonohaSelectedSlot];
            const kotonohaId = weapon.kotonohaSlots[selectedSlot.key];

            if (kotonohaId) {
                const masterData = KOTONOHA_MASTER[kotonohaId];
                if (masterData) {
                    if (masterData.type === 'nature') {
                        // Concept logic
                        const titleDiv = document.createElement('div');
                        titleDiv.style.color = '#ffff00';
                        titleDiv.style.marginBottom = '10px';
                        titleDiv.style.borderBottom = '1px solid #666';
                        titleDiv.textContent = `${masterData.conceptName}の言葉`;
                        kotonohaDetailContent.appendChild(titleDiv);

                        // Front effect
                        const frontDiv = document.createElement('div');
                        frontDiv.style.marginBottom = '8px';
                        const frontTitle = document.createElement('div');
                        frontTitle.style.color = '#ff4444';
                        frontTitle.textContent = `【表】${masterData.front.name}`;
                        const frontDesc = document.createElement('div');
                        frontDesc.style.fontSize = '0.9em';
                        frontDesc.style.color = '#ddd';
                        frontDesc.textContent = masterData.front.description;
                        frontDiv.appendChild(frontTitle);
                        frontDiv.appendChild(frontDesc);
                        kotonohaDetailContent.appendChild(frontDiv);

                        // Back effect
                        const backDiv = document.createElement('div');
                        const backTitle = document.createElement('div');
                        backTitle.style.color = '#aa44ff';
                        backTitle.textContent = `【裏】${masterData.back.name}`;
                        const backDesc = document.createElement('div');
                        backDesc.style.fontSize = '0.9em';
                        backDesc.style.color = '#ddd';
                        backDesc.textContent = masterData.back.description;
                        backDiv.appendChild(backTitle);
                        backDiv.appendChild(backDesc);
                        kotonohaDetailContent.appendChild(backDiv);
                    } else {
                        // Scale logic
                        const titleDiv = document.createElement('div');
                        titleDiv.style.color = '#ff8800';
                        titleDiv.style.marginBottom = '10px';
                        titleDiv.style.borderBottom = '1px solid #666';
                        titleDiv.textContent = masterData.name;
                        kotonohaDetailContent.appendChild(titleDiv);

                        const descDiv = document.createElement('div');
                        descDiv.textContent = masterData.description;
                        kotonohaDetailContent.appendChild(descDiv);
                    }
                }
            }
        }

        // --- Dynamic Positioning Logic ---
        setTimeout(() => {
            const selectedLi = list.querySelector('li.selected');
            if (selectedLi && kotonohaDetailWindow) {
                const container = document.getElementById('menu-container');
                if (container) {
                    const containerRect = container.getBoundingClientRect();
                    const liRect = selectedLi.getBoundingClientRect();

                    let relativeTop = liRect.top - containerRect.top;
                    const windowHeight = kotonohaDetailWindow.offsetHeight || 300;
                    const screenHeight = containerRect.height;

                    relativeTop -= 10;

                    if (relativeTop + windowHeight > screenHeight - 20) {
                        relativeTop = screenHeight - windowHeight - 20;
                    }
                    if (relativeTop < 10) relativeTop = 10;

                    kotonohaDetailWindow.style.top = `${relativeTop}px`;
                }
            }
        }, 0);
    }

    /**
     * Handle input for kotonoha slot selection
     * @param {Object} action - Input action
     */
    handleKotonohaSlotSelect(action) {
        let menuAction = null;
        if (action.type === 'menu') {
            menuAction = 'cancel';
        } else if (action.type === 'confirm' || action.type === 'attack') {
            menuAction = 'confirm';
        } else if (action.type === 'move') {
            if (action.dy < 0) menuAction = 'up';
            else if (action.dy > 0) menuAction = 'down';
        }

        if (menuAction === 'cancel') {
            // Check if we came from kotonoha book
            if (this.game.menuState.preselectedKotonohaId) {
                // Return to kotonoha book
                this.game.gameState = 'MENU';
                this.game.menuState.activeTab = 3;
                this.game.menuState.preselectedKotonohaId = null;
                this.game.renderMenu();
            } else {
                // Return to action menu (normal flow from equipment)
                this.game.gameState = 'ACTION_MENU';
                this.game.renderMenu();
            }
            return;
        }

        if (menuAction === 'up') {
            const weapon = this.game.menuState.kotonohaWeapon;
            const slotCount = weapon.kotonohaSlots.length;
            this.game.menuState.kotonohaSelectedSlot = (this.game.menuState.kotonohaSelectedSlot - 1 + slotCount) % slotCount;
            this.renderKotonohaSlotSelect();
        } else if (menuAction === 'down') {
            const weapon = this.game.menuState.kotonohaWeapon;
            const slotCount = weapon.kotonohaSlots.length;
            this.game.menuState.kotonohaSelectedSlot = (this.game.menuState.kotonohaSelectedSlot + 1) % slotCount;
            this.renderKotonohaSlotSelect();
        } else if (menuAction === 'confirm') {
            const slotIndex = this.game.menuState.kotonohaSelectedSlot;

            // Check if we have a preselected kotonoha
            if (this.game.menuState.preselectedKotonohaId) {
                // Directly attach the preselected kotonoha
                this.attachKotonoha(this.game.menuState.preselectedKotonohaId, slotIndex);
            } else {
                // Open kotonoha selection for this slot (normal flow)
                this.openKotonohaSelect(slotIndex);
            }
        }
    }

    /**
     * Open kotonoha selection menu for a specific slot
     * @param {number} slotIndex - Index of the slot in kotonohaSlots array
     */
    openKotonohaSelect(slotIndex) {
        console.log("Opening kotonoha select for slot index:", slotIndex);

        this.game.gameState = 'KOTONOHA_SELECT';
        this.game.menuState.kotonohaSlotIndex = slotIndex;
        this.game.menuState.kotonohaSelectIndex = 0;
        this.game.menuState.kotonohaSelectPage = 0;

        this.renderKotonohaSelect();
    }

    /**
     * Render kotonoha selection UI
     */
    renderKotonohaSelect() {
        console.log("renderKotonohaSelect called");

        const container = document.getElementById('menu-container');
        if (!container) {
            console.error("menu-container not found!");
            return;
        }

        container.style.display = 'block';

        const list = document.getElementById('selection-list');
        const pageInfo = document.getElementById('page-info');

        if (!list || !pageInfo) {
            console.error("selection-list or page-info not found!");
            return;
        }

        list.innerHTML = '';

        const slotIndex = this.game.menuState.kotonohaSlotIndex;
        const weapon = this.game.menuState.kotonohaWeapon;
        const slot = weapon.kotonohaSlots[slotIndex];

        if (!slot) {
            console.error("Invalid slot index:", slotIndex);
            return;
        }

        const slotType = slot.type;
        console.log("Slot index:", slotIndex, "Slot type:", slotType);

        const slotNames = {
            'scale': '規模',
            'nature_front': '性質表',
            'nature_back': '性質裏'
        };
        const slotName = slotNames[slotType] || '不明';

        // Get eligible kotonoha from player's book
        const eligibleKotonoha = [];

        // Add "remove" option if something is equipped
        if (slot.kotonohaId) {
            eligibleKotonoha.push({ id: null, name: '(取り外す)', count: 0 });
        }

        // Add kotonoha from player's book that match this slot type
        for (const kotonohaId in this.game.player.kotonohaBook) {
            const kotonoha = KOTONOHA_MASTER[kotonohaId];
            if (!kotonoha) continue;

            // Check if kotonoha type matches slot
            if (slotType === 'scale' && kotonoha.type !== 'scale') continue;
            if ((slotType === 'nature_front' || slotType === 'nature_back') && kotonoha.type !== 'nature') continue;

            // Check if this kotonoha can be attached (same-nature check)
            if (!weapon.canAttachKotonoha(slotIndex, kotonohaId, KOTONOHA_MASTER)) {
                continue; // Skip if same nature is already in opposite slot
            }

            const count = this.game.player.getKotonohaCount(kotonohaId);
            if (count > 0) {
                let displayName, displayDescription;

                if (kotonoha.type === 'nature') {
                    // Nature types have front/back
                    if (slotType === 'nature_front') {
                        displayName = kotonoha.front.name;
                        displayDescription = kotonoha.front.description;
                    } else {
                        displayName = kotonoha.back.name;
                        displayDescription = kotonoha.back.description;
                    }
                } else {
                    // Scale types
                    displayName = kotonoha.name;
                    displayDescription = kotonoha.description;
                }

                eligibleKotonoha.push({
                    id: kotonohaId,
                    name: displayName,
                    description: displayDescription,
                    type: kotonoha.type,
                    slotType: slotType,
                    count: count
                });
            }
        }

        if (eligibleKotonoha.length === 0) {
            const li = document.createElement('li');
            li.textContent = "(使用可能なコトノハがない)";
            list.appendChild(li);
            return;
        }

        const itemsPerPage = this.game.menuState.itemsPerPage || 10;
        const totalPages = Math.max(1, Math.ceil(eligibleKotonoha.length / itemsPerPage));
        const currentPage = (this.game.menuState.kotonohaSelectPage || 0) + 1;

        pageInfo.textContent = `${slotName}スロット (${currentPage}/${totalPages}) [↑↓: 選択 A/S: ページ Z: 装着 X: 戻る]`;

        // Pagination slice
        const startIdx = (this.game.menuState.kotonohaSelectPage || 0) * itemsPerPage;
        const pageItems = eligibleKotonoha.slice(startIdx, startIdx + itemsPerPage);

        // Render list
        pageItems.forEach((kotonoha, index) => {
            const li = document.createElement('li');

            // Calculate Cost for prediction
            let cost = 15;
            if (kotonoha.id === 'scale_very') cost = 30;
            else if (kotonoha.id === 'scale_slightly') cost = 10;
            else if (kotonoha.type === 'nature') cost = 20;

            const prediction = InkManager.predictConsumption(this.game.player, cost);

            if (kotonoha.id === null) {
                li.textContent = kotonoha.name;
            } else {
                // Color the kotonoha name
                const nameSpan = document.createElement('span');
                if (kotonoha.slotType === 'nature_back') {
                    nameSpan.style.color = '#aa44ff'; // Purple for nature_back
                } else if (kotonoha.slotType === 'nature_front') {
                    nameSpan.style.color = '#ff4444'; // Red for nature_front
                } else if (kotonoha.type === 'scale') {
                    nameSpan.style.color = '#ff8800'; // Orange for scale
                }
                nameSpan.textContent = kotonoha.name;

                li.appendChild(nameSpan);

                const countText = document.createTextNode(` ×${kotonoha.count}`);
                li.appendChild(countText);

                // Add Ink/Safety Info
                const infoSpan = document.createElement('span');
                infoSpan.style.fontSize = '0.8em';

                if (!prediction.possible) {
                    // Safety Lock Active
                    infoSpan.textContent = " (理性が限界)";
                    infoSpan.style.color = '#888';
                    li.style.color = '#666'; // Gray out entire line
                    li.classList.add('disabled');
                } else if (prediction.type === 'ink') {
                    // Ink available
                    infoSpan.textContent = ` (墨${cost})`;
                    infoSpan.style.color = '#ccccff';
                } else {
                    // Using Injiru
                    infoSpan.textContent = ` (墨不足)`;
                    infoSpan.style.color = '#ff69b4';
                }
                li.appendChild(infoSpan);
            }

            if (index === this.game.menuState.kotonohaSelectIndex) {
                li.classList.add('selected');
            }

            list.appendChild(li);
        });

        // Store for later use
        this.game.menuState.eligibleKotonoha = eligibleKotonoha;

        // --- Detail Window Logic ---
        const kotonohaDetailWindow = document.getElementById('kotonoha-detail-window');
        const kotonohaDetailContent = document.getElementById('kotonoha-detail-content');

        if (kotonohaDetailWindow) {
            kotonohaDetailWindow.style.display = 'block';
        }

        if (kotonohaDetailContent) {
            kotonohaDetailContent.innerHTML = '';
            const selected = eligibleKotonoha[this.game.menuState.kotonohaSelectIndex];

            if (selected && selected.id !== null) {
                const masterData = KOTONOHA_MASTER[selected.id];
                if (masterData) {
                    if (masterData.type === 'nature') {
                        // Concept logic
                        const titleDiv = document.createElement('div');
                        titleDiv.style.color = '#ffff00';
                        titleDiv.style.marginBottom = '10px';
                        titleDiv.style.borderBottom = '1px solid #666';
                        titleDiv.textContent = `${masterData.conceptName}の言葉`;
                        kotonohaDetailContent.appendChild(titleDiv);

                        // Front effect
                        const frontDiv = document.createElement('div');
                        frontDiv.style.marginBottom = '8px';
                        const frontTitle = document.createElement('div');
                        frontTitle.style.color = '#ff4444';
                        frontTitle.textContent = `【表】${masterData.front.name}`;
                        const frontDesc = document.createElement('div');
                        frontDesc.style.fontSize = '0.9em';
                        frontDesc.style.color = '#ddd';
                        frontDesc.textContent = masterData.front.description;
                        frontDiv.appendChild(frontTitle);
                        frontDiv.appendChild(frontDesc);
                        kotonohaDetailContent.appendChild(frontDiv);

                        // Back effect
                        const backDiv = document.createElement('div');
                        const backTitle = document.createElement('div');
                        backTitle.style.color = '#aa44ff';
                        backTitle.textContent = `【裏】${masterData.back.name}`;
                        const backDesc = document.createElement('div');
                        backDesc.style.fontSize = '0.9em';
                        backDesc.style.color = '#ddd';
                        backDesc.textContent = masterData.back.description;
                        backDiv.appendChild(backTitle);
                        backDiv.appendChild(backDesc);
                        kotonohaDetailContent.appendChild(backDiv);
                    } else {
                        // Scale logic
                        const titleDiv = document.createElement('div');
                        titleDiv.style.color = '#ff8800';
                        titleDiv.style.marginBottom = '10px';
                        titleDiv.style.borderBottom = '1px solid #666';
                        titleDiv.textContent = masterData.name;
                        kotonohaDetailContent.appendChild(titleDiv);

                        const descDiv = document.createElement('div');
                        descDiv.textContent = masterData.description;
                        kotonohaDetailContent.appendChild(descDiv);
                    }
                }
            }
        }

        // --- Dynamic Positioning Logic ---
        setTimeout(() => {
            const selectedLi = list.querySelector('li.selected');
            if (selectedLi && kotonohaDetailWindow) {
                const container = document.getElementById('menu-container');
                if (container) {
                    const containerRect = container.getBoundingClientRect();
                    const liRect = selectedLi.getBoundingClientRect();

                    let relativeTop = liRect.top - containerRect.top;
                    const windowHeight = kotonohaDetailWindow.offsetHeight || 300;
                    const screenHeight = containerRect.height;

                    relativeTop -= 10;

                    if (relativeTop + windowHeight > screenHeight - 20) {
                        relativeTop = screenHeight - windowHeight - 20;
                    }
                    if (relativeTop < 10) relativeTop = 10;

                    kotonohaDetailWindow.style.top = `${relativeTop}px`;
                }
            }
        }, 0);
    }

    /**
     * Handle input for kotonoha selection
     * @param {Object} action - Input action
     */
    handleKotonohaSelect(action) {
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
            this.game.gameState = 'KOTONOHA_SLOT_SELECT';
            this.renderKotonohaSlotSelect();
            return;
        }

        const eligibleKotonoha = this.game.menuState.eligibleKotonoha || [];
        if (eligibleKotonoha.length === 0) return;

        if (menuAction === 'page_prev') {
            const itemsPerPage = this.game.menuState.itemsPerPage || 10;
            const totalPages = Math.max(1, Math.ceil(eligibleKotonoha.length / itemsPerPage));
            if (totalPages > 1) {
                this.game.menuState.kotonohaSelectPage = (this.game.menuState.kotonohaSelectPage - 1 + totalPages) % totalPages;
                this.game.menuState.kotonohaSelectIndex = 0;
                this.renderKotonohaSelect();
            }
            return;
        }

        if (menuAction === 'page_next') {
            const itemsPerPage = this.game.menuState.itemsPerPage || 10;
            const totalPages = Math.max(1, Math.ceil(eligibleKotonoha.length / itemsPerPage));
            if (totalPages > 1) {
                this.game.menuState.kotonohaSelectPage = (this.game.menuState.kotonohaSelectPage + 1) % totalPages;
                this.game.menuState.kotonohaSelectIndex = 0;
                this.renderKotonohaSelect();
            }
            return;
        }

        // Calculate items in current page for up/down navigation
        const itemsPerPage = this.game.menuState.itemsPerPage || 10;
        const startIdx = this.game.menuState.kotonohaSelectPage * itemsPerPage;
        const pageItems = eligibleKotonoha.slice(startIdx, startIdx + itemsPerPage);

        if (menuAction === 'up') {
            this.game.menuState.kotonohaSelectIndex = (this.game.menuState.kotonohaSelectIndex - 1 + pageItems.length) % pageItems.length;
            this.renderKotonohaSelect();
        } else if (menuAction === 'down') {
            this.game.menuState.kotonohaSelectIndex = (this.game.menuState.kotonohaSelectIndex + 1) % pageItems.length;
            this.renderKotonohaSelect();
        } else if (menuAction === 'confirm') {
            // Use true index from full list
            const trueIndex = startIdx + this.game.menuState.kotonohaSelectIndex;
            const selected = eligibleKotonoha[trueIndex];

            if (selected.id !== null) {
                // Safety Lock Check before attaching
                let cost = 15;
                if (selected.id === 'scale_very') cost = 30;
                else if (selected.id === 'scale_slightly') cost = 10;
                else if (selected.type === 'nature') cost = 20;

                const prediction = InkManager.predictConsumption(this.game.player, cost);

                if (!prediction.possible) {
                    this.game.log("これ以上は理性を保てない...！");
                    return; // Block action
                }
            }

            this.attachKotonoha(selected.id);
        }
    }

    /**
     * Attach or remove kotonoha from weapon slot
     * @param {string|null} kotonohaId - Kotonoha ID to attach, or null to remove
     * @param {number} optionalSlotIndex - Optional slot index to use instead of menu state
     */
    attachKotonoha(kotonohaId, optionalSlotIndex) {
        const weapon = this.game.menuState.kotonohaWeapon;
        const slotIndex = optionalSlotIndex !== undefined ? optionalSlotIndex : this.game.menuState.kotonohaSlotIndex;

        if (!weapon || slotIndex === undefined || slotIndex === null) return;

        const slot = weapon.kotonohaSlots[slotIndex];
        if (!slot) {
            console.error("Invalid slot index:", slotIndex);
            return;
        }

        // Check if there's already a kotonoha in this slot
        const currentKotonoha = slot.kotonohaId;

        if (kotonohaId === null) {
            // Remove current kotonoha
            if (currentKotonoha) {
                weapon.detachKotonoha(slotIndex);
                this.game.player.addKotonoha(currentKotonoha);

                const kotonoha = KOTONOHA_MASTER[currentKotonoha];
                let name = currentKotonoha;
                if (kotonoha) {
                    if (kotonoha.type === 'nature') {
                        // For nature types, show appropriate face based on slot
                        if (slot.type === 'nature_front') {
                            name = kotonoha.front.name;
                        } else if (slot.type === 'nature_back') {
                            name = kotonoha.back.name;
                        } else {
                            name = kotonoha.conceptName || currentKotonoha;
                        }
                    } else {
                        name = kotonoha.name;
                    }
                }
                this.game.log(`コトノハ「${name}」を取り外した。`);
            } else {
                this.game.log("何も装着されていない。");
            }
        } else {
            // Attach new kotonoha
            // Return current kotonoha to player if exists
            if (currentKotonoha) {
                if (this.game.player.getKotonohaCount(currentKotonoha) === 0) {
                    this.game.player.addKotonoha(currentKotonoha);
                }
            }

            // Calculate Cost
            let cost = 15;
            const kotonoha = KOTONOHA_MASTER[kotonohaId];
            if (kotonoha) {
                if (kotonoha.id === 'scale_very') cost = 30;
                else if (kotonoha.id === 'scale_slightly') cost = 10;
                else if (kotonoha.type === 'nature') cost = 20;
            }

            // Consume Ink
            const inkResult = InkManager.consume(this.game.player, cost);
            this.game.log(inkResult.message);

            if (!inkResult.success) {
                return; // Failed to consume (e.g. Safety Lock), stop attachment
            }

            // Attach to weapon
            weapon.attachKotonoha(slotIndex, kotonohaId);

            let name = kotonohaId;
            if (kotonoha) {
                if (kotonoha.type === 'nature') {
                    // For nature types, show appropriate face based on slot
                    if (slot.type === 'nature_front') {
                        name = kotonoha.front.name;
                    } else if (slot.type === 'nature_back') {
                        name = kotonoha.back.name;
                    } else {
                        name = kotonoha.conceptName || kotonohaId;
                    }
                } else {
                    name = kotonoha.name;
                }
            }
            this.game.log(`コトノハ「${name}」を刻んだ！`);
        }

        // Return to Kotonoha Slot Select
        this.game.gameState = 'KOTONOHA_SLOT_SELECT';
        this.renderKotonohaSlotSelect();

        // Update equipment status
        this.game.updateUI();
    }
}
