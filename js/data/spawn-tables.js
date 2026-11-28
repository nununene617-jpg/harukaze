
export const ENEMY_SPAWN_TABLE = [
    {
        maxFloor: 3,
        weights: [
            { id: 'Slime', weight: 60 },
            { id: 'Goblin', weight: 40 }
        ]
    },
    {
        maxFloor: 6,
        weights: [
            { id: 'Slime', weight: 40 },
            { id: 'Goblin', weight: 30 },
            { id: 'Orc', weight: 20 },
            { id: 'Archer', weight: 10 }
        ]
    },
    {
        maxFloor: 10,
        weights: [
            { id: 'Orc', weight: 30 },
            { id: 'Archer', weight: 30 },
            { id: 'TableA', weight: 20 },
            { id: 'TableB', weight: 20 }
        ]
    },
    {
        maxFloor: 99, // Fallback for high levels
        weights: [
            { id: 'TableA', weight: 16 },
            { id: 'TableB', weight: 16 },
            { id: 'TableC', weight: 17 },
            { id: 'TableD', weight: 17 },
            { id: 'TableE', weight: 17 },
            { id: 'TableF', weight: 17 }
        ]
    }
];

export const ITEM_SPAWN_TABLE = {
    // Top-level categories
    categories: [
        { type: 'scent', weight: 10 },
        { type: 'book', weight: 8 },
        { type: 'money', weight: 30 },
        { type: 'weapon', weight: 20 },
        { type: 'shield', weight: 15 },
        { type: 'fude', weight: 17 }
    ],
    subTables: {
        scent: [
            { id: 'scent_bottle_plus', weight: 50 },
            { id: 'scent_bottle_minus', weight: 50 }
        ],
        book: [
            { id: 'enhancement_sand', weight: 60 },
            { id: 'transfer_book', weight: 30 },
            { id: 'shirakami_book', weight: 10 }
        ],
        weapon: [
            { id: 'pickaxe', weight: 33 },
            { id: 'centipede_needle', weight: 34 },
            { id: 'wasp_awl', weight: 33 },
            { id: 'silk_ribbon', weight: 18 },
            { id: 'feather_fan', weight: 18 },
            { id: 'love_whip', weight: 10 },
            { id: 'iron_fan', weight: 10 },
            { id: 'pleasure_blade', weight: 3 }
        ],
        shield: [
            { id: 'wooden_shield', weight: 50 },
            { id: 'leather_shield', weight: 35 },
            { id: 'iron_shield', weight: 15 }
        ],
        fude: [
            { id: 'wooden_fude', weight: 45 },
            { id: 'pleasure_fude', weight: 25 },
            { id: 'binding_fude', weight: 20 },
            { id: 'fire_fude', weight: 10 }
        ]
    },
    // Enhancement level probabilities (for weapons/shields)
    enhanceChances: [
        { level: 0, weight: 60 },
        { level: 1, weight: 25 },
        { level: 2, weight: 10 },
        { level: 3, weight: 5 }
    ]
};

export const TRAP_SPAWN_TABLE = [
    { id: 'spike', weight: 30 },
    { id: 'pleasure', weight: 20 },
    { id: 'teleport', weight: 17 },
    { id: 'sleep', weight: 16 },
    { id: 'summon', weight: 10 },
    { id: 'rust', weight: 7 }
];
