// Ashfall Grand Prix — car physics and race progress.
// One job: move one car (player or AI) for a frame and count its laps.
(function (global) {
  'use strict';

  var CFG = global.ASHFALL_CONFIG;
  var TRACK = global.ASHFALL_TRACK;

  function clamp(v, lo, hi) { return v < lo ? lo : v > hi ? hi : v; }

  // A car: position, heading, speed along its nose, and race bookkeeping.
  function makeCar(spec, gridSlot) {
    var start = TRACK.pointAt(TRACK.startIndex - gridSlot * 6, (gridSlot % 2 === 0 ? -34 : 34));
    return {
      spec: spec,
      x: start.x,
      y: start.y,
      angle: start.angle,
      speed: 0,
      velX: 0,
      velY: 0,
      sampleIndex: TRACK.startIndex - gridSlot * 6,
      progress: -gridSlot * 6,   // samples travelled past the start line
      lap: 1,
      lapStartMs: 0,
      lastLapMs: 0,
      bestLapMs: 0,
      totalMs: 0,
      finished: false,
      finishMs: 0,
      offTrack: false,
      boosting: false,
      drifting: false,
      skidFromX: 0,
      skidFromY: 0,
      distance: 0,               // total distance travelled, for positions
    };
  }

  // One physics step. `drive` is { throttle: -1..1, steer: -1..1, brake,
  // handbrake } and dt is seconds. Returns nothing; mutates the car.
  function stepCar(car, drive, dt, raceMs) {
    var surf = TRACK.surfaceAt(car.x, car.y, car.sampleIndex);
    car.sampleIndex = surf.near.index;
    car.offTrack = surf.kind !== 'track';

    var maxSpeed = CFG.carMaxSpeed;
    if (car.offTrack) maxSpeed = Math.min(maxSpeed, CFG.grassMaxSpeed);
    if (car.boosting) maxSpeed = CFG.boostMaxSpeed;

    // Longitudinal: throttle, brake, drag.
    if (drive.throttle > 0) car.speed += CFG.carAccel * drive.throttle * dt;
    if (drive.throttle < 0) car.speed += CFG.carReverseAccel * drive.throttle * dt;
    if (drive.brake) car.speed -= CFG.carBrake * dt;
    var drag = car.offTrack ? CFG.grassDrag : CFG.carDrag;
    if (drive.handbrake) drag += CFG.handbrakeDrag;
    car.speed -= car.speed * drag * dt;
    car.speed = clamp(car.speed, -CFG.carMaxReverse, maxSpeed);

    // Steering: sharper at speed, extra bite while handbraking.
    var steerAuthority = clamp(Math.abs(car.speed) / 220, 0.15, 1);
    var steer = drive.steer * CFG.steerRate * steerAuthority;
    if (drive.handbrake) steer *= CFG.handbrakeSteer;
    car.angle += steer * dt * (car.speed >= 0 ? 1 : -1);

    // Velocity follows the nose with a little slide; handbrake keeps more slide.
    var grip = drive.handbrake ? 0.86 : CFG.steerGrip;
    var noseX = Math.cos(car.angle) * car.speed;
    var noseY = Math.sin(car.angle) * car.speed;
    car.velX += (noseX - car.velX) * Math.min(1, grip * 10 * dt);
    car.velY += (noseY - car.velY) * Math.min(1, grip * 10 * dt);

    var prevX = car.x;
    var prevY = car.y;
    car.x += car.velX * dt;
    car.y += car.velY * dt;
    // The island has edges: keep every car on it instead of letting one
    // drive off into the void (and off the camera).
    if (car.x < 24) { car.x = 24; car.velX = Math.max(0, car.velX); }
    if (car.x > CFG.worldWidth - 24) { car.x = CFG.worldWidth - 24; car.velX = Math.min(0, car.velX); }
    if (car.y < 24) { car.y = 24; car.velY = Math.max(0, car.velY); }
    if (car.y > CFG.worldHeight - 24) { car.y = CFG.worldHeight - 24; car.velY = Math.min(0, car.velY); }
    // Keep the heading in a sane range so it never grows without bound.
    while (car.angle > Math.PI) car.angle -= 2 * Math.PI;
    while (car.angle < -Math.PI) car.angle += 2 * Math.PI;
    car.distance += Math.hypot(car.x - prevX, car.y - prevY);

    // Skid state for the renderer: drifting on tarmac leaves marks.
    car.drifting = drive.handbrake && Math.abs(car.speed) > 180 && !car.offTrack;
    if (car.drifting) {
      car.skidFromX = prevX;
      car.skidFromY = prevY;
    }

    // Boost pads: a pad is a circle on the centerline; crossing it at speed
    // adds a burst of acceleration for a short while.
    car.boosting = false;
    for (var i = 0; i < CFG.boostPads.length; i++) {
      var pad = TRACK.pointAt(CFG.boostPads[i], 0);
      var dx = car.x - pad.x;
      var dy = car.y - pad.y;
      if (dx * dx + dy * dy < 70 * 70) {
        car.boosting = true;
        car.speed += CFG.boostAccel * dt;
      }
    }

    // Lap counting: progress accumulates sample deltas; a full loop is one lap.
    var near = TRACK.nearestSample(car.x, car.y, car.sampleIndex);
    var delta = TRACK.indexDelta(car.sampleIndex, near.index);
    car.sampleIndex = near.index;
    car.progress += delta;
    var loop = TRACK.data.count;
    if (!car.finished && car.progress >= loop) {
      car.progress -= loop;
      var lapMs = raceMs - car.lapStartMs;
      car.lastLapMs = lapMs;
      if (car.bestLapMs === 0 || lapMs < car.bestLapMs) car.bestLapMs = lapMs;
      car.lap += 1;
      car.lapStartMs = raceMs;
      if (car.lap > CFG.totalLaps) {
        car.finished = true;
        car.finishMs = raceMs;
        car.lap = CFG.totalLaps;
      }
    }
    car.totalMs = raceMs;
  }

  // Push two overlapping cars apart and bleed speed off both.
  function collideCars(a, b) {
    var dx = b.x - a.x;
    var dy = b.y - a.y;
    var d = Math.hypot(dx, dy);
    var min = CFG.carRadius * 2;
    if (d >= min || d === 0) return false;
    var push = (min - d) / 2;
    var nx = dx / d;
    var ny = dy / d;
    a.x -= nx * push;
    a.y -= ny * push;
    b.x += nx * push;
    b.y += ny * push;
    a.speed *= CFG.collisionLoss;
    b.speed *= CFG.collisionLoss;
    return true;
  }

  // Race order: finished cars by finish time, then by lap, then by progress.
  function racePosition(cars, car) {
    var rank = 1;
    for (var i = 0; i < cars.length; i++) {
      var other = cars[i];
      if (other === car) continue;
      if (other.finished && !car.finished) { rank++; continue; }
      if (car.finished && other.finished) {
        if (other.finishMs < car.finishMs) rank++;
        continue;
      }
      if (other.lap !== car.lap) {
        if (other.lap > car.lap) rank++;
        continue;
      }
      if (other.progress > car.progress) rank++;
    }
    return rank;
  }

  global.ASHFALL_CAR = {
    makeCar: makeCar,
    stepCar: stepCar,
    collideCars: collideCars,
    racePosition: racePosition,
  };
})(typeof window !== 'undefined' ? window : globalThis);
