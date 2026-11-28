// Game.js - Main game logic
import { Player } from '../entities/player.js';
import { SanityCheck } from '../debug/sanity-check.js';
import { Dungeon } from '../world/dungeon.js';
import { TurnManager } from '../systems/turn-manager.js';
import { ScentSystem } from '../systems/scent-system.js';
import { InputManager } from './input.js';
import { FOV } from '../systems/fov.js';
import { Item } from '../entities/item.js';
import { KOTONOHA_MASTER } from '../data/kotonoha-master.js';
import { KotonohaSystem } from '../systems/kotonoha-system.js';
import * as TransferUI from './game-transfer.js';
import * as ShirakamiUI from './game-shirakami.js';
import { InkManager } from '../systems/ink-manager.js';
import { CombatEffectSystem } from '../systems/combat-effect-system.js';
import { ImageManager } from './image-manager.js';
import { SaveDataManager } from './save-manager.js';
import { Village } from '../world/village.js';
import { Warehouse } from './warehouse.js';
import { WarehouseSystem } from '../systems/warehouse-system.js';
import { EventWindowSystem } from '../systems/event-window-system.js';
import { StoryManager } from '../systems/story-manager.js';
import { MENU_TABS, getAvailableActions, getActionLabels } from '../data/menu-config.js';
import { getMessage } from '../data/message-config.js';
import { FloorEffectManager } from '../systems/floor-effect-manager.js';
import { ErosionManager } from '../systems/erosion-manager.js';
import { Minimap } from './minimap.js';
import { Renderer } from './renderer.js';
import { MenuSystem } from '../systems/menu-system.js';

/**
 * Main Game Class
 * Handles game state, rendering, input, and core game loop
 */
export class Game {
    constructor(canvas) {
        this.canvas = canvas;
        this.ctx = canvas.getContext('2d');
        this.renderer = new Renderer(this, canvas);

        // Game state management
        this.gameState = 'LOADING'; // LOADING, PLAY, MENU, ACTION_MENU, STAIRS_CONFIRM, SWAP_ITEM, TARGET_SELECT, TARGET_CONFIRM, KOTONOHA_SLOT_SELECT, KOTONOHA_SELECT, TRANSFER_BASE_SELECT, TRANSFER_SUB_SELECT, TRANSFER_CONFIRM, GAMEOVER, EVENT_WINDOW

        // Turn counter
        this.turn = 0;

        // Core game systems
        this.input = new InputManager();
        this.turnManager = null;
        this.scentSystem = null; // Initialize later
        this.player = null;
        this.dungeon = null;
        this.menuSystem = new MenuSystem(this);

        // Image management
        this.imageManager = new ImageManager();

        // Save Data Manager
        this.saveManager = new SaveDataManager();

        // Warehouse System
        this.turnManager = new TurnManager(this);
        this.inkManager = new InkManager(this);

        this.warehouse = new Warehouse(); // Initialize warehouse system
        this.warehouseSystem = new WarehouseSystem(this); // Initialize Warehouse UI System
        this.eventWindowSystem = new EventWindowSystem(this); // Initialize Event Window System
        this.kotonohaSystem = new KotonohaSystem(this); // Initialize Kotonoha UI System
        this.storyManager = new StoryManager(this); // Initialize story manager
        this.floorEffectManager = new FloorEffectManager(this); // Initialize Floor Effect Manager
        this.erosionManager = new ErosionManager(this); // Initialize Erosion Manager
        this.perspectiveEnabled = false; // perspective settings (disabled)
        this.perspectiveMinScale = 1.0; // No perspective effect
        this.perspectiveMaxScale = 1.0; // No perspective effect

        // Menu state
        this.menuState = {
            activeTab: 0,           // 0: Inventory, 1: Equipment, 2: Pleasure, 3: Log, 4: Foot
            selectedIndex: 0,       // Selected item in current list
            selectedActionIndex: 0, // Selected action in action menu
            currentPage: 0,         // Current page for inventory
            itemsPerPage: 10,       // Items per page
            kotonohaPage: 0,        // Current page for kotonoha book
            swapItemIndex: 0,       // Index for swap item selection
            swapItemPage: 0,        // Page for swap item selection
            targetingMode: null,     // 'enhance', 'identify', 'bless', etc.
            targetingItem: null,     // The item being used
            targetSelectedItem: null, // The item selected as target
            targetSelectedLocation: null, // 'inventory', 'equipment', 'foot'
            targetSelectedLocationData: null, // Additional data (index, slot name, etc.),
            confirmIndex: 0,          // For confirmation (0: yes, 1: no)
            // Transfer system state
            transferBookItem: null,     // The transfer book being used
            transferBookIndex: null,    // Index of transfer book in inventory
            transferBaseEquip: null,    // Selected base equipment
            transferBaseLocation: null, // Location of base ('inventory', 'equipment', 'foot')
            transferBaseLocationData: null, // Index or slot name for base
            transferSubEquip: null,     // Selected sub equipment
            transferSubLocation: null,  // Location of sub
            transferSubLocationData: null  // Index or slot name for sub
        };

        // Event Window State
        this.eventState = {
            title: '',
            message: '',
            options: [], // { label: "Yes", value: "yes" }
            callback: null,
            selectedIndex: 0
        };

        // Message log
        this.messageLog = [];
        this.maxLogMessages = 100;

        // Visual effects
        this.effects = []; // Array of {x, y, type, duration, maxDuration}

        // Setup game (async)
        this.setupGame();
    }

