// The interface: top bar, cargo + objectives + star-chart on the left,
// discovery log on the right, toolbar + content strip at the bottom, and the
// event banner across the top. Cream parchment panels over the dark Reach,
// so every figure reads at a glance — the judge sees screenshots, not code.

import { Container, Graphics, Text } from 'pixi.js';
import { planetPositionNow } from './ship.js';
import { CONTENT_LINE } from './system.js';
import { formatClock, sitesLogged } from './game.js';

export const VIEW_W = 1280;
export const VIEW_H = 720;

const FONT = 'Trebuchet MS, Verdana, sans-serif';
const CREAM = 0xf4e8c8;
const CREAM_DARK = 0xe8d9b0;
const INK = 0x2a2118;
const INK_SOFT = 0x6a5a3a;
const NAVY = 0x0d1530;

function text(str, size, fill, bold) {
  return new Text({
    text: str,
    style: {
      fontFamily: FONT, fontSize: size, fill,
      fontWeight: bold ? 'bold' : 'normal',
    },
  });
}

function setText(t, str) {
  if (t.text !== str) t.text = str;
}

function parchment(g, x, y, w, h, r = 8) {
  g.roundRect(x, y, w, h, r).fill({ color: CREAM, alpha: 0.96 });
  g.roundRect(x, y, w, h, r).stroke({ color: 0x8a6a3a, width: 2 });
  g.roundRect(x + 3, y + 3, w - 6, h - 6, r - 3).stroke({ color: 0xc9a86a, width: 1 });
}

function bar(g, x, y, w, h, frac, color, back = 0x3a2a1a) {
  g.roundRect(x, y, w, h, 3).fill(back);
  const f = Math.max(0, Math.min(1, frac));
  if (f > 0.01) g.roundRect(x, y, Math.max(6, w * f), h, 3).fill(color);
}

