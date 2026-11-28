// Status Effects Configuration
// Defines behavior for status effects like paralysis and poison

export const STATUS_REGISTRY = {
    paralysis: {
        id: 'paralysis',
        name: '麻痺',
        color: '#ffff00',

        // Hook: Called at start of turn to check if entity can act
        onTurnStart: (entity, game) => {
            return {
                canAct: false,
                message: entity.isPlayer ? "麻痺で動けない！" : `${entity.name}は麻痺で動けない！`
            };
        },

        // Hook: Called when taking damage
        onTakeDamage: (entity, amount, source, game) => {
            // Paralysis is removed upon taking damage
            entity.removeStatus('paralysis');
            // No log message needed here as per original code, or maybe we want one?
            // Original code: just removes it.
        },

        // Hook: Called when status is removed (expired or cured)
        onRemove: (entity, game) => {
            const msg = entity.isPlayer ? '麻痺が治った。' : `${entity.name}の麻痺が治った。`;
            game.log(msg);
        }
    },

    poison: {
        id: 'poison',
        name: '毒',
        defaultDuration: 5,
        color: '#88ff00',

        // Hook: Modify stats
        modifyStat: (stat, value, entity) => {
            if (stat === 'atk') {
                return Math.floor(value * 2 / 3);
            }
            return value;
        },

        // Hook: Called when status is removed
        onRemove: (entity, game) => {
            const msg = entity.isPlayer ? '毒が治った。' : `${entity.name}の毒が治った。`;
            game.log(msg);
        },

        // Helper for display name with duration
        getDisplayName: (entity, statusData) => {
            return `毒(${statusData.duration}T)`;
        }
    },

    sleep: {
        id: 'sleep',
        name: '睡眠',
        defaultDuration: 5,
        // Placeholder based on Player.js existing code "sleep"
        getDisplayName: (entity, statusData) => {
            return `睡眠(${statusData.duration}T)`;
        }
    }
};

export const STATUS_EFFECTS = STATUS_REGISTRY;
