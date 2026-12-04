import { LEVELS } from './game/levels';
import { DIRECTIONS, evaluate, neighbor, referenceRotations } from './game/rules';
import type { GameSession } from './game/session';

// ?cover stages the catalog cover: a large board part-way through, with some
// bulbs lit and current flowing, on the right; the game's name on the left;
// no other interface. The capture script
// (scripts/capture-cover.mjs at the repository root) waits for
// data-cover-ready and takes the frame.
export const COVER_LEVEL = 39;

export function stageCover(session: GameSession): void {
  session.load(COVER_LEVEL - 1);
  const level = LEVELS[COVER_LEVEL - 1];
  const solved = referenceRotations(level);
  const masks = evaluate(level, solved).masks;
  // Walk the solved board from the battery and remember each cell's parent.
  const parent = new Map<number, number>([[level.source, -1]]);
  const order = [level.source];
  for (let head = 0; head < order.length; head++) {
    const index = order[head];
    DIRECTIONS.forEach((direction, ordinal) => {
      const next = neighbor(index, ordinal, level.size);
      if (next === null || parent.has(next) || !(masks[index] & direction.bit) || !(masks[next] & direction.opposite)) return;
      parent.set(next, index);
      order.push(next);
    });
  }
  // The frame crops the top and bottom rows, so fix the routes to the bulbs
  // nearest the middle; the rest of the board stays scrambled.
  const middle = (level.size - 1) / 2;
  const offCentre = (index: number) => Math.abs(Math.floor(index / level.size) - middle);
  const bulbs = level.goals.slice().sort((a, b) => offCentre(a) - offCentre(b) || order.indexOf(a) - order.indexOf(b));
  for (const bulb of bulbs.slice(0, Math.ceil(bulbs.length * 0.4))) {
    for (let at = bulb; at >= 0; at = parent.get(at)!) session.rotations[at] = solved[at];
  }
  session.circuit = evaluate(level, session.rotations);
}
