
import { KOTONOHA_MASTER } from '../data/kotonoha-master.js';
import { MENU_TABS, getAvailableActions, getActionLabels } from '../data/menu-config.js';
import { getMessage } from '../data/message-config.js';

/**
 * Renderer Class
 * Handles all game rendering logic
 */
export class Renderer {
    constructor(game, canvas) {
        this.game = game;
        this.canvas = canvas;
        this.ctx = canvas.getContext('2d');

        // Visual settings
        this.tileSize = 64;
        this.characterSize = 128; // Character sprite size (128px, larger than tiles)

        // Perspective settings (disabled)
        this.perspectiveEnabled = false;
        this.perspectiveMinScale = 1.0; // No perspective effect
        this.perspectiveMaxScale = 1.0; // No perspective effect

        // Camera settings
        this.camera = { x: 0, y: 0, targetX: 0, targetY: 0 };
        this.cameraOffsetX = 0;
        this.cameraOffsetY = 0;
    }

    /**
     * Calculate perspective scale based on Y position
     * @param {number} y - World Y coordinate
     * @returns {number} - Scale factor (0.85 to 1.0)
     */
    getPerspectiveScale(y) {
        if (!this.perspectiveEnabled) return 1.0;

        // Scale based on Y position (higher Y = closer to viewer = larger)
        const mapHeight = this.game.dungeon.height;
        const ratio = Math.min(1.0, Math.max(0, y / mapHeight));

        return this.perspectiveMinScale + (this.perspectiveMaxScale - this.perspectiveMinScale) * ratio;
    }

    /**
     * Center camera on player
     */
    centerCamera() {
        const tilesX = Math.floor(this.canvas.width / this.tileSize);
        const tilesY = Math.floor(this.canvas.height / this.tileSize);

        // Get player's RENDER position (interpolated) for smooth camera scrolling
        const playerRenderPos = this.game.player.getRenderPosition();

        // Camera follows player's animated position (floating point)
        // This ensures camera moves smoothly with player animation
        this.camera.x = playerRenderPos.x - tilesX / 2;
        this.camera.y = playerRenderPos.y - tilesY / 2;
    }

    /**
     * Render action menu for an item
     * @param {Array<string>} actionLabels - Array of action labels to display
     * @param {number} selectedIndex - Currently selected action index
     * @returns {HTMLElement} - The action menu UL element
     */
    renderActionMenu(actionLabels, selectedIndex) {
        const actionUl = document.createElement('ul');
        actionUl.style.marginLeft = '20px';
        actionUl.style.background = '#000';
        actionUl.style.border = '1px solid #fff';
        actionUl.style.position = 'absolute';
        actionUl.style.zIndex = '200';

        actionLabels.forEach((label, index) => {
            const actLi = document.createElement('li');
            actLi.textContent = label;
            if (index === selectedIndex) {
                actLi.style.color = '#ff0';
            }
            actionUl.appendChild(actLi);
        });

        return actionUl;
    }

