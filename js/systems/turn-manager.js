import { VIEWPORT_WIDTH, VIEWPORT_HEIGHT } from '../core/constants.js';
import { Enemy } from '../entities/enemy.js';
import { GuardDog } from '../entities/guard_dog.js';
import { KOTONOHA_MASTER } from '../data/kotonoha-master.js';
import { HITOMOJI_EFFECTS } from '../data/item-master.js';
import { InkManager } from '../systems/ink-manager.js';
import { ENEMY_MASTER } from '../data/enemy-master.js';
import { ActionManager } from './action-manager.js';
import { getMessage } from '../data/message-config.js';
import { MoveAction } from '../actions/move-action.js';
import { WaitAction, FaceAction } from '../actions/wait-action.js';
import { AttackAction } from '../actions/attack-action.js';
import { UseItemAction, EquipItemAction, UnequipItemAction, ThrowItemAction, DropItemAction } from '../actions/item-actions.js';
import { SwapUpdatedFootAction, UseFootItemAction, EquipFootItemAction, ThrowFootItemAction } from '../actions/foot-item-actions.js';
import { PickupAction } from '../actions/pickup-action.js';
import { DashAction } from '../actions/dash-action.js';
import { DescendAction } from '../actions/dungeon-actions.js';
import { FireAction } from '../actions/fire-action.js';
import { UseSkillAction } from '../actions/skill-action.js';
import { SkillManager } from './skill-manager.js';
import { CombatEffectSystem } from './combat-effect-system.js';
import { ShopSystem } from './shop-system.js';


export class TurnManager {
    constructor(game) {
        this.game = game;
        this.entities = [];
        this.player = null;
        this.processing = false;
        this.skillManager = new SkillManager(game);
        this.actionManager = new ActionManager(game, this);
        this.shopSystem = new ShopSystem(game, this);
        this.registerActions();
    }

    registerActions() {
        this.actionManager.register('move', MoveAction);
        this.actionManager.register('wait', WaitAction);
        this.actionManager.register('face', FaceAction);
        this.actionManager.register('attack', AttackAction);
        this.actionManager.register('use_item', UseItemAction);
        this.actionManager.register('equip_item', EquipItemAction);
        this.actionManager.register('unequip_item', UnequipItemAction);
        this.actionManager.register('throw_item', ThrowItemAction);
        this.actionManager.register('drop_item', DropItemAction);
        this.actionManager.register('pickup', PickupAction);
        this.actionManager.register('swap_inventory_foot', SwapUpdatedFootAction);
        this.actionManager.register('swap_foot_item', SwapUpdatedFootAction); // Register alias for foot tab swap
        this.actionManager.register('use_foot_item', UseFootItemAction);
        this.actionManager.register('equip_foot_item', EquipFootItemAction);
        this.actionManager.register('throw_foot_item', ThrowFootItemAction);
        this.actionManager.register('dash', DashAction);
        this.actionManager.register('descend', DescendAction);
        this.actionManager.register('use_skill', UseSkillAction);
        this.actionManager.register('fire', FireAction);
    }

    addEntity(entity) {
        this.entities.push(entity);
    }

    setPlayer(player) {
        this.entities = []; // Clear entities first
        this.player = player;
        this.addEntity(player);
    }

    async processTurn(playerAction) {
        if (this.processing) return false;

        this.processing = true;

        // Check for climax penalty (unable to move)
        if (this.player.climaxPenaltyTurns > 0) {
            this.game.log(getMessage('COMBAT.CLIMAX_PENALTY', { turns: this.player.climaxPenaltyTurns }));
            this.player.climaxPenaltyTurns--;

            // Halve pleasure when penalty ends
            if (this.player.climaxPenaltyTurns === 0) {
                this.player.pleasure = Math.floor(this.player.pleasure / 2);
                this.game.log(getMessage('COMBAT.CLIMAX_RECOVER'));
            }

            this.game.updateUI();

            // Skip player action but still process enemy turns
            await new Promise(resolve => setTimeout(resolve, 50));
            await this.endPlayerTurn();

            this.processing = false;
            return false;
        }

        const playerActed = await this.processAction(this.player, playerAction);

        if (!playerActed) {
            this.processing = false;
            return false;
        }

        // For dash action, endPlayerTurn is already called within processDash for each step
        // So we skip it here to avoid double processing
        if (playerAction.type !== 'dash') {
            // Visualize Player Action Phase -> Enemy Phase
            // Provide a small delay so user can see player move before enemies react
            await new Promise(resolve => setTimeout(resolve, 50));

            await this.endPlayerTurn();
        }

        this.processing = false;

        // Check if player is on stairs after turn ends (but not during dash)
        const playerTile = this.game.dungeon ? this.game.dungeon.tiles[this.player.y][this.player.x] : null;

        // Skip auto-prompts if the last action was dropping or swapping items onto the floor
        const isPlacingItemAction = ['drop_item', 'swap_foot_item', 'swap_inventory_foot'].includes(playerAction.type);

        if (playerTile && !isPlacingItemAction && !this.player.isDashing) {
            if (playerTile.type === 'stairs') {
                // Automatically prompt when stepping on stairs
                this.game.startStairsConfirm();
            } else if (playerTile.item && playerTile.item.isUnpaid) {
                // Automatically prompt when stepping on shop items
                this.game.startShopPickupConfirm(playerTile.item);
            }
        }

        return true;
    }

