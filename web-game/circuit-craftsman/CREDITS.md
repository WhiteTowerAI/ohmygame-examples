# Asset and Code Credits

Game code is distributed under this repository's Apache License 2.0.

## Artwork

The images in `src/art/` were generated for this game with OpenAI image
generation through the Codex CLI, one prompt per sheet in a shared
workbench style (wood, brass, copper, cream ceramic). Sprite sheets were made
on a magenta background, keyed out, split into single objects, trimmed and
saved as WebP; the tray's corners were cut round. No third-party artwork is
included.

| Files | Content |
| --- | --- |
| `bench.webp`, `tray.webp` | Workbench background and the board tray |
| `tile.webp`, `plate.webp` | Turning tile and the fixed metal plate |
| `bulb-off.webp`, `bulb-on.webp`, `battery.webp` | Bulbs and battery |
| `part-*.webp` | Parts on blocked cells |
| `star*.webp`, `lock.webp`, `icon-*.webp` | Interface stars, lock and button icons |

Pipes, current, glow and sparks are drawn in code. The catalog cover in
`../../covers/circuit-craftsman.webp` is a screenshot of the game's `?cover`
mode. `src/audio.ts` synthesizes the sounds with the Web Audio API.

## Font

| Font | Source | License | Included notice |
| --- | --- | --- | --- |
| Nunito (Latin subset, variable weight) | [googlefonts/nunito](https://github.com/googlefonts/nunito) | SIL OFL 1.1 | `src/fonts/nunito-LICENSE.txt`, `dist/licenses/nunito.txt` |

Chinese text uses the system font.

## Runtime dependencies

| Package | Source | License | Distributed notice |
| --- | --- | --- | --- |
| Phaser 3.90.0 | [phaserjs/phaser](https://github.com/phaserjs/phaser) | MIT | `dist/licenses/phaser.txt` |
| logic-solver 2.0.1 | [meteor/logic-solver](https://github.com/meteor/logic-solver) | MIT | `dist/licenses/logic-solver.txt` |

Dependencies are installed from the versions in `package-lock.json`.
`vite.config.ts` copies the license files into every production build.
