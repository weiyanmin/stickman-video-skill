---
name: stickman-video
description: Make finished "Simply Animated" style stick-figure vertical videos (1080x1920 MP4 for YouTube Shorts, TikTok, Reels) animated purely with code - motivational / mindset stories, life lessons, short explainers. A white stick figure with a natural-motion rig (IK, springs, overlapping action) on flat vector scenes (black backgrounds, earth layers, water, grass, gold trophies, coins, treasure chests). Free calm narrator voice (Edge neural TTS or offline Kokoro), word-synced captions, generated gentle music and soft sfx, rendered locally with Remotion, plus a custom YouTube thumbnail, title and description. No paid APIs. Use when the user asks for a stick figure / stickman video, a Simply Animated style reel, a motivational or mindset short, or a code-animated short. Also makes Burmese (Myanmar) videos (Burmese voice-over + Burmese captions) when the user asks for Burmese.
license: MIT
---

# Stickman Video Skill: "Simply Animated" style shorts made with code only

You (the AI agent) make finished **stick-figure vertical videos (1080x1920 MP4)** for YouTube Shorts,
TikTok and Reels, in the style of the "Simply Animated" motivational reels: a white stick figure (round
head, line limbs) on flat, minimal vector scenes (black, earth cross-sections, water, grass, rocks), gold
rewards (trophies, coins, treasure chests) and short punchy captions. Every frame is drawn in code
(React + SVG in Remotion), the voice is free text-to-speech, the music and sound effects are synthesized,
and captions are synced word by word. No paid APIs, no API keys, no stock footage.
Every finished video also includes a custom YouTube thumbnail, a click-worthy title and a ready-to-paste description.

The figure moves **naturally**: a real rig with joint angles, inverse kinematics (feet stay planted, hands
stay on the shovel), easing and springs, anticipation, overlapping action and follow-through, breathing and
blinking. Use that system (section 3); never animate limbs with raw linear interpolation.

**The user should not have to do anything except give a topic.** You do all of it: install,
write the script, draw the scenes, render, check and report. Never tell the user to run a
command themselves if you can run it. Only stop to ask when something truly needs them
(for example an OS password prompt or a sandbox/network approval).

The project root is the folder that contains `engine/` (this skill lives in `.claude/skills/stickman-video/` inside it). All commands below run inside `engine/`.

## 0. Setup (do this automatically, once per machine)

