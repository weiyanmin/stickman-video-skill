# Credits & licences

This pack shares its pipeline with the 8-bit Video Skill Pack, which was adapted from two MIT-licensed
open-source projects (full licence texts in `third_party/`):

- **remotion-shorts-skill** by Frank Heijdenrijk: https://github.com/social-media-skills/remotion-shorts-skill (MIT)
  The workflow ideas come from it: an agent skill driving a pinned local Remotion project, one-command
  setup that installs packages and the headless browser, a JSON script rendered to 1080x1920 H.264 with
  stills/contact sheet review before the final render, app safe zones, and Windows-friendly CLI.
- **claude-faceless-shorts-creator** by Hasan Aboul Hasan: https://github.com/hassancs91/claude-faceless-shorts-creator (MIT)
  Ideas used: faceless-shorts script structure (beats + voice + sfx) and the Remotion "hard rules"
  for agent-written TSX (frame-based animation only, monotonic interpolate ranges, render and look).

New in this pack (all original code, MIT): the stick-figure rig and natural-motion system
(`engine/src/stick/`: pose blending, two-bone inverse kinematics, distance-driven gaits with planted feet,
action clips, overlapping action / follow-through, springs, smooth noise), the flat vector scenery, props
and effects, the camera (push-ins, pans, drift, impact shake), reel-style captions, scene cross-fades,
music ducking and loudness normalisation, and the soft piano / pad music and sound-effect synthesizer
(`engine/tools/sound.mjs`). No code was copied from other animation projects. The visual style is inspired
by the "Simply Animated" reels; no characters, scripts, audio or artwork from them are included.

Third-party components:
- Remotion (https://remotion.dev): free for individuals and companies of up to 3 people; larger companies need a licence (https://remotion.pro/license).
- Montserrat ExtraBold font, Copyright 2024 The Montserrat.Git Project Authors: SIL Open Font License 1.1 (`engine/public/fonts/OFL-Montserrat.txt`). Captions and titles.
- msedge-tts (MIT): uses Microsoft Edge's free Read Aloud service.
- kokoro-js / Kokoro-82M (Apache-2.0): optional offline voice, installed only if needed.
- Noto Sans Myanmar Bold, Copyright 2022 The Noto Project Authors: SIL Open Font License 1.1 (`engine/public/fonts/OFL-NotoSansMyanmar.txt`). Used for Burmese captions/text.
- Music and sound effects are synthesized by `engine/tools/sound.mjs` (no samples), so you can use them freely.

Burmese mode models (downloaded on demand from Hugging Face into `engine/.burmese/`; not bundled; all Apache-2.0):

| Model | Author | Link | What it is | Used for |
|---|---|---|---|---|
| Myanmar ASR (`myanmar_asr`) | freococo | https://huggingface.co/freococo/myanmar_asr | 23.8M-param Conformer CTC/attention speech-to-text, Burmese syllable output, trained from scratch on 1.66M utterances (9.42% SER) | Forced alignment of the script to the voice-over = syllable-timed captions |
| Raj 0.6B | Aung Zay Thant (aungzaythant) | https://huggingface.co/aungzaythant/Raj-0.6B | Burmese/English code-switching ASR, fine-tune of Qwen/Qwen3-ASR-0.6B (GGUF Q8_0 for llama.cpp, MLX) | Default transcript check of the voice-over; transcribing user recordings |
| Raj 1.7B | Aung Zay Thant (aungzaythant) | https://huggingface.co/aungzaythant/Raj-1.7B | Larger Raj (Qwen3-ASR-1.7B fine-tune), more accurate, slower | Optional high-accuracy check |
| Nara SAR | Nara contributors (YeeNyunn) - https://naraaudio.app | https://huggingface.co/YeeNyunn/nara-sar | Burmese/English ASR fine-tuned from Meta omniASR-CTC-300M, ONNX int8 CPU, char 6-gram LM | Alternative offline transcript check. Powered by Nara SAR. |
| Nara Mini v1 | Nara contributors (YeeNyunn) - https://naraaudio.app | https://huggingface.co/YeeNyunn/nara-mini-v1 | Kokoro-based Burmese + English TTS, 4 voices, ONNX CPU | Offline Burmese voice-over fallback (`"engine": "nara"`) |

Uses Nara Mini v1 by Nara contributors, a Kokoro-based Burmese and English speech model. https://naraaudio.app - https://huggingface.co/YeeNyunn/nara-mini-v1. Licensed under Apache 2.0.
Upstream licences are kept with each download (LICENSE / NOTICE files in the model folders). Raj includes Qwen materials under their upstream licence; Nara SAR builds on Meta omniASR (Apache-2.0) and fairseq2 (MIT).
Runtimes fetched on demand: llama.cpp `llama-server` (MIT, https://github.com/ggml-org/llama.cpp) for Raj; PyTorch (BSD), ONNX Runtime (MIT), soundfile/soxr, huggingface_hub, phonemizer-fork/espeak-ng (GPL-3.0 programs, used as separate tools), misaki (Apache-2.0).
Burmese Edge voices `my-MM-ThihaNeural` / `my-MM-NilarNeural` are part of Microsoft's free Read Aloud service.
