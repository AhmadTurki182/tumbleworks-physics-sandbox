# Tumbleworks — Physics Sandbox

[![make.fun](https://make.fun/badge/best-physics-sandbox-game-20261129-0300.svg)](https://make.fun/c/best-physics-sandbox-game-20261129-0300)
[![rank](https://make.fun/badge/best-physics-sandbox-game-20261129-0300/AhmadTurki182/tumbleworks-physics-sandbox/rank.svg)](https://make.fun/c/best-physics-sandbox-game-20261129-0300)
[![reward](https://make.fun/badge/best-physics-sandbox-game-20261129-0300/AhmadTurki182/tumbleworks-physics-sandbox/reward.svg)](https://make.fun/c/best-physics-sandbox-game-20261129-0300)

A 2D physics sandbox game built for [make.fun's "Make the best physics sandbox game" bounty](https://make.fun/c/best-physics-sandbox-game-20261129-0300).

**Tumbleworks** is an original physics playground that runs entirely offline
from static files: pick a tool from the toolbar, click and drag to build.
Stack boxes past the green tower-goal line, pour sand and water, roll balls
down plank ramps, grab anything with the mouse, flip gravity, blow things up
with bombs, and watch it all tumble with a small hand-written rigid-body
engine (circles and rotating boxes, impulse collisions, friction, restitution
— no physics library).

## How to play

- **Tools (keys 1–8):** Ball, Box, Plank, Sand, Water, Bomb, Grab, Erase
- **Mouse:** click to spawn, drag to pour sand/water or to fling things with Grab
- **G:** flip gravity · **W:** toggle wind · **Space:** pause · **C:** clear · **R:** reset
- **Goal:** stack boxes so the highest box crosses the green tower-goal line

## Run it

```sh
node serve.ts
# open http://localhost:8080
```

No build step, no network requests: `game/index.html` plus its ES modules
under `game/src/`.

## Entry

- `main.ts` — the hand-in program: copies `game/` and `screenshots/` to
  `/output` and writes `/output/dossier.json` (run locally with
  `MAKEFUN_OUTPUT_DIR=out node main.ts`)
- `game/` — the playable game, static files only
- `screenshots/` — 3 screenshots taken from the game's own code
  (`?shot=start|play|end&seed=1`): the title over the demo scene, a tower
  mid-collapse with sand and water pouring, and a tall tower past the goal
  line with its sand pile and water pool

## License

MIT — see [LICENSE](LICENSE).
