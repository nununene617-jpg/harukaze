
/**
 * Reward Settings
 * 敵撃破時の報酬設定
 */
export const KILL_REWARDS = {
    // 通常撃破（HPを0にして倒す）
    STANDARD: {
        INK: 2,         // 墨汁回復量
        PLEASURE: -5,   // 快楽値減少量（回復）
        SCENT: -1       // 匂い値減少量
    },
    // 快楽撃破（快楽値を100にして絶頂させる、または快楽攻撃で倒す）
    PLEASURE: {
        INK: 5,         // 墨汁回復量
        PLEASURE: 0,    // 快楽値変動なし
        SCENT: 1        // 匂い値増加量
    }
};
