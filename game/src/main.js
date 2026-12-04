// Boot: build the Reach, wire input/audio/HUD, run the ticker.
// ?seed=N picks the map, ?shot=cover|scan|storm|win stages a frozen scene
// for screenshots. No network request is ever made: PixiJS is vendored,
// art is procedural, sound is synthesized.

import { Application, Graphics } from 'pixi.js';
import { createGame, updateGame, tryScan, tryInteract, tryDock, resetGame, logDiscovery } from './game.js';
import { createHud, VIEW_W, VIEW_H } from './hud.js';
import { createInput } from './input.js';
import { createAudio } from './audio.js';
import { createSpaceLayer, buildSky, buildBodies, buildShipSprite, buildShipLabel, drawFlame, drawEffects } from './render-space.js';
import { stageShot, shotName } from './stage.js';

const params = new URLSearchParams(window.location.search);
const seed = Number(params.get('seed') || '1') || 1;
const shot = shotName(params.get('shot') || '');

const app = new Application();
await app.init({
  width: VIEW_W,
  height: VIEW_H,
  resizeTo: window,
  background: 0x05070f,
  antialias: true,
  resolution: window.devicePixelRatio || 1,
  autoDensity: true,
});
document.getElementById('app').appendChild(app.canvas);

let game = createGame(seed);
game.log.push({ when: 'SOL 1 08:14', text: 'SS Emberlight clears Haven Dock — chart the Reach.' });

const space = createSpaceLayer(app);
buildSky(space, game.system);
game.bodyRefs = buildBodies(space, game.system);

const shipSprite = buildShipSprite();
shipSprite.scale.set(1.35);
const shipLabel = buildShipLabel();
space.bodies.addChild(shipSprite, shipLabel);

// The comet, a moving mineable site.
const cometSprite = new Graphics();
cometSprite.poly([0, -12, 9, 0, 0, 12, -9, 0]).fill(0x8fd8e8).stroke({ color: 0xffffff, width: 1.5 });
cometSprite.position.set(game.comet.x, game.comet.y);
space.bodies.addChild(cometSprite);
game.cometSprite = cometSprite;

const hud = createHud(app);
const audio = createAudio();
const input = createInput(app, (sx, sy) => {
  const cx = app.screen.width / 2;
  const cy = app.screen.height / 2;
  return { x: game.ship.x + (sx - cx), y: game.ship.y + (sy - cy) };
});

function showBanner(title, sub, tone, seconds) {
  hud.showBanner(game, title, sub, tone, seconds);
}

input.onAction('scan', () => tryScan(game, audio, showBanner));
input.onAction('interact', () => tryInteract(game, audio, showBanner));
input.onAction('dock', () => tryDock(game, audio, showBanner));
input.onAction('mute', () => {
  game.muted = audio.toggleMute();
  showBanner(game, game.muted ? 'SOUND OFF' : 'SOUND ON', '', '', 2);
});
input.onAction('restart', () => {
  if (!game.over) return;
  game = resetGame(game);
  buildSky(space, game.system);
  game.bodyRefs = buildBodies(space, game.system);
  space.bodies.addChild(shipSprite);
  space.bodies.addChild(cometSprite);
  game.cometSprite = cometSprite;
  hud.hideEnd();
});

let frozen = false;
if (shot) {
  stageShot(game, hud, shot);
  frozen = true;
} else {
  showBanner(game, 'CHART THE REACH', 'scan worlds, mind your fuel — click a world to fly there', '', 8);
}

// For play-testing and QA: the live state is readable from the page.
window.__emberlight = { game: () => game, app };

// ---- frame loop ----
app.ticker.add((ticker) => {
  const dt = Math.min(ticker.deltaMS / 1000, 0.05);
  const timeSec = game.timeSec;
  if (!frozen && !game.over) {
    updateGame(game, input, dt, audio, showBanner);
  }
  if (!frozen) {
    drawEffects(space, game, game.timeSec, dt);
  } else {
    drawEffects(space, game, game.timeSec, 0);
  }

  // Ship sprite follows the ship; its label stays upright beneath it.
  shipSprite.position.set(game.ship.x, game.ship.y);
  shipSprite.rotation = game.ship.angle;
  shipLabel.position.set(game.ship.x, game.ship.y + 26);
  drawFlame(shipSprite, game.ship.thrusting && !frozen, game.timeSec);

  // Camera: keep the ship centred.
  const cx = app.screen.width / 2;
  const cy = app.screen.height / 2;
  space.world.position.set(cx - game.ship.x, cy - game.ship.y);

  hud.update(game, game.timeSec);

  if (game.over && !game.overShown) {
    game.overShown = true;
    if (game.over === 'win') {
      hud.showEnd('win', [
        'REACH CHARTED — every world, every site',
        `◈ ${game.ship.credits.toLocaleString('en-US')} CR   ✦ ${game.ship.science} science   7/7 worlds   9/9 sites`,
        `Fuel ${Math.ceil(game.ship.fuel)} · Hull ${Math.ceil(game.ship.hull)} — the map is yours`,
      ]);
    } else if (game.over === 'adrift') {
      hud.showEnd('adrift', [
        'SOL 3 ended with the Reach uncharted',
        `◈ ${game.ship.credits.toLocaleString('en-US')} CR   ✦ ${game.ship.science} science`,
        'The Reach keeps its secrets — for now',
      ]);
    } else {
      hud.showEnd('hull', [
        'The Emberlight broke apart among the rocks',
        `◈ ${game.ship.credits.toLocaleString('en-US')} CR   ✦ ${game.ship.science} science`,
        'Salvage crews will find the log',
      ]);
    }
  }
  void timeSec;
});
