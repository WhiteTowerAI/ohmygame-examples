// Numbers that shape a season. The bay is always 1600 × 1000 units with the
// workshop pier on the left edge; the view rotates it on tall screens.

export const WORLD = { width: 1600, height: 1000 };

/** The pier art covers x 0–200; the boat unloads inside the berth circle. */
export const PIER = { right: 200, top: 360, bottom: 640 };
export const BERTH = { x: 250, y: 500, radius: 85 };
export const START = { x: 330, y: 500, angle: 0 };

export const TIDE_SECONDS = 90;
export const TIDES = 6;
/** What each tide must deliver before low water, or the season ends. */
export const QUOTAS = [90, 200, 320, 400, 470, 540];

export const BOAT_RADIUS = 30;
export const TOW_SPACING = 46;
/** Each delivered item after the first adds this much to the whole load. */
export const CHAIN_BONUS = 0.1;
/** Bumps slower than this into the boat's side do no harm. */
export const BUMP_SPEED = 120;
export const BUMPER_RECHARGE = 10;

export type DebrisKind = 'planks' | 'crate' | 'barrel' | 'bottle' | 'chest' | 'helmet';
export const DEBRIS_KINDS: DebrisKind[] = ['planks', 'crate', 'barrel', 'bottle', 'chest', 'helmet'];

export const DEBRIS: Record<DebrisKind, { value: number; radius: number }> = {
  planks: { value: 6, radius: 22 },
  crate: { value: 10, radius: 22 },
  barrel: { value: 14, radius: 20 },
  bottle: { value: 24, radius: 16 },
  chest: { value: 40, radius: 24 },
  helmet: { value: 80, radius: 22 },
};

/** Spawn weights by tide; the diving helmet only appears once a tide from tide 3. */
export function debrisWeights(tide: number): [DebrisKind, number][] {
  return [
    ['planks', 3],
    ['crate', 4],
    ['barrel', 3],
    ['bottle', tide >= 1 ? 1.5 : 0.8],
    ['chest', tide >= 1 ? 0.9 : 0],
  ];
}

export type UpgradeId = 'engine' | 'rudder' | 'hook' | 'hull';
export const UPGRADE_IDS: UpgradeId[] = ['engine', 'rudder', 'hook', 'hull'];

export const UPGRADES: Record<UpgradeId, { values: number[]; costs: number[] }> = {
  /** Top speed, units a second. */
  engine: { values: [200, 235, 270, 305], costs: [90, 200, 340] },
  /** Turn rate, radians a second at speed. */
  rudder: { values: [2.4, 2.9, 3.4, 3.9], costs: [60, 140, 250] },
  /** How many items the tow line holds. */
  hook: { values: [3, 5, 7, 9], costs: [80, 180, 300] },
  /** Rubber bumpers that each soak one hard bump, then refill. */
  hull: { values: [0, 1, 2, 3], costs: [70, 150, 260] },
};

export const MAX_LEVEL = 3;

export interface Levels { engine: number; rudder: number; hook: number; hull: number }

export interface BoatStats { speed: number; turn: number; capacity: number; bumpers: number }

export function boatStats(levels: Levels): BoatStats {
  return {
    speed: UPGRADES.engine.values[levels.engine],
    turn: UPGRADES.rudder.values[levels.rudder],
    capacity: UPGRADES.hook.values[levels.hook],
    bumpers: UPGRADES.hull.values[levels.hull],
  };
}

/** Obstacles and hazards grow with the season. */
export const ROCKS_BY_TIDE = [3, 4, 4, 5, 6, 6];
export const SANDBARS_BY_TIDE = [2, 3, 3, 4, 4, 5];
/** Ferries start crossing the bay on this tide (0-based). */
export const FERRY_FROM_TIDE = 2;
export const FERRY = { halfLength: 165, halfWidth: 40, speed: 300, warning: 2.6 };

export function chainValue(values: number[]): { value: number; multiplier: number } {
  const base = values.reduce((sum, value) => sum + value, 0);
  const multiplier = 1 + CHAIN_BONUS * Math.max(0, values.length - 1);
  return { value: Math.round(base * multiplier), multiplier };
}
