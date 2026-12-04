// Drawing the Reach: starfield, star, orbits, planets, sites, asteroids,
// the ship and its scan ring. All art is procedural Graphics — no images,
// so the game loads nothing over the network and nothing at all from disk.

import { Container, Graphics, Text } from 'pixi.js';
import { planetPositionNow } from './ship.js';
import { distance } from './system.js';

const LABEL_STYLE = {
  fontFamily: 'Trebuchet MS, Verdana, sans-serif', fontSize: 12, fill: 0xf4e8c8,
  fontWeight: 'bold', stroke: { color: 0x05070f, width: 3 },
};
const SUB_STYLE = {
  fontFamily: 'Trebuchet MS, Verdana, sans-serif', fontSize: 10, fill: 0xaac4e8,
  stroke: { color: 0x05070f, width: 3 },
};

export function createSpaceLayer(app) {
  const world = new Container();
  const sky = new Container();
  const orbits = new Graphics();
  const bodies = new Container();
  const fx = new Graphics(); // scan rings, target lines, trails (redrawn per frame)
  world.addChild(sky, orbits, bodies, fx);
  app.stage.addChild(world);
  return { world, sky, orbits, bodies, fx };
}

// Static-ish layers, rebuilt only when the system changes (cheap enough to
// rebuild once at start; planets move, so they live in `bodies` and are
// repositioned per frame instead of redrawn).
export function buildSky(space, system) {
  const g = new Graphics();
  // Nebula clouds first (behind the stars): soft radial washes of colour.
  for (const n of system.nebulae) {
    g.circle(n.x, n.y, n.r).fill({ color: n.color, alpha: 0.16 });
    g.circle(n.x, n.y, n.r * 0.6).fill({ color: n.color, alpha: 0.13 });
  }
  for (const s of system.stars) {
    const a = 0.35 + 0.55 * Math.abs(Math.sin(s.tw));
    g.circle(s.x, s.y, s.size).fill({ color: s.layer === 1 ? 0xffffff : 0x9db8e8, alpha: a });
  }
  space.sky.removeChildren();
  space.sky.addChild(g);

  const o = space.orbits;
  o.clear();
  o.circle(0, 0, 92).fill({ color: 0xffd27a, alpha: 0.08 });
  for (const p of system.planets) {
    o.circle(0, 0, p.orbit).stroke({ color: 0x3a4a6e, width: 1, alpha: 0.55 });
  }
  // Asteroid belt ring.
  o.circle(0, 0, 1355).stroke({ color: 0x6a5a3a, width: 10, alpha: 0.25 });
}

function planetSprite(planet) {
  const g = new Graphics();
  const c = planet.color;
  g.circle(0, 0, planet.size).fill(c);
  // Terminator: a darker half-disc so the planet reads as a sphere.
  g.circle(-planet.size * 0.25, -planet.size * 0.25, planet.size * 0.85)
    .fill({ color: 0x05070f, alpha: 0.28 });
  g.circle(0, 0, planet.size).stroke({ color: 0xffffff, width: 1, alpha: 0.25 });
  // Surface marks: two darker patches, deterministic per planet.
  const seed = planet.name.charCodeAt(0) + planet.name.charCodeAt(1);
  const px = ((seed * 37) % 100) / 100 - 0.5;
  const py = ((seed * 91) % 100) / 100 - 0.5;
  g.ellipse(px * planet.size, py * planet.size, planet.size * 0.45, planet.size * 0.28)
    .fill({ color: 0x05070f, alpha: 0.18 });
  if (planet.id === 'halcyon') {
    g.ellipse(0, 0, planet.size * 1.9, planet.size * 0.42)
      .stroke({ color: 0xe8c98a, width: 5, alpha: 0.9 });
    g.ellipse(0, 0, planet.size * 2.3, planet.size * 0.55)
      .stroke({ color: 0xe8c98a, width: 2, alpha: 0.5 });
  }
  if (planet.id === 'nivalis' || planet.id === 'vigil') {
    g.circle(0, -planet.size * 0.7, planet.size * 0.45).fill({ color: 0xffffff, alpha: 0.55 });
  }
  return g;
}

