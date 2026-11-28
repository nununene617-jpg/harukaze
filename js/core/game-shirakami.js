/**
 * game-shirakami.js
 * 白神の書（Shirakami Book）UIシステム
 */

import { SHIRAKAMI_CONVERSION } from '../data/shirakami-conversion.js';
import { KOTONOHA_MASTER } from '../data/kotonoha-master.js';
import { getMessage } from '../data/message-config.js';

/**
 * 白神の書UIを開く（対象アイテム選択）
 * @param {Game} game - Game instance
 * @param {Item} book - The shirakami book item
 * @param {number} bookIndex - Index of the book in inventory
 */
export function openShirakamiUI(game, book, bookIndex, bookLocation = 'inventory') {
    // Store book info
    game.menuState.shirakamiBookItem = book;
    game.menuState.shirakamiBookIndex = bookIndex;
    game.menuState.shirakamiBookLocation = bookLocation;
    game.menuState.shirakamiTargetItem = null;
    game.menuState.selectedIndex = 0;
    game.menuState.activeTab = 0; // Inventory only? Maybe Equipment too?
    // Let's allow Inventory (0) and Equipment (1)

    // Change game state
    game.gameState = 'SHIRAKAMI_SELECT';

    // Render UI via MenuSystem
    game.renderMenu();
}



export function isValidShirakamiTarget(item, bookItem) {
    if (!item) return false;
    if (item === bookItem) return false;
    return SHIRAKAMI_CONVERSION.hasOwnProperty(item.id);
}

export function onShirakamiTargetSelected(game, item, location = 'inventory', locationData = null) {
    game.menuState.shirakamiTargetItem = item;
    game.menuState.shirakamiTargetLocation = location;
    game.menuState.shirakamiTargetLocationData = locationData;
    game.gameState = 'SHIRAKAMI_CONFIRM';
    renderShirakamiConfirm(game);
}

export function closeShirakamiUI(game) {
    game.gameState = 'PLAY';
    game.menuSystem.closeMenu();
}



/**
 * Render Confirmation Screen
 * @param {Game} game 
 */
