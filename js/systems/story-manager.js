import { STORY_PHASES, STORY_EVENTS } from '../data/story-config.js';

/**
 * StoryManager
 *
 * ストーリーのフラグ管理・フェーズ管理・イベントトリガーを担うクラス。
 *
 * 【設計方針】
 * - game.js など外部システムは「事実（イベント）」を notify() で通知するだけでよい。
 * - どのストーリーイベントを発火するかの判断はこのクラスが行う。
 * - シナリオデータは story-config.js に集約されており、このクラスはロジックのみを持つ。
 *
 * 【外部からの使い方】
 *   game.storyManager.notify('FLOOR_REACHED', { floor: 5 });
 *   game.storyManager.notify('BOSS_DEFEATED', { bossId: 'BOSS_ACT1' });
 *   game.storyManager.hasFlag('ACT1_STARTED'); // => boolean
 */
export class StoryManager {
    /**
     * @param {Object} game - Game インスタンス（EventWindowSystem へのアクセスに使用）
     */
    constructor(game) {
        this.game = game;

        /** @type {Set<string>} セットされているフラグ一覧 */
        this.flags = new Set();

        /** @type {string} 現在のフェーズID（STORY_PHASES のキー） */
        this.currentPhase = 'PROLOGUE';

        /** @type {Set<string>} 一度だけ発火するイベントの発火済みID集合 */
        this.firedEvents = new Set();
    }

    // =========================================================================
    // 外部インターフェース
    // =========================================================================

    /**
     * ゲーム内の「事実」を通知し、対応するストーリーイベントを評価・発火する。
     * これが唯一の外部呼び出し口。
     *
     * @param {'DUNGEON_ENTERED'|'FLOOR_REACHED'|'BOSS_DEFEATED'|'PLAYER_DIED'|string} type
     * @param {Object} [payload={}] - イベントに付随するデータ（例: { floor: 5 }, { bossId: 'BOSS_ACT1' }）
     */
    notify(type, payload = {}) {
        this._evaluateEvents(type, payload);
    }

    /**
     * フラグをセットする。
     * @param {string} flag
     */
    setFlag(flag) {
        this.flags.add(flag);
        console.log(`[StoryManager] フラグセット: ${flag}`);
    }

    /**
     * フラグが立っているか確認する。
     * @param {string} flag
     * @returns {boolean}
     */
    hasFlag(flag) {
        return this.flags.has(flag);
    }

    /**
     * 現在のフェーズIDを返す。
     * @returns {string}
     */
    getPhase() {
        return this.currentPhase;
    }

    // =========================================================================
    // 内部ロジック
    // =========================================================================

    /**
     * 通知タイプに一致するイベントを STORY_EVENTS から探し、条件を満たすものを発火する。
     * @param {string} type
     * @param {Object} payload
     */
    _evaluateEvents(type, payload) {
        for (const event of STORY_EVENTS) {
            if (event.trigger !== type) continue;
            if (!this._canFireEvent(event, payload)) continue;
            this._fireEvent(event);
        }
    }

    /**
     * イベントが発火可能かどうかを判定する。
     * @param {import('../data/story-config.js').StoryEvent} event
     * @param {Object} payload
     * @returns {boolean}
     */
    _canFireEvent(event, payload) {
        // once フラグ：発火済みなら除外
        const isOnce = event.once !== false; // デフォルト true
        if (isOnce && this.firedEvents.has(event.id)) return false;

        const cond = event.condition || {};

        // フロア条件（完全一致）
        if (cond.floor !== undefined && payload.floor !== cond.floor) return false;

        // ボスID条件
        if (cond.bossId !== undefined && payload.bossId !== cond.bossId) return false;

        // 必要フラグ（AND条件）
        if (cond.reqFlags && cond.reqFlags.length > 0) {
            for (const flag of cond.reqFlags) {
                if (!this.flags.has(flag)) return false;
            }
        }

        return true;
    }

    /**
     * イベントを発火する：フラグセット → ダイアログ表示 → フェーズ再評価。
     * @param {import('../data/story-config.js').StoryEvent} event
     */
    _fireEvent(event) {
        console.log(`[StoryManager] イベント発火: ${event.id}`);

        // once なら発火済みとして登録
        if (event.once !== false) {
            this.firedEvents.add(event.id);
        }

        // フラグをセット
        for (const flag of (event.flags || [])) {
            this.setFlag(flag);
        }

        // ダイアログ表示（EventWindowSystem を再利用）
        if (event.dialogue && this.game.eventWindowSystem) {
            this.game.eventWindowSystem.showDialogue(
                event.dialogue.speaker,
                event.dialogue.lines,
                () => this.game.eventWindowSystem.closeEventWindow()
            );
        }

        // フェーズ再評価
        this._evaluatePhase();

        console.log(`[StoryManager] 現在フェーズ: ${this.currentPhase}`);
    }

    /**
     * STORY_PHASES を走査し、すべての reqFlags が立っているフェーズの中で
     * 最も reqFlags が多いもの（＝最も進んでいるフェーズ）を現在フェーズとして設定する。
     */
    _evaluatePhase() {
        let bestPhase = 'PROLOGUE';
        let bestCount = -1;

        for (const phase of Object.values(STORY_PHASES)) {
            const allFlagsSet = phase.reqFlags.every(f => this.flags.has(f));
            if (allFlagsSet && phase.reqFlags.length > bestCount) {
                bestPhase = phase.id;
                bestCount = phase.reqFlags.length;
            }
        }

        if (this.currentPhase !== bestPhase) {
            console.log(`[StoryManager] フェーズ移行: ${this.currentPhase} → ${bestPhase}`);
            this.currentPhase = bestPhase;
        }
    }

    // =========================================================================
    // セーブ / ロード
    // =========================================================================

    /**
     * セーブ用のシリアライズデータを返す。
     * @returns {{ flags: string[], currentPhase: string, firedEvents: string[] }}
     */
    serialize() {
        return {
            flags: [...this.flags],
            currentPhase: this.currentPhase,
            firedEvents: [...this.firedEvents],
        };
    }

    /**
     * ロード時にセーブデータから状態を復元する。
     * @param {{ flags?: string[], currentPhase?: string, firedEvents?: string[] }} data
     */
    deserialize(data) {
        if (!data) return;
        this.flags = new Set(data.flags || []);
        this.currentPhase = data.currentPhase || 'PROLOGUE';
        this.firedEvents = new Set(data.firedEvents || []);
        console.log(`[StoryManager] ロード完了: フェーズ=${this.currentPhase}, フラグ数=${this.flags.size}`);
    }
}