    async endPlayerTurn() {
        this.game.turn++;
        this.processHunger();



        // Generate Player Scent (Constant Emission)
        if (this.game.scentSystem && this.player) {
            this.game.scentSystem.addScent(
                this.player.x,
                this.player.y,
                this.player.scent,
                'player',
                this.player
            );
        }

        // Decay scent map every turn
        if (this.game.scentSystem) {
            this.game.scentSystem.decayScents();
        }

        // Natural HP/Pleasure regeneration
        this.player.processTurnRegen(this.game.turn);

        // Tick player status effects (Log handled by registry callbacks)
        this.player.tickStatusEffects(this.game);

        // 侵蝕ティック（ダンジョン内のみ。村では侵蝕しない）
        if (this.game.erosionManager && this.game.currentLocation === 'dungeon') {
            this.game.erosionManager.tick(this.game);
        }

        // Natural enemy spawning (configurable interval)
        const spawnInterval = this.game.dungeon.getEnemySpawnInterval();
        if (spawnInterval > 0 && this.game.turn % spawnInterval === 0) {
            this.spawnRandomEnemy();
        }

        try {
            const startLocation = this.game.currentLocation;
            for (const entity of this.entities) {
                // Safety check: Stop processing if Game Over triggered or location changed (e.g. Village Return)
                if (this.game.gameState.startsWith('GAMEOVER')) break;
                if (this.game.currentLocation !== startLocation) {
                    console.log("TurnManager: Location changed during loop. Aborting turn processing.");
                    break;
                }

                if (entity === this.player) continue;
                if (entity.dead) continue;

                // Tick enemy status effects
                entity.tickStatusEffects(this.game);

                const enemyAction = await this.getEnemyAction(entity);
                await this.processAction(entity, enemyAction);

                // Double Speed Check for Guard Dog
                if (entity.speed && entity.speed > 1) {
                    // Second Action
                    if (!entity.dead) { // Check if still alive after first action outcome
                        // Safety check before second action (Player might have been defeated by first action)
                        if (this.game.gameState.startsWith('GAMEOVER')) break;
                        if (this.game.currentLocation !== startLocation) break;

                        const secondAction = await this.getEnemyAction(entity);
                        await this.processAction(entity, secondAction);
                    }
                }
            }
        } catch (error) {
            console.error("Error during enemy turn:", error);
            this.game.log(getMessage('SYSTEM.TURN_ERROR'));
        } finally {
            // Cleanup dead entities
            for (const entity of this.entities) {
                if (entity.dead) {
                    // Clear from map
                    if (this.game.dungeon && this.game.dungeon.tiles[entity.y] && this.game.dungeon.tiles[entity.y][entity.x]) {
                        const tile = this.game.dungeon.tiles[entity.y][entity.x];
                        if (tile.entity === entity) {
                            tile.entity = null;
                        }
                    }
                }
            }
            this.entities = this.entities.filter(e => !e.dead);
            this.game.updateUI(); // Ensure UI updates at end of turn
        }
    }

    interactWithShopkeeper(shopkeeper) {
        this.shopSystem.interactWithShopkeeper(shopkeeper, this.player);
    }

    interactWithVillager(villager) {
        let message = villager.getNextDialogue();
        let formattedMessage = message;

        // Handle array messages (multi-page dialogue)
        if (Array.isArray(message)) {
            // Chunk into groups of 4 lines
            const chunkSize = 4;
            const chunks = [];
            for (let i = 0; i < message.length; i += chunkSize) {
                const chunk = message.slice(i, i + chunkSize);
                chunks.push(chunk.join('\n'));
            }
            formattedMessage = chunks;
        } else {
            // Single message
            formattedMessage = `「${message}」`;
        }

        this.game.eventWindowSystem.showDialogue(
            villager.name,
            formattedMessage,
            () => this.game.eventWindowSystem.closeEventWindow()
        );
    }