1. Check Node: `node -v`. You need **v20 or newer**. If it's missing or too old, install it yourself:
   - **Windows:** `winget install -e --id OpenJS.NodeJS.LTS --accept-source-agreements --accept-package-agreements`
     then open a new terminal (or use the full path `"C:\Program Files\nodejs\node.exe"`).
   - **macOS:** `brew install node` (if Homebrew is missing, download the LTS .pkg from https://nodejs.org and run `sudo installer -pkg <file> -target /`).
   - **Linux:** `curl -fsSL https://deb.nodesource.com/setup_22.x | sudo -E bash - && sudo apt-get install -y nodejs` (or use nvm).
2. `cd engine && node tools/setup.mjs`
   This installs the npm packages (~250 MB), downloads Remotion's headless browser, creates the
   sound effects and confirms the fonts. **FFmpeg is bundled with Remotion; you do not need
   to install it.** Re-running setup is safe. `node tools/setup.mjs --check` just reports status.
3. If a command fails because your sandbox blocks the network (Codex, some Cursor modes), ask
   the user once to approve network access for this command, then continue.

## 1. Write the script (you do this; never ask the user to write it)

If the user gave only a topic, choose the story yourself. Aim for **30-45 seconds, 6-9 scenes**.
These reels work best as a **tiny story with one lesson**, told by a calm narrator:

Default to **second-person narration**, addressing the viewer as **"You"** with matching
"your" / "yourself" pronouns. Keep this viewpoint consistent throughout the script and captions.
Adapt narration from reference videos to this viewpoint. Use another viewpoint when the user
explicitly requests it.

- **Scene 1 = hook**, 10 words or fewer, spoken immediately: a bold claim or a relatable truth
  ("You might quit right before you hit the treasure.").
- **Struggle**: the figure tries (digging, climbing, rowing, pushing a boulder, running) and it is hard.
  Show time passing (a DAY counter, layers going by, the sun moving).
- **Low point**: doubt, giving up, sitting with head down. Give it a beat of silence (`"pad": 0.9`).
- **Turn**: what you couldn't see / one more try / a small decision.
- **Payoff**: the reward (treasure, trophy, summit, finish line) and celebration.
- **Last scene**: the lesson in 3-7 words, shown as a big `Title` too ("Keep digging."). No "thanks for watching".
- One idea per scene, 7-14 spoken words each. Short sentences. Use "..." for a natural pause.
- Spoken pace ~140 words/min with the calm voice, so 40 s is about 85-95 words in total.
- Facts (if any) must be correct; quotes must be real or clearly generic. No invented statistics.

## 2. Create the video folder

```bash
cd engine
node tools/make.mjs new <slug>        # e.g. climb-the-mountain (lowercase, digits, dashes)
```

This creates `engine/src/videos/<slug>/video.json` and `scenes.tsx` from the template.
Use `engine/src/videos/sample-keep-digging/` as the reference example (read both files before
writing your first video) and `engine/src/videos/sample-motion-library/` for every action clip in use.

### video.json

```json
{
  "title": "Keep digging",
  "voice": "en-US-AndrewMultilingualNeural",
  "rate": "-6%",
  "musicMood": "hopeful",
  "musicCurve": [[0, 0.5], [18, 0.3], [24, 0.15], [32, 0.6], [34, 1]],
  "scenes": [
    { "id": "hook", "component": "Hook", "narration": "You might quit right before you hit the treasure.",
      "sfx": [{ "sound": "whoosh", "at": 0.9, "volume": 0.25 }] },
    { "id": "giveup", "component": "GiveUp", "narration": "So you sat down, wondering if this was really for you.", "pad": 0.9 },
    { "id": "swing", "component": "OneMoreSwing", "narration": "You stood up, and swung one more time.", "transition": "dip" }
  ]
}
```

| field | meaning |
|---|---|
| `scenes[].component` | name of the React component exported from `scenes.tsx` that draws this scene |
| `scenes[].narration` | exactly what the voice says (also becomes the captions) |
| `scenes[].sfx` | optional sound cues: `whoosh pop chime sparkle coin dig thud impact splash step swell tick success creak`; `at` = seconds into the scene, `volume` 0-1 (default 0.4). For sounds tied to motion (every shovel hit, footsteps, a landing) use `<Sfx at={frame} sound="dig" />` inside the scene instead |
| `scenes[].pad` / `minSeconds` | extra hold after speech (default 0.35 s; use 0.6-1.0 for dramatic beats) / minimum scene length (1.2 s) |
| `scenes[].transition` | how the scene comes in: `fade` (default soft 12-frame cross-fade), `dip` (through black: for a time jump or a big moment), `cut` |
| `voice`, `rate`, `pitch` | Edge neural voice, speed and pitch. Calm natural narrators: `en-US-AndrewMultilingualNeural` (warm male, recommended), `en-US-AndrewNeural`, `en-US-BrianNeural`, `en-US-ChristopherNeural` (deep), `en-US-AvaMultilingualNeural` / `en-US-EmmaMultilingualNeural` (female), `en-GB-RyanNeural`. Use `rate` `-8%`..`-2%` for a calm read. Burmese: `my-MM-ThihaNeural`, `my-MM-NilarNeural` |
| `engine` | `auto` (default) = edge, then Python edge-tts, then offline Kokoro, then silent captions. Burmese: edge, edge-py, then offline `nara` (Nara Mini v1) |
| `lang` | omit for English (default). `"my"` = **Burmese mode** (see "Burmese mode" below) |
| `musicMood` | generated gentle music: `calm`, `hopeful`, `emotional`, `uplifting`, `tense`; `"music": false` to disable; `musicVolume` (default 0.18); `musicSeed` for a different melody |
| `musicCurve` | optional intensity over time `[[seconds, 0..1], ...]`: low = sparse piano (sad / doubtful parts), above 0.72 = flowing piano + soft drums (the payoff). Shape it to the story |
| `duck` | `false` to stop lowering the music under the voice (default on) |
| `captions`, `captionY`, `captionStyle` | `false` to turn captions off; caption top in px (default 1290; 1350-1400 if the subject's feet are low); `"outline"` (default, bold white with dark outline, spoken word in gold) or `"box"` (dark rounded box) |
| `fps` | default 30 |

Scene length is set automatically from the voiceover, so you never time scenes by hand. The final MP4's
audio is loudness-normalised to -15 LUFS (`--no-normalize` skips it).

## 3. Draw the scenes in `scenes.tsx` (this is where the video is made)

Every scene is a React component that draws an SVG on a **1080x1920 canvas** (px). Import everything
from `../../stick`:

```tsx
import React from "react";
import { useCurrentFrame, useVideoConfig } from "remotion";
import { Canvas, Camera, StickFigure, Title, Ground, Trophy, Sparkles, Vignette,
         idle, locomote, celebrate, lagged, mix, blend, POSES, tween, ease, drift, shakeAt, at, C } from "../../stick";
import type { SceneProps } from "../../stick";

export const Arrive: React.FC<SceneProps> = ({ durationInFrames, words }) => {
  const f = useCurrentFrame();
  const { fps } = useVideoConfig();
  const t = f / fps;                                    // clips take SECONDS
  const walk = (tt: number) => locomote(tt, { t0: 0.3, t1: 2.6, dist: 1.0 }); // walk in, stop
  const win = Math.round(at(words, "trophy", 2.8) * fps);                     // sync to the voice
  const clip = (tt: number) => mix((x) => walk(x).pose, (x) => celebrate(x), tt, win / fps, 0.4);
  return (
    <Canvas bg={C.black}>
      <Camera zoom={tween(f, 0, durationInFrames, 1, 1.1, ease.inOutSine)} y={980} shake={drift(f)}>
        <Ground y={1200} color="#1b1c20" />
        <Trophy x={820} y={1200} h={240} />
        <StickFigure pose={lagged(clip, t)} x={260 + walk(t).dx * 520} y={1200} size={520} shadow />
      </Camera>
      <Title text="YOU MADE IT" frame={f} at={win} y={380} accentWords={["made"]} />
      <Vignette />
    </Canvas>
  );
};
```

### The natural-motion system (`engine/src/stick/`, short and readable)

- **Rig** (`rig.ts`): a `Pose` is a flat record of numbers: `torso` lean, `head` tilt, `fSh/fEl bSh/bEl`
  (front / back shoulder + elbow), `fHip/fKn bHip/bKn` (hips + knees), `hipX hipY plant lift rot squash`,
  IK targets (`fHandX/fHandY/fHandW`, ... `bFootX/bFootY/bFootW`) and a held prop pose (`propX/propY/propA/propW`).
  Angles are degrees, limbs measured from straight down, + = forward. Units = figure height, origin = the
  ground point under the figure, x forward, y up. `plant: 1` (default) puts the lowest foot/knee on the
  ground automatically. Because poses are just numbers, **any two poses blend smoothly**.
- **Pose tools**: `pose({...})` (fill from standing), `blend(a, b, k)`, `add(p, offsets, k)` (layering),
  `track(t, [{t, pose, ease}])` (key poses with easing), `mix(clipA, clipB, t, t0, dur)` (cross-fade
  clips), `lagged(clip, t)` (**overlapping action / follow-through**: head, elbows and arms trail the body
  by 30-120 ms, so moves settle instead of stopping dead). **Always wrap the final clip in `lagged`.**
- **Pose library** (`POSES.*`): `stand proud crouch armsUp victoryFront standFront fistPump point shrug think lookUp tired
  sitDejected sit kneel kneelBoth headInHands push reach lieBack`.
- **Action clips** (`clips.ts`, all return a Pose for time t in seconds):
  `idle(t)` breathing + slow weight shift + micro head motion, feet pinned;
  `walk(d)` / `run(d)` / `gait(d, opts)` driven by **distance** with IK-planted feet (no foot sliding);
  `locomote(t, {t0, t1, dist, gait})` = idle -> accelerate -> walk -> decelerate -> idle, returns `{pose, dx}`
  (move the figure by `dx * size * dir`); `travel()` = the distance curve;
  `dig(t, {period, tired})` + `digPhase` / `shovelTip` / `DIG_PERIOD` (impact at phase 0.24, dirt release 0.69);
  `holdShovel`, `leanOnShovel`; `row(t)` (oar through the hands, pivot on the gunwale); `climb(d)` (+ `CLIMB`
  rung layout); `jump(t, {t0, dur, height})` with anticipation, stretch, tuck, squash landing (returns
  `{pose, air, dx}`); `giveUp(t)` (sitting, head down, sighs); `celebrate(t, {front})` (hops with squash);
  `push(d)` (hands pinned on a surface, slow planted steps); `pointAt(t, {t0, angle})` (springy point);
  `openLid(t, {t0, lidX, lidY})` (kneel and lift).
- **Figure** (`<StickFigure pose x y size dir view prop .../>`): `x, y` = ground point in px, `size` = height
  px (420-560 is typical), `dir` 1 right / -1 left (animate it through 0 for a natural turn-around),
  `view="front"` faces the camera (arms spread in a V for celebrations), `prop="shovel" | "oar" | "stick"`,
  `load` (dirt on the shovel), `eye` (profile eye with natural blinking, on by default), `shadow`, `only="body" | "prop"`
  (layering, e.g. the rower's body behind the boat hull and the oar in front).
- **Camera** (`<Camera x y zoom rotate shake>`): looks at world point (x, y). Use slow push-ins
  (`tween(f, 0, dur, 1, 1.1, ease.inOutSine)`), smooth pans with `keys()`, `drift(f)` (subtle handheld
  breathing) and `shakeAt(f, hitFrame, amp)` (decaying smooth shake, only on impacts); combine with `addShake`.
- **Scenery** (`scenery.tsx`): `Flat`, `Sky`, `Ground`, `GroundLayers` (earth cross-section with a dug
  `shaft`), `Water` (animated waves, `waterY()` to float things), `Grass` (wind), `Hills`, `Clouds`, `Stars`,
  `Glow`, `Vignette`. **Props** (`props.tsx`): `Trophy Coin CoinPile Gem Chest Boat Rock Ladder Mountain Flag Sun Sparkle Arrow`.
  **Effects**: `Burst` (dirt / sparks / coins with gravity), `Sparkles`, `Confetti`, `Dust`, `Flash`, `Ring`,
  `SpeedLines`, `Sweat`, `Sfx`. **Text**: `Title` (big words that pop in with a spring; `accentWords` in gold).
- **Math**: `ease.*` (inOutCubic, inOutSine, outBack, inBack...), `tween`, `keys`, `springAt` (closed-form
  damped spring), `noise1` / `fbm` (smooth organic noise), `rand(seed)`, `progress`, `clamp`, `lerp`.
- **Timing**: `at(words, "treasure")` = the second that word is spoken in this scene. Sync hits, title
  pop-ins and reactions to the voice: `const hit = Math.round(at(words, "time", 3) * fps);`

### Rules for natural motion (follow every time)

1. **Never freeze a figure.** Holding still = `idle(t)` (breathing, blinking, weight shift). Sitting = `giveUp(t)`.
2. **Wrap the final clip in `lagged(...)`** so the head and arms follow through.
3. **Anticipate big actions** (crouch before a jump, wind up before a swing: the clips do this) and let
   arrivals overshoot and settle (`ease.outBack`, `springAt`).
4. **Feet never slide**: move walkers by `locomote(...).dx` / the distance you pass to `walk(d)`, and keep
   the figure's ground point on the floor. Pin hands/feet with IK targets when touching things.
5. **Transitions between actions** with `mix(...)` (0.3-0.6 s) or `track(...)` with an in-between pose
   (sit -> crouch -> stand, the hip moves over the feet). Never jump from one pose to another.
6. **Camera**: one slow move per shot (push-in, pan or pull-back) + `drift`; shake only on impacts.
7. **Sync to the voice** with `at()`: the impact on the key word, the title on the lesson word.

**Layout (px):** titles y 250-450, **main subject y 450-1250** (put the feet / ground line around 1150-1250),
captions are drawn by the engine from `captionY` (default 1290) down, and y > 1600 sits under the app UI.
Keep text 80 px or more from the left edge and 150 px from the right edge (app buttons). `Title` lines:
max ~12 characters at size 110.

**Hard rules (renders break otherwise):**
- Animation only from `useCurrentFrame()`. Never `useState`, `useEffect`, `setTimeout`, CSS animations/transitions,
  SVG `<animate>`, or `Math.random()` (use `rand(seed)` / `noise1`).
- Remotion `interpolate` input ranges must be strictly increasing; pass `extrapolateLeft/Right: "clamp"`
  (or just use `tween` / `keys` from the toolkit).
- No external images, URLs or web fonts. Draw everything with SVG shapes.
- Every component named in video.json must be `export const Name: React.FC<SceneProps>`.
- Frame 0 of each scene = the start of that scene; `durationInFrames` is its length. Scenes keep
  rendering ~12 frames past their end during the cross-fade, so clamp nothing to the last frame.
- Unique `id` for every `Glow` (`<Glow id="glow2" .../>`) if you use more than one in a scene.

**Art direction for videos that look good:**
- Minimal and clean: black or one flat colour, one subject, one metaphor per scene, lots of empty space.
- **Show the narration**: the struggle physically (digging deeper, a boulder uphill, a boat in waves), the
  low point in body language (head down, slumped), the payoff in gold (chest, trophy, coins + glow + sparkles).
- A recurring world ties it together (one continuous cross-section or landscape; the camera visits places).
- Big moments: `Flash` + `shakeAt` + `Ring` + `impact`/`success` sfx; quiet moments: slow push-in, vignette,
  sparse music (`musicCurve`), a longer `pad`.
- Titles sparingly (the hook claim or the final lesson), never repeating the caption at the same time.
- The figure should be big enough: 420-560 px tall on screen (use `Camera zoom`).

## 4. Check the stills before the full render

```bash
node tools/make.mjs <slug> --stills --every 1
```

This generates the voiceover (cached), the timeline and music, then writes
`engine/renders/<slug>/sheet.png` (every scene at 70%), `renders/<slug>/stills/NN.png` and, with
`--every 1`, motion strips `strip-NN.png` (one frame per second across the whole video).
**Open the sheet and the strips and look at them** (you can read images). Check: limbs attached and
bending the right way (knees forward, elbows back), feet on the ground (not floating or sinking), hands on
the tool, the figure readable and big enough, nothing important hidden behind the captions, text not cut off,
scenes look different from each other, no "Missing scene component" red screen. Fix `scenes.tsx` /
`video.json` and repeat until it looks good. Type-check with `npx tsc -p .` (run in `engine/`) whenever
you change code; fix every error it prints (file and line) and rerun.

## 5. Render the MP4

```bash
node tools/make.mjs <slug>
```

Output: **`engine/renders/<slug>/<slug>.mp4`** (1080x1920, 30 fps, H.264 + AAC, ready for
Shorts/TikTok/Reels). A 40 s video usually renders in 1-4 minutes. If it runs out of memory, add
`--concurrency 1`. Continue with the YouTube publishing deliverables in section 6, then deliver
the complete pack and offer to open the folder (`explorer` on Windows, `open` on macOS,
`xdg-open` on Linux; run it for them if they want).

Changing narration later re-synthesizes only the changed scenes (`--revoice` forces all).
Live preview with scrubbing: `npm run studio` (opens http://localhost:3000).

## 6. Create the YouTube thumbnail, title and description

Every finished video includes these three publishing deliverables by default. Create them yourself
from the final script and rendered video, including when the user supplied only a topic.

### Thumbnail

Create an original poster in `src/videos/<slug>/thumbnail.tsx` using React + SVG and the existing rig,
props and bundled fonts. Match the video's recurring character, palette and actual story. Choose an
expressive pose and one clear visual conflict or payoff. Use strong contrast, a large subject, plenty
of empty space, and 2-5 bold words that create curiosity about the story. Keep the key art and text
inside generous margins and readable in a small mobile preview.

For Shorts, render **2160x3840 PNG (9:16)** using the existing 1080x1920 design coordinates.
YouTube currently recommends this portrait resolution for Shorts. Check the current upload guidance
when a platform requirement affects delivery. [YouTube thumbnail guidance](https://support.google.com/youtube/answer/72431?hl=en)

Use a standalone Remotion entry so the poster can be rendered independently. This minimal example
shows the wiring. Replace its composition and copy with a design specific to the finished video.
Static thumbnails can use a settled rig pose and a fixed `Title` frame.

```tsx
import React from "react";
import { Composition, registerRoot, staticFile } from "remotion";
import { loadFont } from "@remotion/fonts";
import { Canvas, StickFigure, Trophy, Title, idle, lagged, POSES, C } from "../../stick";

loadFont({ family: "Montserrat", url: staticFile("fonts/Montserrat-ExtraBold.woff2"), weight: "800" });
loadFont({ family: "NotoSansMyanmar", url: staticFile("fonts/NotoSansMyanmar-Bold.ttf"), weight: "800" });

const Thumbnail: React.FC = () => (
  <Canvas bg={C.black}>
    <Title text={"ONE MORE\nTRY?"} frame={30} x={505} y={350} size={104} accentWords={["try"]} />
    <StickFigure x={350} y={1230} size={560}
      pose={lagged((t) => idle(t, { base: POSES.think }), 1.5)} />
    <Trophy x={760} y={1230} h={290} />
  </Canvas>
);

registerRoot(() => (
  <Composition id="Thumbnail" component={Thumbnail} width={2160} height={3840}
    fps={30} durationInFrames={1} />
));
```

Run inside `engine/`, after creating the video's render folder.

```bash
npx remotion still src/videos/<slug>/thumbnail.tsx Thumbnail renders/<slug>/thumbnail.png --frame=0
```

Open the exported PNG and inspect it at full size and as a small preview. Fix clipped text,
unclear poses, weak contrast and distracting details, then render again. Verify the dimensions
and file size against YouTube's current limits before delivering it.

### YouTube title and description

- Write one recommended, click-worthy title that accurately conveys the video's central conflict or
  lesson. Use the topic's natural search terms, put the strongest words early, and aim for a concise
  mobile-friendly title. Preserve an exact title the user explicitly requests. YouTube allows up to
  100 characters. Save the final title as UTF-8 `renders/<slug>/youtube-title.txt`.
- Write a ready-to-paste description in the video's language, using second person by default.
  Open with the viewer's problem or the video's value, then summarize the actual story and takeaway
  in 2-4 short sentences. Include applicable credits or source links and up to three relevant
  hashtags when useful. Keep any factual claims grounded in the video and verified sources.
  YouTube allows up to 5,000 characters. Save it as UTF-8 `renders/<slug>/youtube-description.txt`.
- Make the thumbnail, title and description work together around the same story. Create curiosity
  through the actual stakes and payoff. Keep wording specific and truthful.

The title and description limits are documented in [YouTube's upload guidance](https://support.google.com/youtube/answer/57407?hl=en).

### Final delivery

Show the thumbnail image, give clickable absolute paths to the MP4 and all three publishing files,
and include the recommended YouTube title and full description directly in your reply for copying.
State the video's length, resolution, voice and music used. Offer to open the output folder.

## Voice engines and offline use

- `edge` (default): Microsoft Edge Read-Aloud neural voices via the free `msedge-tts` package.
  Needs internet. The service is sometimes flaky, and the tool retries automatically.
- `edge-py`: the same voices via Python `edge-tts`, used only if Python + `pip install edge-tts` exist.
- `kokoro`: Kokoro-82M (Apache-2.0) runs offline on CPU; auto-installed (`kokoro-js` + ~90 MB model)
  only if Edge fails. English only. Set `"kokoroVoice": "am_michael"` (calm male) or `"af_heart"` (female).
- `nara`: Burmese only. Nara Mini v1 (Apache-2.0) offline on CPU via `tools/burmese.py` (Python); see Burmese mode.
- `none`: silent with captions timed by reading speed (last resort; tell the user).

Other non-Latin narration (not Burmese): the caption font (Montserrat) covers Latin only, so set
`"captions": false` (or write captions in English) and keep on-screen `Title` text in English/numbers.
Burmese is fully supported: see the next section.

## Burmese mode (only when the user asks for Burmese / Myanmar)

Use this **only** when the user asks for Burmese (Myanmar) text/captions and/or a Burmese
voice-over (e.g. "in Burmese", "မြန်မာလို", "Myanmar voice"). Everything else stays English by default.
Narration = captions in this engine, so Burmese mode makes both the voice and the captions Burmese;
if the user clearly wanted a mixed combination, say so in your final message.

1. Scaffold: `node tools/make.mjs new <slug> --lang my` (sets `"lang": "my"`, `"voice": "my-MM-ThihaNeural"`, `"rate": "-4%"`).
   Reference: `engine/src/videos/sample-burmese-keep-going/` (rendered: `examples/sample-burmese-keep-going.mp4`).
2. Write the narration in natural spoken Burmese (Unicode, never Zawgyi) and **put a space between
   phrases** (every 1-3 words, as Burmese writers do). Burmese has no spaces between words, so the
   spaces decide where caption lines break; captions highlight **syllable by syllable** inside each
   phrase. End sentences with `။`. Keep 8-25 syllables per scene. Spell numbers as you want them read.
3. Voice: `my-MM-ThihaNeural` (male, calm narrator, default for this skill) or `my-MM-NilarNeural` (female),
   free Edge voices. Offline/no-Edge fallback is automatic: `nara` = **Nara Mini v1** (`YeeNyunn/nara-mini-v1`, CPU ONNX),
   voices `shoon` / `thazin` (female), `ko-banyar` / `htet-myat` (male); set `"naraVoice"` to choose,
   or `"engine": "nara"` to force it.
4. `node tools/make.mjs <slug> --stills` then the MP4 as usual. In Burmese mode make.mjs also runs
   **Myanmar ASR** (`freococo/myanmar_asr`) on each scene's voice and CTC-force-aligns the script's
   syllables to it, so captions are timed to the real audio (needs Python 3.9+; `tools/burmese.py`
   creates its own venv in `engine/.burmese/` and installs torch-CPU + a 95 MB model the first time,
   ~2-4 min). If Python or the download fails, captions fall back to Edge's phrase timings split by
   syllable, which is still fine; `--no-align` skips it.
5. Recommended QA before the MP4: `python tools/burmese.py check <slug>` transcribes every scene with
   **Raj 0.6B** (`aungzaythant/Raj-0.6B`, via a llama.cpp `llama-server` it downloads, ~850 MB model)
   and prints a similarity score vs. the script; fallback `--model nara-sar` (**Nara SAR**, CPU ONNX,
   ~450 MB) or `--model myanmar-asr`. Use `--model raj-1.7b` (~2.2 GB, slower, most accurate) if the
   user wants the best check. A scene under 0.8 usually means the TTS misread a word: respell it
   (e.g. spell out numbers/English names in Burmese) and re-run with `--revoice`.
6. On-screen text: `Title` falls back to Noto Sans Myanmar for Burmese automatically; use `size` 70-100
   for Myanmar script and keep it short (it is taller than Latin). Captions use the bundled
   `engine/public/fonts/NotoSansMyanmar-Bold.ttf`. `at(words, "ရွှေ")` works with Burmese (matches across syllables).
   (`python` = `python3` on macOS/Linux, `py` on Windows; any Python 3.9+, the script makes its own env.)
7. The user's own Burmese recording instead of TTS: `python tools/burmese.py asr rec.wav --model raj-0.6b --words rec.words.json`
   gives the transcript plus syllable timings (Myanmar ASR alignment) for captions.

Burmese models (all Apache-2.0, credit them in the final message when used): Myanmar ASR by freococo
(caption alignment), Raj 0.6B / 1.7B by Aung Zay Thant (transcript QA), Nara SAR and Nara Mini v1
by Nara (QA / offline voice). All run on CPU; no GPU needed. If a model repo ever disappears,
`burmese.py` searches Hugging Face, prints candidates and falls back to the next model; set
`BURMESE_REPO_<NAME>=<repo id>` (e.g. `BURMESE_REPO_RAJ_0_6B`) only to a repo you verified.

## Troubleshooting

- `node` not found right after installing on Windows: open a new terminal, or call
  `"C:\Program Files\nodejs\node.exe"` and `"C:\Program Files\nodejs\npm.cmd"` directly.
- PowerShell blocks `npm`/`npx` scripts ("running scripts is disabled"): use `npm.cmd` / `npx.cmd`,
  or run `Set-ExecutionPolicy -Scope CurrentUser RemoteSigned`.
- Linux render fails with missing shared libraries: see the apt-get line printed by setup.
- "No TTS engine worked": check the internet connection, then try `--engine kokoro`.
- Render is killed or the machine freezes: `--concurrency 1`.
- A limb points the wrong way or a hand misses the tool: an IK target is out of reach (arm reach ~0.3,
  leg ~0.43 figure heights from the shoulder / hip). Move the target closer or lean the torso toward it.

## Licences (tell the user once if relevant)

Engine code: MIT (pipeline adapted from MIT-licensed `social-media-skills/remotion-shorts-skill` and
`hassancs91/claude-faceless-shorts-creator`, see CREDITS.md). Remotion is free for individuals and
companies of up to 3 people (bigger companies need a licence: https://remotion.pro/license).
Montserrat font: SIL OFL. Music and sfx are synthesized by this project, so they are free to use.
Edge TTS is a free Microsoft web service; Kokoro is Apache-2.0. Burmese mode: Noto Sans Myanmar
(SIL OFL); Myanmar ASR, Raj 0.6B/1.7B, Nara SAR, Nara Mini v1: Apache-2.0 (see CREDITS.md).
"Simply Animated" is only a style reference: never copy their characters, scripts or audio.

## Done checklist

- [ ] Narration and captions consistently address the viewer as "you", unless the user requested another viewpoint
- [ ] 30-45 s (59 s max), hook in the first 2 s, a clear struggle -> low point -> turn -> payoff, one lesson
- [ ] Every scene has natural motion (clips wrapped in `lagged`, idle instead of freezing, camera move)
- [ ] sheet.png + motion strips reviewed: limbs attached, feet planted, hands on props, nothing under captions, no cut-off text, no red error screens
- [ ] MP4 rendered; told the user the absolute path, length, and what voice/music were used
- [ ] Original thumbnail rendered, dimensions/file size verified, and full-size + small-preview readability checked
- [ ] YouTube title and description match the finished video and meet platform character limits
- [ ] Thumbnail, youtube-title.txt and youtube-description.txt saved beside the MP4; image, file links and copy-ready text delivered
- [ ] Burmese mode only: captions show Burmese correctly in the stills (no boxes/tofu), `burmese.py check` run or skipped with a reason
