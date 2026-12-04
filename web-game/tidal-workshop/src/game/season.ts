// A season is six tides. Between tides the tug sits at the workshop, where
// coins buy upgrades. A season is saved only between tides; leaving during a
// tide replays that tide.

import { MAX_LEVEL, QUOTAS, TIDES, UPGRADES, type Levels, type UpgradeId } from './rules';
import { Tide } from './tide';

export interface TideResult {
  tide: number;
  delivered: number;
  quota: number;
  bestChain: number;
  lost: number;
  met: boolean;
}

export interface Season {
  version: 1;
  seed: number;
  /** The next tide to sail (0-based). */
  tide: number;
  coins: number;
  /** Everything delivered this season: the score. */
  total: number;
  levels: Levels;
  phase: 'harbor' | 'won' | 'lost';
  last: TideResult | null;
}

export function newSeason(seed: number): Season {
  return {
    version: 1, seed: seed >>> 0, tide: 0, coins: 0, total: 0,
    levels: { engine: 0, rudder: 0, hook: 0, hull: 0 }, phase: 'harbor', last: null,
  };
}

/** The price of the next level, or null at the top level. */
export function upgradeCost(season: Season, id: UpgradeId): number | null {
  const level = season.levels[id];
  return level >= MAX_LEVEL ? null : UPGRADES[id].costs[level];
}

export function buy(season: Season, id: UpgradeId): boolean {
  const cost = upgradeCost(season, id);
  if (season.phase !== 'harbor' || cost === null || season.coins < cost) return false;
  season.coins -= cost;
  season.levels[id]++;
  return true;
}

export function startTide(season: Season): Tide {
  return new Tide(season.tide, season.levels, (season.seed + season.tide * 7919) >>> 0);
}

export function finishTide(season: Season, tide: Tide): TideResult {
  const result: TideResult = {
    tide: season.tide,
    delivered: tide.delivered,
    quota: QUOTAS[season.tide],
    bestChain: tide.bestChain,
    lost: tide.lost,
    met: tide.delivered >= QUOTAS[season.tide],
  };
  season.coins += tide.delivered;
  season.total += tide.delivered;
  season.last = result;
  if (!result.met) season.phase = 'lost';
  else if (season.tide + 1 >= TIDES) season.phase = 'won';
  else season.tide++;
  return result;
}
