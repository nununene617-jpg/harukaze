/**
 * ImageManager - Handles loading and managing game sprites
 */
export class ImageManager {
    constructor() {
        this.images = {};
        this.loaded = false;
        this.loadPromises = [];
    }

    /**
     * Load an image
     * @param {string} key - Image key for retrieval
     * @param {string} path - Path to image file
     * @returns {Promise}
     */
    loadImage(key, path) {
        const promise = new Promise((resolve, reject) => {
            const img = new Image();
            img.onload = () => {
                this.images[key] = img;
                console.log(`Loaded image: ${key} from ${path}`);
                resolve(img);
            };
            img.onerror = () => {
                console.error(`Failed to load image: ${key} from ${path}`);
                reject(new Error(`Failed to load ${path}`));
            };
            img.src = path;
        });

        this.loadPromises.push(promise);
        return promise;
    }

    /**
     * Load all player sprites (8 directions)
     * @returns {Promise}
     */
    loadPlayerSprites() {
        const directions = [
            'up', 'down', 'left', 'right',
            'up-left', 'up-right', 'down-left', 'down-right'
        ];

        directions.forEach(dir => {
            this.loadImage(`player_${dir}`, `images/player/${dir}.png`);
        });

        return Promise.all(this.loadPromises);
    }

    /**
     * Wait for all images to load
     * @returns {Promise}
     */
    async waitForAll() {
        try {
            await Promise.all(this.loadPromises);
            this.loaded = true;
            console.log('All images loaded successfully');
            return true;
        } catch (error) {
            console.error('Error loading images:', error);
            return false;
        }
    }

    /**
     * Get an image by key
     * @param {string} key - Image key
     * @returns {HTMLImageElement|null}
     */
    getImage(key) {
        return this.images[key] || null;
    }

    /**
     * Get player sprite based on direction
     * @param {Object} direction - {x, y} direction vector
     * @returns {HTMLImageElement|null}
     */
    getPlayerSprite(direction) {
        if (!direction) {
            return this.getImage('player_down'); // Default to down
        }

        const { x, y } = direction;

        // Determine direction key based on x, y
        let dirKey = '';
        
        if (x === 0 && y === -1) dirKey = 'up';
        else if (x === 0 && y === 1) dirKey = 'down';
        else if (x === -1 && y === 0) dirKey = 'left';
        else if (x === 1 && y === 0) dirKey = 'right';
        else if (x === -1 && y === -1) dirKey = 'up-left';
        else if (x === 1 && y === -1) dirKey = 'up-right';
        else if (x === -1 && y === 1) dirKey = 'down-left';
        else if (x === 1 && y === 1) dirKey = 'down-right';
        else dirKey = 'down'; // Default

        return this.getImage(`player_${dirKey}`);
    }

    /**
     * Check if all images are loaded
     * @returns {boolean}
     */
    isLoaded() {
        return this.loaded;
    }
}
