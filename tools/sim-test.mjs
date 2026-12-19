// Headless engine tests: counts, full-season win/lose reachability,
// determinism, and fork outcomes. Run: node tools/sim-test.mjs
import { createRequire } from 'node:module';
const require = createRequire(import.meta.url);
const D = require('../game/src/data.js');
const E = require('../game/src/engine.js');

let failures = 0;
function check(name, cond, extra = '') {
  console.log((cond ? 'PASS' : 'FAIL') + '  ' + name + (extra ? '  ' + extra : ''));
  if (!cond) failures++;
}
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));

// --- countable depth, straight from the tables the game ships
check('counts 12/36/3/24/6/24',
  D.COUNTS.valleys === 12 && D.COUNTS.contracts === 36 && D.COUNTS.planes === 3 &&
  D.COUNTS.refits === 24 && D.COUNTS.fronts === 6 && D.COUNTS.feats === 24,
  JSON.stringify(D.COUNTS));
check('valley 7 is Saffron Terraces', D.VALLEYS[6].name === 'Saffron Terraces');

// --- autopilot: a competent rainwright. Scoops every gate it can,
// centres on the rain ring, spends scrip on planes/refits/repairs.
function pickContract(s) {
  let best = null;
  for (let vi = 0; vi < 12; vi++) {
    const v = s.valleys[vi];
    if (v.green >= D.GREEN_AT && v.done.every(Boolean)) continue;
    const score = v.green + (v.done.every(Boolean) ? 40 : 0);
    if (!best || score < best.score) best = { vi, score };
  }
  if (!best) return 0;
  const v = s.valleys[best.vi];
  const order = v.green < 45 ? [0, 2, 1] : [2, 1, 0];
  for (const k of order) if (!v.done[k]) return best.vi * 3 + k;
  return best.vi * 3;
}

function spend(s) {
  if (!s.planesOwned[1] && s.scrip >= 100) { E.buyPlane(s, 1); s.planeIdx = 1; }
  if (!s.planesOwned[2] && s.scrip >= 240) { E.buyPlane(s, 2); s.planeIdx = 2; }
  if (s.hull < E.planeStats(s).hull * 0.55) E.repair(s);
  const want = ['tow', 'scoop', 'rain', 'fuel', 'hull', 'speed'];
  for (const stat of want) {
    for (const r of D.REFITS) {
      if (r.stat === stat && !s.refitsOwned.includes(r.id) && s.scrip >= r.cost + 40) {
        E.buyRefit(s, r.id);
      }
    }
  }
}

function flySortie(s, opts = {}) {
  const so = E.startSortie(s, pickContract(s));
  let guard = 0;
  while (s.sortie && guard++ < 60 * 400) {
    const cur = s.sortie;
    const gate = cur.gates.find(g => !g.taken && !g.missed);
    let targetLat = cur.rainCenter, targetAlt = 820, throttle = 0.78, rain = false;
    if (gate && cur.dist < gate.dist) { targetLat = gate.lat; targetAlt = gate.alt; }
    if (cur.dist > E.ROUTE.rainTo) { targetAlt = 190; throttle = 0.22; targetLat = 0; }
    if (!opts.neverRain && cur.dist >= E.ROUTE.rainFrom && cur.dist <= E.ROUTE.rainTo &&
        Math.abs(cur.lat - cur.rainCenter) < 0.34) rain = true;
    let fork = 0;
    if (cur.forkPending) {
      fork = (cur.fork.id === 'ember' && s.valleys[1].green < 50 && cur.cloud > 55) ? 1 : 2;
      if (opts.forkChoice) fork = opts.forkChoice;
    }
    E.step(s, {
      bank: clamp((targetLat - cur.lat) * 2.4 - cur.front.wind * 0.006, -1, 1),
      pitch: clamp((targetAlt - cur.alt) / 200, -1, 1),
      throttle, rain, fork
    }, 1 / 60);
  }
  return s.lastDebrief;
}

function playSeason(seed, opts = {}) {
  const s = E.newSeason(seed);
  let guard = 0;
  while (s.status === 'active' && guard++ < 60) {
    spend(s);
    flySortie(s, opts);
  }
  return s;
}

// --- win reachable
for (const seed of [1, 7, 42, 1234, 20261219]) {
  const s = playSeason(seed);
  check('season winnable, seed ' + seed, s.status === 'won',
    'status=' + s.status + ' day=' + s.day + ' green=' + E.greenCount(s) + '/12' +
    ' contracts=' + E.contractsDone(s) + '/36 feats=' + s.feats.filter(Boolean).length +
    '/24 score=' + E.score(s));
}

// --- lose reachable: never rain, the clock kills the season
{
  const s = playSeason(7, { neverRain: true });
  check('season losable (drought clock)', s.status === 'lost' && s.day > 30,
    'status=' + s.status + ' day=' + s.day + ' green=' + E.greenCount(s));
}

// --- determinism: same seed + same policy = identical season
{
  const a = playSeason(42), b = playSeason(42);
  const sum = s => JSON.stringify({
    status: s.status, day: s.day, scrip: s.scrip, hull: Math.round(s.hull * 1000),
    green: s.valleys.map(v => Math.round(v.green * 1000)),
    done: s.valleys.map(v => v.done), feats: s.feats, score: E.score(s)
  });
  check('deterministic season', sum(a) === sum(b));
}

// --- fork outcomes genuinely differ
{
  const run = choice => {
    const s = E.newSeason(99);
    s.scrip = 500; E.buyPlane(s, 1); s.planeIdx = 1;
    flySortie(s, { forkChoice: choice });
    return { scrip: s.scrip, green: s.valleys.map(v => Math.round(v.green)), hull: Math.round(s.hull) };
  };
  const a = run(1), b = run(2);
  check('fork choices diverge', JSON.stringify(a) !== JSON.stringify(b),
    'A=' + JSON.stringify(a) + ' B=' + JSON.stringify(b));
}

// --- a single sortie really greens a valley and pays a contract
{
  const s = E.newSeason(5);
  const d = flySortie(s);
  check('sortie greens + pays', d.greenEnd > d.greenStart + 25 && d.onTarget > 20,
    D.VALLEYS[d.valley].name + ' ' + Math.round(d.greenStart) + '%->' +
    Math.round(d.greenEnd) + '% onTarget=' + d.onTarget.toFixed(1) + 't acc=' +
    Math.round(d.accuracy * 100) + '% contractDone=' + d.contractDone);
}

console.log(failures ? '\n' + failures + ' FAILURES' : '\nALL SIM TESTS PASS');
process.exit(failures ? 1 : 0);
