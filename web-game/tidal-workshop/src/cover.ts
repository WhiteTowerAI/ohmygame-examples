// A fixed moment for the catalog cover (`?cover`): tide 4, the tug heading
// home with a long line while sandbars dry out and a ferry crosses.

import { newSeason, startTide, type Season } from './game/season';
import { IDLE, type Tide } from './game/tide';
import type { DebrisKind } from './game/rules';

export const COVER_SEED = 20251204;

export function stageCover(): { season: Season; tide: Tide } {
  const season = newSeason(COVER_SEED);
  season.tide = 3;
  season.coins = 240;
  season.total = 610;
  season.levels = { engine: 1, rudder: 1, hook: 2, hull: 1 };
  const tide = startTide(season);
  tide.time = 56;
  tide.delivered = 238;
  const boat = tide.boat;
  boat.x = 520;
  boat.y = 470;
  boat.angle = 3.03;
  boat.vx = Math.cos(boat.angle) * 160;
  boat.vy = Math.sin(boat.angle) * 160;
  const kinds: DebrisKind[] = ['chest', 'crate', 'barrel', 'planks', 'bottle', 'crate'];
  tide.tow = kinds.map((kind, index) => ({
    id: 900 + index, kind,
    x: boat.x + 40 + index * 44,
    y: boat.y + Math.sin(index * 0.6) * 35,
    angle: 0,
  }));
  tide.ferry = { x: 1180, y: 380, dir: 1, warning: 0 };
  // Settle the line and sandbars without moving the clock on.
  tide.step(IDLE, 0);
  return { season, tide };
}
