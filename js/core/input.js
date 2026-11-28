export class InputManager {
    constructor() {
        this.keys = new Set();
        this.nextAction = null;
        this.lastActionTime = 0;
        this.actionDelay = 150; // ms between actions for hold
        this.shiftStartTime = 0;
        this.shiftWasAlone = false; // Track if Shift was pressed without other keys

        this.inputStartTime = 0;
        this.lastDx = 0;
        this.lastDy = 0;

        this.currentEnemyIndex = -1; // Track which enemy we're facing for rotation

        window.addEventListener('keydown', (e) => {
            if (e.repeat) return;
            console.log("Key pressed:", e.code, e.key); // DEBUG LOG
            this.keys.add(e.code);

            if (e.code === 'ShiftLeft' || e.code === 'ShiftRight') {
                this.shiftStartTime = Date.now();
                this.shiftWasAlone = true; // Mark as potentially alone
            } else {
                // Any other key pressed means Shift is not alone
                this.shiftWasAlone = false;
            }

            // Handle discrete actions immediately if not moving
            if (e.code === 'Space' || e.code === 'Numpad5') {
                this.nextAction = { type: 'wait' };
            }
            if (e.code === 'KeyZ') {
                this.nextAction = { type: 'attack' };
            }
            if (e.code === 'KeyX') {
                this.nextAction = { type: 'menu' };
            }
            if (e.code === 'Period') {
                console.log("Descend action registered"); // DEBUG
                this.nextAction = { type: 'descend' };
            }
            if (e.code === 'KeyA') {
                this.nextAction = { type: 'fire' };
            }
            if (e.code === 'KeyS') {
                this.nextAction = { type: 'page_next' };
            }
            if (e.code === 'KeyY') {
                this.nextAction = { type: 'yes', key: 'y' };
            }
            if (e.code === 'KeyN') {
                this.nextAction = { type: 'no', key: 'n' };
            }
            if (e.code === 'KeyD') {
                this.nextAction = { type: 'foot_menu' };
            }
            if (e.code === 'KeyE') {
                this.nextAction = { type: 'save' };
            }
            if (e.code === 'KeyR') {
                this.nextAction = { type: 'load' };
            }
            if (e.code === 'KeyG' || e.code === 'Comma') {
                this.nextAction = { type: 'pickup' };
            }
        });

        window.addEventListener('keyup', (e) => {
            this.keys.delete(e.code);

            // Check if Shift was released alone (no direction keys held)
            if ((e.code === 'ShiftLeft' || e.code === 'ShiftRight') && this.shiftWasAlone) {
                // Check if no direction keys are currently held
                const hasDirectionKey =
                    this.keys.has('ArrowUp') || this.keys.has('ArrowDown') ||
                    this.keys.has('ArrowLeft') || this.keys.has('ArrowRight') ||
                    this.keys.has('Numpad1') || this.keys.has('Numpad2') ||
                    this.keys.has('Numpad3') || this.keys.has('Numpad4') ||
                    this.keys.has('Numpad6') || this.keys.has('Numpad7') ||
                    this.keys.has('Numpad8') || this.keys.has('Numpad9');

                if (!hasDirectionKey) {
                    this.nextAction = { type: 'face_nearest_enemy' };
                }
            }
        });
    }

    getAction() {
        // Debounce / Throttle
        const now = Date.now();
        if (now - this.lastActionTime < this.actionDelay && !this.nextAction) {
            return null;
        }

        // Discrete actions take priority
        if (this.nextAction) {
            const action = this.nextAction;
            this.nextAction = null;
            this.lastActionTime = now;
            return action;
        }

        // Check Directional Input
        let dx = 0;
        let dy = 0;

        if (this.keys.has('ArrowUp') || this.keys.has('Numpad8')) dy -= 1;
        if (this.keys.has('ArrowDown') || this.keys.has('Numpad2')) dy += 1;
        if (this.keys.has('ArrowLeft') || this.keys.has('Numpad4')) dx -= 1;
        if (this.keys.has('ArrowRight') || this.keys.has('Numpad6')) dx += 1;

        // Numpad Diagonals
        if (this.keys.has('Numpad7')) { dx = -1; dy = -1; }
        if (this.keys.has('Numpad9')) { dx = 1; dy = -1; }
        if (this.keys.has('Numpad1')) { dx = -1; dy = 1; }
        if (this.keys.has('Numpad3')) { dx = 1; dy = 1; }

        if (dx === 0 && dy === 0) {
            this.inputStartTime = 0;
            return null;
        }

        // If direction keys are pressed, mark that Shift is not alone
        if (dx !== 0 || dy !== 0) {
            this.shiftWasAlone = false;
        }

        // Check if direction changed
        if (this.lastDx !== dx || this.lastDy !== dy) {
            this.inputStartTime = now;
            this.lastDx = dx;
            this.lastDy = dy;
        }

        const isShift = this.keys.has('ShiftLeft') || this.keys.has('ShiftRight');
        const isDash = this.keys.has('KeyC');
        const isDiagonal = (dx !== 0 && dy !== 0);
        const duration = now - this.inputStartTime;
        const LONG_PRESS_THRESHOLD = 200; // ms

        // Logic:
        // 1. C key held: Dash in direction
        // 2. Shift NOT held: Move normally (Ortho or Diagonal)
        // 3. Shift HELD:
        //    - Default: 'face' action
        //    - Long Hold (> 200ms) + Diagonal: 'move' (Diagonal Move)

        if (isDash) {
            this.lastActionTime = now;
            return { type: 'dash', dx, dy };
        } else if (!isShift) {
            this.lastActionTime = now;
            return { type: 'move', dx, dy };
        } else {
            // Shift Mode
            if (isDiagonal) {
                if (duration >= LONG_PRESS_THRESHOLD) {
                    // Long press -> Move
                    this.lastActionTime = now;
                    return { type: 'move', dx, dy };
                } else {
                    // Short press -> Face
                    return { type: 'face', dx, dy };
                }
            } else {
                // Orthogonal with Shift -> Only Face
                return { type: 'face', dx, dy };
            }
        }
    }
}