    /**
     * Render all active effects
     */
    renderEffects() {
        // Calculate camera offset for smooth scrolling (used throughout rendering)
        // Note: moved here as local vars if needed, but better stored on instance
        this.cameraOffsetX = (this.camera.x - Math.floor(this.camera.x)) * this.tileSize;
        this.cameraOffsetY = (this.camera.y - Math.floor(this.camera.y)) * this.tileSize;

        this.game.effects.forEach(effect => {
            const screenX = (effect.x - Math.floor(this.camera.x)) * this.tileSize - this.cameraOffsetX;
            const screenY = (effect.y - Math.floor(this.camera.y)) * this.tileSize - this.cameraOffsetY;

            // Calculate alpha based on duration (fade out)
            const alpha = 1 - (effect.duration / effect.maxDuration);

            // Draw effect based on type
            this.ctx.save();
            this.ctx.globalAlpha = alpha;

            switch (effect.type) {
                case 'slash':
                    // White X mark for physical attacks
                    this.ctx.strokeStyle = '#fff';
                    this.ctx.lineWidth = 3;
                    this.ctx.beginPath();
                    this.ctx.moveTo(screenX + 4, screenY + 4);
                    this.ctx.lineTo(screenX + this.tileSize - 4, screenY + this.tileSize - 4);
                    this.ctx.moveTo(screenX + this.tileSize - 4, screenY + 4);
                    this.ctx.lineTo(screenX + 4, screenY + this.tileSize - 4);
                    this.ctx.stroke();
                    break;

                case 'pleasure':
                    // Pink heart for pleasure attacks
                    this.ctx.fillStyle = '#ff69b4';
                    this.ctx.font = '24px Arial';
                    this.ctx.textAlign = 'center';
                    this.ctx.textBaseline = 'middle';
                    this.ctx.fillText('♥', screenX + this.tileSize / 2, screenY + this.tileSize / 2);
                    break;

                case 'sensitivity':
                    // Purple sparkle for sensitivity attacks
                    this.ctx.fillStyle = '#ba55d3';
                    this.ctx.font = '20px Arial';
                    this.ctx.textAlign = 'center';
                    this.ctx.textBaseline = 'middle';
                    this.ctx.fillText('✧', screenX + this.tileSize / 2, screenY + this.tileSize / 2);
                    break;

                case 'thrust':
                    // Yellow arrow for thrust attacks
                    this.ctx.strokeStyle = '#ffd700';
                    this.ctx.lineWidth = 3;
                    this.ctx.beginPath();
                    this.ctx.moveTo(screenX + 8, screenY + this.tileSize / 2);
                    this.ctx.lineTo(screenX + this.tileSize - 8, screenY + this.tileSize / 2);
                    this.ctx.moveTo(screenX + this.tileSize - 12, screenY + this.tileSize / 2 - 4);
                    this.ctx.lineTo(screenX + this.tileSize - 8, screenY + this.tileSize / 2);
                    this.ctx.lineTo(screenX + this.tileSize - 12, screenY + this.tileSize / 2 + 4);
                    this.ctx.stroke();
                    break;

                case 'wave':
                    // Cyan wave for special attacks
                    this.ctx.strokeStyle = '#00ffff';
                    this.ctx.lineWidth = 2;
                    this.ctx.beginPath();
                    this.ctx.arc(screenX + this.tileSize / 2, screenY + this.tileSize / 2,
                        (effect.duration / effect.maxDuration) * this.tileSize * 0.7,
                        0, Math.PI * 2);
                    this.ctx.stroke();
                    break;

                case 'extra_slash':
                    // Orange X mark for kotonoha extra physical attacks
                    this.ctx.strokeStyle = '#ff8800';
                    this.ctx.lineWidth = 3;
                    this.ctx.beginPath();
                    this.ctx.moveTo(screenX + 4, screenY + 4);
                    this.ctx.lineTo(screenX + this.tileSize - 4, screenY + this.tileSize - 4);
                    this.ctx.moveTo(screenX + this.tileSize - 4, screenY + 4);
                    this.ctx.lineTo(screenX + 4, screenY + this.tileSize - 4);
                    this.ctx.stroke();
                    // Add orange glow
                    this.ctx.fillStyle = 'rgba(255, 136, 0, 0.2)';
                    this.ctx.fillRect(screenX, screenY, this.tileSize, this.tileSize);
                    break;

                case 'extra_pleasure':
                    // Orange heart for kotonoha extra pleasure attacks
                    this.ctx.fillStyle = '#ff8800';
                    this.ctx.font = '24px Arial';
                    this.ctx.textAlign = 'center';
                    this.ctx.textBaseline = 'middle';
                    this.ctx.fillText('♥', screenX + this.tileSize / 2, screenY + this.tileSize / 2);
                    // Add orange glow
                    this.ctx.fillStyle = 'rgba(255, 136, 0, 0.2)';
                    this.ctx.fillRect(screenX, screenY, this.tileSize, this.tileSize);
                    break;

                case 'projectile_fire':
                    // Fireball projectile
                    // Draw a glowing orange/red circle
                    const fireParams = effect.params || {}; // Support direction if needed

                    // Outer glow
                    const grad = this.ctx.createRadialGradient(
                        screenX + this.tileSize / 2, screenY + this.tileSize / 2, this.tileSize * 0.1,
                        screenX + this.tileSize / 2, screenY + this.tileSize / 2, this.tileSize * 0.6
                    );
                    grad.addColorStop(0, 'rgba(255, 255, 0, 1)');   // Yellow core
                    grad.addColorStop(0.5, 'rgba(255, 100, 0, 0.8)'); // Orange mid
                    grad.addColorStop(1, 'rgba(255, 0, 0, 0)');     // Red/Transparent edge

                    this.ctx.fillStyle = grad;
                    this.ctx.beginPath();
                    this.ctx.arc(screenX + this.tileSize / 2, screenY + this.tileSize / 2, this.tileSize * 0.6, 0, Math.PI * 2);
                    this.ctx.fill();
                    break;

                case 'projectile_binding':
                    // Binding projectile (Paralysis)
                    // Yellow/Purple spark core
                    const bindGrad = this.ctx.createRadialGradient(
                        screenX + this.tileSize / 2, screenY + this.tileSize / 2, this.tileSize * 0.1,
                        screenX + this.tileSize / 2, screenY + this.tileSize / 2, this.tileSize * 0.5
                    );
                    bindGrad.addColorStop(0, 'rgba(255, 255, 255, 1)');   // White core
                    bindGrad.addColorStop(0.5, 'rgba(255, 255, 0, 0.8)'); // Yellow mid
                    bindGrad.addColorStop(1, 'rgba(200, 0, 255, 0)');     // Purple/Transparent edge

                    this.ctx.fillStyle = bindGrad;
                    this.ctx.beginPath();
                    this.ctx.arc(screenX + this.tileSize / 2, screenY + this.tileSize / 2, this.tileSize * 0.5, 0, Math.PI * 2);
                    this.ctx.fill();

                    // Add some sparks/lightning lines?
                    if (Math.random() > 0.5) {
                        this.ctx.strokeStyle = '#ffff00';
                        this.ctx.lineWidth = 1;
                        this.ctx.beginPath();
                        this.ctx.moveTo(screenX + this.tileSize / 2, screenY + this.tileSize / 2);
                        this.ctx.lineTo(screenX + this.tileSize / 2 + (Math.random() - 0.5) * 20, screenY + this.tileSize / 2 + (Math.random() - 0.5) * 20);
                        this.ctx.stroke();
                    }
                    break;

                default:
                    // Default: white flash
                    this.ctx.fillStyle = '#fff';
                    this.ctx.fillRect(screenX, screenY, this.tileSize, this.tileSize);
            }

            this.ctx.restore();
        });
    }

