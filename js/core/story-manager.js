/**
 * Story Manager
 * Manages game progression flags and dungeon unlocks.
 */
export class StoryManager {
    constructor() {
        // Story Phases:
        // 0: Initial (Tutorial/Intro)
        // 1: Main Story (Target 13F)
        // 2: Post-13F (Target 25F)
        // 3: Post-25F (Target 50F / True End)
        this.phase = 0;

        // Progression Flags
        this.flags = {
            introSeen: false,
            cleared13F: false,
            cleared25F: false,
            cleared50F: false,
            metFinalBoss: false
        };

        // Dynamic dungeon settings based on phase
        this.dungeonConfig = {
            maxFloor: 13,
            allowSubDungeon: false
        };
    }

    /**
     * Advance story phase
     */
    advancePhase() {
        this.phase++;
        this.updateConfig();
    }

    /**
     * Update dungeon configuration based on current phase/flags
     */
    updateConfig() {
        if (this.flags.cleared25F) {
            this.dungeonConfig.maxFloor = 50; // Unlock True Dungeon
            this.phase = 3;
        } else if (this.flags.cleared13F) {
            this.dungeonConfig.maxFloor = 25; // Unlock Mid Dungeon
            this.phase = 2;
        } else {
            this.dungeonConfig.maxFloor = 13; // Initial
            this.phase = 1;
        }
    }

    /**
     * Check if a specific floor is the final floor for current story
     */
    isFinalFloor(floor) {
        return floor === this.dungeonConfig.maxFloor;
    }

    /**
     * Serialize for saving
     */
    serialize() {
        return {
            phase: this.phase,
            flags: this.flags
        };
    }

    /**
     * Deserialize from save data
     */
    deserialize(data) {
        if (!data) return;
        this.phase = data.phase || 0;
        this.flags = data.flags || {
            introSeen: false,
            cleared13F: false,
            cleared25F: false,
            cleared50F: false
        };
        this.updateConfig();
    }
}
