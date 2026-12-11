# Project instructions (Claude Code)

This folder is a stick-figure ("Simply Animated" style) video maker. Whenever the user asks for a video,
short, reel, stick figure / stickman animation or a motivational / mindset story, follow the full
instructions below (also available as the `stickman-video` skill in `.claude/skills/stickman-video/SKILL.md`).
Do all setup and commands yourself; the user only gives the topic. Use the natural-motion system
(rig + clips + `lagged` + `locomote`), never stiff linear limb animation.

Every finished video also includes an original YouTube thumbnail, a click-worthy title and a ready-to-paste
description. Follow section 6 of the full instructions for creation, verification and delivery.

Burmese: only when the user asks for Burmese (Myanmar) text/captions or a Burmese voice-over, follow
the "Burmese mode" section (`node tools/make.mjs new <slug> --lang my`, Edge `my-MM-*` voice, Myanmar ASR
caption alignment via `engine/tools/burmese.py`, optional Raj / Nara SAR check). Otherwise English.

@AGENTS.md
