/**
 * erosion-manager.js
 *
 * 「夢現の侵蝕（Dream/Reality Erosion）」システムの管理クラス。
 * フロアに長く滞在するほど侵蝕度（Erosion Rate）が蓄積し、
 * 閾値を超えると FloorEffectManager 経由で段階的な悪化効果が発動する。
 *
 * 【設計方針】
 * - 段階定義は STAGES 配列（データ）で管理し、ロジックに IF の連鎖を持たない。
 * - 増加量は getIncreasePerTick() に集約し、将来の装備・アイテム補正に対応できる。
 * - game.js の肥大化を防ぐため、すべての侵蝕ロジックはこのクラスに閉じている。
 *
 * 【外部からの使い方】
 *   // ターン終了時（turn-manager.js から呼ばれる）
 *   game.erosionManager.tick(game);
 *
 *   // フロア遷移時（game.js から呼ばれる）
 *   game.erosionManager.reset(game);
 *
 *   // UI 表示用
 *   game.erosionManager.getPercentage(); // => 0 〜 200+
 */
export class ErosionManager {
    /**
     * 段階定義（データ駆動）。
     * threshold（%）の高い順に並べておくこと（_evaluateStage が逆順スキャンするため）。
     */
    static STAGES = [
        { threshold: 200, id: 'erosion_stage3' },
        { threshold: 150, id: 'erosion_stage2' },
        { threshold: 100, id: 'erosion_stage1' },
    ];

    /**
     * @param {Object} game - Game インスタンス
     */
    constructor(game) {
        this.game = game;

        /** @type {number} 現在の侵蝕度（0.0 〜 200.0+）単位: % */
        this.erosionRate = 0.0;

        /** @type {number} このフロアの経過ターン数 */
        this.turnsOnFloor = 0;

        /** @type {string|null} 現在発動中のステージID（null = 侵蝕なし）*/
        this.currentStage = null;
    }

    // =========================================================================
    // メイン処理
    // =========================================================================

    /**
     * 1ターン分の侵蝕処理。turn-manager.js の endPlayerTurn() から呼ばれる。
     * @param {Object} game - Game インスタンス
     */
    tick(game) {
        this.turnsOnFloor++;

        const increase = this.getIncreasePerTick();
        if (increase > 0) {
            this.erosionRate += increase;
            console.log(`[ErosionManager] ターン${this.turnsOnFloor}: 侵蝕度 ${this.erosionRate.toFixed(1)}%`);
        }

        this._evaluateStage(game);
        this.onErosionUpdate(this.erosionRate);
    }

    /**
     * フロア遷移時に侵蝕度・ターン数・ステージをすべてリセットする。
     * game.js の enterDungeon() / descendStairs() から呼ばれる。
     * @param {Object} game - Game インスタンス
     */
    reset(game) {
        if (this.currentStage && game.floorEffectManager) {
            game.floorEffectManager.deactivate(this.currentStage);
        }
        this.erosionRate = 0.0;
        this.turnsOnFloor = 0;
        this.currentStage = null;
        console.log('[ErosionManager] リセット: 侵蝕度 0%');
    }

    // =========================================================================
    // 計算メソッド（ソフトコード化）
    // =========================================================================

    /**
     * 1ターンあたりの侵蝕増加量を返す。
     * 基本: 3ターンに 1% ずつ増加（= ターンごとに 1/3 %）
     *
     * 将来の拡張ポイント:
     *   - プレイヤーの装備やスキルによる増加量の補正
     *   - 特定フロア効果による増加速度の変動
     *   - 例: return (1 / 3) * game.player.erosionModifier;
     *
     * @returns {number} 増加量（%）
     */
    getIncreasePerTick() {
        const BASE_TICKS_PER_PERCENT = 3; // 3ターンで1%増加
        return 1 / BASE_TICKS_PER_PERCENT;
    }

    // =========================================================================
    // 段階遷移ロジック
    // =========================================================================

    /**
     * STAGES を走査して現在の侵蝕度に応じた段階を決定し、
     * FloorEffectManager に発動・解除を指示する。
     * ハードコーディングのIF連鎖なし — STAGES データを参照するだけ。
     * @param {Object} game - Game インスタンス
     */
    _evaluateStage(game) {
        if (!game.floorEffectManager) return;

        // STAGES は threshold 降順。最初に条件を満たすものが「適用すべきステージ」
        let targetStage = null;
        for (const stage of ErosionManager.STAGES) {
            if (this.erosionRate >= stage.threshold) {
                targetStage = stage.id;
                break;
            }
        }

        // 変化がなければ何もしない
        if (targetStage === this.currentStage) return;

        // 旧ステージを解除
        if (this.currentStage) {
            game.floorEffectManager.deactivate(this.currentStage);
        }

        // 新ステージを発動
        if (targetStage) {
            game.floorEffectManager.activate(targetStage);
        }

        this.currentStage = targetStage;
    }

    // =========================================================================
    // UI / 外部クエリ
    // =========================================================================

    /**
     * 現在の侵蝕度を返す（UI 表示用）。
     * @returns {number} 0.0 〜 200.0+ の侵蝕度（%）
     */
    getPercentage() {
        return this.erosionRate;
    }

    /**
     * 現在発動中のステージ名を返す（UI 表示用）。
     * @returns {string} ステージ名（発動中なら '侵蝕一段階' など、なければ '正常'）
     */
    getStageName() {
        if (!this.currentStage) return '正常';
        const FLOOR_EFFECTS = this.game.floorEffectManager
            ? null // FloorEffectManager 経由は不要、直接インポートで OK
            : null;

        const stageNames = {
            erosion_stage1: '侵蝕一段階',
            erosion_stage2: '侵蝕二段階',
            erosion_stage3: '侵蝕三段階',
        };
        return stageNames[this.currentStage] ?? this.currentStage;
    }

    /**
     * 侵蝕度が変化した際に呼ばれる UI 更新スタブ。
     * 将来的にここに HUD 更新やアニメーション発火のロジックを追加する。
     * @param {number} percentage - 現在の侵蝕度（%）
     */
    onErosionUpdate(percentage) {
        // UI実装は別途対応予定。
        // 例: this.game.renderer.updateErosionHUD(percentage);
        // 例: this.game.renderer.invalidate();
    }

    // =========================================================================
    // セーブ / ロード
    // =========================================================================

    /**
     * セーブ用のシリアライズデータを返す。
     * @returns {{ erosionRate: number, turnsOnFloor: number, currentStage: string|null }}
     */
    serialize() {
        return {
            erosionRate: this.erosionRate,
            turnsOnFloor: this.turnsOnFloor,
            currentStage: this.currentStage,
        };
    }

    /**
     * ロード時にセーブデータから状態を復元する。
     * @param {{ erosionRate?: number, turnsOnFloor?: number, currentStage?: string|null }} data
     */
    deserialize(data) {
        if (!data) return;
        this.erosionRate = data.erosionRate ?? 0;
        this.turnsOnFloor = data.turnsOnFloor ?? 0;
        this.currentStage = data.currentStage ?? null;
        console.log(`[ErosionManager] ロード完了: 侵蝕度=${this.erosionRate.toFixed(1)}%, ステージ=${this.currentStage ?? 'なし'}`);
    }
}
