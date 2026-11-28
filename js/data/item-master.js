export const HITOMOJI_EFFECTS = {
    '痺': {
        effect: 'paralysis',
        chance: 0.25,
        duration: 0, // 0 = permanent until removed (by damage)
        message: '★「{hitomoji}」の効果！ {target}は麻痺して動けなくなった！',
        logMessage: '[STATUS] Applied {effect} from hitomoji \'{hitomoji}\' to {target}',
        particleEffect: 'wave',
        description: '攻撃時25%の確率で敵を麻痺させる（ダメージを受けるまで行動不能）'
    },
    '毒': {
        effect: 'poison',
        chance: 0.35,
        duration: 5, // ターン数
        // damagePerTurn removed
        message: '★「{hitomoji}」の効果！ {target}は毒状態になった！',
        logMessage: '[STATUS] Applied {effect}({duration}) from hitomoji \'{hitomoji}\' to {target}',
        particleEffect: 'wave',
        description: '攻撃時35%の確率で敵を5ターン毒状態にし、攻撃力を下げる'
    }
    // 将来的な拡張例:
    // '炎': { effect: 'burn', chance: 0.2, duration: 3, damagePerTurn: 3, ... }
    // '氷': { effect: 'freeze', chance: 0.15, duration: 1, ... }
    // '雷': { effect: 'shock', chance: 0.3, chaining: true, ... }
};

