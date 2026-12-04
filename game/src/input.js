// Keyboard + mouse: WASD / arrows thrust, click to set an autopilot target,
// Q scan, E mine/salvage, F dock, M mute, R restart. The game loop reads
// `keys` every frame; action keys fire once per press through `onAction`.

export function createInput(app, toWorld) {
  const keys = { up: false, down: false, left: false, right: false };
  const handlers = { scan: [], interact: [], dock: [], mute: [], restart: [] };
  let clickTarget = null; // { x, y } world point, consumed by the game loop

  const KEYMAP = {
    KeyW: 'up', ArrowUp: 'up',
    KeyS: 'down', ArrowDown: 'down',
    KeyA: 'left', ArrowLeft: 'left',
    KeyD: 'right', ArrowRight: 'right',
  };

  function onKeyDown(e) {
    const dir = KEYMAP[e.code];
    if (dir) { keys[dir] = true; e.preventDefault(); return; }
    if (e.repeat) return;
    if (e.code === 'KeyQ') handlers.scan.forEach((f) => f());
    if (e.code === 'KeyE') handlers.interact.forEach((f) => f());
    if (e.code === 'KeyF') handlers.dock.forEach((f) => f());
    if (e.code === 'KeyM') handlers.mute.forEach((f) => f());
    if (e.code === 'KeyR') handlers.restart.forEach((f) => f());
  }

  function onKeyUp(e) {
    const dir = KEYMAP[e.code];
    if (dir) keys[dir] = false;
  }

  window.addEventListener('keydown', onKeyDown);
  window.addEventListener('keyup', onKeyUp);

  app.stage.eventMode = 'static';
  app.stage.hitArea = app.screen;
  app.stage.on('pointertap', (e) => {
    if (e.button !== 0) return;
    const p = toWorld(e.global.x, e.global.y);
    clickTarget = { x: p.x, y: p.y };
  });

  return {
    keys,
    onAction(name, fn) { handlers[name].push(fn); },
    // The game loop takes the click (if any) once per frame.
    takeClick() {
      const c = clickTarget;
      clickTarget = null;
      return c;
    },
    destroy() {
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('keyup', onKeyUp);
    },
  };
}
