# Credits

*Under One Roof, Sound of Bells* (`ひとつ屋根の下、鈴の音` / `同一屋檐下，铃铛声响`) was written, rigged, generated, and assembled by the OhMyGame team in OhMyGame using the Galgame visual novel runtime. Its story scripts (`story/*.gal`, `story/i18n.json`), Galgame runtime (`engine/`), single-file HTML Live2D character rigs (`characters/*_live2d.html`), and media (`assets/`) are licensed under the [Apache License, Version 2.0](../../LICENSE).

## Characters, Backgrounds & Audio

- **Characters (`characters/*_live2d.html`)**: Five original single-file WebGL Live2D-style character players (`fox_v3_live2d.html`, `koharu_live2d.html`, `mameta_live2d.html`, `haku_live2d.html`, `osuzu_live2d.html`) authored and rigged by the OhMyGame team (Apache-2.0).
- **Scene backgrounds (`assets/bg/*.webp`)**: Twelve 16:9 time-of-day background illustrations (`living_day/dusk/night`, `shrine_day/dusk/night`, `street_day/dusk/night`, `kitchen_day`, `shrine_back_day`, `suzuya_dusk`) generated and curated by the OhMyGame team, indexed in `.ohmygame/assets.json` and `.ohmygame/canvas/boards/suzu-no-ne-media.json` (Apache-2.0).
- **Music & sound effects (`assets/bgm/*.ogg`, `assets/se/ending_bell.wav`)**: Four looping Japanese visual-novel background music tracks (`BGM-title.ogg`, `BGM-1_hidamari.ogg`, `BGM-2_keidai.ogg`, `BGM-3_yuyake.ogg`) and the ending bell chime (`ending_bell.wav`) created for this demo by the OhMyGame team (Apache-2.0).

## Third-Party Runtime & Fonts

- **LivLiv Player (`engine/vendor/livliv-player/`)**: `@livliv-dev/player` by LivLiv (`https://livliv.ai`), licensed under the Apache License 2.0 (see [`engine/vendor/livliv-player/LICENSE`](engine/vendor/livliv-player/LICENSE)), including Chinese syllable lip-sync tables derived from Unicode CLDR under the Unicode License V3 (see [`engine/vendor/livliv-player/NOTICE`](engine/vendor/livliv-player/NOTICE)).
- **Title glyph subset (`assets/fonts/title-serif-jp-bold.woff2`)**: Subsetted vertical plaque title glyphs from Noto Serif CJK JP / Source Han Serif JP, licensed under the SIL Open Font License 1.1 (OFL-1.1).
