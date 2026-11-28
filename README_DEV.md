# 春風のナズナ — 開発者向け引き継ぎガイド

> このファイルはゲームを**引き継いで開発する人向け**の技術ドキュメントです。  
> ゲーム内容の説明は `README_GAME.md` を参照してください。

---

## プロジェクト概要

| 項目 | 内容 |
|---|---|
| ゲーム名 | 春風のナズナ |
| ジャンル | ローグライク（18+） |
| 技術スタック | Electron + Vanilla JavaScript（ES Modules） |
| エントリポイント | `main.js`（Electron本体） → `index.html` → `js/main.js` |
| ビルドツール | electron-builder |

---

## 環境構築・起動方法

```bash
# 依存インストール（初回のみ）
npm install

# 開発時起動（Electronウィンドウが開く）
npm start
# または
start.bat をダブルクリック

# Windows向けポータブルEXEビルド
npm run build:win
# または
build.bat をダブルクリック
# → dist/ フォルダにEXEが生成される
```

> **注意**：`dist/win-unpacked/` にそのまま起動できるEXEもあります。

---

## フォルダ構成

```
nazuna/
├── main.js              # Electronのメインプロセス
├── index.html           # ゲーム本体のHTML
├── style.css            # UI スタイル
├── package.json         # npm設定・ビルド設定
│
├── js/                  # ゲームロジック（全てES Modules）
│   ├── main.js          # ゲーム起動エントリ
│   ├── core/            # ゲーム中核
│   │   ├── game.js          # Gameクラス（全体管理）
│   │   ├── game-shirakami.js # 白神の書システム
│   │   ├── game-transfer.js  # 転写の書システム
│   │   ├── minimap.js        # ミニマップ
│   │   ├── renderer.js       # 描画
│   │   └── save-manager.js   # セーブ・ロード
│   │
│   ├── data/            # マスターデータ（ここを触ることが多い）
│   │   ├── item-master.js        # アイテム定義（武器・盾・筆・書・消耗品）
│   │   ├── kotonoha-master.js    # コトノハ定義
│   │   ├── shirakami-conversion.js # 白神の書の変換テーブル
│   │   ├── enemy-master.js       # 敵の定義
│   │   ├── trap-master.js        # 罠の定義
│   │   ├── status-effects.js     # 状態異常の定義
│   │   ├── menu-config.js        # メニュー項目の設定
│   │   ├── spawn-tables.js       # アイテム出現テーブル
│   │   └── message-config.js     # ログメッセージの定義
│   │
│   ├── entities/        # キャラクター・アイテムのクラス
│   │   ├── player.js        # プレイヤークラス
│   │   ├── enemy.js         # 敵クラス
│   │   ├── item.js          # アイテムクラス（Weapon・Shield・Fude等）
│   │   ├── shopkeeper.js    # 店主クラス
│   │   ├── guard_dog.js     # 番犬クラス
│   │   └── villager.js      # 村人クラス
│   │
│   ├── actions/         # プレイヤーの行動処理
│   │   ├── move-action.js       # 移動
│   │   ├── dash-action.js       # ダッシュ
│   │   ├── attack-action.js     # 攻撃
│   │   ├── pickup-action.js     # アイテム拾得
│   │   ├── fire-action.js       # 筆の発射
│   │   ├── throw-action.js      # 投擲
│   │   └── dungeon-actions.js   # ダンジョン固有の行動
│   │
│   ├── systems/         # 各種システム
│   │   ├── menu-system.js       # メニューUI・操作
│   │   ├── kotonoha-system.js   # コトノハ管理
│   │   ├── effect-system.js     # アイテム効果の適用
│   │   ├── combat-effect-system.js # 戦闘エフェクト
│   │   ├── spawn-system.js      # アイテム・敵の出現
│   │   ├── shop-system.js       # ショップ処理
│   │   ├── scent-system.js      # 匂いシステム
│   │   ├── ink-manager.js       # 墨汁管理
│   │   ├── erosion-manager.js   # 侵食（ターンクロック）
│   │   ├── floor-effect-manager.js # フロア効果
│   │   ├── targeting-system.js  # 筆のターゲット選択
│   │   ├── turn-manager.js      # ターン管理・行動順
│   │   ├── warehouse-system.js  # 倉庫システム
│   │   ├── skill-manager.js     # スキル（将来用）
│   │   ├── story-manager.js     # ストーリー管理
│   │   ├── event-window-system.js # イベントウィンドウ
│   │   └── fov.js               # 視野（Field of View）計算
│   │
│   ├── world/           # マップ生成
│   │   ├── dungeon.js    # ダンジョン生成
│   │   ├── village.js    # 村（拠点）
│   │   ├── room.js       # 部屋クラス
│   │   ├── corridor.js   # 通路クラス
│   │   └── tile.js       # タイルクラス
│   │
│   ├── items/           # アイテム操作
│   │   ├── item-sort.js   # ソート
│   │   └── trap.js        # 罠アイテム
│   │
│   └── debug/
│       └── sanity-check.js  # デバッグ用
│
├── docs/                # 設計ドキュメント（Markdown・CSV）
│   ├── ゲームシステム概要.txt       # ★最重要。ゲームの仕様書
│   ├── アイテムシート_武器.csv      # 武器の設計案一覧
│   ├── アイテムシート_盾.csv        # 盾の設計案一覧
│   ├── アイテムシート_筆.csv        # 筆の設計案一覧
│   ├── アイテムシート_消耗品.csv    # 消耗品の設計案一覧
│   ├── アイテムシート_書.csv        # 書の設計案一覧
│   ├── アイテムシート_白神コトノハ.csv # 白神コトノハの設計シート
│   ├── コトノハ図鑑シート.csv        # コトノハ全種一覧
│   ├── 状態異常シート.csv            # 状態異常の設計案一覧
│   └── アイテム追加シート.md         # 自然言語でのアイテム追加用メモ
│
└── tests/               # テストスクリプト（Node.jsで実行）
```

