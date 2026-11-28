import { Game } from './core/game.js';
import { SanityCheck } from './debug/sanity-check.js';

// Global Error Handling
window.onerror = function (message, source, lineno, colno, error) {
    console.error(`Global Error: ${message} at ${source}:${lineno}:${colno}`);
    // Attempt to log to game if possible (and not the cause of error)
    if (window.game && window.game.log) {
        window.game.log(`FATAL ERROR: ${message}`);
    }
    return false; // Let default handler run too
};

window.addEventListener('unhandledrejection', function (event) {
    console.error('Unhandled Rejection:', event.reason);
    if (window.game && window.game.log) {
        window.game.log(`ASYNC ERROR: ${event.reason}`);
    }
});

window.onload = () => {
    const canvas = document.getElementById('gameCanvas');
    if (!canvas) {
        console.error('Canvas element not found!');
        return;
    }

    // Set canvas size (1280x720 fixed resolution)
    const BASE_WIDTH = 1280;
    const BASE_HEIGHT = 720;

    canvas.width = BASE_WIDTH;
    canvas.height = BASE_HEIGHT;

    // Scaling Logic
    function resizeGame() {
        const windowWidth = window.innerWidth;
        const windowHeight = window.innerHeight;

        // Calculate scale factor (fit within window)
        const scaleX = windowWidth / BASE_WIDTH;
        const scaleY = windowHeight / BASE_HEIGHT;
        const scale = Math.min(scaleX, scaleY);

        const container = document.getElementById('game-container');
        if (container) {
            container.style.transform = `scale(${scale})`;
            // Note: Centering is handled by body flex + transformOrigin center (in CSS)
        }
    }

    // Initial resize
    resizeGame();

    // Resize on window change
    window.addEventListener('resize', resizeGame);

    // Fullscreen Toggle (F / F11)
    window.addEventListener('keydown', (e) => {
        if (e.key.toLowerCase() === 'f' || e.key === 'F11') {
            if (e.key === 'F11') {
                e.preventDefault();
            }

            if (!document.fullscreenElement) {
                document.documentElement.requestFullscreen().catch(err => {
                    console.log(`Error attempting to enable fullscreen: ${err.message}`);
                });
            } else {
                if (document.exitFullscreen) {
                    document.exitFullscreen();
                }
            }
        }
    });

    const game = new Game(canvas);
    console.log("Game Initialized");

    // Expose game to window for debugging/console access
    window.game = game;

    // Sanity Check is now run inside Game.setupGame() to ensure initialization is complete

    // Start game loop
    let lastTime = 0;
    function gameLoop(timestamp) {
        try {
            const dt = (timestamp - lastTime) / 1000;
            lastTime = timestamp;

            game.update(dt);
            game.render();

            requestAnimationFrame(gameLoop);
        } catch (error) {
            console.error("Critical Error in Game Loop:", error);
            // Attempt to recover or stop cleanly?
            // For now, stop loop to prevent spamming errors
            alert("A critical error occurred. Please check the console (F12) and reload.");
        }
    }

    requestAnimationFrame(gameLoop);
};
