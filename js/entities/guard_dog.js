import { Enemy } from './enemy.js';

export class GuardDog extends Enemy {
    constructor(x, y) {
        super(x, y, 'GuardDog', 'active'); // Always active

        this.name = '番犬';
        this.symbol = '犬';
        this.color = '#ff4400'; // Orange-Red

        // High stats
        this.maxHp = 100;
        this.hp = 100;
        this.atk = 50;
        this.def = 20;
        this.expValue = 500;

        this.speed = 2; // 2 actions per turn

        // Combat stats
        this.attackType = 'power';
        this.attackWeights = [90, 10, 0];

        this.isGuardDog = true;
    }
}
