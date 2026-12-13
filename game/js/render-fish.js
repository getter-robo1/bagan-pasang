// render-fish.js — every species drawn from its own look parameters:
// body depth, tail shape, fin color, stripes, bands, spots, whiskers,
// plus crab, shrimp and ray silhouettes. No image assets anywhere.
'use strict';
var BAGAN = window.BAGAN || (window.BAGAN = {});

// Draws a fish centered at (x, y), nose pointing +x, `size` = body length px.
// opts: { flip, silhouette, wiggle (radians of tail sway), alpha }
BAGAN.drawFish = function drawFish(ctx, species, x, y, size, angle, opts) {
  opts = opts || {};
  var look = species.look;
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(angle || 0);
  if (opts.flip) ctx.scale(-1, 1);
  if (opts.alpha !== undefined) ctx.globalAlpha = opts.alpha;
  var sway = Math.sin(opts.wiggle || 0) * size * 0.06;
  if (look.crab) drawCrab(ctx, look, size, opts);
  else if (look.shrimp) drawShrimp(ctx, look, size, opts);
  else if (look.ray) drawRay(ctx, look, size, sway, opts);
  else drawFinFish(ctx, species, size, sway, opts);
  ctx.restore();
};

function fishColors(look, opts) {
  if (opts.silhouette) {
    return { body: 'rgba(14,54,66,0.78)', belly: 'rgba(90,140,148,0.55)', fin: 'rgba(10,42,54,0.72)' };
  }
  return look;
}

