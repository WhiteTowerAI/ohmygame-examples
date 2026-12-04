# Asset and Code Credits

Game code is distributed under this repository's Apache License 2.0, included
in `LICENSE`.

## Artwork

The images in `src/art/` were generated for this game with OpenAI image
generation through the Codex CLI, one prompt per sheet in a shared style (a
night-time railway town of iron, brass, coal and embers). Sheets were made on
a magenta background, keyed out, split into single objects, trimmed and saved
as WebP; the porthole's window was cut out so the heat shows through. No
third-party artwork is included.

| Files | Content |
| --- | --- |
| `bg.webp` | The platform at night |
| `hero.webp`, `foe-*.webp` | The Stoker, six foes and the Cold Engine |
| `card-*.webp` | Card pictures, one per card |
| `card-frame.webp`, `porthole.webp` | Card frame and heat gauge ring |
| `icon-*.webp` | Interface icons |

Damage numbers, steam, glow and sparks are drawn in code. The catalog cover in
`../../covers/ember-route.webp` is a screenshot of the game's `?cover` mode.
`src/audio.ts` synthesizes the sounds with the Web Audio API.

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
