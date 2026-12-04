# Credits

Voxel Vanguard is based on [voxel-musou](https://github.com/mike007jd/voxel-musou)
by BubuAi, published under the MIT License. The original copyright and license
are kept in [`LICENSE`](LICENSE). This example is based on commit
`aba5fb8f43b713e88e8ac3a3105e48f01941dc7f`.

## Third-party code and fonts

| Work | Version | License | Files |
| --- | --- | --- | --- |
| [three.js](https://github.com/mrdoob/three.js) | r186 (npm `three@0.186.0`) | MIT | `vendor/three/`, license in `vendor/three/LICENSE` |
| [Yuji Boku](https://github.com/Kinutafontfactory/Yuji) by Kinuta Font Factory | — | SIL Open Font License 1.1 | `src/ui/brush.woff2` (subset), license in `src/ui/brush.OFL.txt` |

The files in `vendor/three/` are identical to `build/` and `examples/jsm/` in
`three@0.186.0`.

## Assets

There are no image, model or audio files. Officers, soldiers and scenery are
voxel models built in code, and all sound is synthesized with the Web Audio
API.

## Changes for this example

- Renamed from Voxel Musou to Voxel Vanguard (一騎當千). The title logo, page
  title and pause menu use the new name, and the loading seal shows 當千.
- The special attack is called 奧義 / Ultimate in player-facing text (HUD
  gauge, cut-in, officer select, loading tip and controls). Code identifiers
  keep the name `musou`.
- `src/ui/brush.woff2` was re-subset from Yuji Boku to add the new characters
  (一, 當, 千, 奧), keeping every character the original subset had.
- `README.md` was rewritten for the new name, without the trailer and
  screenshots. The `media/` folder was left out. three.js's license was added
  to `vendor/three/`.

The gameplay draws on the Three Kingdoms history and the "one against a
thousand" action genre. Officer names, lines and historical phrases such as
天下無雙 are kept as written.
