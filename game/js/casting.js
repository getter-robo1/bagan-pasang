// casting.js — aim and power, the bobber's flight, fish shadows closing
// in, false nibbles you must not strike at, and the real bite window.
'use strict';
var BAGAN = window.BAGAN || (window.BAGAN = {});

BAGAN.newCast = function newCast() {
  return {
    phase: 'idle', // idle | charging | flying | waiting | bite | fight | landed | escaped
    power: 0, powerDir: 1, chargeTime: 0,
    bobber: null, flight: null, fish: null, shadows: [],
    waitTime: 0, biteAt: 0, nibbleAt: 0, nibblesLeft: 0,
    biteWindow: 0, castX: 0, castDepth: 0, message: ''
  };
};

BAGAN.beginCharge = function beginCharge(cast) {
  cast.phase = 'charging';
  cast.power = 0;
  cast.powerDir = 1;
  cast.chargeTime = 0;
  cast.message = '';
};

// Power sweeps up and back; stopping it in the green is the skill.
BAGAN.updateCharge = function updateCharge(cast, dt) {
  cast.chargeTime += dt;
  cast.power += cast.powerDir * dt * 0.85;
  if (cast.power >= 1) { cast.power = 1; cast.powerDir = -1; }
  if (cast.power <= 0) { cast.power = 0; cast.powerDir = 1; }
  return cast.power;
};

// Where the bobber will land for this power, rod and wind.
BAGAN.castLandingX = function castLandingX(state, power) {
  var rod = BAGAN.RODS[state.rodIndex];
  var weather = BAGAN.WEATHERS[state.weatherIndex];
  var x = 318 + power * 372 * rod.reach + weather.wind * 26;
  return Math.max(300, Math.min(706, x));
};

BAGAN.castDepthAt = function castDepthAt(x) {
  return Math.max(0.05, Math.min(1, (x - 310) / 390));
};

BAGAN.launchCast = function launchCast(cast, state, rodTip) {
  var targetX = BAGAN.castLandingX(state, cast.power);
  var targetY = BAGAN.waterTopY(state) + 26;
  cast.phase = 'flying';
  cast.castX = targetX;
  cast.castDepth = BAGAN.castDepthAt(targetX);
  cast.flight = {
    t: 0, dur: 0.75 + cast.power * 0.45,
    fromX: rodTip.x, fromY: rodTip.y, toX: targetX, toY: targetY,
    peak: 120 + cast.power * 130
  };
  cast.bobber = { x: rodTip.x, y: rodTip.y, dip: 0, alert: false };
  BAGAN.sound.castWhoosh();
  return cast;
};

BAGAN.updateFlight = function updateFlight(cast, state, rng, dt) {
  var f = cast.flight;
  f.t += dt / f.dur;
  if (f.t >= 1) {
    cast.bobber.x = f.toX;
    cast.bobber.y = f.toY;
    BAGAN.beginWaiting(cast, state, rng);
    return 'landed';
  }
  var t = f.t;
  cast.bobber.x = f.fromX + (f.toX - f.fromX) * t;
  cast.bobber.y = f.fromY + (f.toY - f.fromY) * t - Math.sin(t * Math.PI) * f.peak;
  return 'flying';
};

// The bobber is down: shadows gather, the drawn fish inspects the bait.
BAGAN.beginWaiting = function beginWaiting(cast, state, rng) {
  cast.phase = 'waiting';
  cast.waitTime = 0;
  cast.fish = BAGAN.drawFishNearBobber(state, cast.castDepth, rng);
  cast.biteAt = BAGAN.biteDelaySeconds(state, rng);
  cast.nibblesLeft = Math.floor(rng() * 3); // 0-2 false nibbles
  cast.nibbleAt = cast.biteAt * (0.35 + rng() * 0.3);
  cast.shadows = [];
  var top = BAGAN.waterTopY(state);
  for (var i = 0; i < 3; i++) {
    var decoy = BAGAN.drawFishNearBobber(state, cast.castDepth, rng);
    cast.shadows.push({
      species: decoy.species,
      x: 330 + rng() * 360,
      y: top + 70 + rng() * 130,
      size: 44 + rng() * 46,
      angle: 0, phase: rng() * 6, speed: 14 + rng() * 22,
      dir: rng() < 0.5 ? -1 : 1, hero: false
    });
  }
  // the real fish, bigger shadow, homes in on the bobber
  cast.shadows.push({
    species: cast.fish.species,
    x: cast.bobber.x + (rng() < 0.5 ? -190 : 190),
    y: top + 56 + cast.fish.species.depth * 110,
    size: 58 + Math.min(70, cast.fish.kg * 13),
    angle: 0, phase: rng() * 6, speed: 30, dir: 1, hero: true
  });
  BAGAN.sound.bobberPlop();
  return cast;
};

