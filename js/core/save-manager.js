// core/save-manager.js
import { Player } from '../entities/player.js';
import { Dungeon } from '../world/dungeon.js';
import { Village } from '../world/village.js';
import { Tile } from '../world/tile.js';
import { Room } from '../world/room.js';
import { Enemy } from '../entities/enemy.js';
import { Shopkeeper } from '../entities/shopkeeper.js';
import { GuardDog } from '../entities/guard_dog.js';
import { Trap } from '../items/trap.js';
import { FOV } from '../systems/fov.js'; // Added missing import
// アイテムクラスを一括インポート
import * as Items from '../entities/item.js';

export class SaveDataManager {
    constructor() {
        this.saveKey = 'harukaze_rogue_snapshot';
    }

    /**
     * ゲームの状態をスナップショットとして保存
     */
    save(gameManager) {
        const game = gameManager.game || gameManager; // Gameインスタンスが直接渡されるか、GameManager経由か。game.jsでは this (Game) を渡している
        // game.js: this.saveManager.save(this) => gameManager is Game instance

        try {
            const saveData = {
                version: 1,
                timestamp: Date.now(),
                // ゲーム進行状態
                storyProgress: game.storyProgress || 0, // Legacy
                storyManager: game.storyManager.serialize(), // New Story Manager
                warehouse: game.warehouse.serialize(this), // Warehouse items
                currentLocation: game.currentLocation, // 'village' or 'dungeon'
                targetMaxFloor: game.targetMaxFloor || 999,

                // ダンジョンの完全な状態
                dungeon: game.dungeon.serialize(this),

                // プレイヤーの状態
                player: this.serializePlayer(game.player),

                // 敵・NPCの状態（TurnManagerから取得）
                entities: this.serializeEntities(game)
            };

            // DEBUG: Check if critical data is present
            console.log("DEBUG: Saving Data...");
            const sampleTile = saveData.dungeon.tiles[0][0]; // Check first tile ? Or maybe user pos
            const playerTile = saveData.dungeon.tiles[game.player.y][game.player.x];
            console.log("DEBUG: Player Tile Data:", playerTile);
            console.log("DEBUG: Indestructible Check (0,0):", sampleTile.isIndestructible);
            console.log("DEBUG: Entities count:", saveData.entities.length);
            console.log("DEBUG: Rooms count:", saveData.dungeon.rooms.length);
            if (saveData.dungeon.rooms.length > 0) {
                console.log("DEBUG: Room 0 ID:", saveData.dungeon.rooms[0].id);
                console.log("DEBUG: Room 0 ExtraTiles:", saveData.dungeon.rooms[0].extraTiles);
            }

            const json = JSON.stringify(saveData);
            localStorage.setItem(this.saveKey, json);
            console.log("スナップショット保存完了");
            return true;
        } catch (e) {
            console.error("セーブ失敗:", e);
            return false;
        }
    }

