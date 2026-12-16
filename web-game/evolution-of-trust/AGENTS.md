# The Evolution of Trust: Agent Guide

A hand-drawn 2D interactive game-theory story and sandbox powered by PixiJS,
Howler.js, and TweenJS. No build step is required — serve the folder statically
and open `index.html`.

## Run

Serve the folder with any static HTTP server (required so `words.html` can be
loaded via XHR) and open `index.html`.

## Module map

| Area | Files | Change here to... |
| --- | --- | --- |
| Entry & script order | `index.html`, `js/main.js` | change page metadata, footer, or slide boot order |
| Narrative copy & localization | `words.html` | edit dialogue, labels, or translate into another language |
| Core slideshow & UI widgets | `js/core/` | modify buttons, sliders, text boxes, or payoff tables |
| Game-theory simulations | `js/sims/` (`PD.js`, `Iterated.js`, `Tournament.js`, `SandboxUI.js`) | tune strategies, payoffs, or tournament rules |
| Chapter slides | `js/slides/0_Slides_Intro.js` .. `9_Slides_Credits.js` | edit pacing, chapters, or interactive steps |
| Art & audio | `assets/`, `css/`, `social/` | replace sprites, sound effects, or styles |

## Rules

- Keep all asset and script paths relative so the game runs from any sub-path.
- Record any third-party asset changes in `CREDITS.md`.
