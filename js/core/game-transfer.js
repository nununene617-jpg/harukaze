/**
 * game-transfer.js
 * Transfer Book UI system
 */

import { KOTONOHA_MASTER } from '../data/kotonoha-master.js';

/**
 * Open transfer book UI (base equipment selection)
 * @param {Game} game - Game instance
 * @param {Item} transferBook - The transfer book item being used
 * @param {number} bookIndex - Index of the transfer book in inventory
 */
export function openTransferUI(game, transferBook, bookIndex, bookLocation = 'inventory') {
    // Store transfer book info
    game.menuState.transferBookItem = transferBook;
    game.menuState.transferBookIndex = bookIndex;
    game.menuState.transferBookLocation = bookLocation;
    game.menuState.transferBaseEquip = null;
    game.menuState.transferSubEquip = null;
    game.menuState.selectedIndex = 0;
    game.menuState.activeTab = 0; // Start with inventory

    // Change game state to MenuSystem handled state
    game.gameState = 'TRANSFER_BASE_SELECT';

    // Render UI Immediately via MenuSystem
    game.renderMenu();
}

export function isValidTransferBase(item) {
    if (!item) return false;
    const isEquipment = item.equipSlot && (item.equipSlot === 'weapon' || item.equipSlot === 'armor');
    return isEquipment; // Simplified for now, or add maxHitomojiSlots > 0 if strict
}

export function isValidTransferMaterial(item, baseItem) {
    if (!item) return false;
    if (item === baseItem) return false;
    const isEquipment = item.equipSlot && (item.equipSlot === 'weapon' || item.equipSlot === 'armor');
    // Must be same type? logic from handleTransferSubSelect...
    if (!isEquipment) return false;
    // Usually only same type can transfer?
    // Let's check original logic or assume same type/any mix 
    // The original logic checks if item has hitomoji/kotonoha to transfer?
    return true;
}





export function onBaseSelected(game, item, location = 'inventory', locationData = null) {
    // Check if item can be transferred
    const isEquipment = item.equipSlot && (item.equipSlot === 'weapon' || item.equipSlot === 'armor');
    const canSelect = isEquipment && item.maxHitomojiSlots > 0;

    if (!canSelect) {
        game.log('この装備は転写できない。');
        return;
    }

    // Store base equipment
    game.menuState.transferBaseEquip = item;
    game.menuState.transferBaseLocation = location;
    game.menuState.transferBaseLocationData = locationData;

    // Move to sub equipment selection
    game.menuState.selectedIndex = 0;
    game.menuState.activeTab = 0;
    game.gameState = 'TRANSFER_SUB_SELECT';
    game.renderMenu();
}





export function onSubSelected(game, item, location = 'inventory', locationData = null) {
    const baseEquip = game.menuState.transferBaseEquip;

    // Validation
    const isEquipment = item.equipSlot && (item.equipSlot === 'weapon' || item.equipSlot === 'armor');
    const isSameType = isEquipment && item.equipSlot === baseEquip.equipSlot;
    const isNotBase = item !== baseEquip;
    const canSelect = isSameType && isNotBase && item.maxHitomojiSlots > 0;

    if (!canSelect) {
        if (item === baseEquip) {
            game.log('同じ装備は選択できない。');
        } else if (!isSameType) {
            game.log('同じ種類の装備にのみ転写できる。');
        } else {
            game.log('この装備は転写できない。');
        }
        return;
    }

    // Store sub equipment
    game.menuState.transferSubEquip = item;
    game.menuState.transferSubLocation = location;
    game.menuState.transferSubLocationData = locationData;

    // Move to confirm screen
    game.menuState.confirmIndex = 0;
    game.gameState = 'TRANSFER_CONFIRM';
    renderTransferConfirm(game);
}

export function cancelSubSelect(game) {
    game.menuState.selectedIndex = 0;
    game.menuState.activeTab = 0;
    game.gameState = 'TRANSFER_BASE_SELECT';
    game.renderMenu();
}

/**
 * Render transfer confirmation screen
 * @param {Game} game - Game instance
 */
