import type React from "react";

/**
 * One spoken word, seconds relative to the start of its scene (or of the video for global captions).
 * Burmese mode: one token per SYLLABLE; j=true means "glued to the previous token" (same phrase, no space).
 */
export type Word = { t: string; s: number; e: number; j?: boolean };

export type SfxCue = { sound: string; at: number; volume?: number }; // at = seconds into the scene

export type TimelineScene = {
  id: string;
  component: string; // name of the exported component in scenes.tsx
  narration: string;
  audio: string | null; // path under public/
  start: number; // frame
  duration: number; // frames
  words: Word[];
  sfx: SfxCue[];
  transition?: "fade" | "dip" | "cut"; // how this scene comes in (default "fade" = soft cross-fade)
};

export type Timeline = {
  slug: string;
  title: string;
  fps: number;
  totalFrames: number;
  music: string | null;
  musicVolume: number;
  captions: boolean;
  captionY?: number; // top of the caption block in px (default 1290)
  captionStyle?: "outline" | "box";
  duck?: boolean; // lower the music while the narrator speaks (default true)
  lang?: string; // "en" (default) or "my" (Burmese mode: Myanmar font + syllable captions)
  scenes: TimelineScene[];
};

/** Props every scene component receives. Use useCurrentFrame() inside: frame 0 = scene start. */
export type SceneProps = {
  scene: TimelineScene;
  index: number;
  durationInFrames: number;
  words: Word[]; // this scene's words (seconds from scene start) - use to time animations to speech
};

export type SceneMap = Record<string, React.FC<SceneProps>>;

/**
 * Find when a word is spoken in this scene (seconds), e.g. at(words, "round") -> 1.18. Falls back to `fallback`.
 * Works for Burmese too: at(words, "အပြာ") matches across the syllable tokens of a phrase.
 */
export const at = (words: Word[], needle: string, fallback = 0) => {
  const clean = (s: string) => s.toLowerCase().replace(/[^\p{L}\p{M}\p{N}']/gu, "");
  const n = clean(needle);
  if (!n) return fallback;
  const w = words.find((x) => clean(x.t).includes(n));
  if (w) return w.s;
  // needle spans several tokens (Burmese syllables): slide over the joined text
  for (let i = 0; i < words.length; i++) {
    let acc = "";
    for (let k = i; k < Math.min(words.length, i + 12); k++) {
      acc += clean(words[k].t);
      if (acc.length >= n.length) {
        if (acc.startsWith(n)) return words[i].s;
        break;
      }
    }
  }
  return fallback;
};
