#!/usr/bin/env node
// Gentle background music + soft sound effects, synthesized from scratch (pure JS, no samples, no
// dependencies, no copyright issues). Soft piano + warm pad + sub bass (+ light drums when the music
// "lifts"), through a small reverb.
//
//   node tools/sound.mjs music out.wav --seconds 40 --mood calm|hopeful|emotional|uplifting|tense --seed 7
//   node tools/sound.mjs sfx public/sfx      (writes whoosh, pop, chime, sparkle, coin, dig, thud, impact, splash, step, swell, tick, success, creak)
//
// Also importable: import { makeMusic, makeSfx, writeWav, SFX } from "./sound.mjs"
// makeMusic({ curve: [[0, 0.3], [20, 0.2], [26, 1]] }) shapes the intensity over time (0 = sparse, 1 = full with drums).

import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

export const RATE = 44100;

export const writeWav = (file, samples, rate = RATE) => {
  const n = samples.length;
  const buf = Buffer.alloc(44 + n * 2);
  buf.write("RIFF", 0);
  buf.writeUInt32LE(36 + n * 2, 4);
  buf.write("WAVE", 8);
  buf.write("fmt ", 12);
  buf.writeUInt32LE(16, 16);
  buf.writeUInt16LE(1, 20);
  buf.writeUInt16LE(1, 22);
  buf.writeUInt32LE(rate, 24);
  buf.writeUInt32LE(rate * 2, 28);
  buf.writeUInt16LE(2, 32);
  buf.writeUInt16LE(16, 34);
  buf.write("data", 36);
  buf.writeUInt32LE(n * 2, 40);
  for (let i = 0; i < n; i++) {
    const v = Math.max(-1, Math.min(1, samples[i]));
    buf.writeInt16LE(Math.round(v * 32767), 44 + i * 2);
  }
  fs.mkdirSync(path.dirname(path.resolve(file)), { recursive: true });
  fs.writeFileSync(file, buf);
};

const mtof = (m) => 440 * Math.pow(2, (m - 69) / 12);
const rnd = (seed) => {
  let s = seed >>> 0 || 1;
  return () => (s = (s * 1664525 + 1013904223) >>> 0) / 4294967296;
};
const TAU = Math.PI * 2;

// ---------- building blocks ----------
/** Soft felt-piano note added into out[] at sample i0. */
const piano = (out, i0, midi, dur, vel = 0.5) => {
  const f = mtof(midi);
  const n = Math.min(out.length - i0, Math.floor((dur + 1.6) * RATE));
  const parts = [1, 0.42, 0.2, 0.11, 0.06, 0.03];
  const B = 0.0003;
  const rel = Math.floor(dur * RATE);
  for (let k = 0; k < parts.length; k++) {
    const fk = f * (k + 1) * Math.sqrt(1 + B * (k + 1) * (k + 1));
    if (fk > 9000) break;
    const decay = 1.6 + k * 1.3 + f / 700;
    const amp = parts[k] * vel;
    const w = (TAU * fk) / RATE;
    for (let i = 0; i < n; i++) {
      const t = i / RATE;
      let env = Math.min(1, i / (0.006 * RATE)) * Math.exp(-decay * t);
      if (i > rel) env *= Math.exp(-((i - rel) / RATE) * 7); // damper
      out[i0 + i] += amp * env * Math.sin(w * i);
    }
  }
};

/** Warm pad chord between samples a..b with soft attack/release. */
const pad = (out, a, b, midis, vol = 0.05) => {
  const att = 0.9 * RATE, relS = 1.1 * RATE;
  const end = Math.min(out.length, b + relS);
  for (const m of midis) {
    const f = mtof(m);
    for (const det of [-0.0035, 0, 0.0041]) {
      const w = (TAU * f * (1 + det)) / RATE;
      const ph = (m * 7.31 + det * 1000) % TAU;
      for (let i = a; i < end; i++) {
        const k = i - a;
        let env = Math.min(1, k / att);
        if (i > b) env *= 1 - (i - b) / relS;
        const trem = 0.85 + 0.15 * Math.sin((TAU * 0.23 * i) / RATE + m);
        out[i] += vol * env * trem * (Math.sin(w * i + ph) + 0.18 * Math.sin(2 * w * i + ph));
      }
    }
  }
};