    /**
     * Initialize game state and entities
     */
    async setupGame() {
        // Load images first
        console.log('Loading images...');
        await this.imageManager.loadPlayerSprites();
        await this.imageManager.waitForAll();
        console.log('Images loaded, starting game');

        // Create player
        this.player = new Player(0, 0);

        // Add items to player inventory
        this.player.addItem(Item.create('pickaxe'));
        this.player.addItem(Item.create('centipede_needle'));  // 百足針 (paralysis 25%)
        this.player.addItem(Item.create('wasp_awl'));          // 雀蜂錐 (poison 35%)
        this.player.addItem(Item.create('enhancement_sand'));

        // Add transfer books
        this.player.addItem(Item.create('transfer_book'));
        this.player.addItem(Item.create('transfer_book'));
        // Add Shirakami Book
        this.player.addItem(Item.create('shirakami_book'));

        // Add test kotonoha for debugging
        this.player.addKotonoha('scale_very');
        this.player.addKotonoha('scale_very');

        this.player.addKotonoha('scale_slightly');
        this.player.addKotonoha('nature_sharp');
        this.player.addKotonoha('nature_sharp');
        this.player.addKotonoha('nature_lewd');
        this.player.addKotonoha('nature_heavy');
        this.player.addKotonoha('nature_obscene');
        this.player.addKotonoha('nature_multihit'); // Random multi-hit
        this.player.addKotonoha('nature_knockback'); // Knockback
        this.player.addKotonoha('nature_pull'); // Pull
        this.player.addKotonoha('nature_charge'); // Charge (fun)
        this.player.addKotonoha('nature_charge'); // Charge (fun)
        this.player.addKotonoha('nature_explode'); // Explode (fun)

        // Add Test Scent Bottles
        this.player.addItem(Item.create('scent_bottle_plus'));
        this.player.addItem(Item.create('scent_bottle_plus'));
        this.player.addItem(Item.create('scent_bottle_minus'));
        this.player.addItem(Item.create('scent_bottle_minus'));

        // Initialize FOV system
        this.fov = null; // Will be initialized in enterVillage/enterDungeon

        // Initialize Minimap
        this.minimap = new Minimap(this);

        // Initialize Scent System
        this.scentSystem = new ScentSystem(this);

        // Initialize turn manager
        this.turnManager = new TurnManager(this);
        this.turnManager.setPlayer(this.player);

        // Initialize menu tabs (dynamic generation)
        this.initializeMenuTabs();

        // Start in Village
        this.enterVillage();

        // Run Proactive Sanity Check (after full initialization)
        SanityCheck.run(this);
    }

    /**
     * Enter the Village Hub
     */
    enterVillage() {
        this.currentLocation = 'village';
        this.dungeon = new Village(30, 20); // Fixed size for village
        this.dungeon.generate();

        // Reset Floor Effects (フロア効果を解除)
        if (this.floorEffectManager) {
            this.floorEffectManager.deactivateAll();
        }

        // Reset Erosion (侵蝕を解除)
        if (this.erosionManager) {
            this.erosionManager.reset(this);
        }

        // Reset Scent System
        if (this.scentSystem) {
            this.scentSystem.reset();
        }

        // Update TurnManager references
        this.turnManager.dungeon = this.dungeon;
        this.turnManager.setPlayer(this.player); // Reset entities and set player correctly

        // Place Player
        this.player.x = this.dungeon.startPos.x;
        this.player.y = this.dungeon.startPos.y;

        // Spawn Village NPCs
        this.dungeon.spawnEntities(this);

        // Update FOV & Camera
        // Village is fully lit usually, but we reuse FOV with max range or keep explored=true
        this.fov = new FOV(this.dungeon);
        this.updateFOV();
        this.renderer.centerCamera();

        this.gameState = 'PLAY';
        this.gameState = 'PLAY';
        this.log(getMessage('SYSTEM.VILLAGE_ENTER'));
    }

