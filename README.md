# RAINWRIGHT — Tow a Living Cloud Over the Dry Meridian: 12 Valleys, 36 Contracts, 3 Tug Planes, 24 Refits, One Drought Clock

[![make.fun bounty](https://make.fun/badge/best-flight-game-20261219-1200.svg)](https://make.fun/bounty/best-flight-game-20261219-1200)
[![rank](https://make.fun/badge/best-flight-game-20261219-1200/zenryumaken/rainwright/rank.svg)](https://make.fun/bounty/best-flight-game-20261219-1200)
[![reward](https://make.fun/badge/best-flight-game-20261219-1200/zenryumaken/rainwright/reward.svg)](https://make.fun/bounty/best-flight-game-20261219-1200)

**You don't drop water — you tow the rain itself behind your plane and choose
which dying valley gets to live.**

The Dry Meridian is a ring of **12 terraced valleys** around a single mist
reservoir, in the last **30 days** before the drought clock runs out. Every
morning you pick a contract, take off from the terraced strip, thread the
glowing **mist gates** over the reservoir to grow your living cloud tonne by
tonne, then tow it — rope bending in the crosswind, sun zones evaporating it
as you fly — to the valley that needs it most. Mid-flight, fork decisions
force the question no other flight game asks: *douse the burning Ember
Orchard now, or save the cloud for the paddy contract?* Rain on the target
ring and watch the valley turn from cracked brown to green in a hard
split-line under your rain shaft. Land, read the flight recorder, spend your
scrip on refits, and go again. Turn all 12 valleys green before day 30, or
the clock wins.

## What's in the season

- **12 named valleys** — Saltpan Flats, Ember Orchards, Indigo Paddies,
  Copper Millet Steps, Verdigris Vineyards, Ochre Wheat Steps, Saffron
  Terraces, Pomegranate Courts, Teal Reedbeds, Amber Apiary Slopes, Violet
  Lavender Ridges, Pearl Barley Bowls — each with its own crop, colours and
  thirst, shown on the ring season map with live green %.
- **36 contracts** (3 per valley: irrigate to a mark, douse the firebreak,
  fill the cistern), tracked in the contract ledger. The ledger holds more
  contracts than one 30-day season can clear, so chase it deep for scrip
  and score — the season itself is won by turning all 12 valleys green
  before the clock dies, not by clearing every contract.
- **3 tug planes** — SPARROW (fast scout, tow 52t), HERON (balanced rain tug,
  tow 74t), BUFFALO (heavy cloud hauler, tow 98t) — with different speed,
  tow strength and scoop width.
- **24 refits** across 6 systems (tow rope, scoop, engine, hull, tanks, rain
  gear), each with a real stat effect.
- **6 weather fronts** rotating over the ring: Calm Meridian, Mist Bloom,
  Sun Zone, Crosswind, Lightning Cell, Dust Wall.
- **24 feats**, a flight-recorder debrief after every sortie, a pilot log,
  and one 30-day drought clock. Every count above is generated from the same
  data tables the game ships (`game/src/data.js`), so the numbers in this
  README, the title and the screenshots can never drift from the game.

## How to play

Open `game/index.html` in a desktop browser — fully offline, no network, no
install. Or serve it locally: `node serve.ts` then visit
`http://localhost:8077/`.

- **Season map:** click a valley wedge to select it (click again to cycle
  its 3 contracts), click a tug plane to buy/fly it, click a refit system to
  fit the next tier, then **LAUNCH SORTIE** (or press Enter).
- **Fly:** Arrow keys / WASD pitch and bank, Shift/Ctrl throttle, mouse
  steers and holding the mouse button rains.
- **Scoop:** thread the mist gates over the reservoir — each one grows the
  cloud. Watch the CLOUD gauge: a fat cloud drags, evaporates in sun zones
  and draws lightning.
- **Decide:** when a fork card appears, press **1** or **2**. Both outcomes
  show their numbers before you commit.
- **Rain:** hold **Space** over the green target ring. On-target rain greens
  the valley; off-target rain is wasted tonnes.
- **Land:** come in low and slow over the lit terraced strip. Rough arrivals
  cost hull; hull 0 or day 31 ends the season.
- **P** pause · **M** mute · season auto-saves in the browser.

Deterministic seeded simulation (`game/src/engine.js`, pure and
Node-testable): `node tools/sim-test.mjs` plays full seasons headlessly and
asserts the win is reachable, the drought-clock loss is reachable, fork
choices diverge, and the same seed always produces the same season.
Screenshot scenes are deterministic too: `game/index.html?shot=cover`,
`?shot=scoop`, `?shot=season`, `?shot=saved` (1280×800, see `shots.json`).

## Layout

```
main.ts            dossier builder (buildDossier, bounty caps)
vendor/            makefun-game.ts, copied from the kit unchanged
serve.ts           tiny static server for local play / screenshot renders
shots.json         the 4 screenshot scenes, 1280x800
screenshots/       1-cover.jpg 2-scoop.jpg 3-season.jpg 4-saved.jpg
game/index.html    shell (offline, keyboard + mouse)
game/src/data.js   12 valleys, 36 contracts, 3 planes, 24 refits, 6 fronts, 24 feats
game/src/engine.js deterministic simulation + scoring + fork events
game/src/render.js pseudo-3D chase renderer, living cloud, lit instruments
game/src/audio.js  WebAudio-synthesised engine / rain / chimes, no audio files
game/src/main.js   screens, input, staged shot scenes, save game
tools/sim-test.mjs headless season tests
```

Built for the [make.fun best flight game bounty](https://make.fun/bounty/best-flight-game-20261219-1200?ref=eeggzeyh).
MIT licensed — see `LICENSE`.
