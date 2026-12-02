// Ashfall Grand Prix — screenshot staging.
// One job: put the game into a fixed, photogenic state for each screenshot
// (?shot=start|play|finish|drift), using the game's own physics and art.
// No randomness: the same shot always stages the same frame.
(function (global) {
  'use strict';

  var TRACK = global.ASHFALL_TRACK;
  var CAR = global.ASHFALL_CAR;
  var CFG = global.ASHFALL_CONFIG;

  // Place the four cars on the grid, bumper to bumper on the start straight.
  function placeOnGrid(state) {
    state.cars.forEach(function (car, i) {
      var slot = i;
      var spot = TRACK.pointAt(TRACK.startIndex - slot * 7, (slot % 2 === 0 ? -34 : 34));
      car.x = spot.x;
      car.y = spot.y;
      car.angle = spot.angle;
      car.speed = 0;
      car.velX = 0;
      car.velY = 0;
      car.sampleIndex = TRACK.startIndex - slot * 7;
      car.progress = -slot * 7;
      car.lap = 1;
    });
  }

  // Put the cars mid-corner, bunched together, at speed.
  function placeInCorner(state, sampleIndex, lap) {
    state.cars.forEach(function (car, i) {
      var spot = TRACK.pointAt(sampleIndex - i * 9, (i % 2 === 0 ? -26 : 30) + (i - 1.5) * 6);
      car.x = spot.x;
      car.y = spot.y;
      car.angle = spot.angle + (i % 2 === 0 ? 0.06 : -0.05);
      car.speed = 430 - i * 22;
      car.velX = Math.cos(car.angle) * car.speed;
      car.velY = Math.sin(car.angle) * car.speed;
      car.sampleIndex = sampleIndex - i * 9;
      car.progress = (lap - 1) * TRACK.data.count + (sampleIndex - i * 9);
      car.lap = lap;
      car.lapStartMs = 45200;
      car.bestLapMs = 44180;
    });
  }

  function stageStart(state) {
    placeOnGrid(state);
    state.phase = 'countdown';
    state.countdownLabel = '2';
    state.countdownMs = 400;
    state.raceMs = 0;
    state.skids.length = 0;
  }

  function stagePlay(state) {
    // Lap 2, through the right-hand hairpin (sample ~430), cars close.
    placeInCorner(state, 430, 2);
    state.phase = 'race';
    state.raceMs = 91200;
    state.cars[0].lapStartMs = 45200;
    state.skids.length = 0;
  }

  function stageFinish(state) {
    // Race just finished: player crossed the line first.
    state.cars.forEach(function (car, i) {
      var spot = TRACK.pointAt(TRACK.startIndex + 12 - i * 10, (i % 2 === 0 ? -30 : 30));
      car.x = spot.x;
      car.y = spot.y;
      car.angle = spot.angle;
      car.speed = 300 - i * 40;
      car.velX = Math.cos(car.angle) * car.speed;
      car.velY = Math.sin(car.angle) * car.speed;
      car.sampleIndex = TRACK.startIndex + 12 - i * 10;
      car.progress = 2 * TRACK.data.count + 12 - i * 10;
      car.lap = CFG.totalLaps;
      car.finished = true;
      car.finishMs = 132400 + i * 1850;
      car.bestLapMs = 43120 + i * 700;
      car.lastLapMs = 43890 + i * 900;
    });
    state.phase = 'results';
    state.raceMs = 132400;
    state.position = 1;
    state.skids.length = 0;
  }

  function stageDrift(state) {
    // Mid-hairpin drift: player sideways with skid marks already laid down.
    placeInCorner(state, 445, 2);
    var player = state.cars[0];
    player.angle += 0.55;
    player.drifting = true;
    state.phase = 'race';
    state.raceMs = 96400;
    // Pre-seed skid marks trailing through the corner.
    state.skids.length = 0;
    for (var k = 0; k < 26; k++) {
      var a = TRACK.pointAt(445 - k * 2, -26);
      var b = TRACK.pointAt(445 - k * 2 - 1, -26);
      state.skids.push({ x1: a.x, y1: a.y, x2: b.x, y2: b.y, alpha: 0.5 });
      var c = TRACK.pointAt(445 - k * 2, 30);
      var d = TRACK.pointAt(445 - k * 2 - 1, 30);
      state.skids.push({ x1: c.x, y1: c.y, x2: d.x, y2: d.y, alpha: 0.5 });
    }
  }

  var STAGES = {
    start: stageStart,
    play: stagePlay,
    finish: stageFinish,
    drift: stageDrift,
  };

  function stageShot(state, name) {
    var fn = STAGES[name];
    if (!fn) return false;
    fn(state);
    return true;
  }

  global.ASHFALL_SHOTS = {
    stageShot: stageShot,
    stages: Object.keys(STAGES),
  };
})(typeof window !== 'undefined' ? window : globalThis);