    /**
     * Enter the Dungeon
     * @param {number} floor - Starting floor (default 1)
     */
    enterDungeon(floor = 1) {
        this.currentLocation = 'dungeon';
        this.dungeon = new Dungeon(50, 50, floor);
        this.dungeon.generate();

        // Reset Floor Effects for new dungeon entry
        if (this.floorEffectManager) {
            this.floorEffectManager.deactivateAll();
        }

        // Reset Erosion for new dungeon entry
        if (this.erosionManager) {
            this.erosionManager.reset(this);
        }

        // Reset Scent System for new floor
        if (this.scentSystem) {
            this.scentSystem.reset();
        }

        // Update TurnManager references
        this.turnManager.dungeon = this.dungeon;
        this.turnManager.setPlayer(this.player); // Reset entities and set player correctly

        // Place Player
        const startRoom = this.dungeon.rooms[0];
        this.player.x = startRoom.centerX;
        this.player.y = startRoom.centerY;

        // Spawn Dungeon Entities
        this.dungeon.spawnEntities(this);

        // Update FOV & Camera
        this.fov = new FOV(this.dungeon);
        this.updateFOV();
        this.renderer.centerCamera();

        this.gameState = 'PLAY';
        this.log(getMessage('SYSTEM.DUNGEON_ENTER', { floor }));
        this.storyManager.notify('DUNGEON_ENTERED', { floor });
    }

    /**
     * Update Field of View
     */
    updateFOV() {
        if (this.fov && this.player) {
            this.fov.update(this.player.x, this.player.y, this.player.visionRange);
            if (this.minimap) {
                this.minimap.invalidate();
            }
        }
    }

    /**
     * Called when player moves (for FOV update)
     */
    onPlayerMove() {
        this.updateFOV();
        // Note: Camera centering is handled in render() for smooth animation sync
    }

    /**
     * Initialize menu tabs dynamically from MENU_TABS configuration
     * Called once during game setup
     */
    initializeMenuTabs() {
        const tabsContainer = document.querySelector('.menu-tabs');
        if (!tabsContainer) {
            console.error('menu-tabs container not found!');
            return;
        }

        // Clear existing tabs (if any)
        tabsContainer.innerHTML = '';

        // Generate tabs from MENU_TABS configuration
        MENU_TABS.forEach((tabConfig, index) => {
            const tabElement = document.createElement('span');
            tabElement.className = 'tab';
            tabElement.textContent = tabConfig.name;
            tabElement.dataset.tabId = tabConfig.id;
            tabElement.dataset.tabIndex = index;

            // Set first tab as selected
            if (index === 0) {
                tabElement.classList.add('selected');
            }

            tabsContainer.appendChild(tabElement);
        });
    }



    /**
     * Check if an entity or item at the given position is visible to the player
     * @param {number} x - X coordinate
     * @param {number} y - Y coordinate
     * @returns {boolean} True if the position is in player's FOV
     */
    isEntityOrItemVisible(x, y) {
        // Check bounds
        if (x < 0 || x >= this.dungeon.width || y < 0 || y >= this.dungeon.height) {
            return false;
        }

        const tile = this.dungeon.tiles[y][x];

        // Check if tile is visible (in FOV)
        return tile.visible === true;
    }

    /**
     * Update UI elements (called after game state changes)
     */
    updateUI() {
        // Update HTML UI elements if needed
        // Most UI updates happen in renderMenu() or render()
        // This is a placeholder for turn-manager compatibility
    }

    /**
     * Add a visual effect at a position
     * @param {number} x - X coordinate
     * @param {number} y - Y coordinate
     * @param {string} type - Effect type ('slash', 'pleasure', 'sensitivity', 'thrust', 'wave', 'extra_slash', 'extra_pleasure')
     */
    addEffect(x, y, type) {
        this.effects.push({
            x: x,
            y: y,
            type: type,
            duration: 0,
            maxDuration: 20 // Effect lasts 20 frames (~333ms at 60fps)
        });
    }

    /**
     * Update all active effects
     * @param {number} dt - Delta time in seconds
     */
    updateEffects(dt) {
        // Update effect durations and remove expired ones
        this.effects = this.effects.filter(effect => {
            effect.duration += dt * 60; // Convert to frames (assuming 60fps)
            return effect.duration < effect.maxDuration;
        });
    }



