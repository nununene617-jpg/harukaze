# Trap System Refactoring Proposal

## 1. 現状の分析

`js/items/trap.js` にて、`type` に応じた switch 文で効果がハードコーディングされています。

### 既存の罠タイプと処理
1.  **damage**: HPダメージ。`game.addEffect(..., 'damage')`。
2.  **teleport**: ランダムな床へ移動。
3.  **status**: 状態異常付与（睡眠、麻痺、毒）。
4.  **summon**: 周囲に敵をスポーンさせる。
5.  **rust**: 装備品（武器・防具・指輪）の数値を下げる。
6.  **levelup**: プレイヤーレベルアップ。
7.  **scent**: プレイヤーの匂い（scent）を増加。
8.  **pleasure**: 快楽値ダメージ。絶頂/ゲームオーバー判定あり。

## 2. データ構造案 (`js/data/trap-master.js`)

`TRAP_MASTER` を `ID` キーのオブジェクトに変更し、`effects` 配列を持たせます。

```javascript
export const TRAP_MASTER = {
    'spike_trap': {
        name: '地雷',
        symbol: 'X',
        color: '#ff0000',
        visible: false, // Default
        effects: [
            { type: 'damage', amount: 10, variance: 5 }, // 10 +/- 5
            { type: 'visual', name: 'explosion' }
        ],
        message: '{target}は地雷を踏んだ！'
    },
    'sleep_trap': {
        name: '睡眠の罠',
        symbol: 'Z',
        color: '#aaaaaa',
        effects: [
            { type: 'status', id: 'sleep', duration: 5 }
        ],
        message: '{target}は眠りガスを浴びた！'
    },
    'summon_trap': {
        name: '召喚の罠',
        symbol: 'M',
        color: '#ff00ff',
        effects: [
            { type: 'summon', count: 3, range: 2 } // New Effect Type needed
        ],
        message: '{target}はモンスターを呼び寄せてしまった！'
    },
    'rust_trap': {
        name: 'サビの罠',
        symbol: 'R',
        color: '#brown',
        effects: [
            { type: 'rust', amount: 1 } // New Effect Type needed
        ],
        message: '{target}の装備が錆びてしまった！'
    },
    'teleport_trap': {
        name: '転送の罠',
        effect: [{ type: 'teleport' }] // New Effect Type needed
    }
};
```

## 3. EffectSystem の拡張

`EffectSystem.js` に以下のハンドラを追加する必要があります。

*   **`teleport`**: `target.x/y` をランダムな空き床に変更。
*   **`summon`**: `TurnManager` または `Dungeon` の敵スポーンロジックを呼び出す必要がある。`game` インスタンスへのアクセスが必要。
*   **`rust`**: `target.equipment` を操作。
*   **`pleasure`**: 既存の `Item` 等では使われていないが、ここに追加することで「媚薬」などの実装も容易になる。

## 4. TrapRegistry と TrapSystem

### `js/systems/trap-system.js` (新規or統合)
`Trap` クラスの `trigger` メソッドにあったロジックを、データ駆動型で実行するシステム。
実質的に `SkillManager` や `Item.use` と同じく、「`TRAP_MASTER` からデータを引き、`EffectSystem` を呼ぶ」だけの薄いラッパーになります。

**提案**: `TrapSystem` クラスを作るよりも、`Trap` クラス自体をリファクタリングして `EffectSystem` を呼ぶ形にするのがシンプルかもしれません。
あるいは、`Dungeon` や `TurnManager` が `TrapSystem.trigger(trap, entity)` を呼ぶ形が良いでしょう。

```javascript
// js/systems/trap-system.js
export const TrapSystem = {
    trigger(trap, entity, game) {
        const trapData = TRAP_MASTER[trap.type];
        if (!trapData) return;

        // ログ表示
        const msg = trapData.message.replace('{target}', entity.name);
        game.log(msg);

        // 効果適用
        if (trapData.effects) {
            for (const effect of trapData.effects) {
                EffectSystem.apply(effect, entity, trap, game); // gameを追加で渡す
            }
        }
        
        // 罠の削除判定（耐久度など）
        // ...
    }
}
```

## 5. 移行手順

1.  `EffectSystem` に不足している効果 (`teleport`, `summon`, `rust`, `pleasure`) を実装。
    *   これらは `game` オブジェクトへの依存度が高い（マップ情報、敵スポーンなど）。`EffectSystem.apply` の引数に `game` を追加することを推奨。
2.  `TRAP_MASTER` を新しいデータ構造に書き換え。
3.  `js/items/trap.js` を `TrapSystem` (または軽量化された `Trap` クラス) に書き換え。
4.  `TurnManager.js` の罠発動部分を修正。

この方針で進めますか？
特に `EffectSystem` にゲーム依存の強いロジック（召喚、テレポート）を入れることの是非について確認したいです。
（代案：`SpecialEffectSystem` を分ける、あるいは `TrapSystem` 内で処理する）
-> 汎用性を考えると `EffectSystem` に集約し、`game` を渡すのが最も将来性があります（「テレポートの杖」などが作れるようになるため）。
