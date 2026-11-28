export const TRAP_MASTER = {
    'spike': {
        name: '地雷',
        description: '踏むと爆発してダメージを受ける罠',
        color: '#ff0000',
        effects: [
            { type: 'damage', amount: 10, variance: 5 },
            // Visual effect can be handled separately or added as a 'visual' effect type later
        ],
        message: '{target}は地雷を踏んだ！' // {target} is a placeholder
    },
    'teleport': {
        name: '転送の罠',
        description: '踏むとどこかへ飛ばされる',
        color: '#00ffff',
        effects: [
            { type: 'teleport' }
        ],
        message: '{target}は転送の罠を踏んだ！'
    },
    'sleep': {
        name: '睡眠の罠',
        description: '踏むと眠ってしまう',
        color: '#aaaaaa',
        effects: [
            { type: 'status', id: 'sleep', duration: 5 }
        ],
        message: '{target}は睡眠ガスを浴びた！'
    },
    'summon': {
        name: '召喚の罠',
        description: 'モンスターを呼び寄せる',
        color: '#ff00ff',
        effects: [
            { type: 'summon', count: 3, chance: 0.5 }
        ],
        message: '{target}は召喚の罠を踏んだ！'
    },
    'rust': {
        name: 'サビの罠',
        description: '装備が劣化する',
        color: '#8b4513',
        effects: [
            { type: 'rust', amount: 1 }
        ],
        message: '{target}はサビの罠を踏んだ！'
    },
    'pleasure': {
        name: '快楽の罠',
        description: '強力な快楽を与える',
        color: '#ff69b4',
        effects: [
            { type: 'pleasure', amount: 30 }
        ],
        message: '{target}は桃色のガスを浴びた！'
    },
    'scent': {
        name: '匂いの罠',
        description: '匂いが強くなる',
        color: '#00ff00',
        effects: [
            { type: 'scent', amount: 9 }
        ],
        message: '{target}は臭い液体を浴びた！'
    },
    'levelup': { // Currently not in random rotation in Dungeon.js, but kept for compatibility
        name: '幸運の罠',
        description: 'レベルが上がる',
        color: '#ffd700',
        effects: [
            { type: 'levelup', hpIncrease: 10 }
        ],
        message: '{target}は不思議な光を浴びた！'
    }
};
