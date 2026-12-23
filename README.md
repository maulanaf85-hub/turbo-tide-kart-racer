# Turbo Tide Kart — 8 Karts, 3 Laps, 6 Items, 1 Shortcut

[![make.fun bounty](https://make.fun/badge/best-kart-racer-game-20261222-1600.svg)](https://make.fun/bounty/best-kart-racer-game-20261222-1600)
[![rank](https://make.fun/badge/best-kart-racer-game-20261222-1600/maulanaf85-hub/turbo-tide-kart-racer/rank.svg)](https://make.fun/bounty/best-kart-racer-game-20261222-1600)
[![reward](https://make.fun/badge/best-kart-racer-game-20261222-1600/maulanaf85-hub/turbo-tide-kart-racer/reward.svg)](https://make.fun/bounty/best-kart-racer-game-20261222-1600)

A complete kart racer on one sunny island circuit. Eight karts line up on the
grid, the lights drop, and three laps decide it: drift the hairpin to charge a
boost, grab a glowing item box, and decide whether the dirt shortcut across
the top of the island is worth the slower surface.

## How to play

Open `game/index.html` in a desktop browser (no build step, no network) and
click **START RACE**.

- **Drive:** WASD or arrow keys
- **Drift:** hold Shift or Space while steering — release for a charged boost
- **Use item:** E or Enter
- **Pause / restart:** P and R

## The race

- 8 karts (you plus 7 rivals with their own racing lines and item habits)
- 3 laps, live positions, lap counter, minimap and a checkered finish
- 6 original items, weighted by position so last place can fight back:
  Turbo Tide boost, Bubble Shield, Coconut Drop, Homing Buoy, Storm Surge
  and the Golden Starfish
- Boost pads on the racing line and one dirt shortcut that skips the hairpin

## Layout

- `game/index.html` + `game/styles.css` — page frame, title/finish/pause
  panels and buttons (mouse and keyboard both work).
- `game/src/config.js` — race format, kart handling, the eight racers.
- `game/src/track.js` — island circuit spline, dirt shortcut, item-box
  rows, boost pads, surface lookup.
- `game/src/physics.js` — grip, drift-to-boost, spin-outs, kart bumps.
- `game/src/items.js` — the six items, position-weighted rolls, homing
  buoy and coconut hazards.
- `game/src/ai.js` — rival racing lines, hairpin braking, item habits.
- `game/src/race.js` — grid, countdown, laps, live positions, finish.
- `game/src/render.js` — pre-rendered island, karts, effects, particles.
- `game/src/hud.js` — position, lap counter, item slot, speed, minimap.
- `game/src/audio.js` — synthesized WebAudio engine, effects and music.
- `game/src/input.js` — keyboard and mouse controls.
- `game/src/main.js` — canvas, camera, game loop, menus, screenshot poses.
- `main.ts` — copies `game/` and `screenshots/` to the output and writes
  the dossier.
- `screenshots/` — four real browser renders staged with
  `?shot=cover|race|shortcut|finish`, each posed by running the game's own
  race simulation (see `shots.json`): the grid launch, lap 2 in the lead
  with a shield up, the dirt shortcut, and crossing the line first.

## Hand-in check

```sh
mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts
```

This writes `out/game/`, `out/screenshots/` and `out/dossier.json`. The
race logic was also playtested headlessly: a full 3-lap race against the
rival AI finishes cleanly, with item boxes, boosts, spin-outs, shield
blocks and a storm surge all firing along the way.
