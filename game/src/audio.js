// Ashfall Grand Prix — synthesised sound.
// One job: engine hum, boost whoosh and UI blips from WebAudio only.
// No audio files are loaded; everything is oscillators and noise.
(function (global) {
  'use strict';

  var ctx = null;
  var engineOsc = null;
  var engineOsc2 = null;
  var engineGain = null;
  var muted = false;
  var started = false;

  function ensureContext() {
    if (ctx) return true;
    try {
      var AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return false;
      ctx = new AC();
      engineOsc = ctx.createOscillator();
      engineOsc.type = 'sawtooth';
      engineOsc2 = ctx.createOscillator();
      engineOsc2.type = 'square';
      engineGain = ctx.createGain();
      engineGain.gain.value = 0;
      var filter = ctx.createBiquadFilter();
      filter.type = 'lowpass';
      filter.frequency.value = 900;
      engineOsc.connect(filter);
      engineOsc2.connect(filter);
      filter.connect(engineGain);
      engineGain.connect(ctx.destination);
      engineOsc.start();
      engineOsc2.start();
      return true;
    } catch (err) {
      return false;
    }
  }

  function start() {
    if (started) return;
    started = true;
    if (ensureContext() && ctx.state === 'suspended') ctx.resume();
  }

  // Engine pitch follows speed; call every frame while racing.
  function setEngine(speed, maxSpeed, boosting) {
    if (!ctx || muted) return;
    var ratio = Math.max(0, Math.min(1, Math.abs(speed) / maxSpeed));
    var freq = 55 + ratio * 165 + (boosting ? 40 : 0);
    var t = ctx.currentTime;
    engineOsc.frequency.setTargetAtTime(freq, t, 0.05);
    engineOsc2.frequency.setTargetAtTime(freq * 0.5 + 2, t, 0.05);
    engineGain.gain.setTargetAtTime(muted ? 0 : 0.035 + ratio * 0.05, t, 0.08);
  }

  function silence() {
    if (ctx && engineGain) engineGain.gain.setTargetAtTime(0, ctx.currentTime, 0.05);
  }

  function blip(freq, durMs, vol) {
    if (!ensureContext() || muted) return;
    if (ctx.state === 'suspended') ctx.resume();
    var osc = ctx.createOscillator();
    var gain = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.value = freq;
    gain.gain.setValueAtTime(vol || 0.08, ctx.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + durMs / 1000);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start();
    osc.stop(ctx.currentTime + durMs / 1000 + 0.02);
  }

  function countdownBeep(final) {
    blip(final ? 880 : 440, final ? 320 : 140, 0.12);
  }

  function toggleMute() {
    muted = !muted;
    if (muted) silence();
    return muted;
  }

  function isMuted() { return muted; }

  global.ASHFALL_AUDIO = {
    start: start,
    setEngine: setEngine,
    silence: silence,
    blip: blip,
    countdownBeep: countdownBeep,
    toggleMute: toggleMute,
    isMuted: isMuted,
  };
})(typeof window !== 'undefined' ? window : globalThis);
