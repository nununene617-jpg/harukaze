# 特殊攻撃（スキル）の実装例

「ドラゴンに火を吐かせたい」というリクエストがあった場合、私は以下のようなコードを作成します。
既存の「標準的な動き（StandardBehavior）」を継承し、攻撃の直前に「火を吐く判定」を追加するだけなので、非常にシンプルです。

## 1. 専用の行動ファイルを作成 (`js/ai/DragonBehavior.js`)

```javascript
import { StandardBehavior } from './StandardBehavior.js';

export class DragonBehavior extends StandardBehavior {
    
    // 標準的な動き（StandardBehavior）を拡張する
    getAction(enemy, game) {
        
        // プレイヤーとの距離を計算
        const dx = game.player.x - enemy.x;
        const dy = game.player.y - enemy.y;
        const dist = Math.abs(dx) + Math.abs(dy);

        // ★追加部分：3マス以内にプレイヤーがいて、30%の確率で「火の息」
        if (dist <= 3 && Math.random() < 0.3) {
            return { 
                type: 'skill', 
                name: 'fire_breath',
                target: game.player 
            };
        }

        // それ以外は標準（Standard）と同じ動き（移動や通常攻撃）
        return super.getAction(enemy, game);
    }
}
```

## 2. 登録 (`js/ai/BehaviorFactory.js`)

```javascript
import { DragonBehavior } from './DragonBehavior.js';

// ...
static initialize() {
    this.register('standard', new StandardBehavior());
    this.register('dragon', new DragonBehavior()); // ★登録
}
```

## 3. データ設定 (`js/data/enemy-master.js`)

```javascript
'Dragon': {
    name: 'ドラゴン',
    // ...
    behavior: 'dragon' // ★ここを変えるだけ
}
```

このように、**「標準的な動き」をベースにしつつ、「特定条件（距離3マス以内など）で特殊行動を優先する」** という書き方ができるため、複雑なゼロからのプログラミングは不要です。
