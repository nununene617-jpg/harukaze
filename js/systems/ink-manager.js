
/**
 * InkManager
 * 墨汁（Bokuju）の管理システム
 * 消費、回復、淫汁（快楽値）による代用ロジックを担当
 */
export class InkManager {
    /**
     * 墨汁の最大値
     */
    static MAX_INK = 100;

    /**
     * 墨汁消費コストのデフォルト値
     */
    static COSTS = {
        SCALE_VERY: 30,     // 規模『とても』
        SCALE_SLIGHTLY: 10, // 規模『少し』
        NATURE: 20,         // 性質系
        DEFAULT: 15         // その他
    };

    /**
     * 墨汁の消費コストを計算するヘルパー
     * @param {Object|string} kotonoha - コトノハオブジェクトまたはID
     * @returns {number} コスト
     */
    static getCost(kotonoha) {
        if (typeof kotonoha === 'string') return this.COSTS.DEFAULT;

        if (kotonoha.id === 'scale_very') return this.COSTS.SCALE_VERY;
        if (kotonoha.id === 'scale_slightly') return this.COSTS.SCALE_SLIGHTLY;
        if (kotonoha.type === 'nature') return this.COSTS.NATURE;

        return this.COSTS.DEFAULT;
    }

    /**
     * 墨汁消費の予測（セーフティロックチェック用）
     * @param {Player} player 
     * @param {number} amount 
     * @returns {Object} 予測結果
     */
    static predictConsumption(player, amount) {
        if (!player) return { possible: false, reason: 'no_player' };

        // 1. 墨汁が足りる場合 -> 安全
        if (player.currentInk >= amount) {
            return {
                possible: true,
                type: 'ink',
                newPleasure: player.pleasure,
                message: `墨汁: ${amount}`
            };
        }

        // 2. 墨汁が足りない場合 -> 淫汁代用
        const deficit = amount - player.currentInk;
        const pleasureRiskMultiplier = 1.5;
        const pleasureIncrease = Math.floor(deficit * pleasureRiskMultiplier);
        const currentPleasure = player.pleasure;
        const newPleasure = currentPleasure + pleasureIncrease;

        // セーフティロック: 自発的行動で100%以上になる場合は禁止
        if (newPleasure >= 100) {
            return {
                possible: false,
                type: 'injiru',
                newPleasure: newPleasure,
                reason: 'limit_reached',
                message: `理性が持たない (予測: ${Math.floor(newPleasure)}%)`
            };
        }

        return {
            possible: true,
            type: 'injiru',
            newPleasure: newPleasure,
            message: `墨汁不足...淫汁代用 (快楽+${pleasureIncrease})`
        };
    }

    /**
     * 墨汁を消費する
     * 足りない場合は「淫汁（快楽値）」で代用する
     * ※セーフティロック: 淫汁代用により絶頂(100%)する場合は失敗する
     * @param {Player} player - プレイヤーエンティティ
     * @param {number} amount - 消費量
     * @returns {Object} 結果 { success: boolean, isUsingInjiru: boolean, message: string }
     */
    static consume(player, amount) {
        if (!player) return { success: false, isUsingInjiru: false, message: 'プレイヤーが見つかりません' };

        // 予測を実行
        const prediction = this.predictConsumption(player, amount);

        // 実行不可能（セーフティロック発動など）
        if (!prediction.possible) {
            if (prediction.reason === 'limit_reached') {
                return {
                    success: false,
                    isUsingInjiru: true,
                    message: "これ以上は理性を保てない！行動を中断した。"
                };
            }
            return { success: false, message: "実行できません。" };
        }

        // 実行可能: 消費処理
        if (prediction.type === 'ink') {
            player.currentInk -= amount;
            return {
                success: true,
                isUsingInjiru: false,
                message: `墨汁を${amount}消費した。(残: ${player.currentInk})`
            };
        } else {
            // 淫汁代用
            const deficit = amount - player.currentInk;
            const pleasureRiskMultiplier = 1.5;
            const pleasureDamage = Math.floor(deficit * pleasureRiskMultiplier);

            // 残っている墨汁は全て使い切る
            player.currentInk = 0;

            // 快楽値を増加させる
            // predictでチェック済みなので100には到達しないはずだが、increasePleasureを呼ぶ
            player.increasePleasure(pleasureDamage, null);

            return {
                success: true,
                isUsingInjiru: true,
                message: prediction.message
            };
        }
    }

    /**
     * @deprecated Enemy kill rewards are now handled in AttackAction via Player.getKillRewards
     * 敵撃破時の墨汁回復
     * @param {Player} player 
     */
    static onEnemyKilled(player) {
        if (!player) return;

        const recoverAmount = 5;
        const oldInk = player.currentInk;
        player.currentInk = Math.min(this.MAX_INK, player.currentInk + recoverAmount);

        // 回復した場合のみログ出力（戦闘ログが流れるので控えめにするか検討）
        // return `墨汁を${player.currentInk - oldInk}回収した。`;
    }

    /**
     * 絶頂時の処理（墨汁全回復）
     * @param {Player} player 
     */
    static onClimax(player) {
        if (!player) return;

        player.currentInk = this.MAX_INK;
        // メッセージは呼び出し元で処理することを想定
    }
}