export function renderTransferConfirm(game) {
    const menuContainer = document.getElementById('menu-container');
    if (!menuContainer) return;

    if (!game.menuState.originalMenuHTML) {
        game.menuState.originalMenuHTML = menuContainer.innerHTML;
    }

    menuContainer.innerHTML = '';

    const container = document.createElement('div');
    container.style.cssText = `
        background: rgba(0, 0, 0, 0.85);
        padding: 20px;
        border: 2px solid #ffffff;
        border-radius: 4px;
        max-width: 500px;
        margin: 50px auto;
        box-shadow: 0 0 10px rgba(255, 255, 255, 0.2);
        display: flex;
        flex-direction: column;
        align-items: center;
        gap: 15px;
    `;
    menuContainer.appendChild(container);

    const title = document.createElement('h3');
    title.textContent = '転写確認';
    title.style.cssText = 'margin: 0; color: #ffffff; text-align: center; border-bottom: 1px solid #ffffff; padding-bottom: 10px; width: 100%;';
    container.appendChild(title);

    const baseEquip = game.menuState.transferBaseEquip;
    const subEquip = game.menuState.transferSubEquip;

    // Calculate preview
    const previewEnhance = Math.min(99, baseEquip.enhanceLevel + subEquip.enhanceLevel);
    const candidateHitomoji = [];
    if (subEquip.hitomojiList && subEquip.hitomojiList.length > 0) {
        candidateHitomoji.push(...subEquip.hitomojiList);
    }
    if (subEquip.innateHitomoji) {
        candidateHitomoji.push(subEquip.innateHitomoji);
    }

    const previewHitomoji = [...(baseEquip.hitomojiList || []), ...candidateHitomoji];
    if (previewHitomoji.length > baseEquip.maxHitomojiSlots) {
        const overflow = previewHitomoji.length - baseEquip.maxHitomojiSlots;
        previewHitomoji.splice(0, overflow);
    }

    // Display equipment info
    const equipInfo = document.createElement('div');
    equipInfo.style.cssText = 'font-size: 14px; width: 100%;';

    // Helper to get forced display name
    const getForcedDisplayName = (item) => {
        let displayName = item.getDisplayName ? item.getDisplayName() : item.name;
        let prefix = '';
        if (item.hitomojiList && item.hitomojiList.length > 0) {
            prefix += item.hitomojiList.join('');
        }
        let kprefix = '';
        if (item.equipSlot === 'weapon' && item.kotonohaSlots && KOTONOHA_MASTER) {
            const scaleSlot = item.kotonohaSlots.find(s => s.type === 'scale');
            const frontSlot = item.kotonohaSlots.find(s => s.type === 'nature_front');
            const backSlot = item.kotonohaSlots.find(s => s.type === 'nature_back');

            if (scaleSlot && scaleSlot.kotonohaId) {
                const k = KOTONOHA_MASTER[scaleSlot.kotonohaId];
                if (k) kprefix += k.name;
            }
            if (frontSlot && frontSlot.kotonohaId) {
                const k = KOTONOHA_MASTER[frontSlot.kotonohaId];
                if (k && k.front) kprefix += k.front.name;
            }
            if (backSlot && backSlot.kotonohaId) {
                const k = KOTONOHA_MASTER[backSlot.kotonohaId];
                if (k && k.back) kprefix += k.back.name;
            }
        }
        return kprefix + prefix + displayName;
    };

    const baseName = getForcedDisplayName(baseEquip);
    const subName = getForcedDisplayName(subEquip);

    // Calculate Kotonoha Prefix for preview
    let kotonohaPrefix = '';
    if (baseEquip.equipSlot === 'weapon' && baseEquip.kotonohaSlots && KOTONOHA_MASTER) {
        const scaleSlot = baseEquip.kotonohaSlots.find(s => s.type === 'scale');
        const frontSlot = baseEquip.kotonohaSlots.find(s => s.type === 'nature_front');
        const backSlot = baseEquip.kotonohaSlots.find(s => s.type === 'nature_back');

        if (scaleSlot && scaleSlot.kotonohaId) {
            const k = KOTONOHA_MASTER[scaleSlot.kotonohaId];
            if (k) kotonohaPrefix += k.name;
        }
        if (frontSlot && frontSlot.kotonohaId) {
            const k = KOTONOHA_MASTER[frontSlot.kotonohaId];
            if (k && k.front) kotonohaPrefix += k.front.name;
        }
        if (backSlot && backSlot.kotonohaId) {
            const k = KOTONOHA_MASTER[backSlot.kotonohaId];
            if (k && k.back) kotonohaPrefix += k.back.name;
        }
    }

    const previewName = kotonohaPrefix + (previewHitomoji.length > 0 ? previewHitomoji.join('') : '') + baseEquip.name + (previewEnhance > 0 ? `+${previewEnhance}` : '');

    equipInfo.innerHTML = `
        <div style="background: rgba(0, 0, 0, 0.5); padding: 15px; border: 1px solid #555; border-radius: 4px; box-sizing: border-box; text-align: left;">
            <div style="margin-bottom: 10px;">
                <span style="color: #00ffaa;">【ベース】</span> <span style="color: #fff; font-weight: bold;">${baseName}</span><br>
                <span style="color: #aaa; font-size: 12px; margin-left: 20px;">強化値: +${baseEquip.enhanceLevel} / 一文字: [${(baseEquip.hitomojiList || []).join(', ')}]</span>
            </div>
            <div style="margin-bottom: 10px;">
                <span style="color: #ffaa00;">【 素材 】</span> <span style="color: #fff; font-weight: bold;">${subName}</span><br>
                <span style="color: #aaa; font-size: 12px; margin-left: 20px;">強化値: +${subEquip.enhanceLevel} / 一文字: [${(subEquip.hitomojiList || []).join(', ')}]${subEquip.innateHitomoji ? ' + 固有[' + subEquip.innateHitomoji + ']' : ''}</span>
            </div>
            <div style="border-top: 1px solid #777; padding-top: 10px; margin-top: 10px;">
                <span style="color: #00ffaa;">【結果予測】</span><br>
                <span style="color: #ffd700; font-size: 16px; margin-left: 20px; font-weight: bold;">▶ ${previewName}</span><br>
                <span style="color: #aaa; font-size: 12px; margin-left: 20px;">強化値: +${previewEnhance} / 一文字: [${previewHitomoji.join(', ')}]</span>
            </div>
        </div>
    `;
    container.appendChild(equipInfo);

    // Warning
    const warning = document.createElement('div');
    warning.style.cssText = 'color: #ff6666; font-size: 12px; text-align: center; font-weight: bold; width: 100%;';
    warning.textContent = '※ 対象アイテムとベース装備以外は消滅します';
    container.appendChild(warning);

    // Confirmation buttons
    const buttonContainer = document.createElement('div');
    buttonContainer.style.cssText = 'display: flex; justify-content: center; gap: 30px; margin-top: 10px;';

    const yesButton = document.createElement('div');
    yesButton.innerHTML = `${game.menuState.confirmIndex === 0 ? '▶ ' : '&nbsp;&nbsp;&nbsp;'}はい`;
    yesButton.style.cssText = `padding: 8px 20px; color: ${game.menuState.confirmIndex === 0 ? '#00ff00' : '#aaa'}; font-weight: bold; font-size: 16px;`;
    buttonContainer.appendChild(yesButton);

    const noButton = document.createElement('div');
    noButton.innerHTML = `${game.menuState.confirmIndex === 1 ? '▶ ' : '&nbsp;&nbsp;&nbsp;'}いいえ`;
    noButton.style.cssText = `padding: 8px 20px; color: ${game.menuState.confirmIndex === 1 ? '#00ff00' : '#aaa'}; font-weight: bold; font-size: 16px;`;
    buttonContainer.appendChild(noButton);

    container.appendChild(buttonContainer);
}