    /**
     * 侵蝕オーバーレイの描画
     * 侵蝕効果が発動中の場合、画面全体にピンク色の薄い靄を表示する。
     * 段階が上がるほど濃くなり、呼吸するようなアニメーションを付与する。
     */
    renderErosionOverlay() {
        if (!this.game.erosionManager) return;

        const stage = this.game.erosionManager.currentStage;
        if (!stage) return;

        // 段階別のベース不透明度設定
        const STAGE_CONFIG = {
            erosion_stage1: { baseAlpha: 0.06, pulseAmplitude: 0.02 },
            erosion_stage2: { baseAlpha: 0.13, pulseAmplitude: 0.04 },
            erosion_stage3: { baseAlpha: 0.25, pulseAmplitude: 0.08 },
        };

        const config = STAGE_CONFIG[stage];
        if (!config) return;

        // 呼吸アニメーション（サイン波で脈動）
        const now = Date.now();
        const pulse = Math.sin(now / 1200) * config.pulseAmplitude;
        const alpha = Math.max(0, config.baseAlpha + pulse);

        this.ctx.save();
        this.ctx.globalAlpha = alpha;
        this.ctx.fillStyle = '#ff69b4'; // Hot pink
        this.ctx.fillRect(0, 0, this.canvas.width, this.canvas.height);
        this.ctx.restore();
    }

