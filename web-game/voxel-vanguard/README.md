# Voxel Vanguard 一騎當千

**One warrior. A thousand foes.** A voxel Three Kingdoms action game for the
browser: seven officers, four historical chapters and three ranked trials.

Built with **Three.js r186** and a **fixed 60 Hz simulation**. Plain ES modules,
with no package installation or build step.

## Features

- Officer-specific voxel models, N1–N6 normal strings, C1–C6 charge attacks,
  air attacks, dodges and scripted Ultimate (奧義) sequences.
- Story objectives include duels, rescues, defence points, pursuit and
  battlefield set pieces, with officer-specific dialogue and endings.
- Hundreds of instanced soldiers, allied troops, army-specific colours and
  banners, voxel debris, hit-stop and impact effects.
- Enemy officers and allied hero NPCs with name and HP tags; Cao Cao, Zhang Liao
  and Xiahou Yuan have dedicated boss models and telegraphed attacks.
- Four fields: daylight Hulao Gate, dusk at Changban, the Red Cliffs night fleet
  and the golden-hour Mount Dingjun valley.
- Atmospheric haze, depth of field, bloom, a retro pixel look and automatic MSAA
  quality reduction under sustained load.
- Procedural Web Audio sound, Chinese / English screen text, brush calligraphy,
  ink-map prologues and ink-wipe transitions.

## Officers

| Officer | Weapon and fighting style | Ultimate |
| --- | --- | --- |
| **Liu Bei** (劉備) | Twin swords | 昭烈・雙龍斬 |
| **Guan Yu** (關羽) | Green Dragon Crescent Blade | 青龍偃月・天斬 |
| **Zhang Fei** (張飛) | Serpent spear | 燕人咆哮 |
| **Zhao Yun** (趙雲) | Spear strings and sweeping charges | 蒼龍破陣 — a dragon tears through the crowd |
| **Zhuge Liang** (諸葛亮) | Feather fan, wind blades and formation sigils | 東風・八陣 |
| **Huang Zhong** (黃忠) | Bow slashes, point-blank shots, fan shots, barrages, arrow rain, fire arrows and manual aim | 百步穿楊 — flaming volley and a giant arrow |
| **Lü Bu** (呂布) | Crescent halberd and crescent waves; also the Hulao Gate boss | 天下無雙・神鬼亂舞 |

Six officers are available initially; Lü Bu unlocks after clearing Chapter I.
Story chapters use the roster below; trials and free battle offer every
unlocked officer.

## Story campaign

Choose **Story (劇情模式)** on the title screen, then a chapter, difficulty and
officer. Chapters unlock in order when the preceding chapter is cleared, with
any of its officers on any difficulty.

| Chapter | Playable officers | Battle |
| --- | --- | --- |
| **I · Hulao Gate** (虎牢關, 190) | Liu Bei, Guan Yu, Zhang Fei | Guan Yu's timed Hua Xiong duel and the three brothers against Lü Bu |
| **II · Changban** (長坂坡, 208) | Zhao Yun, Zhang Fei | Rescue A Dou and return as Zhao Yun; hold and break the bridge as Zhang Fei |
| **III · Red Cliffs** (赤壁, 208) | Zhuge Liang, Zhao Yun | Defend the altar, summon the east wind, burn the chained ships and pursue Cao Cao to Huarong Road |
| **IV · Mount Dingjun** (定軍山, 219) | Huang Zhong, Zhao Yun | Fight uphill against Xiahou Yuan |

Follow the objective panel, its direction marker and the minimap. Story battles
can end in defeat if the hero falls or an objective fails; meat buns restore
HP. Results show rank, KOs, clear time, damage taken, the officer's ending and
newly earned records or unlocks.

## Trials and free battle

Choose **Trials (演武試煉)** on the title screen for ranked challenges, or
**Free battle (自由演武)** at the end of that list.

| Trial | Goal | Unlock |
| --- | --- | --- |
| **Thousand Slain** (千人斬) | Defeat 1,000 soldiers within 3 minutes; faster clears improve rank | Available from the start |
| **Hold the Bridge** (死守) | Defend Changban Bridge for 4 minutes against escalating assaults; more KOs improve rank | Clear Chapter II |
| **The Gauntlet** (過關斬將) | Defeat Xiahou Yuan, Zhang Liao, Cao Cao and Lü Bu in sequence; faster clears improve rank | Clear Chapter IV |

