// game-state.js — one fisherman's continuing life: seeded randomness,
// the starting profile (day 7, already fishing since dawn), saving,
// daily quests, and the weighted draw of which fish is near the bobber.
'use strict';
var BAGAN = window.BAGAN || (window.BAGAN = {});

// Deterministic RNG so a ?seed= link replays the same morning.
BAGAN.makeRng = function makeRng(seed) {
  var s = (seed >>> 0) || 1;
  return function nextRandom() {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
  };
};

BAGAN.seedFromUrl = function seedFromUrl() {
  var m = /[?&]seed=(\d+)/.exec(window.location.search || '');
  return m ? parseInt(m[1], 10) : null;
};

BAGAN.freshProfile = function freshProfile() {
  // You inherit Pak Tua's bagan on day 7: a good rod, some coins,
  // 12 species already in the album, and this dawn's catch in the basket.
  var state = {
    day: 7,
    coins: 1240,
    spot: 'muara',
    time: 'senja',
    tideIndex: 0,
    weatherIndex: 1,
    rodIndex: 3,
    ownedRods: [true, true, true, true, false],
    bait: 'udang',
    baitStock: { cacing: 9, udang: 7, 'ikan-kecil': 4, pelet: 12, kepiting: 3, kilau: 1 },
    upgrades: { petromaks: true, perahu: true, 'keranjang-es': false },
    album: {},
    log: [],
    quest: null,
    castsToday: 6
  };
  var known = ['belanak', 'bandeng', 'kembung', 'selar', 'nila', 'mujair',
    'lele', 'gabus', 'baronang', 'kakap-putih', 'teri', 'betok'];
  for (var i = 0; i < known.length; i++) {
    var knownSpecies = BAGAN.speciesById(known[i]);
    var midKg = knownSpecies.kg[0] + (knownSpecies.kg[1] - knownSpecies.kg[0]) * 0.45;
    state.album[known[i]] = {
      count: 2 + (i % 4),
      bestKg: Math.round(midKg * 100) / 100
    };
  }
  BAGAN.recordCatch(state, 'belanak', 0.62, true);
  BAGAN.recordCatch(state, 'selar', 0.44, true);
  BAGAN.recordCatch(state, 'kakap-putih', 2.85, true);
  BAGAN.recordCatch(state, 'kembung', 0.51, true);
  return state;
};

BAGAN.catchValue = function catchValue(species, kg, state) {
  var v = species.price * kg;
  if (state && state.upgrades['keranjang-es']) v *= 1.15;
  return Math.max(2, Math.round(v));
};

BAGAN.recordCatch = function recordCatch(state, speciesId, kg, silent) {
  var species = BAGAN.speciesById(speciesId);
  var entry = {
    speciesId: speciesId, name: species.name, kg: Math.round(kg * 100) / 100,
    value: BAGAN.catchValue(species, kg, state), rarity: species.rarity,
    spot: state.spot, time: state.time
  };
  state.log.push(entry);
  var alb = state.album[speciesId];
  var isNew = !alb;
  if (!alb) alb = state.album[speciesId] = { count: 0, bestKg: 0 };
  alb.count += 1;
  if (entry.kg > alb.bestKg) alb.bestKg = entry.kg;
  entry.isNewSpecies = isNew && !silent;
  return entry;
};

BAGAN.dayTotals = function dayTotals(state) {
  var kg = 0, value = 0;
  for (var i = 0; i < state.log.length; i++) {
    kg += state.log[i].kg;
    value += state.log[i].value;
  }
  return { count: state.log.length, kg: Math.round(kg * 10) / 10, value: value };
};

BAGAN.albumCount = function albumCount(state) {
  return Object.keys(state.album).length;
};

// Daily quest: drawn from the day number so it is stable all day.
BAGAN.questForDay = function questForDay(day) {
  var rng = BAGAN.makeRng(day * 7919 + 13);
  var kinds = [
    { kind: 'species', label: 'Tangkap 2 Kakap Putih', speciesId: 'kakap-putih', target: 2, reward: 160 },
    { kind: 'weight', label: 'Kumpulkan total 12 kg hari ini', target: 12, reward: 140 },
    { kind: 'count', label: 'Tangkap 8 ekor hari ini', target: 8, reward: 120 },
    { kind: 'rare', label: 'Tangkap 1 ikan langka (★4+)', target: 1, reward: 220 },
    { kind: 'species', label: 'Tangkap 3 Bandeng', speciesId: 'bandeng', target: 3, reward: 110 },
    { kind: 'value', label: 'Hasil hari ini senilai 600 koin', target: 600, reward: 180 }
  ];
  var q = kinds[Math.floor(rng() * kinds.length)];
  return { kind: q.kind, label: q.label, speciesId: q.speciesId || null,
    target: q.target, reward: q.reward, claimed: false };
};

