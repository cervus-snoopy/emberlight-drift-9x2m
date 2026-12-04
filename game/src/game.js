// The mission: chart 7 worlds and log 9 sites before SOL 3 ends.
// Fuel is the clock — every burn spends it, and only two stations sell it.
// Discoveries change the next move: the Lantern's artifact doubles scan
// range, a flare forces a hiding choice, the comet is a moving payday.

import { createShip, stepShip, nearestInteractable, planetPositionNow, shipScanRange } from './ship.js';
import { buildSystem, distance, ANOMALY_COUNT } from './system.js';

export const SOL_LENGTH = 240; // seconds per sol
export const MAX_SOL = 3;
export const SCAN_COOLDOWN = 6;

export function createGame(seed) {
  const system = buildSystem(seed);
  const ship = createShip();
  return {
    seed,
    system,
    ship,
    timeSec: 0,
    sol: 1,
    solClock: 0, // seconds into the sol; displayed as 08:14 + elapsed
    solLength: SOL_LENGTH,
    scan: { active: false, t: 0, radius: 0, cooldown: 0 },
    flare: { active: false, warned: false, at: 150, endsAt: 0 },
    comet: { angle: 2.4, x: -1900, y: 300 },
    cometSprite: null,
    bodyRefs: null,
    log: [],
    nearest: null,
    over: null, // 'win' | 'adrift' | 'hull' once the mission ends
    eventsFired: {},
    mining: { active: false, target: null, t: 0 },
    muted: false,
  };
}

export function formatClock(game) {
  // The mission clock reads as a time of day starting at 08:14 on SOL 1.
  const total = 8 * 60 + 14 + game.solClock;
  const m = Math.floor(total / 60);
  const s = Math.floor(total % 60);
  return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
}

export function logDiscovery(game, text) {
  game.log.push({ when: `SOL ${game.sol} ${formatClock(game)}`, text });
  if (game.log.length > 40) game.log.shift();
}

export function worldsCharted(game) {
  return game.system.planets.filter((p) => p.charted).length;
}

export function sitesLogged(game) {
  // The 9 loggable sites: 3 derelicts + 3 asteroid fields + 3 anomalies.
  // Stations refuel (not logged) and the comet is a bonus, not a target.
  return game.system.sites.filter((s) => s.done && s.action !== 'dock' && s.kind !== 'Comet').length;
}

export function missionScore(game) {
  return game.ship.credits + game.ship.science * 25 + worldsCharted(game) * 50 + sitesLogged(game) * 40;
}

// ---- actions ----

export function tryScan(game, audio, onBanner) {
  const ship = game.ship;
  if (game.over || game.scan.cooldown > 0 || game.scan.active) return false;
  game.scan.active = true;
  game.scan.t = 0;
  game.scan.radius = shipScanRange(ship);
  game.scan.cooldown = SCAN_COOLDOWN;
  audio.scan();
  // Whatever is inside the pulse when it peaks gets charted/logged.
  const found = [];
  for (const p of game.system.planets) {
    if (p.charted) continue;
    const pos = planetPositionNow(p, game.timeSec);
    if (distance(ship.x, ship.y, pos.x, pos.y) < game.scan.radius + p.size) {
      p.charted = true;
      ship.science += 10;
      ship.credits += 40;
      found.push(`Charted ${p.name} — ${p.kind} (${p.resource}, ${p.yield})`);
    }
  }
  for (const s of game.system.sites) {
    if (s.done || s.action === 'dock') continue;
    if (distance(ship.x, ship.y, s.x, s.y) < game.scan.radius + 30) {
      s.found = true;
      s.done = true;
      ship.science += 15;
      ship.credits += 60;
      found.push(`Logged ${s.name} — ${s.kind}. ${s.note}`);
      if (s.id === 'lantern') {
        ship.scannerBoosted = true;
        found.push('ARTIFACT: the Lantern answers — scanner range +50%');
      }
    }
  }
  if (found.length > 0) {
    for (const f of found) logDiscovery(game, f);
    audio.discovery();
    onBanner('DISCOVERY', found[0], 'good', 6);
  }
  return true;
}

export function tryInteract(game, audio, onBanner) {
  const ship = game.ship;
  const near = game.nearest;
  if (game.over || !near) return false;
  if (near.action === 'mine' || near.action === 'salvage') {
    const ref = near.ref;
    if (ref.done) return false;
    game.mining.active = true;
    game.mining.target = ref;
    game.mining.t = 0;
    audio.mine();
    return true;
  }
  return false;
}

