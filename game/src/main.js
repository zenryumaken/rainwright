// RAINWRIGHT — screens, input, staged screenshot scenes, save game.
// Core loop: season map -> pick contract -> take off -> scoop mist gates ->
// tow the living cloud -> fork decision -> rain on the ring -> land ->
// debrief -> refit -> next valley. Win: all 12 valleys green in 30 days.
(function () {
  'use strict';
  var D = window.RW.data, E = window.RW.engine, R = window.RW.render, A = window.RW.audio;
  var canvas = document.getElementById('game');
  var ctx = canvas.getContext('2d');
  document.title = D.TITLE;

  var params = new URLSearchParams(location.search);
  var shot = params.get('shot');

  // ---------------------------------------------------------- staged scenes
  // Deterministic renders for the dossier screenshots. Numbers agree across
  // shots: Saffron Terraces 68% green, 2/3 contracts, cloud 42t on cover;
  // ledger 23/36 on day 24; season saved day 27, 12/12 valleys green with
  // 27/36 contracts (win = valleys, not the full ledger), feats 19/24.
  function stagedValleys() {
    var green = [88, 74, 92, 64, 85, 96, 68, 58, 100, 81, 47, 90];
    var doneCounts = [3, 2, 3, 1, 2, 3, 2, 1, 3, 1, 0, 2]; // sums to 23
    return green.map(function (g, i) {
      return { green: g, done: [0, 1, 2].map(function (k) { return k < doneCounts[i]; }) };
    });
  }
  var SHOTS = {
    cover: function () {
      R.drawFlight(ctx, {
        palette: 'cover', terrain: 'terraces', valley: D.VALLEYS[6], split: 0.47,
        scroll: 3, t: 2.35,
        plane: { x: 318, y: 340, scale: 1.02, bank: -0.13, def: D.PLANES[1] },
        cloud: { x: 868, y: 216, tonnes: 42, raining: true, groundY: 652 },
        ring: { x: 716, y: 590, r: 118 }, ropeBend: 150,
        banner: 'VALLEY 7 TURNED GREEN +68%',
        chip: { x: 30, y: 126, str: 'RAIN 42t LEFT' },
        card: { x: 30, y: 496, w: 452, title: 'SAFFRON TERRACES',
          lines: ['68% GREEN · 2/3 CONTRACTS', 'NEXT: FILL THE CISTERN 34t'] },
        hud: { alt: 840, spd: 132, hdg: 214, cloud: 42, fuel: 68, hull: 88 }
      });
    },
    scoop: function () {
      R.drawFlight(ctx, {
        palette: 'scoop', terrain: 'reservoir', valley: D.VALLEYS[2], t: 1.15,
        plane: { x: 302, y: 332, scale: 0.94, bank: 0.05, def: D.PLANES[1] },
        cloud: { x: 962, y: 224, tonnes: 64, raining: false },
        gates: [
          { x: 548, y: 298, r: 56, taken: false },
          { x: 668, y: 270, r: 41, taken: false },
          { x: 762, y: 250, r: 29, taken: true }
        ],
        runway: { x: 1062, y: 360, w: 320, lit: true },
        windArrows: [505, 126], ropeBend: 120,
        banner: 'THREAD THE MIST GATES',
        chip: { x: 30, y: 126, str: 'CLOUD 18t → 64t' },
        fork: D.FORKS[0], forkY: 446, forkHighlight: 1,
        hud: { alt: 720, spd: 118, hdg: 96, cloud: 64, fuel: 74, hull: 92 }
      });
    },
    season: function () {
      R.drawSeason(ctx, {
        valleys: stagedValleys(), day: 24, contracts: 23, refits: 14,
        selected: 6, planeIdx: 1,
        banner: '12 VALLEYS · ONE DROUGHT CLOCK — DAY 24 OF 30',
        hud: { alt: 760, spd: 124, hdg: 180, cloud: 46, fuel: 71, hull: 84 }
      });
    },
    saved: function () {
      R.drawFlight(ctx, {
        palette: 'saved', terrain: 'green', valley: D.VALLEYS[6], scroll: 5, t: 3.1,
        plane: { x: 322, y: 352, scale: 0.98, bank: -0.04, def: D.PLANES[1], gear: true },
        cloud: { x: 724, y: 294, tonnes: 14, raining: true, rainbow: true, groundY: 646 },
        runway: { x: 512, y: 620, w: 500, lit: true }, ropeBend: 130,
        stamp: { x: 640, y: 118, title: 'SEASON SAVED', sub: '12/12 VALLEYS · DAY 27 OF 30' },
        panel: { x: 852, y: 224, w: 398, title: 'SEASON DEBRIEF',
          rows: [['VALLEYS GREEN', '12/12'], ['CONTRACTS', '27/36'],
            ['RAIN DELIVERED', '1,084t'], ['ACCURACY', '87%'],
            ['FEATS', '19/24'], ['HULL', '76%']],
          trace: [0.2, 0.45, 0.35, 0.7, 0.55, 0.9, 0.75, 1.0, 0.85, 0.95] },
        hud: { alt: 240, spd: 96, hdg: 214, cloud: 14, fuel: 38, hull: 76 }
      });
    }
  };
  if (shot && SHOTS[shot]) {
    SHOTS[shot]();
    window.RW.ready = true;
    return;
  }

  // ------------------------------------------------------------- live game
  var season = loadSeason() || E.newSeason(20261219);
  var screen = 'map'; // map | flight | debrief | end
  var selValley = 6, selKind = 0, throttle = 0.72, paused = false;
  var keys = {}, pointer = { x: 640, down: false, active: false };
  var hitboxes = [], bannerOverride = null, bannerUntil = 0, toast = '';
  var trace = [], traceTimer = 0, flightBank = 0, startTime = performance.now();

  function saveSeason() {
    try {
      var copy = JSON.parse(JSON.stringify(season));
      copy.sortie = null;
      localStorage.setItem('rainwright-season', JSON.stringify(copy));
    } catch (e) { /* file:// or private mode: play without saving */ }
  }
  function loadSeason() {
    try {
      var raw = localStorage.getItem('rainwright-season');
      if (!raw) return null;
      var s = JSON.parse(raw);
      if (!s || !Array.isArray(s.valleys) || s.valleys.length !== 12) return null;
      s.sortie = null;
      return s;
    } catch (e) { return null; }
  }
  function newGame() {
    season = E.newSeason((Date.now() % 2147483647) >>> 0);
    screen = 'map'; saveSeason();
  }
  function hudFrom(so) {
    var stats = E.planeStats(season);
    if (!so) return { alt: 0, spd: 0, hdg: 0, cloud: 0, fuel: 100,
      hull: Math.round(season.hull / stats.hull * 100) };
    return {
      alt: Math.round(so.alt), spd: Math.round(so.speed), hdg: Math.round(so.heading),
      cloud: Math.round(so.cloud),
      fuel: Math.max(0, Math.round(so.fuel / stats.fuel * 100)),
      hull: Math.max(0, Math.round(so.hull / stats.hull * 100))
    };
  }
  function selectedContract() { return D.CONTRACTS[selValley * 3 + selKind]; }

  // --------------------------------------------------------------- map UI
  function button(x, y, w, h, label, fill, ink, action, size) {
    R.rr(ctx, x, y, w, h, 12); ctx.fillStyle = fill; ctx.fill();
    ctx.strokeStyle = 'rgba(92,69,28,0.6)'; ctx.lineWidth = 3; ctx.stroke();
    R.fitText(ctx, label, x + w / 2, y + h / 2 + 1, size || 32, w - 24, ink, 'center', 800);
    hitboxes.push({ x: x, y: y, w: w, h: h, action: action });
  }
  function drawMap() {
    hitboxes = [];
    R.drawSky(ctx, R.PALETTES.season);
    R.drawTerraces(ctx, D.VALLEYS[8], 0.45, 2);
    R.drawChart(ctx, {
      valleys: season.valleys, selected: selValley, day: season.day,
      contracts: E.contractsDone(season), refits: season.refitsOwned.length,
      planeIdx: season.planeIdx, hud: hudFrom(null)
    });
    // valley wedge clicks (ring geometry mirrors render.drawChart)
    for (var i = 0; i < 12; i++) {
      (function (vi) {
        var am = ((vi + 0.5) / 12) * Math.PI * 2 - Math.PI / 2;
        var cx = 372 + Math.cos(am) * 125, cy = 354 + Math.sin(am) * 125;
        hitboxes.push({ x: cx - 52, y: cy - 52, w: 104, h: 104, action: function () {
          if (selValley === vi) selKind = (selKind + 1) % 3;
          else { selValley = vi; selKind = firstOpenKind(vi); }
          A.click();
        } });
      })(i);
    }
    var x = 744, w = 510;
    var stats = E.planeStats(season);
    // status line
    R.rr(ctx, x, 118, w, 58, 12); ctx.fillStyle = 'rgba(8,38,44,0.9)'; ctx.fill();
    R.fitText(ctx, 'DAY ' + season.day + '/30 · ' + season.scrip + ' SCRIP · HULL ' +
      Math.round(season.hull / stats.hull * 100) + '% · GREEN ' + E.greenCount(season) + '/12',
      x + w / 2, 148, 31, w - 24, '#eafff4', 'center', 800);
    // contract card (click cycles kind)
    var c = selectedContract(), v = season.valleys[selValley];
    var front = E.frontFor(season, selValley);
    R.drawCard(ctx, x, 182, w, (selValley + 1) + ' · ' + D.VALLEYS[selValley].name.toUpperCase(), [
      c.title.split(' — ')[0] + (v.done[selKind] ? ' ✓ DONE' : ' · pays ' + c.pay),
      c.detail,
      'Now ' + Math.round(v.green) + '% green · front: ' + front.name
    ], '#c9532e');
    hitboxes.push({ x: x, y: 182, w: w, h: 184, action: function () {
      selKind = (selKind + 1) % 3; A.click();
    } });
    // planes
    D.PLANES.forEach(function (p, i) {
      var y = 374 + i * 45;
      var owned = season.planesOwned[i], cost = [0, 100, 220][i];
      var label = p.name + '  SPD ' + p.speed + ' TOW ' + p.tow + 't' +
        (owned ? (season.planeIdx === i ? '  ✓ FLYING' : '') : '  · ' + cost + ' SCRIP');
      button(x, y, w, 41, label,
        season.planeIdx === i ? '#14524e' : '#f7efdb',
        season.planeIdx === i ? '#fff8e6' : '#26231e',
        function () {
          if (!season.planesOwned[i]) { if (E.buyPlane(season, i)) toast = p.name + ' bought!'; }
          if (season.planesOwned[i]) season.planeIdx = i;
          A.click(); saveSeason();
        }, 29);
    });
    // refit systems: click buys next tier
    D.REFIT_SYSTEMS.forEach(function (sys, si) {
      var col = si % 3, row = Math.floor(si / 3);
      var bx = x + col * 172, by = 512 + row * 47;
      var ownedTiers = season.refitsOwned.filter(function (id) {
        return D.REFITS[id].system === sys.system;
      }).length;
      var next = D.REFITS[si * 4 + ownedTiers];
      var label = sys.system.split(' ')[0].toUpperCase() + ' ' + '●'.repeat(ownedTiers) +
        '○'.repeat(4 - ownedTiers) + (next ? ' ' + next.cost : ' MAX');
      button(bx, by, 166, 43, label, '#f7efdb', '#26231e', function () {
        if (next && E.buyRefit(season, next.id)) {
          toast = next.name + ' fitted (' + next.blurb + ')';
          saveSeason();
        } else if (next) toast = 'Need ' + next.cost + ' scrip for ' + next.name;
        A.click();
      }, 25);
    });
    button(x, 608, 336, 52, '▶ LAUNCH SORTIE', '#c9532e', '#ffffff', launch, 34);
    button(x + 348, 608, 162, 52, 'REPAIR', '#f7efdb', '#26231e', function () {
      toast = E.repair(season) ? 'Hull repaired' : 'Nothing to repair / not enough scrip';
      A.click(); saveSeason();
    }, 30);
    R.drawBanner(ctx, 'RAINWRIGHT — DAY ' + season.day + ' OF 30 · ' +
      E.contractsDone(season) + '/36 CONTRACTS', '#f2c14e');
    if (toast) R.drawCard(ctx, 30, 560, 560, 'WORKSHOP', [toast], '#14524e');
    R.drawStrip(ctx, hudFrom(null));
  }
  function firstOpenKind(vi) {
    for (var k = 0; k < 3; k++) if (!season.valleys[vi].done[k]) return k;
    return 0;
  }
  function launch() {
    A.unlock();
    var so = E.startSortie(season, selValley * 3 + selKind);
    if (so) { screen = 'flight'; trace = []; toast = ''; A.click(); }
  }

  // ------------------------------------------------------------ flight UI
  function flightScene(now) {
    var so = season.sortie;
    var phase = E.phaseOf(so.dist);
    var valley = D.VALLEYS[so.valley];
    var green = season.valleys[so.valley].green;
    var planeX = 356 + so.lat * 170;
    var planeY = 486 - (so.alt - 60) / 1440 * 320;
    var gates = so.gates.filter(function (g) {
      return g.dist > so.dist - 60 && g.dist - so.dist < 2800;
    }).map(function (g) {
      var dz = Math.max(0, g.dist - so.dist), f = 900 / (900 + dz);
      return {
        x: 640 + (g.lat - so.lat) * 620 * f,
        y: 452 - (g.alt - 60) / 1440 * 330 * f - (1 - f) * 60,
        r: 16 + 86 * f, taken: g.taken
      };
    });
    var prompts = {
      takeoff: 'TAKE OFF — CLIMB TO THE MIST',
      scoop: 'THREAD THE MIST GATES — GROW THE CLOUD',
      tow: so.front.name.toUpperCase() + ' — TOW TO ' + valley.name.toUpperCase(),
      rain: 'RAIN ON THE RING — HOLD SPACE',
      return: 'RAIN SPENT — HEAD FOR THE STRIP',
      land: 'LAND LOW AND SLOW ON THE STRIP'
    };
    var scene = {
      palette: phase === 'scoop' || phase === 'takeoff' ? 'scoop'
        : phase === 'land' || phase === 'return' ? 'saved' : 'cover',
      terrain: so.dist < 3800 ? 'reservoir' : 'terraces',
      valley: valley, split: Math.max(0.04, Math.min(0.96, 1 - green / 100)),
      scroll: so.dist / 220, t: now / 1000,
      plane: { x: planeX, y: planeY, scale: 0.94, bank: flightBank,
        def: D.PLANES[season.planeIdx], gear: phase === 'land' || phase === 'takeoff' },
      cloud: { x: 856 + so.lat * 80, y: planeY - 104, tonnes: so.cloud,
        raining: !!(keys[' '] || pointer.down) && so.cloud > 0, groundY: 652 },
      gates: gates,
      banner: bannerOverride && now < bannerUntil ? bannerOverride : prompts[phase],
      chip: { x: 30, y: 126, str: (phase === 'rain' ? 'RAIN ' : 'CLOUD ') +
        Math.round(so.cloud) + 't' + (phase === 'rain' ? ' LEFT' : '') },
      card: { x: 30, y: 516, w: 452, title: valley.name.toUpperCase(),
        lines: [Math.round(green) + '% GREEN · ' +
          season.valleys[so.valley].done.filter(Boolean).length + '/3 CONTRACTS'] },
      hud: hudFrom(so)
    };
    if (so.dist > 4600 && so.dist < E.ROUTE.rainTo + 400) {
      scene.ring = { x: 640 + (so.rainCenter - so.lat) * 460, y: 540, r: 128 };
    }
    if (so.dist > 7200) {
      scene.runway = { x: 640 - so.lat * 300, y: 612,
        w: 260 + (so.dist - 7200) / 1800 * 380, lit: true };
    }
    if (so.forkPending) { scene.fork = so.fork; scene.forkY = 452; }
    return scene;
  }

  function stepFlight(dt, now) {
    var so = season.sortie;
    if (!so) return;
    var bank = (keys.ArrowRight || keys.d ? 1 : 0) - (keys.ArrowLeft || keys.a ? 1 : 0);
    if (pointer.active && bank === 0) {
      bank = Math.max(-1, Math.min(1, (pointer.x - 640) / 320));
    }
    var pitch = (keys.ArrowUp || keys.w ? 1 : 0) - (keys.ArrowDown || keys.s ? 1 : 0);
    if (keys.Shift) throttle = Math.min(1, throttle + dt * 0.8);
    if (keys.Control) throttle = Math.max(0, throttle - dt * 0.8);
    flightBank += ((-bank * 0.34) - flightBank) * Math.min(1, dt * 6);
    var events = E.step(season, {
      bank: bank, pitch: pitch, throttle: throttle,
      rain: !!(keys[' '] || pointer.down),
      fork: keys['1'] ? 1 : keys['2'] ? 2 : 0
    }, dt);
    A.flight(so.speed, !!(keys[' '] || pointer.down), so.cloud);
    traceTimer += dt;
    if (traceTimer > 0.8) {
      traceTimer = 0;
      trace.push(Math.max(0, Math.min(1, so.alt / 1300)));
      if (trace.length > 40) trace.shift();
    }
    events.forEach(function (ev) {
      if (ev.type === 'gate') A.gate();
      else if (ev.type === 'gateMissed') A.missed();
      else if (ev.type === 'forkPending') A.fork();
      else if (ev.type === 'lightning') A.lightning();
      else if (ev.type === 'turned') {
        A.turned();
        bannerOverride = 'VALLEY ' + (ev.valley + 1) + ' TURNED GREEN +' +
          Math.round(ev.green) + '%';
        bannerUntil = now + 3600;
      } else if (ev.type === 'debrief') {
        A.land(); A.quiet();
        screen = season.status === 'active' ? 'debrief' : 'end';
        if (season.status === 'won') A.win();
        if (season.status === 'lost') A.lose();
        saveSeason();
      }
    });
  }

  // ---------------------------------------------------- debrief & end UI
  function drawDebrief() {
    hitboxes = [];
    var d = season.lastDebrief;
    var valley = D.VALLEYS[d.valley];
    R.drawFlight(ctx, {
      palette: 'saved', terrain: 'green', valley: valley, scroll: 4, t: 2.2,
      plane: { x: 330, y: 400, scale: 0.9, bank: 0, def: D.PLANES[season.planeIdx], gear: true },
      cloud: { x: 700, y: 250, tonnes: 10, raining: false },
      runway: { x: 560, y: 618, w: 560, lit: true },
      banner: valley.name.toUpperCase() + ' ' + Math.round(d.greenStart) + '% → ' +
        Math.round(d.greenEnd) + '% GREEN',
      panel: { x: 852, y: 150, w: 398, title: 'FLIGHT DEBRIEF — DAY ' + d.day,
        rows: [
          ['CONTRACT', d.contractDone ? 'PAID ' + d.pay : 'OPEN'],
          ['RAIN ON TARGET', d.onTarget.toFixed(0) + 't'],
          ['ACCURACY', Math.round(d.accuracy * 100) + '%'],
          ['WASTED', d.wasted.toFixed(0) + 't'],
          ['HULL', Math.round(d.hull) + ''],
          ['SCORE', String(E.score(season))]
        ],
        trace: trace.length > 2 ? trace : [0.2, 0.5, 0.8, 0.6, 0.3] },
      hud: hudFrom(null)
    });
    button(852, 596, 398, 58, 'CONTINUE ▶', '#c9532e', '#ffffff', function () {
      screen = 'map'; A.click();
    }, 34);
  }
  function drawEnd() {
    hitboxes = [];
    var won = season.status === 'won';
    R.drawFlight(ctx, {
      palette: won ? 'saved' : 'cover', terrain: won ? 'green' : 'terraces',
      valley: D.VALLEYS[6], split: won ? 0 : 0.72, scroll: 4, t: 2.6,
      plane: { x: 332, y: 360, scale: 0.96, bank: -0.05, def: D.PLANES[season.planeIdx], gear: true },
      cloud: { x: 770, y: 258, tonnes: won ? 14 : 30, raining: won, rainbow: won, groundY: 646 },
      runway: { x: 590, y: 618, w: 540, lit: true },
      stamp: { x: 640, y: 128,
        title: won ? 'SEASON SAVED' : 'THE CLOCK WON',
        sub: E.greenCount(season) + '/12 VALLEYS · ' + E.contractsDone(season) +
          '/36 CONTRACTS · SCORE ' + E.score(season) },
      panel: { x: 884, y: 252, w: 366, title: 'SEASON LOG',
        rows: [
          ['DAYS FLOWN', String(Math.min(season.day, 30)) + '/30'],
          ['RAIN DELIVERED', Math.round(season.totals.onTarget) + 't'],
          ['FEATS', season.feats.filter(Boolean).length + '/24'],
          ['REFITS', season.refitsOwned.length + '/24']
        ],
        trace: trace.length > 2 ? trace : [0.2, 0.5, 0.8, 0.6, 0.3] },
      hud: hudFrom(null)
    });
    button(884, 596, 366, 58, 'NEW SEASON', '#c9532e', '#ffffff', function () {
      newGame(); A.click();
    }, 34);
  }

  // ---------------------------------------------------------------- input
  window.addEventListener('keydown', function (e) {
    A.unlock();
    var k = e.key.length === 1 ? e.key.toLowerCase() : e.key;
    keys[k] = true;
    if ([' ', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'].indexOf(e.key) >= 0) e.preventDefault();
    if (k === 'm') toast = A.setMuted(!A.isMuted()) ? 'Sound off' : 'Sound on';
    if (k === 'p' || k === 'Escape') paused = !paused;
    if (screen === 'map' && k === 'Enter') launch();
    if (screen === 'debrief' && k === 'Enter') screen = 'map';
    if (screen === 'end' && (k === 'Enter' || k === 'r')) newGame();
    if (screen === 'map' && k === 'r' && e.shiftKey) newGame();
  });
  window.addEventListener('keyup', function (e) {
    keys[e.key.length === 1 ? e.key.toLowerCase() : e.key] = false;
  });
  function canvasPos(e) {
    var rect = canvas.getBoundingClientRect();
    return {
      x: (e.clientX - rect.left) / rect.width * 1280,
      y: (e.clientY - rect.top) / rect.height * 800
    };
  }
  canvas.addEventListener('pointermove', function (e) {
    var p = canvasPos(e); pointer.x = p.x; pointer.active = true;
  });
  canvas.addEventListener('pointerdown', function (e) {
    A.unlock();
    var p = canvasPos(e); pointer.x = p.x; pointer.down = true; pointer.active = true;
    for (var i = hitboxes.length - 1; i >= 0; i--) {
      var h = hitboxes[i];
      if (p.x >= h.x && p.x <= h.x + h.w && p.y >= h.y && p.y <= h.y + h.h) {
        pointer.down = false;
        h.action();
        break;
      }
    }
  });
  window.addEventListener('pointerup', function () { pointer.down = false; });

  // ----------------------------------------------------------------- loop
  var last = performance.now(), acc = 0;
  function frame(now) {
    requestAnimationFrame(frame);
    var dt = Math.min(0.1, (now - last) / 1000);
    last = now;
    if (screen === 'flight' && !paused) {
      acc += dt;
      while (acc >= 1 / 60 && screen === 'flight') {
        stepFlight(1 / 60, now);
        acc -= 1 / 60;
      }
    }
    if (screen === 'map') drawMap();
    else if (screen === 'flight') { hitboxes = []; R.drawFlight(ctx, flightScene(now)); }
    else if (screen === 'debrief') drawDebrief();
    else drawEnd();
    if (paused) {
      ctx.fillStyle = 'rgba(8,20,28,0.55)'; ctx.fillRect(0, 0, 1280, 800);
      R.text(ctx, 'PAUSED — P TO RESUME', 640, 380, 56, '#fff8e6', 'center', 800);
      R.text(ctx, 'Arrows/WASD fly · Space rain · 1/2 decide · Shift/Ctrl throttle · M mute',
        640, 448, 30, '#cfe4ea', 'center', 700);
    }
    void startTime;
  }
  requestAnimationFrame(frame);
  window.RW.ready = true;
})();