    /**
     * Add message to game log
     */
    log(message) {
        this.messageLog.push(message);
        if (this.messageLog.length > this.maxLogMessages) {
            this.messageLog.shift();
        }

        // Update HTML log display
        const gameLog = document.getElementById('game-log');
        if (gameLog) {
            const li = document.createElement('li');
            li.textContent = message;
            li.style.color = '#fff';
            gameLog.prepend(li); // Add to top (newest first)

            // Keep only last 20 messages in DOM
            while (gameLog.children.length > 20) {
                gameLog.removeChild(gameLog.lastChild);
            }
        }
    }

    /**
     * Main game loop update
     */
    update(dt) {
        // Skip update while loading
        if (this.gameState === 'LOADING') {
            return;
        }

        // Update visual effects
        this.updateEffects(dt);

        // Update entity animations (skip animations for entities outside FOV)
        this.turnManager.entities.forEach(e => {
            // Skip animation for entities outside FOV (except player)
            if (e !== this.player) {
                const tile = this.dungeon.tiles[e.y]?.[e.x];
                if (!tile || !tile.visible) {
                    // Entity is not visible, instantly complete animation
                    e.moveProgress = 1.0;
                    return;
                }
            }

            // Update animation for visible entities
            if (e.moveProgress < 1.0) {
                e.moveProgress = Math.min(1.0, e.moveProgress + dt * 6);
            }
        });

        // Block input if turn is processing or if any entity is still animating (PLAY mode only)
        if (this.gameState === 'PLAY') {
            const anyAnimating = this.turnManager.entities.some(e => e.moveProgress < 1.0);
            if (this.turnManager.processing || anyAnimating) return;
        }

        // Handle all game states with unified input handling
        const action = this.input.getAction();

        if (!action) return;

        if (this.gameState === 'PLAY') {
            console.log("PLAY - Input received:", action); // DEBUG LOG
            this.handlePlayInput(action);
        } else if (this.gameState === 'KOTONOHA_SLOT_SELECT' || this.gameState === 'KOTONOHA_SELECT') {
            this.kotonohaSystem.handleInput(action);
        } else if (
            this.gameState === 'EQUIP_ITEM_SELECT' ||
            this.gameState === 'MENU' ||
            this.gameState === 'ACTION_MENU' ||
            this.gameState === 'SWAP_ITEM' ||
            this.gameState === 'TARGET_SELECT' ||
            this.gameState === 'TARGET_CONFIRM' ||
            this.gameState === 'TRANSFER_BASE_SELECT' ||
            this.gameState === 'TRANSFER_SUB_SELECT' ||
            this.gameState === 'SHIRAKAMI_SELECT'
        ) {
            console.log("MENU - Input received:", action, "gameState:", this.gameState); // DEBUG LOG
            this.menuSystem.handleInput(action);
        } else if (this.gameState === 'EVENT_WINDOW') {
            this.eventWindowSystem.handleInput(action);
        } else if (this.gameState === 'TRANSFER_CONFIRM') {
            console.log('[TRANSFER] CONFIRM - action:', JSON.stringify(action));
            let transferAction = null;
            if (action.type === 'confirm' || action.type === 'attack') transferAction = 'confirm';
            else if (action.type === 'cancel' || action.type === 'menu') transferAction = 'cancel';
            else if (action.type === 'move') {
                if (action.dy < 0) transferAction = 'up';
                else if (action.dy > 0) transferAction = 'down';
                else if (action.dx < 0) transferAction = 'left';
                else if (action.dx > 0) transferAction = 'right';
            }
            if (transferAction) TransferUI.handleTransferConfirm(this, transferAction);
        } else if (this.gameState === 'SHIRAKAMI_CONFIRM') {
            let uiAction = null;
            if (action.type === 'move') {
                if (action.dx < 0) uiAction = 'left';
                else if (action.dx > 0) uiAction = 'right';
            } else if (action.type === 'confirm' || action.type === 'attack') uiAction = 'confirm';
            else if (action.type === 'cancel' || action.type === 'menu') uiAction = 'cancel';

            if (uiAction) ShirakamiUI.handleShirakamiConfirm(this, uiAction);
        }
        if (['WAREHOUSE_MENU', 'WAREHOUSE_DEPOSIT', 'WAREHOUSE_WITHDRAW', 'WAREHOUSE_DISCARD'].includes(this.gameState)) {
            this.warehouseSystem.handleInput(action);
            return;
        }
    }

