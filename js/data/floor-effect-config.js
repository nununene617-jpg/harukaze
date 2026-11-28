/**
 * floor-effect-config.js
 *
 * フロア効果（Floor Effect）の定義データ。
 *
 * 【設計方針】
 * - このファイルはデータのみを持ち、ロジックを一切含まない。
 * - 新しいフロア効果を追加する場合は、このファイルにエントリを追加するだけでよい。
 * - ロジックとデータの分離により、game.js の肥大化を防ぐ。
 *
 * 【エントリの構造】
 * {
 *   name: string             - 効果の表示名
 *   description: string      - 効果の説明文（メニュー等で利用予定）
 *   params: {
 *     pleasureMultiplier?: number  - 快楽値の計算倍率（例: 1.5 = 1.5倍）
 *     // 将来のパラメータもここに追加できる
 *   },
 *   logOnActivate: string|null   - 発動時にゲームログへ出力するメッセージ（null なら出力しない）
 *   logOnDeactivate: string|null - 解除時にゲームログへ出力するメッセージ（null なら出力しない）
 * }
 */
export const FLOOR_EFFECTS = {

    /**
     * 快楽値上昇フロア
     * プレイヤー・敵ともに快楽値の計算が 1.5倍 になる。
     */
    pleasure_boost: {
        name: '快楽値上昇フロア',
        description: 'このフロアでは、プレイヤー・魔物ともに快楽値の変動が1.5倍になる。',
        params: {
            pleasureMultiplier: 1.5,
        },
        logOnActivate: '【フロア効果】妖艶な気配が立ちこめている...　快楽に抗え！',
        logOnDeactivate: null, // 通常はフロア遷移で自動解除されるため、解除メッセージは不要
    },

    // -----------------------------------------------------------------------
    // 夢現の侵蝕（Dream/Reality Erosion）段階効果
    // ErosionManager によって自動的に発動・解除される。
    // 手動の activate() は不要。
    // -----------------------------------------------------------------------

    /**
     * 侵蝕一段階（侵蝕度 100% 以上）
     * 敵の快楽攻撃ダメージが 1.5倍 になる。
     */
    erosion_stage1: {
        name: '夢現の侵蝕・一段階',
        description: '夢と現実が混ざり始めた。敵の快楽攻撃が1.5倍になる。',
        params: {
            enemyPleasureMultiplier: 1.5, // 敵→プレイヤーへの快楽ダメージ倍率
        },
        logOnActivate: '【夢現の侵蝕・一段階】現実の輪郭がぼやけ始めた...　体が疼く。',
        logOnDeactivate: null,
    },

    /**
     * 侵蝕二段階（侵蝕度 150% 以上）
     * 敵の快楽攻撃ダメージが 2.0倍 になる。
     */
    erosion_stage2: {
        name: '夢現の侵蝕・二段階',
        description: '夢と現実の境界が崩れてきた。敵の快楽攻撃が2.0倍になる。',
        params: {
            enemyPleasureMultiplier: 2.0,
        },
        logOnActivate: '【夢現の侵蝕・二段階】夢が現実を浸食している...　早く進め！',
        logOnDeactivate: null,
    },

    /**
     * 侵蝕三段階（侵蝕度 200% 以上）
     * 敵の快楽攻撃ダメージが 5.0倍 になる。
     */
    erosion_stage3: {
        name: '夢現の侵蝕・三段階',
        description: '夢と現実が完全に混濁した。敵の快楽攻撃が5.0倍になる。',
        params: {
            enemyPleasureMultiplier: 5.0,
        },
        logOnActivate: '【夢現の侵蝕・三段階】もはや夢の中だ...　快楽に飲み込まれるな！',
        logOnDeactivate: null,
    },

    // -----------------------------------------------------------------------
    // 将来の効果例（コメントアウト中）
    // -----------------------------------------------------------------------

    // /**
    //  * HP再生フロア
    //  * 毎ターン、プレイヤーのHPが少量回復する。
    //  */
    // hp_regen: {
    //     name: 'HP再生フロア',
    //     description: 'このフロアでは、毎ターンHPが1回復する。',
    //     params: {
    //         hpRegenPerTurn: 1,
    //     },
    //     logOnActivate: '【フロア効果】癒しの力が満ちている...',
    //     logOnDeactivate: null,
    // },

    // /**
    //  * 高感度フロア
    //  * 快楽倍率がさらに高い（pleasure_boost と重複適用可能な設計）
    //  */
    // high_sensitivity: {
    //     name: '高感度フロア',
    //     description: 'このフロアでは、快楽値の変動が2倍になる。',
    //     params: {
    //         pleasureMultiplier: 2.0,
    //     },
    //     logOnActivate: '【フロア効果】全身の感度が上昇している！',
    //     logOnDeactivate: null,
    // },
};
