# 専用行動ファイル vs スキルシステム：どっちが効率的？

結論から言うと、**「似たような敵がたくさんいる（ドラゴンの例など）」場合は、「専用のスキル用ファイル（スキルシステム）」を作る方が圧倒的に効率的**です。

## 1. 専用の行動ファイルを作る場合（非効率）
毎回 `DragonBehavior.js`, `MiddleDragonBehavior.js`, `HighDragonBehavior.js` を作る必要があります。
コードの中身は「距離チェック」や「確率判定」など、ほとんど同じ処理のコピペになってしまい、管理が大変です。

## 2. スキルシステムを作る場合（効率的！）
「スキルを使う」という共通の仕組み（`SkillBehavior`）を1つだけ作り、あとはデータで切り替える方法です。
ドラゴンの例なら、以下のようになります。

### A. 敵データ (`js/data/enemy-master.js`)
敵ごとに「どのスキルを持っているか」だけを指定します。

```javascript
'Dragon': {
    name: 'ドラゴン',
    behavior: 'skill_user', // ★共通のAI
    skills: ['fire_breath_line'], // 直線ブレス
},
'MiddleDragon': {
    name: 'ミドルドラゴン',
    behavior: 'skill_user', // ★共通のAI
    skills: ['fire_breath_room'], // 部屋全体ブレス
},
'HighDragon': {
    name: 'ハイドラゴン',
    behavior: 'skill_user', // ★共通のAI
    skills: ['fire_breath_floor'], // フロア全体ブレス
}
```

### B. スキルデータ (`js/data/skill-master.js`) ★新設
スキルの具体的な効果をここにまとめます。

```javascript
export const SKILL_MASTER = {
    'fire_breath_line': {
        name: '火の息',
        type: 'line',
        range: 5,
        damage: 10,
        rate: 0.3 // 発動率
    },
    'fire_breath_room': {
        name: '灼熱の息',
        type: 'room_all',
        damage: 15,
        rate: 0.3
    },
    'fire_breath_floor': {
        name: '焦土の息吹',
        type: 'floor_all',
        damage: 30,
        rate: 0.2
    }
};
```

### メリット
1.  **ファイルが増えない**: 新しい敵を足すとき、JSファイルを作る必要がありません。
2.  **使い回しができる**: 「火の息」をスライムに使わせたり、別の敵に流用するのが簡単です。
3.  **調整が楽**: 「火の息のダメージを上げたい」と思ったとき、1箇所直すだけで全敵に反映されます。

ですので、**「バリエーション違いの敵」や「多くの敵が使う汎用的な技」を作りたいなら、この『スキルシステム』の導入をおすすめします。**

逆に、「特定のボス専用の、イベント有りの複雑なギミック」など、他で絶対に使わない特殊な動きなら、専用行動ファイルの方が手っ取り早い場合もあります。