    /**
     * Trigger Game Over
     * @param {string} type - 'normal' or 'climax'
     * @param {Entity} source - The enemy that caused the defeat (optional)
     */
    triggerGameOver(type, source) {
        console.log(`Defeat Triggered: ${type}`, source);

        // Log message
        if (type === 'normal') {
            this.log(getMessage('SYSTEM.GAME_OVER'));
        } else {
            const enemyName = source ? source.name : '魔物';
            this.log(getMessage('SYSTEM.GAME_OVER_BY', { source: enemyName }));
        }

        // Immediately return to village
        this.returnToVillage();
    }

    /**
     * Return to Village after defeat
     */
    returnToVillage() {
        // Penalty: Lose non-equipped inventory items and all money
        // Equipped items (weapon/armor/ring/fude) remain in inventory
        const equippedItems = Object.values(this.player.equipment).filter(item => item !== null);
        this.player.inventory = this.player.inventory.filter(item => equippedItems.includes(item));
        this.player.money = 0;

        // Reset Player State
        this.player.hp = this.player.maxHp;
        this.player.pleasure = 0;
        this.player.isAngered = false; // Reset any aggro flags if copied? No, logic is simple.
        this.player.dead = false;

        // Reset scent to default
        this.player.scent = 3;

        // Reset vision range to base (equipment bonuses will be re-applied by recalculateStats)
        this.player.baseVisionRange = 1; // Reset to DEFAULT_VISION_RANGE value
        this.player.recalculateStats(); // Reapply equipment bonuses

        // Remove status effects
        this.player.statusEffects = new Map();
        this.player.bodyFluidDebuffTurns = 0;

        // Transition
        this.enterVillage();

        // Save
        if (this.saveManager) {
            this.saveManager.save(this);
        } else {
            // Fallback if saveManager not initialized (should not happen based on constructor)
            console.error("SaveManager not found!");
        }

        // Return to play state
        this.gameState = 'PLAY';
    }

    /**
     * Handle input for PLAY state
     */
    handlePlayInput(action) {
        if (action.type === 'face_nearest_enemy') {
            this.faceNearestEnemy();
            return;
        } else if (action.type === 'menu') {
            console.log("Opening menu from PLAY state"); // DEBUG
            this.menuSystem.openMenu();
            return;
        } else if (action.type === 'foot_menu') {
            console.log("Opening foot menu from PLAY state"); // DEBUG
            this.menuSystem.openMenu();
            this.menuState.activeTab = 1; // Foot tab is 1 inside MenuSystem now
            this.menuSystem.render();
            return;
        } else if (action.type === 'save') {
            if (this.saveManager.save(this)) {
                this.log(getMessage('SYSTEM.GAME_SAVED'));
            } else {
                this.log(getMessage('SYSTEM.SAVE_ERROR'));
            }
            return;
        } else if (action.type === 'load') {
            if (this.saveManager.load(this)) {
                this.log(getMessage('SYSTEM.GAME_LOADED'));
            } else {
                this.log(getMessage('SYSTEM.NO_SAVE_DATA'));
            }
            return;
        } else {
            // Normal game action (movement, attack, etc.)
            this.turnManager.processTurn(action).then(acted => {
                if (acted) {
                    // Turn already processed
                }
            });
            return;
        }
    }


    /**
     * Handle shop pickup confirmation (Yes/No)
     */


    /**
     * Execute item action (Proxy to MenuSystem)
     */
    executeItemAction(actionType, equipSlotOrIndex, swapItem, swapItemIndex) {
        if (this.menuSystem) this.menuSystem.executeItemAction(actionType, equipSlotOrIndex, swapItem, swapItemIndex);
    }

    /**
     * Show target select window (Proxy to MenuSystem)
     */
    showTargetSelect(mode, item) {
        if (this.menuSystem) this.menuSystem.showTargetSelect(mode, item);
    }

    /**
     * Render target confirmation window (Proxy to MenuSystem)
     */
    renderTargetConfirm() {
        if (this.menuSystem) this.menuSystem.renderTargetConfirm();
    }

    /**
     * Exit target select mode (Proxy to MenuSystem)
     */
    exitTargetSelectMode(cancelled) {
        if (this.menuSystem) this.menuSystem.exitTargetSelectMode(cancelled);
    }

    /**
     * Apply target effect to selected item (Proxy to MenuSystem)
     */
    applyTargetEffect(targetItem, location, locationData) {
        if (this.menuSystem) this.menuSystem.applyTargetEffect(targetItem, location, locationData);
    }

    /**
     * Handle stairs confirmation input
     */