/**
 * Handle input for transfer confirmation
 * @param {Game} game - Game instance
 * @param {string} action - Input action
 */
export function handleTransferConfirm(game, action) {
    if (action === 'cancel') {
        // Go back to sub selection
        game.menuState.selectedIndex = 0;
        game.menuState.activeTab = 0;
        game.gameState = 'TRANSFER_SUB_SELECT';
        const menuContainer = document.getElementById('menu-container');
        if (menuContainer && game.menuState.originalMenuHTML) {
            menuContainer.innerHTML = game.menuState.originalMenuHTML;
            delete game.menuState.originalMenuHTML;
        }
        game.renderMenu();
        return;
    }

    if (action === 'left' || action === 'right') {
        game.menuState.confirmIndex = game.menuState.confirmIndex === 0 ? 1 : 0;
        renderTransferConfirm(game);
        return;
    }

    if (action === 'confirm') {
        if (game.menuState.confirmIndex === 0) {
            // Execute transfer
            executeTransfer(game);
        } else {
            // Cancel, go back to sub selection
            game.menuState.selectedIndex = 0;
            game.menuState.activeTab = 0;
            game.gameState = 'TRANSFER_SUB_SELECT';
            const menuContainer = document.getElementById('menu-container');
            if (menuContainer && game.menuState.originalMenuHTML) {
                menuContainer.innerHTML = game.menuState.originalMenuHTML;
                delete game.menuState.originalMenuHTML;
            }
            game.renderMenu();
        }
    }
}

