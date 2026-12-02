// Ashfall Grand Prix — game state machine and main loop.
// One job: own the race (title, countdown, race, results, pause), step every
// car each frame, and hand the state to the renderer.
(function (global) {
  'use strict';

  var CFG = global.ASHFALL_CONFIG;
  var CAR = global.ASHFALL_CAR;
  var AI = global.ASHFALL_AI;
  var INPUT = global.ASHFALL_INPUT;
  var AUDIO = global.ASHFALL_AUDIO;
  var RENDER = global.ASHFALL_RENDER;
  var SHOTS = global.ASHFALL_SHOTS;

  var canvas = null;
  var ctx = null;
  var state = null;
  var lastTs = 0;
  var shotMode = null;

  function newRace() {
    var cars = CFG.cars.map(function (spec, i) { return CAR.makeCar(spec, i); });
    return {
      phase: 'title',        // title | countdown | race | results | paused
      cars: cars,
      raceMs: 0,
      position: 4,
      countdownMs: 0,
      countdownLabel: '3',
      countdownStep: 0,
      skids: [],
      shake: 0,
      startButton: null,
      pausedFrom: null,
    };
  }

  function resetToGrid() {
    state.cars.forEach(function (car, i) {
      var fresh = CAR.makeCar(car.spec, i);
      Object.keys(fresh).forEach(function (k) { car[k] = fresh[k]; });
    });
    state.raceMs = 0;
    state.position = 4;
    state.skids.length = 0;
    state.shake = 0;
  }

  function startCountdown() {
    resetToGrid();
    state.phase = 'countdown';
    state.countdownMs = 0;
    state.countdownStep = 0;
    state.countdownLabel = '3';
    AUDIO.start();
    AUDIO.countdownBeep(false);
  }

  function startRace() {
    state.phase = 'race';
    state.raceMs = 0;
    state.cars.forEach(function (car) { car.lapStartMs = 0; });
    AUDIO.countdownBeep(true);
  }

  function finishRace() {
    state.phase = 'results';
    AUDIO.silence();
  }

  // Record skid marks from a drifting car's rear wheels.
  function recordSkids(car, dt) {
    if (!car.drifting) return;
    var rearX = car.x - Math.cos(car.angle) * 16;
    var rearY = car.y - Math.sin(car.angle) * 16;
    var perpX = Math.cos(car.angle + Math.PI / 2);
    var perpY = Math.sin(car.angle + Math.PI / 2);
    var prevX = rearX - car.velX * dt;
    var prevY = rearY - car.velY * dt;
    state.skids.push({ x1: prevX + perpX * 10, y1: prevY + perpY * 10, x2: rearX + perpX * 10, y2: rearY + perpY * 10, alpha: 0.55 });
    state.skids.push({ x1: prevX - perpX * 10, y1: prevY - perpY * 10, x2: rearX - perpX * 10, y2: rearY - perpY * 10, alpha: 0.55 });
    if (state.skids.length > CFG.maxSkidMarks) {
      state.skids.splice(0, state.skids.length - CFG.maxSkidMarks);
    }
  }

  function stepRace(dt) {
    state.raceMs += dt * 1000;
    var player = state.cars[0];
    var drive = INPUT.drive();
    CAR.stepCar(player, drive, dt, state.raceMs);
    recordSkids(player, dt);
    for (var i = 1; i < state.cars.length; i++) {
      var ai = state.cars[i];
      var aiDrive = AI.driveAi(ai, player, dt);
      CAR.stepCar(ai, aiDrive, dt, state.raceMs);
      recordSkids(ai, dt);
    }
    // Car-to-car bumps.
    for (var a = 0; a < state.cars.length; a++) {
      for (var b = a + 1; b < state.cars.length; b++) {
        if (CAR.collideCars(state.cars[a], state.cars[b])) {
          if (a === 0 || b === 0) state.shake = 7;
        }
      }
    }
    state.position = CAR.racePosition(state.cars, player);
    state.shake = Math.max(0, state.shake - CFG.shakeDecay * dt * 10);
    AUDIO.setEngine(player.speed, CFG.carMaxSpeed, player.boosting);
    if (player.finished && state.phase === 'race') finishRace();
  }

  function stepCountdown(dt) {
    state.countdownMs += dt * 1000;
    var step = Math.floor(state.countdownMs / CFG.countdownStepMs);
    if (step !== state.countdownStep) {
      state.countdownStep = step;
      if (step === 1) { state.countdownLabel = '2'; AUDIO.countdownBeep(false); }
      else if (step === 2) { state.countdownLabel = '1'; AUDIO.countdownBeep(false); }
      else if (step >= 3) { state.countdownLabel = 'GO!'; startRace(); }
    }
  }

  function handleMenus() {
    if (INPUT.wasPressed('mute')) {
      AUDIO.toggleMute();
    }
    if (state.phase === 'title') {
      var clicked = INPUT.takeClicks();
      var started = INPUT.wasPressed('confirm');
      if (!started) {
        for (var i = 0; i < clicked.length; i++) {
          var c = clicked[i];
          var b = state.startButton;
          if (b && c.x >= b.x && c.x <= b.x + b.w && c.y >= b.y && c.y <= b.y + b.h) started = true;
        }
      }
      if (started) { AUDIO.start(); AUDIO.blip(660, 120, 0.1); startCountdown(); }
    } else if (state.phase === 'race' || state.phase === 'countdown') {
      if (INPUT.wasPressed('pause')) {
        state.pausedFrom = state.phase;
        state.phase = 'paused';
        AUDIO.silence();
      }
    } else if (state.phase === 'paused') {
      if (INPUT.wasPressed('pause')) {
        state.phase = state.pausedFrom || 'race';
        AUDIO.start();
      }
    }
    if (INPUT.wasPressed('restart') && state.phase !== 'title') {
      if (state.phase === 'results' || state.phase === 'paused' || state.phase === 'race') {
        startCountdown();
      }
    }
    if (state.phase === 'results' && INPUT.wasPressed('confirm')) {
      startCountdown();
    }
  }

  function frame(ts) {
    requestAnimationFrame(frame);
    var dt = lastTs === 0 ? 0.016 : Math.min(0.05, (ts - lastTs) / 1000);
    lastTs = ts;
    var t = ts / 1000;

    // In shot mode the loop still draws every frame, but the race never
    // steps: the staged frame stays frozen for the screenshot.
    if (!state.frozen) {
      handleMenus();
      if (state.phase === 'countdown') stepCountdown(dt);
      else if (state.phase === 'race') stepRace(dt);
    }

    var w = canvas.width;
    var h = canvas.height;
    ctx.clearRect(0, 0, w, h);
    RENDER.drawFrame(ctx, state, w, h, t);
  }

  function resize() {
    canvas.width = window.innerWidth;
    canvas.height = window.innerHeight;
    canvas.style.width = window.innerWidth + 'px';
    canvas.style.height = window.innerHeight + 'px';
  }

  function boot() {
    canvas = document.getElementById('game');
    ctx = canvas.getContext('2d');
    state = newRace();
    INPUT.init(canvas);
    resize();
    window.addEventListener('resize', resize);
    // Screenshot staging: ?shot=start|play|finish|drift freezes a staged frame.
    var params = new URLSearchParams(window.location.search);
    shotMode = params.get('shot');
    if (shotMode) {
      SHOTS.stageShot(state, shotMode);
      // Freeze the staged frame: no countdown ticking, no race stepping.
      state.frozen = true;
      if (state.phase === 'countdown') state.countdownMs = 400;
    }
    requestAnimationFrame(frame);
  }

  global.ASHFALL_GAME = {
    boot: boot,
    state: function () { return state; },
  };

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', boot);
  } else {
    boot();
  }
})(typeof window !== 'undefined' ? window : globalThis);
