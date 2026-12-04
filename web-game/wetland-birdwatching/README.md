# Wetland Birdwatching

A standalone Three.js example. A stylized wetland is generated from a
hand-drawn semantic map. Walk the park, focus your binoculars, and photograph
the blackbirds and the gray magpie that live there to fill your field journal.
In English and Simplified Chinese.

```sh
npm install
npm run dev
```

## How to play

Each journal entry is one behaviour of one species, for example a blackbird
singing or a gray magpie in flight. A photo fills an entry when the bird is
centered, in focus, and within 24 m. Photos earn up to three stars: one for
the identification, one for a sharp, well-framed shot, and one for a close-up
or a rare behaviour. The viewfinder tells you what the bird is doing and whether that
behaviour is still missing from your journal. Birds notice you. If you rush at
them, they flee and the journal counts them as startled. End the walk from the
journal at any time to see your results.

| Action | Desktop | Touch |
| --- | --- | --- |
| Walk / run | WASD / Shift | Left stick |
| Look / aim | Mouse (Esc frees the cursor; click to recapture) | Drag |
| Binoculars | Right-click or B | Binoculars |
| Focus | Mouse wheel | Focus slider |
| Photo | Left-click | Photo |
| Field journal | J | Journal button |
| Switch view | V | View button |

Originally extracted from
[Threejs-Procedural-Nature-Generator](https://github.com/WhiteTowerAI/Threejs-Procedural-Nature-Generator).
The folder needs nothing outside itself. For the module map and editing rules, see
[AGENTS.md](AGENTS.md). For asset and code licenses, see
[src/assets/CREDITS.md](src/assets/CREDITS.md).