    /**
     * Check for theft when leaving a shop
     */
    checkTheft(oldTile) {
        this.shopSystem.checkTheft(this.player);
    }

    spawnGuardDogs(count) {
        this.shopSystem.spawnGuardDogs(count);
    }

    /**
     * Check if shopkeeper should stop guarding
     */
    checkShopkeeperRelease() {
        this.shopSystem.checkShopkeeperRelease(this.player);
    }



    /**
     * Spawn a random enemy in a room (not player's room or corridors)
     */
    spawnRandomEnemy() {
        const dungeon = this.game.dungeon;
        const playerRoom = dungeon.getRoomAt(this.player.x, this.player.y);

        // Get all rooms except player's room
        const availableRooms = dungeon.rooms.filter(room => room !== playerRoom);

        if (availableRooms.length === 0) {
            return; // No available rooms
        }

        // Select random room
        const targetRoom = availableRooms[Math.floor(Math.random() * availableRooms.length)];

        // Get all floor tiles in the room that don't have entities
        // Get all floor tiles in the room (strictly inside, excluding walls/entrances)
        const floorTiles = [];
        // Use loop similar to createRoom or getFloorTiles to ensure strict interior
        for (let y = targetRoom.y + 1; y < targetRoom.y + targetRoom.height - 1; y++) {
            for (let x = targetRoom.x + 1; x < targetRoom.x + targetRoom.width - 1; x++) {
                const tile = dungeon.tiles[y][x];
                if (tile.type === 'floor' && !tile.entity) {
                    floorTiles.push({ x, y });
                }
            }
        }

        if (floorTiles.length === 0) {
            return; // No available floor tiles
        }

        // Select random floor tile
        const spawnPos = floorTiles[Math.floor(Math.random() * floorTiles.length)];

        // Select enemy type from floor's table(s)
        const enemyType = dungeon.selectEnemyType();

        // Create and spawn enemy
        const newEnemy = new Enemy(spawnPos.x, spawnPos.y, enemyType);

        // Set AI state
        // Priority: Master Data > Random (30% dormant, 70% active)
        const masterData = ENEMY_MASTER[enemyType];
        if (masterData && masterData.initialState) {
            newEnemy.aiState = masterData.initialState;
        } else {
            newEnemy.aiState = Math.random() < 0.3 ? 'dormant' : 'active';
        }

        newEnemy.spawnRoomId = dungeon.rooms.indexOf(targetRoom);

        // Add to game
        dungeon.tiles[spawnPos.y][spawnPos.x].entity = newEnemy;
        this.entities.push(newEnemy);

        this.game.log(getMessage('DUNGEON.SENSE_PRESENCE'));
    }



    async processAction(actor, action) {
        if (!action) return false;

        // Check if actor can act (Status Effects)
        const canActResult = actor.canAct(this.game);
        if (!canActResult.canAct) {
            if (canActResult.message) {
                this.game.log(canActResult.message);
            }
            return false; // Turn skipped
        }

        return await this.actionManager.process(actor, action);
    }





    /**
     * Select attack type based on enemy's attack weights
     * @param {Enemy} enemy - The attacking enemy
     * @returns {string} - 'hp', 'pleasure', or 'sensitivity'
     */
    selectAttackType(enemy) {
        if (!enemy.attackWeights) return 'hp';

        const [hpWeight, pleasureWeight, sensitivityWeight = 0] = enemy.attackWeights;
        const total = hpWeight + pleasureWeight + sensitivityWeight;
        const rand = Math.random() * total;

        if (rand < hpWeight) {
            return 'hp';
        } else if (rand < hpWeight + pleasureWeight) {
            return 'pleasure';
        } else {
            return 'sensitivity';
        }
    }

    /**
     * Get Japanese part name for sensitivity
     * @param {string} part - 'mouth', 'chest', or 'secret'
     * @returns {string} - Japanese name
     */
    getPartName(part) {
        const names = {
            mouth: '口',
            chest: '胸',
            secret: '秘所'
        };
        return names[part] || part;
    }

