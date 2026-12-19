// RAINWRIGHT — WebAudio synthesis only, no audio files, no network.
// Engine hum, rain hiss, gate chime, valley-turned chord. Starts on the
// first user gesture; M mutes. Silent in staged screenshot scenes.
(function (root) {
  'use strict';
  var ctx = null, master = null, engineOsc = null, engineGain = null;
  var rainSrc = null, rainGain = null, muted = false;

  function ensure() {
    if (ctx) { if (ctx.state === 'suspended') ctx.resume(); return true; }
    var AC = root.AudioContext || root.webkitAudioContext;
    if (!AC) return false;
    ctx = new AC();
    master = ctx.createGain(); master.gain.value = muted ? 0 : 0.5;
    master.connect(ctx.destination);
    // engine: low sawtooth + sub sine through a soft lowpass
    engineOsc = ctx.createOscillator(); engineOsc.type = 'sawtooth';
    engineOsc.frequency.value = 72;
    var sub = ctx.createOscillator(); sub.type = 'sine'; sub.frequency.value = 36;
    var lp = ctx.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 420;
    engineGain = ctx.createGain(); engineGain.gain.value = 0;
    engineOsc.connect(lp); sub.connect(lp); lp.connect(engineGain);
    engineGain.connect(master);
    engineOsc.start(); sub.start();
    // rain: filtered white noise loop
    var len = ctx.sampleRate * 2;
    var buf = ctx.createBuffer(1, len, ctx.sampleRate);
    var data = buf.getChannelData(0);
    for (var i = 0; i < len; i++) data[i] = Math.random() * 2 - 1;
    rainSrc = ctx.createBufferSource(); rainSrc.buffer = buf; rainSrc.loop = true;
    var bp = ctx.createBiquadFilter(); bp.type = 'bandpass';
    bp.frequency.value = 1800; bp.Q.value = 0.6;
    rainGain = ctx.createGain(); rainGain.gain.value = 0;
    rainSrc.connect(bp); bp.connect(rainGain); rainGain.connect(master);
    rainSrc.start();
    return true;
  }

  function tone(freq, dur, type, vol, when) {
    if (!ctx || muted) return;
    var t0 = ctx.currentTime + (when || 0);
    var o = ctx.createOscillator(), g = ctx.createGain();
    o.type = type || 'sine'; o.frequency.value = freq;
    g.gain.setValueAtTime(0, t0);
    g.gain.linearRampToValueAtTime(vol || 0.18, t0 + 0.02);
    g.gain.exponentialRampToValueAtTime(0.001, t0 + dur);
    o.connect(g); g.connect(master);
    o.start(t0); o.stop(t0 + dur + 0.05);
  }

  root.RW = root.RW || {};
  root.RW.audio = {
    unlock: ensure,
    setMuted: function (m) {
      muted = m;
      if (master) master.gain.value = m ? 0 : 0.5;
      return muted;
    },
    isMuted: function () { return muted; },
    // called each frame in flight; levels follow speed and rain spend
    flight: function (speed, raining, cloud) {
      if (!ctx) return;
      var t = ctx.currentTime;
      engineOsc.frequency.setTargetAtTime(58 + speed * 0.42, t, 0.1);
      engineGain.gain.setTargetAtTime(0.05 + Math.min(0.05, speed / 3000), t, 0.1);
      rainGain.gain.setTargetAtTime(raining && cloud > 0 ? 0.16 : 0, t, 0.15);
    },
    quiet: function () {
      if (!ctx) return;
      var t = ctx.currentTime;
      engineGain.gain.setTargetAtTime(0, t, 0.1);
      rainGain.gain.setTargetAtTime(0, t, 0.1);
    },
    gate: function () { tone(880, 0.35, 'sine', 0.16); tone(1318, 0.4, 'sine', 0.12, 0.07); },
    missed: function () { tone(220, 0.25, 'triangle', 0.10); },
    fork: function () { tone(523, 0.3, 'triangle', 0.16); tone(659, 0.3, 'triangle', 0.16, 0.12); },
    turned: function () {
      [523, 659, 784, 1046].forEach(function (f, i) { tone(f, 0.9, 'sine', 0.16, i * 0.11); });
    },
    lightning: function () { tone(96, 0.5, 'sawtooth', 0.20); tone(64, 0.7, 'sawtooth', 0.16, 0.05); },
    land: function () { tone(140, 0.35, 'triangle', 0.18); tone(392, 0.5, 'sine', 0.12, 0.1); },
    click: function () { tone(740, 0.08, 'square', 0.05); },
    win: function () {
      [392, 523, 659, 784, 1046, 1318].forEach(function (f, i) { tone(f, 1.1, 'sine', 0.16, i * 0.14); });
    },
    lose: function () {
      [392, 330, 262, 196].forEach(function (f, i) { tone(f, 0.9, 'triangle', 0.15, i * 0.2); });
    }
  };
})(typeof window !== 'undefined' ? window : globalThis);