    /**
     * Main render loop
     */
    render() {
        this.ctx.fillStyle = '#000';
        this.ctx.fillRect(0, 0, this.canvas.width, this.canvas.height);

        // Show loading screen if still loading
        if (this.game.gameState === 'LOADING') {
            this.ctx.fillStyle = '#fff';
            this.ctx.font = '24px monospace';
            this.ctx.textAlign = 'center';
            this.ctx.textBaseline = 'middle';
            this.ctx.fillText('Loading...', this.canvas.width / 2, this.canvas.height / 2);
            return;
        }

        this.centerCamera();

        const tilesX = Math.ceil(this.canvas.width / this.tileSize) + 1;
        const tilesY = Math.ceil(this.canvas.height / this.tileSize) + 1;

        // Calculate camera offset for smooth scrolling (used throughout rendering)
        this.cameraOffsetX = (this.camera.x - Math.floor(this.camera.x)) * this.tileSize;
        this.cameraOffsetY = (this.camera.y - Math.floor(this.camera.y)) * this.tileSize;

        // Render tiles
        for (let dy = 0; dy < tilesY; dy++) {
            for (let dx = 0; dx < tilesX; dx++) {
                const worldX = Math.floor(this.camera.x) + dx;
                const worldY = Math.floor(this.camera.y) + dy;

                if (worldY < 0 || worldY >= this.game.dungeon.height || worldX < 0 || worldX >= this.game.dungeon.width) {
                    continue;
                }

                const tile = this.game.dungeon.tiles[worldY][worldX];

                // Calculate perspective scale for this tile
                const tileScale = this.getPerspectiveScale(worldY);
                const scaledTileSize = this.tileSize * tileScale;
                const tileOffset = (this.tileSize - scaledTileSize) / 2;

                const screenX = dx * this.tileSize - this.cameraOffsetX + tileOffset;
                const screenY = dy * this.tileSize - this.cameraOffsetY + tileOffset;

                // Render discovered tiles
                if (tile.discovered) {
                    // Draw tile based on visibility
                    const inFOV = tile.visible;

                    // Base tile
                    if (tile.type === 'floor' || tile.type === 'stairs') {
                        if (tile.isShop) {
                            // Shop floor: Dark red/brown carpet style
                            this.ctx.fillStyle = inFOV ? '#533' : '#211';
                        } else {
                            this.ctx.fillStyle = inFOV ? '#333' : '#111';
                        }
                        this.ctx.fillRect(screenX, screenY, scaledTileSize, scaledTileSize);
                    } else if (tile.type === 'wall') {
                        this.ctx.fillStyle = inFOV ? '#666' : '#222';
                        this.ctx.fillRect(screenX, screenY, scaledTileSize, scaledTileSize);

                        // 3D effect for walls
                        this.ctx.fillStyle = inFOV ? '#555' : '#1a1a1a';
                        this.ctx.fillRect(screenX, screenY + scaledTileSize * 0.6, scaledTileSize, scaledTileSize * 0.4);
                    }

                    // Render room visualization (tint)
                    if (tile.roomId !== null && inFOV) {
                        // Generate a stable color based on roomId
                        const hue = (tile.roomId * 137.508) % 360;
                        this.ctx.fillStyle = `hsla(${hue}, 70%, 50%, 0.1)`; // Very faint tint
                        this.ctx.fillRect(screenX, screenY, scaledTileSize, scaledTileSize);
                    }

                    // Render scent trail (only in FOV)
                    if (inFOV) {
                        const scent = this.game.scentSystem ? this.game.scentSystem.getScentAt(worldX, worldY) : null;
                        if (scent && scent.strength !== 0) {
                            const maxTurns = 8;
                            const alpha = Math.min(1, scent.turnsRemaining / maxTurns * 0.6);

                            if (scent.strength > 0) {
                                // Positive scent (Pink)
                                this.ctx.fillStyle = `rgba(255, 192, 203, ${alpha})`;
                            } else {
                                // Negative scent (Blue)
                                this.ctx.fillStyle = `rgba(0, 191, 255, ${alpha})`;
                            }

                            this.ctx.fillRect(screenX, screenY, scaledTileSize, scaledTileSize);
                        }
                    }

                    // Render stairs
                    if (tile.type === 'stairs' && inFOV) {
                        this.ctx.fillStyle = '#0ff';
                        this.ctx.font = `${scaledTileSize}px monospace`;
                        this.ctx.textAlign = 'center';
                        this.ctx.textBaseline = 'middle';
                        this.ctx.fillText('>', screenX + scaledTileSize / 2, screenY + scaledTileSize / 2);
                    }

                    // Render items (only in FOV)
                    if (tile.item) {
                        if (inFOV) {
                            this.ctx.fillStyle = inFOV ? tile.item.color : '#444';
                            this.ctx.font = `${scaledTileSize * 0.8}px monospace`;
                            this.ctx.textAlign = 'center';
                            this.ctx.textBaseline = 'middle';
                            this.ctx.fillText(tile.item.symbol, screenX + scaledTileSize / 2, screenY + scaledTileSize / 2);
                        }
                    }

                    // Render discovered traps
                    if (tile.trap && tile.trap.discovered) {
                        if (inFOV || tile.trap.alwaysVisible) {
                            this.ctx.fillStyle = inFOV ? '#f90' : '#631';
                            this.ctx.font = `${scaledTileSize * 0.6}px monospace`;
                            this.ctx.textAlign = 'center';
                            this.ctx.textBaseline = 'middle';
                            this.ctx.fillText('^', screenX + scaledTileSize / 2, screenY + scaledTileSize / 2);
                        }
                    }
                }
            }
        }

        // Render entities (only those in camera view and in FOV)
        this.game.turnManager.entities.forEach(entity => {
            if (entity === this.game.player) return; // Render player last

            const tile = this.game.dungeon.tiles[entity.y]?.[entity.x];
            if (!tile || !tile.visible) return; // Only render if in FOV

            // Interpolate position based on moveProgress
            const prevX = entity.prevX !== undefined ? entity.prevX : entity.x;
            const prevY = entity.prevY !== undefined ? entity.prevY : entity.y;
            const progress = entity.moveProgress || 1.0;

            const interpX = prevX + (entity.x - prevX) * progress;
            const interpY = prevY + (entity.y - prevY) * progress;

            // Calculate screen position using floating point camera
            const screenX = (interpX - Math.floor(this.camera.x)) * this.tileSize - this.cameraOffsetX;
            const screenY = (interpY - Math.floor(this.camera.y)) * this.tileSize - this.cameraOffsetY;

            // Skip if off-screen
            if (screenX < -this.tileSize || screenX > this.canvas.width ||
                screenY < -this.tileSize || screenY > this.canvas.height) return;

            // Calculate perspective scale
            const scale = this.getPerspectiveScale(interpY);
            const scaledSize = this.tileSize * scale;
            const offset = (this.tileSize - scaledSize) / 2; // Center the scaled sprite

            // Render entity
            this.ctx.fillStyle = entity.color || '#f00';
            this.ctx.font = `${scaledSize}px monospace`;
            this.ctx.textAlign = 'center';
            this.ctx.textBaseline = 'middle';
            this.ctx.fillText(entity.symbol || 'E', screenX + this.tileSize / 2, screenY + this.tileSize / 2);

            // Render HP/Pleasure gauges above entity
            if (entity.hp !== undefined && entity.maxHp !== undefined) {
                // HP gauge
                const gaugeWidth = scaledSize;
                const gaugeHeight = 3 * scale;
                const gaugeY = screenY + offset - 8 * scale;

                const hpRatio = entity.hp / entity.maxHp;
                const gaugeX = screenX + offset;
                this.ctx.fillStyle = '#300';
                this.ctx.fillRect(gaugeX, gaugeY, gaugeWidth, gaugeHeight);
                this.ctx.fillStyle = hpRatio > 0.5 ? '#0f0' : (hpRatio > 0.25 ? '#ff0' : '#f00');
                this.ctx.fillRect(gaugeX, gaugeY, gaugeWidth * hpRatio, gaugeHeight);

                // Pleasure gauge (if enemy has maxPleasure)
                if (entity.maxPleasure !== undefined) {
                    const pleasureRatio = entity.pleasure / entity.maxPleasure;
                    const pleasureGaugeY = gaugeY + gaugeHeight + 1 * scale;
                    this.ctx.fillStyle = '#300';
                    this.ctx.fillRect(gaugeX, pleasureGaugeY, gaugeWidth, gaugeHeight);
                    this.ctx.fillStyle = '#f6c';
                    this.ctx.fillRect(gaugeX, pleasureGaugeY, gaugeWidth * pleasureRatio, gaugeHeight);
                }
            }
        });

        // Render player last (always visible)
        this.renderPlayer();

        // Render visual effects (on top of entities)
        this.renderEffects();

        // Render erosion overlay (pink mist — on top of world, below UI)
        this.renderErosionOverlay();

        // Render attack range highlights (only in PLAY mode, not in menus)
        if (this.game.gameState === 'PLAY') {
            this.renderAttackRange();
        }

        // Render UI overlays
        this.renderUI();

        // Update HTML UI elements
        this.game.updateHTMLUI();

        // Render minimap
        this.renderMinimap();
    }