BAGAN.updateWaiting = function updateWaiting(cast, state, dt, t) {
  cast.waitTime += dt;
  var top = BAGAN.waterTopY(state);
  for (var i = 0; i < cast.shadows.length; i++) {
    var sh = cast.shadows[i];
    if (sh.hero) {
      var dx = cast.bobber.x - sh.x;
      var dy = (top + 44 + cast.fish.species.depth * 90) - sh.y;
      var dist = Math.sqrt(dx * dx + dy * dy) || 1;
      var closing = Math.min(1, cast.waitTime / Math.max(0.1, cast.biteAt));
      var speed = 16 + closing * 46;
      if (dist > 26) {
        sh.x += (dx / dist) * speed * dt;
        sh.y += (dy / dist) * speed * dt;
      } else {
        // circling the bait, reading it before the strike
        sh.x += Math.cos(t * 1.7 + sh.phase) * 20 * dt;
        sh.y += Math.sin(t * 2.3 + sh.phase) * 8 * dt;
      }
      sh.angle = dx >= 0 ? 0 : Math.PI;
      sh.dir = dx >= 0 ? 1 : -1;
    } else {
      sh.x += sh.dir * sh.speed * dt;
      sh.y += Math.sin(t * 1.4 + sh.phase) * 7 * dt;
      if (sh.x < 300) sh.dir = 1;
      if (sh.x > 712) sh.dir = -1;
      sh.angle = sh.dir > 0 ? 0 : Math.PI;
    }
  }
  // bobber idle bob
  cast.bobber.dip = Math.sin(t * 2.6) * 2.2;
  cast.bobber.alert = false;
  if (cast.nibblesLeft > 0 && cast.waitTime >= cast.nibbleAt) {
    cast.nibblesLeft -= 1;
    cast.nibbleAt = cast.waitTime + 0.9 + (cast.biteAt - cast.waitTime) * 0.4;
    cast.bobber.dip = 7; // a taste, not a take: striking now scares it
    BAGAN.sound.nibbleTap();
    return 'nibble';
  }
  if (cast.waitTime >= cast.biteAt) {
    cast.phase = 'bite';
    cast.biteWindow = Math.max(0.55, 1.0 - cast.fish.species.rarity * 0.08);
    cast.bobber.dip = 15;
    cast.bobber.alert = true;
    BAGAN.sound.biteSplash();
    return 'bite';
  }
  return 'waiting';
};

BAGAN.updateBite = function updateBite(cast, dt, t) {
  cast.biteWindow -= dt;
  cast.bobber.dip = 13 + Math.sin(t * 26) * 4;
  cast.bobber.x += Math.sin(t * 19) * 26 * dt;
  if (cast.biteWindow <= 0) {
    cast.phase = 'escaped';
    cast.message = 'Umpan dicuri! Terlambat menyentak.';
    return 'stolen';
  }
  return 'bite';
};

// Striking during a nibble frightens the fish off; striking on the
// real bite sets the hook. Returns 'scared' | 'hooked' | 'nothing'.
BAGAN.strikeRod = function strikeRod(cast) {
  if (cast.phase === 'waiting') {
    cast.phase = 'escaped';
    cast.message = 'Terlalu cepat! Ikan kabur ketakutan.';
    return 'scared';
  }
  if (cast.phase === 'bite') {
    BAGAN.sound.hookSet();
    return 'hooked';
  }
  return 'nothing';
};

BAGAN.consumeBait = function consumeBait(state) {
  var bait = BAGAN.baitById(state.bait);
  if (bait.lure) return true;
  if ((state.baitStock[state.bait] || 0) <= 0) return false;
  state.baitStock[state.bait] -= 1;
  return true;
};

BAGAN.hasBait = function hasBait(state) {
  var bait = BAGAN.baitById(state.bait);
  return bait.lure || (state.baitStock[state.bait] || 0) > 0;
};
