import { isLanguage, defaultLanguage } from '../i18n';
import type { Language } from '../i18n';
import { LEVEL_COUNT, LEVELS } from './levels';

// v2 belongs to the generated boards. Progress saved by the earlier
// hand-authored version (key v1) describes different puzzles, so it is left
// in place and not read.
export const SAVE_KEY = 'circuit-craftsman-save-v2';

export interface Resume {
  level: number;
  rotations: number[];
  moves: number;
  usedHint: boolean;
  history: { cell: number; before: number }[];
}

export interface Progress {
  version: 2;
  unlocked: number;
  stars: number[];
  bestMoves: (number | null)[];
  lastLevel: number;
  muted: boolean;
  reducedMotion: boolean;
  language: Language;
  resume: Resume | null;
}

export function totalStars(progress: Progress): number {
  return progress.stars.reduce((sum, stars) => sum + stars, 0);
}

export function defaultProgress(language: Language = 'en'): Progress {
  return {
    version: 2, unlocked: 1, stars: new Array(LEVEL_COUNT).fill(0), bestMoves: new Array(LEVEL_COUNT).fill(null),
    lastLevel: 0, muted: false, reducedMotion: false, language, resume: null,
  };
}

const integer = (value: unknown, low: number, high: number): value is number =>
  typeof value === 'number' && Number.isInteger(value) && value >= low && value <= high;

export function parseProgress(raw: string | null, language: Language = 'en'): Progress {
  const base = defaultProgress(language);
  if (!raw) return base;
  try {
    const data = JSON.parse(raw);
    if (!data || typeof data !== 'object' || data.version !== 2) return base;
    if (integer(data.unlocked, 1, LEVEL_COUNT)) base.unlocked = data.unlocked;
    if (Array.isArray(data.stars)) base.stars = base.stars.map((_star, index) => integer(data.stars[index], 0, 3) ? data.stars[index] : 0);
    if (Array.isArray(data.bestMoves)) base.bestMoves = base.bestMoves.map((_moves, index) => integer(data.bestMoves[index], 0, 1_000_000) ? data.bestMoves[index] : null);
    if (integer(data.lastLevel, 0, base.unlocked - 1)) base.lastLevel = data.lastLevel;
    base.muted = data.muted === true;
    base.reducedMotion = data.reducedMotion === true;
    if (isLanguage(data.language)) base.language = data.language;
    const resume = data.resume;
    if (resume && integer(resume.level, 0, base.unlocked - 1) && integer(resume.moves, 0, 1_000_000)
      && Array.isArray(resume.rotations) && resume.rotations.length === LEVELS[resume.level].tiles.length
      && resume.rotations.every((rotation: unknown) => integer(rotation, 0, 3))) {
      base.resume = {
        level: resume.level, rotations: resume.rotations, moves: resume.moves, usedHint: resume.usedHint === true,
        history: Array.isArray(resume.history) ? resume.history.slice(-1000).filter((entry: any) =>
          entry && integer(entry.cell, 0, resume.rotations.length - 1) && integer(entry.before, 0, 3)) : [],
      };
    }
    return base;
  } catch {
    return base;
  }
}

export function loadProgress(): Progress {
  try { return parseProgress(localStorage.getItem(SAVE_KEY), defaultLanguage()); }
  catch { return defaultProgress(defaultLanguage()); }
}

export function saveProgress(progress: Progress): boolean {
  try {
    localStorage.setItem(SAVE_KEY, JSON.stringify(progress));
    return true;
  } catch { return false; }
}
