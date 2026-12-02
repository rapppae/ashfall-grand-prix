// Ashfall Grand Prix — central tuning and shared constants.
// One job: every number the rest of the game reads, in one place.
(function (global) {
  'use strict';

  var CONFIG = {
    // World and track.
    worldWidth: 2600,
    worldHeight: 1700,
    trackHalfWidth: 78,
    centerlineSamples: 720,
    totalLaps: 3,

    // Player car physics (world units are pixels, speeds in px/s).
    carAccel: 620,
    carBrake: 980,
    carReverseAccel: 380,
    carMaxSpeed: 560,
    carMaxReverse: 160,
    carDrag: 0.55,          // per-second drag on tarmac
    grassDrag: 2.1,         // per-second drag on grass runoff
    grassMaxSpeed: 220,     // grass caps the speed hard
    steerRate: 2.6,         // radians per second at full lock
    steerGrip: 0.92,        // how much of the velocity follows the nose
    handbrakeDrag: 1.6,
    handbrakeSteer: 1.55,   // extra steering while drifting
    boostAccel: 900,        // extra accel while on a boost pad
    boostMaxSpeed: 760,
    collisionLoss: 0.45,    // speed kept after bumping another car
    carRadius: 17,

    // AI rubber-banding: AI target speed is nudged toward the player.
    aiBaseSpeed: 470,
    aiRubberBand: 90,       // px/s gained/lost per 400 px of gap
    aiLookahead: 26,        // centerline samples ahead of the AI car
    aiCornerSlow: 0.62,     // speed factor on the tightest corners

    // Boost pads sit at these centerline sample indices.
    boostPads: [40, 380, 560],

    // Camera and screen.
    cameraZoom: 1.0,
    shakeDecay: 6,

    // Countdown.
    countdownStepMs: 750,

    // Skid marks.
    maxSkidMarks: 700,

    // The four cars: colour, body silhouette and race number.
    cars: [
      { name: 'YOU',     color: '#ffcf3d', dark: '#c78d12', number: 7,  body: 'gt',    player: true  },
      { name: 'EMBER',   color: '#ff5a3c', dark: '#a92c16', number: 12, body: 'stock', player: false },
      { name: 'BASALT',  color: '#4fc3ff', dark: '#1d6fa8', number: 23, body: 'f1',    player: false },
      { name: 'CINDER',  color: '#7dff6a', dark: '#2f8f2a', number: 44, body: 'gt',    player: false },
    ],

    // Palette.
    palette: {
      grass: '#4c8a3f',
      grassDark: '#3f7a35',
      infield: '#5d9c46',
      track: '#4a4a52',
      trackEdge: '#e8e4d8',
      kerbRed: '#d93b2b',
      kerbWhite: '#f2ede0',
      lava: '#ff7a1a',
      lavaCore: '#ffd23d',
      ash: '#8d8578',
      hudBg: 'rgba(12, 12, 18, 0.72)',
      hudText: '#ffffff',
      hudAccent: '#ffcf3d',
    },
  };

  global.ASHFALL_CONFIG = CONFIG;
})(typeof window !== 'undefined' ? window : globalThis);
