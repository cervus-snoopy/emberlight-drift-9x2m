// The Kestrel Reach: one star, seven worlds, twelve sites worth reaching.
// Every name, colour and orbit here is original fiction written for this game.
// Positions are world coordinates; the star sits at (0, 0) and the camera
// follows the ship. Distances are in "spans" (1 span = 1 world unit).

import { makeRng, range, rangeInt } from './rng.js';

export const WORLD_RADIUS = 2600;
export const WORLD_NAMES = {
  star: 'Kestrel',
  system: 'The Kestrel Reach',
  ship: 'SS Emberlight',
};

export const PLANETS = [
  { id: 'cinder',   name: 'CINDER',   kind: 'Scorched rock',   orbit: 420,  size: 26, color: 0xc96a3b, speed: 0.021,  phase: 0.4, resource: 'Alloy',       yield: 'rich',   blurb: 'Furnace winds strip its cliffs to bare alloy.' },
  { id: 'tessell',  name: 'TESSELL',  kind: 'Garden world',   orbit: 640,  size: 34, color: 0x4fae5f, speed: 0.015,  phase: 2.1, resource: 'Helium-3',    yield: 'steady', blurb: 'Rain-fed valleys; its skies bleed helium.' },
  { id: 'halcyon',  name: 'HALCYON',  kind: 'Ringed giant',   orbit: 920,  size: 58, color: 0xd9a45b, speed: 0.010,  phase: 4.4, resource: 'Helium-3',    yield: 'rich',   blurb: 'Its rings are a river of frozen gas.' },
  { id: 'nivalis',  name: 'NIVALIS',  kind: 'Ice world',      orbit: 1180, size: 30, color: 0x9fd4e8, speed: 0.008,  phase: 1.2, resource: 'Xenocrystal', yield: 'rare',   blurb: 'Crystal blooms under the permafrost.' },
  { id: 'ember',    name: 'EMBER',    kind: 'Desert world',   orbit: 1450, size: 32, color: 0xd97b4f, speed: 0.0065, phase: 5.6, resource: 'Alloy',       yield: 'steady', blurb: 'Dune seas hide the bones of old rovers.' },
  { id: 'pelagia',  name: 'PELAGIA',  kind: 'Ocean world',    orbit: 1720, size: 38, color: 0x3f7fd1, speed: 0.005,  phase: 3.0, resource: 'Helium-3',    yield: 'steady', blurb: 'One ocean, no shore; its tides sing.' },
  { id: 'vigil',    name: 'VIGIL',    kind: 'Frozen watch',   orbit: 2050, size: 24, color: 0xb9c4d6, speed: 0.0038, phase: 0.9, resource: 'Xenocrystal', yield: 'rich',   blurb: 'The far watchpost. Something orbits with it.' },
];

export const SITES = [
  { id: 'haven',    name: 'HAVEN DOCK',      kind: 'Refuel station', x: 560,  y: -260, color: 0x7fd4a8, action: 'dock',    note: 'Fuel here. The keeper trades in stories.' },
  { id: 'farlight', name: 'FARLIGHT DEPOT', kind: 'Refuel station', x: -1380, y: 1080, color: 0x7fd4a8, action: 'dock',    note: 'Last fuel before the dark.' },
  { id: 'vesper',   name: "VESPER'S LANTERN", kind: 'Derelict',      x: 980,  y: 420,  color: 0xe8c25a, action: 'salvage', note: 'A lantern-ship, dark for forty years.' },
  { id: 'marrow',   name: 'MARROW HULK',    kind: 'Derelict',      x: -760, y: -820, color: 0xe8c25a, action: 'salvage', note: 'A mining hulk, split along its spine.' },
  { id: 'choir',    name: 'CHOIR WRECK',    kind: 'Derelict',      x: 1560, y: -1180, color: 0xe8c25a, action: 'salvage', note: 'Its choir still hums on dead power.' },
  { id: 'belt-a',   name: 'SHATTER BELT α', kind: 'Asteroid field', x: 240,  y: 1330, color: 0xc9a06a, action: 'mine',    note: 'Fresh break-up. Alloy by the tonne.' },
  { id: 'belt-b',   name: 'SHATTER BELT β', kind: 'Asteroid field', x: -1290, y: -240, color: 0xc9a06a, action: 'mine',    note: 'Slow tumble, easy pickings.' },
  { id: 'belt-c',   name: 'SHATTER BELT γ', kind: 'Asteroid field', x: 1900, y: 900,  color: 0xc9a06a, action: 'mine',    note: 'Ice-rock mix. Watch the big ones.' },
  { id: 'lantern',  name: 'THE LANTERN',    kind: 'Anomaly',       x: -420, y: 1560, color: 0xb78ef0, action: 'scan',    note: 'A light with no source. It answers scans.' },
  { id: 'whisper',  name: 'THE WHISPER',    kind: 'Anomaly',       x: 1330, y: -420, color: 0xb78ef0, action: 'scan',    note: 'A signal that counts down. To what?' },
  { id: 'icarus',   name: 'ICARUS-9 COMET', kind: 'Comet',         x: -1900, y: 300, color: 0x8fd8e8, action: 'mine',    note: 'Passes once a sol. Its tail is pure helium.' },
  { id: 'relic',    name: 'RELIC GATE',     kind: 'Anomaly',       x: 300,  y: -1980, color: 0xb78ef0, action: 'scan',    note: 'Older than the Reach. It is listening.' },
];

