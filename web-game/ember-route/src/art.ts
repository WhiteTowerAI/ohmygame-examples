// Every runtime image, imported so Vite fingerprints and bundles it.
import type { CardId } from './game/cards';
import type { FoeId } from './game/foes';

const files = import.meta.glob<string>('./art/*.webp', { eager: true, import: 'default', query: '?url' });

function art(name: string): string {
  const url = files[`./art/${name}.webp`];
  if (!url) throw new Error(`Missing artwork: ${name}`);
  return url;
}

export const ART = {
  background: art('bg'),
  hero: art('hero'),
  cardFrame: art('card-frame'),
  porthole: art('porthole'),
};

export const ICONS = {
  heart: art('icon-heart'),
  steam: art('icon-steam'),
  flame: art('icon-flame'),
  attack: art('icon-attack'),
  guard: art('icon-guard'),
  ash: art('icon-ash'),
  scorch: art('icon-scorch'),
  kettle: art('icon-kettle'),
  anvil: art('icon-anvil'),
  deck: art('icon-deck'),
  discard: art('icon-discard'),
  settings: art('icon-settings'),
  sound: art('icon-sound'),
  signal: art('icon-signal'),
  laurel: art('icon-laurel'),
  lantern: art('icon-lantern'),
};

export const foeArt = (id: FoeId): string => art(`foe-${id}`);
export const cardArt = (id: CardId): string => art(`card-${id}`);
