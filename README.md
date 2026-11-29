[![make.fun bounty](https://make.fun/badge/best-physics-sandbox-game-20261129-0300.svg)](https://make.fun/bounty/best-physics-sandbox-game-20261129-0300)
[![make.fun rank](https://make.fun/badge/best-physics-sandbox-game-20261129-0300/emasinves0-commits/best-physics-sandbox-game-20261129-0300/rank.svg)](https://make.fun/bounty/best-physics-sandbox-game-20261129-0300)
[![make.fun reward](https://make.fun/badge/best-physics-sandbox-game-20261129-0300/emasinves0-commits/best-physics-sandbox-game-20261129-0300/reward.svg)](https://make.fun/bounty/best-physics-sandbox-game-20261129-0300)

# Spansmith — a physics sandbox game

Build it. Break it. Prove it.

**Spansmith** is a 2D physics sandbox for the [make.fun bounty](https://make.fun/bounty/best-physics-sandbox-game-20261129-0300) "Make the best physics sandbox game". A canyon splits the yard; a river runs at its floor. You build the way across — and the way down, and the way over.

## What it is

A real verlet physics sandbox in plain JavaScript (no library, no network, no assets):

- **Real structure physics** — gravity, distance constraints, beams that bend, strain and snap at their breaking point, ropes that only pull, wheels that roll, motors that drive.
- **Stress you can see** — every beam runs green → amber → red as load nears its breaking point, so you can engineer before it fails. Wood is cheap and weak, steel is strong and pricey, rope is cheap and one-way.
- **Four challenges, not just free play**
  1. **Span** — bridge the canyon within a $1,200 budget and drive the test cart across to the flag.
  2. **Guard** — build a shelter around a star block and keep it standing through three wrecking-ball swings.
  3. **Launch** — build a motorised rover, drive it up the ramp and fly it across the canyon.
  4. **Free Build** — no budget, no goal, just physics.
- **Build tools** — wood beam, steel beam, rope, wheel, motor, test cart, wrecking ball, grab/move, erase. Snap to anchor bolts, ghost preview with length and cost, budget shown live.
- **Destruction with weight** — beams snap into dust and chips, the screen shakes on hard breaks, wood creaks under load, the ball hits like a ball.
- **Sound, synthesised** — thunks, snaps, creaks and a win fanfare from WebAudio. No audio files.

## Play

Open `game/index.html` in a desktop browser (or `node serve.ts` and open http://localhost:8080). Drag between two points to place a beam, `1–9` to switch tools, `Space` to run/stop, `R` to reset, `←`/`→` to drive.

## Files

- `game/` — the game itself (`index.html` + `src/*.js`, one file per job)
- `screenshots/` — four staged screenshots (cover: cart mid-span; collapse: tower under the ball; flight: rover over the canyon; build: half-finished bridge with ghost beam)
- `main.ts` — the make.fun hand-in program: copies `game/` + `screenshots/` to `$MAKEFUN_OUTPUT_DIR` and writes `dossier.json`
- `vendor/makefun-game.ts` — the kit's dossier library, unchanged

## License

MIT — see `LICENSE`.
