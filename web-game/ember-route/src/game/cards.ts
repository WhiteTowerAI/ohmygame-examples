// Cards are plain data. A card's heat is added to the furnace when it is
// played; a negative heat cools the furnace instead. Card text is built from
// these fields in i18n.ts, so the numbers shown always match the rules.

export type CardId =
  | 'swing' | 'hiss' | 'bellows' | 'douse'
  | 'coal' | 'lash' | 'brand' | 'blast' | 'backdraft' | 'stoke' | 'wall'
  | 'flare' | 'discharge' | 'sparks' | 'slag' | 'cinder' | 'wind'
  | 'ash';

export interface CardDef {
  heat: number;
  /** Damage per hit to the chosen foe, or to every foe with `all`. */
  damage?: number;
  hits?: number;
  all?: boolean;
  steam?: number;
  /** Added to each hit (or to the Steam) when played while Blazing. */
  blaze?: number;
  scorch?: number;
  draw?: number;
  special?: 'backdraft' | 'discharge' | 'ash';
}

export const CARDS: Record<CardId, CardDef> = {
  swing: { heat: 2, damage: 5, blaze: 4 },
  hiss: { heat: 1, steam: 4 },
  bellows: { heat: 3, draw: 1 },
  douse: { heat: -3, steam: 3 },

  coal: { heat: 3, damage: 8, blaze: 6 },
  lash: { heat: 3, damage: 4, all: true, blaze: 4 },
  brand: { heat: 2, damage: 3, scorch: 4 },
  blast: { heat: 4, damage: 12, blaze: 10 },
  backdraft: { heat: 2, special: 'backdraft' },
  stoke: { heat: 2, draw: 2 },
  wall: { heat: 3, steam: 10 },
  flare: { heat: 2, scorch: 3, all: true },
  discharge: { heat: 0, special: 'discharge' },
  sparks: { heat: 1, damage: 2, hits: 3, blaze: 2 },
  slag: { heat: 2, steam: 5, blaze: 5 },
  cinder: { heat: 1, damage: 4, blaze: 3 },
  wind: { heat: -2, draw: 1 },

  ash: { heat: 1, special: 'ash' },
};

export const STARTER_DECK: CardId[] = [
  'swing', 'swing', 'swing', 'swing',
  'hiss', 'hiss', 'hiss',
  'bellows', 'bellows',
  'douse',
];

/** Cards offered after fights. Starter cards and Ash are not offered. */
export const REWARD_POOL: CardId[] = [
  'coal', 'lash', 'brand', 'blast', 'backdraft', 'stoke', 'wall',
  'flare', 'discharge', 'sparks', 'slag', 'cinder', 'wind',
];

export interface Card {
  uid: number;
  id: CardId;
  /** Tempered at a depot: costs 1 heat less. */
  tempered: boolean;
}

export function heatOf(card: Card): number {
  return CARDS[card.id].heat - (card.tempered ? 1 : 0);
}

/** Only cards that add heat can be tempered, and only once. */
export function canTemper(card: Card): boolean {
  return card.id !== 'ash' && !card.tempered && CARDS[card.id].heat >= 1;
}

/** Whether the card needs a chosen foe. Cards that hit every foe do not. */
export function needsTarget(id: CardId): boolean {
  const def = CARDS[id];
  if (def.all) return false;
  return def.damage !== undefined || def.scorch !== undefined || def.special === 'backdraft' || def.special === 'discharge';
}
