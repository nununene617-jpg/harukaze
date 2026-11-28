# Skill System Refactoring Proposal (v2)

## 1. 現状の分析

### 既存のターゲット（攻撃範囲）パターン
`SkillManager.js` の実装から、以下のパターンが確認されました。

1.  **Line (直線)**: `executeLineAttack`
    *   使用者から向いている方向へ一直線。
    *   壁で止まる。
    *   経路上にいる**全てのエンティティ**（貫通）に効果。
2.  **Room (部屋全体)**: `executeRoomAttack`
    *   使用者が部屋にいる場合、その部屋内の**全てのエンティティ**（使用者以外）に効果。
3.  **Floor (フロア全体)**: `executeFloorAttack`
    *   フロア上の**全てのエンティティ**（使用者以外）に効果。
    *   プレイヤーには画面揺れ演出あり。
4.  **Self (自分自身)**: `executeSelfEffect`
    *   使用者自身のみ。現在は中身が空（未実装）。

---

## 2. TargetingSystem の設計

`js/systems/targeting-system.js` (新規)
射程計算ロジックを分離し、座標リスト（またはエンティティリスト）を返すようにします。

```javascript
export const TargetingSystem = {
    /**
     * 指定されたターゲット条件に基づいて、対象となるエンティティを取得する
     * @param {Entity} user - スキル使用者
     * @param {Object} targetingDef - { type: 'line', range: 5 } など
     * @param {Game} game - ゲームインスタンス
     * @returns {Array<Entity>} - 対象エンティティのリスト
     */
    getTargets(user, targetingDef, game) {
        switch (targetingDef.type) {
            case 'self':
                return [user];
            case 'adjacent': // 新規（隣接単体）
                return this.getAdjacentTarget(user, game);
            case 'line':
                return this.getLineTargets(user, targetingDef.range || 5, game);
            case 'room':
                return this.getRoomTargets(user, game);
            case 'floor':
                return this.getFloorTargets(user, game);
            default:
                return [];
        }
    },

    // 直線上の対象を取得（壁で止まる、貫通する）
    getLineTargets(user, range, game) {
        const targets = [];
        const dx = user.direction.x;
        const dy = user.direction.y;
        
        for (let i = 1; i <= range; i++) {
            const tx = user.x + (dx * i);
            const ty = user.y + (dy * i);
            
            // 範囲外チェック
            if (tx < 0 || tx >= game.dungeon.width || ty < 0 || ty >= game.dungeon.height) break;
            
            const tile = game.dungeon.tiles[ty][tx];
            if (tile.type === 'wall') break; // 壁でストップ
            
            if (tile.entity && tile.entity !== user) {
                targets.push(tile.entity);
            }
        }
        return targets;
    },
    
    // ... 他のメソッド (getRoomTargets, getFloorTargets, getAdjacentTarget)
};
```

---

## 3. SkillRegistry のデータ構造案

`js/data/skill-master.js` を更新し、`EffectSystem` と `TargetingSystem` を使う形式にします。

```javascript
export const SKILL_MASTER = {
    // 直線攻撃スキル（例：火の息）
    'fire_breath_line': {
        name: '火の息',
        type: 'active', // 'line' ではなく 'active' (汎用)
        rate: 0.3,      // AI発動率
        
        // ターゲット定義
        targeting: { 
            type: 'line', 
            range: 5 
        },
        
        // 効果定義 (EffectSystem用)
        effects: [
            { type: 'damage', amount: 10 },
            // StatusEffect連携も可能
            // { type: 'status', id: 'burn', chance: 0.5 }
        ],
        
        // ログ・演出
        message: '{user}は激しい炎を吐いた！',
        visual: { type: 'fire_trail', color: 'red' }
    },
    
    // 部屋全体攻撃（例：咆哮）
    'roar_room': {
        name: '咆哮',
        rate: 0.2,
        targeting: { type: 'room' },
        effects: [
            { type: 'damage', amount: 5 },
            { type: 'status', id: 'paralysis', chance: 0.3 } // 麻痺付与
        ],
        message: '{user}は恐ろしい雄叫びをあげた！',
        visual: { type: 'screen_shake' }
    }
};
```

## 4. SkillManager の改修

`SkillManager.execute(attacker, action)` は以下のようになります。

1.  `SKILL_MASTER` からスキルデータを取得。
2.  `TargetingSystem.getTargets(...)` で対象リストを取得。
3.  対象ごとにループし、`EffectSystem.apply(...)` で効果を適用。
4.  ログと演出を表示。

これにより、杖や巻物の実装時も `TargetingSystem` と `EffectSystem` をそのまま再利用できます（例：炎の杖 = `line` target + `damage` effect）。
