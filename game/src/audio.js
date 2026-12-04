// Sound without assets: every effect is a small WebAudio synth patch.
// The context is created on the first user gesture (browsers demand it);
// until then every call is a silent no-op.

export function createAudio() {
  let ctx = null;
  let master = null;
  let muted = false;
  let thrustNodes = null;

  function ensure() {
    if (ctx) return true;
    try {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return false;
      ctx = new AC();
      master = ctx.createGain();
      master.gain.value = 0.25;
      master.connect(ctx.destination);
    } catch {
      return false;
    }
    return true;
  }

  function unlock() {
    if (ensure() && ctx.state === 'suspended') ctx.resume().catch(() => {});
  }

  function tone(freq, dur, type, vol, slideTo) {
    if (muted || !ensure() || ctx.state !== 'running') return;
    const t0 = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = type || 'sine';
    osc.frequency.setValueAtTime(freq, t0);
    if (slideTo) osc.frequency.exponentialRampToValueAtTime(Math.max(20, slideTo), t0 + dur);
    gain.gain.setValueAtTime(0, t0);
    gain.gain.linearRampToValueAtTime(vol || 0.3, t0 + 0.012);
    gain.gain.exponentialRampToValueAtTime(0.001, t0 + dur);
    osc.connect(gain);
    gain.connect(master);
    osc.start(t0);
    osc.stop(t0 + dur + 0.05);
  }

  function startThrust() {
    if (muted || !ensure() || ctx.state !== 'running' || thrustNodes) return;
    const src = ctx.createBufferSource();
    const len = ctx.sampleRate * 1;
    const buf = ctx.createBuffer(1, len, ctx.sampleRate);
    const data = buf.getChannelData(0);
    for (let i = 0; i < len; i++) data[i] = Math.random() * 2 - 1;
    src.buffer = buf;
    src.loop = true;
    const filter = ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.value = 320;
    const gain = ctx.createGain();
    gain.gain.value = 0.06;
    src.connect(filter);
    filter.connect(gain);
    gain.connect(master);
    src.start();
    thrustNodes = { src, gain };
  }

  function stopThrust() {
    if (!thrustNodes) return;
    try { thrustNodes.src.stop(); } catch { /* already stopped */ }
    thrustNodes = null;
  }

  return {
    unlock,
    get muted() { return muted; },
    toggleMute() {
      muted = !muted;
      if (muted) stopThrust();
      return muted;
    },
    click() { tone(660, 0.07, 'triangle', 0.15); },
    scan() { tone(880, 0.5, 'sine', 0.25, 220); tone(1320, 0.3, 'sine', 0.12, 440); },
    discovery() { tone(523, 0.18, 'triangle', 0.25); setTimeout(() => tone(784, 0.3, 'triangle', 0.25), 120); },
    dock() { tone(220, 0.15, 'square', 0.12); setTimeout(() => tone(330, 0.25, 'square', 0.12), 100); },
    alarm() { tone(440, 0.4, 'sawtooth', 0.15, 330); setTimeout(() => tone(440, 0.4, 'sawtooth', 0.15, 330), 450); },
    mine() { tone(180, 0.12, 'square', 0.15, 90); },
    setThrust(on) { if (on) startThrust(); else stopThrust(); },
  };
}
