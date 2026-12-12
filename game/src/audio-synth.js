// audio-synth.js — every sound in LANTERNFALL is synthesized with
// WebAudio: footsteps, key chimes, the gate's rumble, flare whoosh,
// wraith sting, and a slow minor-key pad that darkens with depth.
// No audio files. Starts on the first user gesture; M mutes.

let ctx = null;
let master = null;
let musicGain = null;
let muted = false;
let musicTimer = null;
let chordStep = 0;

export function initAudio() {
  if (ctx) { if (ctx.state === 'suspended') ctx.resume(); return; }
  try {
    ctx = new (window.AudioContext || window.webkitAudioContext)();
  } catch { return; }
  master = ctx.createGain();
  master.gain.value = muted ? 0 : 0.5;
  master.connect(ctx.destination);
  musicGain = ctx.createGain();
  musicGain.gain.value = 0.16;
  musicGain.connect(master);
  startPadLoop();
}

export function setMuted(value) {
  muted = value;
  if (master) master.gain.value = muted ? 0 : 0.5;
  return muted;
}
export const isMuted = () => muted;

function tone(freq, dur, { type = 'sine', gain = 0.2, slideTo = null, delay = 0 } = {}) {
  if (!ctx) return;
  const t0 = ctx.currentTime + delay;
  const osc = ctx.createOscillator();
  const g = ctx.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(freq, t0);
  if (slideTo) osc.frequency.exponentialRampToValueAtTime(Math.max(20, slideTo), t0 + dur);
  g.gain.setValueAtTime(0, t0);
  g.gain.linearRampToValueAtTime(gain, t0 + 0.012);
  g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
  osc.connect(g).connect(master);
  osc.start(t0);
  osc.stop(t0 + dur + 0.05);
}

function noise(dur, { gain = 0.15, filterFreq = 800, type = 'lowpass', delay = 0, sweepTo = null } = {}) {
  if (!ctx) return;
  const t0 = ctx.currentTime + delay;
  const len = Math.max(1, Math.floor(ctx.sampleRate * dur));
  const buffer = ctx.createBuffer(1, len, ctx.sampleRate);
  const data = buffer.getChannelData(0);
  for (let i = 0; i < len; i++) data[i] = Math.random() * 2 - 1;
  const src = ctx.createBufferSource();
  src.buffer = buffer;
  const filter = ctx.createBiquadFilter();
  filter.type = type;
  filter.frequency.setValueAtTime(filterFreq, t0);
  if (sweepTo) filter.frequency.exponentialRampToValueAtTime(sweepTo, t0 + dur);
  const g = ctx.createGain();
  g.gain.setValueAtTime(gain, t0);
  g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
  src.connect(filter).connect(g).connect(master);
  src.start(t0);
}

// --- one-shot effects -------------------------------------------------------
export const sfx = {
  footstep: (sprint) => noise(0.07, { gain: sprint ? 0.05 : 0.032, filterFreq: 420 }),
  chalk: () => noise(0.12, { gain: 0.06, filterFreq: 2600, type: 'highpass' }),
  key: () => { tone(1318, 0.35, { gain: 0.16 }); tone(1760, 0.5, { gain: 0.14, delay: 0.09 }); tone(2637, 0.6, { gain: 0.08, delay: 0.18 }); },
  gem: () => { tone(1568, 0.22, { gain: 0.12 }); tone(2093, 0.34, { gain: 0.1, delay: 0.06 }); },
  oil: () => tone(520, 0.3, { type: 'triangle', gain: 0.14, slideTo: 780 }),
  refill: () => tone(740, 0.2, { type: 'triangle', gain: 0.12, slideTo: 990 }),
  flareThrow: () => noise(0.4, { gain: 0.1, filterFreq: 500, sweepTo: 3200, type: 'bandpass' }),
  flareBurst: () => { noise(0.5, { gain: 0.14, filterFreq: 2400, sweepTo: 300 }); tone(880, 0.4, { gain: 0.06, slideTo: 440 }); },
  pickaxe: () => { noise(0.18, { gain: 0.2, filterFreq: 900 }); tone(140, 0.25, { type: 'triangle', gain: 0.18, slideTo: 70 }); },
  denied: () => tone(196, 0.18, { type: 'square', gain: 0.05 }),
  spike: () => { tone(1175, 0.16, { type: 'sawtooth', gain: 0.07, slideTo: 587 }); noise(0.1, { gain: 0.08, filterFreq: 3000, type: 'highpass' }); },
  wraithWake: () => { tone(98, 1.4, { type: 'sawtooth', gain: 0.07, slideTo: 65 }); noise(1.2, { gain: 0.05, filterFreq: 600, sweepTo: 180 }); },
  wraithTouch: () => { tone(147, 0.6, { type: 'sawtooth', gain: 0.16, slideTo: 55 }); noise(0.5, { gain: 0.14, filterFreq: 500, sweepTo: 120 }); },
  gateLocked: () => { tone(220, 0.3, { type: 'square', gain: 0.06 }); tone(185, 0.4, { type: 'square', gain: 0.06, delay: 0.12 }); },
  gateOpen: () => {
    noise(1.6, { gain: 0.16, filterFreq: 220, sweepTo: 90 });
    tone(65, 1.6, { type: 'triangle', gain: 0.22, slideTo: 49 });
    [523, 659, 784, 1047].forEach((f, i) => tone(f, 0.7, { gain: 0.1, delay: 0.5 + i * 0.13 }));
  },
  depthComplete: () => [392, 523, 659, 784].forEach((f, i) => tone(f, 0.8, { type: 'triangle', gain: 0.14, delay: i * 0.16 })),
  victory: () => [523, 659, 784, 1047, 784, 1047, 1319].forEach((f, i) => tone(f, 1.0, { type: 'triangle', gain: 0.15, delay: i * 0.2 })),
  lanternOut: () => tone(440, 1.4, { gain: 0.12, slideTo: 110 }),
};

// --- ambient pad: slow i–VI–III–VII in A minor, one chord every 4 s --------
const CHORDS = [
  [110, 220, 261.6, 329.6],
  [87.3, 174.6, 220, 261.6],
  [130.8, 196, 261.6, 392],
  [98, 196, 246.9, 293.7],
];

function playChord() {
  if (!ctx) return;
  const chord = CHORDS[chordStep++ % CHORDS.length];
  for (const freq of chord) {
    const osc = ctx.createOscillator();
    const g = ctx.createGain();
    const filter = ctx.createBiquadFilter();
    osc.type = 'triangle';
    osc.frequency.value = freq;
    osc.detune.value = (Math.random() - 0.5) * 6;
    filter.type = 'lowpass';
    filter.frequency.value = 620;
    const t0 = ctx.currentTime;
    g.gain.setValueAtTime(0, t0);
    g.gain.linearRampToValueAtTime(0.05, t0 + 1.6);
    g.gain.linearRampToValueAtTime(0, t0 + 4.4);
    osc.connect(filter).connect(g).connect(musicGain);
    osc.start(t0);
    osc.stop(t0 + 4.6);
  }
}

function startPadLoop() {
  playChord();
  musicTimer = setInterval(playChord, 4000);
}
