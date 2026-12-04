// A fixed close-up for the catalog cover (`?cover`): the tug heading home
// with a long line between a dry sandbar and a rock. The view frames `FOCUS`
// and the game's name sits over the open water on the left.

import { newSeason, startTide, type Season } from './game/season';
import { IDLE, type Tide } from './game/tide';
import type { DebrisKind } from './game/rules';

export const COVER_SEED = 20251204;

/** The part of the bay the cover shows, in bay units (16:9). */
export const FOCUS = { x: 450, y: 300, width: 960, height: 540 };

export function stageCover(): { season: Season; tide: Tide } {
  const season = newSeason(COVER_SEED);
  season.tide = 3;
  season.levels = { engine: 1, rudder: 1, hook: 2, hull: 1 };
  const tide = startTide(season);
  tide.time = 56;
  // Hand-placed scenery instead of the seeded layout.
  tide.rocks.splice(0, tide.rocks.length,
    { x: 1300, y: 470, radius: 56, art: 0, angle: 0.4 },
    { x: 1050, y: 800, radius: 48, art: 2, angle: -0.8 });
  tide.sandbars.splice(0, tide.sandbars.length,
    { x: 1040, y: 360, radius: 104, rise: 0.9, art: 1, angle: 0.3, solid: false },
    { x: 1360, y: 790, radius: 100, rise: 0.47, art: 0, angle: -0.5, solid: false });
  tide.debris = [
    { id: 1, kind: 'bottle', x: 780, y: 770, vx: 0, vy: 0, angle: -0.5, spin: 0, cooldown: 0 },
    { id: 2, kind: 'helmet', x: 1250, y: 590, vx: 0, vy: 0, angle: 0.3, spin: 0, cooldown: 0 },
    { id: 3, kind: 'crate', x: 1340, y: 330, vx: 0, vy: 0, angle: 0.6, spin: 0, cooldown: 0 },
  ];
  tide.ferry = null;
  const boat = tide.boat;
  Object.assign(boat, { x: 880, y: 520, angle: Math.PI + 0.3, vx: -150, vy: -45, bumpers: 1 });
  const kinds: DebrisKind[] = ['chest', 'crate', 'barrel', 'planks', 'bottle', 'crate'];
  tide.tow = kinds.map((kind, index) => ({
    id: 900 + index, kind,
    x: 985 + index * 44,
    y: 545 + index * index * 7,
    angle: 0,
  }));
  // Settle the line and sandbars without moving the clock on.
  tide.step(IDLE, 0);
  tide.debris = tide.debris.filter((piece) => piece.id <= 3);
  return { season, tide };
}