export function tryDock(game, audio, onBanner) {
  const ship = game.ship;
  const near = game.nearest;
  if (game.over || !near || near.action !== 'dock') return false;
  const cost = Math.round((100 - ship.fuel) * 0.8);
  if (ship.credits < cost) {
    onBanner('NOT ENOUGH CREDITS', `Refuel needs ${cost} CR — mine or salvage first`, 'danger', 5);
    return false;
  }
  ship.credits -= cost;
  ship.fuel = 100;
  ship.docked = near.ref.id;
  audio.dock();
  logDiscovery(game, `Docked at ${near.ref.name} — tanks full, ${cost} CR`);
  onBanner('REFUELLED', `${near.ref.name} — tanks full for ${cost} CR`, 'good', 5);
  return true;
}

// ---- per-frame update ----

export function updateGame(game, input, dt, audio, onBanner) {
  if (game.over) return;
  const ship = game.ship;
  game.timeSec += dt;
  game.solClock += dt;
  if (game.solClock >= SOL_LENGTH) {
    game.solClock = 0;
    game.sol += 1;
    if (game.sol > MAX_SOL) {
      endMission(game, 'adrift', onBanner);
      return;
    }
    logDiscovery(game, `SOL ${game.sol} begins — the Reach is still uncharted`);
  }

  // Click-to-fly: a click picks the nearest planet/site within 120, else the point.
  const click = input.takeClick();
  if (click) {
    audio.unlock();
    audio.click();
    let target = { x: click.x, y: click.y, label: 'point' };
    let bestD = 120;
    for (const p of game.system.planets) {
      const pos = planetPositionNow(p, game.timeSec);
      const d = distance(click.x, click.y, pos.x, pos.y);
      if (d < p.size + 60 && d < bestD + p.size) { target = { x: pos.x, y: pos.y, label: p.name }; bestD = d; }
    }
    for (const s of game.system.sites) {
      const d = distance(click.x, click.y, s.x, s.y);
      if (d < 90 && d < bestD) { target = { x: s.x, y: s.y, label: s.name }; bestD = d; }
    }
    ship.autopilot = target;
    ship.docked = null;
  }

  stepShip(ship, input.keys, game.system, dt, game.timeSec);
  audio.setThrust(ship.thrusting && !game.muted);

  // Scan pulse.
  if (game.scan.active) {
    game.scan.t += dt / 0.9;
    if (game.scan.t >= 1) game.scan.active = false;
  }
  if (game.scan.cooldown > 0) game.scan.cooldown -= dt;

  // Mining / salvage channel (2.5 s beside the target).
  if (game.mining.active) {
    const target = game.mining.target;
    const tx = target.x ?? planetPositionNow(target, game.timeSec).x;
    const ty = target.y ?? planetPositionNow(target, game.timeSec).y;
    const d = distance(ship.x, ship.y, tx, ty);
    if (d > 170) {
      game.mining.active = false; // drifted away
    } else {
      game.mining.t += dt;
      ship.fuel = Math.max(0, ship.fuel - 1.2 * dt);
      if (game.mining.t >= 2.5) {
        game.mining.active = false;
        target.done = true;
        target.found = true;
        if (target.kind === 'Asteroid field' || target.id?.startsWith('belt')) {
          const he = 6 + Math.floor(Math.random() * 6);
          const al = 8 + Math.floor(Math.random() * 8);
          ship.helium += he;
          ship.alloy += al;
          ship.credits += 90;
          ship.science += 5;
          logDiscovery(game, `Mined ${target.name} — +${he} Helium-3, +${al} Alloy`);
          onBanner('ORE SECURED', `${target.name}: +${he} He-3, +${al} Alloy`, 'good', 5);
        } else if (target.kind === 'Comet') {
          game.cometDone = true;
          ship.helium += 14;
          ship.credits += 120;
          ship.science += 10;
          logDiscovery(game, `Skimmed ${target.name} — +14 Helium-3`);
          onBanner('COMET SKIMMED', 'Icarus-9 gives up its helium', 'good', 5);
        } else {
          const xe = 2 + Math.floor(Math.random() * 2);
          const al = 10 + Math.floor(Math.random() * 10);
          ship.xeno += xe;
          ship.alloy += al;
          ship.credits += 110;
          ship.science += 15;
          logDiscovery(game, `Salvaged ${target.name} — +${xe} Xenocrystal, +${al} Alloy`);
          onBanner('SALVAGE', `${target.name}: +${xe} Xenocrystal`, 'good', 5);
        }
        audio.discovery();
      }
    }
  }

  // Nearest interactable for the context button.
  game.nearest = nearestInteractable(ship, game.system, game.timeSec);
  // The comet is a moving interactable, checked beside the fixed sites.
  if (!game.cometDone && distance(ship.x, ship.y, game.comet.x, game.comet.y) < 150) {
    game.nearest = {
      label: 'MINE ICARUS-9 COMET', action: 'mine',
      ref: { kind: 'Comet', name: 'ICARUS-9 COMET', x: game.comet.x, y: game.comet.y, done: false },
      d: distance(ship.x, ship.y, game.comet.x, game.comet.y),
    };
  }

  // Asteroid collision: slow bump costs hull, with a short grace window.
  // Drift rocks count the same as belt asteroids.
  const rocks = [...game.system.asteroids, ...game.system.driftRocks];
  for (const a of rocks) {
    if (distance(ship.x, ship.y, a.x, a.y) < a.size + 12) {
      if (!game.eventsFired.bump || game.timeSec - game.eventsFired.bump > 2) {
        game.eventsFired.bump = game.timeSec;
        ship.hull = Math.max(0, ship.hull - 6);
        ship.vx *= -0.4;
        ship.vy *= -0.4;
        logDiscovery(game, 'Hull scrape on a rock — −6 hull');
        audio.alarm();
      }
    }
  }

  // Solar flare: warned at SOL 1 12:30, strikes 40 s later unless shielded
  // behind a planet (within its shadow) or far from the star.
  if (!game.flare.warned && game.sol === 1 && game.solClock > 150) {
    game.flare.warned = true;
    game.flare.at = game.timeSec + 40;
    onBanner('SOLAR FLARE IN 40s', 'Hide behind a planet or ride it out past 1,200 spans', 'danger', 8);
    logDiscovery(game, 'Flare warning — Kestrel is about to spit fire');
    audio.alarm();
  }
  if (game.flare.warned && !game.flare.active && game.timeSec >= game.flare.at) {
    game.flare.active = true;
    game.flare.endsAt = game.timeSec + 12;
    const sheltered = game.system.planets.some((p) => {
      const pos = planetPositionNow(p, game.timeSec);
      return distance(ship.x, ship.y, pos.x, pos.y) < p.size + 150;
    });
    const farOut = Math.hypot(ship.x, ship.y) > 1500;
    if (!sheltered && !farOut) {
      ship.hull = Math.max(0, ship.hull - 15);
      logDiscovery(game, 'Flare caught the ship in the open — −15 hull');
      onBanner('FLARE HIT', 'Caught in the open — −15 hull', 'danger', 6);
    } else {
      logDiscovery(game, 'Flare weathered in shelter — the Reach holds its breath');
      onBanner('FLARE WEATHERED', sheltered ? 'A planet took the fire' : 'Distance took the fire', 'good', 6);
    }
  }
  if (game.flare.active && game.timeSec > game.flare.endsAt) game.flare.active = false;

  // Comet reminder the first time it nears the ship's lane.
  if (!game.eventsFired.comet && game.sol === 1 && game.solClock > 100) {
    game.eventsFired.comet = game.timeSec;
    onBanner('ICARUS-9 INBOUND', 'The comet crosses the Reach — skim it for helium', '', 6);
  }

  // Win / lose.
  if (worldsCharted(game) === 7 && sitesLogged(game) === ANOMALY_COUNT) {
    endMission(game, 'win', onBanner);
    return;
  }
  if (ship.hull <= 0) {
    endMission(game, 'hull', onBanner);
    return;
  }
  if (ship.fuel <= 0 && Math.hypot(ship.vx, ship.vy) < 5 && !ship.docked) {
    if (!game.eventsFired.dry) {
      game.eventsFired.dry = game.timeSec;
      onBanner('FUEL DRY', 'Drifting — a rescue tug costs 150 CR', 'danger', 8);
      logDiscovery(game, 'Fuel dry. Drifting on the last of the momentum.');
    }
    if (ship.credits >= 150 && game.timeSec - game.eventsFired.dry > 6) {
      ship.credits -= 150;
      ship.fuel = 40;
      game.eventsFired.dry = null;
      logDiscovery(game, 'Rescue tug refuelled the Emberlight — 150 CR');
      onBanner('RESCUED', 'A tug found you — 40 fuel for 150 CR', 'good', 6);
    }
  }
}

export function endMission(game, kind, onBanner) {
  game.over = kind;
  const ship = game.ship;
  if (kind === 'win') {
    logDiscovery(game, `REACH CHARTED — ${missionScore(game).toLocaleString('en-US')} points`);
    onBanner('REACH CHARTED', 'Every world, every site — the map is yours', 'good', 10);
  }
}

// Restart from the same seed, keeping the log's first line.
export function resetGame(game) {
  const fresh = createGame(game.seed);
  fresh.log.push({ when: `SOL 1 08:14`, text: 'SS Emberlight clears Haven Dock — chart the Reach.' });
  return fresh;
}
