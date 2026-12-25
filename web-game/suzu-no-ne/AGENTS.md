# Under One Roof, Sound of Bells (`ひとつ屋根の下、鈴の音`)

Static HTML5 Galgame / visual novel (`index.html`, no build step) driven by data files and `.gal` scripts played by `engine/game.js` — edit the story, cast, theme, and assets rather than modifying `engine/`:

- **Config & variables (`game.json`)**: Title screen settings (`titleLayout: "japanese-plaque"`, `titleLines`, `titleSeal`, `titleBackground`, `titleLight`, `titleWeather`, `titleMusic`), ordered `"story"` file list (`story/prologue.gal`, `story/shrine.gal`, `story/street.gal`, `story/endings.gal`), `"i18n": "story/i18n.json"`, `"start"` scene (`scene_01_kitchen`), `"credits"`, and initial values for every variable in `"vars"` (`gift`).
- **Characters (`characters.json`)**: 5 single-file HTML Live2D characters (`狐狸巫女`, `小春`, `豆太`, `ハク`, `お鈴`) referencing `characters/*_live2d.html` with `live2d` framing/tint parameters and Web Speech TTS defaults. The runtime also supports `.livliv` models and static expression `sprites`.
- **Story scripts (`story/*.gal`, `story/i18n.json`)**: 21 scenes and 3 endings (`ending_a`, `ending_b`, `ending_c`) with Chinese-Japanese bilingual switching (`双语 / 中文 / 日本語`).
- **Time-of-day lighting (`昼 / 夕 / 夜`)**: `@bg <name> light=<day|dusk|night>` and `@light <day|dusk|night>` synchronize stage lighting across the 12 `assets/bg/*.webp` scenes.
- **Visual look (`theme.css`)**: CSS custom properties (`--gal-*`) and vertical Japanese plaque title styling.
- **Media & Canvas (`assets/`, `.ohmygame/canvas/`)**:
  - `assets/bg/*.webp` (12 backgrounds), `assets/bgm/*.ogg` (4 looping tracks), `assets/se/ending_bell.wav`, `assets/fonts/title-serif-jp-bold.woff2`.
  - `.ohmygame/canvas/boards/suzu-no-ne-media.json` indexes the workspace backgrounds and audio assets.
- **Credits (`CREDITS.md`)**: Attribution and licenses for scripts, characters, media, vendored `@livliv-dev/player`, and font subsets.

## Checking & playtesting

- Validate scripts, character expressions, variable initialization, route reachability, and asset files:
  ```bash
  node engine/check.mjs
  ```
  (Inside an OhMyGame workspace with the `galgame` plugin enabled, `omg galgame check` runs the same checker.)
- Playtest in headless Chromium via `window.__OHMYGAME_PLAYTEST__` and `window.galgame` (or jump straight into a scene with `?scene=<id>`).

## Cover

Opening `index.html?cover` stages the dusk shrine key visual (`shrine_dusk` with drifting cherry petals, the two lead Live2D characters `狐狸巫女` and `小春` on the left-center stage, and the vertical plaque title `ひとつ屋根の下、鈴の音` on the right without menu buttons) and sets `data-cover-ready="true"` on `<html>` once background decoding, fonts, and Live2D frames are ready. Capture with `node scripts/capture-cover.mjs suzu-no-ne` from the repository root.