export const ITEM_MASTER = {
    // Weapons
    'pickaxe': {
        name: 'つるはし',
        type: 'weapon',
        equipSlot: 'weapon',
        buyPrice: 500,
        bonuses: { atk: 2, pleasureAtk: 0 },
        maxHitomojiSlots: 2,
        innateHitomoji: null,
        kotonohaSlots: [
            { type: 'scale' }
        ],
        symbol: ')',
        color: '#aaaaaa',
        specialEffect: 'digging'
    },
    'centipede_needle': {
        name: '百足針',
        type: 'weapon',
        equipSlot: 'weapon',
        buyPrice: 800,
        bonuses: { atk: 2, pleasureAtk: 0 },
        maxHitomojiSlots: 4,
        innateHitomoji: '痺',
        kotonohaSlots: [
            { type: 'nature_front' },
            { type: 'nature_back' }
        ],
        specialEffect: 'paralysis',
        effectChance: 0.25,
        symbol: ')',
        color: '#ff8800'
    },
    'wasp_awl': {
        name: '雀蜂錐',
        type: 'weapon',
        equipSlot: 'weapon',
        buyPrice: 1200,
        bonuses: { atk: 3, pleasureAtk: 0 },
        maxHitomojiSlots: 4,
        innateHitomoji: '毒',
        kotonohaSlots: [
            { type: 'scale' },
            { type: 'nature_front' }
        ],
        specialEffect: 'poison',
        effectChance: 0.35,
        symbol: ')',
        color: '#88ff00'
    },
    'silk_ribbon': {
        name: '絹の組み紐',
        type: 'weapon',
        equipSlot: 'weapon',
        buyPrice: 350,
        bonuses: { atk: 0, pleasureAtk: 3 },
        maxHitomojiSlots: 3,
        innateHitomoji: null,
        kotonohaSlots: [
            { type: 'nature_front' },
            { type: 'nature_back' }
        ],
        symbol: ')',
        color: '#ff69b4'
    },
    'feather_fan': {
        name: '羽根扇',
        type: 'weapon',
        equipSlot: 'weapon',
        buyPrice: 300,
        bonuses: { atk: 0, pleasureAtk: 4 },
        maxHitomojiSlots: 2,
        innateHitomoji: null,
        kotonohaSlots: [
            { type: 'nature_front' }
        ],
        symbol: ')',
        color: '#b19cd9'
    },
    'love_whip': {
        name: '愛の鞭',
        type: 'weapon',
        equipSlot: 'weapon',
        buyPrice: 800,
        bonuses: { atk: 2, pleasureAtk: 5 },
        maxHitomojiSlots: 3,
        innateHitomoji: null,
        kotonohaSlots: [
            { type: 'nature_front' },
            { type: 'nature_back' }
        ],
        symbol: ')',
        color: '#c02040'
    },
    'iron_fan': {
        name: '鉄扇',
        type: 'weapon',
        equipSlot: 'weapon',
        buyPrice: 650,
        bonuses: { atk: 3, pleasureAtk: 3 },
        maxHitomojiSlots: 3,
        innateHitomoji: null,
        kotonohaSlots: [
            { type: 'scale' },
            { type: 'nature_front' }
        ],
        symbol: ')',
        color: '#b8860b'
    },
    'pleasure_blade': {
        name: '快楽刃',
        type: 'weapon',
        equipSlot: 'weapon',
        buyPrice: 1800,
        bonuses: { atk: 4, pleasureAtk: 6 },
        maxHitomojiSlots: 4,
        innateHitomoji: null,
        kotonohaSlots: [
            { type: 'scale' },
            { type: 'nature_front' },
            { type: 'nature_back' }
        ],
        symbol: ')',
        color: '#9932cc'
    },

    // Shields
    'wooden_shield': {
        name: '木の盾',
        type: 'shield',
        equipSlot: 'shield',
        buyPrice: 200,
        bonuses: { def: 2 },
        maxHitomojiSlots: 2,
        innateHitomoji: null,
        symbol: ']',
        color: '#8b4513'
    },
    'leather_shield': {
        name: '革の盾',
        type: 'shield',
        equipSlot: 'shield',
        buyPrice: 400,
        bonuses: { def: 4 },
        maxHitomojiSlots: 3,
        innateHitomoji: null,
        symbol: ']',
        color: '#a0522d'
    },
    'iron_shield': {
        name: '鉄の盾',
        type: 'shield',
        equipSlot: 'shield',
        buyPrice: 700,
        bonuses: { def: 7 },
        maxHitomojiSlots: 4,
        innateHitomoji: null,
        symbol: ']',
        color: '#aaaaaa'
    },

    // Fude (Brushes)
    'wooden_fude': {
        name: '木の筆',
        type: 'fude',
        equipSlot: 'fude',
        buyPrice: 300,
        resourceType: 'ink',
        resourceCost: 1,
        range: 10,
        effect: { type: 'damage', value: 5 },
        symbol: '/',
        color: '#8b4513',
        description: '墨汁を消費して、前方に魔法弾を放つ。当たると5ダメージ。'
    },
    'pleasure_fude': {
        name: '快楽の筆',
        type: 'fude',
        equipSlot: 'fude',
        buyPrice: 500,
        resourceType: 'pleasure',
        resourceCost: 10,
        range: 10,
        effect: { type: 'pleasure', value: 10 },
        symbol: '/',
        color: '#ff69b4',
        description: '快楽値を10消費して、前方に快楽弾を放つ。当たると10の快楽ダメージ。'
    },
    'fire_fude': {
        name: '炎の筆',
        type: 'fude',
        equipSlot: 'fude',
        buyPrice: 1000,
        resourceType: 'ink',
        resourceCost: 2,
        range: 99,
        projectileEffect: 'projectile_fire',
        effect: { type: 'magic_damage', element: 'fire', scaling: 1.0 },
        symbol: '/',
        color: '#ff4500',
        description: '墨汁を2消費して、前方に炎の弾を放つ。技の値に応じたダメージを与える。'
    },
    'binding_fude': {
        name: '縛りの筆',
        type: 'fude',
        equipSlot: 'fude',
        buyPrice: 800,
        resourceType: 'ink',
        resourceCost: 3,
        range: 99,
        projectileEffect: 'projectile_binding',
        effect: { type: 'status', id: 'paralysis', duration: 10 },
        symbol: '/',
        color: '#ffff00',
        description: '墨汁を3消費して、前方に麻痺の弾を放つ。当たると麻痺する。'
    },

    'scent_bottle_plus': {
        name: '匂い瓶(+30)',
        type: 'potion',
        buyPrice: 100,
        healAmount: 0,
        effects: [{ type: 'scent', amount: 30 }],
        symbol: '!',
        color: '#ff69b4' // Pink
    },
    'scent_bottle_minus': {
        name: '匂い瓶(-30)',
        type: 'potion',
        buyPrice: 100,
        healAmount: 0,
        effects: [{ type: 'scent', amount: -30 }],
        symbol: '!',
        color: '#00bfff' // Deep Sky Blue
    },

    // Other
    'enhancement_sand': {
        name: '研鑽の書',
        type: 'book',
        subType: 'enhancement_sand',
        buyPrice: 300,
        symbol: '?',
        color: '#ffd700'
    },
    'transfer_book': {
        name: '転写の書',
        type: 'book',
        subType: 'transfer_book',
        buyPrice: 1000,
        symbol: '?',
        color: '#00ffaa'
    },
    'shirakami_book': {
        name: '白神の書',
        type: 'book',
        subType: 'shirakami_book',
        buyPrice: 2000,
        symbol: '?',
        color: '#ffffff', // White
        description: '特定のアイテムを消費して、強力なコトノハに変える書。'
    },
    'money': {
        name: 'お金',
        type: 'money',
        symbol: '$',
        color: '#ffd700'
    }
};
