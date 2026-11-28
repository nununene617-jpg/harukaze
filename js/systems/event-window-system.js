/**
 * EventWindowSystem Class
 * Handles generic event windows, dialogues, and choice confirmations.
 * Extracted from game.js for better maintainability.
 */
export class EventWindowSystem {
    constructor(game) {
        this.game = game;
        this.eventState = null;
    }

    /**
     * Show Generic Event Window
     * @param {string} title - Title of the window
     * @param {string} message - Message content
     * @param {Array} options - Array of options [{ label: "Yes", value: "yes" }, ...]
     * @param {Function} callback - Callback function(selectedValue)
     */
    showEventWindow(title, message, options = null, callback = null) {
        // Reading Mode: No options provided -> "Next" (▼)
        if (!options) {
            options = [{ label: "▼", value: "next" }];
        }

        this.game.gameState = 'EVENT_WINDOW';
        this.eventState = {
            title: title,
            message: message,
            options: options,
            callback: callback,
            selectedIndex: 0,
            mode: options.length === 1 && options[0].value === 'next' ? 'reading' : 'decision'
        };
        this.render();
    }

    /**
     * Show Dialogue (Reading Mode) helper
     * @param {string} speakerName 
     * @param {string|Array<string>} message - String or Array of strings
     * @param {Function} callback 
     */
    showDialogue(speakerName, message, callback) {
        if (Array.isArray(message)) {
            // Recursive sequence for arrays
            if (message.length === 0) {
                if (callback) callback();
                return;
            }
            const currentMsg = message[0];
            const remainingMsgs = message.slice(1);

            this.game.log(currentMsg);
            this.showEventWindow(speakerName, currentMsg, null, () => {
                this.showDialogue(speakerName, remainingMsgs, callback);
            });
        } else {
            // Single message
            this.game.log(message);
            this.showEventWindow(speakerName, message, null, callback);
        }
    }

    /**
     * Show Confirmation (Decision Mode) helper
     * @param {string} speakerName 
     * @param {string} message 
     * @param {Function} onYes 
     * @param {Function} onNo 
     */
    showConfirmation(speakerName, message, onYes, onNo) {
        this.showEventWindow(
            speakerName,
            message,
            [
                { label: "はい", value: "yes" },
                { label: "いいえ", value: "no" }
            ],
            (val) => {
                if (val === 'yes') onYes();
                else onNo();
            }
        );
    }

    /**
     * Closes the event window and returns to 'PLAY' state.
     */
    closeEventWindow() {
        this.game.gameState = 'PLAY';
        this.eventState = null;
        const win = document.getElementById('event-window');
        if (win) win.style.display = 'none';
        this.game.updateUI(); // Restore main UI
    }

    /**
     * Renders the event window to the DOM.
     */
    render() {
        if (!this.eventState) return;

        const win = document.getElementById('event-window');
        const titleEl = document.getElementById('event-title');
        const msgEl = document.getElementById('event-message');
        const listEl = document.getElementById('event-options');

        if (!win || !titleEl || !msgEl || !listEl) {
            console.error("Missing Event Window elements!");
            return;
        }

        win.style.display = 'flex';
        titleEl.textContent = this.eventState.title;
        msgEl.textContent = this.eventState.message;
        listEl.innerHTML = '';

        // In Reading mode, don't show the "▼" option to save space
        if (this.eventState.mode === 'reading') {
            return;
        }

        this.eventState.options.forEach((opt, index) => {
            const li = document.createElement('li');
            li.textContent = opt.label;
            if (index === this.eventState.selectedIndex) {
                li.classList.add('selected');
            }
            listEl.appendChild(li);
        });
    }

    /**
     * Handles keyboard input when the game state is in 'EVENT_WINDOW' state.
     * @param {Object} action - The input action from input handler
     */
    handleInput(action) {
        // invalid action check
        if (!this.eventState) return;

        // Reading Mode: Any confirm/attack/menu key proceeds
        if (this.eventState.mode === 'reading') {
            if (['confirm', 'attack', 'menu', 'cancel'].includes(action.type)) {
                const callback = this.eventState.callback;
                this.closeEventWindow();
                if (callback) callback('next');
            }
            return;
        }

        let menuAction = null;
        if (action.type === 'move') {
            if (action.dy < 0) menuAction = 'up';
            else if (action.dy > 0) menuAction = 'down';
        } else if (action.type === 'confirm' || action.type === 'attack') {
            menuAction = 'confirm';
        } else if (action.type === 'menu' || action.type === 'cancel') {
            menuAction = 'cancel';
        }

        if (menuAction === 'up') {
            const len = this.eventState.options.length;
            this.eventState.selectedIndex = (this.eventState.selectedIndex - 1 + len) % len;
            this.render();
        } else if (menuAction === 'down') {
            const len = this.eventState.options.length;
            this.eventState.selectedIndex = (this.eventState.selectedIndex + 1) % len;
            this.render();
        } else if (menuAction === 'confirm') {
            const selectedOption = this.eventState.options[this.eventState.selectedIndex];

            // Log selection for history
            this.game.log(`> ${selectedOption.label}`);

            if (this.eventState.callback) {
                this.eventState.callback(selectedOption.value);
            } else {
                this.closeEventWindow();
            }
        } else if (menuAction === 'cancel') {
            // Default to 'no' or 'cancel' if available
            const cancelOpt = this.eventState.options.find(o => o.value === 'cancel' || o.value === 'no');
            if (this.eventState.callback) {
                this.eventState.callback(cancelOpt ? cancelOpt.value : 'cancel');
            } else {
                this.closeEventWindow();
            }
        }
    }
}