---

## 新しいアイテムを追加する手順

### 1. `js/data/item-master.js` にアイテム定義を追加

```js
// 武器の例
'my_new_weapon': {
    name: '新しい武器',
    type: 'weapon',          // 'weapon' | 'shield' | 'fude' | 'armor' | 'potion' | 'book'
    equipSlot: 'weapon',
    buyPrice: 600,
    bonuses: { atk: 3, pleasureAtk: 0 },
    maxHitomojiSlots: 3,     // 一文字スロット数
    innateHitomoji: null,    // 先天的な一文字（'痺'・'毒' など）
    kotonohaSlots: [         // コトノハスロット（省略可）
        { type: 'scale' },
        { type: 'nature_front' }
    ],
    specialEffect: null,     // 'paralysis' | 'poison' | 'digging' など
    effectChance: 0,
    symbol: ')',
    color: '#aaaaaa'
}
```

### 2. `js/data/spawn-tables.js` に出現テーブルを追加

```js
// 対応するカテゴリの subTables に追加
weapon: [
    { id: 'my_new_weapon', weight: 10 },  // weightが高いほど出やすい
    ...
]
```

### 3. その他（カテゴリによって必要なもの）

| カテゴリ | 追加作業 |
|---|---|
| 武器・盾・筆・指輪 | 上記2ステップのみ |
| 消耗品（新効果） | `effect-system.js` にケースを追加 |
| 書（新UI） | `game.js` に処理を追加・必要なら新UIを作成 |

---

## 新しいコトノハを追加する手順

### 1. `js/data/kotonoha-master.js` にコトノハ定義を追加

```js
'nature_new': {
    id: 'nature_new',
    type: 'nature',
    conceptName: '概念名',
    front: {
        name: '〇〇な',       // 形容詞（武器名に付く）
        effects: { atk: 3 },  // ボーナス内容
        description: '攻撃力+3'
    },
    back: {
        name: '〇〇すぎる',
        effects: { atk: 5, def: -2 },
        description: '攻撃力+5 だが 防御力-2'
    },
    dropCondition: 'physical' // 'physical' | 'pleasure' | 'any'
}
```

