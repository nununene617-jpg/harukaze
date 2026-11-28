/**
 * Story Configuration
 * ストーリー進行フェーズ・フラグ・イベントの定義データ。
 *
 * 【設計方針】
 * - ストーリーに関する全知識はここに集約する。
 * - コード側（StoryManager）にシナリオ固有の if/else を書かない。
 * - シナリオ追加・変更はこのファイルの配列にオブジェクトを足すだけでよい。
 */

// ---------------------------------------------------------------------------
// ストーリーフェーズ定義
// ---------------------------------------------------------------------------
/**
 * @typedef {Object} StoryPhase
 * @property {string}   id       - フェーズの一意識別子
 * @property {string}   label    - デバッグ・ログ用の日本語名
 * @property {string[]} reqFlags - このフェーズに移行するために必要なフラグ（AND条件）
 */

/** @type {Object.<string, StoryPhase>} */
export const STORY_PHASES = {
    PROLOGUE: {
        id: 'PROLOGUE',
        label: 'プロローグ',
        reqFlags: [],
    },
    ACT1: {
        id: 'ACT1',
        label: '第一章',
        reqFlags: ['PROLOGUE_CLEARED'],
    },
    ACT2: {
        id: 'ACT2',
        label: '第二章',
        reqFlags: ['ACT1_BOSS_DEFEATED'],
    },
};

// ---------------------------------------------------------------------------
// ストーリーイベント定義
// ---------------------------------------------------------------------------
/**
 * @typedef {Object} StoryEventCondition
 * @property {number}   [floor]    - 対象フロア番号（完全一致）
 * @property {string}   [bossId]   - 対象ボスID
 * @property {string[]} [reqFlags] - 必要フラグ（AND条件）
 */

/**
 * @typedef {Object} StoryDialogue
 * @property {string}   speaker - 話者名
 * @property {string[]} lines   - セリフ行の配列（EventWindowSystem.showDialogue に渡す）
 */

/**
 * @typedef {Object} StoryEvent
 * @property {string}              id        - イベントの一意識別子
 * @property {string}              trigger   - 発火する通知タイプ（StoryManager.notify() の type に対応）
 * @property {StoryEventCondition} condition - 追加の発火条件
 * @property {string[]}            flags     - 発火後にセットするフラグ一覧
 * @property {StoryDialogue}       [dialogue]- 表示するダイアログ（任意）
 * @property {boolean}             [once]    - true の場合、一度だけ発火する（デフォルト: true）
 */

/**
 * 利用可能な trigger 種別:
 *   'DUNGEON_ENTERED'  - ダンジョンへ入場した（game.js）
 *   'FLOOR_REACHED'    - 階段を降りた（DescendAction）
 *   'BOSS_DEFEATED'    - ボスを撃破した（AttackAction / CombatEffectSystem）
 *   'PLAYER_DIED'      - プレイヤーが死亡した（game.js）
 *
 * ※ 将来的に trigger 種別を増やす場合は StoryManager.notify() の呼び出し元を追加するだけでよい。
 */

/** @type {StoryEvent[]} */
export const STORY_EVENTS = [
    // ------------------------------------------------------------------
    // プロローグ
    // ------------------------------------------------------------------
    {
        id: 'EVT_PROLOGUE_START',
        trigger: 'DUNGEON_ENTERED',
        condition: {
            floor: 1,
            reqFlags: [],
        },
        flags: ['PROLOGUE_STARTED'],
        dialogue: {
            speaker: 'ナズナ',
            lines: [
                'ここが…ダンジョンの入口。',
                'まずは深くに何があるか探索しよう。',
            ],
        },
        once: true,
    },

    // ------------------------------------------------------------------
    // 第一章
    // ------------------------------------------------------------------
    {
        id: 'EVT_ACT1_START',
        trigger: 'FLOOR_REACHED',
        condition: {
            floor: 5,
            reqFlags: ['PROLOGUE_STARTED'],
        },
        flags: ['PROLOGUE_CLEARED', 'ACT1_STARTED'],
        dialogue: {
            speaker: 'ナズナ',
            lines: [
                '5階か…何かが変わった気がする。',
                '先を急がなければ。',
            ],
        },
        once: true,
    },
    {
        id: 'EVT_ACT1_BOSS_DEFEATED',
        trigger: 'BOSS_DEFEATED',
        condition: {
            bossId: 'BOSS_ACT1',
            reqFlags: ['ACT1_STARTED'],
        },
        flags: ['ACT1_BOSS_DEFEATED'],
        dialogue: {
            speaker: 'ナズナ',
            lines: [
                'やった…倒した。',
                'でも、まだ先がある…。',
            ],
        },
        once: true,
    },

    // ------------------------------------------------------------------
    // 第二章（サンプル）
    // ------------------------------------------------------------------
    {
        id: 'EVT_ACT2_START',
        trigger: 'FLOOR_REACHED',
        condition: {
            floor: 10,
            reqFlags: ['ACT1_BOSS_DEFEATED'],
        },
        flags: ['ACT2_STARTED'],
        dialogue: {
            speaker: 'ナズナ',
            lines: [
                '10階…ここから雰囲気が違う。',
                '気を引き締めなければ。',
            ],
        },
        once: true,
    },
];
