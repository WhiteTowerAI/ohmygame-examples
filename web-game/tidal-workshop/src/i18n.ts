// Every line of interface text, in English and Simplified Chinese.

import type { DebrisKind, UpgradeId } from './game/rules';

export type Language = 'en' | 'zh';

const en = {
  gameTitle: 'Tidal Workshop',
  tagline: 'Tow the harbor’s salvage home before the tide runs out.',
  newSeason: 'New season',
  continueSeason: 'Continue',
  startOver: 'Start a new season? The current one will be lost.',
  confirm: 'Start over',
  cancel: 'Cancel',
  howToPlay: 'How to play',
  rule1: 'Hold the mouse or a finger on the water and the tug sails toward it. Arrow keys or WASD work too.',
  rule2: 'Bump into floating salvage to hook it onto your tow line.',
  rule3: 'Bring the line into the ring at the workshop pier to unload. Every extra item adds 10% to the whole load.',
  rule4: 'A line dragged over rocks, dry sand or a ferry snaps, and the end of it floats away. Hard bumps cost the last item.',
  rule5: 'The tide falls as the clock runs down, and sandbars rise out of the water. Meet each tide’s quota to keep the season going.',
  best: 'Best season: {score}',
  wins: 'Seasons finished: {wins}',
  settings: 'Settings',
  sound: 'Sound',
  motion: 'Screen shake',
  language: 'Language',
  toTitle: 'Back to title',
  close: 'Close',
  resume: 'Resume',
  paused: 'Paused',
  on: 'On',
  off: 'Off',
  tide: 'Tide {tide} / {total}',
  tideShort: 'Tide {tide}',
  towLine: 'Tow line',
  deliver: 'Deliver {quota} before low tide',
  ferriesToday: 'Ferries cross the bay from this tide',
  treasureToday: 'Something shiny washes up from this tide',
  go: 'Go!',
  quotaMet: 'Quota met!',
  lineFull: 'Tow line full: unload at the pier',
  snapped: 'Line snapped!',
  bumped: 'Bump!',
  saved: 'Bumper',
  ferryComing: 'Ferry!',
  treasure: 'Diving helmet spotted!',
  lastSeconds: 'Low tide soon!',
  lowTide: 'Low tide',
  delivered: 'Delivered',
  bestChain: 'Longest line',
  lostAtSea: 'Left at sea',
  items: '{count} items',
  quotaMissed: 'Quota missed',
  toWorkshop: 'To the workshop',
  seeResults: 'Continue',
  workshop: 'Workshop',
  nextTide: 'Next: tide {tide}',
  setSail: 'Set sail',
  level: 'Level {level}',
  maxed: 'Maxed',
  seasonWon: 'Season complete!',
  seasonLost: 'The season ends',
  wonLine: 'All six tides met. The harbor is spotless.',
  lostLine: 'Tide {tide} fell short of its quota.',
  score: 'Season total',
  newBest: 'New best!',
  playAgain: 'New season',
  saveFailed: 'This browser won’t save progress.',
  chain: '×{multiplier}',
};

type Key = keyof typeof en;