    /**
     * スナップショットをロードしてゲームを復元
     */
    load(gameManager) {
        const json = localStorage.getItem(this.saveKey);
        if (!json) return false;

        try {
            const data = JSON.parse(json);
            const game = gameManager.game || gameManager;

            console.log("スナップショットをロード中...", data);

            // DEBUG: Inspect loaded data
            if (data.dungeon && data.dungeon.rooms && data.dungeon.rooms.length > 0) {
                console.log("DEBUG: Loaded Room 0 ID:", data.dungeon.rooms[0].id);
                console.log("DEBUG: Loaded Room 0 ExtraTiles:", data.dungeon.rooms[0].extraTiles);
            }
            if (data.dungeon && data.dungeon.tiles) {
                console.log("DEBUG: Loaded Tile (0,0) Indestructible:", data.dungeon.tiles[0][0].isIndestructible);
            }

            // 1. 基本情報の復元
            game.storyProgress = data.storyProgress || 0;
            game.targetMaxFloor = data.targetMaxFloor || 999;
            game.currentLocation = data.currentLocation || 'dungeon';
            game.turn = 0;

            // Story & Warehouse
            if (data.storyManager && game.storyManager) {
                game.storyManager.deserialize(data.storyManager);
            }
            if (data.warehouse && game.warehouse) {
                game.warehouse.deserialize(data.warehouse, this);
            }

            // 2. プレイヤーの復元
            this.restorePlayer(game.player, data.player);

            // 3. ダンジョンの復元
            // deserializeDungeon handles Village/Dungeon distinction based on currentLocation
            game.dungeon = this.deserializeDungeon(data.dungeon, game.currentLocation);

            // DEBUG: Check restored dungeon
            console.log("DEBUG: Restored Dungeon Instance:", game.dungeon);
            console.log("DEBUG: Restored Tile (0,0) Indestructible:", game.dungeon.tiles[0][0].isIndestructible);


            // 4. エンティティ（敵）の復元と配置
            // プレイヤーをリストの最初にセット
            game.turnManager.entities = [game.player];
            // 敵を復元して追加
            this.deserializeEntities(data.entities, game);
            console.log("DEBUG: Restored Entities count:", game.turnManager.entities.length);

            // 5. システムの再初期化
            // Link dungeon to systems
            game.turnManager.dungeon = game.dungeon;

            // Update FOV references
            if (game.fov) {
                game.fov.dungeon = game.dungeon;
            } else {
                game.fov = new FOV(game.dungeon);
            }

            // プレイヤーの位置を同期
            game.player.x = data.player.x;
            game.player.y = data.player.y;

            // 重要: プレイヤーのタイルにentityリンクを設定
            // これがないとMoveAction.canMove()でプレイヤー位置が空きと判定され、
            // 隣接した敵がプレイヤーに攻撃する代わりにその場所に移動してしまう
            if (game.dungeon.tiles[game.player.y] && game.dungeon.tiles[game.player.y][game.player.x]) {
                game.dungeon.tiles[game.player.y][game.player.x].entity = game.player;
            }

            // FOVとカメラの更新
            game.updateFOV();
            game.renderer.centerCamera();

            console.log("ロード完了");
            return true;
        } catch (e) {
            console.error("ロード失敗:", e);
            console.error(e.stack);
            return false;
        }
    }

    // --- Serialization Helpers ---

    serializeItem(item) {
        if (!item) return null;
        return {
            className: item.constructor.name,
            id: item.id, // Added ID
            name: item.name,
            type: item.type,
            buyPrice: item.buyPrice,
            isUnpaid: item.isUnpaid,
            // 装備品の追加データ
            equipSlot: item.equipSlot,
            enhanceLevel: item.enhanceLevel,
            bonuses: item.bonuses,
            kotonohaSlots: item.kotonohaSlots,
            // 転写システム用
            hitomojiList: item.hitomojiList,
            innateHitomoji: item.innateHitomoji,
            maxHitomojiSlots: item.maxHitomojiSlots,
            // その他
            healAmount: item.healAmount,
            amount: item.amount, // for Money
            identified: item.identified,
            blessed: item.blessed
        };
    }

    serializePlayer(player) {
        // 基本的なステータス保存（前回のコードを継承）
        const data = {
            x: player.x,
            y: player.y,
            level: player.level,
            exp: player.exp,
            hp: player.hp,
            maxHp: player.maxHp,
            technique: player.technique,
            maxTechnique: player.maxTechnique,
            scent: player.scent,
            pleasure: player.pleasure,
            climaxCount: player.climaxCount,
            money: player.money,
            inventory: player.inventory.map(i => this.serializeItem(i)),
            equipment: {
                weapon: this.serializeItem(player.equipment.weapon),
                armor: this.serializeItem(player.equipment.armor),
                shield: this.serializeItem(player.equipment.shield),
                ring: this.serializeItem(player.equipment.ring),
                fude: this.serializeItem(player.equipment.fude)
            },
            kotonohaBook: player.kotonohaBook,
            sensitivityStages: player.sensitivityStages,
            currentInk: player.currentInk, // Added currentInk preservation
            // 追加フラグ
            hasClimax10Debuff: player.hasClimax10Debuff,
            climaxKillCount: player.climaxKillCount,
            climaxPenaltyTurns: player.climaxPenaltyTurns,
            // ステータス異常（Map -> Array）
            statusEffects: Array.from(player.statusEffects.entries())
        };
        return data;
    }

