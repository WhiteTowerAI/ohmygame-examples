export type Language = 'en' | 'zh';
export const LANGUAGES = ['en', 'zh'] as const;

const en = {
  gameTitle: 'Circuit Craftsman',
  play: 'Play',
  level: 'Level {level}',
  levels: 'Levels',
  settings: 'Settings',
  mute: 'Mute',
  unmute: 'Turn sound on',
  moves: 'Moves',
  par: 'Par',
  bulbs: 'Bulbs',
  undo: 'Undo',
  restart: 'Restart',
  hint: 'Hint',
  thinking: 'Thinking',
  goal: 'Tap a piece to turn it. Connect the battery to every bulb.',
  hintError: 'No hint right now. Try again.',
  storageError: 'This browser cannot save your progress.',
  close: 'Close',
  complete: 'Level {level} complete',
  allComplete: 'Every board is lit',
  resultLine: 'All bulbs lit in {moves} moves. Par is {par}.',
  best: 'Best',
  hintUsed: 'A hint was used, so this run earns at most 2 stars.',
  replay: 'Play again',
  next: 'Next level',
  allLevels: 'All levels',
  back: 'Back to the board',
  sound: 'Sound',
  motion: 'Reduce motion',
  language: 'Language',
  starTotal: '{count} of {total} stars',
  locked: 'Locked',
  starCount: '{count} stars',
  levelLabel: 'Level {level}, {status}',
  boardLabel: 'Circuit board, {size} by {size}, {lit} of {total} bulbs lit',
};
export type TextKey = keyof typeof en;

const zh: Record<TextKey, string> = {
  gameTitle: '电路小工匠',
  play: '开始',
  level: '第 {level} 关',
  levels: '选关',
  settings: '设置',
  mute: '静音',
  unmute: '打开声音',
  moves: '步数',
  par: '三星步数',
  bulbs: '灯泡',
  undo: '撤销',
  restart: '重来',
  hint: '提示',
  thinking: '思考中',
  goal: '点击零件旋转，把电池接到每一个灯泡。',
  hintError: '暂时给不出提示，请再试一次。',
  storageError: '这个浏览器无法保存进度。',
  close: '关闭',
  complete: '第 {level} 关完成',
  allComplete: '所有电路板都亮了',
  resultLine: '用 {moves} 步点亮全部灯泡，三星步数 {par}。',
  best: '最佳',
  hintUsed: '用了提示，本次最多 2 星。',
  replay: '再玩一次',
  next: '下一关',
  allLevels: '全部关卡',
  back: '返回棋盘',
  sound: '声音',
  motion: '减少动画',
  language: '语言',
  starTotal: '{count} / {total} 星',
  locked: '未解锁',
  starCount: '{count} 星',
  levelLabel: '第 {level} 关，{status}',
  boardLabel: '电路板，{size} 行 {size} 列，已点亮 {lit} / {total} 个灯泡',
};

export const TEXT: Record<Language, Record<TextKey, string>> = { en, zh };

export function text(language: Language, key: TextKey, values: Record<string, string | number> = {}): string {
  return TEXT[language][key].replace(/\{(\w+)\}/g, (match, name: string) => values[name] === undefined ? match : String(values[name]));
}

export function isLanguage(value: unknown): value is Language {
  return value === 'en' || value === 'zh';
}

// The language before the player picks one: a ?lang= link, else the browser's.
// main.ts also applies ?lang= over a saved choice.
export function defaultLanguage(): Language {
  try {
    const requested = new URLSearchParams(globalThis.location?.search ?? '').get('lang');
    if (isLanguage(requested)) return requested;
    return globalThis.navigator?.language?.toLowerCase().startsWith('zh') ? 'zh' : 'en';
  } catch {
    return 'en';
  }
}
