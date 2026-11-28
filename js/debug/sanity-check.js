/**
 * sanity-check.js
 * Proactive bug detection system.
 * Checks for the existence of critical methods and properties on game objects.
 */

export class SanityCheck {
    static run(game) {
        console.log("Running Sanity Check...");
        const errors = [];

        // 1. Check Game Interface
        if (!game.renderer) errors.push("Game: missing 'renderer' property");
        if (typeof game.renderer.render !== 'function') errors.push("Renderer: missing 'render' method");

        // 2. Check Player Interface
        const player = game.player;
        if (!player) {
            errors.push("Game: missing 'player' entity");
        } else {
            const playerMethods = [
                'addKotonoha',
                'removeKotonoha',
                'hasKotonoha',
                'getKillRewards',
                'takeDamage',
                'cureStatus',
                'applyStatus'
            ];
            playerMethods.forEach(method => {
                if (typeof player[method] !== 'function') {
                    errors.push(`Player: missing '${method}' method`);
                }
            });
        }

        // 3. Check TurnManager
        if (!game.turnManager) {
            errors.push("Game: missing 'turnManager'");
        } else {
            if (typeof game.turnManager.processTurn !== 'function') errors.push("TurnManager: missing 'processTurn' method");
        }

        // 4. Check SaveManager
        if (!game.saveManager) {
            errors.push("Game: missing 'saveManager'");
        }

        // Report Results
        if (errors.length > 0) {
            console.error("Sanity Check FAILED with " + errors.length + " errors:");
            errors.forEach(err => console.error("- " + err));

            // Optionally alert the user (dev mode)
            // alert("Sanity Check Failed! Check console.");
            return false;
        } else {
            console.log("Sanity Check PASSED.");
            return true;
        }
    }
}