function siteSprite(site) {
  const g = new Graphics();
  if (site.action === 'dock') {
    g.rect(-16, -10, 32, 20).fill(0x2a4a3a).stroke({ color: 0x7fd4a8, width: 2 });
    g.rect(-6, -16, 12, 6).fill(0x7fd4a8);
    g.circle(0, 0, 4).fill(0x7fd4a8);
  } else if (site.action === 'salvage') {
    g.poly([-14, 6, 0, -12, 14, 6, 6, 6, 0, 12, -6, 6]).fill(0x4a3a1a).stroke({ color: 0xe8c25a, width: 2 });
    g.circle(0, 0, 3).fill(0xe8c25a);
  } else if (site.action === 'mine') {
    g.regularPoly(0, 0, 12, 6).fill(0x5a4a3a).stroke({ color: 0xc9a06a, width: 2 });
    g.circle(-4, -3, 3).fill(0xc9a06a);
    g.circle(5, 4, 2).fill(0xc9a06a);
  } else {
    // anomaly: a pulsing diamond
    g.poly([0, -14, 10, 0, 0, 14, -10, 0]).fill({ color: 0xb78ef0, alpha: 0.85 })
      .stroke({ color: 0xffffff, width: 1.5 });
    g.circle(0, 0, 3).fill(0xffffff);
  }
  return g;
}

export function buildBodies(space, system) {
  space.bodies.removeChildren();
  const star = new Graphics();
  star.circle(0, 0, 88).fill(0xffc46a);
  star.circle(0, 0, 70).fill(0xffd98a);
  star.circle(0, 0, 52).fill(0xfff2b0);
  star.circle(0, 0, 88).stroke({ color: 0xffe9a8, width: 2, alpha: 0.7 });
  const starLabel = new Text({ text: 'KESTREL', style: { ...LABEL_STYLE, fontSize: 13 } });
  starLabel.anchor.set(0.5, 0);
  starLabel.position.set(0, 96);
  space.bodies.addChild(star, starLabel);

  const refs = { planets: new Map(), sites: new Map(), asteroids: [] };
  for (const p of system.planets) {
    const holder = new Container();
    const sprite = planetSprite(p);
    const label = new Text({ text: p.name, style: LABEL_STYLE });
    label.anchor.set(0.5, 0);
    label.position.set(0, p.size + 6);
    const sub = new Text({ text: p.kind, style: SUB_STYLE });
    sub.anchor.set(0.5, 0);
    sub.position.set(0, p.size + 21);
    const mark = new Text({ text: '', style: { ...LABEL_STYLE, fill: 0x7fd4a8, fontSize: 13 } });
    mark.anchor.set(0.5, 0);
    mark.position.set(0, -p.size - 22);
    holder.addChild(sprite, label, sub, mark);
    space.bodies.addChild(holder);
    refs.planets.set(p.id, { holder, mark });
  }
  for (const s of system.sites) {
    const holder = new Container();
    holder.position.set(s.x, s.y);
    const sprite = siteSprite(s);
    const label = new Text({ text: s.name, style: { ...LABEL_STYLE, fontSize: 11 } });
    label.anchor.set(0.5, 0);
    label.position.set(0, 18);
    const sub = new Text({ text: s.kind, style: SUB_STYLE });
    sub.anchor.set(0.5, 0);
    sub.position.set(0, 31);
    holder.addChild(sprite, label, sub);
    space.bodies.addChild(holder);
    refs.sites.set(s.id, { holder });
  }
  for (const a of system.asteroids) {
    const g = new Graphics();
    g.regularPoly(0, 0, a.size, 6).fill(0x8a7a66).stroke({ color: 0x5a4a3a, width: 1 });
    g.position.set(a.x, a.y);
    g.rotation = a.rot;
    space.bodies.addChild(g);
    refs.asteroids.push(g);
  }
  for (const r of system.driftRocks) {
    const g = new Graphics();
    g.regularPoly(0, 0, r.size, 5).fill(0x7a6a58).stroke({ color: 0x4a3a2a, width: 1 });
    g.position.set(r.x, r.y);
    g.rotation = r.rot;
    space.bodies.addChild(g);
  }
  return refs;
}

// Ship: a white-orange dart with a gold canopy, drawn once, moved per frame.
export function buildShipSprite() {
  const ship = new Container();
  const hull = new Graphics();
  hull.poly([0, -16, 11, 12, 5, 8, 0, 4, -5, 8, -11, 12])
    .fill(0xf4f0e8).stroke({ color: 0xd97b2f, width: 2 });
  hull.circle(0, -4, 4).fill(0xffd27a);
  hull.rect(-8, 10, 4, 5).fill(0xd97b2f);
  hull.rect(4, 10, 4, 5).fill(0xd97b2f);
  const flame = new Graphics();
  flame.position.set(0, 14);
  ship.addChild(flame, hull);
  ship.userData = { flame };
  return ship;
}

