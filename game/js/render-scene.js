// render-scene.js — paints the muara: mega-mendung cloud bands, the spot
// backdrop (mangrove, pier, tambak, river, reef, open sea), living water,
// and the fisherman on his bamboo bagan with a bending rod and lantern.
'use strict';
var BAGAN = window.BAGAN || (window.BAGAN = {});

BAGAN.SCENE = {
  width: 736, height: 528, horizon: 294,
  deckY: 368, fisherX: 148, handX: 196, handY: 306
};

BAGAN.waterTopY = function waterTopY(state) {
  return BAGAN.SCENE.horizon - BAGAN.TIDES[state.tideIndex].level;
};

// view: { state, t, rodAngle, rodBend, bobber, lineEnd, tension,
//         shadows, splashes, showZones, hookedFish, basketCount }
BAGAN.paintScene = function paintScene(ctx, view) {
  var state = view.state;
  var time = BAGAN.timeById(state.time);
  var spot = BAGAN.spotById(state.spot);
  paintSky(ctx, time, view.t);
  paintBackdrop(ctx, spot.backdrop, time, view.t);
  paintWater(ctx, state, time, view.t);
  if (view.showZones) paintCastZones(ctx, state);
  var i;
  for (i = 0; i < view.shadows.length; i++) {
    var sh = view.shadows[i];
    BAGAN.drawFishShadow(ctx, sh.species, sh.x, sh.y, sh.size, sh.angle, view.t * 6 + sh.phase);
  }
  paintSurfaceSparkle(ctx, state, time, view.t);
  if (view.bobber) paintBobberAndRipples(ctx, view);
  paintBaganAndFisherman(ctx, view);
  if (view.landed) paintLandedRipples(ctx, view);
  if (view.lineEnd) paintFishingLine(ctx, view);
  if (view.hookedFish) {
    var hf = view.hookedFish;
    BAGAN.drawFish(ctx, hf.species, hf.x, hf.y, hf.size, hf.angle,
      { flip: hf.flip, wiggle: view.t * 14 });
  }
  if (view.landed) paintLandedTag(ctx, view);
  for (i = 0; i < view.splashes.length; i++) paintSplash(ctx, view.splashes[i]);
  if (BAGAN.WEATHERS[state.weatherIndex].rain > 0) {
    paintRain(ctx, BAGAN.WEATHERS[state.weatherIndex].rain, view.t);
  }
  paintVignette(ctx, time);
};

function paintSky(ctx, time, t) {
  var W = BAGAN.SCENE.width, H = BAGAN.SCENE.horizon + 30;
  var grad = ctx.createLinearGradient(0, 0, 0, H);
  grad.addColorStop(0, time.sky[0]);
  grad.addColorStop(0.62, time.sky[1]);
  grad.addColorStop(1, time.sky[2]);
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, W, H);
  // sun or moon, low and large at fajar and senja
  var sunX = W * 0.68;
  var sunY = 40 + time.sunY * (BAGAN.SCENE.horizon - 70);
  var glow = ctx.createRadialGradient(sunX, sunY, 8, sunX, sunY, 150);
  glow.addColorStop(0, time.moon ? 'rgba(232,238,242,0.5)' : 'rgba(255,190,100,0.75)');
  glow.addColorStop(1, 'rgba(255,190,100,0)');
  ctx.fillStyle = glow;
  ctx.fillRect(sunX - 160, sunY - 160, 320, 320);
  ctx.fillStyle = time.sun;
  ctx.beginPath();
  ctx.arc(sunX, sunY, time.moon ? 24 : 34, 0, Math.PI * 2);
  ctx.fill();
  if (time.moon) {
    ctx.fillStyle = time.sky[0];
    ctx.beginPath();
    ctx.arc(sunX + 12, sunY - 6, 20, 0, Math.PI * 2);
    ctx.fill();
    paintStars(ctx, t);
  }
  paintMegaMendung(ctx, time, t);
  paintBirds(ctx, time, t);
}

function paintStars(ctx, t) {
  var rng = BAGAN.makeRng(4242);
  ctx.fillStyle = 'rgba(255,250,230,0.85)';
  for (var i = 0; i < 70; i++) {
    var x = rng() * BAGAN.SCENE.width;
    var y = rng() * 190;
    var tw = 0.5 + 0.5 * Math.sin(t * 2 + i * 1.7);
    ctx.globalAlpha = 0.35 + 0.6 * tw;
    ctx.fillRect(x, y, 2, 2);
  }
  ctx.globalAlpha = 1;
}

