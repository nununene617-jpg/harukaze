# Item System Refactoring Proposal

## 1. 現状の分析

### 課題
*   **ロジックの分散**: `Item` クラスの派生クラス（`Potion`など）の中に `use()` メソッドとして効果がハードコーディングされています。
*   **拡張性の低さ**: 新しい効果（例：毒を治す、満腹度回復）を追加するには、新しいクラスを作るか、既存クラスを修正する必要があります。
*   **データとロジックの混在**: `ITEM_MASTER` には数値データ（`healAmount`）しかなく、それが「何を意味するか」はコード側に書かれています。

### Switch文/分岐の場所
*   `js/entities/item.js`: `Potion.use()` 内で `healAmount` を参照して回復処理を行っています。
*   `js/entities/item.js`: `EnhancementSand`, `TransferBook` は `use()` で特殊な戻り値を返し、呼び出し元（`TurnManager`や`Game`）で制御分岐させています（今回は対象外ですが、将来的にここもEffectSystemで「UIを開く効果」として扱えます）。

---

## 2. 新しいデータ構造案 (Item Registry)

`js/data/item-master.js` を拡張し、`effects` リストを持たせる構造にします。

```javascript
// js/data/item-master.js

export const ITEM_MASTER = {
    // 既存の薬草
    'potion': {
        name: '薬草',
        type: 'consumable', // 'potion' から汎用的な名前へ変更推奨
        buyPrice: 50,
        symbol: '!',
        color: '#88ccff',
        // 新しい定義: 効果リスト
        effects: [
            { type: 'heal', amount: 10 },
            { type: 'feed', amount: 5 } // (例) 食べると少しお腹も膨れる
        ]
    },
    // 新規アイテム例: 毒草
    'poison_grass': {
        name: '毒草',
        type: 'consumable',
        symbol: '!',
        color: '#cc00ff',
        effects: [
            { type: 'status', id: 'poison', duration: 10 }, // StatusEffect連携
            { type: 'feed', amount: 10 }
        ]
    },
    // 新規アイテム例: 麻痺直しの薬
    'cure_paralysis_potion': {
        name: '麻痺直しの薬',
        type: 'consumable',
        effects: [
            { type: 'remove_status', id: 'paralysis' },
            { type: 'heal', amount: 5 }
        ]
    }
};
```

---

## 3. EffectSystem の設計

`js/systems/effect-system.js` (新規)
効果の実行ロジックを集約します。

```javascript
import { STATUS_REGISTRY } from '../data/status-effects.js';

export const EffectSystem = {
    /**
     * 効果を適用する
     * @param {Object} effectDef - ITEM_MASTERのeffects配列の要素
     * @param {Entity} target - 対象
     * @param {Item} sourceItem - 使用したアイテム
     * @returns {string|null} - ログ用メッセージ（なければnull）
     */
    apply(effectDef, target, sourceItem) {
        switch (effectDef.type) {
            case 'heal':
                return this.applyHeal(effectDef, target);
            case 'feed':
                return this.applyFeed(effectDef, target);
            case 'status':
                return this.applyStatus(effectDef, target);
            case 'remove_status':
                return this.applyRemoveStatus(effectDef, target);
            default:
                console.warn(`Unknown effect type: ${effectDef.type}`);
                return null;
        }
    },

    applyHeal(def, target) {
        if (target.hp >= target.maxHp) return null; // "満タンだ" 判定用
        
        const oldHp = target.hp;
        target.hp = Math.min(target.maxHp, target.hp + def.amount);
        const healed = target.hp - oldHp;
        return `HPが${healed}回復した。`;
    },

    applyStatus(def, target) {
        // 先ほど作った StatusEffect システムと連携
        target.applyStatus(def.id, def.duration);
        
        // メッセージは STATUS_REGISTRY 側で定義されていればそれを使うか、
        // ここで標準的なメッセージを返す
        const statusDef = STATUS_REGISTRY[def.id];
        return statusDef ? null : `${target.name}は状態異常になった。`; 
        // ※StatusSystem側でapply時にログを出す仕組みにするか、ここで出すかは要調整
        //  今回のリファクタリングでは「StatusSystem側でonRemoveログ」は作ったが、
        //  「onApplyログ」はまだ実装していないため、EffectSystemが出すと良さそう。
    },
    
    // ...
};
```

### アイテム使用時のフロー

1.  `Item.js` (または `Consumable` クラス) の `use(target)` を変更。
2.  `this.data.effects` をループ。
3.  `EffectSystem.apply(effect, target)` を呼び出す。
4.  返ってきたメッセージを連結して返す。

## 4. StatusEffect システムとの連携
*   `type: 'status'` という効果タイプを用意し、`id` で先ほどのリファクタリングで整理した `paralysis` や `poison` を指定します。
*   これにより、アイテムデータ側は「何を付与するか」だけを知っていればよく、実際の状態異常の挙動は `STATUS_REGISTRY` に任せることができます。