const zh: Record<Key, string> = {
  gameTitle: '潮汐工坊',
  tagline: '赶在潮水退去前，把港湾里的漂流物拖回家。',
  newSeason: '新的季节',
  continueSeason: '继续',
  startOver: '开始新的季节？当前进度会丢失。',
  confirm: '重新开始',
  cancel: '取消',
  howToPlay: '玩法',
  rule1: '在水面上按住鼠标或手指，拖船就会朝那里开。也可以用方向键或 WASD。',
  rule2: '撞上漂浮的货物，就能把它挂上拖绳。',
  rule3: '把拖绳带进工坊码头前的圆圈里卸货。每多一件，整批多算 10%。',
  rule4: '拖绳刮过礁石、露出的沙洲或渡轮会断开，断开后面的货物会漂走。撞得太狠会丢掉最后一件。',
  rule5: '时间流逝、潮水下落，沙洲会慢慢露出水面。每一潮都要达到指标，季节才能继续。',
  best: '最佳季节：{score}',
  wins: '完成季节：{wins}',
  settings: '设置',
  sound: '声音',
  motion: '屏幕震动',
  language: '语言',
  toTitle: '返回标题',
  close: '关闭',
  resume: '继续',
  paused: '已暂停',
  on: '开',
  off: '关',
  tide: '第 {tide} / {total} 潮',
  tideShort: '第 {tide} 潮',
  towLine: '拖绳',
  deliver: '退潮前送回 {quota}',
  ferriesToday: '从这一潮起，渡轮会穿过港湾',
  treasureToday: '从这一潮起，会冲来闪亮的宝贝',
  go: '出发！',
  quotaMet: '指标达成！',
  lineFull: '拖绳满了：回码头卸货',
  snapped: '拖绳断了！',
  bumped: '撞了！',
  saved: '护舷',
  ferryComing: '渡轮！',
  treasure: '发现潜水头盔！',
  lastSeconds: '快退潮了！',
  lowTide: '退潮',
  delivered: '送回',
  bestChain: '最长拖绳',
  lostAtSea: '留在海上',
  items: '{count} 件',
  quotaMissed: '未达指标',
  toWorkshop: '回工坊',
  seeResults: '继续',
  workshop: '工坊',
  nextTide: '下一潮：第 {tide} 潮',
  setSail: '出航',
  level: '{level} 级',
  maxed: '已满级',
  seasonWon: '季节完成！',
  seasonLost: '季节结束',
  wonLine: '六潮指标全部达成，港湾干干净净。',
  lostLine: '第 {tide} 潮没有达到指标。',
  score: '季节总计',
  newBest: '新纪录！',
  playAgain: '新的季节',
  saveFailed: '这个浏览器无法保存进度。',
  chain: '×{multiplier}',
};

export const TEXT: Record<Language, Record<Key, string>> = { en, zh };

export function text(language: Language, key: Key, values: Record<string, string | number> = {}): string {
  return TEXT[language][key].replace(/\{(\w+)\}/g, (_, name: string) => String(values[name] ?? ''));
}

/** Upgrade names and what the numbers on each card measure. */
export const UPGRADE_TEXT: Record<Language, Record<UpgradeId, { name: string; stat: string }>> = {
  en: {
    engine: { name: 'Engine', stat: 'Top speed' },
    rudder: { name: 'Rudder', stat: 'Turning' },
    hook: { name: 'Tow hook', stat: 'Line holds' },
    hull: { name: 'Bumpers', stat: 'Bumpers' },
  },
  zh: {
    engine: { name: '引擎', stat: '最高速度' },
    rudder: { name: '船舵', stat: '转向' },
    hook: { name: '拖钩', stat: '拖绳容量' },
    hull: { name: '护舷', stat: '护舷数' },
  },
};

export const UPGRADE_HINT: Record<Language, Record<UpgradeId, string>> = {
  en: {
    engine: 'A heavy line slows the tug a little.',
    rudder: 'Swing around rocks without dragging the line over them.',
    hook: 'Longer lines are worth more, and harder to steer.',
    hull: 'Each bumper takes one hard bump, then refills.',
  },
  zh: {
    engine: '拖得越多，船会稍微慢一点。',
    rudder: '绕开礁石时，拖绳不容易刮上去。',
    hook: '拖绳越长越值钱，也越难驾驭。',
    hull: '每个护舷挡一次重撞，过一会儿补回来。',
  },
};

export const DEBRIS_NAMES: Record<Language, Record<DebrisKind, string>> = {
  en: { planks: 'Planks', crate: 'Crate', barrel: 'Barrel', bottle: 'Message bottle', chest: 'Chest', helmet: 'Diving helmet' },
  zh: { planks: '木板', crate: '木箱', barrel: '木桶', bottle: '漂流瓶', chest: '宝箱', helmet: '潜水头盔' },
};

export function isLanguage(value: unknown): value is Language {
  return value === 'en' || value === 'zh';
}

export function defaultLanguage(): Language {
  const languages = globalThis.navigator?.languages ?? [];
  return languages.some((language) => language.toLowerCase().startsWith('zh')) ? 'zh' : 'en';
}
