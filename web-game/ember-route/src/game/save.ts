// One saved run plus settings and records, kept in localStorage. A save this
// version cannot read is ignored, never rewritten, until a new run starts.

import { isLanguage, type Language } from '../i18n';
import type { Run } from './journey';

export const SAVE_KEY = 'ember-route-save-v2';

export interface Settings {
  language: Language;
  muted: boolean;
  motion: boolean;
}

export interface Save {
  version: 2;
  settings: Settings;
  run: Run | null;
  /** Furthest stop reached (1-based) and how many runs were won. */
  best: number;
  wins: number;
}

export function defaultSave(language: Language): Save {
  return { version: 2, settings: { language, muted: false, motion: true }, run: null, best: 0, wins: 0 };
}

const PHASES = ['battle', 'reward', 'depot', 'temper', 'strip', 'won', 'lost'];

function readRun(value: unknown): Run | null {
  if (!value || typeof value !== 'object') return null;
  const run = value as Run;
  if (run.version !== 1 || !PHASES.includes(run.phase) || !Array.isArray(run.deck)) return null;
  if (!Number.isInteger(run.stop) || !Number.isInteger(run.hp) || typeof run.rng !== 'number') return null;
  if (run.phase === 'battle' && (!run.battle || !Array.isArray(run.battle.hand) || !Array.isArray(run.battle.foes))) return null;
  return run;
}

export function parseSave(raw: string | null, language: Language): Save {
  const save = defaultSave(language);
  if (!raw) return save;
  try {
    const data = JSON.parse(raw) as Partial<Save>;
    if (data.version !== 2) return save;
    const settings = data.settings ?? save.settings;
    save.settings = {
      language: isLanguage(settings.language) ? settings.language : language,
      muted: settings.muted === true,
      motion: settings.motion !== false,
    };
    save.run = readRun(data.run);
    save.best = Number.isInteger(data.best) ? Math.max(0, data.best as number) : 0;
    save.wins = Number.isInteger(data.wins) ? Math.max(0, data.wins as number) : 0;
  } catch {
    // Unreadable data: start fresh in memory.
  }
  return save;
}

export function loadSave(language: Language): Save {
  try {
    return parseSave(globalThis.localStorage?.getItem(SAVE_KEY) ?? null, language);
  } catch {
    return defaultSave(language);
  }
}

/** Returns false when the browser refuses to store data. */
export function writeSave(save: Save): boolean {
  try {
    globalThis.localStorage?.setItem(SAVE_KEY, JSON.stringify(save));
    return true;
  } catch {
    return false;
  }
}