BAGAN.questProgress = function questProgress(state) {
  var q = state.quest;
  if (!q) return 0;
  var totals = BAGAN.dayTotals(state);
  var n = 0, i;
  if (q.kind === 'count') n = totals.count;
  else if (q.kind === 'weight') n = totals.kg;
  else if (q.kind === 'value') n = totals.value;
  else if (q.kind === 'species') {
    for (i = 0; i < state.log.length; i++) {
      if (state.log[i].speciesId === q.speciesId) n += 1;
    }
  } else if (q.kind === 'rare') {
    for (i = 0; i < state.log.length; i++) {
      if (state.log[i].rarity >= 4) n += 1;
    }
  }
  return Math.min(n, q.target);
};

// Which fish is near the bobber: spot, time, bait, tide, weather and
// cast distance all push the weights. Returns {species, kg}.
BAGAN.drawFishNearBobber = function drawFishNearBobber(state, castDepth, rng) {
  var time = BAGAN.timeById(state.time);
  var tide = BAGAN.TIDES[state.tideIndex];
  var weather = BAGAN.WEATHERS[state.weatherIndex];
  var pool = [];
  var total = 0;
  for (var i = 0; i < BAGAN.SPECIES.length; i++) {
    var sp = BAGAN.SPECIES[i];
    if (sp.spots.indexOf(state.spot) < 0) continue;
    var w = 10 / (sp.rarity * sp.rarity);
    if (sp.times.indexOf(state.time) >= 0) w *= 2.6; else w *= 0.35;
    if (sp.baits.indexOf(state.bait) >= 0) w *= 2.4; else w *= 0.45;
    var depthGap = Math.abs(sp.depth - castDepth);
    w *= Math.max(0.15, 1.15 - depthGap * 1.5);
    if (tide.id === 'pasang' && (state.spot === 'muara' || state.spot === 'tambak')) w *= 1.4;
    if (tide.id === 'surut' && sp.depth > 0.7) w *= 1.5;
    if (weather.id === 'gerimis' && sp.depth < 0.5) w *= 1.5;
    if (weather.id === 'badai-kecil' && sp.rarity >= 3) w *= 1.6;
    if (state.time === 'malam' && state.upgrades.petromaks) w *= 1.4;
    pool.push({ species: sp, weight: w });
    total += w;
  }
  var roll = rng() * total;
  var chosen = pool[pool.length - 1].species;
  for (var j = 0; j < pool.length; j++) {
    roll -= pool[j].weight;
    if (roll <= 0) { chosen = pool[j].species; break; }
  }
  // Weight skews small; a perfect bait and time nudges the big ones out.
  var skew = Math.pow(rng(), 1.6);
  var kg = chosen.kg[0] + (chosen.kg[1] - chosen.kg[0]) * skew;
  return { species: chosen, kg: Math.round(kg * 100) / 100 };
};

BAGAN.biteDelaySeconds = function biteDelaySeconds(state, rng) {
  var time = BAGAN.timeById(state.time);
  var tide = BAGAN.TIDES[state.tideIndex];
  var weather = BAGAN.WEATHERS[state.weatherIndex];
  var rate = time.bite * tide.bite * weather.bite;
  if (state.time === 'malam' && state.upgrades.petromaks) rate *= 1.4;
  return Math.max(1.6, (3.2 + rng() * 4.5) / rate);
};

var SAVE_KEY = 'bagan-dan-pasang-save-v1';
BAGAN.saveGame = function saveGame(state) {
  try { window.localStorage.setItem(SAVE_KEY, JSON.stringify(state)); } catch (e) { /* private mode */ }
};
BAGAN.loadGame = function loadGame() {
  try {
    var raw = window.localStorage.getItem(SAVE_KEY);
    if (!raw) return null;
    var parsed = JSON.parse(raw);
    if (!parsed || typeof parsed.day !== 'number' || !parsed.album) return null;
    return parsed;
  } catch (e) { return null; }
};
BAGAN.clearSave = function clearSave() {
  try { window.localStorage.removeItem(SAVE_KEY); } catch (e) { /* ignore */ }
};

BAGAN.formatCoins = function formatCoins(n) {
  return String(Math.round(n)).replace(/\B(?=(\d{3})+(?!\d))/g, '.');
};
BAGAN.formatKg = function formatKg(kg) {
  return kg.toFixed(2).replace('.', ',') + ' kg';
};
