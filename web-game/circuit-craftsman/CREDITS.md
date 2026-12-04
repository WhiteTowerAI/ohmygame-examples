# Asset and Code Credits

Game code is distributed under this repository's Apache License 2.0.

## Artwork, fonts and audio

The game ships no image, font or audio files. The board is drawn in code with
Phaser Graphics, the interface uses the system font, and `src/audio.ts`
synthesizes the sounds with the Web Audio API. The catalog cover in
`../../covers/circuit-craftsman.webp` is a screenshot of the game's `?cover`
mode.

## Runtime dependencies

| Package | Source | License | Distributed notice |
| --- | --- | --- | --- |
| Phaser 3.90.0 | [phaserjs/phaser](https://github.com/phaserjs/phaser) | MIT | `dist/licenses/phaser.txt` |
| Lucide icons | [lucide-icons/lucide](https://github.com/lucide-icons/lucide) | ISC (MIT-compatible) | `dist/licenses/lucide.txt` |
| logic-solver 2.0.1 | [meteor/logic-solver](https://github.com/meteor/logic-solver) | MIT | `dist/licenses/logic-solver.txt` |

Dependencies are installed from the versions in `package-lock.json`.
`vite.config.ts` copies their license files into every production build.
