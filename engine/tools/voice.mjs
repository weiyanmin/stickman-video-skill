#!/usr/bin/env node
// Free text-to-speech with word timings. No API keys, no paid services.
//
// Engines (tried in this order with --engine auto, the default):
//   edge     Microsoft Edge "Read Aloud" neural voices via the msedge-tts npm package (free, online, best quality)
//   edge-py  the same voices via Python `edge-tts` (used only if Python + `pip install edge-tts` exist)
//   kokoro   Kokoro-82M, open-weights, runs OFFLINE on your CPU (auto-installs `kokoro-js` + ~90 MB model once)
//   nara     Burmese only: Nara Mini v1 (YeeNyunn/nara-mini-v1), OFFLINE on CPU via tools/burmese.py (Python)
//   none     silent; captions are timed by reading speed
//
// Burmese (--lang my): auto order is edge (my-MM-NilarNeural / my-MM-ThihaNeural) -> edge-py -> nara -> none.
//
//   node tools/voice.mjs "Hello there" out/hello --voice en-US-AndrewNeural --rate +8% --engine auto
//   -> out/hello.mp3 (or .wav) + out/hello.words.json

import fs from "node:fs";
import path from "node:path";
import os from "node:os";
import { spawnSync } from "node:child_process";
import { fileURLToPath } from "node:url";

const here = path.dirname(fileURLToPath(import.meta.url));
const root = path.resolve(here, "..");
const isWin = process.platform === "win32";
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

// Kokoro voice to use when a given Edge voice is unavailable.
const KOKORO_DEFAULT = { male: "am_michael", female: "af_heart" };
const FEMALE_EDGE = /(Aria|Jenny|Ava|Emma|Michelle|Sonia|Libby|Natasha|Clara|Neerja|Nanami|Xiaoxiao|Female)/i;

export const ffprobeDuration = (file) => {
  const r = spawnSync(isWin ? "npx.cmd" : "npx", ["remotion", "ffprobe", "-v", "error", "-show_entries", "format=duration", "-of", "csv=p=0", file], {
    cwd: root,
    encoding: "utf8",
    shell: isWin,
  });
  const d = parseFloat(String(r.stdout).trim().split(/\s+/).pop());
  if (Number.isFinite(d) && d > 0) return d;
  // fallback: WAV header
  if (file.endsWith(".wav")) {
    const b = fs.readFileSync(file);
    return (b.length - 44) / b.readUInt32LE(28);
  }
  return 0;
};

// ---------- Burmese syllables (same rule as tools/burmese.py) ----------
const MY_BREAK = /((?<!\u1039)[\u1000-\u1021](?!\u1037?[\u103a\u1039])|[\u1023-\u102a\u103f\u104c-\u104f\u104a\u104b]|[\u1040-\u1049]+|[A-Za-z0-9]+)/gu;
export const isBurmese = (text) => /[\u1000-\u109f]/.test(text);
export const mySyllables = (phrase) => {
  const parts = phrase.trim().replace(MY_BREAK, "\u0000$1").split("\u0000").filter((p) => p.trim());
  const out = [];
  for (const p of parts) {
    if (out.length && !/^[\u1000-\u102a\u103f-\u1049A-Za-z0-9]/u.test(p)) out[out.length - 1] += p;
    else out.push(p);
  }
  return out;
};
/** Split phrase-level timings (Edge gives one boundary per space-separated phrase) into syllable tokens. */
export const burmeseSyllableWords = (phraseWords) =>
  phraseWords.flatMap((w) => {
    const syl = mySyllables(w.t);
    if (syl.length <= 1) return [{ t: w.t, s: w.s, e: w.e }];
    const total = syl.reduce((a, x) => a + x.length, 0);
    let t = w.s;
    return syl.map((x, i) => {
      const d = ((w.e - w.s) * x.length) / total;
      const r = { t: x, s: +t.toFixed(3), e: +(t + d).toFixed(3), ...(i > 0 ? { j: true } : {}) };
      t += d;
      return r;
    });
  });

