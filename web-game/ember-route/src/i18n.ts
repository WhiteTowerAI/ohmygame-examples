import { CARDS, type CardId } from './game/cards';
import type { FoeId, Move } from './game/foes';

export type Language = 'en' | 'zh';

const en = {
  gameTitle: 'Ember Route',
  tagline: 'Keep your furnace hot and ride the line to the Cold Engine.',
  newRun: 'New run',
  continueRun: 'Continue',
  startOver: 'Start over? The current run will be lost.',
  confirm: 'Start over',
  cancel: 'Cancel',
  howToPlay: 'How to play',
  rule1: 'Every card adds heat to your furnace. It holds 10.',
  rule2: 'At 7 or more the furnace is Blazing, and many cards hit harder.',
  rule3: 'Once a turn, Vent: all your heat becomes Steam, which blocks damage until your next turn.',
  rule4: 'Heat you keep cools by 3 when your next turn starts.',
  rule5: 'Foes show their next move. Scorch burns a foe each time it moves.',
  best: 'Best: stop {stop} of {total}',
  wins: 'Wins: {wins}',
  settings: 'Settings',
  sound: 'Sound',
  motion: 'Motion',
  language: 'Language',
  toTitle: 'Back to title',
  close: 'Close',
  on: 'On',
  off: 'Off',
  stop: 'Stop {stop} / {total}',
  depot: 'Depot',
  terminus: 'Terminus',
  heat: 'Heat',
  blazing: 'Blazing',
  steam: 'Steam',
  guard: 'Guard',
  scorch: 'Scorch',
  vent: 'Vent',
  endTurn: 'End turn',
  tooHot: 'Too hot',
  chooseFoe: 'Choose a foe',
  deck: 'Deck',
  drawPile: 'Draw pile',
  discardPile: 'Discard pile',
  cardsCount: '{count} cards',
  yourTurn: 'Your turn',
  fury: 'Enraged',
  intentAttack: 'Attacks for {damage}',
  intentHits: 'Attacks {hits} times for {damage}',
  intentGuard: 'Raises Guard by {amount}',
  intentSmother: 'Pushes {amount} heat into your furnace',
  intentAsh: 'Adds {amount} Ash to your discard pile',
  intentInhale: 'Swallows your heat as Guard',
  rewardTitle: 'Take a card',
  skip: 'Skip',
  mend: 'Mend',
  mendText: 'Heal {amount} HP.',
  temper: 'Temper',
  temperText: 'A card costs 1 less heat.',
  strip: 'Strip',
  stripText: 'Remove a card from your deck.',
  pickTemper: 'Choose a card to temper',
  pickStrip: 'Choose a card to remove',
  back: 'Back',
  wonTitle: 'The Cold Engine is out',
  wonLine: 'The line is warm again.',
  lostTitle: 'Your fire went out',
  lostLine: 'Stopped at stop {stop} of {total}.',
  turns: 'Turns',
  damage: 'Damage dealt',
  vents: 'Vents',
  storageError: 'This browser cannot save progress.',
  hpLabel: '{hp} of {max} HP',
  foeLabel: '{name}, {hp} of {max} HP. Next: {intent}',
  cardLabel: '{name}, heat {heat}. {text}',
  // Card text parts
  deal: 'Deal {n}.',
  dealHits: 'Deal {n} × {hits}.',
  dealAll: 'Deal {n} to all foes.',
  gainSteam: 'Gain {n} Steam.',
  applyScorch: 'Scorch {n}.',
  applyScorchAll: 'Scorch {n} on all foes.',
  drawCards: 'Draw {n}.',
  cool: 'Cool {n}.',
  blazeBonus: 'Blazing: +{n}.',
  backdraftText: 'Deal damage equal to your Steam.',
  dischargeText: 'Deal twice your heat, then empty the furnace.',
  ashText: 'Does nothing. Burns away when played.',
  tempered: 'Tempered',
};

type TextKey = keyof typeof en;

