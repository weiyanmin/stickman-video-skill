#!/usr/bin/env node
// One-time setup / health check. Safe to run again any time.
//   node tools/setup.mjs          install everything that's missing
//   node tools/setup.mjs --check  only report status
//
// Needs only Node.js 20+ (npm comes with it). FFmpeg + headless Chrome are bundled/downloaded by Remotion,
// so you do NOT need to install ffmpeg yourself.

import fs from "node:fs";
import path from "node:path";
import { spawnSync } from "node:child_process";
import { fileURLToPath } from "node:url";

const here = path.dirname(fileURLToPath(import.meta.url));
const root = path.resolve(here, "..");
const isWin = process.platform === "win32";
const check = process.argv.includes("--check");
const ok = (m) => console.log(`  [ok] ${m}`);
const bad = (m) => console.log(`  [!!] ${m}`);

console.log("Stick-figure video engine setup\n");
const major = Number(process.versions.node.split(".")[0]);
if (major < 20) {
  bad(`Node ${process.versions.node} is too old (need 20+). Install the LTS from https://nodejs.org (Windows: winget install OpenJS.NodeJS.LTS, macOS: brew install node).`);
  process.exit(1);
}
ok(`Node ${process.versions.node} on ${process.platform}/${process.arch}`);

const run = (cmd, a) => {
  const r = spawnSync(isWin ? `${cmd}.cmd` : cmd, a, { cwd: root, stdio: "inherit", shell: isWin });
  return r.status === 0;
};

const hasDeps = fs.existsSync(path.join(root, "node_modules", "@remotion", "renderer")) && fs.existsSync(path.join(root, "node_modules", "msedge-tts"));
if (hasDeps) ok("npm packages installed");
else if (check) bad("npm packages missing (run: npm run setup)");
else {
  console.log("  Installing npm packages (~250 MB, 1-3 minutes)...");
  const lock = fs.existsSync(path.join(root, "package-lock.json"));
  if (!run("npm", [lock ? "ci" : "install", "--no-audit", "--no-fund"]) && !run("npm", ["install", "--no-audit", "--no-fund"])) {
    bad("npm install failed - read the error above (often: no internet, or a proxy).");
    process.exit(1);
  }
  ok("npm packages installed");
}

if (!check) {
  console.log("  Checking headless browser for rendering (downloads ~100-150 MB the first time)...");
  if (!run("npx", ["remotion", "browser", "ensure"])) {
    bad("Could not download the headless browser. On Linux you may need: sudo apt-get install -y libnss3 libatk1.0-0 libatk-bridge2.0-0 libcups2 libxkbcommon0 libxcomposite1 libxdamage1 libxrandr2 libgbm1 libpango-1.0-0 libasound2");
    process.exit(1);
  }
  ok("headless browser ready");
}

const sfxDir = path.join(root, "public", "sfx");
if (!fs.existsSync(path.join(sfxDir, "success.wav")) && !check) {
  const { makeSfx } = await import("./sound.mjs");
  makeSfx(sfxDir);
}
fs.existsSync(path.join(sfxDir, "success.wav")) ? ok("sound effects present") : bad("sound effects missing");
fs.existsSync(path.join(root, "public", "fonts", "Montserrat-ExtraBold.woff2")) ? ok("caption font present (Montserrat)") : bad("public/fonts/Montserrat-ExtraBold.woff2 missing");

// Burmese (Myanmar) caption font: bundled; re-download if someone deleted it.
const myFont = path.join(root, "public", "fonts", "NotoSansMyanmar-Bold.ttf");
if (!fs.existsSync(myFont) && !check) {
  try {
    const r = await fetch("https://github.com/notofonts/notofonts.github.io/raw/main/fonts/NotoSansMyanmar/hinted/ttf/NotoSansMyanmar-Bold.ttf");
    if (r.ok) fs.writeFileSync(myFont, Buffer.from(await r.arrayBuffer()));
  } catch {}
}
fs.existsSync(myFont) ? ok("Myanmar font present (Burmese captions)") : bad("public/fonts/NotoSansMyanmar-Bold.ttf missing (only needed for Burmese videos)");

// Optional: pre-install the Burmese Python helpers (only when asked: node tools/setup.mjs --burmese)
if (process.argv.includes("--burmese") && !check) {
  console.log("  Installing Burmese helpers (Python env + Myanmar ASR + Nara Mini voice; ~500 MB one time)...");
  const py = ["python3", "python", "py"].find((c) => spawnSync(c, ["--version"], { encoding: "utf8" }).status === 0);
  if (!py) bad("Python 3.9+ not found: Burmese captions will use Edge phrase timings (still fine).");
  else {
    const r = spawnSync(py, [path.join(here, "burmese.py"), "setup", "--with", "align,tts"], { cwd: root, stdio: "inherit" });
    r.status === 0 ? ok("Burmese helpers ready (tools/burmese.py)") : bad("Burmese helper setup failed (see above); Burmese videos still work with Edge timings");
  }
}

const ff = spawnSync(isWin ? "npx.cmd" : "npx", ["remotion", "ffmpeg", "-version"], { cwd: root, encoding: "utf8", shell: isWin });
ff.status === 0 ? ok("ffmpeg available (bundled with Remotion)") : bad("bundled ffmpeg not found yet (run npm run setup)");

console.log(`\nReady. Next:\n  node tools/make.mjs new my-video\n  (edit src/videos/my-video/video.json + scenes.tsx)\n  node tools/make.mjs my-video --stills\n  node tools/make.mjs my-video\n`);
