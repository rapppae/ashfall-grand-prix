// Ashfall Grand Prix — the volcano-island circuit.
// One job: build the closed-loop centerline and answer "where is this point
// relative to the track?" for physics, laps, AI and rendering.
(function (global) {
  'use strict';

  var CFG = global.ASHFALL_CONFIG;

  // Control points of the ring, in world coordinates. The loop runs along the
  // long start/finish straight at the bottom, up a tight hairpin on the right,
  // through an S-curve across the top, and back down a left-hand hairpin.
  var CONTROL_POINTS = [
    { x: 420,  y: 1400 },
    { x: 900,  y: 1420 },
    { x: 1500, y: 1420 },
    { x: 2100, y: 1400 },
    { x: 2360, y: 1280 },
    { x: 2420, y: 1020 },
    { x: 2330, y: 780 },
    { x: 2080, y: 620 },
    { x: 1780, y: 560 },
    { x: 1500, y: 660 },
    { x: 1220, y: 520 },
    { x: 880,  y: 540 },
    { x: 580,  y: 700 },
    { x: 440,  y: 960 },
    { x: 470,  y: 1220 },
  ];

  // One Catmull-Rom segment between p1 and p2, with p0/p3 as neighbours.
  function catmullRom(p0, p1, p2, p3, t) {
    var t2 = t * t;
    var t3 = t2 * t;
    return {
      x: 0.5 * ((2 * p1.x) + (-p0.x + p2.x) * t +
        (2 * p0.x - 5 * p1.x + 4 * p2.x - p3.x) * t2 +
        (-p0.x + 3 * p1.x - 3 * p2.x + p3.x) * t3),
      y: 0.5 * ((2 * p1.y) + (-p0.y + p2.y) * t +
        (2 * p0.y - 5 * p1.y + 4 * p2.y - p3.y) * t2 +
        (-p0.y + 3 * p1.y - 3 * p2.y + p3.y) * t3),
    };
  }

  // Sample the closed loop into a dense polyline. Index 0 is the start/finish
  // line (on the long bottom straight, near its left end).
  function buildCenterline() {
    var pts = [];
    var n = CONTROL_POINTS.length;
    var per = Math.max(4, Math.floor(CFG.centerlineSamples / n));
    for (var i = 0; i < n; i++) {
      var p0 = CONTROL_POINTS[(i - 1 + n) % n];
      var p1 = CONTROL_POINTS[i];
      var p2 = CONTROL_POINTS[(i + 1) % n];
      var p3 = CONTROL_POINTS[(i + 2) % n];
      for (var k = 0; k < per; k++) {
        pts.push(catmullRom(p0, p1, p2, p3, k / per));
      }
    }
    // Rotate so index 0 sits on the start straight (control point 0 area).
    return pts;
  }

  // Turn the sampled centerline into per-sample direction + curvature so the
  // AI and the renderer know how tight each corner is.
  function buildTrack() {
    var pts = buildCenterline();
    var n = pts.length;
    var angle = new Array(n);
    var curvature = new Array(n);
    for (var i = 0; i < n; i++) {
      var a = pts[(i + 1) % n];
      var b = pts[(i - 1 + n) % n];
      angle[i] = Math.atan2(a.y - b.y, a.x - b.x);
    }
    for (var j = 0; j < n; j++) {
      var ahead = angle[(j + 14) % n];
      var behind = angle[(j - 14 + n) % n];
      var d = ahead - behind;
      while (d > Math.PI) d -= 2 * Math.PI;
      while (d < -Math.PI) d += 2 * Math.PI;
      curvature[j] = Math.abs(d);
    }
    return { points: pts, count: n, angle: angle, curvature: curvature };
  }

  var TRACK = buildTrack();

  // Nearest centerline sample to (x, y), searching a window around `hint`
  // (the caller's last known index) so the lookup stays cheap and never
  // jumps across the track. Returns { index, dist }.
  function nearestSample(x, y, hint) {
    var n = TRACK.count;
    var best = -1;
    var bestD = Infinity;
    var window = 90;
    for (var k = -window; k <= window; k++) {
      var i = (hint + k + n * 2) % n;
      var p = TRACK.points[i];
      var dx = p.x - x;
      var dy = p.y - y;
      var d = dx * dx + dy * dy;
      if (d < bestD) { bestD = d; best = i; }
    }
    // If the hint was stale (teleport / staging), fall back to a full scan.
    if (bestD > 220 * 220) {
      for (var j = 0; j < n; j++) {
        var q = TRACK.points[j];
        var ex = q.x - x;
        var ey = q.y - y;
        var dd = ex * ex + ey * ey;
        if (dd < bestD) { bestD = dd; best = j; }
      }
    }
    return { index: best, dist: Math.sqrt(bestD) };
  }

  // Signed progress delta between two sample indices, in the direction of
  // travel (positive forward). Handles the wrap at the start line.
  function indexDelta(from, to) {
    var n = TRACK.count;
    var d = (to - from) % n;
    if (d > n / 2) d -= n;
    if (d < -n / 2) d += n;
    return d;
  }

  // Is a world point on the tarmac? Distance to the centerline within the
  // half width counts as track; a little beyond it is still drivable runoff.
  function surfaceAt(x, y, hint) {
    var near = nearestSample(x, y, hint);
    if (near.dist <= CFG.trackHalfWidth) return { kind: 'track', near: near };
    if (near.dist <= CFG.trackHalfWidth + 46) return { kind: 'runoff', near: near };
    return { kind: 'grass', near: near };
  }

  // World position of a centerline sample, offset sideways by `lateral`
  // pixels (positive = left of the direction of travel).
  function pointAt(index, lateral) {
    var n = TRACK.count;
    var i = ((index % n) + n) % n;
    var p = TRACK.points[i];
    var a = TRACK.angle[i];
    return {
      x: p.x + Math.cos(a + Math.PI / 2) * lateral,
      y: p.y + Math.sin(a + Math.PI / 2) * lateral,
      angle: a,
    };
  }

  global.ASHFALL_TRACK = {
    data: TRACK,
    controlPoints: CONTROL_POINTS,
    nearestSample: nearestSample,
    indexDelta: indexDelta,
    surfaceAt: surfaceAt,
    pointAt: pointAt,
    startIndex: 0,
  };
})(typeof window !== 'undefined' ? window : globalThis);
