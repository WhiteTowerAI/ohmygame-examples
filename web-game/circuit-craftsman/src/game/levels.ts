import { BASE_MASK, DIRECTIONS, evaluate, isRotatable, neighbor, rotateMask, rotationForMask, turnsToMask } from './rules';
import type { Level, Tile, TileKind } from './rules';

// Forty boards in four sizes. Each board is generated from a fixed seed, so
// every player gets the same puzzles and the tests can check all of them.
//
// A board is a tree of wire grown from the battery: its tips are the bulbs and
// every other cell on it is a straight, elbow, tee or cross piece chosen by how
// many neighbours it joins. The pieces are then turned away from the solution.
// Early boards leave cells bare; later boards fill the grid, add spare pieces
// that lead nowhere, and block a few cells with mounting holes.

export const BOARD_SIZES = [4, 5, 6, 7] as const;
export const LEVELS_PER_SIZE = 10;
export const LEVEL_COUNT = BOARD_SIZES.length * LEVELS_PER_SIZE;

interface Plan {
  size: number;
  cells: number;
  bulbs: readonly [number, number];
  obstacles: number;
  spares: number;
  minReference: number;
}

function plan(id: number): Plan {
  const region = Math.floor((id - 1) / LEVELS_PER_SIZE);
  const step = (id - 1) % LEVELS_PER_SIZE;
  const size = BOARD_SIZES[region];
  const t = step / (LEVELS_PER_SIZE - 1);
  if (region === 0) {
    const cells = [5, 6, 7, 8, 9, 10, 11, 12, 14, 16][step];
    const bulbs = step < 2 ? [1, 1] as const : step < 5 ? [2, 2] as const : step < 8 ? [2, 3] as const : [3, 4] as const;
    return { size, cells, bulbs, obstacles: 0, spares: step < 4 ? 0 : Math.min(2, 16 - cells), minReference: 2 + step };
  }
  const obstacles = region === 1 ? 0 : region === 2 ? 2 + Math.round(t * 2) : 3 + Math.round(t * 2);
  const available = size * size - obstacles;
  const cells = Math.round(available * (0.72 + 0.28 * t));
  const bulbs = region === 1 ? [2 + Math.round(t * 2), 3 + Math.round(t * 2)] as const
    : region === 2 ? [3 + Math.round(t * 2), 5 + Math.round(t * 2)] as const
      : [4 + Math.round(t * 2), 6 + Math.round(t * 3)] as const;
  return { size, cells, bulbs, obstacles, spares: Math.floor((available - cells) * 0.6), minReference: Math.round(cells * 0.6) };
}

function seeded(seed: number): () => number {
  let state = seed >>> 0;
  return () => {
    state = (state + 0x6d2b79f5) >>> 0;
    let value = Math.imul(state ^ (state >>> 15), 1 | state);
    value = (value + Math.imul(value ^ (value >>> 7), 61 | value)) ^ value;
    return ((value ^ (value >>> 14)) >>> 0) / 4294967296;
  };
}

const pick = <T>(items: readonly T[], random: () => number): T => items[Math.floor(random() * items.length)];

function kindForMask(mask: number): TileKind {
  const degree = [1, 2, 4, 8].filter((bit) => mask & bit).length;
  if (degree === 4) return 'cross';
  if (degree === 3) return 'tee';
  return mask === 5 || mask === 10 ? 'straight' : 'elbow';
}

function attempt(id: number, settings: Plan, random: () => number): Level | null {
  const { size } = settings;
  const count = size * size;
  const border = (index: number) => index % size === 0 || index % size === size - 1 || index < size || index >= count - size;
  const blocked = new Set<number>();
  while (blocked.size < settings.obstacles) {
    const index = Math.floor(random() * count);
    if (!border(index)) blocked.add(index);
  }
  const source = pick([...Array(count).keys()].filter((index) => border(index) && !blocked.has(index)), random);
  const masks = new Array<number>(count).fill(0);
  const inTree = new Set([source]);
  const growing = [source];
  // Picking the newest cell grows long corridors; picking any cell grows bushy
  // trees with many tips. Mixing the two sets how many bulbs a board gets.
  const newest = 0.35 + random() * 0.6;
  while (inTree.size < settings.cells && growing.length) {
    const slot = random() < newest ? growing.length - 1 : Math.floor(random() * growing.length);
    const index = growing[slot];
    const open = [0, 1, 2, 3].filter((direction) => {
      const next = neighbor(index, direction, size);
      return next !== null && !inTree.has(next) && !blocked.has(next);
    });
    if (!open.length || (index === source && masks[source])) {
      growing.splice(slot, 1);
      continue;
    }
    const direction = pick(open, random);
    const next = neighbor(index, direction, size)!;
    masks[index] |= DIRECTIONS[direction].bit;
    masks[next] |= DIRECTIONS[direction].opposite;
    inTree.add(next);
    growing.push(next);
  }
  if (inTree.size < settings.cells) return null;
  const goals = [...inTree].filter((index) => index !== source && [1, 2, 4, 8].includes(masks[index])).sort((a, b) => a - b);
  if (goals.length < settings.bulbs[0] || goals.length > settings.bulbs[1]) return null;

  const spareCells = [...Array(count).keys()].filter((index) => !inTree.has(index) && !blocked.has(index));
  const spares = new Set<number>();
  while (spares.size < Math.min(settings.spares, spareCells.length)) spares.add(pick(spareCells, random));

  const tiles: Tile[] = masks.map((mask, index) => {
    if (blocked.has(index)) return { kind: 'obstacle', initial: 0, solution: 0, required: false };
    if (spares.has(index)) {
      const kind: TileKind = random() < 0.5 ? 'straight' : 'elbow';
      const rotation = Math.floor(random() * 4);
      return { kind, initial: rotation, solution: rotation, required: false };
    }
    if (!inTree.has(index)) return { kind: 'empty', initial: 0, solution: 0, required: false };
    const kind: TileKind = index === source ? 'power' : goals.includes(index) ? 'bulb' : kindForMask(mask);
    const solution = rotationForMask(kind, mask);
    if (!isRotatable(kind)) return { kind, initial: solution, solution, required: true };
    // Most pieces start turned away; a few already sit right, as in a real fault.
    const wrong = random() < 0.88;
    const choices = [0, 1, 2, 3].filter((rotation) => (rotateMask(BASE_MASK[kind], rotation) === mask) !== wrong);
    return { kind, initial: pick(choices, random), solution, required: true };
  });

  const level: Level = { id, region: Math.floor((id - 1) / LEVELS_PER_SIZE), size, tiles, source, goals, reference: 0 };
  level.reference = tiles.reduce((sum, tile) => sum + (tile.required && isRotatable(tile.kind)
    ? turnsToMask(tile.kind, tile.initial, rotateMask(BASE_MASK[tile.kind], tile.solution)) : 0), 0);
  if (level.reference < settings.minReference) return null;
  if (evaluate(level, tiles.map((tile) => tile.initial)).lit.size > 0) return null;
  return level;
}

export function generateLevel(id: number): Level {
  const settings = plan(id);
  for (let seed = 0; seed < 2000; seed++) {
    const level = attempt(id, settings, seeded(id * 7919 + seed));
    if (level) return level;
  }
  throw new Error(`Cannot generate level ${id}`);
}

export const LEVELS: readonly Level[] = Array.from({ length: LEVEL_COUNT }, (_value, index) => generateLevel(index + 1));
