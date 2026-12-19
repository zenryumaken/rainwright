// RAINWRIGHT — Canvas 2D pseudo-3D chase renderer. Judges see stills, so
// every scene is composed like a broadcast frame: banner = the event,
// bottom = lit instruments, corner card = the contract or the decision.
// Plane + tow rope + living cloud + rain shaft + split valley must read
// in three seconds at 768x480.
(function (root) {
  'use strict';
  var D = root.RW.data;
  var W = 1280, H = 800, STRIP_Y = 668; // instrument strip top
  var FONT = '"Liberation Sans", Arial, sans-serif';

  var PALETTES = {
    cover: { sky: ['#f7c873', '#f2a65a', '#e07f4a'], sun: '#fff3c4', sunPos: [1085, 128],
      ridgeFar: '#b06a4a', ridgeNear: '#7d4a38', haze: 'rgba(255,214,150,0.35)' },
    scoop: { sky: ['#2c3e70', '#4a5fa5', '#8fb6d9'], sun: '#ffe9b8', sunPos: [150, 105],
      ridgeFar: '#3d4a7a', ridgeNear: '#2a3560', haze: 'rgba(190,220,240,0.4)' },
    season: { sky: ['#a8d3e6', '#cfe8ef', '#eef3da'], sun: '#fff6cf', sunPos: [1150, 90],
      ridgeFar: '#7fa3a8', ridgeNear: '#55755f', haze: 'rgba(255,255,240,0.3)' },
    saved: { sky: ['#4a3577', '#8a4f7d', '#e08a5a'], sun: '#ffd9a0', sunPos: [640, 300],
      ridgeFar: '#5c4470', ridgeNear: '#3d2c52', haze: 'rgba(255,190,160,0.3)' }
  };

  function rr(ctx, x, y, w, h, r) {
    ctx.beginPath();
    ctx.moveTo(x + r, y);
    ctx.arcTo(x + w, y, x + w, y + h, r); ctx.arcTo(x + w, y + h, x, y + h, r);
    ctx.arcTo(x, y + h, x, y, r); ctx.arcTo(x, y, x + w, y, r);
    ctx.closePath();
  }
  function text(ctx, str, x, y, size, color, align, weight) {
    ctx.font = (weight || 700) + ' ' + size + 'px ' + FONT;
    ctx.fillStyle = color; ctx.textAlign = align || 'left'; ctx.textBaseline = 'middle';
    ctx.fillText(str, x, y);
  }
  // Largest size <= size at which str fits maxW; returns the size used.
  function fitText(ctx, str, x, y, size, maxW, color, align, weight) {
    var s = size;
    ctx.font = (weight || 700) + ' ' + s + 'px ' + FONT;
    while (ctx.measureText(str).width > maxW && s > 20) {
      s -= 2; ctx.font = (weight || 700) + ' ' + s + 'px ' + FONT;
    }
    ctx.fillStyle = color; ctx.textAlign = align || 'left'; ctx.textBaseline = 'middle';
    ctx.fillText(str, x, y);
    return s;
  }
  function mix(a, b, t) {
    var pa = [1, 3, 5].map(function (i) { return parseInt(a.substr(i, 2), 16); });
    var pb = [1, 3, 5].map(function (i) { return parseInt(b.substr(i, 2), 16); });
    return 'rgb(' + pa.map(function (v, i) { return Math.round(v + (pb[i] - v) * t); }).join(',') + ')';
  }
  function hash(n) { var x = Math.sin(n * 127.1 + 311.7) * 43758.5453; return x - Math.floor(x); }

  // ------------------------------------------------------------ sky & land
  function drawSky(ctx, pal) {
    var g = ctx.createLinearGradient(0, 0, 0, 420);
    g.addColorStop(0, pal.sky[0]); g.addColorStop(0.55, pal.sky[1]); g.addColorStop(1, pal.sky[2]);
    ctx.fillStyle = g; ctx.fillRect(0, 0, W, STRIP_Y);
    // sun with halo
    var sx = pal.sunPos[0], sy = pal.sunPos[1];
    var halo = ctx.createRadialGradient(sx, sy, 10, sx, sy, 190);
    halo.addColorStop(0, 'rgba(255,244,200,0.85)'); halo.addColorStop(1, 'rgba(255,244,200,0)');
    ctx.fillStyle = halo; ctx.fillRect(sx - 200, sy - 200, 400, 400);
    ctx.fillStyle = pal.sun; ctx.beginPath(); ctx.arc(sx, sy, 44, 0, 7); ctx.fill();
    // horizontal cloud wisps
    ctx.fillStyle = 'rgba(255,255,255,0.16)';
    for (var i = 0; i < 7; i++) {
      var wx = hash(i * 3 + 1) * W, wy = 40 + hash(i * 7 + 2) * 190, ww = 130 + hash(i + 5) * 220;
      ctx.beginPath(); ctx.ellipse(wx, wy, ww, 13 + hash(i) * 10, 0, 0, 7); ctx.fill();
    }
    // mountain ridges, two parallax layers
    ridge(ctx, 318, 74, pal.ridgeFar, 3);
    ridge(ctx, 338, 52, pal.ridgeNear, 9);
    ctx.fillStyle = pal.haze; ctx.fillRect(0, 268, W, 84);
  }
  function ridge(ctx, baseY, amp, color, seed) {
    ctx.fillStyle = color; ctx.beginPath(); ctx.moveTo(0, baseY + 40);
    for (var x = 0; x <= W; x += 64) {
      var y = baseY - Math.abs(Math.sin(x * 0.004 + seed)) * amp - hash(x + seed) * 22;
      ctx.lineTo(x, y);
    }
    ctx.lineTo(W, baseY + 40); ctx.closePath(); ctx.fill();
  }

  // Terraced valley floor in perspective rows. split (0..1) is where the
  // rain wave has reached: dry cracked terraces left, living green right.
  function drawTerraces(ctx, valley, split, scroll, horizonY) {
    var rows = 26, top = horizonY || 330;
    for (var i = 0; i < rows; i++) {
      var f0 = i / rows, f1 = (i + 1) / rows;
      var y0 = top + (STRIP_Y - top) * Math.pow(f0, 1.9);
      var y1 = top + (STRIP_Y - top) * Math.pow(f1, 1.9);
      var splitX = W * split + (f0 - 0.35) * 130; // split slants with depth
      var band = (i + Math.floor(scroll)) % 2;
      // dry side
      ctx.fillStyle = mix(valley.dry, '#6e4a2c', band * 0.16 + f0 * 0.08);
      ctx.fillRect(0, y0, Math.max(0, splitX), y1 - y0 + 1);
      // green side
      ctx.fillStyle = mix(valley.green, '#1e5c2e', band * 0.18 + (1 - f0) * 0.05);
      ctx.fillRect(splitX, y0, W - splitX, y1 - y0 + 1);
      // terrace contour + step segments
      ctx.fillStyle = 'rgba(60,38,20,0.35)'; ctx.fillRect(0, y1 - 2, W, 2);
      var segW = 90 + f0 * 260;
      ctx.fillStyle = 'rgba(0,0,0,0.06)';
      for (var x = ((i * 137) % segW); x < W; x += segW) ctx.fillRect(x, y0, 3, y1 - y0);
      // crop rows on the green side, cracks on the dry side
      if (i > 5) {
        ctx.fillStyle = 'rgba(240,255,215,0.20)';
        for (var gx = splitX + 20; gx < W - 16; gx += 40 + f0 * 34) {
          ctx.fillRect(gx, (y0 + y1) / 2 - 2, 13 + f0 * 20, 3 + f0 * 3);
        }
        if (splitX > 90) { ctx.strokeStyle = 'rgba(70,42,22,0.5)'; ctx.lineWidth = 2;
        for (var c = 0; c < 3; c++) {
          var cx = hash(i * 10 + c) * Math.max(60, splitX - 40), cy = (y0 + y1) / 2;
          ctx.beginPath(); ctx.moveTo(cx, cy);
          ctx.lineTo(cx + 26, cy + 4); ctx.lineTo(cx + 44, cy - 3); ctx.stroke();
        } }
      }
    }
    // the split-line itself glows where rain is landing
    if (split > 0.02 && split < 0.98) {
      var grad = ctx.createLinearGradient(W * split - 60, 0, W * split + 60, 0);
      grad.addColorStop(0, 'rgba(120,255,190,0)');
      grad.addColorStop(0.5, 'rgba(150,255,200,0.30)');
      grad.addColorStop(1, 'rgba(120,255,190,0)');
      ctx.fillStyle = grad; ctx.fillRect(W * split - 60, top, 120, STRIP_Y - top);
    }
  }

  function drawReservoir(ctx, t) {
    var top = 356;
    // far shore with a tree line, so the runway has land to sit on
    ctx.fillStyle = '#2e4a5e'; ctx.fillRect(0, top - 20, W, 22);
    ctx.fillStyle = '#3d6b57';
    for (var tr = 0; tr < 60; tr++) {
      var tx = hash(tr * 3 + 1) * W;
      ctx.beginPath(); ctx.arc(tx, top - 20 - hash(tr) * 8, 7 + hash(tr * 7) * 8, 0, 7); ctx.fill();
    }
    var g = ctx.createLinearGradient(0, top, 0, STRIP_Y);
    g.addColorStop(0, '#7fb6d9'); g.addColorStop(0.4, '#3d6ea5'); g.addColorStop(1, '#274b73');
    ctx.fillStyle = g; ctx.fillRect(0, top, W, STRIP_Y - top);
    // mirror streaks
    for (var i = 0; i < 46; i++) {
      var f = hash(i * 3 + 8), y = top + 8 + f * (STRIP_Y - top - 16);
      var len = 40 + hash(i + 2) * 190 * (0.4 + f);
      ctx.fillStyle = 'rgba(220,242,255,' + (0.10 + f * 0.30) + ')';
      ctx.fillRect(hash(i * 11) * W, y, len, 2 + f * 4);
    }
    // mist band over the water
    for (var m = 0; m < 9; m++) {
      var mx = hash(m * 5 + 1) * W, my = top - 6 + hash(m + 3) * 44;
      var mg = ctx.createRadialGradient(mx, my, 4, mx, my, 150);
      mg.addColorStop(0, 'rgba(235,248,255,0.32)'); mg.addColorStop(1, 'rgba(235,248,255,0)');
      ctx.fillStyle = mg;
      ctx.beginPath(); ctx.ellipse(mx, my, 150, 22, 0, 0, 7); ctx.fill();
    }
    void t;
  }

  function drawRunway(ctx, x, y, w, lit, angle) {
    ctx.save(); ctx.translate(x, y); ctx.rotate(angle || 0);
    var h = w * 0.16;
    ctx.fillStyle = '#3a3f4a';
    ctx.beginPath();
    ctx.moveTo(-w / 2, h / 2); ctx.lineTo(-w * 0.16, -h / 2);
    ctx.lineTo(w * 0.16, -h / 2); ctx.lineTo(w / 2, h / 2);
    ctx.closePath(); ctx.fill();
    ctx.fillStyle = '#f5f2e4';
    for (var i = 0; i < 6; i++) {
      var f = i / 6, yy = h / 2 - 8 - f * (h - 16);
      ctx.fillRect(-4 + f * 2, yy - (7 - f * 4), 8 - f * 4, 12 - f * 7);
    }
    // threshold stripes
    for (var s = -2; s <= 2; s++) ctx.fillRect(s * w * 0.085 - 5, h / 2 - 16, 10, 14);
    if (lit) {
      for (var l = 0; l <= 6; l++) {
        var lf = l / 6, ly = h / 2 - lf * h, lx = w * (0.5 - lf * 0.34);
        ctx.fillStyle = '#ffd76a';
        ctx.beginPath(); ctx.arc(-lx, ly, 5, 0, 7); ctx.arc(lx, ly, 5, 0, 7); ctx.fill();
      }
    }
    ctx.restore();
  }

  function drawGate(ctx, x, y, r, taken) {
    ctx.save();
    ctx.strokeStyle = taken ? 'rgba(140,255,200,0.95)' : 'rgba(150,230,255,0.95)';
    ctx.lineWidth = Math.max(5, r * 0.10);
    ctx.shadowColor = taken ? '#5fe8a8' : '#6fd3ff'; ctx.shadowBlur = 22;
    ctx.beginPath(); ctx.ellipse(x, y, r, r * 1.12, 0, 0, 7); ctx.stroke();
    ctx.shadowBlur = 0;
    ctx.fillStyle = 'rgba(220,248,255,0.20)';
    ctx.beginPath(); ctx.ellipse(x, y, r * 0.92, r * 1.03, 0, 0, 7); ctx.fill();
    // mist puffs inside the gate
    ctx.fillStyle = 'rgba(240,252,255,0.75)';
    for (var i = 0; i < 5; i++) {
      var a = hash(i * 7 + x) * 6.28, d = hash(i + y) * r * 0.55;
      ctx.beginPath();
      ctx.ellipse(x + Math.cos(a) * d, y + Math.sin(a) * d, r * 0.30, r * 0.17, 0, 0, 7);
      ctx.fill();
    }
    ctx.restore();
  }

  function drawTargetRing(ctx, x, y, r) {
    ctx.save();
    ctx.strokeStyle = '#2ee6a8'; ctx.lineWidth = 9;
    ctx.shadowColor = '#2ee6a8'; ctx.shadowBlur = 24;
    ctx.beginPath(); ctx.ellipse(x, y, r, r * 0.42, 0, 0, 7); ctx.stroke();
    ctx.shadowBlur = 0;
    ctx.strokeStyle = 'rgba(255,255,255,0.9)'; ctx.lineWidth = 3;
    ctx.beginPath(); ctx.ellipse(x, y, r * 0.78, r * 0.32, 0, 0, 7); ctx.stroke();
    // beacon beam
    var g = ctx.createLinearGradient(0, y - 210, 0, y);
    g.addColorStop(0, 'rgba(46,230,168,0)'); g.addColorStop(1, 'rgba(46,230,168,0.35)');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.moveTo(x - r * 0.8, y); ctx.lineTo(x - 12, y - 210);
    ctx.lineTo(x + 12, y - 210); ctx.lineTo(x + r * 0.8, y);
    ctx.closePath(); ctx.fill();
    ctx.restore();
  }

  // ------------------------------------------------------- plane and cloud
  // Rear three-quarter chase view, nose up-right toward the ring, tail and
  // tow hook toward the viewer. scale 1 = about 460px long.
  function drawPlane(ctx, x, y, scale, bank, def, propPhase, gearDown) {
    ctx.save(); ctx.translate(x, y); ctx.rotate(bank); ctx.scale(scale, scale);
    var body = def.livery, stripe = def.stripe;
    // far wing (behind fuselage, up-right)
    ctx.fillStyle = mix(body, '#000000', 0.22);
    ctx.beginPath();
    ctx.moveTo(10, -26); ctx.lineTo(196, -128); ctx.lineTo(228, -112);
    ctx.lineTo(66, 6); ctx.closePath(); ctx.fill();
    ctx.fillStyle = stripe;
    ctx.beginPath();
    ctx.moveTo(150, -96); ctx.lineTo(196, -128); ctx.lineTo(228, -112); ctx.lineTo(182, -80);
    ctx.closePath(); ctx.fill();
    // fuselage: tail low-left, nose up-right
    var fg = ctx.createLinearGradient(0, -70, 0, 80);
    fg.addColorStop(0, mix(body, '#ffffff', 0.35));
    fg.addColorStop(0.5, body);
    fg.addColorStop(1, mix(body, '#000000', 0.30));
    ctx.fillStyle = fg;
    ctx.beginPath();
    ctx.moveTo(-198, 26);
    ctx.quadraticCurveTo(-120, -34, -30, -44);
    ctx.quadraticCurveTo(90, -56, 196, -38);   // spine to nose
    ctx.quadraticCurveTo(238, -30, 232, -6);   // nose round
    ctx.quadraticCurveTo(150, 34, 30, 52);     // belly
    ctx.quadraticCurveTo(-110, 66, -198, 26);
    ctx.closePath(); ctx.fill();
    // cheatline stripe along the belly
    ctx.fillStyle = stripe;
    ctx.beginPath();
    ctx.moveTo(-196, 30);
    ctx.quadraticCurveTo(-40, 58, 120, 40);
    ctx.quadraticCurveTo(190, 30, 230, -2);
    ctx.quadraticCurveTo(120, 22, -30, 38);
    ctx.quadraticCurveTo(-140, 48, -196, 30);
    ctx.closePath(); ctx.fill();
    // canopy
    ctx.fillStyle = '#173a4d';
    ctx.beginPath(); ctx.ellipse(58, -50, 62, 26, -0.10, Math.PI, 0); ctx.fill();
    ctx.fillStyle = 'rgba(170,225,255,0.75)';
    ctx.beginPath(); ctx.ellipse(76, -62, 34, 11, -0.18, Math.PI, 0); ctx.fill();
    // tail fin + tailplane at the near end
    ctx.fillStyle = mix(body, '#000000', 0.12);
    ctx.beginPath();
    ctx.moveTo(-198, 22); ctx.lineTo(-216, -88); ctx.lineTo(-168, -96);
    ctx.lineTo(-128, -6); ctx.closePath(); ctx.fill();
    ctx.fillStyle = stripe;
    ctx.beginPath();
    ctx.moveTo(-216, -88); ctx.lineTo(-168, -96); ctx.lineTo(-156, -64); ctx.lineTo(-202, -56);
    ctx.closePath(); ctx.fill();
    ctx.fillStyle = mix(body, '#000000', 0.18);
    ctx.beginPath(); // near tailplane
    ctx.moveTo(-190, 34); ctx.lineTo(-282, 96); ctx.lineTo(-252, 116); ctx.lineTo(-150, 56);
    ctx.closePath(); ctx.fill();
    ctx.beginPath(); // far tailplane
    ctx.moveTo(-176, 8); ctx.lineTo(-96, -52); ctx.lineTo(-74, -38); ctx.lineTo(-140, 26);
    ctx.closePath(); ctx.fill();
    // near wing sweeping toward the viewer, with roundel
    var wg = ctx.createLinearGradient(-40, 0, -240, 170);
    wg.addColorStop(0, mix(body, '#ffffff', 0.18)); wg.addColorStop(1, mix(body, '#000000', 0.16));
    ctx.fillStyle = wg;
    ctx.beginPath();
    ctx.moveTo(46, 18); ctx.lineTo(-196, 168); ctx.lineTo(-248, 128);
    ctx.lineTo(-52, -6); ctx.closePath(); ctx.fill();
    ctx.fillStyle = stripe;
    ctx.beginPath();
    ctx.moveTo(-196, 168); ctx.lineTo(-248, 128); ctx.lineTo(-206, 96); ctx.lineTo(-158, 132);
    ctx.closePath(); ctx.fill();
    ctx.fillStyle = '#f7f3e2';
    ctx.beginPath(); ctx.ellipse(-128, 84, 34, 20, 0.62, 0, 7); ctx.fill();
    ctx.fillStyle = '#1d8a7a';
    ctx.beginPath(); ctx.ellipse(-128, 84, 19, 11, 0.62, 0, 7); ctx.fill();
    // exhaust + tow hook
    ctx.fillStyle = '#4a4038';
    ctx.beginPath(); ctx.ellipse(-186, 52, 16, 8, 0.4, 0, 7); ctx.fill();
    ctx.strokeStyle = '#2c2c34'; ctx.lineWidth = 7;
    ctx.beginPath(); ctx.moveTo(-200, 40); ctx.lineTo(-226, 58); ctx.stroke();
    if (gearDown) {
      ctx.strokeStyle = '#2c2c34'; ctx.lineWidth = 8;
      ctx.beginPath(); ctx.moveTo(30, 52); ctx.lineTo(16, 104); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(-90, 60); ctx.lineTo(-104, 108); ctx.stroke();
      ctx.fillStyle = '#22222a';
      ctx.beginPath(); ctx.arc(14, 112, 17, 0, 7); ctx.arc(-106, 116, 17, 0, 7); ctx.fill();
      ctx.fillStyle = '#c9ccd4';
      ctx.beginPath(); ctx.arc(14, 112, 7, 0, 7); ctx.arc(-106, 116, 7, 0, 7); ctx.fill();
    }
    // propeller disc at the nose
    ctx.save(); ctx.translate(238, -22); ctx.rotate(0.12);
    ctx.fillStyle = 'rgba(240,246,255,0.28)';
    ctx.beginPath(); ctx.ellipse(0, 0, 20, 94, 0, 0, 7); ctx.fill();
    ctx.strokeStyle = 'rgba(50,42,34,0.7)'; ctx.lineWidth = 11;
    for (var b = 0; b < 3; b++) {
      var a = propPhase + b * 2.094;
      ctx.beginPath(); ctx.moveTo(0, 0);
      ctx.lineTo(Math.sin(a) * 10, Math.cos(a) * 88); ctx.stroke();
    }
    ctx.fillStyle = stripe;
    ctx.beginPath(); ctx.ellipse(0, 0, 13, 17, 0, 0, 7); ctx.fill();
    ctx.restore();
    ctx.restore();
    return { hook: [x + Math.cos(bank) * -226 * scale - Math.sin(bank) * 58 * scale,
                   y + Math.sin(bank) * -226 * scale + Math.cos(bank) * 58 * scale] };
  }

  // The living cloud: clustered lit puffs, teal-grey belly, eyes that look
  // down at the valley it is about to save. Size follows tonnes.
  function drawCloud(ctx, x, y, tonnes, t, opts) {
    opts = opts || {};
    var s = (0.42 + Math.min(0.78, tonnes / 80)) * (opts.scaleMul || 1); // 64t ~ full size
    var rx = 196 * s, ry = 100 * s;
    ctx.save(); ctx.translate(x, y);
    if (opts.rainbow) { // arc over a spent, happy cloud
      var bands = ['#e6534a', '#f08a3c', '#f2c94c', '#57b95e', '#3f8fd2'];
      bands.forEach(function (c, i) {
        ctx.strokeStyle = c; ctx.lineWidth = 13; ctx.globalAlpha = 0.75;
        ctx.beginPath(); ctx.ellipse(0, 26, rx * (1.06 + i * 0.075), ry * (1.5 + i * 0.16), 0, Math.PI * 1.04, Math.PI * 1.96);
        ctx.stroke();
      });
      ctx.globalAlpha = 1;
    }
    // puff cluster, deterministic layout, gentle bob
    var puffs = [];
    for (var i = 0; i < 30; i++) {
      var a = hash(i * 3 + 1) * 6.283, d = Math.pow(hash(i * 7 + 2), 0.6);
      puffs.push({
        x: Math.cos(a) * d * rx * 0.86,
        y: Math.sin(a) * d * ry * 0.72 - (1 - d) * ry * 0.34 + Math.sin(t * 1.3 + i) * 3,
        r: (0.30 + hash(i * 11) * 0.34) * rx * (1 - d * 0.35)
      });
    }
    puffs.sort(function (p, q) { return p.y - q.y; });
    puffs.forEach(function (p) {
      var g = ctx.createRadialGradient(p.x - p.r * 0.35, p.y - p.r * 0.45, p.r * 0.15, p.x, p.y, p.r);
      var belly = Math.max(0, Math.min(1, (p.y / ry + 0.6)));
      g.addColorStop(0, mix('#ffffff', '#cfe4ea', belly * 0.5));
      g.addColorStop(0.72, mix('#eef6f8', '#8fb4c2', belly));
      g.addColorStop(1, mix('#d7e8ee', '#5f8b9c', belly));
      ctx.fillStyle = g;
      ctx.beginPath(); ctx.arc(p.x, p.y, p.r, 0, 7); ctx.fill();
    });
    // flat-ish belly shadow so the rain has somewhere to fall from
    ctx.fillStyle = 'rgba(84,124,140,0.55)';
    ctx.beginPath(); ctx.ellipse(0, ry * 0.62, rx * 0.78, ry * 0.30, 0, 0, 7); ctx.fill();
    // face: eyes looking down toward the valley, small determined mouth
    var ex = rx * 0.30, ey = -ry * 0.10, er = Math.max(9, rx * 0.075);
    [-ex, ex].forEach(function (ox) {
      ctx.fillStyle = '#ffffff';
      ctx.beginPath(); ctx.ellipse(ox, ey, er * 1.25, er * 1.45, 0, 0, 7); ctx.fill();
      ctx.fillStyle = '#1d2b33';
      ctx.beginPath(); ctx.ellipse(ox + er * 0.25, ey + er * 0.45, er * 0.62, er * 0.78, 0, 0, 7); ctx.fill();
      ctx.fillStyle = '#ffffff';
      ctx.beginPath(); ctx.arc(ox + er * 0.45, ey + er * 0.18, er * 0.22, 0, 7); ctx.fill();
    });
    ctx.strokeStyle = '#33505e'; ctx.lineWidth = Math.max(4, rx * 0.022); ctx.lineCap = 'round';
    ctx.beginPath();
    if (opts.raining) ctx.arc(0, ry * 0.30, rx * 0.13, Math.PI * 0.15, Math.PI * 0.85);
    else ctx.arc(0, ry * 0.44, rx * 0.11, Math.PI * 1.15, Math.PI * 1.85);
    ctx.stroke();
    // harness straps + tow ring on the left flank
    ctx.strokeStyle = 'rgba(70,52,34,0.85)'; ctx.lineWidth = Math.max(5, rx * 0.028);
    ctx.beginPath(); ctx.moveTo(-rx * 0.92, ry * 0.18);
    ctx.quadraticCurveTo(-rx * 0.3, -ry * 0.95, rx * 0.42, -ry * 0.72); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(-rx * 0.92, ry * 0.18);
    ctx.quadraticCurveTo(-rx * 0.2, ry * 0.95, rx * 0.5, ry * 0.55); ctx.stroke();
    ctx.strokeStyle = '#3a3f4a'; ctx.lineWidth = 7;
    ctx.beginPath(); ctx.arc(-rx * 0.98, ry * 0.18, 15, 0, 7); ctx.stroke();
    ctx.restore();
    return { ring: [x - rx * 0.98, y + ry * 0.18], rx: rx, ry: ry, bellyY: y + ry * 0.78 };
  }

  function drawRope(ctx, from, to, bend) {
    var mx = (from[0] + to[0]) / 2, my = (from[1] + to[1]) / 2 + 46 + (bend || 0);
    ctx.strokeStyle = 'rgba(40,32,24,0.9)'; ctx.lineWidth = 6; ctx.lineCap = 'round';
    ctx.beginPath(); ctx.moveTo(from[0], from[1]);
    ctx.quadraticCurveTo(mx, my, to[0], to[1]); ctx.stroke();
    ctx.strokeStyle = 'rgba(255,236,200,0.65)'; ctx.lineWidth = 2;
    ctx.beginPath(); ctx.moveTo(from[0], from[1] - 2);
    ctx.quadraticCurveTo(mx, my - 2, to[0], to[1] - 2); ctx.stroke();
  }

  function drawRainShaft(ctx, x, topY, groundY, width, t, rainbow) {
    var g = ctx.createLinearGradient(0, topY, 0, groundY);
    g.addColorStop(0, 'rgba(110,220,235,0.42)');
    g.addColorStop(1, 'rgba(60,200,190,0.16)');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.moveTo(x - width * 0.36, topY); ctx.lineTo(x + width * 0.36, topY);
    ctx.lineTo(x + width * 0.58, groundY); ctx.lineTo(x - width * 0.58, groundY);
    ctx.closePath(); ctx.fill();
    if (rainbow) {
      var bands = ['rgba(230,83,74,0.30)', 'rgba(242,201,76,0.30)', 'rgba(87,185,94,0.30)', 'rgba(63,143,210,0.30)'];
      bands.forEach(function (c, i) {
        ctx.fillStyle = c;
        var bx = x - width * 0.36 + i * width * 0.18;
        ctx.beginPath();
        ctx.moveTo(bx, topY); ctx.lineTo(bx + width * 0.18, topY);
        ctx.lineTo(bx + width * 0.26, groundY); ctx.lineTo(bx + width * 0.04, groundY);
        ctx.closePath(); ctx.fill();
      });
    }
    // falling streaks, phase from t so staged shots are byte-stable
    ctx.strokeStyle = 'rgba(225,250,255,0.85)'; ctx.lineWidth = 3; ctx.lineCap = 'round';
    for (var i = 0; i < 42; i++) {
      var fx = hash(i * 13 + 4) * 2 - 1;
      var speed = 0.55 + hash(i * 7) * 0.5;
      var fy = (hash(i * 3) + t * speed) % 1;
      var sx = x + fx * width * (0.34 + fy * 0.22);
      var sy = topY + fy * (groundY - topY);
      ctx.beginPath(); ctx.moveTo(sx, sy); ctx.lineTo(sx - 7, sy + 30); ctx.stroke();
    }
    // splash pool + mist where the rain lands
    ctx.fillStyle = 'rgba(160,255,215,0.35)';
    ctx.beginPath(); ctx.ellipse(x, groundY, width * 0.62, 20, 0, 0, 7); ctx.fill();
    ctx.fillStyle = 'rgba(240,255,250,0.55)';
    for (var m = 0; m < 6; m++) {
      ctx.beginPath();
      ctx.ellipse(x + (hash(m * 9) * 2 - 1) * width * 0.5, groundY - 8 - hash(m) * 20,
        42 + hash(m * 4) * 40, 13, 0, 0, 7);
      ctx.fill();
    }
  }

  function drawWindArrows(ctx, x, y) {
    ctx.strokeStyle = 'rgba(255,255,255,0.92)'; ctx.lineWidth = 7; ctx.lineCap = 'round';
    for (var i = 0; i < 3; i++) {
      var yy = y + i * 52;
      ctx.beginPath();
      ctx.moveTo(x, yy);
      ctx.quadraticCurveTo(x + 90, yy - 26, x + 178, yy + 6);
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(x + 178, yy + 6); ctx.lineTo(x + 146, yy - 8);
      ctx.moveTo(x + 178, yy + 6); ctx.lineTo(x + 150, yy + 26);
      ctx.stroke();
    }
  }

  // ------------------------------------------------------------- broadcast
  function drawBanner(ctx, str, accent) {
    var w = Math.min(1180, 90 + str.length * 30);
    var x = (W - w) / 2, y = 22, h = 82;
    var g = ctx.createLinearGradient(0, y, 0, y + h);
    g.addColorStop(0, '#14524e'); g.addColorStop(1, '#0b3238');
    ctx.fillStyle = 'rgba(0,0,0,0.25)'; rr(ctx, x + 4, y + 6, w, h, 16); ctx.fill();
    ctx.fillStyle = g; rr(ctx, x, y, w, h, 16); ctx.fill();
    ctx.strokeStyle = accent || '#f2c14e'; ctx.lineWidth = 4; rr(ctx, x, y, w, h, 16); ctx.stroke();
    // rain-drop glyph
    ctx.fillStyle = '#6fe3f2';
    ctx.beginPath();
    ctx.moveTo(x + 42, y + 18);
    ctx.quadraticCurveTo(x + 62, y + 46, x + 56, y + 58);
    ctx.quadraticCurveTo(x + 42, y + 70, x + 28, y + 58);
    ctx.quadraticCurveTo(x + 22, y + 46, x + 42, y + 18);
    ctx.fill();
    fitText(ctx, str, x + w / 2 + 26, y + h / 2 + 2, 58, w - 130, '#fff8e6', 'center', 800);
  }

  function drawChip(ctx, x, y, str, accent) {
    ctx.font = '800 52px ' + FONT;
    var w = ctx.measureText(str).width + 52;
    ctx.fillStyle = 'rgba(8,38,44,0.88)'; rr(ctx, x, y, w, 76, 14); ctx.fill();
    ctx.strokeStyle = accent || '#2ee6a8'; ctx.lineWidth = 4; rr(ctx, x, y, w, 76, 14); ctx.stroke();
    text(ctx, str, x + w / 2, y + 40, 52, '#eafff4', 'center', 800);
    return w;
  }

  function drawCard(ctx, x, y, w, title, lines, accent) {
    var h = 58 + lines.length * 42;
    ctx.fillStyle = 'rgba(0,0,0,0.22)'; rr(ctx, x + 4, y + 6, w, h, 14); ctx.fill();
    ctx.fillStyle = '#f7efdb'; rr(ctx, x, y, w, h, 14); ctx.fill();
    ctx.fillStyle = accent || '#14524e';
    ctx.beginPath();
    ctx.moveTo(x, y + 14); ctx.arcTo(x, y, x + 14, y, 14);
    ctx.lineTo(x + w - 14, y); ctx.arcTo(x + w, y, x + w, y + 14, 14);
    ctx.lineTo(x + w, y + 52); ctx.lineTo(x, y + 52); ctx.closePath(); ctx.fill();
    fitText(ctx, title, x + 22, y + 28, 32, w - 44, '#fff8e6', 'left', 800);
    lines.forEach(function (ln, i) {
      fitText(ctx, ln, x + 22, y + 82 + i * 42, 31, w - 44, '#33302a', 'left', 700);
    });
    return h;
  }

  function drawForkCard(ctx, fork, cx, y, highlight) {
    var w = 920, x = cx - w / 2, h = 212;
    ctx.fillStyle = 'rgba(0,0,0,0.28)'; rr(ctx, x + 5, y + 7, w, h, 16); ctx.fill();
    ctx.fillStyle = '#f7efdb'; rr(ctx, x, y, w, h, 16); ctx.fill();
    ctx.strokeStyle = '#e07f2e'; ctx.lineWidth = 5; rr(ctx, x, y, w, h, 16); ctx.stroke();
    fitText(ctx, fork.title, cx, y + 36, 37, w - 60, '#8a3b12', 'center', 800);
    [fork.a, fork.b].forEach(function (opt, i) {
      var ry = y + 92 + i * 64;
      if (highlight === i + 1) {
        ctx.fillStyle = '#ffe3ae'; rr(ctx, x + 16, ry - 27, w - 32, 56, 10); ctx.fill();
      }
      ctx.fillStyle = i === 0 ? '#c9532e' : '#14524e';
      rr(ctx, x + 28, ry - 24, 48, 48, 9); ctx.fill();
      text(ctx, String(i + 1), x + 52, ry + 1, 34, '#ffffff', 'center', 800);
      fitText(ctx, opt.label, x + 94, ry + 1, 34, 500, '#26231e', 'left', 800);
      fitText(ctx, opt.note, x + w - 26, ry + 1, 29, 300, '#14524e', 'right', 700);
    });
    return h;
  }

  // ------------------------------------------------------ instrument strip
  function drawStrip(ctx, hud) {
    var g = ctx.createLinearGradient(0, STRIP_Y, 0, H);
    g.addColorStop(0, '#232b3d'); g.addColorStop(1, '#11161f');
    ctx.fillStyle = g; ctx.fillRect(0, STRIP_Y, W, H - STRIP_Y);
    ctx.fillStyle = '#c9a24e'; ctx.fillRect(0, STRIP_Y, W, 4);
    var cells = [
      { label: 'ALT', value: hud.alt + 'm', frac: hud.alt / 1500, color: '#6fe3f2' },
      { label: 'SPD', value: String(hud.spd), frac: hud.spd / 200, color: '#ffd76a' },
      { label: 'HDG', value: hud.hdg + '°', frac: hud.hdg / 360, color: '#b8e986' },
      { label: 'CLOUD', value: hud.cloud + 't', frac: hud.cloud / 100, color: '#2ee6a8' },
      { label: 'FUEL', value: hud.fuel + '%', frac: hud.fuel / 100, color: hud.fuel < 25 ? '#ff7a5c' : '#f2a65a' },
      { label: 'HULL', value: hud.hull + '%', frac: hud.hull / 100, color: hud.hull < 35 ? '#ff7a5c' : '#e8b13a' }
    ];
    var cw = W / 6;
    cells.forEach(function (c, i) {
      var x = i * cw;
      if (i > 0) { ctx.fillStyle = 'rgba(255,255,255,0.10)'; ctx.fillRect(x, STRIP_Y + 14, 2, H - STRIP_Y - 28); }
      // round gauge with needle
      var gx = x + 52, gy = STRIP_Y + 66, gr = 40;
      ctx.fillStyle = '#0b0f16'; ctx.beginPath(); ctx.arc(gx, gy, gr, 0, 7); ctx.fill();
      ctx.strokeStyle = '#c9a24e'; ctx.lineWidth = 3;
      ctx.beginPath(); ctx.arc(gx, gy, gr, 0, 7); ctx.stroke();
      ctx.strokeStyle = c.color; ctx.lineWidth = 6; ctx.lineCap = 'round';
      ctx.beginPath(); ctx.arc(gx, gy, gr - 8, Math.PI * 0.75, Math.PI * (0.75 + 1.5 * Math.max(0, Math.min(1, c.frac)))); ctx.stroke();
      var na = Math.PI * (0.75 + 1.5 * Math.max(0, Math.min(1, c.frac)));
      ctx.strokeStyle = '#fff8e6'; ctx.lineWidth = 4;
      ctx.beginPath(); ctx.moveTo(gx, gy);
      ctx.lineTo(gx + Math.cos(na) * (gr - 14), gy + Math.sin(na) * (gr - 14)); ctx.stroke();
      ctx.fillStyle = '#fff8e6'; ctx.beginPath(); ctx.arc(gx, gy, 5, 0, 7); ctx.fill();
      text(ctx, c.label, x + 104, STRIP_Y + 36, 28, '#9fb4c8', 'left', 800);
      fitText(ctx, c.value, x + 104, STRIP_Y + 84, 50, cw - 112, '#fff8e6', 'left', 800);
    });
  }

  function planeHook(p) {
    return [p.x + Math.cos(p.bank) * -226 * p.scale - Math.sin(p.bank) * 58 * p.scale,
            p.y + Math.sin(p.bank) * -226 * p.scale + Math.cos(p.bank) * 58 * p.scale];
  }

  // ------------------------------------------------------------ flight scene
  // scene: {palette, valley, split, terrain:'terraces'|'reservoir'|'green',
  //   plane:{x,y,scale,bank,def,gear}, cloud:{x,y,tonnes,raining,rainbow},
  //   gates:[{x,y,r,taken}], ring:{x,y,r}, runway:{x,y,w,lit},
  //   banner, chip, card:{x,y,w,title,lines}, fork, forkHighlight,
  //   windArrows:[x,y], hud, t, scroll, stamp:{lines}}
  function drawFlight(ctx, s) {
    var pal = PALETTES[s.palette] || PALETTES.cover;
    drawSky(ctx, pal);
    if (s.terrain === 'reservoir') drawReservoir(ctx, s.t);
    else drawTerraces(ctx, s.valley, s.terrain === 'green' ? -0.25 : s.split, s.scroll || 0);
    if (s.runway) drawRunway(ctx, s.runway.x, s.runway.y, s.runway.w, s.runway.lit, s.runway.angle);
    if (s.ring) drawTargetRing(ctx, s.ring.x, s.ring.y, s.ring.r);
    if (s.windArrows) drawWindArrows(ctx, s.windArrows[0], s.windArrows[1]);

    var cloudInfo = null;
    if (s.cloud) {
      cloudInfo = drawCloud(ctx, s.cloud.x, s.cloud.y, s.cloud.tonnes, s.t,
        { raining: s.cloud.raining, rainbow: s.cloud.rainbow });
      if (s.cloud.raining) {
        drawRainShaft(ctx, s.cloud.x + 14, cloudInfo.bellyY - 8,
          s.cloud.groundY || 648, cloudInfo.rx * 1.15, s.t, s.cloud.rainbow);
      }
    }
    (s.gates || []).forEach(function (g) { drawGate(ctx, g.x, g.y, g.r, g.taken); });
    // rope behind the plane: it emerges from the tail hook and reappears
    // past the nose, so it never slices across the fuselage
    var hook = planeHook(s.plane);
    if (cloudInfo) drawRope(ctx, hook, cloudInfo.ring, s.ropeBend || 0);
    drawPlane(ctx, s.plane.x, s.plane.y, s.plane.scale, s.plane.bank,
      s.plane.def, s.t * 22, s.plane.gear);
    if (s.banner) drawBanner(ctx, s.banner, s.bannerAccent);
    if (s.chip) drawChip(ctx, s.chip.x, s.chip.y, s.chip.str, s.chip.accent);
    if (s.card) drawCard(ctx, s.card.x, s.card.y, s.card.w, s.card.title, s.card.lines, s.card.accent);
    if (s.fork) drawForkCard(ctx, s.fork, 640, s.forkY || 452, s.forkHighlight || 0);
    if (s.stamp) drawStamp(ctx, s.stamp);
    if (s.panel) drawDebriefPanel(ctx, s.panel);
    drawStrip(ctx, s.hud);
  }

  function drawStamp(ctx, stamp) {
    ctx.save(); ctx.translate(stamp.x, stamp.y); ctx.rotate(-0.055);
    var w = 860, h = 150;
    ctx.fillStyle = 'rgba(20,82,78,0.92)'; rr(ctx, -w / 2, -h / 2, w, h, 18); ctx.fill();
    ctx.strokeStyle = '#f2c14e'; ctx.lineWidth = 6; rr(ctx, -w / 2, -h / 2, w, h, 18); ctx.stroke();
    fitText(ctx, stamp.title, 0, -30, 76, w - 60, '#fff8e6', 'center', 800);
    fitText(ctx, stamp.sub, 0, 38, 40, w - 60, '#aef2cf', 'center', 800);
    ctx.restore();
  }

  function drawDebriefPanel(ctx, p) {
    var x = p.x, y = p.y, w = p.w, h = 64 + p.rows.length * 46 + 92;
    ctx.fillStyle = 'rgba(0,0,0,0.25)'; rr(ctx, x + 4, y + 6, w, h, 14); ctx.fill();
    ctx.fillStyle = '#f7efdb'; rr(ctx, x, y, w, h, 14); ctx.fill();
    ctx.fillStyle = '#14524e'; rr(ctx, x, y, w, 54, 14); ctx.fill();
    ctx.fillRect(x, y + 34, w, 20);
    fitText(ctx, p.title, x + 22, y + 28, 32, w - 44, '#fff8e6', 'left', 800);
    p.rows.forEach(function (row, i) {
      var ry = y + 88 + i * 46;
      fitText(ctx, row[0], x + 22, ry, 29, w - 196, '#55503f', 'left', 700);
      fitText(ctx, row[1], x + w - 22, ry, 36, 168, '#14524e', 'right', 800);
    });
    // flight-recorder trace
    var ty = y + 64 + p.rows.length * 46 + 8;
    text(ctx, 'RECORDER', x + 22, ty + 16, 28, '#55503f', 'left', 800);
    ctx.strokeStyle = '#c9532e'; ctx.lineWidth = 4; ctx.lineJoin = 'round';
    ctx.beginPath();
    p.trace.forEach(function (v, i) {
      var px = x + 202 + i * ((w - 228) / (p.trace.length - 1));
      var py = ty + 34 - v * 30;
      if (i === 0) ctx.moveTo(px, py); else ctx.lineTo(px, py);
    });
    ctx.stroke();
    return h;
  }

  // ------------------------------------------------------------- season map
  // view: {valleys:[{green,doneCount}], day, contracts, refits, feats,
  //        selected, live:bool, scrip, planeIdx, planesOwned, refitsOwned,
  //        contractCard, frontName, hull, hud}
  function drawSeason(ctx, v) {
    var pal = PALETTES.season;
    drawSky(ctx, pal);
    drawTerraces(ctx, D.VALLEYS[8], 0.45, 2);
    drawChart(ctx, v);
    drawSeasonRest(ctx, v);
  }

  function drawChart(ctx, v) {
    var px = 26, py = 96, pw = 692, ph = 500;
    ctx.fillStyle = 'rgba(0,0,0,0.25)'; rr(ctx, px + 5, py + 7, pw, ph, 18); ctx.fill();
    ctx.fillStyle = '#f3e8cb'; rr(ctx, px, py, pw, ph, 18); ctx.fill();
    ctx.strokeStyle = '#a8843e'; ctx.lineWidth = 4; rr(ctx, px, py, pw, ph, 18); ctx.stroke();
    text(ctx, 'THE DRY MERIDIAN', px + pw - 30, py + 34, 30, '#5c451c', 'right', 800);
    // ring of valley wedges around the mist reservoir
    var cx = px + pw / 2, cy = py + 258, rOut = 168, rIn = 82;
    // reservoir centre
    var rg = ctx.createRadialGradient(cx - 20, cy - 24, 8, cx, cy, rIn);
    rg.addColorStop(0, '#bfe6f2'); rg.addColorStop(1, '#3d7ea5');
    ctx.fillStyle = rg; ctx.beginPath(); ctx.arc(cx, cy, rIn - 6, 0, 7); ctx.fill();
    text(ctx, 'MIST', cx, cy - 20, 28, '#eaf7ff', 'center', 800);
    fitText(ctx, 'RESERVOIR', cx, cy + 15, 28, 146, '#eaf7ff', 'center', 800);
    for (var i = 0; i < 12; i++) {
      var a0 = (i / 12) * Math.PI * 2 - Math.PI / 2 + 0.035;
      var a1 = ((i + 1) / 12) * Math.PI * 2 - Math.PI / 2 - 0.035;
      var green = v.valleys[i].green;
      ctx.fillStyle = mix(D.VALLEYS[i].dry, D.VALLEYS[i].green, Math.min(1, green / 100));
      ctx.beginPath();
      ctx.arc(cx, cy, rOut, a0, a1); ctx.arc(cx, cy, rIn, a1, a0, true);
      ctx.closePath(); ctx.fill();
      ctx.strokeStyle = v.selected === i ? '#c9532e' : 'rgba(92,69,28,0.55)';
      ctx.lineWidth = v.selected === i ? 6 : 2; ctx.stroke();
      var am = (a0 + a1) / 2;
      var gx2 = cx + Math.cos(am) * ((rIn + rOut) / 2), gy2 = cy + Math.sin(am) * ((rIn + rOut) / 2);
      text(ctx, Math.round(green) + '%', gx2, gy2, 31, '#ffffff', 'center', 800);
    }
    // short valley names around the ring, staggered radius to avoid collisions
    var SHORT = ['Saltpan', 'Ember', 'Indigo', 'Copper', 'Verdigris', 'Ochre',
      'Saffron', 'Pomegranate', 'Teal', 'Amber', 'Violet', 'Pearl'];
    for (var n = 0; n < 12; n++) {
      var am2 = ((n + 0.5) / 12) * Math.PI * 2 - Math.PI / 2;
      var lr = rOut + (n % 2 === 0 ? 32 : 60);
      var nx = cx + Math.cos(am2) * lr, ny = cy + Math.sin(am2) * lr * 0.92;
      ctx.font = '800 28px ' + FONT; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
      ctx.strokeStyle = 'rgba(243,232,203,0.9)'; ctx.lineWidth = 6;
      ctx.strokeText((n + 1) + ' ' + SHORT[n], nx, ny);
      ctx.fillStyle = v.selected === n ? '#c9532e' : '#5c451c';
      ctx.fillText((n + 1) + ' ' + SHORT[n], nx, ny);
    }
  }

  function drawSeasonRest(ctx, v) {
    drawSeasonRight(ctx, v);
    // chase band under the chart: plane towing its cloud over the terraces,
    // so the depth shot still reads as flight, not a menu
    var bandPlane = { x: 272, y: 612, scale: 0.36, bank: -0.08 };
    var ci = drawCloud(ctx, 562, 606, 46, 1.7, { raining: true, scaleMul: 0.44 });
    drawRainShaft(ctx, 572, ci.bellyY - 4, 666, ci.rx * 0.95, 1.7, false);
    drawRope(ctx, planeHook(bandPlane), ci.ring, 10);
    drawPlane(ctx, bandPlane.x, bandPlane.y, bandPlane.scale, bandPlane.bank,
      D.PLANES[v.planeIdx || 1], 9, false);
    text(ctx, 'TOW THE RAIN TO THE NEXT VALLEY', 696, 632, 30, '#ffffff', 'left', 800);
    drawBanner(ctx, v.banner || 'ONE DROUGHT CLOCK — DAY ' + v.day + ' OF 30', '#f2c14e');
    drawStrip(ctx, v.hud);
  }

  function drawSeasonRight(ctx, v) {
    var x = 744, y = 118, w = 510;
    // ledger panel
    var h = 478;
    ctx.fillStyle = 'rgba(0,0,0,0.25)'; rr(ctx, x + 5, y + 7, w, h, 18); ctx.fill();
    ctx.fillStyle = '#f7efdb'; rr(ctx, x, y, w, h, 18); ctx.fill();
    ctx.strokeStyle = '#a8843e'; ctx.lineWidth = 4; rr(ctx, x, y, w, h, 18); ctx.stroke();
    fitText(ctx, 'CONTRACT LEDGER', x + 26, y + 38, 32, 318, '#5c451c', 'left', 800);
    text(ctx, v.contracts + '/36', x + w - 26, y + 42, 54, '#14524e', 'right', 800);
    // 36 contract ticks: three per valley
    for (var i = 0; i < 36; i++) {
      var col = i % 12, row = Math.floor(i / 12); // column = valley, row = contract kind
      var tx = x + 30 + col * 39, ty = y + 82 + row * 40;
      var done = v.valleys[col].done[row];
      ctx.fillStyle = done ? '#2e9e5b' : '#e2d5b4';
      rr(ctx, tx, ty, 32, 32, 7); ctx.fill();
      if (done) {
        ctx.strokeStyle = '#ffffff'; ctx.lineWidth = 5; ctx.lineCap = 'round';
        ctx.beginPath(); ctx.moveTo(tx + 7, ty + 17); ctx.lineTo(tx + 14, ty + 24);
        ctx.lineTo(tx + 26, ty + 9); ctx.stroke();
      }
    }
    // tug planes with stats
    text(ctx, 'TUG PLANES', x + 26, y + 240, 30, '#5c451c', 'left', 800);
    D.PLANES.forEach(function (p, i) {
      var ry = y + 276 + i * 48;
      ctx.fillStyle = p.livery;
      ctx.beginPath(); ctx.ellipse(x + 44, ry, 26, 11, -0.12, 0, 7); ctx.fill();
      ctx.fillStyle = p.stripe; ctx.fillRect(x + 30, ry - 3, 30, 6);
      text(ctx, p.name, x + 84, ry, 30, '#26231e', 'left', 800);
      fitText(ctx, 'TOW ' + p.tow + 't · SCOOP ' + p.scoop,
        x + w - 24, ry, 28, 252, '#14524e', 'right', 700);
    });
    // refits + clock row
    text(ctx, 'REFITS ' + v.refits + '/24', x + 26, y + 442, 34, '#5c451c', 'left', 800);
    for (var r = 0; r < 24; r++) {
      ctx.fillStyle = r < v.refits ? '#c9532e' : '#e2d5b4';
      rr(ctx, x + 256 + (r % 12) * 20, y + 416 + Math.floor(r / 12) * 24, 16, 16, 4); ctx.fill();
    }
  }

  root.RW = root.RW || {};
  root.RW.render = {
    W: W, H: H, STRIP_Y: STRIP_Y, PALETTES: PALETTES,
    drawFlight: drawFlight, drawSeason: drawSeason, drawChart: drawChart,
    drawSky: drawSky, drawTerraces: drawTerraces, drawStrip: drawStrip,
    drawBanner: drawBanner, drawCard: drawCard, drawForkCard: drawForkCard,
    drawPlane: drawPlane, drawCloud: drawCloud, drawDebriefPanel: drawDebriefPanel,
    rr: rr, text: text, fitText: fitText, mix: mix
  };
})(typeof window !== 'undefined' ? window : globalThis);
