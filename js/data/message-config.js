
/**
 * Game Message Configuration
 * Centralized repository for all game text strings.
 * Supports parameter substitution using {paramName} syntax.
 */

export const MESSAGES = {
    // Combat Messages
    COMBAT: {
        ATTACK: "{attacker}の攻撃！",
        HIT: "{target}に{damage}のダメージ！",
        PLEASURE_HIT: "{target}に{damage}の快楽ダメージ！",
        MISS: "{target}にかわされた！",
        CRITICAL: "会心の一撃！ {target}に{damage}のダメージ！",
        DEFEAT: "{target}を倒した！",
        PLAYER_DEFEAT: "ナズナは力尽きた...",
        NO_EFFECT: "{target}には効果がないようだ。",
        HEAL: "{target}の傷が{amount}回復した！",
        HEAL: "{target}の傷が{amount}回復した！",
        LEVEL_UP: "ナズナはレベル{level}になった！ HP+ {hp}, 力+ {str}",
        EXP_GAIN: "{exp}の経験値を得た。",
        CLIMAX_PENALTY: "絶頂の余韻で動けない... (残り{turns}ターン)",
        CLIMAX_RECOVER: "快楽が少し落ち着いた。"
    },

    // Item Messages
    ITEM: {
        PICKUP: "{item}を拾った。",
        USE: "{item}を使った。",
        EQUIP: "{item}を装備した。",
        UNEQUIP: "{item}を外した。",
        THROW: "{item}を投げた！",
        DROP: "{item}を置いた。",
        SWAP: "{item1}と{item2}を交換した。",
        FULL_INVENTORY: "持ち物がいっぱいで拾えない！",
        NO_ITEM: "アイテムがない！",
        CANNOT_USE: "それは使えない。",
        CANNOT_EQUIP: "それは装備できない。",
        NOTHING_HAPPENED: "何も起こらなかった。",
        IDENTIFY: "{item}は{identifiedName}だった！"
    },

    // Dungeon & Environment
    DUNGEON: {
        STAIRS: "階段だ。降りて次の階へ進みますか？",
        DESCEND: "階段を降りた。",
        TRAP_DISCOVERED: "{trap}を見つけた！",
        TRAP_ACTIVATE: "{trap}を踏んでしまった！",
        WALL_DIG: "壁を掘った。",
        TRAP_DISCOVERED: "{trap}を見つけた！",
        TRAP_ACTIVATE: "{trap}を踏んでしまった！",
        WALL_DIG: "壁を掘った。",
        WALL_HARD: "この壁は硬すぎて掘れない。",
        ALREADY_FLOOR: "そこは既に床だ。",
        FOOT_INFO: "足元: {item}",
        NO_FOOT_ITEM: "足元には何もない。",
        STAIRS_FOUND: "階段を発見した。降りますか？ (Z:はい X:いいえ)",
        WATCHDOG_APPEAR: "どこからともなく番犬が現れた！",
        ENEMY_ALERT_OFF: "{name}は警戒を解いた。",
        SENSE_PRESENCE: "どこかで気配がした..."
    },

    // Actions
    ACTION: {
        USE_FAIL: "{item}は使えない。",
        ITEM_NOT_FOUND: "アイテムが見つからない。",
        EQUIP: "{item}を装備した。",
        UNEQUIP: "{item}を外した。",
        SLOT_MISSING: "装備スロットが指定されていない。",
        THROW: "{actor}は{item}を投げた！",
        THROW_HIT_WALL: "壁に当たった！",
        ITEM_DROP: "{item}は地面に落ちた。",
        ITEM_ROLL: "{item}は地面に転がった。",
        ITEM_VANISH: "{item}は弾かれて消滅した...",
        ITEM_VANISH_SIMPLE: "{item}は消滅した...",
        THROW_HIT: "{target}に当たった！",
        THROW_HIT_DAMAGE: "{actor}の投げた{item}が{target}に命中！",
        FOOT_EMPTY: "足元にアイテムがない。",
        SWAP: "{item1}と{item2}を交換した。",
        SHOP_GUARD: "{name}が入り口に立った。",
        FOOT_DROP_FAIL: "足元には既にアイテムがある。",
        FOOT_DROP: "{item}を足元に置いた。"
    },

    // Shop
    SHOP: {
        WELCOME: "いらっしゃいませ！",
        CONFIRM_BUY_SELL: "{name}:「お会計は {buy} 銭、買取は {sell} 銭だ。差額 {diff} 銭をもらうが、よいかね？」",
        CONFIRM_BUY_SELL_RECEIVE: "{name}:「お会計は {buy} 銭、買取は {sell} 銭だ。差額 {diff} 銭を渡すが、よいかね？」",
        CONFIRM_OFFSET: "{name}:「お会計と買取で相殺だ。よいかね？」",
        CONFIRM_BUY: "{name}:「お会計は {amount} 銭になります。よろしいですか？」",
        CONFIRM_SELL: "{name}:「床のアイテムを {amount} 銭で買い取ろうか？」",
        THIEF: "泥棒！待てーっ！",
        ANGRY: "{name}は激怒した！",
        ITEM_INFO: "{item}（{price}文）が落ちている。",
        PICKUP_CONFIRM: "{item}（{price}銭）を拾いますか？"
    },

    // System & Menu
    SYSTEM: {
        WELCOME: "ハルカゼノナズナへようこそ！",
        VILLAGE_ENTER: "村に戻ってきた。",
        DUNGEON_ENTER: "ダンジョン {floor}階 に降り立った。",
        GAME_OVER: "あなたは力尽きた...",
        GAME_OVER_BY: "{source}に無様に敗北した...",
        SAVE: "冒険の記録を保存した。",
        LOAD: "冒険の記録を読み込んだ。",
        GAME_SAVED: "ゲームを保存しました。",
        GAME_LOADED: "ゲームをロードしました。",
        NO_SAVE_DATA: "セーブデータがありません。",
        SAVE_ERROR: "セーブに失敗しました。",
        LOAD_ERROR: "ロードに失敗しました。",
        TURN_ERROR: "エラーが発生しました。ターンを強制終了します。",
        DEBUG_SUMMON: "{type}をデバッグ召喚した！"
    },

    // Skills & Effects
    SKILL: {
        ACTIVATE: "{user}は{skill}を使った！",
        KOTONOHA_SET: "{weapon}に「{kotonoha}」をセットした！",
        KOTONOHA_REMOVE: "コトノハを外した。",
        NO_SLOT: "空きスロットがない！",

        // Special Effects
        EXTRA_HIT: "{target}にも{damage}のダメージ！",
        CLIMAX_SUBMIT: "{target}は快楽に屈し、絶頂した！",
        CLIMAX_STUN: "{target}は快楽に耐えきれず、動けなくなった！",
        KNOCKBACK: "{target}を{distance}マス押し出した！",
        RECOIL_BACK: "反動で後退した！",
        PULL_HIT: "{count}体の敵を引き寄せた！",
        PULL_SELF: "自分も引き寄せられた！",
        CHARGE_START: "突進開始！",
        WALL_HIT: "壁に激突！ {damage}のダメージを受けた！",
        EXPLODE: "爆発！",
        EXPLODE_RECOIL: "爆発の反動で{damage}のダメージを受けた！",
        PARALYSIS_APPLIED: "{target}は金縛りになった！",
        POISON_APPLIED: "{target}は毒におかされた！(5ターン)",

        // Fude (Brush) Actions
        FUDE_NO_EQUIP: "筆を装備していない！",
        FUDE_LIMIT: "快楽が限界に近く、筆を振るえない！",
        FUDE_COST_PLEASURE: "墨汁不足！快楽を代償に筆を振るう... (快楽+{value})",
        FUDE_NO_PLEASURE: "快楽が足りない！",
        FUDE_HIT: "{item}の弾が{target}に命中！",
        FUDE_HIT_WALL: "弾は壁に消えた。",
        FUDE_MISS: "弾は誰にも当たらず消えた。",
        FUDE_INK_RECOVER: "墨汁を1得た。",
        STATUS_APPLIED: "{target}は{status}状態になった！",
        STATUS_PARALYSIS: "金縛り",
        STATUS_POISON: "毒",
        STATUS_GENERIC: "状態異常",
        ELEMENT_FIRE_HIT: "{target}は炎に包まれた！",
        KOTONOHA_FULL: "コトノハ「{name}」はスタック上限だ。"
    },

    // Target Selection & Menu Prompts
    MENU: {
        TARGET_PROMPT: "ターゲットを選択してください。",
        ENHANCE_PROMPT: "強化するアイテムを選択してください。",
        IDENTIFY_PROMPT: "識別するアイテムを選択してください。",
        BLESS_PROMPT: "祝福するアイテムを選択してください。",

        CONFIRM_TITLE: "【確認】",
        CONFIRM_ENHANCE: "を強化しますか？",
        CONFIRM_IDENTIFY: "を識別しますか？",
        CONFIRM_BLESS: "を祝福しますか？",
        CONFIRM_USE: "を使用しますか？",
        CONFIRM_CONTROLS: "[↑↓: 選択 Z: 決定 X: キャンセル]",

        CANCELLED: "キャンセルしました。",

        ENHANCE_FAIL_TYPE: "このアイテムは強化できない。",
        ENHANCE_FAIL_ACCESSORY: "装飾品は強化できない。",
        ENHANCE_SUCCESS: "{item}を強化した！",
        ENHANCE_LIMIT: "これ以上強化できない。(上限+99)",

        IDENTIFY_SUCCESS: "{item}を識別した！",
        BLESS_SUCCESS: "{item}を祝福した！",

        STAIRS_PROMPT: "階段を降りますか？ (Z: はい X: いいえ)",
        STAIRS_DESCEND: "{floor}階に降りた。",
        STAIRS_CANCEL: "階段を降りるのをやめた。"
    }
};

/**
 * Helper function to retrieve and format messages
 * @param {string} key - Dot-separated key (e.g., "COMBAT.HIT")
 * @param {Object} params - Object containing values to substitute (e.g., { target: "Slime", damage: 10 })
 * @returns {string} Formatted message
 */
export function getMessage(key, params = {}) {
    const keys = key.split('.');
    let msg = MESSAGES;

    // Navigate the object tree
    for (const k of keys) {
        if (msg[k] === undefined) {
            console.warn(`Message key not found: ${key}`);
            return key; // Return key as fallback
        }
        msg = msg[k];
    }

    if (typeof msg !== 'string') {
        console.warn(`Message key does not point to a string: ${key}`);
        return key;
    }

    // Substitute parameters
    // Replaces {paramName} with values from params object
    return msg.replace(/\{(\w+)\}/g, (match, p1) => {
        return params[p1] !== undefined ? params[p1] : match;
    });
}
