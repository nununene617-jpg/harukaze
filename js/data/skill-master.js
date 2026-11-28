export const SKILL_MASTER = {
    'fire_breath_line': {
        name: '火の息',
        // type: 'line', // Removed, replaced by targeting.type
        range: 5, // Kept for backward compatibility or moved to targeting
        rate: 0.3,

        // New Targeting Definition
        targeting: {
            type: 'line',
            range: 5
        },

        // New Effects Definition
        effects: [
            { type: 'damage', amount: 5 }
        ],

        logMessage: '{attacker}は火の息を吐いた！',
        particleEffect: 'fire_breath'
    },
    'fire_breath_room': {
        name: '灼熱の息',
        rate: 0.3,

        targeting: {
            type: 'room'
        },

        effects: [
            { type: 'damage', amount: 10 }
        ],

        logMessage: '{attacker}は部屋全体に灼熱の息を吐いた！',
        particleEffect: 'explosion'
    },
    'fire_breath_floor': {
        name: '焦土の息吹',
        rate: 0.2,

        targeting: {
            type: 'floor'
        },

        effects: [
            { type: 'damage', amount: 20 }
        ],

        logMessage: '{attacker}は天を仰ぎ、焦土の息吹を放った！',
        particleEffect: 'screen_shake'
    }
};