### 2. 白神の書で変換できるようにする場合

`js/data/shirakami-conversion.js` に追加：

```js
export const SHIRAKAMI_CONVERSION_TABLE = {
    'centipede_needle': 'nature_centipede',
    'my_new_item': 'nature_new',   // ← アイテムID: コトノハID
};
```

### 3. コトノハ図鑑シートに追記

`docs/コトノハ図鑑シート.csv` に行を追加（管理用）

---

## 新しい状態異常を追加する手順

### 1. `js/data/status-effects.js` にエントリを追加

```js
export const STATUS_REGISTRY = {
    // 既存...

    burn: {
        id: 'burn',
        name: '火傷',
        defaultDuration: 5,
        color: '#ff4400',

        // 毎ターン開始時に処理
        onTurnStart: (entity, game) => {
            const dmg = Math.floor(entity.maxHp / 10);
            entity.hp -= dmg;  // 防御無視ダメージ
            return {
                canAct: true,
                message: entity.isPlayer
                    ? `火傷で${dmg}ダメージ！`
                    : `${entity.name}は火傷で${dmg}ダメージ！`
            };
        },

        onRemove: (entity, game) => {
            game.log(entity.isPlayer ? '火傷が治った。' : `${entity.name}の火傷が治った。`);
        }
    }
};
```

### 2. 状態異常を付与する処理は `effect-system.js` の `applyStatus()` が担う

アイテムや武器の `effect` フィールドに以下の形式で記述すれば自動適用されます：

```js
effect: { type: 'status', id: 'burn', duration: 5 }
```

### 3. 付与元になるアイテム・筆の定義に `effect` フィールドを追加

---

## 状態異常フック一覧（`status-effects.js` で定義可能なもの）

| フック名 | タイミング | 戻り値 |
|---|---|---|
| `onTurnStart(entity, game)` | ターン開始時 | `{ canAct: bool, message: string }` |
| `onTakeDamage(entity, amount, source, game)` | ダメージを受けた時 | なし |
| `modifyStat(stat, value, entity)` | ステータス計算時 | 修正後の値 |
| `onRemove(entity, game)` | 状態が解除された時 | なし |
| `getDisplayName(entity, statusData)` | UI表示時 | 表示文字列 |

---

## アイテム設計シート（CSVファイル）の使い方

`docs/` フォルダにある CSV ファイルは **Google スプレッドシート**（無料）で開けます。