// Batik mega-mendung: scalloped cloud bands stacked across the sky.
function paintMegaMendung(ctx, time, t) {
  var bands = [
    { y: 26, r: 46, shade: 0.30 }, { y: 58, r: 58, shade: 0.22 },
    { y: 96, r: 70, shade: 0.15 }, { y: 140, r: 84, shade: 0.09 }
  ];
  for (var b = 0; b < bands.length; b++) {
    var band = bands[b];
    var drift = Math.sin(t * 0.05 + b) * 8;
    ctx.fillStyle = time.moon
      ? 'rgba(16,42,66,' + (band.shade + 0.25) + ')'
      : 'rgba(24,52,84,' + band.shade + ')';
    ctx.beginPath();
    var step = band.r * 1.15;
    for (var x = -band.r + drift; x < BAGAN.SCENE.width + band.r; x += step) {
      ctx.arc(x, band.y, band.r, Math.PI * 0.95, Math.PI * 2.05);
    }
    ctx.lineTo(BAGAN.SCENE.width + band.r, band.y + band.r * 0.55);
    ctx.lineTo(-band.r, band.y + band.r * 0.55);
    ctx.closePath();
    ctx.fill();
    // pale rim under each scallop, like batik outline
    ctx.strokeStyle = time.moon ? 'rgba(160,190,210,0.18)' : 'rgba(255,220,170,0.28)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    for (var x2 = -band.r + drift; x2 < BAGAN.SCENE.width + band.r; x2 += step) {
      ctx.arc(x2, band.y, band.r * 0.82, Math.PI * 0.15, Math.PI * 0.85);
    }
    ctx.stroke();
  }
}

function paintBirds(ctx, time, t) {
  if (time.moon) return;
  ctx.strokeStyle = 'rgba(20,40,54,0.7)';
  ctx.lineWidth = 2;
  ctx.lineCap = 'round';
  for (var i = 0; i < 5; i++) {
    var x = ((t * 14 + i * 170) % (BAGAN.SCENE.width + 120)) - 60;
    var y = 66 + i * 17 + Math.sin(t * 1.3 + i * 2) * 5;
    var flap = Math.sin(t * 7 + i * 2.4) * 4;
    ctx.beginPath();
    ctx.moveTo(x - 9, y + flap);
    ctx.quadraticCurveTo(x - 3, y - 3, x, y);
    ctx.quadraticCurveTo(x + 3, y - 3, x + 9, y + flap);
    ctx.stroke();
  }
}

function silhouetteColor(time, depth) {
  // depth 0 = far ridge, 1 = near bank
  var base = time.moon ? [10, 30, 46] : [26, 64, 78];
  var near = time.moon ? [5, 18, 28] : [13, 44, 54];
  var r = Math.round(base[0] + (near[0] - base[0]) * depth);
  var g = Math.round(base[1] + (near[1] - base[1]) * depth);
  var b = Math.round(base[2] + (near[2] - base[2]) * depth);
  return 'rgb(' + r + ',' + g + ',' + b + ')';
}

function paintBackdrop(ctx, kind, time, t) {
  var W = BAGAN.SCENE.width, horizon = BAGAN.SCENE.horizon;
  // far volcano ridge on every spot: the muara sits under a mountain
  ctx.fillStyle = silhouetteColor(time, 0);
  ctx.globalAlpha = 0.55;
  ctx.beginPath();
  ctx.moveTo(0, horizon);
  ctx.lineTo(W * 0.3, horizon - 96);
  ctx.lineTo(W * 0.42, horizon - 128);
  ctx.lineTo(W * 0.56, horizon - 92);
  ctx.lineTo(W * 0.78, horizon - 40);
  ctx.lineTo(W, horizon - 26);
  ctx.lineTo(W, horizon);
  ctx.closePath();
  ctx.fill();
  ctx.globalAlpha = 1;
  if (kind === 'mangrove') paintMangroveBank(ctx, time);
  else if (kind === 'pier') paintOldPier(ctx, time);
  else if (kind === 'pond') paintTambakDikes(ctx, time);
  else if (kind === 'river') paintRiverBanks(ctx, time, t);
  else if (kind === 'reef') paintReefRocks(ctx, time);
  else paintOpenSea(ctx, time, t);
}

function mangroveTree(ctx, x, baseY, h, color) {
  ctx.strokeStyle = color;
  ctx.lineCap = 'round';
  ctx.lineWidth = h * 0.05;
  ctx.beginPath();
  ctx.moveTo(x, baseY);
  ctx.quadraticCurveTo(x + h * 0.06, baseY - h * 0.55, x, baseY - h * 0.8);
  ctx.stroke();
  // stilt roots
  ctx.lineWidth = h * 0.028;
  for (var i = -2; i <= 2; i++) {
    ctx.beginPath();
    ctx.moveTo(x, baseY - h * 0.34);
    ctx.quadraticCurveTo(x + i * h * 0.16, baseY - h * 0.16, x + i * h * 0.24, baseY + 6);
    ctx.stroke();
  }
  // canopy: wide flattened layers, wider than tall, like real bakau
  ctx.fillStyle = color;
  var blobs = [[0, -0.94, 0.52], [-0.38, -0.8, 0.4], [0.38, -0.82, 0.42],
    [-0.16, -1.08, 0.38], [0.2, -1.1, 0.34], [0, -0.74, 0.44]];
  for (var b = 0; b < blobs.length; b++) {
    ctx.beginPath();
    ctx.ellipse(x + blobs[b][0] * h, baseY + blobs[b][1] * h,
      blobs[b][2] * h, blobs[b][2] * h * 0.42, 0, 0, Math.PI * 2);
    ctx.fill();
  }
  // branch fingers into the canopy
  ctx.strokeStyle = color;
  ctx.lineWidth = h * 0.032;
  for (var br = -1; br <= 1; br++) {
    ctx.beginPath();
    ctx.moveTo(x, baseY - h * 0.72);
    ctx.quadraticCurveTo(x + br * h * 0.22, baseY - h * 0.86, x + br * h * 0.4, baseY - h * 0.92);
    ctx.stroke();
  }
}