function drawFinFish(ctx, species, size, sway, opts) {
  var look = fishColors(species.look, opts);
  var L = size;
  var H = size / species.look.len; // body depth from the species ratio
  // tail fin first, behind the body
  ctx.fillStyle = look.fin;
  ctx.beginPath();
  var tailX = -L * 0.5;
  if (species.look.tail === 'fork') {
    ctx.moveTo(tailX + L * 0.06, 0);
    ctx.lineTo(tailX - L * 0.24, -H * 0.95 + sway);
    ctx.lineTo(tailX - L * 0.13, sway * 0.5);
    ctx.lineTo(tailX - L * 0.24, H * 0.95 + sway);
  } else if (species.look.tail === 'ribbon') {
    ctx.moveTo(tailX + L * 0.05, -H * 0.3);
    ctx.quadraticCurveTo(tailX - L * 0.3, sway - H * 0.2, tailX - L * 0.42, sway);
    ctx.quadraticCurveTo(tailX - L * 0.3, sway + H * 0.2, tailX + L * 0.05, H * 0.3);
  } else if (species.look.tail === 'fan') {
    ctx.moveTo(tailX + L * 0.05, 0);
    ctx.quadraticCurveTo(tailX - L * 0.3, -H * 0.9 + sway, tailX - L * 0.34, sway);
    ctx.quadraticCurveTo(tailX - L * 0.3, H * 0.9 + sway, tailX + L * 0.05, 0);
  } else { // round
    ctx.moveTo(tailX + L * 0.05, 0);
    ctx.quadraticCurveTo(tailX - L * 0.26, -H * 0.85 + sway, tailX - L * 0.3, sway);
    ctx.quadraticCurveTo(tailX - L * 0.26, H * 0.85 + sway, tailX + L * 0.05, 0);
  }
  ctx.closePath();
  ctx.fill();
  // dorsal fin
  ctx.beginPath();
  ctx.moveTo(-L * 0.18, -H * 0.42);
  ctx.quadraticCurveTo(L * 0.02, -H * 1.05, L * 0.22, -H * 0.4);
  ctx.quadraticCurveTo(0, -H * 0.55, -L * 0.18, -H * 0.42);
  ctx.fill();
  // body: pointed nose, deep belly
  var grad = ctx.createLinearGradient(0, -H * 0.6, 0, H * 0.6);
  grad.addColorStop(0, look.body);
  grad.addColorStop(0.55, look.body);
  grad.addColorStop(1, look.belly);
  ctx.fillStyle = grad;
  ctx.beginPath();
  ctx.moveTo(L * 0.52, 0);
  ctx.quadraticCurveTo(L * 0.3, -H * 0.62, -L * 0.1, -H * 0.52);
  ctx.quadraticCurveTo(-L * 0.42, -H * 0.38, -L * 0.5, 0);
  ctx.quadraticCurveTo(-L * 0.42, H * 0.38, -L * 0.1, H * 0.52);
  ctx.quadraticCurveTo(L * 0.3, H * 0.62, L * 0.52, 0);
  ctx.closePath();
  ctx.fill();
  if (!opts.silhouette) {
    ctx.save();
    ctx.clip();
    drawPattern(ctx, species, L, H, look);
    // gill curve and lateral shine
    ctx.strokeStyle = 'rgba(10,30,38,0.35)';
    ctx.lineWidth = Math.max(1.2, L * 0.012);
    ctx.beginPath();
    ctx.arc(L * 0.34, 0, H * 0.52, -1.1, 1.1);
    ctx.stroke();
    ctx.strokeStyle = 'rgba(255,255,255,0.35)';
    ctx.beginPath();
    ctx.moveTo(-L * 0.45, -H * 0.08);
    ctx.quadraticCurveTo(0, -H * 0.2, L * 0.42, -H * 0.05);
    ctx.stroke();
    ctx.restore();
  }
  // pectoral fin
  ctx.fillStyle = look.fin;
  ctx.beginPath();
  ctx.moveTo(L * 0.18, H * 0.18);
  ctx.quadraticCurveTo(L * 0.02, H * 0.75 + sway * 0.4, -L * 0.08, H * 0.55);
  ctx.quadraticCurveTo(L * 0.05, H * 0.3, L * 0.18, H * 0.18);
  ctx.fill();
  if (!opts.silhouette) {
    // eye and mouth
    ctx.fillStyle = '#10181c';
    ctx.beginPath();
    ctx.arc(L * 0.38, -H * 0.16, Math.max(1.6, L * 0.028), 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = 'rgba(255,255,255,0.85)';
    ctx.beginPath();
    ctx.arc(L * 0.39, -H * 0.2, Math.max(0.7, L * 0.01), 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = 'rgba(10,30,38,0.5)';
    ctx.lineWidth = Math.max(1, L * 0.01);
    ctx.beginPath();
    ctx.moveTo(L * 0.52, H * 0.06);
    ctx.quadraticCurveTo(L * 0.46, H * 0.14, L * 0.4, H * 0.12);
    ctx.stroke();
    if (species.look.whiskers) {
      ctx.strokeStyle = look.fin;
      ctx.lineWidth = Math.max(1, L * 0.012);
      for (var s = -1; s <= 1; s += 2) {
        ctx.beginPath();
        ctx.moveTo(L * 0.48, H * 0.05 * s);
        ctx.quadraticCurveTo(L * 0.66, H * 0.3 * s, L * 0.6, H * 0.62 * s);
        ctx.stroke();
        ctx.beginPath();
        ctx.moveTo(L * 0.46, H * 0.1 * s);
        ctx.quadraticCurveTo(L * 0.58, H * 0.42 * s, L * 0.48, H * 0.8 * s);
        ctx.stroke();
      }
    }
  }
}

function drawPattern(ctx, species, L, H, look) {
  var pattern = species.look.pattern;
  var i, x;
  if (pattern === 'stripes') {
    ctx.strokeStyle = 'rgba(12,34,46,0.55)';
    ctx.lineWidth = L * 0.03;
    for (i = 0; i < 4; i++) {
      ctx.beginPath();
      ctx.moveTo(-L * 0.35 + i * L * 0.16, -H * 0.5);
      ctx.quadraticCurveTo(-L * 0.28 + i * L * 0.16, 0, -L * 0.35 + i * L * 0.16, H * 0.5);
      ctx.stroke();
    }
  } else if (pattern === 'bands') {
    ctx.fillStyle = 'rgba(12,34,46,0.4)';
    for (i = 0; i < 5; i++) {
      x = -L * 0.4 + i * L * 0.17;
      ctx.fillRect(x, -H * 0.6, L * 0.055, H * 1.2);
    }
  } else if (pattern === 'spots') {
    ctx.fillStyle = 'rgba(255,246,220,0.75)';
    var rng = BAGAN.makeRng(species.id.length * 131 + 7);
    for (i = 0; i < 26; i++) {
      ctx.beginPath();
      ctx.arc(-L * 0.45 + rng() * L * 0.85, -H * 0.42 + rng() * H * 0.84,
        L * (0.012 + rng() * 0.02), 0, Math.PI * 2);
      ctx.fill();
    }
  } else if (pattern === 'blotches') {
    ctx.fillStyle = 'rgba(24,36,24,0.42)';
    var rng2 = BAGAN.makeRng(species.id.length * 57 + 3);
    for (i = 0; i < 12; i++) {
      ctx.beginPath();
      ctx.ellipse(-L * 0.42 + rng2() * L * 0.8, -H * 0.4 + rng2() * H * 0.8,
        L * (0.05 + rng2() * 0.07), H * (0.16 + rng2() * 0.2), rng2() * 3, 0, Math.PI * 2);
      ctx.fill();
    }
  } else if (pattern === 'shine') {
    var grad = ctx.createLinearGradient(0, -H * 0.6, 0, H * 0.2);
    grad.addColorStop(0, 'rgba(255,255,255,0.0)');
    grad.addColorStop(0.5, 'rgba(255,255,255,0.4)');
    grad.addColorStop(1, 'rgba(255,255,255,0.0)');
    ctx.fillStyle = grad;
    ctx.fillRect(-L * 0.55, -H * 0.6, L * 1.1, H * 0.85);
  }
}

function drawCrab(ctx, look, size, opts) {
  var c = fishColors(look, opts);
  var W = size, H = size * 0.62;
  ctx.strokeStyle = c.fin;
  ctx.lineWidth = size * 0.07;
  ctx.lineCap = 'round';
  for (var s = -1; s <= 1; s += 2) {
    for (var i = 0; i < 3; i++) {
      ctx.beginPath();
      ctx.moveTo(s * W * 0.32, H * (0.05 + i * 0.16));
      ctx.quadraticCurveTo(s * W * 0.62, H * (0.02 + i * 0.2), s * W * 0.7, H * (0.34 + i * 0.22));
      ctx.stroke();
    }
    // big claw
    ctx.fillStyle = c.body;
    ctx.beginPath();
    ctx.ellipse(s * W * 0.52, -H * 0.34, W * 0.17, H * 0.3, s * 0.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.beginPath();
    ctx.ellipse(s * W * 0.62, -H * 0.52, W * 0.1, H * 0.18, s * 0.9, 0, Math.PI * 2);
    ctx.fill();
  }
  var grad = ctx.createLinearGradient(0, -H * 0.5, 0, H * 0.5);
  grad.addColorStop(0, c.body);
  grad.addColorStop(1, c.belly);
  ctx.fillStyle = grad;
  ctx.beginPath();
  ctx.ellipse(0, 0, W * 0.42, H * 0.5, 0, 0, Math.PI * 2);
  ctx.fill();
  if (!opts.silhouette) {
    ctx.fillStyle = '#10181c';
    ctx.beginPath(); ctx.arc(-W * 0.1, -H * 0.42, size * 0.035, 0, Math.PI * 2); ctx.fill();
    ctx.beginPath(); ctx.arc(W * 0.1, -H * 0.42, size * 0.035, 0, Math.PI * 2); ctx.fill();
  }
}

function drawShrimp(ctx, look, size, opts) {
  var c = fishColors(look, opts);
  var L = size;
  ctx.strokeStyle = c.body;
  ctx.lineWidth = L * 0.16;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(L * 0.42, -L * 0.05);
  ctx.quadraticCurveTo(0, -L * 0.34, -L * 0.34, -L * 0.1);
  ctx.quadraticCurveTo(-L * 0.5, L * 0.08, -L * 0.42, L * 0.26);
  ctx.stroke();
  ctx.strokeStyle = c.fin;
  ctx.lineWidth = L * 0.05;
  for (var i = 0; i < 5; i++) {
    var t = i / 5;
    var x = L * 0.36 - t * L * 0.72;
    var y = -L * 0.1 - Math.sin(t * Math.PI) * L * 0.16;
    ctx.beginPath();
    ctx.moveTo(x, y - L * 0.07);
    ctx.lineTo(x - L * 0.04, y + L * 0.09);
    ctx.stroke();
  }
  // tail fan and long antennae
  ctx.fillStyle = c.fin;
  ctx.beginPath();
  ctx.moveTo(-L * 0.42, L * 0.26);
  ctx.lineTo(-L * 0.62, L * 0.12);
  ctx.lineTo(-L * 0.6, L * 0.38);
  ctx.closePath();
  ctx.fill();
  ctx.strokeStyle = c.fin;
  ctx.lineWidth = Math.max(1, L * 0.018);
  ctx.beginPath();
  ctx.moveTo(L * 0.45, -L * 0.08);
  ctx.quadraticCurveTo(L * 0.85, -L * 0.4, L * 1.0, -L * 0.15);
  ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(L * 0.45, -L * 0.02);
  ctx.quadraticCurveTo(L * 0.8, L * 0.16, L * 0.95, L * 0.3);
  ctx.stroke();
  if (!opts.silhouette) {
    ctx.fillStyle = '#10181c';
    ctx.beginPath(); ctx.arc(L * 0.4, -L * 0.14, L * 0.035, 0, Math.PI * 2); ctx.fill();
  }
}

function drawRay(ctx, look, size, sway, opts) {
  var c = fishColors(look, opts);
  var W = size, H = size * 0.52;
  var flap = Math.sin((opts.wiggle || 0) * 1.4) * H * 0.18;
  ctx.fillStyle = c.body;
  ctx.beginPath();
  ctx.moveTo(W * 0.42, 0);
  ctx.quadraticCurveTo(W * 0.05, -H * 0.95 - flap, -W * 0.34, -H * 0.55 - flap);
  ctx.quadraticCurveTo(-W * 0.2, 0, -W * 0.34, H * 0.55 + flap);
  ctx.quadraticCurveTo(W * 0.05, H * 0.95 + flap, W * 0.42, 0);
  ctx.fill();
  ctx.strokeStyle = c.fin;
  ctx.lineWidth = Math.max(1.5, size * 0.03);
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(-W * 0.3, 0);
  ctx.quadraticCurveTo(-W * 0.75, sway, -W * 1.05, sway * 1.6);
  ctx.stroke();
  if (!opts.silhouette) {
    ctx.fillStyle = 'rgba(255,246,220,0.8)';
    var rng = BAGAN.makeRng(99);
    for (var i = 0; i < 18; i++) {
      ctx.beginPath();
      ctx.arc(-W * 0.28 + rng() * W * 0.6, -H * 0.6 + rng() * H * 1.2,
        size * (0.014 + rng() * 0.02), 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.fillStyle = '#10181c';
    ctx.beginPath(); ctx.arc(W * 0.3, -H * 0.18, size * 0.03, 0, Math.PI * 2); ctx.fill();
  }
}

// A soft underwater shadow: the fish you read before it bites.
BAGAN.drawFishShadow = function drawFishShadow(ctx, species, x, y, size, angle, wiggle) {
  BAGAN.drawFish(ctx, species, x, y, size, angle,
    { silhouette: true, wiggle: wiggle, alpha: 0.85 });
};
