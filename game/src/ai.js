// Ashfall Grand Prix — AI drivers.
// One job: turn a track position into throttle/steer for a computer car,
// with light rubber-banding so the field stays close all race.
(function (global) {
  'use strict';

  var CFG = global.ASHFALL_CONFIG;
  var TRACK = global.ASHFALL_TRACK;

  function clamp(v, lo, hi) { return v < lo ? lo : v > hi ? hi : v; }

  // Smallest signed angle from `from` to `to`.
  function angleDiff(from, to) {
    var d = to - from;
    while (d > Math.PI) d -= 2 * Math.PI;
    while (d < -Math.PI) d += 2 * Math.PI;
    return d;
  }

  // How tight is the road ahead? Returns 0 (straight) to 1 (hairpin).
  function cornerAhead(car, samples) {
    var n = TRACK.data.count;
    var maxCurve = 0;
    for (var k = 0; k < samples; k += 4) {
      var c = TRACK.data.curvature[(car.sampleIndex + k) % n];
      if (c > maxCurve) maxCurve = c;
    }
    return clamp(maxCurve / 1.1, 0, 1);
  }

  // Drive one AI car. `player` is the human car (for rubber-banding).
  function driveAi(car, player, dt) {
    var n = TRACK.data.count;
    // Aim at a point a little way up the road; further ahead when fast.
    var look = CFG.aiLookahead + Math.floor(Math.abs(car.speed) / 60);
    var target = TRACK.pointAt(car.sampleIndex + look, 0);
    var wantAngle = Math.atan2(target.y - car.y, target.x - car.x);
    var steer = clamp(angleDiff(car.angle, wantAngle) * 2.2, -1, 1);

    // Target speed: slow for corners, then rubber-band toward the player.
    var tight = cornerAhead(car, 60);
    var targetSpeed = CFG.aiBaseSpeed * (1 - tight * (1 - CFG.aiCornerSlow));
    if (player) {
      // Gap in race terms: positive when the AI is ahead of the player.
      var gap = (car.lap - player.lap) * n + (car.progress - player.progress);
      targetSpeed -= clamp(gap / 400, -1, 1) * CFG.aiRubberBand;
    }
    targetSpeed = clamp(targetSpeed, 180, CFG.carMaxSpeed);

    var throttle = 0;
    var brake = false;
    if (car.speed < targetSpeed - 12) throttle = 1;
    else if (car.speed > targetSpeed + 30) brake = true;

    // Nudge off the racing line so the three AI cars do not stack up.
    var lane = car.spec.number % 3 === 0 ? -26 : car.spec.number % 3 === 1 ? 24 : 0;
    var laneTarget = TRACK.pointAt(car.sampleIndex + look, lane);
    var laneAngle = Math.atan2(laneTarget.y - car.y, laneTarget.x - car.x);
    steer = clamp(steer + angleDiff(wantAngle, laneAngle) * 0.6, -1, 1);

    return { throttle: throttle, steer: steer, brake: brake, handbrake: false };
  }

  global.ASHFALL_AI = {
    driveAi: driveAi,
    cornerAhead: cornerAhead,
  };
})(typeof window !== 'undefined' ? window : globalThis);
