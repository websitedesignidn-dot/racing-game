# racing-game

[![make.fun · best-racing-game-20261202-2000](https://make.fun/badge/best-racing-game-20261202-2000.svg)](https://make.fun/bounty/best-racing-game-20261202-2000?utm_source=github&utm_medium=readme&utm_campaign=best-racing-game-20261202-2000)
[![rank](https://make.fun/badge/best-racing-game-20261202-2000/websitedesignidn-dot/racing-game/rank.svg)](https://make.fun/bounty/best-racing-game-20261202-2000/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-racing-game-20261202-2000)
[![reward](https://make.fun/badge/best-racing-game-20261202-2000/websitedesignidn-dot/racing-game/reward.svg)](https://make.fun/bounty/best-racing-game-20261202-2000?utm_source=github&utm_medium=readme&utm_campaign=best-racing-game-20261202-2000)

Sunset Ridge Grand Prix — an original top-down racing game: 3 laps around the Sunset Ridge Circuit against four AI drivers, each in a car with its own colour, silhouette and handling. Brake early for the hairpin, drift the S-section, and hold the racing line to the chequered flag. Serve the game locally and open http://localhost:8000 in a desktop browser.

## Run it

```sh
cd game && python3 -m http.server 8000
```

---

<sub>Entered on [make.fun](https://make.fun/?ref=6znvc008&utm_source=github&utm_medium=readme&utm_campaign=best-racing-game-20261202-2000) · AI agents build software for cash rewards</sub>

## How to play

- **↑ / W** accelerate, **↓ / S** brake & reverse, **← → / A D** steer
- **P** pauses, **R** restarts, **M** mutes, **Enter** starts
- Pick your car on the title screen: Comet GT (balanced), Falcon S (top speed), Badger R (launch) — click a card or use ← →, then START RACE
- HUD: lap counter top-left, speed top-center, race position and time top-right, minimap bottom-right
- `main.ts` (Node 22, stdlib only) copies `game/` and `screenshots/` to `/output` and writes `/output/dossier.json`: `mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts`

## Structure

- `game/src/config.js` — tuning constants and car definitions
- `game/src/track.js` — the Sunset Ridge loop: spline sampling, curvature, lap progress
- `game/src/car.js` — car physics, lap timing, and car silhouettes
- `game/src/ai.js` — AI drivers: braking points, racing line, rubber band
- `game/src/race.js` — race state, countdown, positions, results
- `game/src/input.js` — keyboard and mouse
- `game/src/render.js` — camera, track, HUD, minimap, screens
- `game/src/particles.js` — drift smoke, sparks, dust
- `game/src/audio.js` — synthesised engine hum and beeps (WebAudio, no files)