    /**
     * Render the player character
     */
    renderPlayer() {
        // Get player's render position (already calculated in centerCamera)
        const playerRenderPos = this.game.player.getRenderPosition();

        // Calculate screen position using floating point camera
        const playerScreenX = (playerRenderPos.x - Math.floor(this.camera.x)) * this.tileSize - this.cameraOffsetX;
        const playerScreenY = (playerRenderPos.y - Math.floor(this.camera.y)) * this.tileSize - this.cameraOffsetY;

        // Calculate perspective scale for player
        const playerScale = this.getPerspectiveScale(playerRenderPos.y);
        const playerScaledSize = this.tileSize * playerScale;
        const playerOffset = (this.tileSize - playerScaledSize) / 2;

        // Try to render player image, fallback to text if not loaded
        const playerSprite = this.game.imageManager.getPlayerSprite(this.game.player.direction);
        if (playerSprite && this.game.imageManager.isLoaded()) {
            // Draw image with original aspect ratio (256×388)
            const spriteWidth = 256;
            const spriteHeight = 388;
            const aspectRatio = spriteHeight / spriteWidth;

            const scaledWidth = this.characterSize * playerScale;
            const scaledHeight = this.characterSize * aspectRatio * playerScale;

            // Center horizontally on the tile, align bottom to tile bottom
            const drawX = playerScreenX + (this.tileSize - scaledWidth) / 2;
            const drawY = playerScreenY + this.tileSize - scaledHeight;

            this.ctx.drawImage(
                playerSprite,
                drawX,
                drawY,
                scaledWidth,
                scaledHeight
            );
        } else {
            // Fallback to text rendering
            this.ctx.fillStyle = this.game.player.color;
            this.ctx.font = `${playerScaledSize}px monospace`;
            this.ctx.textAlign = 'center';
            this.ctx.textBaseline = 'middle';
            this.ctx.fillText(this.game.player.symbol, playerScreenX + this.tileSize / 2, playerScreenY + this.tileSize / 2);
        }
    }

    /**
     * Render attack range highlights
     * Shows which tiles entities can attack with direction indicators
     */
    renderAttackRange() {
        const directions = [
            [-1, -1], [0, -1], [1, -1],
            [-1, 0], [1, 0],
            [-1, 1], [0, 1], [1, 1]
        ];

        // Get player's render position for smooth attack range display
        const playerRenderPos = this.game.player.getRenderPosition();

        // Render player's attack range
        const playerDir = this.game.player.direction || { x: 0, y: -1 }; // Default facing up

        directions.forEach(([dx, dy]) => {
            const targetX = this.game.player.x + dx;  // Use logical position for tile checks
            const targetY = this.game.player.y + dy;

            if (targetX < 0 || targetX >= this.game.dungeon.width ||
                targetY < 0 || targetY >= this.game.dungeon.height) {
                return;
            }

            const tile = this.game.dungeon.tiles[targetY][targetX];
            if (!tile.visible) return;

            // Calculate screen position from player's render position + direction
            const rangeX = playerRenderPos.x + dx;
            const rangeY = playerRenderPos.y + dy;
            const screenX = (rangeX - Math.floor(this.camera.x)) * this.tileSize - this.cameraOffsetX;
            const screenY = (rangeY - Math.floor(this.camera.y)) * this.tileSize - this.cameraOffsetY;

            // Check if this direction matches player's facing
            const isFacingDirection = (dx === playerDir.x && dy === playerDir.y);

            // Highlight tile with colored border
            if (isFacingDirection) {
                // Bright yellow for facing direction
                this.ctx.strokeStyle = tile.entity ? '#ffff00' : 'rgba(255, 255, 0, 0.8)';
                this.ctx.lineWidth = 4;
            } else {
                // Dim yellow for other directions
                this.ctx.strokeStyle = tile.entity ? '#ffaa00' : 'rgba(255, 255, 0, 0.2)';
                this.ctx.lineWidth = 2;
            }
            this.ctx.strokeRect(screenX + 2, screenY + 2, this.tileSize - 4, this.tileSize - 4);

            // Targeting cursor for enemies (use player's logical position for check)
            if (tile.entity && tile.entity !== this.game.player) {
                this.ctx.fillStyle = isFacingDirection ? 'rgba(255, 0, 0, 0.5)' : 'rgba(255, 0, 0, 0.2)';
                this.ctx.fillRect(screenX, screenY, this.tileSize, this.tileSize);
            }
        });

        // Render kotonoha special effect range (e.g., random multi-hit)
        this.renderKotonohaEffectRange();

        // Render visible enemies' attack ranges
        this.game.turnManager.entities.forEach(entity => {
            if (entity === this.game.player || entity.dead) return;

            const entityTile = this.game.dungeon.tiles[entity.y]?.[entity.x];
            if (!entityTile || !entityTile.visible) return; // Only show if enemy is visible

            // Get enemy's render position for smooth attack range display
            const enemyRenderPos = entity.getRenderPosition();

            const enemyDir = entity.direction || { x: 0, y: 1 }; // Default facing down

            directions.forEach(([dx, dy]) => {
                const targetX = entity.x + dx;  // Use logical position for tile checks
                const targetY = entity.y + dy;

                if (targetX < 0 || targetX >= this.game.dungeon.width ||
                    targetY < 0 || targetY >= this.game.dungeon.height) {
                    return;
                }

                const tile = this.game.dungeon.tiles[targetY][targetX];
                if (!tile.visible) return;

                // Calculate screen position from enemy's render position + direction
                const rangeX = enemyRenderPos.x + dx;
                const rangeY = enemyRenderPos.y + dy;
                const screenX = (rangeX - Math.floor(this.camera.x)) * this.tileSize - this.cameraOffsetX;
                const screenY = (rangeY - Math.floor(this.camera.y)) * this.tileSize - this.cameraOffsetY;

                const isFacingDirection = (dx === enemyDir.x && dy === enemyDir.y);

                // Enemy attack range in red
                if (isFacingDirection) {
                    this.ctx.strokeStyle = 'rgba(255, 0, 0, 0.8)';
                    this.ctx.lineWidth = 3;
                } else {
                    this.ctx.strokeStyle = 'rgba(255, 0, 0, 0.15)';
                    this.ctx.lineWidth = 1;
                }
                this.ctx.strokeRect(screenX + 3, screenY + 3, this.tileSize - 6, this.tileSize - 6);

                // Warning if player is in enemy's facing direction
                if (isFacingDirection && targetX === this.game.player.x && targetY === this.game.player.y) {
                    this.ctx.fillStyle = 'rgba(255, 0, 0, 0.3)';
                    this.ctx.fillRect(screenX, screenY, this.tileSize, this.tileSize);
                }
            });
        });
    }

