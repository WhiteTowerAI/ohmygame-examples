// Artwork generated for this game (see CREDITS.md), imported so Vite
// fingerprints and bundles each file.
import bench from './art/bench.webp';
import tray from './art/tray.webp';
import tile from './art/tile.webp';
import plate from './art/plate.webp';
import bulbOff from './art/bulb-off.webp';
import bulbOn from './art/bulb-on.webp';
import battery from './art/battery.webp';
import partCapacitor from './art/part-capacitor.webp';
import partChip from './art/part-chip.webp';
import partNut from './art/part-nut.webp';
import partCoil from './art/part-coil.webp';
import star from './art/star.webp';
import starEmpty from './art/star-empty.webp';
import lock from './art/lock.webp';
import iconUndo from './art/icon-undo.webp';
import iconRestart from './art/icon-restart.webp';
import iconHint from './art/icon-hint.webp';
import iconLevels from './art/icon-levels.webp';
import iconSound from './art/icon-sound.webp';
import iconSettings from './art/icon-settings.webp';

export const ART = {
  bench, tray, tile, plate, bulbOff, bulbOn, battery,
  partCapacitor, partChip, partNut, partCoil,
  star, starEmpty, lock,
  iconUndo, iconRestart, iconHint, iconLevels, iconSound, iconSettings,
};
export type ArtKey = keyof typeof ART;

// Parts that fill the blocked cells.
export const PART_KEYS = ['partCapacitor', 'partChip', 'partNut', 'partCoil'] as const;