    serializeEntities(game) {
        // プレイヤー以外のエンティティを保存
        // TurnManager entities might include player, so filter correctly
        return game.turnManager.entities
            .filter(e => e !== game.player)
            .map(e => {
                console.log(`Saving Enemy: ${e.name}, type: ${e.type}`); // DEBUG
                return {
                    type: e.constructor.name, // クラス名で保存
                    enemyType: e.name, // コンストラクタ引数用（簡易的な判定: Enemyのnameは種別名であることが多い）
                    // Note: If name is modified (e.g. "Angered Shopkeeper"), this might break specific spawning if used as ID.
                    // Ideally we should save `e.type` (which is 'Slime', etc.)
                    originalType: e.type, // Explicitly save the internal type ID
                    x: e.x,
                    y: e.y,
                    hp: e.hp,
                    maxHp: e.maxHp,
                    pleasure: e.pleasure,
                    maxPleasure: e.maxPleasure,
                    aiState: e.aiState,
                    isAngered: e.isAngered, // 店主用
                    isWarehouseKeeper: e.isWarehouseKeeper, // 倉庫番フラグ
                    symbol: e.symbol, // シンボル（倉など）
                    color: e.color,
                    guardPosition: e.guardPosition, // 店主用
                    color: e.color,
                    guardPosition: e.guardPosition, // 店主用
                    initialPosition: e.initialPosition, // 店主用
                    // 追跡先（active状態の敵が持つ）
                    destination: e.destination || null,
                    // ステータス異常
                    statusEffects: e.statusEffects ? Array.from(e.statusEffects.entries()) : []
                };
            });
    }

    // --- Deserialization Helpers ---

    deserializeDungeon(data, currentLocation = 'dungeon') {
        let dungeon;

        if (currentLocation === 'village') {
            dungeon = new Village(data.width, data.height);
        } else {
            dungeon = new Dungeon(data.width, data.height, data.floor);
        }

        dungeon.startPos = data.startPos;
        // Restore room types and expansion data
        dungeon.rooms = data.rooms.map(r => {
            // Restore with ID
            const room = new Room(r.id, r.x, r.y, r.width, r.height);
            room.type = r.type;
            room.extraTiles = r.extraTiles || []; // Restore expansion
            return room;
        });

        // タイルの復元
        dungeon.tiles = []; // Initialize empty
        for (let y = 0; y < data.height; y++) {
            const row = []; // Create row
            for (let x = 0; x < data.width; x++) {
                const tileData = data.tiles[y][x];
                const tile = new Tile(tileData.type);

                // 状態の復元
                tile.roomId = tileData.roomId; // Restore room link
                tile.explored = tileData.explored;
                tile.discovered = tileData.discovered; // Restore discovered state for main view rendering
                tile.visible = tileData.visible; // Important for Village
                tile.isShop = tileData.isShop;
                tile.isIndestructible = tileData.isIndestructible; // Restore
                tile.itemSeen = tileData.itemSeen;
                tile.trapSeen = tileData.trapSeen;
                tile.stairsSeen = tileData.stairsSeen;

                // アイテムの復元
                if (tileData.item) {
                    tile.item = this.deserializeItem(tileData.item);
                }

                // 罠の復元
                if (tileData.trap) {
                    const trap = new Trap(tileData.trap.type);
                    trap.discovered = tileData.trap.discovered;
                    if (tileData.trap.alwaysVisible) trap.alwaysVisible = true;
                    tile.trap = trap;
                }

                row.push(tile);
            }
            dungeon.tiles.push(row);
        }
        return dungeon;
    }