/**
 * Execute the transfer
 * @param {Game} game - Game instance
 */
function executeTransfer(game) {
    const baseEquip = game.menuState.transferBaseEquip;
    const subEquip = game.menuState.transferSubEquip;

    // Perform transfer
    const result = baseEquip.transferFrom(subEquip);

    if (!result.success) {
        game.log(result.message);
        game.gameState = 'MENU';
        const menuContainer = document.getElementById('menu-container');
        if (menuContainer && game.menuState.originalMenuHTML) {
            menuContainer.innerHTML = game.menuState.originalMenuHTML;
            delete game.menuState.originalMenuHTML;
        }
        game.renderMenu();
        return;
    }

    // First remove book if it's on the foot
    const bookLocation = game.menuState.transferBookLocation;
    const bookIndexToRemove = game.menuState.transferBookIndex;

    if (bookLocation === 'foot') {
        const playerTile = game.dungeon.tiles[game.player.y][game.player.x];
        playerTile.item = null;
    }

    // Ensure target is unequipped if it was equipped (so we don't end up with ghost equipment)
    if (game.player.isEquipped(subEquip)) {
        game.player.unequip(subEquip.equipSlot);
    }

    // Now remove sub equipment from its location
    if (game.menuState.transferSubLocation === 'inventory') {
        const subIndex = game.menuState.transferSubLocationData;

        if (bookLocation === 'inventory') {
            // Adjust removal order based on indices to prevent shifting issues
            if (bookIndexToRemove > subIndex) {
                game.player.inventory.splice(subIndex, 1);
                game.player.inventory.splice(bookIndexToRemove - 1, 1);
            } else if (bookIndexToRemove < subIndex) {
                game.player.inventory.splice(bookIndexToRemove, 1);
                game.player.inventory.splice(subIndex - 1, 1);
            } else {
                console.error('Transfer book and sub-equipment at same index!');
                game.player.inventory.splice(subIndex, 1);
            }
        } else {
            // Book wasn't in inventory, just remove sub
            game.player.inventory.splice(subIndex, 1);
        }
    } else {
        // Sub is not in inventory
        if (bookLocation === 'inventory') {
            game.player.inventory.splice(bookIndexToRemove, 1);
        }

        // Then remove sub-equipment
        if (game.menuState.transferSubLocation === 'equipment') {
            // Directly remove from equipment
            const slot = game.menuState.transferSubLocationData;
            const item = game.player.equipment[slot];
            if (item) {
                game.player.equipment[slot] = null;
                game.player.removeSpecialEffects(item);
                game.player.recalculateStats();
            }
        } else if (game.menuState.transferSubLocation === 'foot') {
            const playerTile = game.dungeon.tiles[game.player.y][game.player.x];
            playerTile.item = null;
        }
    }

    // Display result message
    game.log(result.message);
    if (result.hitomojiAdded && result.hitomojiAdded.length > 0) {
        game.log(`一文字「${result.hitomojiAdded.join(', ')}」を獲得した！`);
    }

    const menuContainer = document.getElementById('menu-container');
    if (menuContainer && game.menuState.originalMenuHTML) {
        menuContainer.innerHTML = game.menuState.originalMenuHTML;
        delete game.menuState.originalMenuHTML;
    }

    game.gameState = 'PLAY';
    game.menuSystem.closeMenu();
}

export function closeTransferUI(game) {
    game.gameState = 'PLAY';
    game.menuSystem.closeMenu();
}
