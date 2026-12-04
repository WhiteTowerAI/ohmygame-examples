// Every runtime image, imported so Vite fingerprints and bundles it.
import type { DebrisKind, UpgradeId } from './game/rules';

const files = import.meta.glob<string>('./art/*.webp', { eager: true, import: 'default', query: '?url' });

export function art(name: string): string {
  const url = files[`./art/${name}.webp`];
  if (!url) throw new Error(`Missing artwork: ${name}`);
  return url;
}

export const ART = {
  sea: art('sea'),
  workshop: art('workshop'),
  sign: art('sign'),
  porthole: art('porthole'),
};

export const ICONS = {
  coin: art('icon-coin'),
  wave: art('icon-wave'),
  hook: art('icon-hook'),
  propeller: art('icon-propeller'),
  wheel: art('icon-wheel'),
  buoy: art('icon-buoy'),
  star: art('icon-star'),
  gear: art('icon-gear'),
};

export const UPGRADE_ICONS: Record<UpgradeId, string> = {
  engine: ICONS.propeller,
  rudder: ICONS.wheel,
  hook: ICONS.hook,
  hull: ICONS.buoy,
};

export const debrisArt = (kind: DebrisKind): string => art(`debris-${kind}`);

/** Images the bay scene loads, by texture key. */
export const SCENE_TEXTURES: Record<string, string> = {
  sea: art('sea'),
  tug: art('tug'),
  pier: art('pier'),
  ferry: art('ferry'),
  ...Object.fromEntries([0, 1, 2, 3].map((index) => [`rock-${index}`, art(`rock-${index}`)])),
  ...Object.fromEntries([0, 1, 2].map((index) => [`sand-${index}`, art(`sand-${index}`)])),
  ...Object.fromEntries((['planks', 'crate', 'barrel', 'bottle', 'chest', 'helmet'] as DebrisKind[]).map((kind) => [`debris-${kind}`, art(`debris-${kind}`)])),
};