function paintMangroveBank(ctx, time) {
  var horizon = BAGAN.SCENE.horizon;
  ctx.fillStyle = silhouetteColor(time, 0.75);
  ctx.beginPath();
  ctx.moveTo(430, horizon + 8);
  ctx.quadraticCurveTo(600, horizon - 26, 736, horizon - 12);
  ctx.lineTo(736, horizon + 16);
  ctx.lineTo(430, horizon + 16);
  ctx.closePath();
  ctx.fill();
  var near = silhouetteColor(time, 1);
  mangroveTree(ctx, 560, horizon + 4, 128, near);
  mangroveTree(ctx, 648, horizon + 8, 162, near);
  mangroveTree(ctx, 722, horizon + 6, 118, near);
  mangroveTree(ctx, 478, horizon + 2, 84, silhouetteColor(time, 0.85));
}

function paintOldPier(ctx, time) {
  var horizon = BAGAN.SCENE.horizon;
  var color = silhouetteColor(time, 0.95);
  ctx.fillStyle = color;
  // deck planks running to the right
  ctx.fillRect(452, horizon - 58, 284, 10);
  ctx.fillRect(452, horizon - 44, 284, 5);
  for (var i = 0; i < 6; i++) {
    var x = 468 + i * 50;
    ctx.fillRect(x, horizon - 58, 9, 96);
    ctx.fillRect(x - 3, horizon - 92, 15, 36); // bollard stubs
  }
  // a moored perahu hull under the pier
  ctx.beginPath();
  ctx.moveTo(520, horizon + 22);
  ctx.quadraticCurveTo(600, horizon + 44, 700, horizon + 20);
  ctx.lineTo(684, horizon + 4);
  ctx.lineTo(538, horizon + 6);
  ctx.closePath();
  ctx.fill();
  ctx.fillRect(604, horizon - 34, 5, 42); // mast
}

function paintTambakDikes(ctx, time) {
  var horizon = BAGAN.SCENE.horizon;
  ctx.fillStyle = silhouetteColor(time, 0.8);
  // stepped dike lines across the back of the pond
  for (var i = 0; i < 3; i++) {
    var y = horizon - 8 - i * 20;
    ctx.beginPath();
    ctx.moveTo(300 + i * 60, y + 14);
    ctx.lineTo(736, y - 6);
    ctx.lineTo(736, y + 6);
    ctx.lineTo(320 + i * 60, y + 24);
    ctx.closePath();
    ctx.fill();
  }
  // gubuk hut and a palm on the far dike
  var near = silhouetteColor(time, 1);
  ctx.fillStyle = near;
  ctx.fillRect(618, horizon - 74, 54, 34);
  ctx.beginPath();
  ctx.moveTo(606, horizon - 74);
  ctx.lineTo(645, horizon - 104);
  ctx.lineTo(684, horizon - 74);
  ctx.closePath();
  ctx.fill();
  ctx.strokeStyle = near;
  ctx.lineWidth = 6;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(540, horizon - 34);
  ctx.quadraticCurveTo(548, horizon - 92, 566, horizon - 124);
  ctx.stroke();
  ctx.lineWidth = 4;
  for (var f = 0; f < 6; f++) {
    var a = -0.4 - f * 0.42;
    ctx.beginPath();
    ctx.moveTo(566, horizon - 124);
    ctx.quadraticCurveTo(566 + Math.cos(a) * 34, horizon - 124 + Math.sin(a) * 22 - 8,
      566 + Math.cos(a) * 56, horizon - 124 + Math.sin(a) * 34 + 14);
    ctx.stroke();
  }
}