export function renderShirakamiConfirm(game) {
    const menuContainer = document.getElementById('menu-container');
    if (!menuContainer) return;

    if (!game.menuState.originalMenuHTML) {
        game.menuState.originalMenuHTML = menuContainer.innerHTML;
    }

    menuContainer.innerHTML = '';

    // Container style - matching main menu windows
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
    title.textContent = '白神の導き';
    title.style.cssText = 'margin: 0; color: #ffffff; text-align: center; border-bottom: 1px solid #ffffff; padding-bottom: 10px; width: 100%;';
    container.appendChild(title);

    const targetItem = game.menuState.shirakamiTargetItem;
    const kotonohaId = SHIRAKAMI_CONVERSION[targetItem.id];
    const kotonoha = KOTONOHA_MASTER[kotonohaId];

    if (!kotonoha) {
        // Error fallback
        game.log("Error: Kotonoha definition not found.");
        game.gameState = 'SHIRAKAMI_SELECT';
        game.renderMenu();
        return;
    }

    // Info
    const info = document.createElement('div');
    info.style.cssText = 'text-align: center; width: 100%;';

    const itemName = targetItem.getDisplayName ? targetItem.getDisplayName() : targetItem.name;

    info.innerHTML = `
        <div style="color: #aaa; margin-bottom: 10px; font-size: 14px;">${itemName} を捧げて...</div>
        <div style="color: #00ffaa; font-size: 20px; font-weight: bold; margin-bottom: 5px;">コトノハ「${kotonoha.conceptName || kotonoha.name}」</div>
        <div style="color: #fff; font-size: 14px;">を獲得しますか？</div>
    `;
    container.appendChild(info);

    // Kotonoha Details Preview
    const details = document.createElement('div');
    details.style.cssText = 'background: rgba(0, 0, 0, 0.5); padding: 15px; border: 1px solid #555; border-radius: 4px; width: 100%; box-sizing: border-box; font-size: 13px; text-align: left;';

    let detailHtml = '';
    if (kotonoha.front) {
        detailHtml += `<div style="margin-bottom: 10px;"><strong style="color: #ffaa44;">【表】 ${kotonoha.front.name}</strong><br><span style="color: #ddd;">${kotonoha.front.description}</span></div>`;
    }
    if (kotonoha.back) {
        detailHtml += `<div><strong style="color: #aa44ff;">【裏】 ${kotonoha.back.name}</strong><br><span style="color: #ddd;">${kotonoha.back.description}</span></div>`;
    }
    details.innerHTML = detailHtml;
    container.appendChild(details);

    // Warning
    const warning = document.createElement('div');
    warning.style.cssText = 'color: #ff6666; font-size: 12px; text-align: center; font-weight: bold;';
    warning.textContent = '※ 対象アイテムと白神の書は消滅します';
    container.appendChild(warning);

    // Buttons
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
 * Handle confirmation input
 * @param {Game} game 
 * @param {string} action 
 */
export function handleShirakamiConfirm(game, action) {
    if (action === 'cancel') {
        game.gameState = 'SHIRAKAMI_SELECT';
        const menuContainer = document.getElementById('menu-container');
        if (menuContainer && game.menuState.originalMenuHTML) {
            menuContainer.innerHTML = game.menuState.originalMenuHTML;
            // Keep originalMenuHTML because we might go to confirm again? 
            // Actually, we can just delete it, and it will be re-saved if we confirm again.
            delete game.menuState.originalMenuHTML;
        }
        game.renderMenu();
        return;
    }

    if (action === 'left' || action === 'right') {
        game.menuState.confirmIndex = game.menuState.confirmIndex === 0 ? 1 : 0;
        renderShirakamiConfirm(game);
        return;
    }

    if (action === 'confirm') {
        if (game.menuState.confirmIndex === 0) {
            executeShirakami(game);
        } else {
            game.gameState = 'SHIRAKAMI_SELECT';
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
 * Execute conversion
 * @param {Game} game 
 */
function executeShirakami(game) {
    const targetItem = game.menuState.shirakamiTargetItem;
    const bookIndex = game.menuState.shirakamiBookIndex;
    const kotonohaId = SHIRAKAMI_CONVERSION[targetItem.id];

    // 1. Grant Kotonoha
    const kotonoha = KOTONOHA_MASTER[kotonohaId];
    if (game.player.addKotonoha(kotonohaId)) {
        game.log(`コトノハ「${kotonoha.conceptName || kotonoha.name}」を手に入れた！`);
    } else {
        game.log(`コトノハがいっぱいで受け取れなかった...`);
        // Resume? No, consume items anyway? 
        // Let's assume player has space or it overflows (max stack limit check already in addKotonoha).
        // Actually addKotonoha returns false if max stack.
        // If false, maybe we shouldn't consume? 
        // For now, let's just proceed and say "It was lost".
    }

    // 2. Consume Item
    // Be careful with array indices scaling around.
    // If target is inventory[1] and book is inventory[0]. 

    const targetLocation = game.menuState.shirakamiTargetLocation;
    const targetIndex = game.menuState.shirakamiTargetLocationData;
    const bookLocation = game.menuState.shirakamiBookLocation;

    // We need to remove: Book (Inventory/Foot) AND Target (Inventory)
    console.log('--- executeShirakami CONSUMPTION LOG ---');
    console.log('targetLocation:', targetLocation, 'targetIndex:', targetIndex);
    console.log('bookLocation:', bookLocation, 'bookIndex:', bookIndex);
    console.log('inventory length before:', game.player.inventory.length);

    // Remove book FIRST if it's not in inventory, otherwise defer to index-safe splice
    if (bookLocation === 'foot') {
        const playerTile = game.dungeon.tiles[game.player.y][game.player.x];
        playerTile.item = null;
    }

    // Now remove target
    // Ensure target is unequipped if it was an equipped item in the inventory
    if (game.player.isEquipped(targetItem)) {
        game.player.unequip(targetItem.equipSlot);
    }

    if (targetLocation === 'inventory') {
        if (bookLocation === 'inventory') {
            // Sort indices descending to splice safely
            const indices = [bookIndex, targetIndex].sort((a, b) => b - a);
            console.log('Splicing from inventory, indices (descending):', indices);
            // Remove higher index first
            game.player.inventory.splice(indices[0], 1);
            game.player.inventory.splice(indices[1], 1);
        } else {
            // Book wasn't in inventory, just remove target
            console.log('Splicing target from inventory, index:', targetIndex);
            game.player.inventory.splice(targetIndex, 1);
        }
    } else if (targetLocation === 'equipment') {
        // Technically obsolete since MenuSystem restriction, but kept for absolute safety
        if (bookLocation === 'inventory') {
            game.player.inventory.splice(bookIndex, 1);
        }
    } else if (targetLocation === 'foot') {
        // Target is on foot (shouldn't happen with current UI restrictions, but just in case)
        const playerTile = game.dungeon.tiles[game.player.y][game.player.x];
        playerTile.item = null;

        if (bookLocation === 'inventory') {
            game.player.inventory.splice(bookIndex, 1);
        }
    }

    // Restore menu
    const menuContainer = document.getElementById('menu-container');
    if (menuContainer && game.menuState.originalMenuHTML) {
        menuContainer.innerHTML = game.menuState.originalMenuHTML;
        delete game.menuState.originalMenuHTML;
    }

    game.gameState = 'PLAY';
    game.menuSystem.closeMenu();
    game.log("白神の書が輝き、アイテムがコトノハへと変わった！");
}
