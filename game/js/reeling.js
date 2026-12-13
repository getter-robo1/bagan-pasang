// reeling.js — the fight: hold to reel, release through the surges,
// lean against the run, watch the tension or the line snaps. The fish
// tires, jumps near the surface, and lands with visible weight.
'use strict';
var BAGAN = window.BAGAN || (window.BAGAN = {});

BAGAN.startFight = function startFight(cast, state, rng) {
  var species = cast.fish.species;
  var rod = BAGAN.RODS[state.rodIndex];
  cast.phase = 'fight';
  cast.fight = {
    distance: 0.25 + cast.castDepth * 0.75, // 0 = at the deck, 1 = far
    tension: 0.35,
    stamina: 1,
    strength: species.fight * (0.55 + cast.fish.kg / Math.max(1, species.kg[1])),
    lineLimit: rod.lineKg,
    reelRate: rod.reel,
    mood: 'run', moodTime: 0, moodDur: 1.1 + rng() * 0.8,
    runDir: rng() < 0.5 ? -1 : 1,
    overTension: 0,
    jumpT: -1,
    fishX: cast.bobber.x, fishY: BAGAN.waterTopY(state) + 50,
    splashCooldown: 0,
    rng: rng
  };
  cast.bobber.alert = false;
  return cast.fight;
};

// input: { reeling, lean } lean -1 left, +1 right, 0 none.
// Returns 'fighting' | 'landed' | 'snapped' | 'thrown-hook'.
BAGAN.updateFight = function updateFight(cast, state, input, dt, t) {
  var f = cast.fight;
  var species = cast.fish.species;
  f.moodTime += dt;
  if (f.moodTime >= f.moodDur) {
    f.moodTime = 0;
    var roll = f.rng();
    if (f.stamina < 0.3) f.mood = roll < 0.65 ? 'rest' : 'run';
    else if (roll < 0.4) f.mood = 'run';
    else if (roll < 0.64 && f.distance < 0.85) { f.mood = 'surge'; f.jumpT = 0; }
    else if (roll < 0.85) f.mood = 'rest';
    else f.mood = 'shake';
    f.moodDur = f.mood === 'surge' ? 0.85 : 0.9 + f.rng() * 1.1;
    f.runDir = f.rng() < 0.5 ? -1 : 1;
    if (f.mood === 'surge') BAGAN.sound.biteSplash();
  }
  var power = f.strength * (0.35 + f.stamina * 0.85);
  var load = (cast.fish.kg * 1.15 * power) / f.lineLimit; // vs line strength
  if (input.reeling) {
    var gain = 0.16 * f.reelRate * dt;
    if (f.mood === 'rest') gain *= 1.7;
    if (f.mood === 'run') gain *= 0.35;
    if (f.mood === 'surge') gain *= 0.15;
    f.distance -= gain;
    f.tension += dt * (0.16 + load * 0.75) * (f.mood === 'rest' ? 0.4 : 1);
    f.stamina -= dt * (f.mood === 'run' || f.mood === 'surge' ? 0.05 : 0.11);
    if (f.rng() < dt * 9) BAGAN.sound.reelClick();
  } else {
    f.tension -= dt * 1.8;
    if (f.mood === 'run') f.distance += dt * 0.055 * power;
    if (f.mood === 'surge') f.distance += dt * 0.03 * power;
    f.stamina += dt * 0.012; // resting the fish lets it recover a little
  }
  // leaning against the run bleeds tension; leaning with it adds
  if (f.mood === 'run' || f.mood === 'surge') {
    if (input.lean === -f.runDir) f.tension -= dt * 0.55;
    else if (input.lean === f.runDir) f.tension += dt * 0.4;
  }
  if (f.mood === 'shake' && input.reeling && f.tension > 0.98) {
    return 'thrown-hook';
  }
  f.tension = Math.max(0.04, Math.min(1.3, f.tension));
  f.stamina = Math.max(0, Math.min(1, f.stamina));
  f.distance = Math.max(0, Math.min(1.05, f.distance));
  if (f.tension > 1) {
    f.overTension += dt;
    if (f.rng() < dt * 4) BAGAN.sound.lineStrain();
    if (f.overTension > 0.85 || f.tension >= 1.28) {
      BAGAN.sound.lineSnap();
      return 'snapped';
    }
  } else {
    f.overTension = Math.max(0, f.overTension - dt * 2);
  }
  BAGAN.positionFightingFish(cast, state, dt, t);
  if (f.distance <= 0.035) return 'landed';
  if (f.distance >= 1.04) return 'snapped';
  return 'fighting';
};

// Where the fish is drawn: pulled toward the deck as distance falls,
// deep for bottom species, leaping clear on a surge.
BAGAN.positionFightingFish = function positionFightingFish(cast, state, dt, t) {
  var f = cast.fight;
  var species = cast.fish.species;
  var top = BAGAN.waterTopY(state);
  var targetX = 292 + f.distance * 392 + (f.mood === 'run' ? f.runDir * 26 : 0);
  var depthY = top + 44 + species.depth * 96;
  var targetY = depthY;
  f.jumping = false;
  if (f.mood === 'surge' && f.jumpT >= 0) {
    f.jumpT += dt / 0.85;
    var jt = Math.min(1, f.jumpT);
    targetY = top + 34 - Math.sin(jt * Math.PI) * 108;
    f.jumping = jt > 0.12 && jt < 0.92;
    f.jumpAngle = (jt - 0.5) * -1.5 * (f.runDir > 0 ? 1 : -1);
    if (jt >= 1) f.jumpT = -1;
  } else if (f.distance < 0.22) {
    // at the deck it thrashes half out of the water, weight visible
    targetY = top + 16 + Math.sin(t * 9) * 7;
    f.jumping = true;
    f.jumpAngle = Math.sin(t * 7) * 0.5;
  }
  var ease = Math.min(1, dt * 5.5);
  f.fishX += (targetX - f.fishX) * ease;
  f.fishY += (targetY - f.fishY) * Math.min(1, dt * (f.jumping ? 11 : 7));
  f.fishSize = 60 + Math.min(72, cast.fish.kg * 14);
  f.fishFlip = f.runDir > 0 && f.mood === 'run' ? false : true;
  if (f.jumping) f.fishFlip = f.runDir < 0;
  return f;
};

BAGAN.fightHint = function fightHint(cast) {
  var f = cast.fight;
  if (!f) return '';
  if (f.tension > 0.85) return '<b>LEPAS!</b> Tali hampir putus!';
  if (f.mood === 'surge') return 'Ikan melompat! <b>Lepas SPASI</b>, tahan tegangan';
  if (f.mood === 'run') {
    return 'Ikan lari ke ' + (f.runDir < 0 ? 'kiri' : 'kanan') +
      ' — condong <b>' + (f.runDir < 0 ? 'D' : 'A') + '</b>, jangan gulung paksa';
  }
  if (f.mood === 'shake') return 'Ikan menggeleng! Jangan gulung saat tegangan tinggi';
  return 'Ikan lelah — <b>tahan SPASI</b> gulung sekarang!';
};

BAGAN.landingMessage = function landingMessage(entry) {
  if (entry.rarity >= 5) return 'LEGENDARIS!';
  if (entry.rarity >= 4) return 'Tangkapan langka!';
  if (entry.kg >= 4) return 'Besar sekali!';
  if (entry.isNewSpecies) return 'Spesies baru!';
  return 'Dapat!';
};