    /**
     * Descend to next floor
     */
    descendStairs() {
        this.log(getMessage('MENU.STAIRS_DESCEND', { floor: this.dungeon.floor + 1 }));

        // ダンジョンに入ったことを確定する（村→ダンジョン、フロア間遷移の両方を網羅）
        this.currentLocation = 'dungeon';

        // Reset turn counter for new floor
        this.turn = 0;

        // Reset Floor Effects for new floor
        if (this.floorEffectManager) {
            this.floorEffectManager.deactivateAll();
        }

        // Reset Erosion for new floor
        if (this.erosionManager) {
            this.erosionManager.reset(this);
        }

        // Generate new floor
        this.dungeon = new Dungeon(50, 50, this.dungeon.floor + 1);
        this.dungeon.generate(); // Generate dungeon layout
        this.storyManager.notify('FLOOR_REACHED', { floor: this.dungeon.floor });
        this.turnManager.dungeon = this.dungeon;

        // Reinitialize FOV for new dungeon
        this.fov = new FOV(this.dungeon);

        // Position player at start
        const startRoom = this.dungeon.rooms[0];
        this.player.x = startRoom.centerX;
        this.player.y = startRoom.centerY;

        // Clear old entities except player
        this.turnManager.entities = [this.player];

        // Spawn entities (enemies, items, traps, stairs)
        // Note: spawnEntities will directly add enemies to turnManager
        this.dungeon.spawnEntities(this);

        // Compute FOV
        this.updateFOV();

        // Center camera
        this.renderer.centerCamera();
    }



    /**
     * Face nearest enemy in clockwise order
     * Called when Shift key is pressed alone
     */
    faceNearestEnemy() {
        // Clockwise directions starting from North (up)
        const directions = [
            { dx: 0, dy: -1, name: '上' },      // 0: North
            { dx: 1, dy: -1, name: '右上' },    // 1: NE
            { dx: 1, dy: 0, name: '右' },       // 2: East
            { dx: 1, dy: 1, name: '右下' },     // 3: SE
            { dx: 0, dy: 1, name: '下' },       // 4: South
            { dx: -1, dy: 1, name: '左下' },    // 5: SW
            { dx: -1, dy: 0, name: '左' },      // 6: West
            { dx: -1, dy: -1, name: '左上' }    // 7: NW
        ];

        // Find all adjacent enemies
        const adjacentEnemies = [];
        for (let i = 0; i < directions.length; i++) {
            const dir = directions[i];
            const checkX = this.player.x + dir.dx;
            const checkY = this.player.y + dir.dy;

            // Check bounds
            if (checkX < 0 || checkX >= this.dungeon.width ||
                checkY < 0 || checkY >= this.dungeon.height) {
                continue;
            }

            const tile = this.dungeon.tiles[checkY][checkX];
            if (tile.entity && tile.entity !== this.player) {
                adjacentEnemies.push({
                    index: i,
                    direction: dir,
                    entity: tile.entity
                });
            }
        }

        // No enemies found
        if (adjacentEnemies.length === 0) {
            this.log("周囲に敵がいない。");
            return;
        }

        // Get current facing direction index
        let currentIndex = -1;
        for (let i = 0; i < directions.length; i++) {
            if (directions[i].dx === this.player.direction.x &&
                directions[i].dy === this.player.direction.y) {
                currentIndex = i;
                break;
            }
        }

        // Find next enemy in clockwise order
        let targetEnemy = null;

        // If currently facing an enemy, find the next one
        if (currentIndex >= 0) {
            // Look for next enemy clockwise from current direction
            let found = false;
            for (let offset = 1; offset <= 8; offset++) {
                const checkIndex = (currentIndex + offset) % 8;
                const enemy = adjacentEnemies.find(e => e.index === checkIndex);
                if (enemy) {
                    targetEnemy = enemy;
                    found = true;
                    break;
                }
            }

            // If we wrapped around and didn't find a new enemy, use the first one
            if (!found) {
                targetEnemy = adjacentEnemies[0];
            }
        } else {
            // Not currently facing a valid direction, just face the first enemy (closest clockwise from North)
            targetEnemy = adjacentEnemies[0];
        }

        // Face the target enemy
        if (targetEnemy) {
            this.player.direction = {
                x: targetEnemy.direction.dx,
                y: targetEnemy.direction.dy
            };
            this.log(`${targetEnemy.direction.name}の${targetEnemy.entity.name}の方を向いた。`);
        }
    }








    /**
     * Render menu content
     */
    renderMenu() {
        if (['WAREHOUSE_MENU', 'WAREHOUSE_DEPOSIT', 'WAREHOUSE_WITHDRAW', 'WAREHOUSE_DISCARD'].includes(this.gameState)) {
            if (this.warehouseSystem) this.warehouseSystem.render();
            return;
        }
        if (this.menuSystem) {
            this.menuSystem.render();
        }
    }