const subBass = (out, i0, midi, dur, vol = 0.12) => {
  const w = (TAU * mtof(midi)) / RATE;
  const n = Math.min(out.length - i0, Math.floor((dur + 0.3) * RATE));
  for (let i = 0; i < n; i++) {
    const t = i / RATE;
    const env = Math.min(1, t / 0.03) * (t < dur ? 1 : Math.max(0, 1 - (t - dur) / 0.3)) * (0.75 + 0.25 * Math.exp(-t * 3));
    out[i0 + i] += vol * env * (Math.sin(w * i) + 0.2 * Math.sin(2 * w * i));
  }
};

let ns = 22222;
const noise = () => ((ns = (ns * 1103515245 + 12345) >>> 0) / 2147483648) - 1;

const softKick = (out, i0, vol = 0.32) => {
  const n = Math.min(out.length - i0, Math.floor(0.32 * RATE));
  let ph = 0;
  for (let i = 0; i < n; i++) {
    const t = i / RATE;
    ph += (TAU * (45 + 70 * Math.exp(-t * 28))) / RATE;
    out[i0 + i] += vol * Math.sin(ph) * Math.exp(-t * 9);
  }
};
const shaker = (out, i0, vol = 0.03) => {
  const n = Math.min(out.length - i0, Math.floor(0.07 * RATE));
  let lp = 0;
  for (let i = 0; i < n; i++) {
    const x = noise();
    lp += 0.5 * (x - lp);
    out[i0 + i] += vol * (x - lp) * Math.sin((Math.PI * i) / n);
  }
};
const softClap = (out, i0, vol = 0.07) => {
  const n = Math.min(out.length - i0, Math.floor(0.18 * RATE));
  let lp = 0;
  for (let i = 0; i < n; i++) {
    const t = i / RATE;
    const x = noise();
    lp += 0.25 * (x - lp);
    out[i0 + i] += vol * lp * Math.exp(-t * 22);
  }
};

/** Small Schroeder reverb (mono). */
const reverb = (x, wet = 0.25, size = 1) => {
  const combs = [1557, 1617, 1491, 1422, 1277, 1356].map((d) => ({ d: Math.floor(d * size), buf: new Float32Array(Math.floor(d * size)), i: 0, lp: 0 }));
  const aps = [556, 441, 341].map((d) => ({ d, buf: new Float32Array(d), i: 0 }));
  const out = new Float32Array(x.length);
  for (let n = 0; n < x.length; n++) {
    let s = 0;
    for (const c of combs) {
      const y = c.buf[c.i];
      c.lp = y * 0.62 + c.lp * 0.38;
      c.buf[c.i] = x[n] * 0.12 + c.lp * 0.82;
      c.i = (c.i + 1) % c.d;
      s += y;
    }
    for (const a of aps) {
      const y = a.buf[a.i];
      const v = s + y * 0.5;
      a.buf[a.i] = v;
      a.i = (a.i + 1) % a.d;
      s = y - v * 0.5;
    }
    out[n] = x[n] * (1 - wet * 0.5) + s * wet;
  }
  return out;
};

// ---------- music ----------
// chord progressions as scale-degree triads (semitones from the key root)
const MOODS = {
  calm: { root: 60, bpm: 72, prog: [[0, 4, 7], [7, 11, 14], [9, 12, 16], [5, 9, 12]], scale: [0, 2, 4, 7, 9], intensity: 0.45 },
  hopeful: { root: 62, bpm: 80, prog: [[9, 12, 16], [5, 9, 12], [0, 4, 7], [7, 11, 14]], scale: [0, 2, 4, 7, 9], intensity: 0.55 },
  emotional: { root: 57, bpm: 66, prog: [[0, 3, 7], [-4, 0, 3], [3, 7, 10], [-2, 2, 5]], scale: [0, 2, 3, 7, 8], intensity: 0.4 },
  uplifting: { root: 60, bpm: 92, prog: [[0, 4, 7], [7, 11, 14], [9, 12, 16], [5, 9, 12]], scale: [0, 2, 4, 7, 9], intensity: 0.8 },
  tense: { root: 57, bpm: 70, prog: [[0, 3, 7], [0, 3, 8], [-4, 0, 3], [-5, -1, 2]], scale: [0, 2, 3, 5, 7, 8], intensity: 0.5 },
};
export const MUSIC_MOODS = Object.keys(MOODS);

