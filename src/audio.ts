// Jingle bells and stitch clicks, made with Web Audio. Nothing to download.

let ctx: AudioContext | null = null;

// Oscillators stay well inside the audible, nominal range.
const MAX_FREQ = 11500;

// With reduced motion requested, the page skips the jingling (and Grandma's typewriter, in main.ts).
const reducedMotionQuery = window.matchMedia('(prefers-reduced-motion: reduce)');
export const prefersReducedMotion = (): boolean => reducedMotionQuery.matches;
let master: GainNode | null = null;
let muted = false;
try {
  muted = localStorage.getItem('grandma-muted') === '1';
} catch {
  // storage can be unavailable; sound stays on
}

export const isMuted = (): boolean => muted;

export const setMuted = (value: boolean): void => {
  muted = value;
  try {
    localStorage.setItem('grandma-muted', value ? '1' : '0');
  } catch {
    // ignore
  }
};

// Browsers only allow sound after a tap or click, so this is called from those.
export const wake = (): void => {
  if (!ctx) {
    const Ctor = window.AudioContext;
    if (!Ctor) return;
    ctx = new Ctor();
    master = ctx.createGain();
    master.gain.value = 0.5;
    master.connect(ctx.destination);
  }
  if (ctx.state === 'suspended') void ctx.resume();
};

const ready = (): { ctx: AudioContext; out: GainNode } | null =>
  !muted && ctx && master && ctx.state === 'running' ? { ctx, out: master } : null;

// A small sleigh bell: a few inharmonic partials that ring and fade.
export const jingle = (volume = 0.12, base = 0): void => {
  if (prefersReducedMotion()) return;
  const a = ready();
  if (!a) return;
  const t = a.ctx.currentTime;
  const f = Math.min(base || 1900 + Math.random() * 1400, MAX_FREQ);
  for (const [ratio, gain, decay] of [
    [1, 1, 0.35],
    [2.76, 0.5, 0.22],
    [5.4, 0.28, 0.14],
    [8.93, 0.15, 0.09],
  ] as const) {
    // the higher partials of a high bell would leave the audible range: leave them out
    if (f * ratio > MAX_FREQ) continue;
    const osc = a.ctx.createOscillator();
    const g = a.ctx.createGain();
    osc.type = 'sine';
    osc.frequency.value = f * ratio;
    g.gain.setValueAtTime(0, t);
    g.gain.linearRampToValueAtTime(volume * gain, t + 0.004);
    g.gain.exponentialRampToValueAtTime(0.0001, t + decay);
    osc.connect(g).connect(a.out);
    osc.start(t);
    osc.stop(t + decay + 0.02);
  }
};

let noise: AudioBuffer | null = null;

// The click of needles on a stitch.
export const click = (): void => {
  const a = ready();
  if (!a) return;
  if (!noise) {
    noise = a.ctx.createBuffer(1, Math.floor(a.ctx.sampleRate * 0.04), a.ctx.sampleRate);
    const data = noise.getChannelData(0);
    for (let i = 0; i < data.length; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / data.length) ** 3;
  }
  const t = a.ctx.currentTime;
  const src = a.ctx.createBufferSource();
  src.buffer = noise;
  const filter = a.ctx.createBiquadFilter();
  filter.type = 'bandpass';
  filter.frequency.value = Math.min(2600 + Math.random() * 1200, MAX_FREQ);
  filter.Q.value = 3;
  const g = a.ctx.createGain();
  g.gain.value = 0.5;
  src.connect(filter).connect(g).connect(a.out);
  src.start(t);
};

// A shake of the whole sleigh, for the Uglify button.
export const cascade = (): void => {
  if (prefersReducedMotion()) return;
  for (let i = 0; i < 14; i++) {
    setTimeout(() => jingle(0.16, 1600 + Math.random() * 2000), i * 45 + Math.random() * 30);
  }
};

// Grandma's "hmm": two low notes going down.
export const hmm = (): void => {
  const a = ready();
  if (!a) return;
  const t = a.ctx.currentTime;
  [392, 330].forEach((f, i) => {
    const osc = a.ctx.createOscillator();
    const g = a.ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.value = f;
    const start = t + i * 0.22;
    g.gain.setValueAtTime(0, start);
    g.gain.linearRampToValueAtTime(0.12, start + 0.03);
    g.gain.exponentialRampToValueAtTime(0.0001, start + 0.35);
    osc.connect(g).connect(a.out);
    osc.start(start);
    osc.stop(start + 0.4);
  });
};
