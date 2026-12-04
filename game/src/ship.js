// The ship: SS Emberlight. Newtonian drift with a gentle hand — thrust adds
// velocity, a small drag keeps it controllable, and the star and planets pull
// weakly so a close pass bends the route (a slingshot saves fuel).

import { distance } from './system.js';

export const SHIP = {
  thrustAccel: 260, // world units per second^2 at full thrust
  maxSpeed: 340,
  drag: 0.12, // per second, gentle
  fuelBurn: 7.5, // fuel per second of thrust
  scanRange: 320,
  scanRangeBoosted: 480,
  dockRange: 90,
  mineRange: 110,
  salvageRange: 110,
};

export function createShip() {
  return {
    x: 560, y: -420, vx: 0, vy: 0, angle: -Math.PI / 2,
    thrusting: false, autopilot: null, // { x, y, label } or null
    fuel: 100, hull: 100, credits: 120, helium: 0, alloy: 0, xeno: 0,
    science: 0, scannerBoosted: false, docked: null, mining: null,
    trail: [], // recent positions for the engine trail
  };
}

export function shipScanRange(ship) {
  return ship.scannerBoosted ? SHIP.scanRangeBoosted : SHIP.scanRange;
}

// One physics step. `input` is { up, down, left, right } thrust keys.
// Returns events the game loop should announce: 'thrust' while burning.
export function stepShip(ship, input, system, dt, timeSec) {
  let ax = 0;
  let ay = 0;
  if (input.up) ay -= 1;
  if (input.down) ay += 1;
  if (input.left) ax -= 1;
  if (input.right) ax += 1;

  // Autopilot: steer toward the target and brake on arrival.
  if (ship.autopilot && !ship.docked) {
    const dx = ship.autopilot.x - ship.x;
    const dy = ship.autopilot.y - ship.y;
    const d = Math.hypot(dx, dy);
    const speed = Math.hypot(ship.vx, ship.vy);
    if (d < 70) {
      ship.autopilot = null; // arrived
    } else {
      const want = Math.min(SHIP.maxSpeed * 0.8, d * 1.2);
      const tx = (dx / d) * want;
      const ty = (dy / d) * want;
      ax = (tx - ship.vx) / SHIP.thrustAccel;
      ay = (ty - ship.vy) / SHIP.thrustAccel;
      const m = Math.hypot(ax, ay);
      if (m > 1) { ax /= m; ay /= m; }
      if (speed < 8 && d > 200) { ax = dx / d; ay = dy / d; }
    }
  }

  const mag = Math.hypot(ax, ay);
  ship.thrusting = false;
  if (mag > 0.01) ship.docked = null; // any burn undocks the ship
  if (mag > 0.01 && ship.fuel > 0 && !ship.docked) {
    ax /= Math.max(mag, 1);
    ay /= Math.max(mag, 1);
    ship.vx += ax * SHIP.thrustAccel * dt;
    ship.vy += ay * SHIP.thrustAccel * dt;
    ship.fuel = Math.max(0, ship.fuel - SHIP.fuelBurn * dt);
    ship.angle = Math.atan2(ay, ax) + Math.PI / 2;
    ship.thrusting = true;
  }

  // Gravity: the star pulls everywhere, planets only up close. Weak on purpose.
  const starD = Math.max(140, distance(ship.x, ship.y, 0, 0));
  const starPull = 42000 / (starD * starD);
  ship.vx += (-ship.x / starD) * starPull * dt * 60;
  ship.vy += (-ship.y / starD) * starPull * dt * 60;
  for (const p of system.planets) {
    const pos = planetPositionNow(p, timeSec);
    const pd = distance(ship.x, ship.y, pos.x, pos.y);
    if (pd < p.size + 260 && pd > p.size + 4) {
      const pull = 26000 / (pd * pd);
      ship.vx += ((pos.x - ship.x) / pd) * pull * dt * 60;
      ship.vy += ((pos.y - ship.y) / pd) * pull * dt * 60;
    }
  }

  // Drag and speed cap.
  const dragF = Math.max(0, 1 - SHIP.drag * dt);
  ship.vx *= dragF;
  ship.vy *= dragF;
  const speed = Math.hypot(ship.vx, ship.vy);
  if (speed > SHIP.maxSpeed) {
    ship.vx = (ship.vx / speed) * SHIP.maxSpeed;
    ship.vy = (ship.vy / speed) * SHIP.maxSpeed;
  }

  ship.x += ship.vx * dt;
  ship.y += ship.vy * dt;

  // Soft wall at the edge of the Reach.
  const r = Math.hypot(ship.x, ship.y);
  if (r > 2500) {
    ship.x *= 2500 / r;
    ship.y *= 2500 / r;
    ship.vx *= -0.3;
    ship.vy *= -0.3;
  }

  // Engine trail (positions only; the renderer draws it).
  ship.trail.push({ x: ship.x, y: ship.y });
  if (ship.trail.length > 26) ship.trail.shift();
  return ship.thrusting;
}

export function planetPositionNow(planet, timeSec) {
  const a = planet.phase + planet.speed * timeSec;
  return { x: Math.cos(a) * planet.orbit, y: Math.sin(a) * planet.orbit };
}

// Nearest thing worth interacting with, for the context button.
export function nearestInteractable(ship, system, timeSec) {
  let best = null;
  let bestD = Infinity;
  const consider = (x, y, range, label, action, ref) => {
    const d = distance(ship.x, ship.y, x, y);
    if (d < range && d < bestD) { bestD = d; best = { label, action, ref, d }; }
  };
  for (const p of system.planets) {
    const pos = planetPositionNow(p, timeSec);
    consider(pos.x, pos.y, p.size + 120, `SCAN ${p.name}`, 'scan-planet', p);
  }
  for (const s of system.sites) {
    const range = s.action === 'dock' ? 170 : 150;
    consider(s.x, s.y, range, `${s.action.toUpperCase()} ${s.name}`, s.action, s);
  }
  return best;
}
