// RAINWRIGHT — data tables. Every countable thing in the title, README and
// screenshots is generated from these tables, so the numbers can never drift
// from what actually ships: 12 valleys, 36 contracts, 3 tug planes,
// 24 refits, 6 weather fronts, 24 feats, one 30-day drought clock.
(function (root) {
  'use strict';

  var TITLE = 'RAINWRIGHT — Tow a Living Cloud Over the Dry Meridian: ' +
    '12 Valleys, 36 Contracts, 3 Tug Planes, 24 Refits, One Drought Clock';
  var SEASON_DAYS = 30;
  var GREEN_AT = 80; // a valley counts as "turned green" at this %

  // The Dry Meridian: 12 terraced valleys ringed around one mist reservoir.
  // dry/green are the two terrain colours the rain split-line moves between;
  // need is the tonnes of well-aimed rain that take the valley 0 -> 100%.
  var VALLEYS = [
    { name: 'Saltpan Flats',       crop: 'salt crust',    dry: '#d9c9a3', green: '#7fae56', accent: '#f2e7c8', need: 90, start: 12 },
    { name: 'Ember Orchards',      crop: 'fire plums',    dry: '#a85f38', green: '#4e9b47', accent: '#ff8a3d', need: 99, start: 8 },
    { name: 'Indigo Paddies',      crop: 'indigo rice',   dry: '#8a7a5c', green: '#3f9e63', accent: '#4a5fd9', need: 96, start: 15 },
    { name: 'Copper Millet Steps', crop: 'copper millet', dry: '#b57a45', green: '#69a84b', accent: '#d98a4a', need: 93, start: 10 },
    { name: 'Verdigris Vineyards', crop: 'verdigris vine',dry: '#9c8461', green: '#57a047', accent: '#3fa08c', need: 102, start: 14 },
    { name: 'Ochre Wheat Steps',   crop: 'ochre wheat',   dry: '#c19a55', green: '#7cab4a', accent: '#e3b959', need: 91, start: 18 },
    { name: 'Saffron Terraces',    crop: 'saffron',       dry: '#b98a4e', green: '#46a34e', accent: '#f0a832', need: 98, start: 9 },
    { name: 'Pomegranate Courts',  crop: 'pomegranate',   dry: '#a06a4a', green: '#4c9a4e', accent: '#c93b4e', need: 101, start: 11 },
    { name: 'Teal Reedbeds',       crop: 'teal reeds',    dry: '#93835f', green: '#3da06a', accent: '#2a9d8f', need: 88, start: 20 },
    { name: 'Amber Apiary Slopes', crop: 'bee meadows',   dry: '#bb9050', green: '#74aa45', accent: '#f2c14e', need: 95, start: 13 },
    { name: 'Violet Lavender Ridges', crop: 'lavender',   dry: '#9a7f63', green: '#5da052', accent: '#8b6fd8', need: 104, start: 7 },
    { name: 'Pearl Barley Bowls',  crop: 'pearl barley',  dry: '#c8ad72', green: '#82b04e', accent: '#efe3c0', need: 93, start: 16 }
  ];

  // 36 contracts: three per valley, generated from the valley table.
  // irrigate = raise green to a mark; douse = put tonnes on the firebreak;
  // fill = deliver tonnes to the valley cistern ring.
  var CONTRACT_KINDS = [
    { kind: 'irrigate', label: 'Irrigate', mark: 45, pay: 40 },
    { kind: 'douse',    label: 'Douse the firebreak', tonnes: 26, pay: 55 },
    { kind: 'fill',     label: 'Fill the cistern', tonnes: 34, pay: 70 }
  ];
  var CONTRACTS = [];
  VALLEYS.forEach(function (v, vi) {
    CONTRACT_KINDS.forEach(function (k, ki) {
      CONTRACTS.push({
        id: vi * 3 + ki, valley: vi, kind: k.kind, pay: k.pay,
        mark: k.mark || 0, tonnes: k.tonnes || 0,
        title: k.label + ' — ' + v.name,
        detail: k.kind === 'irrigate'
          ? 'Raise ' + v.name + ' to ' + k.mark + '% green'
          : 'Rain ' + k.tonnes + 't on target in ' + v.name
      });
    });
  });

  // 3 tug planes: speed / tow cap (cloud tonnes) / scoop width / hull.
  var PLANES = [
    { id: 'sparrow', name: 'SPARROW', role: 'fast scout tug', speed: 158, tow: 52, scoop: 9,  hull: 80,  fuel: 100, livery: '#e8b13a', stripe: '#274b73' },
    { id: 'heron',   name: 'HERON',   role: 'balanced rain tug', speed: 132, tow: 74, scoop: 13, hull: 100, fuel: 120, livery: '#eef2f0', stripe: '#1d8a7a' },
    { id: 'buffalo', name: 'BUFFALO', role: 'heavy cloud hauler', speed: 108, tow: 98, scoop: 17, hull: 130, fuel: 150, livery: '#c9532e', stripe: '#f2d492' }
  ];

  // 24 refits: 6 systems x 4 tiers. stat is the engine key each tier raises.
  var REFIT_SYSTEMS = [
    { system: 'Tow Rope',   stat: 'tow',    step: 8,  names: ['Braided Hemp Line', 'Steel-Core Rope', 'Twin Bridle Rig', 'Meridian Sky-Hook'] },
    { system: 'Scoop',      stat: 'scoop',  step: 3,  names: ['Wide Mist Scoop', 'Condenser Vanes', 'Cyclone Intake', 'Reservoir Maw'] },
    { system: 'Engine',     stat: 'speed',  step: 7,  names: ['Tuned Propeller', 'Turbocharger', 'Twin Exhaust Stacks', 'Stormheart Engine'] },
    { system: 'Hull',       stat: 'hull',   step: 14, names: ['Riveted Skin', 'Terrace Skids', 'Lightning Mesh', 'Ironwood Frame'] },
    { system: 'Tanks',      stat: 'fuel',   step: 22, names: ['Belly Tank', 'Wing Bladders', 'Long-Haul Tanks', 'Drought Runner Tanks'] },
    { system: 'Rain Gear',  stat: 'rain',   step: 1,  names: ['Seeded Rope', 'Silver-Iodide Dispenser', 'Rain Conductor', 'Cloud Whisperer Rig'] }
  ];
  var REFITS = [];
  REFIT_SYSTEMS.forEach(function (s, si) {
    s.names.forEach(function (name, tier) {
      REFITS.push({
        id: si * 4 + tier, system: s.system, tier: tier + 1, name: name,
        stat: s.stat, amount: s.step, cost: 30 + tier * 35 + si * 5,
        blurb: '+' + s.step + ' ' + s.stat + (s.stat === 'rain' ? 't/s rain rate' : '')
      });
    });
  });

  // 6 weather fronts that rotate over the ring, one sector per day.
  var FRONTS = [
    { id: 'calm',      name: 'Calm Meridian',  effect: 'Still air. The cloud tows true.', wind: 0, evap: 0, scoopMul: 1 },
    { id: 'mist',      name: 'Mist Bloom',     effect: 'Reservoir mist is thick: scoops fill fast.', wind: 0, evap: 0, scoopMul: 1.6 },
    { id: 'sun',       name: 'Sun Zone',       effect: 'Hard sun evaporates the cloud as you tow.', wind: 0, evap: 0.55, scoopMul: 1 },
    { id: 'crosswind', name: 'Crosswind',      effect: 'Side wind bends the rope and drags you off line.', wind: 26, evap: 0, scoopMul: 1 },
    { id: 'lightning', name: 'Lightning Cell', effect: 'A fat cloud draws strikes. Keep it lean or take hull damage.', wind: 8, evap: 0, scoopMul: 1.2 },
    { id: 'dust',      name: 'Dust Wall',      effect: 'Dust eats fuel and sandblasts the hull.', wind: -14, evap: 0.2, scoopMul: 0.8 }
  ];

  // 24 feats. key is checked by the engine against season totals.
  var FEATS = [
    ['First Scoop', 'Thread a mist gate and grow the cloud'],
    ['Heavy Tow', 'Tow a cloud of 64t or more'],
    ['Full Rope', 'Fill the cloud to its tow limit'],
    ['First Rain', 'Rain on a target ring'],
    ['Valley Turned', 'Turn a valley green (80%+)'],
    ['Three Green', 'Turn 3 valleys green'],
    ['Six Green', 'Turn 6 valleys green'],
    ['Nine Green', 'Turn 9 valleys green'],
    ['Meridian Saved', 'Turn all 12 valleys green'],
    ['Contract Hand', 'Complete 6 contracts'],
    ['Contract Master', 'Complete 18 contracts'],
    ['Ledger Deep', 'Complete 27 contracts'],
    ['Sharpshooter', 'Rain 90% on target in one sortie'],
    ['No Waste', 'Finish a sortie wasting under 2t of rain'],
    ['Firefighter', 'Complete a douse contract'],
    ['Cistern Keeper', 'Complete a fill contract'],
    ['Irrigator', 'Complete an irrigate contract'],
    ['Sun Runner', 'Deliver rain through a Sun Zone'],
    ['Storm Rider', 'Deliver rain through a Lightning Cell'],
    ['Crosswind Ace', 'Deliver rain through a Crosswind'],
    ['Gentle Hands', 'Land with 95% hull or better'],
    ['Refit Bench', 'Own 8 refits'],
    ['Full Workshop', 'Own all 24 refits'],
    ['Season Saved', 'Win the season before the clock dies']
  ].map(function (f, i) { return { id: i, name: f[0], detail: f[1] }; });

  // Fork decisions: mid-flight, two numbered choices, numbers shown first.
  // fx keys: cloud (tonnes delta), greenOther (valley index + amount),
  // scrip, hull, fuel, accuracyBonus (multiplies green gain this sortie).
  var FORKS = [
    {
      id: 'ember', title: 'EMBER ORCHARD IS BURNING',
      a: { label: 'DOUSE EMBER ORCHARD NOW', note: '−30t cloud · Ember +28% green', fx: { cloud: -30, greenOther: [1, 28] } },
      b: { label: 'SAVE FOR PADDY CONTRACT', note: 'keep cloud · +40 scrip bonus', fx: { scrip: 40 } }
    },
    {
      id: 'overfill', title: 'MIST BLOOM AHEAD — OVERFILL?',
      a: { label: 'OVERFILL THE CLOUD', note: '+22t cloud · lightning risk', fx: { cloud: 22, hull: -6 } },
      b: { label: 'TOW LEAN AND SAFE', note: 'no risk · +15 scrip', fx: { scrip: 15 } }
    },
    {
      id: 'sunzone', title: 'SUN ZONE ON THE DIRECT LINE',
      a: { label: 'PUSH THROUGH THE SUN', note: '−12t evaporates · save fuel', fx: { cloud: -12, fuel: 14 } },
      b: { label: 'DIVERT AROUND IT', note: '−18 fuel · cloud stays whole', fx: { fuel: -18 } }
    },
    {
      id: 'village', title: 'A VILLAGE BEGS FOR RAIN',
      a: { label: 'RAIN ON THE VILLAGE', note: '−16t cloud · +60 scrip gratitude', fx: { cloud: -16, scrip: 60 } },
      b: { label: 'HOLD FOR THE CONTRACT', note: 'accuracy +25% this sortie', fx: { accuracyBonus: 1.25 } }
    },
    {
      id: 'rope', title: 'THE TOW ROPE IS FRAYING',
      a: { label: 'SHORTEN THE ROPE', note: '−8 hull strain · steadier tow', fx: { hull: -8, accuracyBonus: 1.15 } },
      b: { label: 'FLY GENTLE, KEEP DISTANCE', note: '−10 fuel · no strain', fx: { fuel: -10 } }
    },
    {
      id: 'seed', title: 'SEED THE CLOUD WITH SILVER?',
      a: { label: 'SEED IT NOW', note: '−25 scrip · rain +30% stronger', fx: { scrip: -25, accuracyBonus: 1.3 } },
      b: { label: 'SAVE THE SILVER', note: '+10 scrip · plain rain', fx: { scrip: 10 } }
    }
  ];

  var COUNTS = {
    valleys: VALLEYS.length, contracts: CONTRACTS.length, planes: PLANES.length,
    refits: REFITS.length, fronts: FRONTS.length, feats: FEATS.length,
    days: SEASON_DAYS
  };

  var api = {
    TITLE: TITLE, SEASON_DAYS: SEASON_DAYS, GREEN_AT: GREEN_AT,
    VALLEYS: VALLEYS, CONTRACTS: CONTRACTS, PLANES: PLANES, REFITS: REFITS,
    REFIT_SYSTEMS: REFIT_SYSTEMS, FRONTS: FRONTS, FEATS: FEATS, FORKS: FORKS,
    COUNTS: COUNTS
  };
  root.RW = root.RW || {};
  root.RW.data = api;
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
})(typeof window !== 'undefined' ? window : globalThis);