const curveAt = (curve, t) => {
  if (!curve || !curve.length) return null;
  if (t <= curve[0][0]) return curve[0][1];
  for (let i = 1; i < curve.length; i++) if (t <= curve[i][0]) {
    const [t0, v0] = curve[i - 1], [t1, v1] = curve[i];
    return v0 + ((v1 - v0) * (t - t0)) / Math.max(1e-6, t1 - t0);
  }
  return curve[curve.length - 1][1];
};

export const makeMusic = ({ seconds = 40, mood = "calm", bpm, seed = 7, curve } = {}) => {
  const m = MOODS[mood] ?? MOODS.calm;
  const tempo = bpm ?? m.bpm;
  const r = rnd(seed);
  const n = Math.ceil(seconds * RATE);
  const dry = new Float32Array(n);
  const drums = new Float32Array(n);
  const beat = 60 / tempo;
  const bar = beat * 4;
  const bars = Math.ceil(seconds / bar) + 1;
  // a gentle 1-bar melody motif from the scale, varied per bar
  const motif = Array.from({ length: 8 }, (_, i) => (i % 2 === 0 || r() > 0.55 ? m.scale[Math.floor(r() * m.scale.length)] : null));
  for (let b = 0; b < bars; b++) {
    const t0 = b * bar;
    if (t0 >= seconds) break;
    const I = Math.max(0, Math.min(1, curveAt(curve, t0 + bar / 2) ?? m.intensity));
    const chord = m.prog[b % m.prog.length];
    const i0 = Math.floor(t0 * RATE);
    pad(dry, i0, Math.min(n, Math.floor((t0 + bar) * RATE)), chord.map((c) => m.root + c - 12), 0.022 + 0.012 * I);
    subBass(dry, i0, m.root + chord[0] - 24, bar * 0.95, 0.07 + 0.05 * I);
    // piano: sparse at low intensity, flowing 8ths at high intensity
    const pattern = I < 0.3 ? [0, 4] : I < 0.6 ? [0, 2, 3, 4, 6] : [0, 1, 2, 3, 4, 5, 6, 7];
    const arp = [0, 1, 2, 1, 2, 1, 0, 2];
    for (const s of pattern) {
      const note = m.root + chord[arp[s]] + (s >= 4 && I > 0.5 ? 12 : 0);
      const vel = (s === 0 ? 0.3 : 0.2) * (0.85 + 0.3 * r()) * (0.75 + 0.35 * I);
      const humanize = (r() - 0.5) * 0.018;
      piano(dry, Math.max(0, Math.floor((t0 + s * beat * 0.5 + humanize) * RATE)), note, beat * 0.9, vel);
    }
    // melody on top (from 0.45 intensity), rests on the 4th bar of each phrase
    if (I > 0.45 && b % 4 !== 3) {
      for (let s = 0; s < 8; s++) {
        const deg = motif[(s + (b % 2) * 3) % 8];
        if (deg === null || r() < 0.25) continue;
        piano(dry, Math.floor((t0 + s * beat * 0.5) * RATE), m.root + 12 + deg, beat * 0.8, 0.13 + 0.08 * I);
      }
    }
    // light drums when the music lifts
    if (I > 0.72) {
      for (let k = 0; k < 4; k++) {
        const ti = Math.floor((t0 + k * beat) * RATE);
        if (k % 2 === 0) softKick(drums, ti, 0.2 + 0.12 * (I - 0.72) / 0.28);
        else softClap(drums, ti, 0.05);
      }
      for (let k = 0; k < 8; k++) shaker(drums, Math.floor((t0 + (k + 0.5) * beat * 0.5) * RATE), 0.02);
    }
  }
  const wet = reverb(dry, 0.32, 1.1);
  const out = new Float32Array(n);
  let peak = 0;
  for (let i = 0; i < n; i++) {
    const t = i / RATE;
    const fade = Math.min(1, t / 1.5) * Math.min(1, (seconds - t) / 2.5);
    out[i] = (wet[i] + drums[i]) * Math.max(0, fade);
    peak = Math.max(peak, Math.abs(out[i]));
  }
  const g = peak > 0 ? 0.8 / peak : 1;
  for (let i = 0; i < n; i++) out[i] = Math.tanh(out[i] * g * 1.1) * 0.9;
  return out;
};

