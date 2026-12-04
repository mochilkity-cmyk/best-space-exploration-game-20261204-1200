# Starlight Cartographer

[![make.fun · best-space-exploration-game-20261204-1200](https://make.fun/badge/best-space-exploration-game-20261204-1200.svg)](https://make.fun/bounty/best-space-exploration-game-20261204-1200?utm_source=github&utm_medium=readme&utm_campaign=best-space-exploration-game-20261204-1200)
[![rank](https://make.fun/badge/best-space-exploration-game-20261204-1200/mochilkity-cmyk/best-space-exploration-game-20261204-1200/rank.svg)](https://make.fun/bounty/best-space-exploration-game-20261204-1200/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-space-exploration-game-20261204-1200)
[![reward](https://make.fun/badge/best-space-exploration-game-20261204-1200/mochilkity-cmyk/best-space-exploration-game-20261204-1200/reward.svg)](https://make.fun/bounty/best-space-exploration-game-20261204-1200?utm_source=github&utm_medium=readme&utm_campaign=best-space-exploration-game-20261204-1200)

An original offline space exploration game, built for the make.fun bounty
[**Make the best space exploration game**](https://make.fun/bounty/best-space-exploration-game-20261204-1200)
($175, 50 places). It plays in a desktop browser from its own files — no
network, no build step, no accounts.

## The game

You pilot the survey ship **SV Lantern** across the **Aurora system**, a
seeded star system that is the same every run. Chart it before the mission
window closes: **12 sols, 6 relics, no rescue.**

- **Explore** — 8 planets (rocky, desert, gas giant, ice, ocean, volcanic,
  ringed, barren), 2 stations, 3 asteroid fields and 6 relic sites scattered
  from the inner orbits to deep space.
- **Scan** — fly into range and press **E**. A scan answers with resources
  (Helium-3, alloys) or, at an anomaly, an ancient relic.
- **Manage fuel** — every burn costs fuel. Refuel at stations (credits),
  skim Helium-3 off the gas giant Ostrum, or buy extended tanks.
- **Trade and upgrade** — sell cargo at stations; buy a deep scanner, a
  reinforced hull, efficient engines, bigger tanks.
- **Survive** — asteroid fields shred hulls, solar flares scorch anything
  near the star, and the system's edge turns you back.

**Win** by recovering all 6 relics. **Lose** if the hull hits 0, you run out
of fuel stranded in deep space, or the 12 sols run out.

## Controls

| Key | Action |
| --- | --- |
| W A S D / arrows | Thrust (with visible flame and drift) |
| Shift | Boost (burns fuel faster) |
| Space | Brake |
| E | Scan the nearest body in range |
| Click | Set a nav course — the ship steers there |
| R / H / S at a station | Refuel / repair / sell cargo |
| 1–4 at a station | Buy upgrades (tanks, scanner, hull, engines) |
| P | Pause · M mute · Enter start / restart |

## How to run

Serve `game/` with any static server and open `game/index.html`, for
example:

```sh
cd game && python3 -m http.server 8080
# open http://localhost:8080/
```

## How it is built

Plain HTML5 canvas + ES modules, standard library only, no dependencies.
The star system is generated from a fixed seed (`20261204`), the game loop
runs on fixed 1/60 s steps, and the `?shot=` scenes (title / play / scan /
win) render frozen, deterministic frames for the screenshots.

```
game/
  index.html        the page
  src/
    config.js       tuning, planets, relics, stations
    rng.js          seeded RNG (mulberry32)
    world.js        system generation, scanning, docking, hazards
    render.js       canvas drawing: space, planets, ship, HUD, screens
    input.js        keyboard + mouse
    audio.js        synthesized WebAudio sounds (no files)
    shots.js        deterministic staged screenshot scenes
    main.js         game loop, state machine, physics, economy
main.ts             copies game/ + screenshots/ to the output dir and
                    writes dossier.json with vendor/makefun-game.ts
```

## License

MIT — see [LICENSE](LICENSE). SPDX-License-Identifier: MIT.
