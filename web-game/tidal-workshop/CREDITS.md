# Asset and Code Credits

Game code is distributed under this repository's Apache License 2.0, included
in `LICENSE`.

## Artwork

The images in `src/art/` were generated for this game with OpenAI image
generation through the Codex CLI, one prompt per sheet in a shared style (a
sunny harbor of turquoise water, warm sand, painted wood, rope and brass).
Sheets were made on a magenta background, keyed out, split into single
objects, trimmed and saved as WebP; the porthole's window was cut out so the
tide level shows through. No third-party artwork is included.

| Files | Content |
| --- | --- |
| `sea.webp` | The harbor water, seen from above |
| `tug.webp`, `ferry.webp`, `pier.webp` | The tug, the ferry and the workshop pier |
| `rock-*.webp`, `sand-*.webp` | Rocks and sandbars |
| `debris-*.webp` | Floating salvage |
| `workshop.webp` | The workshop interior behind the upgrade screen |
| `sign.webp`, `porthole.webp` | Title sign and tide gauge rim |
| `icon-*.webp` | Interface icons |

Water marks, the tow rope, splashes and floating numbers are drawn in code.
The catalog cover in `../../covers/tidal-workshop.webp` is a screenshot of the
game's `?cover` mode. `src/audio.ts` synthesizes the sounds with the Web Audio
API.

## Fonts

| Font | Source | License | Included notice |
| --- | --- | --- | --- |
| Lilita One (Latin subset) | [Juan Montoreano, google/fonts](https://github.com/google/fonts/tree/main/ofl/lilitaone) | SIL OFL 1.1 | `src/fonts/lilita-one-LICENSE.txt`, `dist/licenses/lilita-one.txt` |
| Nunito (Latin subset, variable weight) | [googlefonts/nunito](https://github.com/googlefonts/nunito) | SIL OFL 1.1 | `src/fonts/nunito-LICENSE.txt`, `dist/licenses/nunito.txt` |

Chinese text uses the system font.

## Runtime dependencies

| Package | Source | License | Distributed notice |
| --- | --- | --- | --- |
| Phaser 3.90.0 | [phaserjs/phaser](https://github.com/phaserjs/phaser) | MIT | `dist/licenses/phaser.txt` |
| EventEmitter3 (Phaser dependency) | [primus/eventemitter3](https://github.com/primus/eventemitter3) | MIT | `dist/licenses/eventemitter3.txt` |

Dependencies are installed from the versions in `package-lock.json`.
`vite.config.ts` copies the license files into every production build.