    /**
     * Main render loop
     */
    render() {
        this.renderer.render();
    }



    /**
     * Render minimap
     */
    /**
     * Update HTML UI elements (called each frame)
     */
    updateHTMLUI() {
        // Update player stats
        const displayHp = Math.max(0, this.player.hp);
        document.getElementById('hp-val').textContent = `${displayHp}/${this.player.maxHp}`;
        document.getElementById('hp-gauge').style.width = `${(displayHp / this.player.maxHp) * 100}%`;

        // Update sensitivity stage gauges (circular)
        this.updateSensitivityGauges();

        document.getElementById('level-val').textContent = this.player.level;
        document.getElementById('money-val').textContent = this.player.money;
        document.getElementById('stat-floor').textContent = `${this.dungeon.floor}F`;

        // Update Ink (Bokuju)
        if (this.player.maxInk) {
            document.getElementById('ink-val').textContent = `${this.player.currentInk}/${this.player.maxInk}`;
            const inkPercent = Math.max(0, Math.min(100, (this.player.currentInk / this.player.maxInk) * 100));
            document.getElementById('ink-gauge').style.width = `${inkPercent}%`;
        }

        // Update pleasure
        const pleasurePercent = Math.floor(this.player.pleasure);
        document.getElementById('pleasure-val').textContent = pleasurePercent;
        document.getElementById('pleasure-gauge').style.width = `${pleasurePercent}%`;

        // Add warning effect if pleasure >= 80
        const pleasureGauge = document.getElementById('pleasure-gauge');
        if (pleasurePercent >= 80) {
            pleasureGauge.classList.add('pulsing');
        } else {
            pleasureGauge.classList.remove('pulsing');
        }

        // Update climax count
        document.getElementById('climax-val').textContent = this.player.climaxCount;

        // --- Clock-style Turn Gauge ---
        this.updateTurnClock();
    }

    /**
     * 時計型ゲージを侵蝕率で表示する
     *   0%  → 青（弧なし）
     *   0〜100% → 1周目: 青→ピンクの弧が伸びる
     *   100〜200% → 2周目: ピンク→赤の弧が伸びる（1周目弧は満タン表示）
     *   200%+ → 赤で満タン固定 + パルス警告
     */
    updateTurnClock() {
        const CIRCUMFERENCE = 150.8; // 2 * π * r (r=24)

        // 侵蝕率を取得（ダンジョン外は0で固定）
        const rate = (this.erosionManager && this.currentLocation === 'dungeon')
            ? this.erosionManager.erosionRate
            : 0;

        const arcC1 = document.getElementById('turn-arc-c1');
        const arcC2 = document.getElementById('turn-arc-c2');
        const label = document.getElementById('turn-clock-label');
        if (!arcC1 || !arcC2 || !label) return;

        if (rate < 100) {
            // 1周目 (0〜100%): 青→ピンクの弧
            const progress = rate / 100;
            arcC1.style.display = '';
            arcC2.style.display = 'none';
            arcC1.style.strokeDashoffset = CIRCUMFERENCE * (1 - progress);
            arcC1.classList.remove('pulsing');
        } else if (rate < 200) {
            // 2周目 (100〜200%): ピンク→赤の弧（1周目は満タン背景）
            const progress = (rate - 100) / 100;
            arcC1.style.display = '';
            arcC2.style.display = '';
            arcC1.style.strokeDashoffset = 0;           // 1周目：満タン
            arcC2.style.strokeDashoffset = CIRCUMFERENCE * (1 - progress);
            arcC1.classList.remove('pulsing');
            arcC2.classList.remove('pulsing');
        } else {
            // 200%超: 赤で満タン + パルス
            arcC1.style.display = '';
            arcC2.style.display = '';
            arcC1.style.strokeDashoffset = 0;
            arcC2.style.strokeDashoffset = 0;
            arcC1.classList.remove('pulsing');
            arcC2.classList.add('pulsing');
        }

        // 中央に侵蝕率を表示（小数点切り捨て）
        label.textContent = `${Math.floor(rate)}%`;
    }

    /**
     * Update sensitivity stage gauges (circular)
     */
    updateSensitivityGauges() {
        const stages = this.player.sensitivityStages;
        const maxStage = 4;
        const circumference = 125.6; // 2 * π * r (r = 20)

        // Update each part's gauge
        const parts = [
            { id: 'mouth', stage: stages.mouth },
            { id: 'chest', stage: stages.chest },
            { id: 'secret', stage: stages.secret }
        ];

        parts.forEach(part => {
            const gauge = document.getElementById(`${part.id}-gauge-progress`);
            if (!gauge) return;

            // Calculate stroke-dashoffset (clockwise fill)
            const progress = part.stage / maxStage;
            const offset = circumference - (circumference * progress);
            gauge.style.strokeDashoffset = offset;

            // Add gradient/glow effect based on stage
            if (part.stage > 0) {
                gauge.style.opacity = 0.5 + (part.stage / maxStage) * 0.5; // 0.5 to 1.0
            } else {
                gauge.style.opacity = 0.2; // Very dim when stage 0
            }
        });
    }



