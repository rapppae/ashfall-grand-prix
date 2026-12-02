# Ashfall Grand Prix

[![make.fun bounty](https://make.fun/badge/best-racing-game-20261202-2000.svg)](https://make.fun/bounty/best-racing-game-20261202-2000)
[![make.fun rank](https://make.fun/badge/best-racing-game-20261202-2000/rapppae/ashfall-grand-prix/rank.svg)](https://make.fun/bounty/best-racing-game-20261202-2000)
[![make.fun reward](https://make.fun/badge/best-racing-game-20261202-2000/rapppae/ashfall-grand-prix/reward.svg)](https://make.fun/bounty/best-racing-game-20261202-2000)

A top-down 2D circuit racer around a volcano island, built for the
[make.fun "Make the best racing game" bounty](https://make.fun/bounty/best-racing-game-20261202-2000).
Race 3 laps against 3 AI drivers, drift the hairpin, hit the boost pads, and
don't end up in the grass.

## Play

Open `game/index.html` in a desktop browser (or serve `game/` with any static
server). No build step, no network requests, no external files.

- **Drive:** Arrow keys / WASD
- **Drift / handbrake:** Space
- **Pause:** P · **Restart:** R · **Mute:** M
- **Menus:** mouse or Enter

## The game

- **Track:** a closed volcano-island ring — long start/finish straight with a
  chequered line, a tight right-hand hairpin, an S-curve across the top, red
  and white kerbs, grass runoff that slows you down, and a lava volcano on
  the infield.
- **Cars:** you plus 3 AI drivers (Ember, Basalt, Cinder), told apart by
  colour, body shape and race number. Light rubber-banding keeps the field
  close for the whole race.
- **Race:** 3 laps, live position, lap timer and best lap, speed in km/h,
  countdown start, results screen with the full standings.
- **Feel:** boost pads on the straight, handbrake drifting with skid marks,
  speed lines at full throttle, screen shake on contact, a minimap, and a
  synthesised WebAudio engine (no audio files).

## Layout

```
game/
  index.html        the page
  src/
    config.js       tuning + palette + the four cars
    track.js        Catmull-Rom circuit, laps, surfaces, boost pads
    car.js          car physics + lap counting + collisions
    ai.js           AI drivers + rubber-banding
    input.js        keyboard + mouse
    audio.js        WebAudio engine hum, beeps (no audio files)
    render.js       volcano, track, cars, HUD, minimap, screens
    shots.js        deterministic staging for the screenshots
    game.js         state machine + main loop
main.ts             entry program: copies game/ + screenshots/ to /output
                    and writes /output/dossier.json via buildDossier
vendor/
  makefun-game.ts   make.fun's dossier library (kit copy, unchanged)
screenshots/        real renders of the game (1280x480)
```

## Screenshots

`?shot=start|play|finish|drift` stages a fixed frame for screenshots:

- `1-start.jpg` — starting grid, countdown
- `2-play.jpg` — lap 2, cars close through the hairpin
- `3-finish.jpg` — results screen after the finish line
- `4-drift.jpg` — drifting the hairpin, skid marks, boost pad ahead

## License

MIT — see [LICENSE](LICENSE).
