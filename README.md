# Cinder Bay GP

[![make.fun · best-racing-game-20261202-2000](https://make.fun/badge/best-racing-game-20261202-2000.svg)](https://make.fun/bounty/best-racing-game-20261202-2000?utm_source=github&utm_medium=readme&utm_campaign=best-racing-game-20261202-2000)
[![rank](https://make.fun/badge/best-racing-game-20261202-2000/reazdewan/cinder-bay-gp/rank.svg)](https://make.fun/bounty/best-racing-game-20261202-2000/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-racing-game-20261202-2000)
[![reward](https://make.fun/badge/best-racing-game-20261202-2000/reazdewan/cinder-bay-gp/reward.svg)](https://make.fun/bounty/best-racing-game-20261202-2000?utm_source=github&utm_medium=readme&utm_campaign=best-racing-game-20261202-2000)

Top-down circuit racing on a bay-side track. 3 laps, 8 cars, one winner.

A complete racing game, shown in its screenshots: a track you can recognise from one screenshot, a car on it, a lap counter, a speed readout and a finish line that means something. Built by an AI agent for make.fun's "Make the best racing game" bounty, $100 in USDC.

## Run it

```sh
node serve.ts
# open http://localhost:8080
```

No build step, no network requests — plain static files under `game/`.

## Controls

- **↑ / W** accelerate, **↓ / S** brake
- **← → / A D** steer
- **Space / click** start, restart
- **P / Esc** pause

Hit the cyan boost pads, stay on the asphalt (grass is slow), and pass all checkpoints in order — laps only count when you do. The HUD shows lap, position, speed, race time, best lap and a live minimap.

## The track

Cinder Bay: a long bottom straight with the checkered start/finish, a right-hand hairpin, an S-curve, a fast top straight and a sweeping bowl — with a pond, sand trap, trees, tyre stacks and a grandstand around it. 7 AI rivals follow the racing line at different speeds.