// ---------- sound effects ----------
const buf = (sec) => new Float32Array(Math.floor(sec * RATE));
const bell = (out, i0, f, dur, vol) => {
  const parts = [[1, 1], [2.76, 0.4], [5.4, 0.2], [8.9, 0.08]];
  for (const [mul, a] of parts) {
    const w = (TAU * f * mul) / RATE;
    const n = Math.min(out.length - i0, Math.floor(dur * RATE));
    for (let i = 0; i < n; i++) out[i0 + i] += vol * a * Math.min(1, i / 60) * Math.exp((-i / RATE) * (3 + mul) / dur) * Math.sin(w * i);
  }
};
const filteredNoise = (sec, env, cutoff) => {
  const out = buf(sec);
  let lp = 0, lp2 = 0;
  for (let i = 0; i < out.length; i++) {
    const t = i / out.length;
    const c = Math.min(0.99, cutoff(t));
    lp += c * (noise() - lp);
    lp2 += c * (lp - lp2);
    out[i] = lp2 * env(t);
  }
  return out;
};
const norm = (x, peak = 0.9) => {
  let p = 0;
  for (const v of x) p = Math.max(p, Math.abs(v));
  if (p > 0) for (let i = 0; i < x.length; i++) x[i] *= peak / p;
  return x;
};
const mixInto = (a, b, at = 0, g = 1) => {
  for (let i = 0; i < b.length && at + i < a.length; i++) a[at + i] += b[i] * g;
  return a;
};

