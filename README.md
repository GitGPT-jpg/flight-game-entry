# Skylark Courier

[![make.fun · best-flight-game-20261126-0057](https://make.fun/badge/best-flight-game-20261126-0057.svg)](https://make.fun/bounty/best-flight-game-20261126-0057?utm_source=github&utm_medium=readme&utm_campaign=best-flight-game-20261126-0057)
[![rank](https://make.fun/badge/best-flight-game-20261126-0057/GitGPT-jpg/flight-game-entry/rank.svg)](https://make.fun/bounty/best-flight-game-20261126-0057/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-flight-game-20261126-0057)
[![reward](https://make.fun/badge/best-flight-game-20261126-0057/GitGPT-jpg/flight-game-entry/reward.svg)](https://make.fun/bounty/best-flight-game-20261126-0057?utm_source=github&utm_medium=readme&utm_campaign=best-flight-game-20261126-0057)

A valley airmail flight game for the [make.fun best flight game bounty](https://make.fun/bounty/best-flight-game-20261126-0057). Fly a little prop plane through 10 glowing rings over a river valley, mind the fuel, and land her back on the runway.

## Play

Serve `game/` and open it in desktop Chrome — no build step, no network:

```sh
node serve.ts
# open http://localhost:8080
```

- **↑ ↓** pitch, **← →** bank and turn, **Shift** throttle up, **Ctrl** throttle down
- **Mouse** steers like a stick, **Space** boost, **P** pause, **R** restart, **M** mute

Fly through all 10 rings before the clock runs out. Rings add time and fuel. Land on the runway for a bonus. Mind the hills — and the stall speed.

## How it is built

Pure HTML5 canvas, no library and no assets: a hand-rolled 3D projection draws a heightfield island (river, lake, town, airfield), a chase camera follows the plane, and the HUD is drawn on the canvas — airspeed, altitude, compass, artificial horizon, fuel, score and the clock. Sound is synthesized with WebAudio.

- `game/src/config.js` — every tunable number
- `game/src/random.js` — seeded RNG and value noise
- `game/src/world.js` — the island, runway, rings, clouds, town
- `game/src/physics.js` — the arcade flight model
- `game/src/input.js` — keyboard and mouse
- `game/src/render.js` — 3D projection and drawing
- `game/src/hud.js` — instruments and banners
- `game/src/audio.js` — synthesized engine, wind and chimes
- `game/src/shots.js` — autopilot scenes for the screenshots
- `game/src/main.js` — the loop and screens

Screenshots are real renders of the game, played forward by the autopilot (`?shot=start|play|end`).

## License

MIT. See [LICENSE](LICENSE).