    deserializeEntities(entitiesData, game) {
        entitiesData.forEach(eData => {
            let entity;

            // クラス名からインスタンス生成
            if (eData.type === 'Shopkeeper') {
                entity = new Shopkeeper(eData.x, eData.y);
                entity.isAngered = eData.isAngered;
                entity.guardPosition = eData.guardPosition;
                entity.initialPosition = eData.initialPosition;
                if (entity.isAngered) entity.anger(); // 激怒状態の適用

                // Restore Warehouse Keeper specific properties
                if (eData.isWarehouseKeeper) {
                    entity.isWarehouseKeeper = true;
                    entity.isShopkeeper = false;
                }

                // Legacy Fix: Check if this is the Warehouse Keeper based on location if flag is missing
                // This covers saves made before isWarehouseKeeper was persisted
                if (game.dungeon instanceof Village) {
                    // Check coords
                    // We need to access warehousePos, but it might be instance property or derived
                    // Village constructor initializes it, but we overwrote tiles. 
                    // Thankfully warehousePos is a property of Village instance itself and set in constructor/generate.
                    // But deserializeDungeon re-created Village via new Village(). 
                    // However, generated layout sets the pos. deserializeDungeon DOES NOT call generate().
                    // It assumes data contains everything.
                    // Wait, Village.constructor sets default warehousePos = {0,0}.
                    // If we don't restore warehousePos from save, it stays 0,0?
                    // serializeDungeon saves width, height, startPos. Does it save warehousePos?
                    // Checking Village.serialize: No, it assumes static map concepts or regenerates? 
                    // No, deserializeDungeon manually rebuilds.
                    // BUT Village map is static. Ideally we should just verify the location against the hardcoded map logic
                    // or assume the static generation logic.
                    // Let's rely on the hardcoded map coordinates for now if needed, OR checking the Tile metadata?
                    // Actually, Village.generate() sets warehousePos. But we skip generate() on load.
                    // Let's add simple coordinate check matching the map template logic for now. 
                    // Warehouse is at (offset + 2, offset + 2) roughly.
                    // The map template has 'W'.

                    // Simple hack: If symbol was '倉', restore it.
                    if (eData.symbol) {
                        entity.symbol = eData.symbol;
                    }

                    // Recovery for existing broken saves (isWarehouseKeeper missing, but it is the Warehouse Keeper)
                    // If we are in Village, and this shopkeeper is NOT angered, and we don't have isWarehouseKeeper flag...
                    // Let's assume there is only one Shopkeeper in the village initially.
                    if (!eData.isWarehouseKeeper && !eData.isAngered && entity.name === '店主') {
                        // Rough check: Warehouse Keeper acts as Shopkeeper class but name might be default '店主' if reverted.
                        // Let's check if the tile type under him is floor (W becomes floor).
                        // This is heuristics.
                        // Better heuristic: Just blindly set the one "Shopkeeper" in Village to Warehouse Keeper if it matches the vibe?
                        // Getting strict coordinate:
                        const mapTemplate = [
                            "####################",
                            "#..................#",
                            "#..W...............#",
                            // ...
                        ];
                        // W is at x=3, y=2 relative to template.
                        const mapWidth = 20;
                        const mapHeight = 11;
                        const offsetX = Math.floor((game.dungeon.width - mapWidth) / 2);
                        const offsetY = Math.floor((game.dungeon.height - mapHeight) / 2);
                        const wx = offsetX + 3;
                        const wy = offsetY + 2;

                        if (entity.x === wx && entity.y === wy) {
                            entity.isWarehouseKeeper = true;
                            entity.isShopkeeper = false;
                            entity.name = "倉庫番";
                            entity.symbol = '倉';
                        }
                    }
                }

                if (eData.symbol) entity.symbol = eData.symbol;

            } else if (eData.type === 'GuardDog') {
                entity = new GuardDog(eData.x, eData.y);
            } else {
                // 通常のEnemy
                // eData.originalType があればそれを優先、なければ enemyType (name) を使う
                const typeId = eData.originalType || eData.enemyType || 'Slime';
                console.log(`Loading Enemy: ${eData.enemyType}, originalType: ${eData.originalType} -> typeId: ${typeId}`); // DEBUG
                entity = new Enemy(eData.x, eData.y, typeId);
            }

            // 名前を復元 (カスタム名の保持)
            if (eData.name) {
                entity.name = eData.name;
            }

            // 見た目を復元 (カスタム色・シンボルの保持)
            if (eData.color) {
                entity.color = eData.color;
            }
            if (eData.symbol) {
                entity.symbol = eData.symbol;
            }

            // 共通ステータスの復元
            entity.hp = eData.hp;
            entity.maxHp = eData.maxHp;
            entity.pleasure = eData.pleasure;
            entity.maxPleasure = eData.maxPleasure;
            entity.aiState = eData.aiState;
            // 追跡先を復元（active状態で保存された敵がロード後もすぐ追跡できるように）
            if (eData.destination) {
                entity.destination = eData.destination;
            }

            // マップとターンマネージャーに登録
            game.turnManager.addEntity(entity);

            // 重要: タイルへのリンク
            if (game.dungeon.tiles[entity.y] && game.dungeon.tiles[entity.y][entity.x]) {
                game.dungeon.tiles[entity.y][entity.x].entity = entity;
            }

            // ステータス異常の復元
            if (eData.statusEffects) {
                entity.statusEffects = new Map(eData.statusEffects);
            }
        });

    }