export const SFX = {
  whoosh: () => norm(filteredNoise(0.5, (t) => Math.sin(Math.PI * Math.pow(t, 0.7)) ** 2, (t) => 0.03 + 0.25 * Math.sin(Math.PI * t)), 0.7),
  pop: () => {
    const o = buf(0.14);
    let ph = 0;
    for (let i = 0; i < o.length; i++) {
      const t = i / RATE;
      ph += (TAU * (380 + 600 * Math.exp(-t * 40))) / RATE;
      o[i] = Math.sin(ph) * Math.exp(-t * 30);
    }
    return norm(o, 0.7);
  },
  chime: () => { const o = buf(1.6); bell(o, 0, 1046.5, 1.4, 0.5); bell(o, Math.floor(0.09 * RATE), 1568, 1.3, 0.35); return norm(reverb(o, 0.3), 0.6); },
  sparkle: () => { const o = buf(1.4); [2093, 2637, 3136, 2349, 3520].forEach((f, k) => bell(o, Math.floor(k * 0.07 * RATE), f, 0.6, 0.3)); return norm(reverb(o, 0.35), 0.5); },
  coin: () => { const o = buf(0.9); bell(o, 0, 987.8, 0.25, 0.5); bell(o, Math.floor(0.08 * RATE), 1318.5, 0.7, 0.6); return norm(o, 0.6); },
  dig: () => {
    const crunch = filteredNoise(0.22, (t) => Math.exp(-t * 6) * (0.6 + 0.4 * Math.sin(t * 90)), () => 0.18);
    const o = buf(0.3);
    let ph = 0;
    for (let i = 0; i < o.length; i++) { const t = i / RATE; ph += (TAU * (130 * Math.exp(-t * 8) + 50)) / RATE; o[i] = 0.7 * Math.sin(ph) * Math.exp(-t * 18); }
    return norm(mixInto(o, crunch, 0, 0.9), 0.85);
  },
  thud: () => {
    const o = buf(0.5);
    let ph = 0;
    for (let i = 0; i < o.length; i++) { const t = i / RATE; ph += (TAU * (40 + 60 * Math.exp(-t * 20))) / RATE; o[i] = Math.sin(ph) * Math.exp(-t * 9); }
    return norm(mixInto(o, filteredNoise(0.2, (t) => Math.exp(-t * 10), () => 0.06), 0, 0.5), 0.9);
  },
  impact: () => {
    const o = buf(1.2);
    let ph = 0;
    for (let i = 0; i < o.length; i++) { const t = i / RATE; ph += (TAU * (32 + 80 * Math.exp(-t * 14))) / RATE; o[i] = Math.sin(ph) * Math.exp(-t * 4); }
    return norm(reverb(mixInto(o, filteredNoise(0.9, (t) => Math.exp(-t * 5), (t) => 0.12 * (1 - t) + 0.02), 0, 0.6), 0.3), 0.95);
  },
  splash: () => norm(filteredNoise(0.8, (t) => Math.pow(1 - t, 2) * (0.7 + 0.3 * Math.sin(t * 160)), (t) => 0.35 * (1 - t) + 0.05), 0.7),
  step: () => norm(filteredNoise(0.07, (t) => Math.exp(-t * 6), () => 0.12), 0.5),
  swell: () => {
    const n = filteredNoise(1.6, (t) => Math.pow(t, 2.2) * (t < 0.96 ? 1 : (1 - t) / 0.04), (t) => 0.02 + 0.3 * t * t);
    const o = buf(1.6);
    for (const f of [220, 330, 440]) { const w = (TAU * f) / RATE; for (let i = 0; i < o.length; i++) { const t = i / o.length; o[i] += 0.12 * Math.pow(t, 2) * (t < 0.96 ? 1 : (1 - t) / 0.04) * Math.sin(w * i * (1 + 0.02 * t)); } }
    return norm(reverb(mixInto(o, n, 0, 0.8), 0.3), 0.7);
  },
  tick: () => { const o = buf(0.05); for (let i = 0; i < o.length; i++) o[i] = Math.sin((TAU * 2400 * i) / RATE) * Math.exp((-i / RATE) * 120); return norm(o, 0.5); },
  success: () => {
    const o = buf(2.2);
    [60, 64, 67, 72].forEach((m, k) => piano(o, Math.floor(k * 0.11 * RATE), m + 12, 1.2, 0.5));
    bell(o, Math.floor(0.45 * RATE), 2093, 1.4, 0.25);
    return norm(reverb(o, 0.35), 0.75);
  },
  creak: () => {
    const o = buf(0.7);
    let ph = 0, lp = 0;
    for (let i = 0; i < o.length; i++) {
      const t = i / RATE;
      ph += (TAU * (180 + 60 * Math.sin(t * 9) + 40 * t)) / RATE;
      const saw = ((ph / TAU) % 1) * 2 - 1;
      lp += 0.08 * (saw - lp);
      o[i] = lp * Math.sin((Math.PI * i) / o.length) * (0.6 + 0.4 * Math.sin(t * 70));
    }
    return norm(o, 0.5);
  },
};

export const makeSfx = (dir) => {
  for (const [name, fn] of Object.entries(SFX)) writeWav(path.join(dir, `${name}.wav`), fn());
  return Object.keys(SFX);
};

// CLI
if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const [cmd, target, ...rest] = process.argv.slice(2);
  const opt = (k, d) => {
    const i = rest.indexOf(`--${k}`);
    return i >= 0 ? rest[i + 1] : d;
  };
  if (cmd === "music" && target) {
    writeWav(target, makeMusic({ seconds: Number(opt("seconds", 40)), mood: opt("mood", "calm"), bpm: opt("bpm") ? Number(opt("bpm")) : undefined, seed: Number(opt("seed", 7)) }));
    console.log(`Wrote ${target}`);
  } else if (cmd === "sfx" && target) {
    console.log(`Wrote ${makeSfx(target).join(", ")} to ${target}`);
  } else {
    console.log(`Usage:\n  node tools/sound.mjs music out.wav --seconds 40 --mood ${MUSIC_MOODS.join("|")}\n  node tools/sound.mjs sfx public/sfx`);
  }
}
