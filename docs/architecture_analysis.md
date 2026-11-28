# プロジェクト構造・現状分析

## 1. 主要クラスの関係性

現在のプロジェクトは、`TurnManager`がゲームループと主要なロジックを制御し、`Entity`派生クラス（Player, Enemy）とデータ定義（Master Data）がぶら下がる構造になっています。

```mermaid
classDiagram
    %% Core Systems
    class Game {
        +dungeon
        +turnManager
        +player
        +gameState
        +log()
    }

    class TurnManager {
        +processTurn()
        +processAction()
        +entities[]
        -handleMovement()
        -handleCombat()
        -interactWithShopkeeper()
    }

    class SkillManager {
        +execute()
        -executeLineAttack()
        -executeRoomAttack()
    }

    %% Entities
    class Entity {
        +x, y
        +hp, maxHp
        +statusEffects (Map)
        +takeDamage()
        +getAttack()
    }

    class Player {
        +input
        +inventory
        +equipment
        +pleasure
        +kotonohaBook
        +recalculateStats()
    }

    class Enemy {
        +aiState
        +behavior
        +decision()
    }

    %% Items
    class Item {
        +id
        +type
        +use()
    }

    class Equipment {
        +equipSlot
        +bonuses
    }

    class Weapon {
        +kotonohaSlots
        +hitomojiList
    }

    %% Relationships
    Game --> TurnManager
    TurnManager --> Player
    TurnManager --> Enemy
    TurnManager --> SkillManager
    
    Entity <|-- Player
    Entity <|-- Enemy
    
    Item <|-- Equipment
    Equipment <|-- Weapon
    Equipment <|-- Armor
    Equipment <|-- Ring
    
    Player o-- Item : Inventory/Equipment
```

### クラス・データフロー概要
*   **Game**: 全体のステート管理、UI更新、ダンジョン保持。
*   **TurnManager**: 
    *   プレイヤーと敵のターン制御。
    *   移動、攻撃、アイテム使用、罠発動などの**具体的処理の大部分**を記述。
    *   ショップ店員との会話や泥棒判定もここにハードコードされている。
*   **Entity**: 基本パラメータと移動アニメーション、汎用的な被ダメージ処理。
*   **Player**: 
    *   ステータス再計算（装備、コトノハ、レベル）。
    *   快楽（Pleasure）システム、感度（Sensitivity）、コトノハ帳の管理。
    *   レベルアップや自然回復の計算式。
*   **Enemy**: 
    *   AI状態（dormant, active）の管理。
    *   行動パターンは `BehaviorFactory` に委譲（Strategyパターンに近いが、`TurnManager`への依存も強い）。

---

## 2. 柔軟性が低い・ハードコーディングされている箇所（弱点リスト）

拡張性や保守性の観点から、修正が推奨されるポイントです。

### A. 状態異常（Status Effects）
*   **現状**: `Entity.js` や `Player.js` のメソッド内に `'poison'`, `'paralysis'` といった文字列が直書きされている。
*   **問題点**: 新しい状態異常を追加する際、`Entity.getAttack()`（攻撃力補正）、`TurnManager.processAction()`（行動不能判定）、`Player.getStatusEffects()`（表示名）など、分散した複数の箇所を修正する必要がある。
*   **改善案**: `STATUS_EFFECTS` 定数ファイルに「効果フック（onTurnStart, onAttack, onDefend）」を持たせ、各クラスはそれを参照して動的に処理するようにする。

### B. アイテム使用・効果（Item System）
*   **現状**: `Item.js` の `create` メソッドが巨大な switch文になっている。また、特殊アイテム（強化の粉、転写の書）の効果発動のために、`TurnManager` や `Game` 側で `requiresEquipmentSelection` のようなフラグチェックを行っている。
*   **問題点**: 新しい種類のアイテムを追加するたびに、ファクトリーメソッドとターン処理の両方を拡張する必要がある。
*   **改善案**: アイテム効果を `ItemEffect` クラス/関数として分離し、`use(target)` メソッドが `Action` オブジェクトを返す形にする（UIが必要な場合もActionの一部として定義する）。

### C. ターン処理の肥大化（TurnManager God Class）
*   **現状**: `TurnManager.js` が2300行を超えており、移動判定、戦闘、アイテム、ショップ、罠など全てのロジックが詰め込まれている。
*   **問題点**: 
    *   可読性が低く、バグが混入しやすい。
    *   「泥棒判定」や「店員との会話」など、特定のルールが `TurnManager` に直接書かれているため、別ルール（例：友好的なNPC）を追加しにくい。
*   **改善案**: 
    *   `MoveSystem`, `CombatSystem`, `ShopSystem` などにロジックを分割する。
    *   イベントリスナーパターン（Observer）を導入し、「移動後」「攻撃前」などのタイミングで各システムが反応するようにする。

### D. 敵の行動・スキル（Enemy & Skill）
*   **現状**: スキル効果が `SkillManager` 内の switch文 (`line`, `room` 等) で分岐している。
*   **問題点**: 複合的・特殊な範囲を持つスキルを作るのが難しい。
*   **改善案**: スキルを「範囲定義（Targeting）」と「効果定義（Effect）」の組み合わせデータとして定義できるようにする。

### E. 数値の分散（Magic Numbers）
*   **現状**: レベルアップの必要経験値計算式、HP回復間隔、快楽ダメージの倍率などが `Player.js` 内に直接書かれている。
*   **問題点**: ゲームバランス調整時、コードを直接編集して再ビルドする必要がある。
*   **改善案**: これらを `GameBalance` や `CurveData` のような設定ファイル（JSON/JS定数）に切り出す。
