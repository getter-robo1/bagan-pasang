// shop-and-log.js — the logbook panels around the water: spot and time
// pickers, today's catch log with totals, the shop sheet (sell the
// basket, buy rods, baits and upgrades) and the 28-species album.
'use strict';
var BAGAN = window.BAGAN || (window.BAGAN = {});

BAGAN.actions = {}; // main.js fills these: onSpot, onTime, onBait, buys...

function el(id) { return document.getElementById(id); }
function esc(text) {
  return String(text).replace(/&/g, '&amp;').replace(/</g, '&lt;');
}

BAGAN.ui = (function makeUi() {
  var bannerTimer = null;
  var cardTimer = null;

  function refreshTopBar(state) {
    var time = BAGAN.timeById(state.time);
    var totals = BAGAN.dayTotals(state);
    el('stat-day').textContent = state.day;
    el('stat-clock').textContent = time.clock;
    el('stat-phase').textContent = time.name;
    el('stat-tide').textContent = BAGAN.TIDES[state.tideIndex].name;
    el('stat-weather').textContent = BAGAN.WEATHERS[state.weatherIndex].name;
    el('stat-coins').textContent = BAGAN.formatCoins(state.coins);
    el('stat-catches').textContent = totals.count + ' ekor · ' +
      totals.kg.toFixed(1).replace('.', ',') + ' kg';
    el('albumcount').textContent = BAGAN.albumCount(state) + '/28';
  }

  function refreshSpotPicker(state) {
    var html = '';
    for (var i = 0; i < BAGAN.SPOTS.length; i++) {
      var spot = BAGAN.SPOTS[i];
      var locked = spot.needsBoat && !state.upgrades.perahu;
      html += '<button type="button" class="spotbtn' +
        (state.spot === spot.id ? ' active' : '') + (locked ? ' locked' : '') +
        '" data-spot="' + spot.id + '"><span>' + esc(spot.name) +
        (locked ? ' 🔒' : '') + '</span><small>' + esc(spot.note.split(',')[0]) +
        '</small></button>';
    }
    el('spotlist').innerHTML = html;
    var buttons = el('spotlist').querySelectorAll('.spotbtn');
    for (var b = 0; b < buttons.length; b++) {
      buttons[b].addEventListener('click', function onSpotClick(ev) {
        BAGAN.actions.onSpot(ev.currentTarget.getAttribute('data-spot'));
      });
    }
    var spotNow = BAGAN.spotById(state.spot);
    el('spotnote').innerHTML = spotNow.blurb +
      '<br><b>' + BAGAN.TIDES[state.tideIndex].name + ':</b> ' +
      BAGAN.TIDES[state.tideIndex].note +
      '<br><b>' + BAGAN.WEATHERS[state.weatherIndex].name + ':</b> ' +
      BAGAN.WEATHERS[state.weatherIndex].note;
  }

  function refreshTimePicker(state) {
    var html = '';
    for (var i = 0; i < BAGAN.TIMES.length; i++) {
      var time = BAGAN.TIMES[i];
      html += '<button type="button" data-time="' + time.id + '"' +
        (state.time === time.id ? ' class="active"' : '') + '>' + time.name + '</button>';
    }
    el('timelist').innerHTML = html;
    var buttons = el('timelist').querySelectorAll('button');
    for (var b = 0; b < buttons.length; b++) {
      buttons[b].addEventListener('click', function onTimeClick(ev) {
        BAGAN.actions.onTime(ev.currentTarget.getAttribute('data-time'));
      });
    }
  }

  function refreshQuest(state) {
    var q = state.quest;
    var box = el('questbox');
    if (!q) { box.textContent = 'Tidak ada quest.'; return; }
    var progress = BAGAN.questProgress(state);
    var done = progress >= q.target;
    box.className = done ? 'done' : '';
    box.id = 'questbox';
    var shown = q.kind === 'weight'
      ? progress.toFixed(1).replace('.', ',') + '/' + q.target + ' kg'
      : progress + '/' + q.target;
    box.innerHTML = esc(q.label) + '<br><span class="qprog">' + shown + '</span>' +
      ' · hadiah ' + q.reward + ' koin' +
      (q.claimed ? '<br>Sudah diklaim. Kerja bagus!' :
        done ? '<br>Selesai! Hadiah masuk saat tidur.' : '');
  }

  function refreshLog(state) {
    var totals = BAGAN.dayTotals(state);
    el('daytotals').innerHTML =
      '<div class="tot"><b>' + totals.count + '</b><span>ekor</span></div>' +
      '<div class="tot"><b>' + totals.kg.toFixed(1).replace('.', ',') + '</b><span>kg</span></div>' +
      '<div class="tot gold"><b>' + BAGAN.formatCoins(totals.value) + '</b><span>koin keranjang</span></div>';
    var html = '';
    var entries = state.log.slice(-9).reverse();
    for (var i = 0; i < entries.length; i++) {
      var e = entries[i];
      html += '<li><span class="sp' + (e.rarity >= 4 ? ' rare' : '') + '">' +
        esc(e.name) + (e.rarity >= 4 ? ' ★' + e.rarity : '') + '</span>' +
        '<span class="val">' + BAGAN.formatKg(e.kg) + ' · ' + e.value + ' koin</span></li>';
    }
    if (!entries.length) html = '<li><span class="sp">Keranjang kosong</span><span class="val">lempar joranmu</span></li>';
    el('catchlog').innerHTML = html;
    var last = state.log[state.log.length - 1];
    el('lastcatch').innerHTML = last
      ? 'Terakhir: <b>' + esc(last.name) + '</b> ' + BAGAN.formatKg(last.kg) +
        ' — ' + last.value + ' koin<br>di ' + esc(BAGAN.spotById(last.spot).name) +
        ', ' + esc(BAGAN.timeById(last.time).name.toLowerCase())
      : 'Belum ada tangkapan hari ini.';
    el('albumsnippet').innerHTML = 'Album: <b>' + BAGAN.albumCount(state) +
      ' dari 28 spesies</b> terkumpul.' +
      (state.upgrades['keranjang-es'] ? '<br>Keranjang es aktif: harga jual +15%.'
        : '<br>Jual keranjang di Toko untuk koin.');
  }

  function refreshGearAndBait(state) {
    var rod = BAGAN.RODS[state.rodIndex];
    el('stat-rod').textContent = rod.name;
    el('stat-line').textContent = 'tali ' + rod.lineKg + ' kg · jangkauan ' +
      Math.round(rod.reach * 100) + '%';
    var html = '';
    for (var i = 0; i < BAGAN.BAITS.length; i++) {
      var bait = BAGAN.BAITS[i];
      var stock = bait.lure ? '∞' : (state.baitStock[bait.id] || 0);
      html += '<button type="button" class="baitbtn' +
        (state.bait === bait.id ? ' active' : '') +
        (!bait.lure && stock === 0 ? ' empty' : '') +
        '" data-bait="' + bait.id + '">' + esc(bait.name) +
        '<small>stok ' + stock + '</small></button>';
    }
    el('baitlist').innerHTML = html;
    var buttons = el('baitlist').querySelectorAll('.baitbtn');
    for (var b = 0; b < buttons.length; b++) {
      buttons[b].addEventListener('click', function onBaitClick(ev) {
        BAGAN.actions.onBait(ev.currentTarget.getAttribute('data-bait'));
      });
    }
  }

  function refreshAll(state) {
    refreshTopBar(state);
    refreshSpotPicker(state);
    refreshTimePicker(state);
    refreshQuest(state);
    refreshLog(state);
    refreshGearAndBait(state);
  }

  function setHint(html) { el('hint').innerHTML = html; }

  function setMeter(fraction, zone) {
    el('meterfill').style.width = Math.max(0, Math.min(100, fraction * 100)) + '%';
    var zoneEl = el('meterzone');
    if (zone) {
      zoneEl.style.display = 'block';
      zoneEl.style.left = (zone[0] * 100) + '%';
      zoneEl.style.width = ((zone[1] - zone[0]) * 100) + '%';
    } else {
      zoneEl.style.display = 'none';
    }
  }

  function showBanner(text) {
    var banner = el('banner');
    banner.textContent = text;
    banner.className = 'show';
    if (bannerTimer) clearTimeout(bannerTimer);
    bannerTimer = setTimeout(function hideBanner() { banner.className = ''; }, 1900);
  }

  function showCatchCard(entry) {
    var card = el('catchcard');
    var species = BAGAN.speciesById(entry.speciesId);
    card.innerHTML =
      (entry.isNewSpecies ? '<div class="cc-new">★ SPESIES BARU DI ALBUM ★</div>' : '') +
      '<div class="cc-name">' + esc(entry.name) + '</div>' +
      '<div class="cc-sub"><i>' + esc(species.latin) + '</i> · ' +
      BAGAN.rarityLabel(entry.rarity) + ' ★' + entry.rarity + '</div>' +
      '<div class="cc-sub"><b>' + BAGAN.formatKg(entry.kg) + '</b> · ' +
      entry.value + ' koin · tangkapan ke-' + (entry.countToday || '?') + ' hari ini</div>';
    card.className = 'show';
    if (cardTimer) clearTimeout(cardTimer);
    cardTimer = setTimeout(function hideCard() { card.className = ''; }, 3600);
  }

  function closeOverlay() {
    el('overlay').className = '';
    el('overlay').innerHTML = '';
  }

  function openShop(state) {
    var totals = BAGAN.dayTotals(state);
    var html = '<div class="sheet"><h2>Toko Pak Haji <span class="gloss">shop — jual hasil, beli perlengkapan</span>' +
      '<span class="closehint">ESC / T untuk tutup</span></h2>';
    html += '<div class="sellbar"><span>Keranjang hari ini: ' + totals.count +
      ' ekor · ' + totals.kg.toFixed(1).replace('.', ',') + ' kg</span>' +
      '<span><b>' + BAGAN.formatCoins(totals.value) + ' koin</b> ' +
      '<button type="button" id="shop-sell"' + (totals.count ? '' : ' disabled') +
      '>Jual semua</button></span></div>';
    html += '<div class="shopgrid">';
    for (var i = 0; i < BAGAN.RODS.length; i++) {
      var rod = BAGAN.RODS[i];
      var owned = state.ownedRods[i];
      var equipped = state.rodIndex === i;
      html += '<div class="shoprow"><span><span class="nm">' + esc(rod.name) + '</span>' +
        '<span class="ds">jangkauan ' + Math.round(rod.reach * 100) + '% · tali ' +
        rod.lineKg + ' kg — ' + esc(rod.desc) + '</span></span>' +
        '<button type="button" data-rod="' + i + '"' +
        (equipped ? ' class="owned" disabled' : '') + '>' +
        (equipped ? 'Dipakai' : owned ? 'Pakai' : rod.price + ' koin') + '</button></div>';
    }
    for (var b = 0; b < BAGAN.BAITS.length; b++) {
      var bait = BAGAN.BAITS[b];
      var stock = bait.lure ? '∞' : (state.baitStock[bait.id] || 0);
      html += '<div class="shoprow"><span><span class="nm">' + esc(bait.name) +
        '</span> <span class="ds">stok ' + stock + ' — ' + esc(bait.desc) + '</span></span>' +
        '<button type="button" data-baitbuy="' + bait.id + '"' +
        (bait.lure || state.coins < bait.price ? ' disabled' : '') + '>' +
        (bait.lure ? 'Sudah punya' : '+5 · ' + bait.price + ' koin') + '</button></div>';
    }
    for (var u = 0; u < BAGAN.UPGRADES.length; u++) {
      var up = BAGAN.UPGRADES[u];
      var has = state.upgrades[up.id];
      html += '<div class="shoprow"><span><span class="nm">' + esc(up.name) + '</span>' +
        '<span class="ds">' + esc(up.desc) + '</span></span>' +
        '<button type="button" data-upgrade="' + up.id + '"' +
        (has ? ' class="owned" disabled' : state.coins < up.price ? ' disabled' : '') + '>' +
        (has ? 'Terpasang' : up.price + ' koin') + '</button></div>';
    }
    html += '</div></div>';
    var overlay = el('overlay');
    overlay.innerHTML = html;
    overlay.className = 'open';
    el('shop-sell').addEventListener('click', function onSell() { BAGAN.actions.onSellAll(); });
    wireShopButtons(overlay);
  }

  function wireShopButtons(overlay) {
    var rodBtns = overlay.querySelectorAll('[data-rod]');
    for (var i = 0; i < rodBtns.length; i++) {
      rodBtns[i].addEventListener('click', function onRod(ev) {
        BAGAN.actions.onBuyRod(parseInt(ev.currentTarget.getAttribute('data-rod'), 10));
      });
    }
    var baitBtns = overlay.querySelectorAll('[data-baitbuy]');
    for (var b = 0; b < baitBtns.length; b++) {
      baitBtns[b].addEventListener('click', function onBaitBuy(ev) {
        BAGAN.actions.onBuyBait(ev.currentTarget.getAttribute('data-baitbuy'));
      });
    }
    var upBtns = overlay.querySelectorAll('[data-upgrade]');
    for (var u = 0; u < upBtns.length; u++) {
      upBtns[u].addEventListener('click', function onUpgrade(ev) {
        BAGAN.actions.onBuyUpgrade(ev.currentTarget.getAttribute('data-upgrade'));
      });
    }
  }

  function openAlbum(state) {
    var html = '<div class="sheet"><h2>Album Muara <span class="gloss">' +
      BAGAN.albumCount(state) + ' dari 28 spesies Nusantara</span>' +
      '<span class="closehint">ESC / B untuk tutup</span></h2><div class="albumgrid">';
    for (var i = 0; i < BAGAN.SPECIES.length; i++) {
      var sp = BAGAN.SPECIES[i];
      var rec = state.album[sp.id];
      html += '<div class="albumcell' + (rec ? '' : ' unknown') + '">' +
        '<canvas width="76" height="36" data-species="' + sp.id + '"></canvas>' +
        '<div class="an">' + (rec ? esc(sp.name) + ' ★' + sp.rarity : '??? ★' + sp.rarity) + '</div>' +
        '<div class="ab">' + (rec
          ? rec.count + '× · ' + BAGAN.formatKg(rec.bestKg)
          : 'belum dapat') + '</div></div>';
    }
    html += '</div></div>';
    var overlay = el('overlay');
    overlay.innerHTML = html;
    overlay.className = 'open';
    var canvases = overlay.querySelectorAll('canvas[data-species]');
    for (var c = 0; c < canvases.length; c++) {
      var species = BAGAN.speciesById(canvases[c].getAttribute('data-species'));
      var ctx = canvases[c].getContext('2d');
      var known = !!state.album[species.id];
      BAGAN.drawFish(ctx, species, 38, 18, species.look.crab || species.look.ray ? 40 : 56,
        0, { silhouette: !known, wiggle: 1.2 });
    }
  }

  return {
    refreshAll: refreshAll,
    setHint: setHint,
    setMeter: setMeter,
    showBanner: showBanner,
    showCatchCard: showCatchCard,
    openShop: openShop,
    openAlbum: openAlbum,
    closeOverlay: closeOverlay,
    isOverlayOpen: function isOverlayOpen() { return el('overlay').className === 'open'; }
  };
})();
