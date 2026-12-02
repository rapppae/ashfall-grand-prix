// Ashfall Grand Prix — all drawing.
// One job: turn the game state into pixels: the volcano island, the track,
// the cars, skid marks, particles, HUD, minimap and menu screens.
(function (global) {
  'use strict';

  var CFG = global.ASHFALL_CONFIG;
  var TRACK = global.ASHFALL_TRACK;
  var PAL = CFG.palette;

  function ordinal(n) {
    return n === 1 ? '1st' : n === 2 ? '2nd' : n === 3 ? '3rd' : n + 'th';
  }

  function fmtTime(ms) {
    if (!ms || ms <= 0) return '--:--.---';
    var total = Math.floor(ms);
    var m = Math.floor(total / 60000);
    var s = Math.floor((total % 60000) / 1000);
    var mm = total % 1000;
    return m + ':' + String(s).padStart(2, '0') + '.' + String(mm).padStart(3, '0');
  }

  // Pre-compute the static scenery once: palm trees and rocks scattered on
  // the infield and outside the track, never on the tarmac.
  var scenery = null;
  function buildScenery() {
    if (scenery) return scenery;
    var rng = mulberry32(20261202);
    var palms = [];
    var rocks = [];
    for (var i = 0; i < 260; i++) {
      var x = 60 + rng() * (CFG.worldWidth - 120);
      var y = 60 + rng() * (CFG.worldHeight - 120);
      var near = TRACK.nearestSample(x, y, 0);
      if (near.dist < CFG.trackHalfWidth + 90) continue;
      if (rng() < 0.55) palms.push({ x: x, y: y, s: 0.7 + rng() * 0.7, a: rng() * Math.PI * 2 });
      else rocks.push({ x: x, y: y, r: 4 + rng() * 9 });
    }
    scenery = { palms: palms, rocks: rocks };
    return scenery;
  }

  function mulberry32(seed) {
    var a = seed >>> 0;
    return function () {
      a |= 0; a = (a + 0x6d2b79f5) | 0;
      var t = Math.imul(a ^ (a >>> 15), 1 | a);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }

  // The volcano cone at the island's heart, with a glowing lava crater.
  function drawVolcano(ctx, t) {
    var cx = 1300;
    var cy = 950;
    var pulse = 0.75 + 0.25 * Math.sin(t * 2.2);
    var grad = ctx.createRadialGradient(cx, cy, 10, cx, cy, 260);
    grad.addColorStop(0, PAL.lavaCore);
    grad.addColorStop(0.25, PAL.lava);
    grad.addColorStop(0.6, '#7a3a1e');
    grad.addColorStop(1, 'rgba(122, 58, 30, 0)');
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.arc(cx, cy, 260, 0, Math.PI * 2);
    ctx.fill();
    // Cone shading.
    ctx.fillStyle = '#5e3a28';
    ctx.beginPath();
    ctx.moveTo(cx - 150, cy + 120);
    ctx.quadraticCurveTo(cx - 40, cy - 150, cx, cy - 60);
    ctx.quadraticCurveTo(cx + 40, cy - 150, cx + 150, cy + 120);
    ctx.quadraticCurveTo(cx, cy + 190, cx - 150, cy + 120);
    ctx.fill();
    // Lava crater, pulsing.
    ctx.fillStyle = 'rgba(255, 210, 61, ' + (0.55 + 0.35 * pulse) + ')';
    ctx.beginPath();
    ctx.ellipse(cx, cy - 58, 52, 26, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = PAL.lava;
    ctx.beginPath();
    ctx.ellipse(cx, cy - 58, 34, 16, 0, 0, Math.PI * 2);
    ctx.fill();
    // Lava streams running down the cone.
    ctx.strokeStyle = 'rgba(255, 122, 26, 0.8)';
    ctx.lineWidth = 5;
    ctx.beginPath();
    ctx.moveTo(cx - 20, cy - 40);
    ctx.quadraticCurveTo(cx - 55, cy + 40, cx - 30, cy + 120);
    ctx.moveTo(cx + 24, cy - 40);
    ctx.quadraticCurveTo(cx + 60, cy + 30, cx + 42, cy + 110);
    ctx.stroke();
  }

  function drawTrack(ctx) {
    var pts = TRACK.data.points;
    var n = TRACK.data.count;
    // Outer grass edge and tarmac.
    ctx.lineJoin = 'round';
    ctx.lineCap = 'round';
    ctx.beginPath();
    pts.forEach(function (p, i) { if (i === 0) ctx.moveTo(p.x, p.y); else ctx.lineTo(p.x, p.y); });
    ctx.closePath();
    ctx.strokeStyle = PAL.trackEdge;
    ctx.lineWidth = CFG.trackHalfWidth * 2 + 14;
    ctx.stroke();
    ctx.strokeStyle = PAL.track;
    ctx.lineWidth = CFG.trackHalfWidth * 2;
    ctx.stroke();
    // Centre dashes.
    ctx.setLineDash([26, 34]);
    ctx.strokeStyle = 'rgba(232, 228, 216, 0.55)';
    ctx.lineWidth = 4;
    ctx.stroke();
    ctx.setLineDash([]);

    // Red/white kerbs on the corners: short edge strokes where curvature is high.
    for (var i = 0; i < n; i += 2) {
      if (TRACK.data.curvature[i] < 0.45) continue;
      var p = pts[i];
      var a = TRACK.data.angle[i];
      var nx = Math.cos(a + Math.PI / 2);
      var ny = Math.sin(a + Math.PI / 2);
      var red = (Math.floor(i / 4) % 2) === 0;
      ctx.strokeStyle = red ? PAL.kerbRed : PAL.kerbWhite;
      ctx.lineWidth = 10;
      ctx.beginPath();
      ctx.moveTo(p.x + nx * (CFG.trackHalfWidth - 2), p.y + ny * (CFG.trackHalfWidth - 2));
      ctx.lineTo(p.x + nx * (CFG.trackHalfWidth + 8), p.y + ny * (CFG.trackHalfWidth + 8));
      ctx.stroke();
    }

    // Start/finish chequered line.
    var s = TRACK.pointAt(TRACK.startIndex, 0);
    var sa = TRACK.data.angle[TRACK.startIndex];
    ctx.save();
    ctx.translate(s.x, s.y);
    ctx.rotate(sa);
    var hw = CFG.trackHalfWidth;
    var cell = 13;
    for (var row = -3; row < 3; row++) {
      for (var col = 0; col < Math.floor(hw * 2 / cell); col++) {
        var even = (row + col) % 2 === 0;
        ctx.fillStyle = even ? '#111111' : '#f5f2e8';
        ctx.fillRect(-9 + row * 6, -hw + col * cell, 6, cell);
      }
    }
    ctx.restore();

    // Boost pads: orange chevrons on the tarmac.
    CFG.boostPads.forEach(function (idx) {
      var bp = TRACK.pointAt(idx, 0);
      var ba = TRACK.data.angle[idx];
      ctx.save();
      ctx.translate(bp.x, bp.y);
      ctx.rotate(ba);
      ctx.fillStyle = 'rgba(255, 140, 30, 0.9)';
      for (var k = -1; k <= 1; k++) {
        ctx.beginPath();
        ctx.moveTo(k * 16 - 8, -34);
        ctx.lineTo(k * 16 + 8, 0);
        ctx.lineTo(k * 16 - 8, 34);
        ctx.lineTo(k * 16 - 20, 0);
        ctx.closePath();
        ctx.fill();
      }
      ctx.restore();
    });
  }

  function drawPalm(ctx, palm) {
    ctx.save();
    ctx.translate(palm.x, palm.y);
    ctx.rotate(palm.a);
    ctx.strokeStyle = '#6b4a2a';
    ctx.lineWidth = 4 * palm.s;
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.lineTo(0, -16 * palm.s);
    ctx.stroke();
    ctx.fillStyle = '#2f7a2e';
    for (var i = 0; i < 5; i++) {
      var a = (i / 5) * Math.PI * 2;
      ctx.beginPath();
      ctx.ellipse(Math.cos(a) * 10 * palm.s, -16 * palm.s + Math.sin(a) * 5 * palm.s, 12 * palm.s, 4 * palm.s, a, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  }

  // One car, drawn top-down: body silhouette by type, number roundel, wheels.
  function drawCar(ctx, car) {
    var spec = car.spec;
    ctx.save();
    ctx.translate(car.x, car.y);
    ctx.rotate(car.angle);
    // Shadow.
    ctx.fillStyle = 'rgba(0, 0, 0, 0.35)';
    ctx.beginPath();
    ctx.ellipse(2, 4, 24, 13, 0, 0, Math.PI * 2);
    ctx.fill();
    // Wheels.
    ctx.fillStyle = '#141414';
    var wheelPos = [[-13, -13], [13, -13], [-13, 13], [13, 13]];
    wheelPos.forEach(function (w) { ctx.fillRect(w[0] - 5, w[1] - 4, 10, 8); });
    // Body by silhouette.
    ctx.fillStyle = spec.color;
    ctx.strokeStyle = spec.dark;
    ctx.lineWidth = 2;
    ctx.beginPath();
    if (spec.body === 'f1') {
      // Open-wheel: narrow body, long nose, wide rear wing.
      ctx.moveTo(26, 0);
      ctx.lineTo(12, -7);
      ctx.lineTo(-14, -8);
      ctx.lineTo(-22, -12);
      ctx.lineTo(-22, 12);
      ctx.lineTo(-14, 8);
      ctx.lineTo(12, 7);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = spec.dark;
      ctx.fillRect(-24, -16, 5, 32);
    } else if (spec.body === 'stock') {
      // Boxy stock car with a roof stripe.
      ctx.roundRect(-22, -11, 44, 22, 6);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = spec.dark;
      ctx.fillRect(-6, -11, 12, 22);
    } else {
      // GT coupe: sleek nose, cabin hump.
      ctx.moveTo(26, 0);
      ctx.lineTo(16, -10);
      ctx.lineTo(-8, -12);
      ctx.lineTo(-22, -9);
      ctx.lineTo(-22, 9);
      ctx.lineTo(-8, 12);
      ctx.lineTo(16, 10);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = 'rgba(20, 20, 30, 0.85)';
      ctx.beginPath();
      ctx.ellipse(-2, 0, 10, 7, 0, 0, Math.PI * 2);
      ctx.fill();
    }
    // Number roundel on the roof.
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.arc(0, 0, 7.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#111111';
    ctx.font = 'bold 9px sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(String(spec.number), 0, 0.5);
    // Player marker: small chevron above the car.
    if (spec.player) {
      ctx.fillStyle = PAL.hudAccent;
      ctx.beginPath();
      ctx.moveTo(0, -30);
      ctx.lineTo(-7, -40);
      ctx.lineTo(7, -40);
      ctx.closePath();
      ctx.fill();
    }
    ctx.restore();
  }

  function drawSkids(ctx, skids) {
    ctx.strokeStyle = 'rgba(20, 20, 20, 0.45)';
    ctx.lineWidth = 5;
    ctx.lineCap = 'round';
    for (var i = 0; i < skids.length; i++) {
      var s = skids[i];
      ctx.globalAlpha = s.alpha;
      ctx.beginPath();
      ctx.moveTo(s.x1, s.y1);
      ctx.lineTo(s.x2, s.y2);
      ctx.stroke();
    }
    ctx.globalAlpha = 1;
  }

  function drawMinimap(ctx, cars, w, h) {
    var mw = 210;
    var mh = 132;
    var mx = w - mw - 14;
    var my = h - mh - 14;
    ctx.fillStyle = PAL.hudBg;
    ctx.beginPath();
    ctx.roundRect(mx, my, mw, mh, 10);
    ctx.fill();
    var sx = mw / CFG.worldWidth;
    var sy = mh / CFG.worldHeight;
    var pts = TRACK.data.points;
    ctx.strokeStyle = '#cfc9b8';
    ctx.lineWidth = 5;
    ctx.beginPath();
    pts.forEach(function (p, i) {
      var X = mx + p.x * sx;
      var Y = my + p.y * sy;
      if (i === 0) ctx.moveTo(X, Y); else ctx.lineTo(X, Y);
    });
    ctx.closePath();
    ctx.stroke();
    cars.forEach(function (car) {
      ctx.fillStyle = car.spec.color;
      ctx.beginPath();
      ctx.arc(mx + car.x * sx, my + car.y * sy, car.spec.player ? 5 : 4, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = '#111';
      ctx.lineWidth = 1;
      ctx.stroke();
    });
  }

  function hudPanel(ctx, x, y, w, h) {
    ctx.fillStyle = PAL.hudBg;
    ctx.beginPath();
    ctx.roundRect(x, y, w, h, 10);
    ctx.fill();
  }

  function drawHud(ctx, state, w, h) {
    var player = state.cars[0];
    var pos = state.position;
    ctx.textBaseline = 'alphabetic';
    // Lap + position, top left.
    hudPanel(ctx, 12, 12, 168, 64);
    ctx.fillStyle = PAL.hudText;
    ctx.font = 'bold 24px sans-serif';
    ctx.textAlign = 'left';
    ctx.fillText('LAP ' + Math.min(player.lap, CFG.totalLaps) + '/' + CFG.totalLaps, 24, 40);
    ctx.fillStyle = PAL.hudAccent;
    ctx.font = 'bold 20px sans-serif';
    ctx.fillText(ordinal(pos), 24, 64);
    // Timer + best lap, top centre.
    hudPanel(ctx, w / 2 - 130, 12, 260, 64);
    ctx.fillStyle = PAL.hudText;
    ctx.font = 'bold 22px sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(fmtTime(state.raceMs), w / 2, 40);
    ctx.fillStyle = '#c9c9c9';
    ctx.font = '15px sans-serif';
    ctx.fillText('BEST ' + fmtTime(player.bestLapMs), w / 2, 63);
    // Speed, top right.
    hudPanel(ctx, w - 180, 12, 168, 64);
    var kmh = Math.round(Math.abs(player.speed) * 0.62);
    ctx.fillStyle = player.boosting ? '#ff8c1e' : PAL.hudText;
    ctx.font = 'bold 30px sans-serif';
    ctx.textAlign = 'right';
    ctx.fillText(kmh + '', w - 34, 44);
    ctx.fillStyle = '#c9c9c9';
    ctx.font = '15px sans-serif';
    ctx.fillText('km/h' + (player.boosting ? '  BOOST!' : ''), w - 34, 64);
    // Off-track warning.
    if (player.offTrack && state.phase === 'race') {
      ctx.fillStyle = '#ffb02e';
      ctx.font = 'bold 18px sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText('OFF TRACK — GRASS SLOWS YOU DOWN', w / 2, h - 26);
    }
    // Controls hint, bottom left.
    ctx.fillStyle = 'rgba(255, 255, 255, 0.75)';
    ctx.font = '13px sans-serif';
    ctx.textAlign = 'left';
    ctx.fillText('Arrows / WASD drive · Space drift · P pause · M mute · R restart', 14, h - 12);
    drawMinimap(ctx, state.cars, w, h);
  }

  function drawCountdown(ctx, state, w, h) {
    if (state.phase !== 'countdown') return;
    var label = state.countdownLabel;
    ctx.fillStyle = 'rgba(10, 10, 14, 0.35)';
    ctx.fillRect(0, 0, w, h);
    ctx.font = 'bold 110px sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillStyle = label === 'GO!' ? '#7dff6a' : PAL.hudAccent;
    ctx.fillText(label, w / 2, h / 2 - 20);
    ctx.font = 'bold 22px sans-serif';
    ctx.fillStyle = PAL.hudText;
    ctx.fillText('ASHFALL GRAND PRIX — 3 LAPS', w / 2, h / 2 + 60);
    ctx.textBaseline = 'alphabetic';
  }

  function drawTitle(ctx, state, w, h) {
    ctx.fillStyle = 'rgba(8, 8, 12, 0.55)';
    ctx.fillRect(0, 0, w, h);
    ctx.textAlign = 'center';
    ctx.fillStyle = PAL.lavaCore;
    ctx.font = 'bold 64px sans-serif';
    ctx.fillText('ASHFALL', w / 2, h / 2 - 78);
    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 64px sans-serif';
    ctx.fillText('GRAND PRIX', w / 2, h / 2 - 14);
    ctx.fillStyle = '#ffd9a8';
    ctx.font = '20px sans-serif';
    ctx.fillText('A volcano-island circuit racer · 4 cars · 3 laps · boost pads · drift the hairpin', w / 2, h / 2 + 26);
    // Start button.
    var bw = 260;
    var bh = 56;
    var bx = w / 2 - bw / 2;
    var by = h / 2 + 52;
    ctx.fillStyle = PAL.hudAccent;
    ctx.beginPath();
    ctx.roundRect(bx, by, bw, bh, 12);
    ctx.fill();
    ctx.fillStyle = '#111111';
    ctx.font = 'bold 24px sans-serif';
    ctx.textBaseline = 'middle';
    ctx.fillText('START RACE', w / 2, by + bh / 2 + 1);
    ctx.textBaseline = 'alphabetic';
    ctx.fillStyle = 'rgba(255, 255, 255, 0.85)';
    ctx.font = '15px sans-serif';
    ctx.fillText('or press Enter — Arrows / WASD to drive, Space to drift', w / 2, by + bh + 30);
    state.startButton = { x: bx, y: by, w: bw, h: bh };
  }

  function drawResults(ctx, state, w, h) {
    var player = state.cars[0];
    ctx.fillStyle = 'rgba(8, 8, 12, 0.62)';
    ctx.fillRect(0, 0, w, h);
    var bw = 520;
    var bh = 336;
    var bx = w / 2 - bw / 2;
    var by = h / 2 - bh / 2;
    ctx.fillStyle = 'rgba(16, 16, 22, 0.94)';
    ctx.beginPath();
    ctx.roundRect(bx, by, bw, bh, 16);
    ctx.fill();
    ctx.strokeStyle = PAL.hudAccent;
    ctx.lineWidth = 2;
    ctx.stroke();
    ctx.textAlign = 'center';
    ctx.fillStyle = PAL.hudAccent;
    ctx.font = 'bold 34px sans-serif';
    ctx.fillText(state.position === 1 ? 'YOU WIN!' : 'RACE OVER', w / 2, by + 52);
    ctx.fillStyle = PAL.hudText;
    ctx.font = 'bold 26px sans-serif';
    ctx.fillText('Finished ' + ordinal(state.position) + ' of 4', w / 2, by + 94);
    ctx.font = '20px sans-serif';
    ctx.fillText('Total time   ' + fmtTime(player.finishMs), w / 2, by + 140);
    ctx.fillText('Best lap   ' + fmtTime(player.bestLapMs), w / 2, by + 172);
    ctx.fillText('Last lap   ' + fmtTime(player.lastLapMs), w / 2, by + 204);
    // Standings.
    ctx.font = '16px sans-serif';
    ctx.fillStyle = '#c9c9c9';
    var order = state.cars.slice().sort(function (a, b) {
      if (a.finished !== b.finished) return a.finished ? -1 : 1;
      if (a.finished) return a.finishMs - b.finishMs;
      if (a.lap !== b.lap) return b.lap - a.lap;
      return b.progress - a.progress;
    });
    order.forEach(function (car, i) {
      var label = (i + 1) + '. #' + car.spec.number + ' ' + car.spec.name +
        (car.finished ? '  ' + fmtTime(car.finishMs) : '  lap ' + car.lap);
      ctx.fillStyle = car.spec.player ? PAL.hudAccent : '#e8e8e8';
      ctx.fillText(label, w / 2, by + 232 + i * 20);
    });
    ctx.fillStyle = 'rgba(255, 255, 255, 0.8)';
    ctx.font = '15px sans-serif';
    ctx.fillText('Press R to race again', w / 2, by + bh - 14);
  }

  function drawPaused(ctx, w, h) {
    ctx.fillStyle = 'rgba(8, 8, 12, 0.55)';
    ctx.fillRect(0, 0, w, h);
    ctx.textAlign = 'center';
    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 44px sans-serif';
    ctx.fillText('PAUSED', w / 2, h / 2);
    ctx.font = '18px sans-serif';
    ctx.fillText('Press P to resume · R to restart', w / 2, h / 2 + 34);
  }

  // Speed lines at the screen edges when the player is flat out.
  function drawSpeedLines(ctx, speed, w, h, t) {
    if (Math.abs(speed) < 380) return;
    var strength = Math.min(1, (Math.abs(speed) - 380) / 200);
    ctx.strokeStyle = 'rgba(255, 255, 255, ' + (0.25 * strength) + ')';
    ctx.lineWidth = 2;
    for (var i = 0; i < 10; i++) {
      var y = ((i * 97 + Math.floor(t * 900)) % 480);
      var len = 30 + (i % 3) * 22;
      ctx.beginPath();
      ctx.moveTo(0, y);
      ctx.lineTo(len, y);
      ctx.moveTo(w, (y + 200) % 480);
      ctx.lineTo(w - len, (y + 200) % 480);
      ctx.stroke();
    }
  }

  // Full frame: world (camera on the player) then screen-space HUD/overlays.
  function drawFrame(ctx, state, w, h, t) {
    var sc = buildScenery();
    var player = state.cars[0];
    // Camera: follow the player, clamped to the world, with shake on bumps.
    var shakeX = state.shake * (Math.random() * 2 - 1);
    var shakeY = state.shake * (Math.random() * 2 - 1);
    var camX = player.x - w / 2 + shakeX;
    var camY = player.y - h / 2 + shakeY;
    camX = Math.max(-80, Math.min(CFG.worldWidth - w + 80, camX));
    camY = Math.max(-80, Math.min(CFG.worldHeight - h + 80, camY));

    // Grass base.
    ctx.fillStyle = PAL.grass;
    ctx.fillRect(0, 0, w, h);
    ctx.save();
    ctx.translate(-camX, -camY);
    // Mown stripes on the grass for depth.
    ctx.fillStyle = PAL.grassDark;
    for (var s = 0; s < 9; s++) {
      ctx.fillRect(0, s * 200, CFG.worldWidth, 100);
    }
    drawVolcano(ctx, t);
    drawTrack(ctx);
    sc.rocks.forEach(function (r) {
      ctx.fillStyle = '#7d7468';
      ctx.beginPath();
      ctx.arc(r.x, r.y, r.r, 0, Math.PI * 2);
      ctx.fill();
    });
    sc.palms.forEach(function (p) { drawPalm(ctx, p); });
    drawSkids(ctx, state.skids);
    // Cars, furthest first so the player draws on top when bunched.
    var sorted = state.cars.slice().sort(function (a, b) { return a.y - b.y; });
    sorted.forEach(function (car) { drawCar(ctx, car); });
    ctx.restore();

    drawSpeedLines(ctx, player.speed, w, h, t);
    drawHud(ctx, state, w, h);
    if (state.phase === 'title') drawTitle(ctx, state, w, h);
    if (state.phase === 'countdown') drawCountdown(ctx, state, w, h);
    if (state.phase === 'results') drawResults(ctx, state, w, h);
    if (state.phase === 'paused') drawPaused(ctx, w, h);
  }

  global.ASHFALL_RENDER = {
    drawFrame: drawFrame,
    fmtTime: fmtTime,
    ordinal: ordinal,
  };
})(typeof window !== 'undefined' ? window : globalThis);