const zh: Record<TextKey, string> = {
  gameTitle: '余烬之路',
  tagline: '守住炉火，沿着铁路一路烧到寒铁机车。',
  newRun: '新的旅程',
  continueRun: '继续',
  startOver: '重新开始？当前旅程将会丢失。',
  confirm: '重新开始',
  cancel: '取消',
  howToPlay: '玩法',
  rule1: '每张牌都会给炉子加温，炉温最高 10。',
  rule2: '炉温达到 7 即为炽燃，许多牌会更强。',
  rule3: '每回合可排汽一次：炉温全部化为蒸汽，在你下回合前抵挡伤害。',
  rule4: '保留的炉温会在下回合开始时降低 3。',
  rule5: '敌人会显示下一步行动。灼烧会在敌人每次行动时造成伤害。',
  best: '最佳：第 {stop} / {total} 站',
  wins: '通关：{wins} 次',
  settings: '设置',
  sound: '声音',
  motion: '动画',
  language: '语言',
  toTitle: '回到标题',
  close: '关闭',
  on: '开',
  off: '关',
  stop: '第 {stop} / {total} 站',
  depot: '补给站',
  terminus: '终点站',
  heat: '炉温',
  blazing: '炽燃',
  steam: '蒸汽',
  guard: '护甲',
  scorch: '灼烧',
  vent: '排汽',
  endTurn: '结束回合',
  tooHot: '炉温过高',
  chooseFoe: '选择目标',
  deck: '牌组',
  drawPile: '抽牌堆',
  discardPile: '弃牌堆',
  cardsCount: '{count} 张',
  yourTurn: '你的回合',
  fury: '狂暴',
  intentAttack: '攻击 {damage}',
  intentHits: '攻击 {hits} 次，每次 {damage}',
  intentGuard: '获得 {amount} 护甲',
  intentSmother: '使你的炉温 +{amount}',
  intentAsh: '向你的弃牌堆加入 {amount} 张灰烬',
  intentInhale: '吸走你的炉温，化为护甲',
  rewardTitle: '选一张牌',
  skip: '跳过',
  mend: '修整',
  mendText: '回复 {amount} 点生命。',
  temper: '淬火',
  temperText: '一张牌的炉温 −1。',
  strip: '精简',
  stripText: '从牌组移除一张牌。',
  pickTemper: '选择要淬火的牌',
  pickStrip: '选择要移除的牌',
  back: '返回',
  wonTitle: '寒铁机车熄火了',
  wonLine: '铁路重新温暖起来。',
  lostTitle: '炉火熄灭了',
  lostLine: '止步于第 {stop} / {total} 站。',
  turns: '回合',
  damage: '造成伤害',
  vents: '排汽',
  storageError: '此浏览器无法保存进度。',
  hpLabel: '生命 {hp} / {max}',
  foeLabel: '{name}，生命 {hp} / {max}。下一步：{intent}',
  cardLabel: '{name}，炉温 {heat}。{text}',
  deal: '造成 {n} 点伤害。',
  dealHits: '造成 {n} 点伤害 {hits} 次。',
  dealAll: '对所有敌人造成 {n} 点伤害。',
  gainSteam: '获得 {n} 点蒸汽。',
  applyScorch: '灼烧 {n}。',
  applyScorchAll: '所有敌人灼烧 {n}。',
  drawCards: '抽 {n} 张牌。',
  cool: '降温 {n}。',
  blazeBonus: '炽燃：+{n}。',
  backdraftText: '造成等同于你蒸汽值的伤害。',
  dischargeText: '造成两倍炉温的伤害，然后清空炉膛。',
  ashText: '没有效果，打出后烧尽。',
  tempered: '已淬火',
};

export const TEXT: Record<Language, Record<TextKey, string>> = { en, zh };

