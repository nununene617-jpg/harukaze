
import { Enemy } from './enemy.js';

export class Villager extends Enemy {
    constructor(x, y) {
        super(x, y, 'Villager', 'stationary'); // Stationary NPC

        this.name = '村人';
        this.symbol = '人';
        this.color = '#ff69b4'; // Pink
        this.isVillager = true;
        this.isShopkeeper = false;

        // Villager stats (invincible-ish)
        this.maxHp = 999;
        this.hp = 999;
        this.atk = 0;
        this.def = 999;
        this.expValue = 0;

        // Dialogue state
        this.dialogueIndex = 0;
        this.dialogues = [
            "こんにちは、ナズナちゃん。ダンジョンには気をつけてね。",
            [
                "昔々、この村は平和だったの。",
                "でもね、ある日突然、あのダンジョンが現れたのよ。",
                "最初は小さな穴だったわ。",
                "村の子供たちが遊び場にしていたくらいね。",
                "でも、夜になると奇妙な音が聞こえるようになったの。",
                "それはまるで、地底からの叫び声のようだったわ。",
                "そして、家畜がいなくなり始めた。",
                "最初は鶏、次は山羊...",
                "村人たちは恐れたわ。",
                "勇者様にお願いしようともしたけれど...",
                "誰も戻ってこなかったの。",
                "ナズナちゃん、あなたも気をつけて。",
                "あの場所には、人の心をおかしくする何かがあるわ。",
                "欲に溺れないで。",
                "快楽に溺れないで。",
                "自分を見失わないでね。",
                "私たちには祈ることしかできないけれど...",
                "あなたの無事を、心から祈っているわ。"
            ],
            "私の家伝の秘薬があれば...いや、なんでもないわ。"
        ];

        // Override behavior to be purely passive
        this.behavior = {
            getAction: () => ({ type: 'wait' })
        };
    }

    /**
     * Get next dialogue line (cycling)
     */
    getNextDialogue() {
        const line = this.dialogues[this.dialogueIndex];
        this.dialogueIndex = (this.dialogueIndex + 1) % this.dialogues.length;
        return line;
    }
}