    /**
     * Render kotonoha special effect range (e.g., random multi-hit area)
     */
    renderKotonohaEffectRange() {
        // Only show if player has a weapon with kotonoha special effects
        if (!this.game.player.equipment.weapon || !this.game.player.equipment.weapon.getKotonohaSpecialEffects) {
            return;
        }

        const weapon = this.game.player.equipment.weapon;
        const specialEffects = weapon.getKotonohaSpecialEffects(KOTONOHA_MASTER);

        if (!specialEffects.front && !specialEffects.back) return;

        // Get player's render position
        const playerRenderPos = this.game.player.getRenderPosition();
        const playerDir = this.game.player.direction || { x: 0, y: -1 };

        // Combine effects (show the largest range)
        const effects = [];
        if (specialEffects.front) effects.push(specialEffects.front);
        if (specialEffects.back) effects.push(specialEffects.back);

        // Process each effect
        for (const effect of effects) {
            if (effect.type === 'randomMultiHit') {
                this.renderRandomMultiHitRange(effect, playerRenderPos, playerDir);
            } else if (effect.type === 'knockback' || effect.type === 'pull') {
                this.renderKnockbackPullRange(effect, playerRenderPos, playerDir);
            } else if (effect.type === 'charge') {
                this.renderChargeRange(effect, playerRenderPos, playerDir);
            } else if (effect.type === 'explode') {
                this.renderExplodeRange(effect, playerRenderPos, playerDir);
            }
        }
    }

    /**
     * Render random multi-hit effect range
     * @param {Object} effect - Effect parameters
     * @param {Object} playerRenderPos - Player's render position
     * @param {Object} playerDir - Player's facing direction
     */
    renderRandomMultiHitRange(effect, playerRenderPos, playerDir) {
        const { rangeWidth, rangeHeight, baseHits, scaleAffectsHits, scaleMultiplier } = effect;

        // Calculate number of hits
        let hitCount = baseHits;
        if (scaleAffectsHits && scaleMultiplier) {
            hitCount = Math.floor(baseHits * scaleMultiplier);
        }

        // Calculate range center (in front of player)
        const centerX = this.game.player.x + playerDir.x;
        const centerY = this.game.player.y + playerDir.y;

        const halfWidth = Math.floor(rangeWidth / 2);
        const halfHeight = Math.floor(rangeHeight / 2);

        // Render range tiles
        for (let ry = -halfHeight; ry <= halfHeight; ry++) {
            for (let rx = -halfWidth; rx <= halfWidth; rx++) {
                const tx = centerX + rx;
                const ty = centerY + ry;

                // Check bounds
                if (tx < 0 || tx >= this.game.dungeon.width ||
                    ty < 0 || ty >= this.game.dungeon.height) continue;

                const tile = this.game.dungeon.tiles[ty][tx];
                if (!tile.visible) continue;

                // Skip main target position (already shown by normal attack range)
                const isMainTarget = (tx === centerX && ty === centerY);

                // Calculate screen position
                const renderX = playerRenderPos.x + playerDir.x + rx;
                const renderY = playerRenderPos.y + playerDir.y + ry;
                const screenX = (renderX - Math.floor(this.camera.x)) * this.tileSize - this.cameraOffsetX;
                const screenY = (renderY - Math.floor(this.camera.y)) * this.tileSize - this.cameraOffsetY;

                // Draw range indicator
                if (tile.type !== 'wall') {
                    if (isMainTarget) {
                        // Main target - brighter orange
                        this.ctx.strokeStyle = 'rgba(255, 165, 0, 0.8)';
                        this.ctx.lineWidth = 3;
                    } else {
                        // Additional hit range - semi-transparent orange
                        this.ctx.strokeStyle = 'rgba(255, 165, 0, 0.4)';
                        this.ctx.lineWidth = 2;
                    }
                    this.ctx.strokeRect(screenX + 1, screenY + 1, this.tileSize - 2, this.tileSize - 2);

                    // Fill with very light orange for extra clarity
                    if (!isMainTarget) {
                        this.ctx.fillStyle = 'rgba(255, 165, 0, 0.1)';
                        this.ctx.fillRect(screenX, screenY, this.tileSize, this.tileSize);
                    }

                    // Highlight enemies in range
                    if (tile.entity && tile.entity !== this.game.player) {
                        this.ctx.fillStyle = isMainTarget ? 'rgba(255, 100, 0, 0.3)' : 'rgba(255, 165, 0, 0.2)';
                        this.ctx.fillRect(screenX, screenY, this.tileSize, this.tileSize);
                    }
                }
            }
        }

        // Draw hit count indicator in the center of the range
        const centerRenderX = playerRenderPos.x + playerDir.x;
        const centerRenderY = playerRenderPos.y + playerDir.y;
        const centerScreenX = (centerRenderX - Math.floor(this.camera.x)) * this.tileSize - this.cameraOffsetX;
        const centerScreenY = (centerRenderY - Math.floor(this.camera.y)) * this.tileSize - this.cameraOffsetY;

        // Draw hit count text
        this.ctx.font = 'bold 12px monospace';
        this.ctx.fillStyle = '#ffffff';
        this.ctx.strokeStyle = '#000000';
        this.ctx.lineWidth = 3;
        const text = `×${hitCount}`;
        const textWidth = this.ctx.measureText(text).width;
        const textX = centerScreenX + (this.tileSize - textWidth) / 2;
        const textY = centerScreenY + this.tileSize - 4;

        this.ctx.strokeText(text, textX, textY);
        this.ctx.fillText(text, textX, textY);
    }

