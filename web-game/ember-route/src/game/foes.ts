// Foes repeat a fixed cycle of moves, so the next move can always be shown.

export type FoeId = 'sprite' | 'hound' | 'bat' | 'knight' | 'golem' | 'wraith' | 'engine';

export interface Move {
  attack?: number;
  hits?: number;
  guard?: number;
  /** Pushes heat into the hero's furnace. Heat above the top scalds. */
  smother?: number;
  /** Shuffles Ash cards into the hero's discard pile. */
  ash?: number;
  /** Takes all the heat in the hero's furnace as Guard. */
  inhale?: boolean;
}

export interface FoeDef {
  hp: number;
  moves: Move[];
  /** At or below this HP the foe's attacks get stronger, once. */
  furyAt?: number;
  fury?: number;
}

export const FOES: Record<FoeId, FoeDef> = {
  sprite: { hp: 20, moves: [{ attack: 9 }, { smother: 3, attack: 5 }] },
  hound: { hp: 26, moves: [{ attack: 6, hits: 2 }, { attack: 13 }] },
  bat: { hp: 22, moves: [{ ash: 2, attack: 5 }, { attack: 11 }] },
  knight: { hp: 46, moves: [{ guard: 10, attack: 10 }, { attack: 20 }] },
  golem: { hp: 64, moves: [{ attack: 24 }, { guard: 14 }, { smother: 4, attack: 12 }] },
  wraith: { hp: 38, moves: [{ inhale: true }, { attack: 16 }, { ash: 1, smother: 3 }] },
  engine: {
    hp: 170,
    moves: [{ inhale: true, attack: 8 }, { attack: 22 }, { ash: 2, smother: 4 }, { attack: 7, hits: 3 }],
    furyAt: 85,
    fury: 4,
  },
};

export type Stop =
  | { kind: 'fight'; encounters: FoeId[][] }
  | { kind: 'depot' }
  | { kind: 'boss'; foes: FoeId[] };

const EASY: FoeId[][] = [['sprite'], ['hound']];
const PAIRS: FoeId[][] = [['sprite', 'bat'], ['hound', 'sprite'], ['bat', 'hound']];
const MIDDLE: FoeId[][] = [['knight'], ['hound', 'bat'], ['wraith']];
const HARD: FoeId[][] = [['golem'], ['knight', 'sprite'], ['wraith', 'hound']];

/** The ten stops of the route, in order. */
export const ROUTE: Stop[] = [
  { kind: 'fight', encounters: EASY },
  { kind: 'fight', encounters: PAIRS },
  { kind: 'depot' },
  { kind: 'fight', encounters: MIDDLE },
  { kind: 'fight', encounters: MIDDLE },
  { kind: 'depot' },
  { kind: 'fight', encounters: HARD },
  { kind: 'fight', encounters: HARD },
  { kind: 'depot' },
  { kind: 'boss', foes: ['engine'] },
];
