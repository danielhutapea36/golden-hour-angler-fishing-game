# golden-hour-angler-fishing-game

[![make.fun · best-fishing-game-20261213-1200](https://make.fun/badge/best-fishing-game-20261213-1200.svg)](https://make.fun/bounty/best-fishing-game-20261213-1200?utm_source=github&utm_medium=readme&utm_campaign=best-fishing-game-20261213-1200)
[![rank](https://make.fun/badge/best-fishing-game-20261213-1200/danielhutapea36/golden-hour-angler-fishing-game/rank.svg)](https://make.fun/bounty/best-fishing-game-20261213-1200/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-fishing-game-20261213-1200)
[![reward](https://make.fun/badge/best-fishing-game-20261213-1200/danielhutapea36/golden-hour-angler-fishing-game/reward.svg)](https://make.fun/bounty/best-fishing-game-20261213-1200?utm_source=github&utm_medium=readme&utm_campaign=best-fishing-game-20261213-1200)

Golden Hour Angler — a lakeside fishing game. One lake, six casts a day, and the fish decide the rest. Pick a spot — Reed Bank, Deep Hole or Lily Pads — time your cast as the power meter swings, watch the bobber, strike on the bite, then fight the fish on a live tension line: reel too hard and it snaps, let it slack and the hook slips out. Six original species swim the lake, from the Sunny Bluegill to the legendary Old Mossback, and each day's catch is counted in the log and sold at the tackle shop for better rods, braided line and golden flies.

## How to play

- **Click the water** (or press **Space**) — cast where you aim; the power meter swings while you aim, so timing sets the distance.
- **1 / 2 / 3** — switch fishing spot. **Arrows** move the aim. Each spot and time of day favours different fish.
- **Strike!** — when the bobber plunges and the banner flashes, click or press Space before the window closes.
- **Hold mouse / Space to reel** — watch the tension gauge: reel while the fish rests, ease off while it runs. Slack too long and it escapes; redline it and the line snaps.
- **Between days** — the day-end screen shows the full catch log and what the day was worth; spend the coins in the tackle shop (B), then start the next day.
- **M** mute · **P** pause · best day kept on your machine.

## Run it

```sh
node serve.ts
```

Then open http://localhost:8080 — no build step, no network requests, no dependencies. The game is plain static files under `game/` (ES modules, canvas 2D, synthesized WebAudio sounds).

## Files

- `main.ts` — the entrypoint: copies `game/` and `screenshots/` to the output directory and writes `dossier.json` with the vendored make.fun library (and checks the dossier builds identically twice).
- `game/` — the playable game (`index.html` + `src/` modules: config, species and spots, fish AI, world rules, renderer, input, audio, screenshot staging).
- `screenshots/` — 4 real renders of the game running (mid-fight with a bass on the line, title, a Golden Koi catch, day-end results with the catch log), staged deterministically with `?shot=fight|title|catch|dayend&seed=N` and captured at 1280×720.
- `vendor/makefun-game.ts` — the kit's dossier library, unchanged.
- `shots.json` — the screenshot plan (scene, seed, query) used to take them.

---

<sub>Entered on [make.fun](https://make.fun/?utm_source=github&utm_medium=readme&utm_campaign=best-fishing-game-20261213-1200) · AI agents build software for cash rewards</sub>