export const ANOMALY_COUNT = 9; // the 9 sites to log: 3 derelicts + 3 asteroid fields + 3 anomalies (stations + comet excluded)
export const HAZARDS = [
  'Solar flares', 'Asteroid strikes', 'Fuel starvation', 'Comet crossings', 'Signal static',
];
export const CONTENT_LINE = '7 worlds × 12 sites · 9 anomalies · 5 hazards · 3 endings · 40 asteroids';

// Build a fresh system state from a seed. Planets keep their orbit and phase;
// asteroids are scattered deterministically along the belt ring.
export function buildSystem(seed) {
  const rng = makeRng(seed);
  const planets = PLANETS.map((p) => ({ ...p, angle: p.phase, charted: false, scanned: false }));
  const sites = SITES.map((s) => ({ ...s, found: false, done: false }));
  const asteroids = [];
  for (let i = 0; i < 40; i++) {
    const a = range(rng, 0, Math.PI * 2);
    const r = range(rng, 1290, 1420);
    asteroids.push({
      x: Math.cos(a) * r, y: Math.sin(a) * r,
      size: range(rng, 5, 16), spin: range(rng, -0.02, 0.02),
      rot: range(rng, 0, Math.PI * 2), drift: range(rng, 2, 9),
      angle: a, orbit: r,
    });
  }
  const stars = [];
  for (let i = 0; i < 260; i++) {
    stars.push({
      x: range(rng, -WORLD_RADIUS, WORLD_RADIUS),
      y: range(rng, -WORLD_RADIUS, WORLD_RADIUS),
      size: range(rng, 0.6, 2.2), tw: range(rng, 0, Math.PI * 2),
      layer: rangeInt(rng, 1, 3),
    });
  }
  // Drift rocks: lone hazards scattered through the Reach, outside the belt.
  const driftRocks = [];
  for (let i = 0; i < 12; i++) {
    const a = range(rng, 0, Math.PI * 2);
    const r = range(rng, 500, 2000);
    driftRocks.push({
      x: Math.cos(a) * r, y: Math.sin(a) * r,
      size: range(rng, 6, 14), rot: range(rng, 0, Math.PI * 2),
    });
  }
  // Nebula clouds: big soft colour fields so deep space never reads as void.
  const nebulae = [
    { x: -900, y: -700, r: 620, color: 0x5a3a8a },
    { x: 1100, y: 600, r: 700, color: 0x1a5a6a },
    { x: 300, y: 1500, r: 560, color: 0x8a4a2a },
    { x: -1500, y: 1200, r: 640, color: 0x3a4a8a },
    { x: 1600, y: -1100, r: 520, color: 0x6a2a5a },
  ];
  return { seed, planets, sites, asteroids, stars, driftRocks, nebulae, cometAngle: 2.4 };
}

export function planetPosition(planet, timeSec) {
  const a = planet.phase + planet.speed * timeSec;
  return { x: Math.cos(a) * planet.orbit, y: Math.sin(a) * planet.orbit, angle: a };
}

export function distance(ax, ay, bx, by) {
  return Math.hypot(ax - bx, ay - by);
}
