import { StandardBehavior } from './StandardBehavior.js';
import { SkillBehavior } from './SkillBehavior.js';

export class BehaviorFactory {
    static behaviors = {};

    static initialize() {
        this.register('standard', new StandardBehavior());
        this.register('skill_user', new SkillBehavior());
        // Register other behaviors here
        // this.register('slime', new SlimeBehavior());
    }

    static register(name, behavior) {
        this.behaviors[name] = behavior;
    }

    static get(name) {
        if (!this.behaviors['standard']) {
            this.initialize();
        }
        return this.behaviors[name] || this.behaviors['standard'];
    }
}