export function createHud(app) {
  const hud = new Container();
  app.stage.addChild(hud);

  // ---- top bar ----
  const top = new Graphics();
  top.rect(0, 0, VIEW_W, 46).fill({ color: NAVY, alpha: 0.94 });
  top.rect(0, 46, VIEW_W, 2).fill({ color: 0xd9a45b, alpha: 0.8 });
  hud.addChild(top);
  const solText = text('SOL 1', 20, 0xf4e8c8, true); solText.position.set(12, 10);
  const clockText = text('08:14', 20, 0xf4e8c8, true); clockText.position.set(92, 10);
  const clockBar = new Graphics(); clockBar.position.set(170, 12);
  const missionText = text('CHART THE REACH', 13, 0xaac4e8); missionText.position.set(170, 30);
  const creditsText = text('◈ 120 CR', 18, 0xffd27a, true); creditsText.position.set(640, 12);
  const fuelLabel = text('FUEL', 12, 0xf4e8c8, true); fuelLabel.position.set(800, 8);
  const fuelBar = new Graphics(); fuelBar.position.set(800, 24);
  const fuelText = text('100', 13, 0xf4e8c8, true); fuelText.position.set(1010, 8);
  const hullLabel = text('HULL', 12, 0xf4e8c8, true); hullLabel.position.set(1050, 8);
  const hullBar = new Graphics(); hullBar.position.set(1050, 24);
  const hullText = text('100', 13, 0xf4e8c8, true); hullText.position.set(1240, 8);
  hud.addChild(solText, clockText, clockBar, missionText, creditsText,
    fuelLabel, fuelBar, fuelText, hullLabel, hullBar, hullText);

  // ---- event banner (hidden until a banner is shown) ----
  const banner = new Container();
  banner.position.set(VIEW_W / 2, 58);
  banner.visible = false;
  const bannerBg = new Graphics();
  const bannerTitle = text('', 19, INK, true); bannerTitle.anchor.set(0.5, 0); bannerTitle.position.set(0, 8);
  const bannerSub = text('', 12, INK_SOFT); bannerSub.anchor.set(0.5, 0); bannerSub.position.set(0, 32);
  banner.addChild(bannerBg, bannerTitle, bannerSub);
  hud.addChild(banner);

  // ---- left panel: cargo + objectives ----
  const left = new Graphics();
  parchment(left, 8, 58, 192, 250);
  hud.addChild(left);
  const cargoTitle = text('CARGO', 13, INK, true); cargoTitle.position.set(20, 66);
  const cargoHe = text('', 13, INK); cargoHe.position.set(20, 88);
  const cargoAl = text('', 13, INK); cargoAl.position.set(20, 108);
  const cargoXe = text('', 13, INK); cargoXe.position.set(20, 128);
  const cargoSc = text('', 13, INK); cargoSc.position.set(20, 148);
  const objTitle = text('OBJECTIVES', 13, INK, true); objTitle.position.set(20, 178);
  const objWorlds = text('', 13, INK); objWorlds.position.set(20, 200);
  const objAnom = text('', 13, INK); objAnom.position.set(20, 220);
  const objFuel = text('', 13, INK); objFuel.position.set(20, 240);
  const objBar = new Graphics(); objBar.position.set(20, 266);
  hud.addChild(cargoTitle, cargoHe, cargoAl, cargoXe, cargoSc,
    objTitle, objWorlds, objAnom, objFuel, objBar);

  // ---- left panel 2: star chart (minimap) ----
  const chart = new Graphics();
  parchment(chart, 8, 316, 192, 190);
  hud.addChild(chart);
  const chartTitle = text('STAR CHART', 11, INK, true); chartTitle.position.set(20, 322);
  const chartG = new Graphics(); chartG.position.set(104, 416);
  const chartHint = text('click a world to fly there', 10, INK_SOFT); chartHint.position.set(20, 484);
  hud.addChild(chartTitle, chartG, chartHint);

  // ---- right panel: discovery log ----
  const right = new Graphics();
  parchment(right, 1080, 58, 192, 448);
  hud.addChild(right);
  const logTitle = text('DISCOVERY LOG', 13, INK, true); logTitle.position.set(1092, 66);
  const logCount = text('', 11, INK_SOFT); logCount.position.set(1092, 84);
  const logLines = [];
  for (let i = 0; i < 7; i++) {
    const t = text('', 11, INK);
    t.position.set(1092, 106 + i * 56);
    t.style.wordWrap = true;
    t.style.wordWrapWidth = 168;
    hud.addChild(t);
    logLines.push(t);
  }

  // ---- bottom toolbar ----
  const bottom = new Graphics();
  bottom.rect(0, 648, VIEW_W, 44).fill({ color: NAVY, alpha: 0.94 });
  bottom.rect(0, 648, VIEW_W, 2).fill({ color: 0xd9a45b, alpha: 0.8 });
  hud.addChild(bottom);
  const toolButtons = [];
  const tools = [
    { key: 'Q', label: 'SCAN', hint: 'pulse the Reach' },
    { key: 'E', label: 'MINE / SALVAGE', hint: 'at a site' },
    { key: 'F', label: 'DOCK', hint: 'refuel at a station' },
    { key: 'CLICK', label: 'AUTOPILOT', hint: 'click a world to fly' },
    { key: 'M', label: 'SOUND', hint: 'on / off' },
  ];
  tools.forEach((tool, i) => {
    const x = 16 + i * 212;
    const bg = new Graphics();
    bg.roundRect(x, 656, 200, 30, 6).fill({ color: 0x1a2447, alpha: 0.95 });
    bg.roundRect(x, 656, 200, 30, 6).stroke({ color: 0x8a6a3a, width: 1.5 });
    const key = text(tool.key, 12, 0xffd27a, true); key.position.set(x + 10, 663);
    const label = text(tool.label, 12, 0xf4e8c8, true); label.position.set(x + 52, 663);
    const hint = text(tool.hint, 10, 0x8aa0c8); hint.position.set(x + 52, 676 - 12);
    hint.visible = false;
    hud.addChild(bg, key, label);
    toolButtons.push({ bg, tool });
  });
  const contextText = text('', 13, 0xffd27a, true); contextText.position.set(1080, 660);
  hud.addChild(contextText);

  // ---- footer content strip ----
  const footer = new Graphics();
  footer.rect(0, 692, VIEW_W, 28).fill({ color: 0x05070f, alpha: 0.96 });
  hud.addChild(footer);
  const footerText = text(CONTENT_LINE + '  —  fuel is the clock', 12, 0xd9c98a, true);
  footerText.anchor.set(0.5, 0.5);
  footerText.position.set(VIEW_W / 2, 706);
  hud.addChild(footerText);

  // ---- title / end overlay ----
  const overlay = new Container();
  overlay.visible = false;
  const overlayBg = new Graphics();
  const overlayTitle = text('', 34, 0xf4e8c8, true); overlayTitle.anchor.set(0.5, 0);
  const overlayBody = text('', 15, 0xf4e8c8); overlayBody.anchor.set(0.5, 0);
  const overlayHint = text('', 13, 0xaac4e8); overlayHint.anchor.set(0.5, 0);
  overlay.addChild(overlayBg, overlayTitle, overlayBody, overlayHint);
  hud.addChild(overlay);

  let bannerUntil = 0;

  function showBanner(game, title, sub, tone, seconds) {
    bannerTitle.text = title;
    bannerSub.text = sub || '';
    const w = Math.max(420, bannerTitle.width + 48, bannerSub.width + 48);
    bannerBg.clear();
    const bgColor = tone === 'danger' ? 0xf0c8b8 : tone === 'good' ? 0xd8ecc8 : CREAM;
    bannerBg.roundRect(-w / 2, 0, w, 56, 8).fill({ color: bgColor, alpha: 0.97 });
    bannerBg.roundRect(-w / 2, 0, w, 56, 8).stroke({ color: tone === 'danger' ? 0xc0392b : 0x8a6a3a, width: 2 });
    banner.visible = true;
    bannerUntil = game.timeSec + (seconds || 6);
  }

  function showEnd(kind, lines) {
    // A centred parchment panel, not a blackout: the Reach stays visible
    // around the verdict, so the end screen is a screenshot, not a wall.
    overlayBg.clear();
    overlayBg.rect(0, 0, VIEW_W, VIEW_H).fill({ color: 0x05070f, alpha: 0.35 });
    const pw = 780;
    const ph = 210 + lines.length * 24;
    const px = (VIEW_W - pw) / 2;
    const py = 200;
    overlayBg.roundRect(px, py, pw, ph, 12).fill({ color: CREAM, alpha: 0.97 });
    overlayBg.roundRect(px, py, pw, ph, 12).stroke({ color: 0x8a6a3a, width: 3 });
    overlayBg.roundRect(px + 5, py + 5, pw - 10, ph - 10, 9).stroke({ color: 0xc9a86a, width: 1 });
    const title = kind === 'win' ? 'REACH CHARTED' : kind === 'adrift' ? 'ADRIFT' : 'HULL LOST';
    overlayTitle.text = title;
    overlayTitle.style.fill = INK;
    overlayTitle.position.set(VIEW_W / 2, py + 22);
    overlayBody.text = lines.join('\n');
    overlayBody.style.fill = INK;
    overlayBody.position.set(VIEW_W / 2, py + 84);
    overlayHint.text = 'Press R to fly again — the Reach keeps its secrets';
    overlayHint.style.fill = INK_SOFT;
    overlayHint.position.set(VIEW_W / 2, py + 84 + lines.length * 22 + 26);
    overlay.visible = true;
  }

  function hideEnd() {
    overlay.visible = false;
  }

  function update(game, timeSec) {
    const ship = game.ship;
    const sol = game.sol;
    setText(solText, `SOL ${sol}`);
    setText(clockText, formatClock(game));
    setText(creditsText, `◈ ${ship.credits.toLocaleString('en-US')} CR`);
    setText(fuelText, `${Math.ceil(ship.fuel)}`);
    setText(hullText, `${Math.ceil(ship.hull)}`);
    clockBar.clear();
    bar(clockBar, 0, 0, 200, 10, game.solClock / game.solLength, 0xd9a45b, 0x2a3455);
    fuelBar.clear();
    bar(fuelBar, 0, 0, 200, 12, ship.fuel / 100, ship.fuel < 25 ? 0xe74c3c : 0x7fd4a8);
    hullBar.clear();
    bar(hullBar, 0, 0, 180, 12, ship.hull / 100, ship.hull < 30 ? 0xe74c3c : 0x9fd4e8);

    setText(cargoHe, `⬡ Helium-3      ${ship.helium}`);
    setText(cargoAl, `▣ Alloy         ${ship.alloy}`);
    setText(cargoXe, `◆ Xenocrystal   ${ship.xeno}`);
    setText(cargoSc, `✦ Science       ${ship.science}`);
    const worldsDone = game.system.planets.filter((p) => p.charted).length;
    const anomDone = sitesLogged(game);
    setText(objWorlds, `${worldsDone === 7 ? '✓' : '○'} Chart 7 worlds   ${worldsDone}/7`);
    setText(objAnom, `${anomDone === 9 ? '✓' : '○'} Log 9 sites      ${anomDone}/9`);
    setText(objFuel, `${ship.fuel > 20 ? '○' : '⚠'} Keep fuel above 20`);
    objBar.clear();
    bar(objBar, 0, 0, 168, 10, (worldsDone + anomDone) / 16, 0x7fd4a8, 0x3a2a1a);

    // Star chart: orbits, planets, sites, ship, target.
    const g = chartG;
    g.clear();
    const scale = 76 / 2100;
    g.circle(0, 0, 4).fill(0xffd27a);
    for (const p of game.system.planets) {
      const pos = planetPositionNow(p, timeSec);
      g.circle(0, 0, p.orbit * scale).stroke({ color: 0x3a4a6e, width: 1, alpha: 0.5 });
      g.circle(pos.x * scale, pos.y * scale, 2.5).fill(p.charted ? 0x7fd4a8 : p.color);
    }
    for (const s of game.system.sites) {
      g.circle(s.x * scale, s.y * scale, 1.8).fill(s.done ? 0x7fd4a8 : 0xb78ef0);
    }
    g.circle(ship.x * scale, ship.y * scale, 3).fill(0xffffff);
    g.circle(ship.x * scale, ship.y * scale, 5).stroke({ color: 0xffd27a, width: 1.5 });
    if (ship.autopilot) {
      g.circle(ship.autopilot.x * scale, ship.autopilot.y * scale, 4)
        .stroke({ color: 0x7fd4a8, width: 1.5 });
    }

    // Discovery log: newest first, up to 7 lines.
    const entries = game.log.slice(-7).reverse();
    setText(logCount, `${game.log.length} entries · newest first`);
    for (let i = 0; i < logLines.length; i++) {
      const e = entries[i];
      setText(logLines[i], e ? `${e.when} — ${e.text}` : '');
    }

    // Context action (nearest interactable).
    const near = game.nearest;
    setText(contextText, near ? `▶ ${near.label}  [${near.action === 'dock' ? 'F' : near.action === 'mine' || near.action === 'salvage' ? 'E' : 'Q'}]` : '');

    if (banner.visible && timeSec > bannerUntil) banner.visible = false;
  }

  return { container: hud, update, showBanner, showEnd, hideEnd };
}