    /**
     * Render knockback/pull range
     * @param {Object} effect - Effect parameters
     * @param {Object} playerRenderPos - Player's render position
     * @param {Object} playerDir - Player's facing direction
     */
    renderKnockbackPullRange(effect, playerRenderPos, playerDir) {
        const isKnockback = effect.type === 'knockback';
        const isPull = effect.type === 'pull';

        if (isKnockback) {
            // Show single target tile in front
            const targetX = this.game.player.x + playerDir.x;
            const targetY = this.game.player.y + playerDir.y;

            if (targetX >= 0 && targetX < this.game.dungeon.width &&
                targetY >= 0 && targetY < this.game.dungeon.height) {

                const tile = this.game.dungeon.tiles[targetY][targetX];
                if (!tile.visible) return;

                const renderX = playerRenderPos.x + playerDir.x;
                const renderY = playerRenderPos.y + playerDir.y;
                const screenX = (renderX - Math.floor(this.camera.x)) * this.tileSize - this.cameraOffsetX;
                const screenY = (renderY - Math.floor(this.camera.y)) * this.tileSize - this.cameraOffsetY;

                // Purple for knockback
                this.ctx.strokeStyle = 'rgba(138, 43, 226, 0.8)';
                this.ctx.lineWidth = 3;
                this.ctx.strokeRect(screenX + 1, screenY + 1, this.tileSize - 2, this.tileSize - 2);

                if (tile.entity && tile.entity !== this.game.player) {
                    this.ctx.fillStyle = 'rgba(138, 43, 226, 0.2)';
                    this.ctx.fillRect(screenX, screenY, this.tileSize, this.tileSize);
                }

                // Draw arrow indicating direction
                this.ctx.strokeStyle = 'rgba(138, 43, 226, 1)';
                this.ctx.lineWidth = 2;
                const centerX = screenX + this.tileSize / 2;
                const centerY = screenY + this.tileSize / 2;
                const arrowLen = this.tileSize / 3;
                this.ctx.beginPath();
                this.ctx.moveTo(centerX, centerY);
                this.ctx.lineTo(centerX + playerDir.x * arrowLen, centerY + playerDir.y * arrowLen);
                this.ctx.stroke();
            }
        } else if (isPull) {
            // Show range area
            const { rangeWidth, rangeHeight } = effect;
            const centerX = this.game.player.x + playerDir.x;
            const centerY = this.game.player.y + playerDir.y;

            const halfWidth = Math.floor(rangeWidth / 2);
            const halfHeight = Math.floor(rangeHeight / 2);

            for (let ry = -halfHeight; ry <= halfHeight; ry++) {
                for (let rx = -halfWidth; rx <= halfWidth; rx++) {
                    const tx = centerX + rx;
                    const ty = centerY + ry;

                    if (tx < 0 || tx >= this.game.dungeon.width ||
                        ty < 0 || ty >= this.game.dungeon.height) continue;

                    const tile = this.game.dungeon.tiles[ty][tx];
                    if (!tile.visible) continue;

                    const renderX = playerRenderPos.x + playerDir.x + rx;
                    const renderY = playerRenderPos.y + playerDir.y + ry;
                    const screenX = (renderX - Math.floor(this.camera.x)) * this.tileSize - this.cameraOffsetX;
                    const screenY = (renderY - Math.floor(this.camera.y)) * this.tileSize - this.cameraOffsetY;

                    // Cyan for pull
                    this.ctx.strokeStyle = 'rgba(0, 255, 255, 0.4)';
                    this.ctx.lineWidth = 2;
                    this.ctx.strokeRect(screenX + 1, screenY + 1, this.tileSize - 2, this.tileSize - 2);

                    if (tile.entity && tile.entity !== this.game.player) {
                        this.ctx.fillStyle = 'rgba(0, 255, 255, 0.2)';
                        this.ctx.fillRect(screenX, screenY, this.tileSize, this.tileSize);
                    }
                }
            }
        }
    }

