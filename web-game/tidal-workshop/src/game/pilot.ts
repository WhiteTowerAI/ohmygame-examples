// A simple automatic pilot. It sails the tug behind the title screen and in
// tests: head for the best nearby salvage, keep clear of rocks and sandbars,
// and go home when the line is full or the tide is nearly out.

import { BERTH, DEBRIS } from './rules';
import type { Control, Tide } from './tide';

export function pilot(tide: Tide, caution = 1): Control {
  const boat = tide.boat;
  const homeDistance = Math.hypot(boat.x - BERTH.x, boat.y - BERTH.y);
  let goal = { x: BERTH.x, y: BERTH.y };
  const full = tide.tow.length >= tide.stats.capacity;
  const late = tide.remaining < homeDistance / (tide.stats.speed * 0.8) + 4;
  if (!full && !late) {
    let best = Infinity;
    for (const piece of tide.debris) {
      if (piece.cooldown > 0) continue;
      const cost = Math.hypot(piece.x - boat.x, piece.y - boat.y)
        + Math.hypot(piece.x - BERTH.x, piece.y - BERTH.y) * 0.3 - DEBRIS[piece.kind].value * 3;
      if (cost < best) {
        best = cost;
        goal = piece;
      }
    }
  }
  const dx = goal.x - boat.x, dy = goal.y - boat.y;
  const distance = Math.hypot(dx, dy) || 1;
  let tx = dx / distance, ty = dy / distance;
  const obstacles = [
    ...tide.rocks.map((rock) => ({ x: rock.x, y: rock.y, radius: rock.radius })),
    ...tide.sandbars.map((bar) => ({ x: bar.x, y: bar.y, radius: tide.emergence(bar) > 0.1 ? bar.radius : 0 })),
  ];
  for (const obstacle of obstacles) {
    if (!obstacle.radius) continue;
    const ox = boat.x - obstacle.x, oy = boat.y - obstacle.y;
    const away = Math.hypot(ox, oy) || 1;
    const reach = obstacle.radius + 110 * caution + 40;
    if (away < reach) {
      const weight = ((reach - away) / reach) * 2.2;
      tx += (ox / away) * weight;
      ty += (oy / away) * weight;
    }
  }
  if (tide.ferry && caution > 0.5 && Math.abs(boat.x - tide.ferry.x) < 160) tx += Math.sign(boat.x - tide.ferry.x) * 1.5;
  const length = Math.hypot(tx, ty) || 1;
  const step = Math.min(distance, 160);
  return { thrust: 0, turn: 0, target: { x: boat.x + (tx / length) * step, y: boat.y + (ty / length) * step } };
}
