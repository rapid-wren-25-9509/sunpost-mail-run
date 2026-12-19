// WebAudio synth: engine hum, chimes, splashes, fanfare. M mutes.
let ctx = null, master = null, engine = null, engineGain = null;
export let muted = false;
export function toggleMute() { muted = !muted; if (master) master.gain.value = muted ? 0 : 0.5; return muted; }
function ensure() {
  if (ctx) { if (ctx.state === 'suspended') ctx.resume(); return true; }
  try {
    ctx = new (window.AudioContext || window.webkitAudioContext)();
    master = ctx.createGain(); master.gain.value = muted ? 0 : 0.5; master.connect(ctx.destination);
    engine = ctx.createOscillator(); engine.type = 'sawtooth'; engine.frequency.value = 55;
    const lp = ctx.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 320;
    engineGain = ctx.createGain(); engineGain.gain.value = 0;
    engine.connect(lp).connect(engineGain).connect(master); engine.start();
    return true;
  } catch { return false; }
}
export function engineSound(throttle, flying) {
  if (!ensure()) return;
  engine.frequency.value = 45 + throttle * 85;
  engineGain.gain.value = flying ? 0.05 + throttle * 0.06 : 0;
}
function tone(f, t0, dur, type = 'sine', vol = 0.25, slide = 0) {
  if (!ensure()) return;
  const o = ctx.createOscillator(), g = ctx.createGain(), t = ctx.currentTime + t0;
  o.type = type; o.frequency.setValueAtTime(f, t);
  if (slide) o.frequency.exponentialRampToValueAtTime(Math.max(30, f + slide), t + dur);
  g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(0.001, t + dur);
  o.connect(g).connect(master); o.start(t); o.stop(t + dur + 0.02);
}
function noise(t0, dur, vol = 0.2, freq = 900) {
  if (!ensure()) return;
  const n = Math.floor(ctx.sampleRate * dur), buf = ctx.createBuffer(1, n, ctx.sampleRate), d = buf.getChannelData(0);
  for (let i = 0; i < n; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / n);
  const src = ctx.createBufferSource(); src.buffer = buf;
  const f = ctx.createBiquadFilter(); f.type = 'bandpass'; f.frequency.value = freq;
  const g = ctx.createGain(); g.gain.value = vol;
  src.connect(f).connect(g).connect(master); src.start(ctx.currentTime + t0);
}
export const sfx = {
  ring(combo) { tone(660 + combo * 60, 0, 0.18, 'sine', 0.3); tone(990 + combo * 60, 0.07, 0.22, 'sine', 0.25); },
  drop() { tone(500, 0, 0.5, 'sine', 0.2, -380); },
  splash(big) { noise(0, big ? 0.7 : 0.35, big ? 0.4 : 0.22, 700); },
  chime() { tone(880, 0, 0.15); tone(1174, 0.09, 0.2); },
  photo() { noise(0, 0.06, 0.3, 3000); tone(1568, 0.05, 0.12, 'square', 0.08); },
  thud() { tone(90, 0, 0.3, 'sine', 0.45, -40); noise(0, 0.25, 0.3, 300); },
  alarm() { tone(740, 0, 0.14, 'square', 0.12); tone(740, 0.2, 0.14, 'square', 0.12); },
  fanfare() { [523, 659, 784, 1046].forEach((f, i) => tone(f, i * 0.13, 0.35, 'triangle', 0.3)); },
  dirge() { [392, 370, 349, 311].forEach((f, i) => tone(f, i * 0.22, 0.4, 'triangle', 0.28)); },
  click() { tone(700, 0, 0.06, 'square', 0.08); },
};