/** Spread words evenly (by length) over [lead, duration] when an engine gives no timings. */
export const fakeWords = (text, duration, lead = 0.1) => {
  if (isBurmese(text)) {
    // keep phrase text intact (Myanmar vowel signs are \p{M}); proportional by length, then split into syllables
    const phrases = text.split(/\s+/).filter(Boolean);
    const tot = phrases.reduce((a, p) => a + p.length + 1, 0) || 1;
    const span = Math.max(0.1, duration - lead - 0.05);
    let t = lead;
    return burmeseSyllableWords(
      phrases.map((p) => {
        const d = ((p.length + 1) / tot) * span;
        const w = { t: p, s: +t.toFixed(3), e: +(t + d * 0.95).toFixed(3) };
        t += d;
        return w;
      }),
    );
  }
  const tokens = text.split(/\s+/).filter(Boolean);
  const total = tokens.reduce((a, t) => a + t.length + 1, 0) || 1;
  let t = lead;
  const span = Math.max(0.1, duration - lead - 0.05);
  return tokens.map((tok) => {
    const d = ((tok.length + 1) / total) * span;
    const w = { t: tok.replace(/[^\p{L}\p{N}'%$.-]/gu, "").replace(/\.$/, ""), s: +t.toFixed(3), e: +(t + d * 0.9).toFixed(3) };
    t += d;
    return w;
  });
};

const escapeXml = (s) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;").replace(/'/g, "&apos;");

async function edgeNode(text, outBase, { voice, rate, pitch }) {
  const { MsEdgeTTS, OUTPUT_FORMAT } = await import("msedge-tts");
  let lastErr;
  for (let attempt = 1; attempt <= 6; attempt++) {
    const tts = new MsEdgeTTS();
    const tmp = fs.mkdtempSync(path.join(os.tmpdir(), "pxtts-"));
    try {
      await tts.setMetadata(voice, OUTPUT_FORMAT.AUDIO_24KHZ_96KBITRATE_MONO_MP3, { wordBoundaryEnabled: true });
      const { audioFilePath, metadataFilePath } = await tts.toFile(tmp, escapeXml(text), { rate, pitch });
      const size = fs.existsSync(audioFilePath) ? fs.statSync(audioFilePath).size : 0;
      if (size < 1000) throw new Error("empty audio");
      fs.copyFileSync(audioFilePath, `${outBase}.mp3`);
      const meta = metadataFilePath && fs.existsSync(metadataFilePath) ? JSON.parse(fs.readFileSync(metadataFilePath, "utf8")) : { Metadata: [] };
      const words = (meta.Metadata || [])
        .filter((m) => m.Type === "WordBoundary")
        .map((m) => ({ t: m.Data.text.Text, s: +(m.Data.Offset / 1e7).toFixed(3), e: +((m.Data.Offset + m.Data.Duration) / 1e7).toFixed(3) }));
      return { file: `${outBase}.mp3`, words };
    } catch (e) {
      lastErr = e;
      await sleep(800 * attempt);
    } finally {
      try { tts.close(); } catch {}
      fs.rmSync(tmp, { recursive: true, force: true });
    }
  }
  throw new Error(`edge TTS failed after retries: ${String(lastErr?.message ?? lastErr).split("\n")[0]}`);
}

function findPython() {
  for (const cmd of isWin ? ["py", "python", "python3"] : ["python3", "python"]) {
    const r = spawnSync(cmd, ["-c", "import edge_tts"], { encoding: "utf8" });
    if (r.status === 0) return cmd;
  }
  return null;
}

async function edgePy(text, outBase, { voice, rate, pitch }) {
  const py = findPython();
  if (!py) throw new Error("Python edge-tts not installed");
  const script = `
import asyncio, json, sys, edge_tts
text, voice, rate, pitch, out = sys.argv[1:6]
async def main():
    c = edge_tts.Communicate(text, voice, rate=rate, pitch=pitch, boundary="WordBoundary")
    words = []
    with open(out + ".mp3", "wb") as f:
        async for ch in c.stream():
            if ch["type"] == "audio": f.write(ch["data"])
            elif ch["type"] == "WordBoundary":
                words.append({"t": ch["text"], "s": round(ch["offset"]/1e7, 3), "e": round((ch["offset"]+ch["duration"])/1e7, 3)})
    json.dump(words, open(out + ".pywords.json", "w"))
asyncio.run(main())
`;
  for (let attempt = 1; attempt <= 5; attempt++) {
    const r = spawnSync(py, ["-c", script, text, voice, rate, pitch, outBase], { encoding: "utf8" });
    if (r.status === 0 && fs.existsSync(`${outBase}.mp3`) && fs.statSync(`${outBase}.mp3`).size > 1000) {
      const words = JSON.parse(fs.readFileSync(`${outBase}.pywords.json`, "utf8"));
      fs.rmSync(`${outBase}.pywords.json`, { force: true });
      return { file: `${outBase}.mp3`, words };
    }
    await sleep(800 * attempt);
  }
  throw new Error("Python edge-tts failed after retries");
}

export function findPlainPython() {
  for (const cmd of isWin ? ["py", "python", "python3"] : ["python3", "python"]) {
    const r = spawnSync(cmd, ["-c", "import sys; assert sys.version_info >= (3, 9)"], { encoding: "utf8" });
    if (r.status === 0) return cmd;
  }
  return null;
}

/** Run tools/burmese.py (it manages its own venv + models). Returns parsed JSON from the last stdout line. */
export function burmesePy(args, { quiet = false } = {}) {
  const py = findPlainPython();
  if (!py) throw new Error("Python 3.9+ not found (needed for Burmese helpers)");
  const r = spawnSync(py, [path.join(here, "burmese.py"), ...args], {
    encoding: "utf8",
    cwd: root,
    maxBuffer: 64 * 1024 * 1024,
    stdio: ["ignore", "pipe", quiet ? "pipe" : "inherit"],
    env: { ...process.env, PYTHONIOENCODING: "utf-8" },
  });
  const last = String(r.stdout || "").trim().split("\n").pop();
  if (r.status !== 0 || !last) throw new Error(`burmese.py ${args[0]} failed (exit ${r.status})${quiet && r.stderr ? ": " + String(r.stderr).trim().split("\n").pop() : ""}`);
  return JSON.parse(last);
}

const NARA_FEMALE = "shoon";
const NARA_MALE = "ko-banyar";
async function nara(text, outBase, { voice, naraVoice }) {
  const v = naraVoice || (/Thiha|Male/i.test(voice) ? NARA_MALE : NARA_FEMALE);
  const res = burmesePy(["tts", "--text", text, "--out", outBase, "--voice", v]);
  return { file: res.file, words: null };
}

let kokoroModel = null;
async function kokoro(text, outBase, { voice, kokoroVoice }) {
  let mod;
  try {
    mod = await import("kokoro-js");
  } catch {
    console.log("  Installing kokoro-js for offline voice (one time)...");
    const r = spawnSync(isWin ? "npm.cmd" : "npm", ["install", "kokoro-js", "--no-save", "--no-audit", "--no-fund"], { cwd: root, stdio: "inherit", shell: isWin });
    if (r.status !== 0) throw new Error("could not install kokoro-js");
    mod = await import("kokoro-js");
  }
  if (!kokoroModel) {
    console.log("  Loading Kokoro model (downloads ~90 MB the first time)...");
    kokoroModel = await mod.KokoroTTS.from_pretrained("onnx-community/Kokoro-82M-v1.0-ONNX", { dtype: "q8", device: "cpu" });
  }
  const kv = kokoroVoice || (FEMALE_EDGE.test(voice) ? KOKORO_DEFAULT.female : KOKORO_DEFAULT.male);
  const audio = await kokoroModel.generate(text, { voice: kv });
  await audio.save(`${outBase}.wav`);
  return { file: `${outBase}.wav`, words: null };
}

/**
 * Synthesize `text` to `${outBase}.mp3|.wav` and `${outBase}.words.json`.
 * Returns { file, words, duration, engine }.
 */
export async function synthesize(text, outBase, opts = {}) {
  const my = opts.lang === "my";
  const o = { voice: my ? "my-MM-NilarNeural" : "en-US-AndrewNeural", rate: "+0%", pitch: "+0Hz", engine: "auto", ...opts };
  if (my && !/^my-MM-/.test(o.voice)) o.voice = "my-MM-NilarNeural";
  fs.mkdirSync(path.dirname(path.resolve(outBase)), { recursive: true });
  // Kokoro has no Burmese voice; Burmese falls back to Nara Mini (offline) instead.
  const order = o.engine === "auto" ? (my ? ["edge", "edge-py", "nara", "none"] : ["edge", "edge-py", "kokoro", "none"]) : [o.engine];
  const errors = [];
  for (const eng of order) {
    try {
      let res;
      if (eng === "edge") res = await edgeNode(text, outBase, o);
      else if (eng === "edge-py") res = await edgePy(text, outBase, o);
      else if (eng === "kokoro") res = await kokoro(text, outBase, o);
      else if (eng === "nara") res = await nara(text, outBase, o);
      else if (eng === "none") {
        const duration = isBurmese(text)
          ? Math.max(1.5, text.split(/\s+/).flatMap(mySyllables).length / 4.5 + 0.4) // ~4.5 syllables/s
          : Math.max(1.5, text.split(/\s+/).length / 2.6 + 0.4); // ~155 wpm
        return { file: null, words: fakeWords(text, duration), duration, engine: "none" };
      } else throw new Error(`unknown engine ${eng}`);
      const duration = ffprobeDuration(res.file);
      let words = res.words && res.words.length ? res.words : fakeWords(text, duration);
      if (res.words && res.words.length && isBurmese(text)) words = burmeseSyllableWords(words);
      fs.writeFileSync(`${outBase}.words.json`, JSON.stringify(words, null, 1));
      return { ...res, words, duration, engine: eng };
    } catch (e) {
      errors.push(`${eng}: ${String(e?.message ?? e).split("\n")[0]}`);
      if (order.length > 1) console.log(`  voice engine "${eng}" unavailable (${errors.at(-1)}); trying next...`);
    }
  }
  throw new Error(`No TTS engine worked:\n  ${errors.join("\n  ")}`);
}

// CLI
if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const a = process.argv.slice(2);
  const opt = (k, d) => {
    const i = a.indexOf(`--${k}`);
    return i >= 0 ? a[i + 1] : d;
  };
  const [text, outBase] = a.filter((x, i) => !x.startsWith("--") && !(a[i - 1] || "").startsWith("--"));
  if (!text || !outBase) {
    console.log('Usage: node tools/voice.mjs "text" out/base --voice en-US-AndrewNeural --rate +8% --engine auto|edge|edge-py|kokoro|nara|none [--lang my]');
    process.exit(1);
  }
  const o = { rate: opt("rate", "+0%"), engine: opt("engine", "auto"), kokoroVoice: opt("kokoro-voice"), naraVoice: opt("nara-voice"), lang: opt("lang", isBurmese(text) ? "my" : "en") };
  if (opt("voice")) o.voice = opt("voice");
  const r = await synthesize(text, outBase, o);
  console.log(`${r.engine}: ${r.file ?? "(silent)"} ${r.duration.toFixed(2)}s, ${r.words.length} words`);
  process.exit(0);
}