// The ship's name label lives outside the ship sprite so it never rotates
// with the hull; main.js positions it under the ship every frame.
export function buildShipLabel() {
  const label = new Text({
    text: 'SS EMBERLIGHT',
    style: {
      fontFamily: 'Trebuchet MS, Verdana, sans-serif', fontSize: 11, fill: 0xf4e8c8,
      fontWeight: 'bold', stroke: { color: 0x05070f, width: 3 },
    },
  });
  label.anchor.set(0.5, 0);
  return label;
}

export function drawFlame(ship, thrusting, timeSec) {
  const flame = ship.userData.flame;
  flame.clear();
  if (!thrusting) return;
  const len = 14 + Math.sin(timeSec * 31) * 4;
  flame.poly([0, 0, -5, len * 0.6, 0, len, 5, len * 0.6])
    .fill({ color: 0xffb347, alpha: 0.95 });
  flame.poly([0, 0, -2.5, len * 0.45, 0, len * 0.7, 2.5, len * 0.45])
    .fill({ color: 0xfff2b0, alpha: 0.95 });
}

// Per-frame effects: engine trail, scan ring, autopilot line, target marker.
// Redrawn every frame on one Graphics; the static world is never redrawn.
export function drawEffects(space, game, timeSec, dt) {
  const fx = space.fx;
  const ship = game.ship;
  fx.clear();
  // Engine trail.
  const trail = ship.trail;
  for (let i = 1; i < trail.length; i++) {
    const a = (i / trail.length) * 0.5;
    fx.moveTo(trail[i - 1].x, trail[i - 1].y).lineTo(trail[i].x, trail[i].y)
      .stroke({ color: 0xffb347, width: 2, alpha: a });
  }
  // Scan ring.
  if (game.scan.active) {
    const t = game.scan.t; // 0..1
    const r = 40 + t * game.scan.radius;
    fx.circle(ship.x, ship.y, r).stroke({ color: 0x7fd4e8, width: 2.5, alpha: 1 - t * 0.7 });
    fx.circle(ship.x, ship.y, game.scan.radius).stroke({ color: 0x7fd4e8, width: 1, alpha: 0.35 });
    fx.circle(ship.x, ship.y, 6).stroke({ color: 0xffffff, width: 1.5 });
  }
  // Autopilot route.
  if (ship.autopilot) {
    const tx = ship.autopilot.x;
    const ty = ship.autopilot.y;
    fx.moveTo(ship.x, ship.y).lineTo(tx, ty)
      .stroke({ color: 0x7fd4a8, width: 1.5, alpha: 0.7 });
    fx.circle(tx, ty, 12 + Math.sin(timeSec * 5) * 3).stroke({ color: 0x7fd4a8, width: 2 });
    fx.moveTo(tx - 18, ty).lineTo(tx + 18, ty).stroke({ color: 0x7fd4a8, width: 2 });
    fx.moveTo(tx, ty - 18).lineTo(tx, ty + 18).stroke({ color: 0x7fd4a8, width: 2 });
  }
  // Solar flare wash, centred on the ship.
  if (game.flare.active) {
    fx.rect(ship.x - 700, ship.y - 400, 1400, 800)
      .fill({ color: 0xff5a2a, alpha: 0.06 + 0.04 * Math.sin(timeSec * 9) });
  }
  // Asteroid drift (scaled by dt; frozen frames pass dt 0 and hold still).
  for (let i = 0; i < game.system.asteroids.length; i++) {
    const a = game.system.asteroids[i];
    const g = game.bodyRefs.asteroids[i];
    if (!g) continue;
    a.angle += (a.drift / a.orbit) * dt;
    a.x = Math.cos(a.angle) * a.orbit;
    a.y = Math.sin(a.angle) * a.orbit;
    a.rot += a.spin;
    g.position.set(a.x, a.y);
    g.rotation = a.rot;
  }
  // Planet positions + charted marks.
  for (const p of game.system.planets) {
    const pos = planetPositionNow(p, timeSec);
    const ref = game.bodyRefs.planets.get(p.id);
    if (!ref) continue;
    ref.holder.position.set(pos.x, pos.y);
    ref.mark.text = p.charted ? '✓ CHARTED' : '';
  }
  // Comet.
  if (game.comet) {
    const c = game.comet;
    c.angle += 0.004;
    c.x = Math.cos(c.angle) * 2100;
    c.y = Math.sin(c.angle) * 2100;
    if (game.cometSprite) game.cometSprite.position.set(c.x, c.y);
  }
}

export function distanceToShipLabel(ship, x, y) {
  return Math.round(distance(ship.x, ship.y, x, y));
}
