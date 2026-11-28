/**
 * コトノハマスターデータ（新構造）
 * 各コトノハは1つの概念で、表効果と裏効果を持つ
 * 
 * type: 'scale' | 'nature'
 * - scale: 規模（倍率のみ）
 * - nature: 性質（表裏の効果を持つ）
 */
export const KOTONOHA_MASTER = {
    // ========================================
    // 規模系（倍率のみ）
    // ========================================
    'scale_very': {
        id: 'scale_very',
        type: 'scale',
        name: 'とても',
        multiplier: 1.5,
        description: '効果が1.5倍になる',
        dropCondition: 'any'
    },
    'scale_slightly': {
        id: 'scale_slightly',
        type: 'scale',
        name: '少し',
        multiplier: 1.2,
        description: '効果が1.2倍になる',
        dropCondition: 'any'
    },

    // ========================================
    // 性質系（表裏の効果を持つ）
    // ========================================

    // 「重さ」の言葉（物理攻撃で倒すとドロップ）
    'nature_heavy': {
        id: 'nature_heavy',
        type: 'nature',
        conceptName: '重さ',

        // 表効果（功のみ）- 上品
        front: {
            name: '重厚な',
            effects: { atk: 3 },
            description: '攻撃力+3'
        },

        // 裏効果（功罪）- ふざけた感じ
        back: {
            name: 'ドッシリ重すぎる',
            effects: { atk: 5, maxHp: -5 },
            description: '攻撃力+5 だが 最大HP-5'
        },

        dropCondition: 'physical'
    },

    // 「鋭さ」の言葉（物理攻撃で倒すとドロップ）
    'nature_sharp': {
        id: 'nature_sharp',
        type: 'nature',
        conceptName: '鋭さ',

        // 表効果（功のみ）- 上品
        front: {
            name: '鋭利な',
            effects: { atk: 3 },
            description: '攻撃力+3'
        },

        // 裏効果（功罪）- 少し危険な感じ
        back: {
            name: '刺さりすぎる',
            effects: { atk: 6, def: -2 },
            description: '攻撃力+6 だが 防御力-2'
        },

        dropCondition: 'physical'
    },

    // 「淫靡」の言葉（快楽攻撃で倒すとドロップ）
    'nature_lewd': {
        id: 'nature_lewd',
        type: 'nature',
        conceptName: '淫靡',

        // 表効果（功のみ）- 上品
        front: {
            name: '淫らな',
            effects: { pleasureAtk: 3 },
            description: '快楽攻撃力+3'
        },

        // 裏効果（功罪）- 堕落した感じ
        back: {
            name: '淫らになってしまう',
            effects: { pleasureAtk: 5, maxHp: -3 },
            description: '快楽攻撃力+5 だが 最大HP-3'
        },

        dropCondition: 'pleasure'
    },

    // 「卑猥」の言葉（快楽攻撃で倒すとドロップ）
    'nature_obscene': {
        id: 'nature_obscene',
        type: 'nature',
        conceptName: '卑猥',

        // 表効果（功のみ）- 上品（相対的に）
        front: {
            name: '艶やかな',
            effects: { pleasureAtk: 4 },
            description: '快楽攻撃力+4'
        },

        // 裏効果（功罪）- 直球でふざけた感じ
        back: {
            name: 'エッチすぎる',
            effects: { pleasureAtk: 7, def: -3 },
            description: '快楽攻撃力+7 だが 防御力-3'
        },

        dropCondition: 'pleasure'
    },

    // 「乱れ打ち」の言葉（物理/快楽両方でドロップ）
    'nature_multihit': {
        id: 'nature_multihit',
        type: 'nature',
        conceptName: '乱れ打ち',

        // 表効果 - 前方3×3範囲からランダム2マス（規模で倍化）に追加攻撃
        front: {
            name: '乱れ打つ',
            effects: {},
            specialEffect: {
                type: 'randomMultiHit',
                rangeWidth: 3,  // 横幅
                rangeHeight: 3, // 縦幅
                baseHits: 2,    // 基本攻撃回数（規模で倍化）
                scaleAffectsHits: true // 規模が回数に影響するか
            },
            description: '前方3×3からランダム2マス（規模で倍化）に追加攻撃'
        },

        // 裏効果 - 3マスに増加するが範囲が3×5に拡大
        back: {
            name: '乱れ打ちまくる',
            effects: {},
            specialEffect: {
                type: 'randomMultiHit',
                rangeWidth: 3,
                rangeHeight: 5, // より広範囲
                baseHits: 3,    // 攻撃回数増加
                scaleAffectsHits: true
            },
            description: '前方3×5からランダム3マス（規模で倍化）に追加攻撃'
        },

        dropCondition: 'any'
    },

    // 「押す力」の言葉 - ノックバック（実用的）
    'nature_knockback': {
        id: 'nature_knockback',
        type: 'nature',
        conceptName: '押す力',

        // 表効果 - 敵を1マス押し出す
        front: {
            name: '押す',
            effects: {},
            specialEffect: {
                type: 'knockback',
                distance: 1,        // 押し出す距離
                scaleAffectsDistance: true // 規模で距離が増加
            },
            description: '攻撃した敵を1マス（規模で倍化）押し出す'
        },

        // 裏効果 - 強く押すが自分も反動で後退
        back: {
            name: '激しく押す',
            effects: {},
            specialEffect: {
                type: 'knockback',
                distance: 2,
                scaleAffectsDistance: true,
                selfRecoil: true    // 自分も反動で後退
            },
            description: '敵を2マス（規模で倍化）押し出すが、自分も1マス後退'
        },

        dropCondition: 'physical'
    },

    // 「引く力」の言葉 - 引き寄せ（実用的）
    'nature_pull': {
        id: 'nature_pull',
        type: 'nature',
        conceptName: '引く力',

        // 表効果 - 前方範囲の敵を1マス引き寄せる
        front: {
            name: '引き寄せる',
            effects: {},
            specialEffect: {
                type: 'pull',
                rangeWidth: 3,
                rangeHeight: 3,
                distance: 1,
                scaleAffectsDistance: true
            },
            description: '前方3×3の敵を1マス（規模で倍化）引き寄せる'
        },

        // 裏効果 - 広範囲引き寄せだが自分も引き寄せられる
        back: {
            name: '全てを引き寄せる',
            effects: {},
            specialEffect: {
                type: 'pull',
                rangeWidth: 5,
                rangeHeight: 5,
                distance: 2,
                scaleAffectsDistance: true,
                pullsSelf: true     // 自分も中心に引き寄せられる
            },
            description: '前方5×5の敵を2マス（規模で倍化）引き寄せるが、自分も1マス前進'
        },

        dropCondition: 'pleasure'
    },

    // 「突進」の言葉 - おふざけ系
    'nature_charge': {
        id: 'nature_charge',
        type: 'nature',
        conceptName: '突進',

        // 表効果 - 3マス突進して途中の敵に攻撃
        front: {
            name: '突き進む',
            effects: {},
            specialEffect: {
                type: 'charge',
                distance: 3,
                scaleAffectsDistance: true,
                damageOnWall: 5     // 壁に当たった時の自ダメージ
            },
            description: '3マス（規模で倍化）突進し途中の敵に攻撃、壁激突で5ダメージ'
        },

        // 裏効果 - より長距離突進、壁ダメージ大
        back: {
            name: '猪突猛進',
            effects: {},
            specialEffect: {
                type: 'charge',
                distance: 5,
                scaleAffectsDistance: true,
                damageOnWall: 10,
                unstoppable: true   // 敵にぶつかっても止まらない
            },
            description: '5マス（規模で倍化）突進、敵を貫通、壁激突で10ダメージ'
        },

        dropCondition: 'physical'
    },

    // 「爆発」の言葉 - おふざけ系
    'nature_explode': {
        id: 'nature_explode',
        type: 'nature',
        conceptName: '爆発',

        // 表効果 - 周囲4方向に大ダメージ、自分も5ダメージ
        front: {
            name: '爆ぜる',
            effects: {},
            specialEffect: {
                type: 'explode',
                pattern: 'cross',   // 十字
                damageMultiplier: 2.0,  // 通常攻撃の2倍
                selfDamage: 5,
                scaleAffectsDamage: true
            },
            description: '周囲十字に攻撃力2倍（規模で倍化）のダメージ、自分も5ダメージ'
        },

        // 裏効果 - 周囲8方向に超ダメージ、自分も大ダメージ
        back: {
            name: '大爆発',
            effects: {},
            specialEffect: {
                type: 'explode',
                pattern: 'all',     // 全方向
                damageMultiplier: 3.0,  // 通常攻撃の3倍
                selfDamage: 15,
                scaleAffectsDamage: true
            },
            description: '周囲全方向に攻撃力3倍（規模で倍化）のダメージ、自分も15ダメージ'
        },

        dropCondition: 'any'
    },

    // ========================================
    // 白神の書専用コトノハ（レア・特殊効果）
    // ========================================
    'nature_centipede': {
        id: 'nature_centipede',
        type: 'nature',
        conceptName: '百足',

        // 表効果 - 高確率で麻痺させる
        front: {
            name: '百足使いの',
            effects: {},
            specialEffect: {
                type: 'paralysis',
                chance: 0.30,       // 30%
                scaleAffectsChance: true, // 規模で確率上昇: 30 + (6*規模)%
                chanceScaleFactor: 0.06
            },
            description: '30+(6×規模)%の確率で相手を麻痺させる'
        },

        // 裏効果 - 超高確率で麻痺させるが、攻撃力と快楽攻撃力が半減
        back: {
            name: '百足憑きの',
            effects: {
                atkMultiplier: 0.5,         // 攻撃力 50%
                pleasureAtkMultiplier: 0.5  // 快楽攻撃力 50%
            },
            specialEffect: {
                type: 'paralysis',
                chance: 0.50,       // 50%
                scaleAffectsChance: true, // 規模で確率上昇: 50 + (6*規模)%
                chanceScaleFactor: 0.06
            },
            description: '50+(6×規模)%の確率で麻痺させるが物理・快楽攻撃力が半減する'
        },

        dropCondition: 'special' // 白神の書のみ
    }
};

/**
 * 武器スロット定義
 * 全武器共通: ［規模］［性質表］［性質裏］
 */
export const WEAPON_SLOTS = {
    default: ['scale', 'nature_front', 'nature_back']
};

/**
 * コトノハの最大スタック数
 */
export const MAX_KOTONOHA_STACK = 3;
