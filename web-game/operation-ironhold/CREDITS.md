# Credits

Operation Ironhold was made by StarKnightt and is published at
<https://github.com/StarKnightt/operation-ironhold> under the MIT License.
The original copyright and license are kept in [`LICENSE`](LICENSE). This
example is based on commit `93ecc95b826b3a1ae02877c430f19a2276690b74`.

## Third-party code

| Code | Version | License | File |
| --- | --- | --- | --- |
| [three.js](https://github.com/mrdoob/three.js) | r128 (npm `three@0.128.0`) | MIT | `vendor/three.min.js`, license in `vendor/three.LICENSE` |

## Assets

There are no image, audio or model files. Every texture and model is generated
in code at load, and every sound is synthesized with the Web Audio API.

## Changes for this example

- three.js is loaded from `vendor/three.min.js` instead of a CDN, so the game
  runs offline. The file is identical to `build/three.min.js` in
  `three@0.128.0`. This is the only change to `index.html`.
- `README.md` no longer embeds screenshots and describes the vendored three.js.
- The Wavedash build files (`wavedash.toml`, `tools/build-wavedash.mjs`,
  `tools/wavedash-hooks.js`) and the screenshots were left out. The cover was
  made from the repository's `og.jpg`.
