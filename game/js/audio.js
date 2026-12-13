// audio.js — procedural WebAudio: plops, splashes, reel clicks and a
// soft gamelan-ish pluck on landing. No audio files, no network.
'use strict';
var BAGAN = window.BAGAN || (window.BAGAN = {});

BAGAN.sound = (function makeSoundKit() {
  var ctx = null;
  function ensureContext() {
    if (!ctx) {
      var AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return null;
      ctx = new AC();
    }
    if (ctx.state === 'suspended') ctx.resume();
    return ctx;
  }
  function tone(freq, dur, type, gain, slideTo) {
    var ac = ensureContext();
    if (!ac) return;
    var osc = ac.createOscillator();
    var g = ac.createGain();
    osc.type = type || 'sine';
    osc.frequency.setValueAtTime(freq, ac.currentTime);
    if (slideTo) osc.frequency.exponentialRampToValueAtTime(slideTo, ac.currentTime + dur);
    g.gain.setValueAtTime(gain || 0.12, ac.currentTime);
    g.gain.exponentialRampToValueAtTime(0.0001, ac.currentTime + dur);
    osc.connect(g).connect(ac.destination);
    osc.start();
    osc.stop(ac.currentTime + dur + 0.02);
  }
  function noiseBurst(dur, gain, filterFreq) {
    var ac = ensureContext();
    if (!ac) return;
    var len = Math.floor(ac.sampleRate * dur);
    var buffer = ac.createBuffer(1, len, ac.sampleRate);
    var data = buffer.getChannelData(0);
    for (var i = 0; i < len; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / len);
    var src = ac.createBufferSource();
    src.buffer = buffer;
    var filter = ac.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.value = filterFreq || 900;
    var g = ac.createGain();
    g.gain.value = gain || 0.15;
    src.connect(filter).connect(g).connect(ac.destination);
    src.start();
  }
  return {
    castWhoosh: function castWhoosh() { noiseBurst(0.35, 0.06, 1600); },
    bobberPlop: function bobberPlop() { tone(320, 0.16, 'sine', 0.14, 90); noiseBurst(0.12, 0.05, 700); },
    nibbleTap: function nibbleTap() { tone(520, 0.07, 'triangle', 0.05, 380); },
    biteSplash: function biteSplash() { noiseBurst(0.4, 0.22, 1100); tone(210, 0.25, 'sine', 0.12, 70); },
    hookSet: function hookSet() { tone(660, 0.12, 'triangle', 0.12, 990); },
    reelClick: function reelClick() { tone(1400 + Math.random() * 300, 0.03, 'square', 0.02); },
    lineStrain: function lineStrain() { tone(180, 0.2, 'sawtooth', 0.035, 240); },
    lineSnap: function lineSnap() { tone(900, 0.18, 'sawtooth', 0.1, 120); noiseBurst(0.15, 0.1, 2000); },
    fishLands: function fishLands(rarity) {
      noiseBurst(0.3, 0.16, 800);
      var base = 523.25; // pelog-ish plucks, higher for rarer fish
      var steps = [0, 2, 4, 7, 9, 12];
      var n = Math.min(2 + rarity, steps.length);
      for (var i = 0; i < n; i++) {
        (function schedulePluck(step, delay) {
          setTimeout(function pluck() {
            tone(base * Math.pow(2, step / 12), 0.5, 'triangle', 0.11);
          }, delay);
        })(steps[i], i * 110);
      }
    },
    coinClink: function coinClink() { tone(1568, 0.12, 'triangle', 0.08); tone(2093, 0.18, 'triangle', 0.06); },
    uiTap: function uiTap() { tone(440, 0.06, 'triangle', 0.05); }
  };
})();
