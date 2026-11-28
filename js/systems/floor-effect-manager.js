import { FLOOR_EFFECTS } from '../data/floor-effect-config.js';

/**
 * FloorEffectManager
 *
 * フロア効果（Floor Effect）の発動・解除・参照を一元管理するクラス。
 * game.js にインスタンスとして保持され、`game.floorEffectManager` でアクセスする。
 *
 * 【設計方針】
 * - 効果の定義（データ）は floor-effect-config.js に分離しており、このクラスはロジックのみを持つ。
 * - 効果の判定はすべて activeEffects（Setによる管理）で行い、IF文の連鎖を排除している。
 * - 外部システムは `activate(id)` / `deactivate(id)` で動的に効果を付与・解除できる。
 * - 快楽倍率等のパラメータ取得は `getPleasureMultiplier()` 等の専用メソッドで行う。
 *   複数の效果が重複した場合は乗算で合成される（拡張性を考慮した設計）。
 *
 * 【外部からの使い方（例）】
 *   // アイテム使用時など
 *   game.floorEffectManager.activate('pleasure_boost');
 *
 *   // 快楽ダメージ計算時
 *   const mult = game.floorEffectManager.getPleasureMultiplier();
 *   const finalPleasure = basePleasure * mult;
 *
 *   // フロア遷移時（game.js が呼び出す）
 *   game.floorEffectManager.deactivateAll();
 */
export class FloorEffectManager {
    /**
     * @param {Object} game - Game インスタンス（ログ出力に使用）
     */
    constructor(game) {
        this.game = game;

        /** @type {Set<string>} 現在発動中の効果ID集合 */
        this.activeEffects = new Set();
    }

    // =========================================================================
    // 外部インターフェース
    // =========================================================================

    /**
     * フロア効果を発動する。
     * すでに発動中の場合は無視する。
     * @param {string} effectId - FLOOR_EFFECTS のキー（例: 'pleasure_boost'）
     */
    activate(effectId) {
        const def = FLOOR_EFFECTS[effectId];
        if (!def) {
            console.warn(`[FloorEffectManager] 未定義の効果ID: "${effectId}"`);
            return;
        }

        if (this.activeEffects.has(effectId)) {
            console.log(`[FloorEffectManager] 効果 "${effectId}" はすでに発動中`);
            return;
        }

        this.activeEffects.add(effectId);
        console.log(`[FloorEffectManager] 効果発動: ${def.name} (${effectId})`);

        if (def.logOnActivate && this.game.log) {
            this.game.log(def.logOnActivate);
        }
    }

    /**
     * フロア効果を解除する。
     * @param {string} effectId - FLOOR_EFFECTS のキー
     */
    deactivate(effectId) {
        if (!this.activeEffects.has(effectId)) return;

        const def = FLOOR_EFFECTS[effectId];
        this.activeEffects.delete(effectId);
        console.log(`[FloorEffectManager] 効果解除: ${def?.name ?? effectId} (${effectId})`);

        if (def?.logOnDeactivate && this.game.log) {
            this.game.log(def.logOnDeactivate);
        }
    }

    /**
     * 現在有効なすべてのフロア効果を解除する。
     * フロア遷移時に game.js から呼び出す。
     */
    deactivateAll() {
        if (this.activeEffects.size === 0) return;
        console.log(`[FloorEffectManager] 全効果をリセット (${this.activeEffects.size}件)`);
        this.activeEffects.clear();
    }

    /**
     * 指定の効果が現在発動中かどうかを返す。
     * @param {string} effectId
     * @returns {boolean}
     */
    isActive(effectId) {
        return this.activeEffects.has(effectId);
    }

    /**
     * 指定の効果の params から特定のキーの値を取得する。
     * 効果が未定義または発動中でない場合は undefined を返す。
     * @param {string} effectId
     * @param {string} paramKey
     * @returns {any}
     */
    getParam(effectId, paramKey) {
        if (!this.activeEffects.has(effectId)) return undefined;
        return FLOOR_EFFECTS[effectId]?.params?.[paramKey];
    }

    // =========================================================================
    // 合成パラメータ取得メソッド
    // 発動中のすべての効果からパラメータを集計して返す。
    // =========================================================================

    /**
     * 現在有効なすべてのフロア効果の pleasureMultiplier を乗算して返す。
     * 効果が一つもアクティブでない場合は 1.0 を返す（変化なし）。
     *
     * 【例】
     *   pleasure_boost (×1.5) と high_sensitivity (×2.0) が同時発動中
     *   => 1.5 × 2.0 = 3.0 が返る
     *
     * @returns {number} 合成された快楽値倍率
     */
    getPleasureMultiplier() {
        let multiplier = 1.0;
        for (const effectId of this.activeEffects) {
            const def = FLOOR_EFFECTS[effectId];
            if (def?.params?.pleasureMultiplier !== undefined) {
                multiplier *= def.params.pleasureMultiplier;
            }
        }
        return multiplier;
    }

    /**
     * 現在有効なすべてのフロア効果の enemyPleasureMultiplier を乗算して返す。
     * 敵→プレイヤーへの快楽ダメージ倍率として使用する。
     * 効果が一つもアクティブでない場合は 1.0 を返す（変化なし）。
     *
     * @returns {number} 合成された敵快楽ダメージ倍率
     */
    getEnemyPleasureMultiplier() {
        let multiplier = 1.0;
        for (const effectId of this.activeEffects) {
            const def = FLOOR_EFFECTS[effectId];
            if (def?.params?.enemyPleasureMultiplier !== undefined) {
                multiplier *= def.params.enemyPleasureMultiplier;
            }
        }
        return multiplier;
    }

    // =========================================================================
    // セーブ / ロード
    // =========================================================================

    /**
     * セーブ用のシリアライズデータを返す。
     * @returns {{ activeEffects: string[] }}
     */
    serialize() {
        return {
            activeEffects: [...this.activeEffects],
        };
    }

    /**
     * ロード時にセーブデータから状態を復元する。
     * @param {{ activeEffects?: string[] }} data
     */
    deserialize(data) {
        if (!data) return;
        this.activeEffects = new Set(data.activeEffects || []);
        console.log(`[FloorEffectManager] ロード完了: 発動中の効果 ${this.activeEffects.size}件`);
    }
}
