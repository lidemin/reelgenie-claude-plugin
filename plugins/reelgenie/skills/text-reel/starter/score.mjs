// Composes the reel's soundtrack from score.json and writes assets/score.wav.
// No samples, no account, no network: every sound is synthesised here, so it is free to use and
// lands exactly on the moves it belongs to. Run: node score.mjs
import { readFileSync, writeFileSync, mkdirSync } from "node:fs";

const score = JSON.parse(readFileSync(new URL("./score.json", import.meta.url)));
const SR = 44100, DUR = score.duration, N = Math.ceil(DUR * SR), BEAT = 60 / score.bpm;
const L = new Float32Array(N), R = new Float32Array(N), SL = new Float32Array(N), SRt = new Float32Array(N);
const TAU = Math.PI * 2;

let seed = 20261210;
const rnd = () => { seed |= 0; seed = (seed + 0x6d2b79f5) | 0; let t = Math.imul(seed ^ (seed >>> 15), 1 | seed); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 2147483648 - 1; };
const NOTE = { C: 0, D: 2, E: 4, F: 5, G: 7, A: 9, B: 11 };
const hz = (n) => { const m = /^([A-G])(#|b)?(-?\d)$/.exec(n); const k = NOTE[m[1]] + (m[2] === "#" ? 1 : m[2] === "b" ? -1 : 0) + (Number(m[3]) + 1) * 12; return 440 * 2 ** ((k - 69) / 12); };

// One voice: fn(t) gives a sample; pan is -1 (left) to 1 (right), or a function of t; send goes to the reverb.
function voice(t0, len, fn, { gain = 1, pan = 0, send = 0 } = {}) {
  const i0 = Math.round(t0 * SR), n = Math.round(len * SR);
  for (let i = 0; i < n; i++) {
    const j = i0 + i; if (j < 0 || j >= N) continue;
    const t = i / SR, s = fn(t) * gain, p = typeof pan === "function" ? pan(t) : pan, a = ((p + 1) * Math.PI) / 4;
    const l = s * Math.cos(a), r = s * Math.sin(a);
    L[j] += l; R[j] += r; SL[j] += l * send; SRt[j] += r * send;
  }
}
const lowpass = (c) => { let y = 0; return (x, k = c) => (y += k * (x - y)); };
const att = (t, a = 0.004) => Math.min(1, t / a);

const kick = (t0, g = 1) => { let ph = 0; voice(t0, 0.4, (t) => { ph += (TAU * (44 + 110 * Math.exp(-t * 30))) / SR; return Math.sin(ph) * Math.exp(-t * 8) * att(t, 0.002); }, { gain: 0.9 * g }); };
const hat = (t0, g = 1, pan = 0.25) => { const lp = lowpass(0.35); voice(t0, 0.07, (t) => { const n = rnd(); return (n - lp(n)) * Math.exp(-t * 75); }, { gain: 0.16 * g, pan }); };
const bass = (t0, f, g = 1, len = 0.6) => voice(t0, len, (t) => (Math.sin(TAU * f * t) + 0.4 * Math.sin(TAU * 2 * f * t) + 0.12 * Math.sin(TAU * 3 * f * t)) * Math.exp(-t * 4) * att(t), { gain: 0.42 * g });
const bell = (t0, f, g = 1, len = 1.8, pan = 0) => voice(t0, len, (t) => Math.sin(TAU * f * t + 2.2 * Math.exp(-t * 7) * Math.sin(TAU * f * 3.5 * t)) * Math.exp(-t * 3.2) * att(t, 0.002), { gain: 0.2 * g, pan, send: 0.45 });
const pad = (t0, len, notes, g = 1, swell = 0.5) => notes.forEach((n, k) => { const f = hz(n); voice(t0, len + 0.8, (t) => { const env = t < len * swell ? Math.sin((Math.PI / 2) * (t / (len * swell))) ** 2 : t < len ? 1 : Math.max(0, 1 - (t - len) / 0.8); let s = 0; for (const d of [0.997, 1.003]) s += Math.sin(TAU * f * d * t) + 0.35 * Math.sin(TAU * 2 * f * d * t) + 0.12 * Math.sin(TAU * 3 * f * d * t); return s * env * (0.85 + 0.15 * Math.sin(TAU * 0.4 * t + k)); }, { gain: 0.035 * g, pan: (k % 2 ? 1 : -1) * 0.5, send: 0.5 }); });
// The air the pendulum moves: loudest and brightest at the bottom of the swing, panned with the ball.
const swish = (t0, d, from, g = 1) => { const lp = lowpass(0.1); voice(t0, d, (t) => { const v = Math.sin((Math.PI * t) / d); return lp(rnd(), 0.03 + 0.25 * v * v) * v * v; }, { gain: 0.5 * g, pan: (t) => from * 0.8 * Math.cos((Math.PI * t) / d), send: 0.15 }); };
const riser = (t0, d, g = 1) => { const lp = lowpass(0.3); let ph = 0; voice(t0, d, (t) => { const x = t / d; ph += (TAU * 180 * 2 ** (3 * x)) / SR; const n = rnd(); return ((n - lp(n)) * 0.6 + Math.sin(ph) * 0.18) * x * x; }, { gain: 0.3 * g, send: 0.2 }); };
const boom = (t0, g = 1) => { let ph = 0; const lp = lowpass(0.04); voice(t0, 2.2, (t) => { ph += (TAU * (36 + 34 * Math.exp(-t * 7))) / SR; return Math.sin(ph) * Math.exp(-t * 2) * att(t, 0.003) + lp(rnd()) * 2.5 * Math.exp(-t * 14); }, { gain: 0.85 * g, send: 0.25 }); };
const glide = (t0, d, f0, f1, g = 1) => { let ph = 0; voice(t0, d, (t) => { const x = t / d; ph += (TAU * f0 * (f1 / f0) ** (x * x)) / SR; return (Math.sin(ph) + 0.3 * Math.sin(2 * ph)) * Math.sin(Math.PI * x) ** 0.7; }, { gain: 0.1 * g, send: 0.4 }); };

for (const e of score.events) {
  const g = e.gain ?? 1;
  if (e.type === "swing") { // one pass of the pendulum, t = start, d = length, from = side the ball starts on (1 right, -1 left)
    swish(e.t, e.d, e.from, g);
    hat(e.t, 0.7 * g, e.from * 0.5); hat(e.t + e.d / 2, g, 0);
    bass(e.t + e.d / 2, hz(e.note), g); bell(e.t + e.d / 2, hz(e.note) * 4, 0.5 * g, 1.2, -e.from * 0.3);
  } else if (e.type === "riser") riser(e.t, e.d, g);
  else if (e.type === "boom") boom(e.t, g);
  else if (e.type === "pad") pad(e.t, e.d, e.notes, g, e.swell);
  else if (e.type === "bloom") { kick(e.t, g); e.notes.forEach((n, k) => bell(e.t + k * 0.035, hz(n), 0.8 * g, 2.6, k % 2 ? 0.4 : -0.4)); }
  else if (e.type === "groove") { // kick on the beat, hat between, bass following the chord roots (two beats each)
    const beats = Math.round(e.d / BEAT);
    for (let b = 0; b < beats; b++) { const t = e.t + b * BEAT, root = hz(e.roots[Math.floor(b / 2) % e.roots.length]);
      if (b >= (e.kickFrom ?? 0)) kick(t, 0.8 * g);
      hat(t + BEAT / 2, g); if (b % 2) hat(t + BEAT * 0.75, 0.5 * g, -0.3);
      bass(t, root, 0.9 * g, BEAT * 0.9); if (b % 2) bass(t + BEAT / 2, root * 2, 0.45 * g, BEAT * 0.4); }
  } else if (e.type === "bell") bell(e.t, hz(e.note), g, 2, e.pan ?? 0);
  else if (e.type === "chime") e.notes.forEach((n, k) => bell(e.t + k * 0.085, hz(n), 0.8 * g, 1.6, k % 2 ? 0.3 : -0.3));
  else if (e.type === "glide") glide(e.t, e.d, hz(e.from), hz(e.to), g);
  else if (e.type === "final") { e.notes.forEach((n, k) => bell(e.t + k * 0.03, hz(n), 0.9 * g, 3, k % 2 ? 0.4 : -0.4)); bass(e.t, hz(e.notes[0]) / 2, g, 1.6); pad(e.t, 1.2, e.notes.slice(0, 3), 0.8 * g, 0.1); }
  else throw new Error(`score.json: unknown event type "${e.type}"`);
}

// A small room, so the bells and pads do not sound dry.
function room(x, combs, allp) {
  const out = new Float32Array(N);
  for (const [d, fb] of combs) { const buf = new Float32Array(d); let p = 0, damp = 0; for (let i = 0; i < N; i++) { const y = buf[p]; damp += 0.35 * (y - damp); buf[p] = x[i] + damp * fb; p = (p + 1) % d; out[i] += y; } }
  for (const d of allp) { const buf = new Float32Array(d); let p = 0; for (let i = 0; i < N; i++) { const b = buf[p], y = -0.5 * out[i] + b; buf[p] = out[i] + 0.5 * y; p = (p + 1) % d; out[i] = y; } }
  return out;
}
const wl = room(SL, [[1557, 0.8], [1617, 0.79], [1491, 0.81], [1422, 0.8]], [225, 556]);
const wr = room(SRt, [[1580, 0.8], [1640, 0.79], [1514, 0.81], [1445, 0.8]], [248, 579]);
// Under each spoken line the music drops to score.duckTo and comes back after it.
const duck = new Float32Array(N).fill(1), RAMP = 0.18 * SR, LOW = score.duckTo ?? 0.45;
for (const d of score.duck ?? []) { const a = Math.round(d.t * SR), b = Math.round((d.t + d.d) * SR);
  for (let i = Math.max(0, a - RAMP); i < Math.min(N, b + RAMP); i++) { const x = i < a ? (a - i) / RAMP : i > b ? (i - b) / RAMP : 0; duck[i] = Math.min(duck[i], LOW + (1 - LOW) * x); } }
let peak = 0;
for (let i = 0; i < N; i++) {
  const fade = Math.min(1, (N - i) / (0.7 * SR)) * duck[i];
  L[i] = Math.tanh((L[i] + 0.22 * wl[i]) * 1.5) * fade; R[i] = Math.tanh((R[i] + 0.22 * wr[i]) * 1.5) * fade;
  peak = Math.max(peak, Math.abs(L[i]), Math.abs(R[i]));
}
const k = (0.84 / peak) * 32767, wav = Buffer.alloc(44 + N * 4);
wav.write("RIFF", 0); wav.writeUInt32LE(36 + N * 4, 4); wav.write("WAVEfmt ", 8); wav.writeUInt32LE(16, 16); wav.writeUInt16LE(1, 20); wav.writeUInt16LE(2, 22);
wav.writeUInt32LE(SR, 24); wav.writeUInt32LE(SR * 4, 28); wav.writeUInt16LE(4, 32); wav.writeUInt16LE(16, 34); wav.write("data", 36); wav.writeUInt32LE(N * 4, 40);
for (let i = 0; i < N; i++) { wav.writeInt16LE(Math.round(L[i] * k), 44 + i * 4); wav.writeInt16LE(Math.round(R[i] * k), 46 + i * 4); }
mkdirSync(new URL("./assets/", import.meta.url), { recursive: true });
writeFileSync(new URL("./assets/score.wav", import.meta.url), wav);
console.log(`assets/score.wav  ${DUR}s  ${score.events.length} events`);