    deserializeItem(data) {
        if (!data) return null;

        // クラスマッピング
        const ItemClass = Items[data.className] || Items.Item;
        let item;

        try {
            // インスタンス化
            // IDがあればそれを使って生成（Master data lookup）
            if (data.id) {
                item = new ItemClass(data.id);
                // Note: Weapon/Armor/Fude constructor takes (id, enhanceLevel)
                if (data.enhanceLevel !== undefined && (ItemClass === Items.Weapon || ItemClass === Items.Armor || ItemClass === Items.Fude)) {
                    item = new ItemClass(data.id, data.enhanceLevel);
                }
            } else if (data.type) {
                // Fallback for generic or money
                if (ItemClass === Items.Money) {
                    item = new Items.Money(data.amount || 0);
                } else {
                    item = new Items.Item(data.type);
                }
            } else {
                item = new ItemClass();
            }
        } catch (e) {
            console.warn("Item instantiation failed, falling back to generic:", e);
            item = new Items.Item(data.id || 'unknown');
        }

        // プロパティ復元
        Object.assign(item, data);

        return item;
    }

    restorePlayer(player, data) {
        // 位置
        player.x = data.x;
        player.y = data.y;

        // ステータス
        player.level = data.level;
        player.exp = data.exp;
        player.hp = data.hp;
        player.maxHp = data.maxHp;
        player.technique = data.technique;
        player.maxTechnique = data.maxTechnique;
        player.scent = data.scent;
        player.pleasure = data.pleasure;
        player.climaxCount = data.climaxCount;
        player.money = data.money;
        player.sensitivityStages = data.sensitivityStages;
        player.kotonohaBook = data.kotonohaBook;
        if (data.currentInk !== undefined) player.currentInk = data.currentInk;

        // 追加フラグ復元
        if (data.hasClimax10Debuff !== undefined) player.hasClimax10Debuff = data.hasClimax10Debuff;
        if (data.climaxKillCount !== undefined) player.climaxKillCount = data.climaxKillCount;
        if (data.climaxPenaltyTurns !== undefined) player.climaxPenaltyTurns = data.climaxPenaltyTurns;

        // ステータス異常の復元
        if (data.statusEffects) {
            player.statusEffects = new Map(data.statusEffects);
        }

        // インベントリ復元
        player.inventory = data.inventory.map(i => this.deserializeItem(i)).filter(i => i);

        // 装備復元 (E-mark system requires references to inventory items)
        const matchedItems = new Set();
        const matchEquipment = (equipData) => {
            if (!equipData) return null;
            for (const item of player.inventory) {
                if (matchedItems.has(item)) continue;
                // Compare serialized data
                const serialized = this.serializeItem(item);
                if (JSON.stringify(serialized) === JSON.stringify(equipData)) {
                    matchedItems.add(item);
                    return item;
                }
            }
            // Fallback: deserialize fresh if not found in inventory
            return this.deserializeItem(equipData);
        };

        player.equipment = {
            weapon: matchEquipment(data.equipment.weapon),
            armor: matchEquipment(data.equipment.armor),
            shield: matchEquipment(data.equipment.shield || null),
            ring: matchEquipment(data.equipment.ring),
            fude: matchEquipment(data.equipment.fude)
        };

        player.recalculateStats();
    }
}