function paintRiverBanks(ctx, time, t) {
  var horizon = BAGAN.SCENE.horizon;
  var near = silhouetteColor(time, 1);
  // dense tree wall on the far bank
  ctx.fillStyle = silhouetteColor(time, 0.85);
  ctx.beginPath();
  ctx.moveTo(330, horizon + 6);
  for (var x = 330; x <= 736; x += 34) {
    ctx.arc(x + 17, horizon - 34 - ((x * 7) % 26), 30, Math.PI, 0);
  }
  ctx.lineTo(736, horizon + 10);
  ctx.lineTo(330, horizon + 10);
  ctx.closePath();
  ctx.fill();
  // trunks and hanging vines
  ctx.strokeStyle = near;
  ctx.lineCap = 'round';
  for (var i = 0; i < 5; i++) {
    var tx = 420 + i * 74;
    ctx.lineWidth = 8;
    ctx.beginPath();
    ctx.moveTo(tx, horizon + 8);
    ctx.lineTo(tx + 4, horizon - 66);
    ctx.stroke();
    ctx.lineWidth = 2.5;
    var sway = Math.sin(t * 0.8 + i * 2) * 5;
    ctx.beginPath();
    ctx.moveTo(tx + 22, horizon - 74);
    ctx.quadraticCurveTo(tx + 26 + sway, horizon - 34, tx + 20 + sway * 1.6, horizon - 4);
    ctx.stroke();
  }
}

function paintReefRocks(ctx, time) {
  var horizon = BAGAN.SCENE.horizon;
  var near = silhouetteColor(time, 0.95);
  ctx.fillStyle = near;
  var rocks = [[500, 34, 90], [600, 52, 130], [700, 30, 96], [428, 20, 56]];
  for (var i = 0; i < rocks.length; i++) {
    var rx = rocks[i][0], rh = rocks[i][1], rw = rocks[i][2];
    ctx.beginPath();
    ctx.moveTo(rx - rw / 2, horizon + 10);
    ctx.quadraticCurveTo(rx - rw * 0.3, horizon - rh, rx, horizon - rh - 8);
    ctx.quadraticCurveTo(rx + rw * 0.34, horizon - rh * 0.8, rx + rw / 2, horizon + 10);
    ctx.closePath();
    ctx.fill();
  }
  // small island with palms far right
  ctx.fillStyle = silhouetteColor(time, 0.6);
  ctx.beginPath();
  ctx.ellipse(676, horizon - 2, 86, 16, 0, Math.PI, 0);
  ctx.fill();
}

function paintOpenSea(ctx, time, t) {
  var horizon = BAGAN.SCENE.horizon;
  // distant island chain
  ctx.fillStyle = silhouetteColor(time, 0.45);
  ctx.beginPath();
  ctx.moveTo(430, horizon);
  ctx.quadraticCurveTo(540, horizon - 44, 640, horizon - 18);
  ctx.quadraticCurveTo(700, horizon - 30, 736, horizon - 12);
  ctx.lineTo(736, horizon);
  ctx.closePath();
  ctx.fill();
  // another perahu far off, sail up
  var bx = 560 + Math.sin(t * 0.22) * 16;
  var by = horizon + 6 + Math.sin(t * 1.4) * 2;
  ctx.fillStyle = silhouetteColor(time, 0.9);
  ctx.beginPath();
  ctx.moveTo(bx - 34, by);
  ctx.quadraticCurveTo(bx, by + 12, bx + 38, by - 2);
  ctx.lineTo(bx + 28, by - 10);
  ctx.lineTo(bx - 24, by - 9);
  ctx.closePath();
  ctx.fill();
  ctx.beginPath();
  ctx.moveTo(bx, by - 10);
  ctx.lineTo(bx + 4, by - 58);
  ctx.lineTo(bx + 30, by - 12);
  ctx.closePath();
  ctx.fillStyle = time.moon ? 'rgba(200,214,222,0.8)' : 'rgba(244,234,210,0.92)';
  ctx.fill();
}