1. [sheets.google.com](https://sheets.google.com) を開く
2. 「ファイル → インポート → アップロード」でCSVを選択
3. 編集後「ファイル → ダウンロード → CSV」で保存してから実装依頼

AIに実装を依頼する場合は「`docs/アイテムシート_武器.csv` を読んで実装して」のように伝えてください。

| ファイル | 内容 |
|---|---|
| `アイテムシート_武器.csv` | 武器の設計案20件 |
| `アイテムシート_盾.csv` | 盾の設計案20件 |
| `アイテムシート_筆.csv` | 筆の設計案20件 |
| `アイテムシート_消耗品.csv` | 消耗品の設計案20件 |
| `アイテムシート_書.csv` | 書の設計案 |
| `アイテムシート_白神コトノハ.csv` | 白神コトノハの設計シート |
| `コトノハ図鑑シート.csv` | コトノハ全種一覧（図鑑用） |
| `状態異常シート.csv` | 状態異常の設計案33件 |

---

## 実装済みの主なシステム

| システム | ファイル | 状態 |
|---|---|---|
| ダンジョン生成 | `world/dungeon.js` | ✅ 完成 |
| 村（拠点） | `world/village.js` | ✅ 完成 |
| ターン制行動 | `systems/turn-manager.js` | ✅ 完成 |
| プレイヤー移動・ダッシュ | `actions/move-action.js`, `dash-action.js` | ✅ 完成 |
| 通常攻撃・快楽攻撃 | `actions/attack-action.js` | ✅ 完成 |
| 一文字（ヒトモジ）システム | `data/item-master.js` + 戦闘処理 | ✅ 完成 |
| コトノハシステム（表・裏） | `systems/kotonoha-system.js` | ✅ 完成 |
| 白神の書（コトノハ変換） | `core/game-shirakami.js` | ✅ 完成（変換先は百足針のみ） |
| 転写の書 | `core/game-transfer.js` | ✅ 完成 |
| 筆（遠距離攻撃） | `actions/fire-action.js` | ✅ 完成 |
| 匂いシステム | `systems/scent-system.js` | ✅ 完成 |
| ショップ・泥棒 | `systems/shop-system.js` | ✅ 完成 |
| 倉庫 | `systems/warehouse-system.js` | ✅ 完成 |
| セーブ・ロード | `core/save-manager.js` | ✅ 完成 |
| 状態異常（麻痺・毒） | `data/status-effects.js` | ✅ 完成（睡眠はプレースホルダー） |
| アイテムソート | `items/item-sort.js` | ✅ 完成 |
| ターンクロック（侵食） | `systems/erosion-manager.js` | ✅ 完成 |
| 壁掘り | `actions/attack-action.js` + `world/dungeon.js` | ✅ 完成 |
| 盾スロット | `entities/player.js` | ✅ 追加済み（盾3種定義あり） |

---

## 未実装・途中のシステム

| システム | 状態 | メモ |
|---|---|---|
| アイテム詳細表示（一文字・コトノハ確認） | 未実装 | 案A〜Cあり（`README_GAME.md` 参照） |
| アイテムのレア度（A〜C）実装 | CSVのみ | `item-master.js` に `rarity` フィールド追加が必要 |
| 追加の状態異常（火傷・氷結など） | 設計のみ | `docs/状態異常シート.csv` に33種の案あり |
| コトノハ図鑑画面（ポケモン図鑑的なUI） | 未実装 | `docs/コトノハ図鑑シート.csv` に設計あり |
| 白神コトノハの追加（百足針以外） | 設計のみ | `docs/アイテムシート_白神コトノハ.csv` を参照 |
| アイテム大量追加（武器・盾・筆等） | 設計のみ | 各CSVに20件ずつの案あり |
| 睡眠状態異常の実装 | プレースホルダーのみ | `status-effects.js` にエントリはあるが処理なし |
| 新書アイテム（浄化・鑑定・呪咀） | 設計のみ | 新UIが必要 |
| アイテムのレア度による演出（色変化など） | 未実装 | — |

---

## よくある作業パターン

### アイテムを追加したい
1. `docs/` のCSVに記入（Googleスプレッドシートで編集可）
2. AIに「`docs/アイテムシート_○○.csv` を読んで `item-master.js` と `spawn-tables.js` に実装して」と依頼

### バグを直したい
- エラーログをそのままAIに貼り付けて「直して」と依頼
- `tests/` フォルダにテストスクリプトがいくつかあります（`node tests/xxx.js` で実行）

### ゲームのバランスを変えたい
- `js/data/item-master.js` の `bonuses`・`buyPrice`・`effectChance` を直接書き換え
- `js/data/enemy-master.js` の敵のHP・攻撃力を書き換え

### ビルドしてEXEを作りたい
```bash
build.bat をダブルクリック
# → dist/ フォルダに harukaze-no-nazuna.exe が生成される
```

---

## 注意事項

- **ES Modules を使用**しているため、ブラウザで `index.html` を直接開いても動きません。必ず Electron 経由（`npm start`）で起動してください
- `localStorage` にセーブデータが残っていると古い状態で起動します。開発中にデータをリセットしたい場合はブラウザのDevToolsで削除してください（Electronの場合は `Ctrl+Shift+I` でDevToolsを開く）
- `dist/win-unpacked/` フォルダは Git 管理外です（`.gitignore` で除外済み）

---

*このドキュメントは制作中断時点（2026年11月）のものです。*
