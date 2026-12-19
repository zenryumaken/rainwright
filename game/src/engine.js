// RAINWRIGHT — pure deterministic simulation. No DOM, no wall clock, no
// unseeded randomness: same seed + same inputs = same season, in the
// browser and in the headless sim-test alike. Fixed timestep stepping.
(function (root) {
  'use strict';
  var D = (typeof module !== 'undefined' && module.exports)
    ? require('./data.js') : root.RW.data;

  // Route layout along the sortie track, in metres from brake release.
  var ROUTE = {
    length: 9000, gatesFrom: 1100, gateGap: 400, gateCount: 6,
    forkAt: 4300, rainFrom: 5600, rainTo: 7700, stripFrom: 8300
  };

  function nextRand(s) { // mulberry32, state lives in the season object
    s.rng = (s.rng + 0x6D2B79F5) >>> 0;
    var t = s.rng;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  }

  function planeStats(season) {
    var p = D.PLANES[season.planeIdx];
    var st = { speed: p.speed, tow: p.tow, scoop: p.scoop, hull: p.hull, fuel: p.fuel, rain: 5 };
    season.refitsOwned.forEach(function (id) {
      var r = D.REFITS[id];
      st[r.stat] += r.amount;
    });
    return st;
  }

  function newSeason(seed) {
    var s = {
      seed: seed >>> 0, rng: (seed >>> 0) || 1,
      day: 1, scrip: 60, status: 'active', // active | won | lost
      planeIdx: 0, planesOwned: [true, false, false],
      refitsOwned: [], hull: D.PLANES[0].hull,
      valleys: D.VALLEYS.map(function (v) { return { green: v.start, done: [false, false, false] }; }),
      feats: D.FEATS.map(function () { return false; }),
      totals: { sorties: 0, scooped: 0, rained: 0, onTarget: 0, wasted: 0, contracts: 0, bestAccuracy: 0 },
      log: ['Day 1 — the drought clock starts. 30 days to save the Meridian.'],
      sortie: null, lastDebrief: null
    };
    return s;
  }

  function frontFor(season, valleyIdx) {
    return D.FRONTS[(season.day * 2 + valleyIdx) % D.FRONTS.length];
  }
  function greenCount(season) {
    return season.valleys.filter(function (v) { return v.green >= D.GREEN_AT; }).length;
  }
  function contractsDone(season) {
    return season.valleys.reduce(function (n, v) {
      return n + v.done.filter(Boolean).length;
    }, 0);
  }
  function score(season) {
    var green = season.valleys.reduce(function (n, v) { return n + v.green; }, 0);
    var feats = season.feats.filter(Boolean).length;
    return Math.round(green * 10 + contractsDone(season) * 150 + feats * 100 +
      Math.max(0, season.hull) * 2 + (season.status === 'won' ? (31 - season.day) * 200 : 0));
  }

  function award(season, idx, events) {
    if (!season.feats[idx]) {
      season.feats[idx] = true;
      if (events) events.push({ type: 'feat', name: D.FEATS[idx].name });
    }
  }
  // Feat indices follow FEATS order in data.js.
  function checkFeats(season, ctx, events) {
    var t = season.totals, green = greenCount(season), done = contractsDone(season);
    if (t.scooped > 0) award(season, 0, events);
    if (ctx && ctx.maxCloud >= 64) award(season, 1, events);
    if (ctx && ctx.maxCloud >= ctx.towCap - 0.01) award(season, 2, events);
    if (t.onTarget > 0) award(season, 3, events);
    if (green >= 1) award(season, 4, events);
    if (green >= 3) award(season, 5, events);
    if (green >= 6) award(season, 6, events);
    if (green >= 9) award(season, 7, events);
    if (green >= 12) award(season, 8, events);
    if (done >= 6) award(season, 9, events);
    if (done >= 18) award(season, 10, events);
    if (done >= 27) award(season, 11, events);
    if (ctx && ctx.accuracy >= 0.9 && ctx.rained > 10) award(season, 12, events);
    if (ctx && ctx.wasted < 2 && ctx.onTarget > 20) award(season, 13, events);
    if (ctx && ctx.contractKind === 'douse' && ctx.contractDone) award(season, 14, events);
    if (ctx && ctx.contractKind === 'fill' && ctx.contractDone) award(season, 15, events);
    if (ctx && ctx.contractKind === 'irrigate' && ctx.contractDone) award(season, 16, events);
    if (ctx && ctx.frontId === 'sun' && ctx.onTarget > 10) award(season, 17, events);
    if (ctx && ctx.frontId === 'lightning' && ctx.onTarget > 10) award(season, 18, events);
    if (ctx && ctx.frontId === 'crosswind' && ctx.onTarget > 10) award(season, 19, events);
    if (ctx && season.hull >= planeStats(season).hull * 0.95 && ctx.landed) award(season, 20, events);
    if (season.refitsOwned.length >= 8) award(season, 21, events);
    if (season.refitsOwned.length >= 24) award(season, 22, events);
    if (season.status === 'won') award(season, 23, events);
  }

  function buyPlane(season, idx) {
    var cost = [0, 100, 220][idx];
    if (season.planesOwned[idx] || season.scrip < cost) return false;
    season.scrip -= cost; season.planesOwned[idx] = true;
    season.log.push('Bought the ' + D.PLANES[idx].name + ' tug plane.');
    return true;
  }
  function buyRefit(season, id) {
    var r = D.REFITS[id];
    if (season.refitsOwned.indexOf(id) >= 0 || season.scrip < r.cost) return false;
    season.scrip -= r.cost; season.refitsOwned.push(id);
    if (r.stat === 'hull') season.hull += r.amount;
    checkFeats(season, null, null);
    return true;
  }
  function repair(season) {
    var max = planeStats(season).hull;
    var missing = Math.max(0, max - season.hull);
    var cost = Math.ceil(missing / 2);
    if (missing <= 0 || season.scrip < cost) return false;
    season.scrip -= cost; season.hull = max;
    return true;
  }

  function startSortie(season, contractId) {
    if (season.status !== 'active' || season.sortie) return null;
    var contract = D.CONTRACTS[contractId];
    var vi = contract.valley;
    var stats = planeStats(season);
    var gates = [];
    for (var i = 0; i < ROUTE.gateCount; i++) {
      gates.push({
        dist: ROUTE.gatesFrom + i * ROUTE.gateGap,
        lat: (nextRand(season) * 2 - 1) * 0.55,
        alt: 620 + nextRand(season) * 420,
        taken: false, missed: false
      });
    }
    var fork = D.FORKS[Math.floor(nextRand(season) * D.FORKS.length)];
    // The Ember fork only makes sense while Ember still burns dry.
    if (fork.id === 'ember' && season.valleys[1].green >= D.GREEN_AT) fork = D.FORKS[3];
    var so = {
      contractId: contractId, valley: vi, front: frontFor(season, vi),
      dist: 0, lat: 0, alt: 110, speed: 40, heading: (vi * 30 + 24) % 360,
      baseHeading: (vi * 30 + 24) % 360,
      cloud: 0, maxCloud: 0, fuel: stats.fuel, hull: season.hull,
      gates: gates, fork: fork, forkPending: false, forkResolved: false, forkChoice: 0,
      rainCenter: (nextRand(season) * 2 - 1) * 0.3, rainHalf: 0.42,
      greenStart: season.valleys[vi].green,
      scooped: 0, rained: 0, onTarget: 0, wasted: 0,
      accuracyBonus: 1, time: 0, done: false, landed: false, turned: false
    };
    season.sortie = so;
    return so;
  }

  function phaseOf(dist) {
    if (dist < ROUTE.gatesFrom - 200) return 'takeoff';
    if (dist < ROUTE.forkAt - 300) return 'scoop';
    if (dist < ROUTE.rainFrom) return 'tow';
    if (dist < ROUTE.rainTo) return 'rain';
    if (dist < ROUTE.stripFrom) return 'return';
    return 'land';
  }

  function applyFork(season, choice, events) {
    var so = season.sortie;
    var opt = choice === 1 ? so.fork.a : so.fork.b;
    var fx = opt.fx;
    so.forkPending = false; so.forkResolved = true; so.forkChoice = choice;
    if (fx.cloud) so.cloud = Math.max(0, Math.min(planeStats(season).tow, so.cloud + fx.cloud));
    if (fx.scrip) season.scrip = Math.max(0, season.scrip + fx.scrip);
    if (fx.hull) so.hull += fx.hull;
    if (fx.fuel) so.fuel = Math.max(0, so.fuel + fx.fuel);
    if (fx.accuracyBonus) so.accuracyBonus *= fx.accuracyBonus;
    if (fx.greenOther) {
      var v = season.valleys[fx.greenOther[0]];
      v.green = Math.min(100, v.green + fx.greenOther[1]);
    }
    events.push({ type: 'fork', choice: choice, label: opt.label });
  }

  // input: {bank:-1..1, pitch:-1..1, throttle:0..1, rain:bool, fork:0|1|2}
  function step(season, input, dt) {
    var so = season.sortie;
    var events = [];
    if (!so || so.done) return events;
    var stats = planeStats(season);
    so.time += dt;

    if (so.forkPending && input.fork) applyFork(season, input.fork, events);

    // Speed: throttle against cloud drag. A pending fork slows time so the
    // decision can be read; the world does not stop, it leans in.
    var targetSpeed = stats.speed * (0.68 + 0.47 * (input.throttle == null ? 0.7 : input.throttle))
      - so.cloud * 0.32;
    so.speed += (targetSpeed - so.speed) * Math.min(1, dt * 0.7);
    var advance = so.speed * 0.8 * dt * (so.forkPending ? 0.22 : 1);
    var prevDist = so.dist;
    so.dist += advance;

    // Steering: bank moves you across the track, pitch climbs/sinks,
    // crosswind drags the whole rig sideways.
    so.lat += (input.bank * 0.55 + so.front.wind * 0.0038) * dt;
    so.lat = Math.max(-1.15, Math.min(1.15, so.lat));
    so.heading = (so.baseHeading + input.bank * 26 + so.front.wind * 0.4 + 360) % 360;
    so.alt += input.pitch * 300 * dt;
    so.alt = Math.max(60, Math.min(1500, so.alt));
    if (so.alt <= 70 && so.dist > 700 && so.dist < ROUTE.stripFrom) {
      so.hull -= 7 * dt; // terrace scrape
      events.push({ type: 'scrape' });
    }

    // Fuel and weather wear.
    so.fuel -= 0.55 * dt * (so.front.id === 'dust' ? 1.6 : 1);
    if (so.front.id === 'dust') so.hull -= 0.16 * dt;
    so.cloud = Math.max(0, so.cloud - (0.05 + so.front.evap) * dt);
    if (so.front.id === 'lightning' && so.cloud > 60 && nextRand(season) < dt * 0.06) {
      so.hull -= 3;
      events.push({ type: 'lightning' });
    }

    // Mist gates: thread one and the living cloud grows.
    so.gates.forEach(function (g) {
      if (g.taken || g.missed) return;
      if (prevDist < g.dist && so.dist >= g.dist) {
        if (Math.abs(so.lat - g.lat) < 0.36 && Math.abs(so.alt - g.alt) < 300) {
          var gain = Math.min(stats.tow - so.cloud, stats.scoop * so.front.scoopMul);
          so.cloud += Math.max(0, gain);
          so.scooped += Math.max(0, gain);
          g.taken = true;
          events.push({ type: 'gate', gain: gain, cloud: so.cloud });
        } else {
          g.missed = true;
          events.push({ type: 'gateMissed' });
        }
      }
    });
    so.maxCloud = Math.max(so.maxCloud, so.cloud);

    // Fork decision point.
    if (!so.forkResolved && !so.forkPending && prevDist < ROUTE.forkAt && so.dist >= ROUTE.forkAt) {
      so.forkPending = true;
      events.push({ type: 'forkPending', fork: so.fork });
    }

    // Rain: spend the cloud. On the ring it greens the valley; off it, waste.
    if (input.rain && so.cloud > 0) {
      var spend = Math.min(so.cloud, stats.rain * dt);
      so.cloud -= spend; so.rained += spend;
      var inZone = so.dist >= ROUTE.rainFrom && so.dist <= ROUTE.rainTo;
      var onLine = Math.abs(so.lat - so.rainCenter) < so.rainHalf;
      if (inZone && onLine) {
        so.onTarget += spend;
        var v = season.valleys[so.valley];
        var before = v.green;
        v.green = Math.min(100, v.green + spend / D.VALLEYS[so.valley].need * 100 * so.accuracyBonus);
        if (before < D.GREEN_AT && v.green >= D.GREEN_AT && !so.turned) {
          so.turned = true;
          events.push({ type: 'turned', valley: so.valley, green: v.green });
        }
      } else {
        so.wasted += spend;
      }
    }

    // End of sortie: strip landing, fuel exhaustion, or hull loss.
    if (so.dist >= ROUTE.length || so.fuel <= 0 || so.hull <= 0) {
      finishSortie(season, events);
    }
    return events;
  }

  function finishSortie(season, events) {
    var so = season.sortie;
    var contract = D.CONTRACTS[so.contractId];
    var v = season.valleys[so.valley];
    so.done = true; so.landed = so.hull > 0;
    if (so.dist >= ROUTE.length && so.hull > 0) {
      // Landing quality: low and slow over the terraced strip is gentle.
      var rough = Math.max(0, so.alt - 260) / 60 + Math.max(0, so.speed - 120) / 14;
      so.hull -= Math.min(22, rough);
    }
    if (so.fuel <= 0 && so.dist < ROUTE.length) so.hull -= 12; // dead-stick arrival
    season.hull = Math.max(0, so.hull);

    var kindIdx = so.contractId % 3;
    var contractDone = false;
    if (!v.done[kindIdx]) {
      if (contract.kind === 'irrigate') contractDone = v.green >= contract.mark;
      else contractDone = so.onTarget >= contract.tonnes;
    }
    var pay = 0;
    if (contractDone) {
      v.done[kindIdx] = true;
      pay = contract.pay;
      season.scrip += pay;
    }
    var accuracy = so.rained > 0 ? so.onTarget / so.rained : 0;
    season.totals.sorties++;
    season.totals.scooped += so.scooped;
    season.totals.rained += so.rained;
    season.totals.onTarget += so.onTarget;
    season.totals.wasted += so.wasted;
    season.totals.bestAccuracy = Math.max(season.totals.bestAccuracy, accuracy);

    var debrief = {
      valley: so.valley, contractId: so.contractId, contractDone: contractDone,
      pay: pay, greenStart: so.greenStart, greenEnd: v.green,
      scooped: so.scooped, rained: so.rained, onTarget: so.onTarget,
      wasted: so.wasted, accuracy: accuracy, hull: season.hull,
      frontId: so.front.id, day: season.day, turned: so.turned
    };
    season.lastDebrief = debrief;
    season.log.push('Day ' + season.day + ' — ' + D.VALLEYS[so.valley].name + ' ' +
      Math.round(so.greenStart) + '% → ' + Math.round(v.green) + '% green' +
      (contractDone ? ', contract paid ' + pay + ' scrip.' : '.'));
    checkFeats(season, {
      maxCloud: so.maxCloud, towCap: planeStats(season).tow,
      accuracy: accuracy, rained: so.rained, wasted: so.wasted,
      onTarget: so.onTarget, contractKind: contract.kind,
      contractDone: contractDone, frontId: so.front.id, landed: so.landed
    }, events);
    season.sortie = null;

    if (greenCount(season) >= 12) {
      season.status = 'won';
      checkFeats(season, null, events);
      events.push({ type: 'won' });
    } else if (season.hull <= 0) {
      season.status = 'lost';
      events.push({ type: 'lost', why: 'hull' });
    } else {
      season.day++;
      if (season.day > D.SEASON_DAYS) {
        season.status = 'lost';
        events.push({ type: 'lost', why: 'clock' });
      }
    }
    events.push({ type: 'debrief', debrief: debrief });
  }

  var api = {
    ROUTE: ROUTE, newSeason: newSeason, planeStats: planeStats,
    frontFor: frontFor, greenCount: greenCount, contractsDone: contractsDone,
    score: score, buyPlane: buyPlane, buyRefit: buyRefit, repair: repair,
    startSortie: startSortie, step: step, phaseOf: phaseOf, nextRand: nextRand
  };
  root.RW = root.RW || {};
  root.RW.engine = api;
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
})(typeof window !== 'undefined' ? window : globalThis);
