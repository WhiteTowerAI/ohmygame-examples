// The season in progress, settings and records, kept in localStorage. A save
// this version cannot read is ignored, never rewritten, until a new season.
// The old idle-harbor save (`tidal-workshop-save-v1`) is a different game and
// is left alone.

import { isLanguage, type Language } from '../i18n';
import { MAX_LEVEL, TIDES, UPGRADE_IDS } from './rules';
import type { Season } from './season';

export const SAVE_KEY = 'tidal-workshop-save-v2';

export interface Settings {
  language: Language;
  muted: boolean;
  /** Screen shake and splashes. */
  motion: boolean;
}

export interface Save {
  version: 2;
  settings: Settings;
  season: Season | null;
  best: number;
  wins: number;
}

export function defaultSave(language: Language): Save {
  return { version: 2, settings: { language, muted: false, motion: true }, season: null, best: 0, wins: 0 };
}

const count = (value: unknown) => Number.isInteger(value) && (value as number) >= 0;

function readSeason(value: unknown): Season | null {
  if (!value || typeof value !== 'object') return null;
  const season = value as Season;
  if (season.version !== 1 || !['harbor', 'won', 'lost'].includes(season.phase)) return null;
  if (!count(season.seed) || !count(season.coins) || !count(season.total)) return null;
  if (!count(season.tide) || season.tide >= TIDES) return null;
  if (!season.levels || !UPGRADE_IDS.every((id) => count(season.levels[id]) && season.levels[id] <= MAX_LEVEL)) return null;
  return { ...season, last: season.last && typeof season.last === 'object' ? season.last : null };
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
    save.season = readSeason(data.season);
    save.best = count(data.best) ? data.best as number : 0;
    save.wins = count(data.wins) ? data.wins as number : 0;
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
