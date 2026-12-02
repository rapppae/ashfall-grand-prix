// Ashfall Grand Prix — keyboard and mouse input.
// One job: read the player's keys and clicks and expose them as a drive
// command plus one-shot actions (pause, restart, mute, menus).
(function (global) {
  'use strict';

  var keys = {};
  var pressed = {};   // keys pressed since the last poll (edge-triggered)
  var clicks = [];    // { x, y } in canvas CSS pixels, since the last poll

  var KEYMAP = {
    ArrowUp: 'up', KeyW: 'up',
    ArrowDown: 'down', KeyS: 'down',
    ArrowLeft: 'left', KeyA: 'left',
    ArrowRight: 'right', KeyD: 'right',
    Space: 'handbrake',
    KeyR: 'restart', KeyP: 'pause', KeyM: 'mute', Enter: 'confirm',
  };

  function onKeyDown(e) {
    var action = KEYMAP[e.code];
    if (!action) return;
    if (['up', 'down', 'left', 'right', 'handbrake'].indexOf(action) >= 0) {
      e.preventDefault();
    }
    if (!keys[action]) pressed[action] = true;
    keys[action] = true;
  }

  function onKeyUp(e) {
    var action = KEYMAP[e.code];
    if (action) keys[action] = false;
  }

  function onClick(e) {
    var rect = e.target.getBoundingClientRect();
    clicks.push({ x: e.clientX - rect.left, y: e.clientY - rect.top });
  }

  function init(canvas) {
    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('keyup', onKeyUp);
    canvas.addEventListener('mousedown', onClick);
  }

  // Current drive command from held keys.
  function drive() {
    var throttle = 0;
    if (keys.up) throttle = 1;
    else if (keys.down) throttle = -1;
    var steer = 0;
    if (keys.left) steer -= 1;
    if (keys.right) steer += 1;
    return {
      throttle: throttle,
      steer: steer,
      brake: false,
      handbrake: !!keys.handbrake,
    };
  }

  // Was `action` pressed since the last poll? Consumes the press.
  function wasPressed(action) {
    if (pressed[action]) { pressed[action] = false; return true; }
    return false;
  }

  function isDown(action) { return !!keys[action]; }

  // Clicks since the last poll, as canvas coordinates.
  function takeClicks() {
    var out = clicks;
    clicks = [];
    return out;
  }

  function clearPressed() { pressed = {}; }

  global.ASHFALL_INPUT = {
    init: init,
    drive: drive,
    wasPressed: wasPressed,
    isDown: isDown,
    takeClicks: takeClicks,
    clearPressed: clearPressed,
  };
})(typeof window !== 'undefined' ? window : globalThis);