function paintWater(ctx, state, time, t) {
  var W = BAGAN.SCENE.width, H = BAGAN.SCENE.height;
  var top = BAGAN.waterTopY(state);
  var grad = ctx.createLinearGradient(0, top, 0, H);
  grad.addColorStop(0, time.water[0]);
  grad.addColorStop(1, time.water[1]);
  ctx.fillStyle = grad;
  ctx.fillRect(0, top, W, H - top);
  // god-rays slanting into the water and a muddy bottom shelf
  ctx.save();
  ctx.globalAlpha = time.moon ? 0.05 : 0.1;
  ctx.fillStyle = '#ffe9bb';
  for (var ray = 0; ray < 5; ray++) {
    var rx = 300 + ray * 95 + Math.sin(t * 0.4 + ray) * 12;
    ctx.beginPath();
    ctx.moveTo(rx, top);
    ctx.lineTo(rx + 34, top);
    ctx.lineTo(rx - 46, H);
    ctx.lineTo(rx - 96, H);
    ctx.closePath();
    ctx.fill();
  }
  ctx.restore();
  ctx.fillStyle = time.moon ? 'rgba(10,26,30,0.85)' : 'rgba(16,44,44,0.75)';
  ctx.beginPath();
  ctx.moveTo(0, H);
  ctx.quadraticCurveTo(220, H - 34, 430, H - 22);
  ctx.quadraticCurveTo(610, H - 40, W, H - 26);
  ctx.lineTo(W, H);
  ctx.closePath();
  ctx.fill();
  // sun / moon reflection column
  var sunX = W * 0.68;
  ctx.save();
  ctx.globalAlpha = time.moon ? 0.3 : 0.42;
  ctx.fillStyle = time.moon ? '#cfe0ea' : '#ffc478';
  var rng = BAGAN.makeRng(777);
  for (var i = 0; i < 42; i++) {
    var yy = top + 8 + rng() * (H - top - 30);
    var spread = 14 + (yy - top) * 0.32;
    var xx = sunX + (rng() - 0.5) * spread * 2 + Math.sin(t * 2 + i) * 4;
    var len = 12 + rng() * 34 * (0.4 + (yy - top) / (H - top));
    ctx.fillRect(xx - len / 2, yy, len, 2.4);
  }
  ctx.restore();
  // moving wave strokes, denser near the surface
  ctx.strokeStyle = 'rgba(220,240,238,0.28)';
  ctx.lineWidth = 2;
  ctx.lineCap = 'round';
  var weather = BAGAN.WEATHERS[state.weatherIndex];
  var amp = 2 + weather.wind * 3;
  for (var row = 0; row < 9; row++) {
    var y = top + 16 + row * 26;
    ctx.globalAlpha = 0.5 - row * 0.045;
    for (var s = 0; s < 7; s++) {
      var x = ((s * 128 + row * 47 + t * (16 + weather.wind * 22)) % (W + 90)) - 45;
      ctx.beginPath();
      ctx.moveTo(x, y + Math.sin(t * 2.2 + s + row) * amp * 0.4);
      ctx.quadraticCurveTo(x + 16, y - amp, x + 34, y);
      ctx.stroke();
    }
  }
  ctx.globalAlpha = 1;
  // bright waterline
  ctx.fillStyle = 'rgba(255,240,210,0.5)';
  ctx.fillRect(0, top, W, 2);
}

function paintCastZones(ctx, state) {
  var top = BAGAN.waterTopY(state);
  var zones = [
    { x: 350, label: 'dekat · dangkal' },
    { x: 500, label: 'sedang' },
    { x: 645, label: 'jauh · dalam' }
  ];
  ctx.font = '600 13px "Segoe UI", Arial, sans-serif';
  ctx.textAlign = 'center';
  for (var i = 0; i < zones.length; i++) {
    ctx.strokeStyle = 'rgba(255,246,220,0.4)';
    ctx.lineWidth = 2;
    ctx.setLineDash([7, 7]);
    ctx.beginPath();
    ctx.ellipse(zones[i].x, top + 34, 62, 13, 0, 0, Math.PI * 2);
    ctx.stroke();
    ctx.setLineDash([]);
    ctx.fillStyle = 'rgba(255,246,220,0.85)';
    ctx.fillText(zones[i].label, zones[i].x, top + 62);
  }
}

function paintSurfaceSparkle(ctx, state, time, t) {
  var top = BAGAN.waterTopY(state);
  ctx.fillStyle = 'rgba(255,255,255,0.5)';
  var rng = BAGAN.makeRng(31337);
  for (var i = 0; i < 26; i++) {
    var x = rng() * BAGAN.SCENE.width;
    var y = top + 6 + rng() * 90;
    var tw = 0.4 + 0.6 * Math.abs(Math.sin(t * 2.6 + i * 2.1));
    ctx.globalAlpha = tw * (time.moon ? 0.35 : 0.6);
    ctx.fillRect(x, y, 7, 1.8);
  }
  ctx.globalAlpha = 1;
}

