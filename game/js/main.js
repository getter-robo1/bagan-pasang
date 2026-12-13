// main.js — the game loop and state machine: idle, charging the cast,
// waiting on the bobber, the bite, the fight, the landing, and the
// day rolling over. Keyboard and mouse both drive the same actions.
'use strict';
var BAGAN = window.BAGAN || (window.BAGAN = {});

BAGAN.boot = function boot() {
  var seed = BAGAN.seedFromUrl();
  var rng = BAGAN.makeRng(seed !== null ? seed : (Date.now() % 2147483647));
  var state;
  if (seed !== null || /[?&]fresh=1/.test(window.location.search)) {
    state = BAGAN.freshProfile(); // reproducible morning for screenshots
  } else {
    state = BAGAN.loadGame() || BAGAN.freshProfile();
  }
  if (!state.quest) state.quest = BAGAN.questForDay(state.day);

  var canvas = document.getElementById('pond');
  var ctx = canvas.getContext('2d');
  var cast = BAGAN.newCast();
  var input = { actionHeld: false, lean: 0 };
  var splashes = [];
  var elapsed = 0;
  var lastTs = null;
  var overlayKind = null; // 'shop' | 'album' | null
  var landedTimer = 0;

  function addSplash(x, y, strength) {
    var drops = [];
    var n = Math.floor(14 * strength);
    for (var i = 0; i < n; i++) {
      drops.push({
        vx: (rng() - 0.5) * 190 * strength,
        vy: -(60 + rng() * 190) * strength,
        r: 1.4 + rng() * 2.6
      });
    }
    splashes.push({ x: x, y: y, age: 0, drops: drops });
  }

  function idleHint() {
    if (!BAGAN.hasBait(state)) {
      return 'Umpan habis! Beli di <b>Toko (T)</b> atau ganti umpan.';
    }
    return 'Tahan <b>SPASI</b> ayun joran, lepas untuk melempar ke ' +
      BAGAN.spotById(state.spot).name;
  }

  function refresh() {
    BAGAN.ui.refreshAll(state);
    BAGAN.saveGame(state);
  }

  function resetCast(message) {
    cast = BAGAN.newCast();
    cast.message = message || '';
    BAGAN.ui.setMeter(0, null);
    BAGAN.ui.setHint(message ? message + ' ' + idleHint() : idleHint());
  }

  function pressAction() {
    if (overlayKind) return;
    if (cast.phase === 'idle') {
      if (!BAGAN.hasBait(state)) { BAGAN.ui.showBanner('Umpan habis!'); return; }
      BAGAN.beginCharge(cast);
      BAGAN.ui.setHint('Lepas di zona hijau untuk lemparan pas…');
    } else if (cast.phase === 'waiting' || cast.phase === 'bite') {
      var result = BAGAN.strikeRod(cast);
      if (result === 'hooked') {
        BAGAN.startFight(cast, state, rng);
        addSplash(cast.bobber.x, BAGAN.waterTopY(state) + 24, 1.2);
        BAGAN.ui.showBanner('Kena! ' + cast.fish.species.name + ' melawan!');
      } else if (result === 'scared') {
        addSplash(cast.bobber.x, BAGAN.waterTopY(state) + 24, 0.7);
        resetCast(cast.message);
      }
    }
  }

  function releaseAction() {
    if (cast.phase === 'charging') {
      if (!BAGAN.consumeBait(state)) { resetCast('Umpan habis!'); return; }
      state.castsToday += 1;
      advanceClock();
      var tip = rodTipNow();
      BAGAN.launchCast(cast, state, tip);
      BAGAN.ui.setMeter(0, null);
      BAGAN.ui.setHint('Pelampung meluncur… baca bayangan ikannya.');
      refresh();
    }
  }

  function rodTipNow() {
    var angle = rodAngleNow();
    return {
      x: BAGAN.SCENE.handX + Math.cos(angle) * 235,
      y: BAGAN.SCENE.handY + Math.sin(angle) * 235
    };
  }

  function rodAngleNow() {
    if (cast.phase === 'charging') return -0.55 - cast.power * 0.75;
    if (cast.phase === 'flying') return -0.25;
    if (cast.phase === 'fight') return -0.72;
    if (cast.phase === 'landed') return -0.78;
    if (cast.phase === 'bite') return -0.62;
    if (cast.phase === 'waiting') return -0.48;
    return -0.5 + Math.sin(elapsed * 1.1) * 0.03;
  }

  // Each cast moves the day: tide turns, weather drifts.
  function advanceClock() {
    if (state.castsToday % 4 === 0) {
      state.tideIndex = (state.tideIndex + 1) % BAGAN.TIDES.length;
    }
    if (rng() < 0.16) {
      state.weatherIndex = Math.floor(rng() * BAGAN.WEATHERS.length);
    }
  }

  function landFish() {
    var entry = BAGAN.recordCatch(state, cast.fish.species.id, cast.fish.kg, false);
    entry.countToday = state.log.length;
    cast.phase = 'landed';
    landedTimer = 0;
    addSplash(545, BAGAN.waterTopY(state) + 12, 1.6);
    BAGAN.sound.fishLands(entry.rarity);
    BAGAN.ui.showBanner(BAGAN.landingMessage(entry) + ' ' + entry.name + ' ' +
      BAGAN.formatKg(entry.kg));
    BAGAN.ui.showCatchCard(entry);
    // the meter stays up as a weight gauge: fish kg against the line rating
    BAGAN.ui.setMeter(Math.min(1, entry.kg / BAGAN.RODS[state.rodIndex].lineKg),
      [0.25, 0.8]);
    BAGAN.ui.setHint('Masuk keranjang. Jual di <b>Toko (T)</b>, atau lempar lagi.');
    refresh();
  }

  function loseFish(reason) {
    var messages = {
      snapped: 'Tali putus! Ikan terlalu kuat untuk tali ini.',
      'thrown-hook': 'Kail terlepas saat ikan menggeleng!',
      stolen: 'Umpan dicuri! Terlambat menyentak.'
    };
    BAGAN.ui.showBanner(reason === 'snapped' ? 'Tali putus!' : 'Lepas…');
    resetCast(messages[reason] || 'Ikan lepas.');
    refresh();
  }

  function update(dt) {
    elapsed += dt;
    for (var i = splashes.length - 1; i >= 0; i--) {
      splashes[i].age += dt;
      if (splashes[i].age > 0.9) splashes.splice(i, 1);
    }
    if (cast.phase === 'charging') {
      BAGAN.updateCharge(cast, dt);
      BAGAN.ui.setMeter(cast.power, [0.62, 0.88]);
    } else if (cast.phase === 'flying') {
      if (BAGAN.updateFlight(cast, state, rng, dt) === 'landed') {
        addSplash(cast.bobber.x, cast.bobber.y, 0.55);
        BAGAN.ui.setHint('Tunggu… sentak hanya saat pelampung <b>tenggelam</b>, bukan saat dicolek.');
      }
    } else if (cast.phase === 'waiting') {
      var w = BAGAN.updateWaiting(cast, state, dt, elapsed);
      if (w === 'nibble') {
        BAGAN.ui.setHint('Dicolek… <b>jangan</b> sentak, itu cuma icip-icip.');
      } else if (w === 'bite') {
        addSplash(cast.bobber.x, BAGAN.waterTopY(state) + 24, 1.1);
        BAGAN.ui.setHint('<b>SENTAK! SPASI sekarang!</b>');
      }
    } else if (cast.phase === 'bite') {
      if (BAGAN.updateBite(cast, dt, elapsed) === 'stolen') loseFish('stolen');
    } else if (cast.phase === 'fight') {
      var result = BAGAN.updateFight(cast, state,
        { reeling: input.actionHeld, lean: input.lean }, dt, elapsed);
      BAGAN.ui.setMeter(cast.fight.tension, [0.25, 0.8]);
      BAGAN.ui.setHint(BAGAN.fightHint(cast) +
        ' · jarak ' + Math.round(cast.fight.distance * 38) + ' m · stamina ikan ' +
        Math.round(cast.fight.stamina * 100) + '%');
      if (cast.fight.jumping && rng() < dt * 7) {
        addSplash(cast.fight.fishX, BAGAN.waterTopY(state) + 22, 0.9);
      }
      if (result === 'landed') landFish();
      else if (result !== 'fighting') loseFish(result);
    } else if (cast.phase === 'landed') {
      landedTimer += dt;
      if (landedTimer > 2.6 && !input.actionHeld) resetCast('');
    }
  }

  function buildView() {
    var view = {
      state: state, t: elapsed,
      rodAngle: rodAngleNow(),
      rodBend: 0, lean: 0,
      bobber: null, lineEnd: null, tension: 0,
      shadows: [], splashes: splashes,
      showZones: cast.phase === 'idle' || cast.phase === 'charging',
      hookedFish: null,
      basketCount: state.log.length,
      rodTip: null
    };
    if (cast.phase === 'charging') view.rodBend = cast.power * 0.35;
    if (cast.phase === 'idle') {
      // hook and bait dangle from the tip, ready
      var tip = rodTipNow();
      view.lineEnd = { x: tip.x + Math.sin(elapsed * 1.6) * 5, y: tip.y + 74 };
      view.tension = 0.05;
    }
    if (cast.bobber && cast.phase !== 'idle') {
      if (cast.phase === 'flying' || cast.phase === 'waiting' || cast.phase === 'bite') {
        view.bobber = cast.bobber;
        view.lineEnd = { x: cast.bobber.x, y: cast.bobber.y - 6 };
        view.tension = cast.phase === 'bite' ? 0.55 : 0.12;
      }
      view.shadows = cast.shadows || [];
    }
    if (cast.phase === 'fight' && cast.fight) {
      var f = cast.fight;
      view.rodBend = f.tension * 0.95;
      view.lean = input.lean * 0.05;
      view.tension = f.tension;
      view.lineEnd = { x: f.fishX + (f.fishFlip ? -f.fishSize * 0.42 : f.fishSize * 0.42), y: f.fishY };
      view.hookedFish = {
        species: cast.fish.species, x: f.fishX, y: f.fishY,
        size: f.fishSize, flip: f.fishFlip,
        angle: f.jumping ? (f.jumpAngle || 0) : Math.sin(elapsed * 5) * 0.08
      };
      view.shadows = [];
    }
    if (cast.phase === 'landed' && cast.fish) {
      // the catch is hauled clear of the surface, nose up toward the rod
      // tip, tail still thrashing in the water: the line, the bend and
      // the weight all have to read in a single frame
      var size = 74 + Math.min(80, cast.fish.kg * 15);
      var angle = 0.55 + Math.sin(elapsed * 7) * 0.05;
      var waterY = BAGAN.waterTopY(state);
      var cx = 488, cy = waterY + 4 + Math.sin(elapsed * 6) * 3;
      // flipped fish: the nose sits up-left of the centre
      var noseX = cx - Math.cos(angle) * size * 0.52;
      var noseY = cy - Math.sin(angle) * size * 0.52;
      view.rodBend = 0.5 + Math.min(0.45, cast.fish.kg * 0.07);
      view.tension = 0.92;
      view.lineEnd = { x: noseX, y: noseY };
      view.hookedFish = {
        species: cast.fish.species, x: cx, y: cy,
        size: size, flip: true, angle: angle
      };
      view.landed = {
        rippleX: cx + size * 0.36, rippleY: waterY + 12,
        dropX: noseX + 14, dropY: noseY + 16,
        tagX: 606, tagY: waterY - 86,
        tagText: 'BOBOT ' + BAGAN.formatKg(cast.fish.kg) +
          ' · tali ' + BAGAN.RODS[state.rodIndex].lineKg + ' kg'
      };
    }
    return view;
  }

  function frame(ts) {
    if (lastTs === null) lastTs = ts;
    var dt = Math.min(0.05, (ts - lastTs) / 1000);
    lastTs = ts;
    if (!overlayKind) update(dt);
    else elapsed += dt;
    BAGAN.paintScene(ctx, buildView());
    window.requestAnimationFrame(frame);
  }

  // ---- actions from panels and shop ----
  BAGAN.actions.onSpot = function onSpot(spotId) {
    var spot = BAGAN.spotById(spotId);
    if (spot.needsBoat && !state.upgrades.perahu) {
      BAGAN.ui.showBanner('Butuh Perahu Motor (Toko)');
      return;
    }
    if (cast.phase !== 'idle' && cast.phase !== 'landed') return;
    state.spot = spotId;
    BAGAN.sound.uiTap();
    resetCast('');
    refresh();
  };
  BAGAN.actions.onTime = function onTime(timeId) {
    if (cast.phase !== 'idle' && cast.phase !== 'landed') return;
    state.time = timeId;
    BAGAN.sound.uiTap();
    resetCast('');
    refresh();
  };
  BAGAN.actions.onBait = function onBait(baitId) {
    state.bait = baitId;
    BAGAN.sound.uiTap();
    if (cast.phase === 'idle') BAGAN.ui.setHint(idleHint());
    refresh();
  };
  BAGAN.actions.onSellAll = function onSellAll() {
    var totals = BAGAN.dayTotals(state);
    if (!totals.count) return;
    state.coins += totals.value;
    state.log = [];
    BAGAN.sound.coinClink();
    BAGAN.ui.showBanner('Terjual ' + BAGAN.formatCoins(totals.value) + ' koin!');
    refresh();
    BAGAN.ui.openShop(state);
  };
  BAGAN.actions.onBuyRod = function onBuyRod(index) {
    var rod = BAGAN.RODS[index];
    if (!state.ownedRods[index]) {
      if (state.coins < rod.price) return;
      state.coins -= rod.price;
      state.ownedRods[index] = true;
    }
    state.rodIndex = index;
    BAGAN.sound.coinClink();
    refresh();
    BAGAN.ui.openShop(state);
  };
  BAGAN.actions.onBuyBait = function onBuyBait(baitId) {
    var bait = BAGAN.baitById(baitId);
    if (bait.lure || state.coins < bait.price) return;
    state.coins -= bait.price;
    state.baitStock[baitId] = (state.baitStock[baitId] || 0) + 5;
    BAGAN.sound.coinClink();
    refresh();
    BAGAN.ui.openShop(state);
  };
  BAGAN.actions.onBuyUpgrade = function onBuyUpgrade(upgradeId) {
    var found = null;
    for (var i = 0; i < BAGAN.UPGRADES.length; i++) {
      if (BAGAN.UPGRADES[i].id === upgradeId) found = BAGAN.UPGRADES[i];
    }
    if (!found || state.upgrades[upgradeId] || state.coins < found.price) return;
    state.coins -= found.price;
    state.upgrades[upgradeId] = true;
    BAGAN.sound.coinClink();
    refresh();
    BAGAN.ui.openShop(state);
  };

  function toggleOverlay(kind) {
    if (overlayKind === kind) {
      overlayKind = null;
      BAGAN.ui.closeOverlay();
      return;
    }
    overlayKind = kind;
    if (kind === 'shop') BAGAN.ui.openShop(state);
    else BAGAN.ui.openAlbum(state);
  }

  function sleepToNextDay() {
    var quest = state.quest;
    var bonus = 0;
    if (quest && !quest.claimed && BAGAN.questProgress(state) >= quest.target) {
      bonus = quest.reward;
      state.coins += bonus;
    }
    state.day += 1;
    state.log = [];
    state.castsToday = 0;
    state.tideIndex = Math.floor(rng() * BAGAN.TIDES.length);
    state.weatherIndex = Math.floor(rng() * BAGAN.WEATHERS.length);
    state.quest = BAGAN.questForDay(state.day);
    overlayKind = null;
    BAGAN.ui.closeOverlay();
    BAGAN.ui.showBanner('Hari ke-' + state.day + (bonus ? ' · quest +' + bonus + ' koin' : ''));
    resetCast('Pagi baru di muara.');
    refresh();
  }

  // ---- input ----
  window.addEventListener('keydown', function onKeyDown(ev) {
    if (ev.code === 'Space') {
      ev.preventDefault();
      if (!ev.repeat && !input.actionHeld) {
        input.actionHeld = true;
        pressAction();
      }
    } else if (ev.code === 'KeyA' || ev.code === 'ArrowLeft') input.lean = -1;
    else if (ev.code === 'KeyD' || ev.code === 'ArrowRight') input.lean = 1;
    else if (ev.code === 'KeyT') toggleOverlay('shop');
    else if (ev.code === 'KeyB') toggleOverlay('album');
    else if (ev.code === 'Escape' && overlayKind) toggleOverlay(overlayKind);
    else if (ev.code === 'KeyN') sleepToNextDay();
  });
  window.addEventListener('keyup', function onKeyUp(ev) {
    if (ev.code === 'Space') {
      input.actionHeld = false;
      releaseAction();
    } else if (ev.code === 'KeyA' || ev.code === 'ArrowLeft') {
      if (input.lean < 0) input.lean = 0;
    } else if (ev.code === 'KeyD' || ev.code === 'ArrowRight') {
      if (input.lean > 0) input.lean = 0;
    }
  });
  canvas.addEventListener('mousedown', function onMouseDown() {
    if (!input.actionHeld) { input.actionHeld = true; pressAction(); }
  });
  window.addEventListener('mouseup', function onMouseUp() {
    if (input.actionHeld) { input.actionHeld = false; releaseAction(); }
  });
  document.getElementById('btn-shop').addEventListener('click', function onShopBtn() { toggleOverlay('shop'); });
  document.getElementById('btn-album').addEventListener('click', function onAlbumBtn() { toggleOverlay('album'); });
  document.getElementById('btn-sleep').addEventListener('click', sleepToNextDay);

  function fitStage() {
    var scale = Math.min(window.innerWidth / 1280, window.innerHeight / 720);
    document.getElementById('stage').style.transform = 'scale(' + scale + ')';
  }
  window.addEventListener('resize', fitStage);
  fitStage();

  refresh();
  BAGAN.ui.setHint(idleHint());
  BAGAN.ui.showBanner('Bagan & Pasang');
  window.requestAnimationFrame(frame);
};

document.addEventListener('DOMContentLoaded', BAGAN.boot);