export const CARD_NAMES: Record<Language, Record<CardId, string>> = {
  en: {
    swing: 'Hammer Swing', hiss: 'Hiss', bellows: 'Bellows', douse: 'Douse',
    coal: 'Coal Toss', lash: 'Ember Lash', brand: 'Firebrand', blast: 'Furnace Blast',
    backdraft: 'Backdraft', stoke: 'Stoke', wall: 'Iron Wall', flare: 'Flare',
    discharge: 'Discharge', sparks: 'Sparks', slag: 'Slag Shield', cinder: 'Cinder Shot',
    wind: 'Night Wind', ash: 'Ash',
  },
  zh: {
    swing: '抡锤', hiss: '嘶汽', bellows: '风箱', douse: '浇熄',
    coal: '掷煤', lash: '余烬鞭', brand: '火把', blast: '炉门爆焰',
    backdraft: '回火', stoke: '添煤', wall: '铁壁', flare: '信号焰',
    discharge: '泄压', sparks: '火星四溅', slag: '熔渣盾', cinder: '飞烬',
    wind: '夜风', ash: '灰烬',
  },
};

export const FOE_NAMES: Record<Language, Record<FoeId, string>> = {
  en: {
    sprite: 'Soot Sprite', hound: 'Scrap Hound', bat: 'Smog Bat', knight: 'Rust Knight',
    golem: 'Coal Golem', wraith: 'Lamp Wraith', engine: 'The Cold Engine',
  },
  zh: {
    sprite: '煤烟精', hound: '废铁猎犬', bat: '烟雾蝙蝠', knight: '锈蚀骑士',
    golem: '煤块魔像', wraith: '提灯幽魂', engine: '寒铁机车',
  },
};

export function text(language: Language, key: TextKey, values: Record<string, string | number> = {}): string {
  return TEXT[language][key].replace(/\{(\w+)\}/g, (match, name: string) => values[name] === undefined ? match : String(values[name]));
}

export interface CardLine {
  text: string;
  /** A Blazing bonus line, lit up while the furnace is Blazing. */
  blaze?: boolean;
}

/** The rules text of a card, one sentence per line, built from its data. */
export function cardLines(language: Language, id: CardId): CardLine[] {
  const def = CARDS[id];
  const say = (key: TextKey, values: Record<string, string | number> = {}) => ({ text: text(language, key, values) });
  const lines: CardLine[] = [];
  if (def.heat < 0) lines.push(say('cool', { n: -def.heat }));
  if (def.damage !== undefined) {
    if (def.all) lines.push(say('dealAll', { n: def.damage }));
    else if (def.hits) lines.push(say('dealHits', { n: def.damage, hits: def.hits }));
    else lines.push(say('deal', { n: def.damage }));
  }
  if (def.special === 'backdraft') lines.push(say('backdraftText'));
  if (def.special === 'discharge') lines.push(say('dischargeText'));
  if (def.special === 'ash') lines.push(say('ashText'));
  if (def.scorch) lines.push(say(def.all ? 'applyScorchAll' : 'applyScorch', { n: def.scorch }));
  if (def.steam !== undefined) lines.push(say('gainSteam', { n: def.steam }));
  if (def.draw) lines.push(say('drawCards', { n: def.draw }));
  if (def.blaze) lines.push({ text: text(language, 'blazeBonus', { n: def.blaze }), blaze: true });
  return lines;
}

/** A short description of a foe's next move, for labels and tooltips. */
export function describeMove(language: Language, move: Move, damage: number): string {
  const parts: string[] = [];
  if (move.inhale) parts.push(text(language, 'intentInhale'));
  if (move.attack !== undefined) {
    parts.push(move.hits ? text(language, 'intentHits', { damage, hits: move.hits }) : text(language, 'intentAttack', { damage }));
  }
  if (move.guard) parts.push(text(language, 'intentGuard', { amount: move.guard }));
  if (move.smother) parts.push(text(language, 'intentSmother', { amount: move.smother }));
  if (move.ash) parts.push(text(language, 'intentAsh', { amount: move.ash }));
  return parts.join(language === 'zh' ? '，' : '. ');
}

export function isLanguage(value: unknown): value is Language {
  return value === 'en' || value === 'zh';
}

/** A ?lang= link wins, then the browser's language. */
export function defaultLanguage(): Language {
  try {
    const requested = new URLSearchParams(globalThis.location?.search ?? '').get('lang');
    if (isLanguage(requested)) return requested;
    return globalThis.navigator?.language?.toLowerCase().startsWith('zh') ? 'zh' : 'en';
  } catch {
    return 'en';
  }
}