function paintBobberAndRipples(ctx, view) {
  var b = view.bobber;
  var t = view.t;
  // expanding ripples around the bobber
  for (var i = 0; i < 3; i++) {
    var phase = ((t * 0.55 + i / 3) % 1);
    ctx.strokeStyle = 'rgba(235,248,246,' + (0.55 * (1 - phase)).toFixed(3) + ')';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.ellipse(b.x, b.y + 3, 8 + phase * 44, 2.5 + phase * 10, 0, 0, Math.PI * 2);
    ctx.stroke();
  }
  // red-white bobber, dipping by view.bobber.dip
  var dip = b.dip || 0;
  ctx.save();
  ctx.translate(b.x, b.y + dip);
  ctx.rotate(Math.sin(t * 2.4) * 0.14 + (b.tilt || 0));
  ctx.fillStyle = '#c0452f';
  ctx.beginPath();
  ctx.arc(0, 0, 8, Math.PI, 0);
  ctx.fill();
  ctx.fillStyle = '#f7f2e2';
  ctx.beginPath();
  ctx.arc(0, 0, 8, 0, Math.PI);
  ctx.fill();
  ctx.fillStyle = '#8f3524';
  ctx.fillRect(-1.6, -17, 3.2, 10);
  ctx.fillStyle = '#f6c453';
  ctx.beginPath();
  ctx.arc(0, -18, 3.4, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
  if (b.alert) {
    // the bite reads in the frame: big exclamation over the splash
    ctx.font = '700 44px Georgia, serif';
    ctx.textAlign = 'center';
    ctx.fillStyle = '#fff3cf';
    ctx.strokeStyle = 'rgba(120,40,20,0.9)';
    ctx.lineWidth = 5;
    ctx.strokeText('!', b.x, b.y - 34);
    ctx.fillText('!', b.x, b.y - 34);
  }
}

// The bamboo platform, the fisherman in his caping, the basket of
// today's catch, and the petromaks lantern when the light is low.
function paintBaganAndFisherman(ctx, view) {
  var S = BAGAN.SCENE;
  var state = view.state;
  var time = BAGAN.timeById(state.time);
  var t = view.t;
  var deckY = S.deckY;
  // stilts into the water
  ctx.strokeStyle = '#4a3a26';
  ctx.lineWidth = 9;
  ctx.lineCap = 'round';
  var stilts = [36, 104, 178, 238];
  for (var i = 0; i < stilts.length; i++) {
    ctx.beginPath();
    ctx.moveTo(stilts[i], deckY);
    ctx.lineTo(stilts[i] - 8, S.height - 6);
    ctx.stroke();
  }
  ctx.lineWidth = 5;
  ctx.beginPath();
  ctx.moveTo(30, deckY + 62); ctx.lineTo(244, deckY + 40);
  ctx.moveTo(30, deckY + 40); ctx.lineTo(244, deckY + 66);
  ctx.stroke();
  // bamboo deck slats
  for (var x = 8; x < 262; x += 17) {
    ctx.fillStyle = (x / 17) % 2 ? '#a8824f' : '#96743f';
    ctx.fillRect(x, deckY, 15, 11);
  }
  ctx.fillStyle = '#6d5327';
  ctx.fillRect(4, deckY + 11, 262, 6);
  // lantern post with petromaks
  ctx.strokeStyle = '#4a3a26';
  ctx.lineWidth = 6;
  ctx.beginPath();
  ctx.moveTo(52, deckY);
  ctx.lineTo(52, deckY - 128);
  ctx.lineTo(86, deckY - 128);
  ctx.stroke();
  var lampOn = state.time === 'malam' || state.time === 'senja' || state.time === 'fajar';
  if (lampOn) {
    var flicker = 0.9 + Math.sin(t * 11) * 0.05 + Math.sin(t * 23) * 0.04;
    var glow = ctx.createRadialGradient(86, deckY - 106, 4, 86, deckY - 106, 120 * flicker);
    glow.addColorStop(0, 'rgba(255,196,96,0.55)');
    glow.addColorStop(1, 'rgba(255,196,96,0)');
    ctx.fillStyle = glow;
    ctx.fillRect(86 - 130, deckY - 236, 260, 260);
  }
  ctx.fillStyle = '#2c3e46';
  ctx.fillRect(76, deckY - 124, 20, 7);
  ctx.fillStyle = lampOn ? '#ffd98a' : '#9db8b4';
  ctx.beginPath();
  ctx.ellipse(86, deckY - 106, 9, 12, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#2c3e46';
  ctx.fillRect(78, deckY - 96, 16, 6);
  // basket with today's fish tails poking out
  paintCatchBasket(ctx, 76, deckY, view.basketCount);
  // fisherman: seated, caping hat, teal shirt, sarong
  var fx = S.fisherX, fy = deckY;
  var lean = view.lean || 0;
  ctx.save();
  ctx.translate(fx, fy);
  ctx.rotate(lean);
  // crossed legs in sarong
  ctx.fillStyle = '#7a3b4a';
  ctx.beginPath();
  ctx.ellipse(4, -8, 40, 15, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#93505f';
  ctx.beginPath();
  ctx.ellipse(-8, -12, 26, 11, -0.3, 0, Math.PI * 2);
  ctx.fill();
  // torso
  ctx.fillStyle = '#17616e';
  ctx.beginPath();
  ctx.moveTo(-17, -14);
  ctx.quadraticCurveTo(-20, -58, -8, -74);
  ctx.lineTo(16, -74);
  ctx.quadraticCurveTo(26, -50, 22, -14);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = 'rgba(246,196,83,0.85)';
  ctx.fillRect(-18, -30, 42, 5); // sash stripe
  // head and caping
  ctx.fillStyle = '#b57a4e';
  ctx.beginPath();
  ctx.arc(5, -86, 13, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#d9b878';
  ctx.beginPath();
  ctx.moveTo(-30, -92);
  ctx.quadraticCurveTo(5, -122, 42, -92);
  ctx.quadraticCurveTo(5, -82, -30, -92);
  ctx.fill();
  ctx.strokeStyle = 'rgba(109,83,39,0.6)';
  ctx.lineWidth = 1.6;
  ctx.beginPath();
  ctx.moveTo(-30, -92);
  ctx.quadraticCurveTo(5, -82, 42, -92);
  ctx.stroke();
  // arms reaching to the rod grip
  ctx.strokeStyle = '#b57a4e';
  ctx.lineWidth = 10;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(14, -66);
  ctx.quadraticCurveTo(34, -54, 48, -62);
  ctx.stroke();
  ctx.strokeStyle = '#17616e';
  ctx.lineWidth = 12;
  ctx.beginPath();
  ctx.moveTo(10, -68);
  ctx.quadraticCurveTo(24, -62, 34, -60);
  ctx.stroke();
  ctx.restore();
  paintRod(ctx, view);
}

function paintCatchBasket(ctx, x, deckY, count) {
  ctx.fillStyle = '#8a6a38';
  ctx.beginPath();
  ctx.moveTo(x - 26, deckY - 30);
  ctx.lineTo(x + 26, deckY - 30);
  ctx.lineTo(x + 19, deckY);
  ctx.lineTo(x - 19, deckY);
  ctx.closePath();
  ctx.fill();
  ctx.strokeStyle = 'rgba(74,58,38,0.7)';
  ctx.lineWidth = 2;
  for (var i = 0; i < 3; i++) {
    ctx.beginPath();
    ctx.moveTo(x - 24 + i * 2, deckY - 22 + i * 8);
    ctx.lineTo(x + 24 - i * 2, deckY - 22 + i * 8);
    ctx.stroke();
  }
  // fish tails above the rim, one per fish in the basket (capped)
  var tails = Math.min(count || 0, 6);
  for (var f = 0; f < tails; f++) {
    var tx = x - 18 + f * 7.5;
    ctx.fillStyle = f % 2 ? '#7e97a3' : '#a8c4c9';
    ctx.beginPath();
    ctx.moveTo(tx, deckY - 28);
    ctx.lineTo(tx - 5, deckY - 44 - (f % 3) * 3);
    ctx.lineTo(tx + 2, deckY - 38);
    ctx.lineTo(tx + 7, deckY - 45 - (f % 2) * 4);
    ctx.closePath();
    ctx.fill();
  }
}

// Rod from the hands, bending with tension; tip position is returned
// through view.rodTip so the line can start exactly there.
function paintRod(ctx, view) {
  var S = BAGAN.SCENE;
  var angle = view.rodAngle; // radians, 0 = horizontal right, negative = up
  var bend = view.rodBend || 0;
  var len = 235;
  var hx = S.handX, hy = S.handY;
  var tipX = hx + Math.cos(angle) * len;
  var tipY = hy + Math.sin(angle) * len + bend * 58;
  var midX = hx + Math.cos(angle) * len * 0.55;
  var midY = hy + Math.sin(angle) * len * 0.55 + bend * 36;
  ctx.strokeStyle = '#5d4429';
  ctx.lineWidth = 6;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(hx - Math.cos(angle) * 34, hy - Math.sin(angle) * 34);
  ctx.quadraticCurveTo(midX, midY, tipX, tipY);
  ctx.stroke();
  ctx.strokeStyle = '#8a6a38';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(hx, hy);
  ctx.quadraticCurveTo(midX, midY, tipX, tipY);
  ctx.stroke();
  // reel drum at the grip
  ctx.fillStyle = '#2c3e46';
  ctx.beginPath();
  ctx.arc(hx + 8, hy + 13, 10, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#c9a24a';
  ctx.beginPath();
  ctx.arc(hx + 8, hy + 13, 4.5, 0, Math.PI * 2);
  ctx.fill();
  view.rodTip = { x: tipX, y: tipY };
}

function paintFishingLine(ctx, view) {
  var tip = view.rodTip;
  if (!tip) return;
  var end = view.lineEnd;
  var tension = view.tension || 0;
  // slack line sags; a fighting fish pulls it straight and bright
  var sag = (1 - Math.min(1, tension)) * 54;
  var midX = (tip.x + end.x) / 2;
  var midY = (tip.y + end.y) / 2 + sag;
  // dark under-stroke first so the bright line reads against sky and water
  ctx.lineCap = 'round';
  ctx.strokeStyle = 'rgba(16,32,38,0.55)';
  ctx.lineWidth = tension > 0.4 ? 4.6 : 3.4;
  ctx.beginPath();
  ctx.moveTo(tip.x, tip.y);
  ctx.quadraticCurveTo(midX, midY, end.x, end.y);
  ctx.stroke();
  ctx.strokeStyle = tension > 0.75 ? 'rgba(255,244,205,1)' : 'rgba(244,250,246,0.92)';
  ctx.lineWidth = tension > 0.4 ? 2.7 : 1.9;
  ctx.beginPath();
  ctx.moveTo(tip.x, tip.y);
  ctx.quadraticCurveTo(midX, midY, end.x, end.y);
  ctx.stroke();
  // the hook itself, right at the fish's mouth
  ctx.strokeStyle = 'rgba(255,244,205,0.95)';
  ctx.lineWidth = 2.2;
  ctx.beginPath();
  ctx.arc(end.x, end.y + 3, 4.5, Math.PI * 0.9, Math.PI * 2.15);
  ctx.stroke();
}

// Landing moment: expanding ripples and foam where the tail breaks the
// surface, plus water dripping off the hauled-up fish.
function paintLandedRipples(ctx, view) {
  var L = view.landed;
  var t = view.t;
  for (var i = 0; i < 3; i++) {
    var phase = ((t * 0.7 + i / 3) % 1);
    ctx.strokeStyle = 'rgba(240,250,246,' + (0.75 * (1 - phase)).toFixed(3) + ')';
    ctx.lineWidth = 2.6;
    ctx.beginPath();
    ctx.ellipse(L.rippleX, L.rippleY, 16 + phase * 86, 4 + phase * 20,
      0, 0, Math.PI * 2);
    ctx.stroke();
  }
  // foam flecks around the thrashing tail
  ctx.fillStyle = 'rgba(246,252,248,0.9)';
  for (var f = 0; f < 9; f++) {
    var fx = L.rippleX + Math.sin(f * 2.39) * (18 + (f % 4) * 13);
    var fy = L.rippleY + Math.cos(f * 1.71) * 5 - Math.abs(Math.sin(t * 5 + f)) * 7;
    ctx.beginPath();
    ctx.ellipse(fx, fy, 5.5 - (f % 3), 2.2, 0, 0, Math.PI * 2);
    ctx.fill();
  }
  // drips falling from the fish back into the water
  ctx.fillStyle = 'rgba(226,246,248,0.85)';
  for (var d = 0; d < 7; d++) {
    var fall = ((t * 110 + d * 29) % 52);
    ctx.globalAlpha = Math.max(0, 0.9 - fall / 60);
    ctx.beginPath();
    ctx.ellipse(L.dropX + Math.sin(d * 2.1) * 26, L.dropY + fall,
      1.9, 3.4, 0, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.globalAlpha = 1;
}

// Weight tag beside the landed fish: what the line is holding, in kg.
function paintLandedTag(ctx, view) {
  var L = view.landed;
  ctx.font = '700 16px "Segoe UI", Arial, sans-serif';
  var w = ctx.measureText(L.tagText).width + 26;
  var x = Math.min(L.tagX, BAGAN.SCENE.width - w / 2 - 8);
  ctx.fillStyle = 'rgba(18,38,44,0.82)';
  ctx.strokeStyle = 'rgba(246,196,83,0.9)';
  ctx.lineWidth = 1.6;
  ctx.beginPath();
  if (ctx.roundRect) ctx.roundRect(x - w / 2, L.tagY - 16, w, 32, 9);
  else ctx.rect(x - w / 2, L.tagY - 16, w, 32);
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = '#ffe9b8';
  ctx.textAlign = 'center';
  ctx.fillText(L.tagText, x, L.tagY + 6);
}

function paintSplash(ctx, splash) {
  var age = splash.age;
  ctx.fillStyle = 'rgba(240,250,248,0.9)';
  for (var i = 0; i < splash.drops.length; i++) {
    var d = splash.drops[i];
    var x = splash.x + d.vx * age;
    var y = splash.y + d.vy * age + 340 * age * age;
    if (y > splash.y + 6) continue;
    ctx.globalAlpha = Math.max(0, 1 - age * 1.5);
    ctx.beginPath();
    ctx.arc(x, y, d.r, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.globalAlpha = 1;
  ctx.strokeStyle = 'rgba(235,248,246,' + Math.max(0, 0.7 - age).toFixed(3) + ')';
  ctx.lineWidth = 2.5;
  ctx.beginPath();
  ctx.ellipse(splash.x, splash.y + 3, 10 + age * 90, 3 + age * 22, 0, 0, Math.PI * 2);
  ctx.stroke();
}

function paintRain(ctx, amount, t) {
  ctx.strokeStyle = 'rgba(210,232,238,0.5)';
  ctx.lineWidth = 1.6;
  ctx.lineCap = 'round';
  var rng = BAGAN.makeRng(2024);
  var drops = Math.floor(90 * amount);
  for (var i = 0; i < drops; i++) {
    var x = (rng() * 900 + t * 130) % (BAGAN.SCENE.width + 60) - 30;
    var y = (rng() * 700 + t * 620) % BAGAN.SCENE.height;
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.lineTo(x - 5, y + 15);
    ctx.stroke();
  }
}

function paintVignette(ctx, time) {
  var grad = ctx.createRadialGradient(368, 250, 300, 368, 264, 560);
  grad.addColorStop(0, 'rgba(0,0,0,0)');
  grad.addColorStop(1, time.moon ? 'rgba(2,10,18,0.5)' : 'rgba(6,24,32,0.28)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, BAGAN.SCENE.width, BAGAN.SCENE.height);
}
