# Stickman Video Skill Pack 🧍

[![MIT License](https://img.shields.io/badge/License-MIT-yellow.svg)](LICENSE)

Make **"Simply Animated" style stick-figure vertical videos** (YouTube Shorts / TikTok / Reels, 1080x1920 MP4)
just by asking your AI code editor: a white stick figure on flat backgrounds (night, water, earth layers,
grass, rocks), gold trophies, coins and chests, short punchy captions, a calm narrator, soft music and
sound effects. Everything is drawn and animated with code. **Free: no API keys, no paid services.**

The motion is built to look natural: a real rig with joint angles and inverse kinematics (feet stay planted,
hands stay on the shovel/oar/ladder), breathing and blinking, walks and runs driven by distance (no foot
sliding), anticipation and squash/stretch on jumps, overlapping action and follow-through, springs and smooth
easing, gentle camera push-ins/pans and impact shakes, scene cross-fades and pop-in captions.

Works in **Claude Code, Codex, Cursor** (and other agents that read `AGENTS.md`), on **Windows, macOS and Linux**.

## Example video

**Why Poor People Stay Poor** follows a payday through bills, a phone purchase, and the choices and
circumstances that shape your finances. The 46.4-second Short uses English narration, synced captions,
original vector animation, and synthesized music and sound effects.

<a href="https://github.com/weiyanmin/stickman-video-skill/raw/refs/heads/main/examples/why-poor-people-stay-poor.mp4">
  <img src="examples/why-poor-people-stay-poor-thumbnail.png" alt="Watch Why Poor People Stay Poor — Work hard. Still broke?" width="270">
</a>

[Watch or download the example MP4](https://github.com/weiyanmin/stickman-video-skill/raw/refs/heads/main/examples/why-poor-people-stay-poor.mp4)

## How to use (3 steps)

1. **Unzip** this folder anywhere (e.g. Desktop).
2. **Open the folder** `stickman-video-skill` in your editor:
   - Claude Code: `cd` into the folder in a terminal and run `claude`
   - Codex: `cd` into the folder and run `codex` (or open it in the Codex app/IDE extension)
   - Cursor: File > Open Folder, then open the Agent chat
3. **Paste the test prompt** from `TEST_PROMPT.txt` (or just ask: *"Make a stickman short about <your topic>"*).

The AI installs everything it needs by itself (Node.js packages, renderer, voice) the first time
(about 3-5 minutes, ~400 MB), writes the script, animates the scenes, checks still frames and motion strips,
renders the MP4 and creates a matching YouTube thumbnail, title and description. The completed pack is
saved in `engine/renders/<video-name>/` as `<video-name>.mp4`, `thumbnail.png`, `youtube-title.txt`
and `youtube-description.txt`. The agent previews the thumbnail and gives you the title and description
ready to copy.

> If your editor asks for permission to run commands or use the internet, click **Allow/Approve**.
> (In Codex, "Auto"/"Full access" mode avoids repeated prompts.)

## What's inside

| Path | What it is |
|---|---|
| `SKILL.md`, `.claude/skills/stickman-video/SKILL.md` | Skill for Claude Code |
| `AGENTS.md` | Same instructions for Codex / Cursor / other agents |
| `CLAUDE.md` | Claude Code project memory (imports AGENTS.md) |
| `.cursor/rules/stickman-video.mdc` | Cursor rule (always on) |
| `engine/` | The video engine: Remotion project, stick-figure rig + motion library, scenery/props/effects, free TTS, music & SFX synthesizer |
| `engine/src/stick/` | The natural-motion toolkit (rig, IK, poses, action clips, camera, captions) |
| `engine/src/videos/sample-keep-digging/` | A complete ~39 s example ("Keep digging") |
| `engine/src/videos/sample-motion-library/` | Every action clip in one video (idle, walk, run, jump, dig, row, climb, push, give up, point, open chest, celebrate) |
| `engine/src/videos/sample-burmese-keep-going/` | A short Burmese example (Burmese voice + syllable-synced captions) |
| `examples/` | Rendered sample videos and contact sheets (so you can see the style) |
| `TEST_PROMPT.txt` | One prompt to test everything (plus an optional Burmese test prompt) |
| `engine/tools/burmese.py` | Burmese helpers: Nara Mini voice, Myanmar ASR caption alignment, Raj / Nara SAR transcript check |

### Burmese (မြန်မာ) videos

Ask for it in Burmese or say "in Burmese" (e.g. *"Make a stickman short in Burmese about never giving up"*).
The AI then uses a Burmese voice (free Edge `my-MM-ThihaNeural` / `my-MM-NilarNeural`, or offline
**Nara Mini v1**), Burmese captions in Noto Sans Myanmar highlighted syllable by syllable and timed with
**Myanmar ASR** (freococo), and can double-check the voice-over with **Raj 0.6B / 1.7B** (Aung Zay Thant)
or **Nara SAR**. These run on your CPU (no GPU) and need Python 3.9+; the first Burmese video downloads
about 0.4-1.3 GB of models into `engine/.burmese/`. English stays the default.

Only need: internet for the first setup and for the voice. Node.js is installed by the AI if missing.

## Voice privacy

The default Edge TTS voice sends narration text to Microsoft's speech service. For local speech
synthesis after downloading the models, set `"engine": "kokoro"` for English or `"engine": "nara"`
for Burmese in `video.json`. Caption alignment and Burmese transcript checks run locally.

## License

The skill pack and original engine code are available under the [MIT License](LICENSE).
See [CREDITS.md](CREDITS.md) and [third_party/](third_party/) for upstream notices and component licenses.
Remotion and bundled fonts have their own licensing terms, documented in the credits.
