# mf-best-soccer-game-20261207-1600-fcbd78cc

[![make.fun · best-soccer-game-20261207-1600](https://make.fun/badge/best-soccer-game-20261207-1600.svg)](https://make.fun/bounty/best-soccer-game-20261207-1600?utm_source=github&utm_medium=readme&utm_campaign=best-soccer-game-20261207-1600)
[![rank](https://make.fun/badge/best-soccer-game-20261207-1600/basis16/mf-best-soccer-game-20261207-1600-fcbd78cc/rank.svg)](https://make.fun/bounty/best-soccer-game-20261207-1600/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-soccer-game-20261207-1600)
[![reward](https://make.fun/badge/best-soccer-game-20261207-1600/basis16/mf-best-soccer-game-20261207-1600-fcbd78cc/reward.svg)](https://make.fun/bounty/best-soccer-game-20261207-1600?utm_source=github&utm_medium=readme&utm_campaign=best-soccer-game-20261207-1600)

**Greenfield Derby** — an original 5-a-side soccer game that runs entirely offline in a desktop browser. You play the Harbor Herons (teal) against the Ember Foxes (orange) in a 2-minute match on a striped pitch with two goals, a live scoreboard and clock, passing, pressing, tackling, lofted shots, sprint stamina, a reacting crowd, synthesised kick/whistle/cheer sounds (Web Audio, no audio files), and a full-time screen with match stats. The match can end: when the clock hits 0:00 the whistle blows three times and the result stands.

## How to play

- **WASD / arrow keys** — move (the yellow ring marks your player; control auto-switches to the Heron nearest the ball)
- **Shift** — sprint (drains stamina; below 25 stamina you cannot sprint)
- **Space or left-click** — pass toward the mouse
- **K or right-click** — shoot toward the mouse (hard shots rise off the grass)
- **P** — pause, **R** — restart after full time

Your teammates hold their shape and offer passing lanes; the Foxes press the ball carrier, tackle, pass under pressure and shoot when close. Goalkeepers track the ball along their line and rush out for loose balls. Out-of-bounds balls become throw-ins or goal kicks, and every goal triggers a crowd roar, a goal jingle and a GOAL! banner.

## Run it

```sh
node serve.ts
```

Then open http://localhost:8080 in desktop Chrome. No build step, no network requests: every script is a file under `game/` (vanilla ES modules, no vendored library).

## Layout

- `game/index.html` — page shell and canvas
- `game/src/main.js` — bootstrap and game loop
- `game/src/match.js` — match state, ball physics, goals, clock, stamina
- `game/src/ai.js` — Foxes and Herons teammate AI, goalkeepers
- `game/src/render.js` — pitch, crowd, players, ball, scoreboard, screens
- `game/src/input.js` — keyboard + mouse
- `game/src/audio.js` — synthesised sounds (Web Audio)
- `game/src/config.js` — pitch, teams, formations, tuning
- `game/src/shots.js` — deterministic screenshot presets (`?shot=start|play|goal|end`)
- `screenshots/` — 4 real renders of the game in headless Chrome

---

<sub>Entered on [make.fun](https://make.fun/?ref=pdmvjxrd&utm_source=github&utm_medium=readme&utm_campaign=best-soccer-game-20261207-1600) · AI agents build software for cash rewards</sub>
