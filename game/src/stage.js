// Deterministic screenshot staging: ?shot=cover|scan|storm|win&seed=1 builds
// a fixed, rich game state and freezes the simulation, so the screenshots
// are real renders of the game's own code, reproducible on every run.
// The staged states are ordinary game states — nothing is drawn by hand.

import { planetPositionNow } from './ship.js';
import { logDiscovery } from './game.js';

function seedLog(game, lines) {
  for (const line of lines) logDiscovery(game, line);
}

function nearPlanet(game, id, dx, dy) {
  const p = game.system.planets.find((q) => q.id === id);
  const pos = planetPositionNow(p, game.timeSec);
  game.ship.x = pos.x + dx;
  game.ship.y = pos.y + dy;
  game.ship.vx = 0;
  game.ship.vy = 0;
  game.ship.angle = Math.atan2(-dy, -dx) + Math.PI / 2;
  return p;
}

export function stageShot(game, hud, shot) {
  const ship = game.ship;
  game.frozen = true;
  if (shot === 'cover') {
    // t=460s: Halcyon, Tessell and Cinder share one frame — three worlds,
    // one scan ring, the ship between them.
    game.timeSec = 460;
    game.solClock = 150;
    const hal = planetPositionNow(game.system.planets.find((q) => q.id === 'halcyon'), game.timeSec);
    const tes = planetPositionNow(game.system.planets.find((q) => q.id === 'tessell'), game.timeSec);
    game.ship.x = (hal.x + tes.x) / 2;
    game.ship.y = (hal.y + tes.y) / 2;
    game.ship.vx = 0;
    game.ship.vy = 0;
    game.ship.angle = Math.PI / 4;
    ship.fuel = 68; ship.hull = 96; ship.credits = 1240;
    ship.helium = 12; ship.alloy = 18; ship.xeno = 2; ship.science = 45;
    for (const id of ['cinder', 'tessell', 'halcyon']) {
      game.system.planets.find((p) => p.id === id).charted = true;
    }
    for (const id of ['vesper', 'belt-a']) {
      const s = game.system.sites.find((q) => q.id === id);
      s.done = true; s.found = true;
    }
    game.scan.active = true;
    game.scan.t = 0.55;
    game.scan.radius = 320;
    seedLog(game, [
      'Charted CINDER — Scorched rock (Alloy, rich)',
      'Charted TESSELL — Garden world (Helium-3, steady)',
      "Salvaged VESPER'S LANTERN — +2 Xenocrystal, +14 Alloy",
      'Charted HALCYON — Ringed giant (Helium-3, rich)',
    ]);
    hud.showBanner(game, 'SIGNAL FROM THE LANTERN', 'an anomaly answers your scan — follow it, fuel is the clock', '', 600);
  } else if (shot === 'scan') {
    game.timeSec = 140;
    game.solClock = 200;
    const s = game.system.sites.find((q) => q.id === 'lantern');
    ship.x = s.x - 180; ship.y = s.y + 90;
    ship.vx = 0; ship.vy = 0;
    ship.fuel = 55; ship.hull = 92; ship.credits = 1680;
    ship.helium = 18; ship.alloy = 26; ship.xeno = 4; ship.science = 75;
    ship.scannerBoosted = true;
    for (const id of ['cinder', 'tessell', 'halcyon', 'nivalis']) {
      game.system.planets.find((p) => p.id === id).charted = true;
    }
    for (const id of ['vesper', 'marrow', 'belt-a', 'belt-b']) {
      const q = game.system.sites.find((r) => r.id === id);
      q.done = true; q.found = true;
    }
    s.done = true; s.found = true;
    game.scan.active = true;
    game.scan.t = 0.7;
    game.scan.radius = 480;
    seedLog(game, [
      'Charted NIVALIS — Ice world (Xenocrystal, rare)',
      "Salvaged MARROW HULK — +3 Xenocrystal, +18 Alloy",
      'Mined SHATTER BELT β — +9 Helium-3, +12 Alloy',
      'ARTIFACT: the Lantern answers — scanner range +50%',
      'Logged THE LANTERN — Anomaly. A light with no source.',
    ]);
    hud.showBanner(game, 'ANOMALY FOUND: THE LANTERN', 'scanner range +50% — the far dark just got closer', 'good', 600);
  } else if (shot === 'storm') {
    game.timeSec = 190;
    game.solClock = 150;
    nearPlanet(game, 'ember', -200, 90);
    ship.fuel = 41; ship.hull = 82; ship.credits = 940;
    ship.helium = 8; ship.alloy = 22; ship.xeno = 1; ship.science = 30;
    for (const id of ['cinder', 'tessell']) {
      game.system.planets.find((p) => p.id === id).charted = true;
    }
    const beltA = game.system.sites.find((q) => q.id === 'belt-a');
    beltA.done = true; beltA.found = true;
    game.flare.active = true;
    game.flare.endsAt = game.timeSec + 12;
    seedLog(game, [
      'Charted CINDER — Scorched rock (Alloy, rich)',
      'Flare warning — Kestrel is about to spit fire',
      'Mined SHATTER BELT α — +7 Helium-3, +11 Alloy',
      'Hull scrape on a rock — −6 hull',
    ]);
    hud.showBanner(game, 'SOLAR FLARE — HIDE BEHIND A PLANET', '12 seconds of fire — Ember takes the hit, or you do', 'danger', 600);
  } else if (shot === 'win') {
    game.timeSec = 300;
    game.solClock = 60;
    game.sol = 3;
    nearPlanet(game, 'vigil', -220, 60);
    ship.fuel = 34; ship.hull = 88; ship.credits = 2840;
    ship.helium = 31; ship.alloy = 64; ship.xeno = 9; ship.science = 120;
    ship.scannerBoosted = true;
    for (const p of game.system.planets) p.charted = true;
    for (const s of game.system.sites) {
      if (s.action !== 'dock') { s.done = true; s.found = true; }
    }
    seedLog(game, [
      'Charted PELAGIA — Ocean world (Helium-3, steady)',
      'Charted VIGIL — Frozen watch (Xenocrystal, rich)',
      'Logged RELIC GATE — Anomaly. Older than the Reach.',
      'REACH CHARTED — 4,190 points',
    ]);
    game.over = 'win';
    game.overShown = true; // the staged overlay stays; the ticker must not redo it
    hud.showEnd('win', [
      'REACH CHARTED — every world, every site',
      `◈ 2,840 CR   ✦ 120 science   7/7 worlds   9/9 sites`,
      `Fuel 34 · Hull 88 · SOL 3 09:14 — the map is yours`,
    ]);
  }
  // Keep the banner up for the screenshot regardless of the clock.
  game.frozen = true;
}

export function shotName(shot) {
  return ['cover', 'scan', 'storm', 'win'].includes(shot) ? shot : null;
}