    /**
     * Try to drop kotonoha when enemy is defeated
     * @param {string} defeatType - 'physical' or 'pleasure'
     * @returns {Object|null} - Dropped kotonoha or null
     */
    tryDropKotonoha(defeatType) {
        // 30% drop rate
        if (Math.random() > 0.3) return null;

        // Get eligible kotonoha based on defeat type
        const eligible = [];
        for (const id in KOTONOHA_MASTER) {
            const kotonoha = KOTONOHA_MASTER[id];
            if (kotonoha.dropCondition === 'any' || kotonoha.dropCondition === defeatType) {
                eligible.push(kotonoha);
            }
        }

        if (eligible.length === 0) return null;

        // Pick random kotonoha
        const dropped = eligible[Math.floor(Math.random() * eligible.length)];

        // Return with display name
        return {
            id: dropped.id,
            displayName: dropped.type === 'nature' ? `${dropped.conceptName}の言葉` : dropped.name
        };
    }

    /**
     * Process kotonoha special effects (e.g., random multi-hit)
     * @param {Entity} attacker - The attacking entity
     * @param {Entity} mainTarget - The main target that was attacked
     * @param {number} totalAtk - Total HP attack power
     * @param {number} pleasureAtk - Total pleasure attack power
     */
    processKotonohaSpecialEffects(attacker, mainTarget, totalAtk, pleasureAtk) {
        CombatEffectSystem.processKotonohaSpecialEffects(
            attacker,
            mainTarget,
            totalAtk,
            pleasureAtk,
            this.game,
            this,
            KOTONOHA_MASTER
        );
    }



    async getEnemyAction(enemy) {
        // console.log(`[TurnManager] Getting action for ${enemy.name} (ID: ${enemy.id})`);
        if (enemy.behavior) {
            const action = await enemy.behavior.getAction(enemy, this.game);
            // console.log(`[TurnManager] Action received:`, action);
            return action;
        }
        console.warn(`[TurnManager] No behavior found for ${enemy.name}`);
        // Fallback or loading state
        return { type: 'wait' };
    }

    // Helper: Check if a diagonal step (dx, dy) from (x,y) is blocked by a corner


    isCornerBlocked(x, y, dx, dy) {
        // A diagonal move to (x+dx, y+dy) passes between (x+dx, y) and (x, y+dy).
        // If either of those is a wall, it is a "Corner".
        // Standard Roguelike (e.g. Shiren): Cannot cut corner if wall exists on EITHER side.

        const tiles = this.game.dungeon.tiles;
        const height = tiles.length;
        const width = tiles[0].length;

        // Check bounds for t1 (Horizontal neighbor)
        const t1x = x + dx;
        const t1y = y;
        if (!(t1x >= 0 && t1x < width && t1y >= 0 && t1y < height)) return true;
        const t1 = tiles[t1y][t1x];

        // Check bounds for t2 (Vertical neighbor)
        const t2x = x;
        const t2y = y + dy;
        if (!(t2x >= 0 && t2x < width && t2y >= 0 && t2y < height)) return true;
        const t2 = tiles[t2y][t2x];

        if (t1.type === 'wall' || t2.type === 'wall') return true;

        return false;
    }

    getEntityAt(x, y) {
        return this.entities.find(e => e.x === x && e.y === y && !e.dead);
    }

    processHunger() {
        // Hunger system removed
    }

    /**
     * Check if an actor is visible on screen (within camera viewport)
     * @param {number} x - X position
     * @param {number} y - Y position
     * @returns {boolean}
     */
    isActorOnScreen(x, y) {
        const camera = this.game.renderer.camera;

        // Check if position is within camera viewport (with small buffer)
        const buffer = 2; // Extra tiles to consider "on screen" to prevent pop-in
        return (
            x >= camera.x - buffer &&
            x < camera.x + VIEWPORT_WIDTH + buffer &&
            y >= camera.y - buffer &&
            y < camera.y + VIEWPORT_HEIGHT + buffer
        );
    }

    /**
     * Debug: Spawn specific enemy at location
     */
    debugSpawnEnemy(x, y, type) {
        if (x < 0 || x >= this.game.dungeon.width || y < 0 || y >= this.game.dungeon.height) {
            console.error("Invalid spawn location");
            return;
        }

        const newEnemy = new Enemy(x, y, type);
        // Set aiState to active so it attacks immediately
        newEnemy.aiState = 'active';

        this.addEntity(newEnemy);
        this.game.dungeon.tiles[y][x].entity = newEnemy;
        console.log(`Spawned ${type} at ${x}, ${y}`);
        this.game.log(getMessage('SYSTEM.DEBUG_SUMMON', { type: type }));
    }
}