Free battle offers endless waves on any of the four fields from the start: the
hero cannot die, and no clear records or unlocks are earned there.

## Difficulty, records and saves

| Difficulty | Availability | Highest rank |
| --- | --- | --- |
| **Easy** (初級) | From the start | A |
| **Normal** (普通) | From the start | S |
| **Hard** (上級) | From the start | S |
| **Chaos** (修羅) | Clear any story chapter or trial on Hard | S |

Victories save the best rank, fastest clear and most KOs for each chapter or
trial × officer × difficulty. Records and the selected difficulty are saved in
browser `localStorage`; unlocks are derived from clear records.

## Run

ES modules don't load from `file://`, so serve the folder with any static
server:

```sh
python3 -m http.server 8000
```

Then open <http://localhost:8000>. Requires a WebGL2 browser; a desktop GPU is
recommended. Sound starts on the first key press or click.

## Controls

Keyboard and mouse, or a gamepad.

| Action | Keys | Gamepad |
| --- | --- | --- |
| Move (camera-relative) | WASD / arrow keys | left stick |
| Attack | J / left click | X □ |
| Charge / combo finisher | K / right click | Y △ |
| Jump | Space | A × |
| Dodge | L / Shift | R1 R2 |
| Ultimate (gauge full) | I | B ○ |
| Camera | mouse (click the field to lock it) / Q E | right stick |
| Recenter / face nearest officer | R | L1 L2 |
| Aim (Huang Zhong) | hold K / right click, release to loose | — |
| Toggle HUD control hints | H | |
| Pause / controls | Esc | |

Tap attack repeatedly for N1–N6. Charge from neutral gives C1; charge after
N1–N5 branches into C2–C6 (for example, **J → J → K** gives C3). Attack or
charge while airborne performs an air attack. Click the field to capture the
mouse for camera control; that first click does not attack. Losing pointer lock
or switching away from the window pauses the battle.

## Development

### URL options

| URL parameter | Description |
| --- | --- |
| `?enemies=N` | Enemy grunt slot capacity, 0–2000 (default 300) |
| `?go=free\|story\|trial` | Start directly in a battle, skipping the menus and the story prologue |
| `&char=ID` | Officer: `liubei`, `guanyu`, `zhangfei`, `zhaoyun`, `zhugeliang`, `huangzhong`, `lubu` (default `zhaoyun`) |
| `&ch=ID` | Chapter: `hulao`, `changban`, `chibi`, `dingjun`; trial: `slay`, `hold`, `gauntlet` |
| `&map=ID` | Free-battle field: `hulao`, `changban`, `chibi`, `dingjun` |
| `?hq` | Pin full render quality (no automatic MSAA downgrade) |

For example, `?go=free&char=lubu&map=hulao&enemies=300`. These shortcuts bypass
menu unlocks and roster restrictions.

### Checks

Run with **Node 22.15+**; no browser or package installation is needed.

| Command | Scope |
| --- | --- |
| `node checks/campaign.mjs` | Chapter scripting, progression, difficulty and records |
| `node checks/campaign-walk.mjs [chapter] [hero]` | Campaign routes through the real simulation |
| `node checks/trials.mjs` | Trial scripting, victory / defeat conditions and S-rank gates |
| `node checks/trials-bot.mjs [trial] [hero] [difficulty] [seed]` | Balance probe with input-only bots; supports `--dodge` and `--air` |
| `node checks/shared-originality.mjs` | Shared model geometry, render commands and scripted Ultimate timing |
| `node src/chars/check.mjs` | Playable / NPC kit contracts, portraits, moves, animation clips and Ultimates |
| `node src/world/changban.check.mjs` | Changban bridge set pieces and terrain / walk-height consistency |

These cover simulation and source contracts; they do not verify rendering or
replace playing the battles.

## Credits and license

Based on [voxel-musou](https://github.com/mike007jd/voxel-musou) by BubuAi,
under the MIT License (see [LICENSE](LICENSE)). See [CREDITS.md](CREDITS.md) for
three.js, the brush font and the changes made for this example.