    // ========================================
    // Kotonoha System Methods
    // ========================================






    // ========================================
    // Debug Helpers
    // ========================================

    /**
     * Debug helper: Add item to player inventory by ID
     * Usage in console: game.addItem('centipede_needle')
     * @param {string} itemId - Item ID from ITEM_MASTER
     */
    addItem(itemId) {
        const item = Item.create(itemId);
        if (item) {
            this.player.addItem(item);  // Correct method name
            this.log(`デバッグ: ${item.name}を入手した。`);
            this.updateUI();
        } else {
            console.error(`Item '${itemId}' not found in ITEM_MASTER`);
        }
    }

    /**
     * Debug helper: Check status effects of all entities
     * Usage in console: game.checkStatus()
     */
    checkStatus() {
        console.log('=== Player Status ===');
        console.log('HP:', this.player.hp, '/', this.player.maxHp);
        console.log('Status Effects:', this.player.getActiveStatuses());
        for (const [name, status] of this.player.statusEffects) {
            console.log(`  ${name}:`, status);
        }

        console.log('\n=== Enemy Status ===');
        for (const entity of this.turnManager.entities) {
            if (entity === this.player) continue;
            if (entity.dead) continue;

            console.log(`${entity.name} (${entity.x}, ${entity.y}):`);
            console.log('  HP:', entity.hp, '/', entity.maxHp);
            const statuses = entity.getActiveStatuses();
            if (statuses.length > 0) {
                console.log('  Status Effects:', statuses);
                for (const [name, status] of entity.statusEffects) {
                    console.log(`    ${name}:`, status);
                }
            } else {
                console.log('  Status Effects: none');
            }
        }
    }
    // ========================================

    /**
     * Start Shop Pickup Confirmation
     * @param {Item} item - The shop item
     */
    startShopPickupConfirm(item) {
        this.tempItem = item;
        this.eventWindowSystem.showEventWindow(
            `${item.name}（${item.buyPrice}銭）`,
            "このアイテムを拾いますか？",
            [
                { label: "はい", value: "yes" },
                { label: "いいえ", value: "no" }
            ],
            async (value) => {
                if (value === 'yes') {
                    // Yes: Pick up item (Buy)
                    const itemToPickup = this.tempItem;
                    this.tempItem = null;
                    this.eventWindowSystem.closeEventWindow();

                    if (itemToPickup) {
                        // Execute pickup logic manually
                        if (this.player.addItem(itemToPickup)) {
                            this.log(getMessage('ITEM.PICKUP', { item: itemToPickup.name }));
                            this.log(`（商品 ${itemToPickup.buyPrice}銭）`);

                            /* 
                            // Trigger Shop Guard - FIXED: checkTheft is handled in MoveAction.js when moving OUT of shop boundaries.
                            // Calling it here causes instant theft because the item is currently in inventory but unpaid!
                            if (this.turnManager && this.turnManager.shopSystem) {
                                this.turnManager.shopSystem.checkTheft(this.player);
                            }
                            */

                            // Remove from tile
                            const tile = this.dungeon.tiles[this.player.y][this.player.x];
                            if (tile.item === itemToPickup) {
                                tile.item = null;
                            }
                            this.updateUI();
                            await this.turnManager.endPlayerTurn();
                        } else {
                            this.log(getMessage('ITEM.FULL_INVENTORY'));
                        }
                    }
                } else {
                    // No: Cancel
                    this.tempItem = null;
                    this.log(getMessage('MENU.CANCELLED') || "やめた。");
                    this.eventWindowSystem.closeEventWindow();
                }
            }
        );
    }

    /**
     * Start Stairs Confirmation
     */
    startStairsConfirm() {
        this.eventWindowSystem.showEventWindow(
            "階段",
            getMessage('MENU.STAIRS_PROMPT'),
            [
                { label: "降りる", value: "yes" },
                { label: "やめる", value: "no" }
            ],
            (value) => {
                this.eventWindowSystem.closeEventWindow();
                if (value === 'yes') {
                    this.descendStairs();
                } else {
                    this.log(getMessage('MENU.STAIRS_CANCEL'));
                }
            }
        );
    }
}