    /**
     * Render charge range
     * @param {Object} effect - Effect parameters
     * @param {Object} playerRenderPos - Player's render position
     * @param {Object} playerDir - Player's facing direction
     */
    renderChargeRange(effect, playerRenderPos, playerDir) {
        const { distance, scaleAffectsDistance, scaleMultiplier } = effect;

        let chargeDist = distance;
        if (scaleAffectsDistance && scaleMultiplier) {
            chargeDist = Math.floor(distance * scaleMultiplier);
        }

        // Show charge path
        for (let i = 1; i <= chargeDist; i++) {
            const tx = this.game.player.x + playerDir.x * i;
            const ty = this.game.player.y + playerDir.y * i;

            if (tx < 0 || tx >= this.game.dungeon.width ||
                ty < 0 || ty >= this.game.dungeon.height) break;

            const tile = this.game.dungeon.tiles[ty][tx];
            if (!tile.visible) continue;

            const renderX = playerRenderPos.x + playerDir.x * i;
            const renderY = playerRenderPos.y + playerDir.y * i;
            const screenX = (renderX - Math.floor(this.camera.x)) * this.tileSize - this.cameraOffsetX;
            const screenY = (renderY - Math.floor(this.camera.y)) * this.tileSize - this.cameraOffsetY;

            // Red for charge path
            const alpha = 1 - (i / chargeDist) * 0.5; // Fade with distance
            this.ctx.strokeStyle = `rgba(255, 0, 0, ${alpha * 0.8})`;
            this.ctx.lineWidth = 3;
            this.ctx.strokeRect(screenX + 1, screenY + 1, this.tileSize - 2, this.tileSize - 2);

            this.ctx.fillStyle = `rgba(255, 0, 0, ${alpha * 0.15})`;
            this.ctx.fillRect(screenX, screenY, this.tileSize, this.tileSize);

            if (tile.entity && tile.entity !== this.game.player) {
                this.ctx.fillStyle = `rgba(255, 0, 0, ${alpha * 0.3})`;
                this.ctx.fillRect(screenX, screenY, this.tileSize, this.tileSize);
            }

            // Stop at wall
            if (tile.type === 'wall') break;
        }
    }

    /**
     * Render explode range
     * @param {Object} effect - Effect parameters
     * @param {Object} playerRenderPos - Player's render position
     * @param {Object} playerDir - Player's facing direction
     */
    renderExplodeRange(effect, playerRenderPos, playerDir) {
        const { pattern } = effect;

        // Determine explosion pattern
        const directions = pattern === 'cross'
            ? [[0, -1], [0, 1], [-1, 0], [1, 0]]  // 十字
            : [[-1, -1], [0, -1], [1, -1], [-1, 0], [1, 0], [-1, 1], [0, 1], [1, 1]]; // 全方向

        for (const [dx, dy] of directions) {
            const tx = this.game.player.x + dx;
            const ty = this.game.player.y + dy;

            if (tx < 0 || tx >= this.game.dungeon.width ||
                ty < 0 || ty >= this.game.dungeon.height) continue;

            const tile = this.game.dungeon.tiles[ty][tx];
            if (!tile.visible) continue;

            const renderX = playerRenderPos.x + dx;
            const renderY = playerRenderPos.y + dy;
            const screenX = (renderX - Math.floor(this.camera.x)) * this.tileSize - this.cameraOffsetX;
            const screenY = (renderY - Math.floor(this.camera.y)) * this.tileSize - this.cameraOffsetY;

            // Yellow for explosion
            this.ctx.strokeStyle = 'rgba(255, 255, 0, 0.8)';
            this.ctx.lineWidth = 3;
            this.ctx.strokeRect(screenX + 1, screenY + 1, this.tileSize - 2, this.tileSize - 2);

            this.ctx.fillStyle = 'rgba(255, 255, 0, 0.15)';
            this.ctx.fillRect(screenX, screenY, this.tileSize, this.tileSize);

            if (tile.entity && tile.entity !== this.game.player) {
                this.ctx.fillStyle = 'rgba(255, 255, 0, 0.3)';
                this.ctx.fillRect(screenX, screenY, this.tileSize, this.tileSize);
            }
        }

        // Draw warning on self (self damage)
        const selfScreenX = (playerRenderPos.x - Math.floor(this.camera.x)) * this.tileSize - this.cameraOffsetX;
        const selfScreenY = (playerRenderPos.y - Math.floor(this.camera.y)) * this.tileSize - this.cameraOffsetY;

        this.ctx.strokeStyle = 'rgba(255, 0, 0, 0.6)';
        this.ctx.lineWidth = 2;
        this.ctx.strokeRect(selfScreenX + 4, selfScreenY + 4, this.tileSize - 8, this.tileSize - 8);
    }

    /**
     * Render UI overlays
     */
    renderUI() {
        // UI is handled by HTML overlay, but kept for future canvas UI
    }

    /**
     * Render minimap
     */
    renderMinimap() {
        if (this.game.minimap) {
            this.game.minimap.render();
        }
    }
}
