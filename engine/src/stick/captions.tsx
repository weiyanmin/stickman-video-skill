// Clean "motivational reel" captions: 1-3 words at a time, bold white with a dark outline, the spoken word
// turns gold, each chunk pops in with a small spring. Synced to the voice-over word timings.
// Burmese mode (lang="my"): Noto Sans Myanmar, syllable-by-syllable highlight, chunks break only between
// phrases (tokens with j=true stay glued to the previous one).
import React from "react";
import { AbsoluteFill, useCurrentFrame, useVideoConfig } from "remotion";
import type { Word } from "../types";
import { clamp, progress, springAt } from "./math";

type Chunk = { words: Word[]; s: number; e: number };

export const chunkWords = (words: Word[], maxWords = 3, maxChars = 16): Chunk[] => {
  const chunks: Chunk[] = [];
  let cur: Word[] = [];
  const flush = () => {
    if (cur.length) chunks.push({ words: cur, s: cur[0].s, e: cur[cur.length - 1].e });
    cur = [];
  };
  words.forEach((w, i) => {
    const prev = words[i - 1];
    const chars = cur.map((c) => c.t).join(" ").length + w.t.length + 1;
    if (cur.length >= maxWords || chars > maxChars || (prev && w.s - prev.e > 0.35) || (prev && /[.!?,;:]$/.test(prev.t))) flush();
    cur.push(w);
  });
  flush();
  for (let i = 0; i < chunks.length - 1; i++) if (chunks[i + 1].s - chunks[i].e < 0.6) chunks[i].e = Math.max(chunks[i].e, chunks[i + 1].s);
  return chunks;
};

/** Burmese: group syllables into phrases (j=false starts a phrase), then phrases into chunks of <= maxChars code points. */
export const chunkBurmese = (words: Word[], maxPhrases = 2, maxChars = 22): Chunk[] => {
  const phrases: Word[][] = [];
  words.forEach((w) => {
    if (!w.j || !phrases.length) phrases.push([w]);
    else phrases[phrases.length - 1].push(w);
  });
  const len = (ws: Word[]) => ws.reduce((a, w) => a + w.t.length, 0);
  const chunks: Chunk[] = [];
  let cur: Word[][] = [];
  const flush = () => {
    if (cur.length) {
      const ws = cur.flat();
      chunks.push({ words: ws, s: ws[0].s, e: ws[ws.length - 1].e });
    }
    cur = [];
  };
  phrases.forEach((p, i) => {
    const prevEnd = phrases[i - 1]?.[phrases[i - 1].length - 1];
    const size = cur.reduce((a, q) => a + len(q) + 1, 0) + len(p);
    if (cur.length >= maxPhrases || (cur.length && size > maxChars) || (prevEnd && (p[0].s - prevEnd.e > 0.45 || /[။၊.!?]$/.test(prevEnd.t)))) flush();
    cur.push(p);
  });
  flush();
  for (let i = 0; i < chunks.length - 1; i++) if (chunks[i + 1].s - chunks[i].e < 0.6) chunks[i].e = Math.max(chunks[i].e, chunks[i + 1].s);
  return chunks;
};

const OUTLINE = (w: number, c: string) =>
  [0, 45, 90, 135, 180, 225, 270, 315].map((a) => `${(Math.cos((a * Math.PI) / 180) * w).toFixed(1)}px ${(Math.sin((a * Math.PI) / 180) * w).toFixed(1)}px 0 ${c}`).join(", ") + `, 0 ${w * 1.6}px ${w * 1.2}px rgba(0,0,0,0.45)`;

export const Captions: React.FC<{ words: Word[]; color?: string; highlight?: string; y?: number; lang?: string; style?: "outline" | "box"; size?: number }> = ({
  words,
  color = "#ffffff",
  highlight = "#f7c948",
  y = 1290,
  lang = "en",
  style = "outline",
  size,
}) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const t = frame / fps;
  const my = lang === "my";
  const chunks = React.useMemo(() => (my ? chunkBurmese(words) : chunkWords(words)), [words, my]);
  const chunk = chunks.find((c) => t >= c.s - 0.06 && t < c.e + 0.3);
  if (!chunk) return null;
  const st = (chunk.s - 0.06) * fps;
  const s = springAt(frame, st, fps, 260, 15);
  const fadeOut = 1 - progress(t, chunk.e + 0.12, chunk.e + 0.3);
  const o = clamp(progress(frame, st, st + 3)) * fadeOut;
  const fs = size ?? (my ? 78 : 92);
  return (
    <AbsoluteFill style={{ pointerEvents: "none" }}>
      <div
        style={{
          position: "absolute",
          left: 80,
          right: 150, // keep clear of TikTok/Reels right-side buttons
          top: y,
          display: "flex",
          justifyContent: "center",
          opacity: o,
          transform: `translateY(${(1 - s) * 26}px) scale(${0.82 + 0.18 * s})`,
          transformOrigin: "50% 50%",
        }}
      >
        <div
          lang={my ? "my" : undefined}
          style={{
            fontFamily: my ? "NotoSansMyanmar, Montserrat" : "Montserrat, NotoSansMyanmar",
            fontWeight: 800,
            fontSize: fs,
            lineHeight: my ? 1.7 : 1.12,
            textAlign: "center",
            textTransform: my ? "none" : "uppercase",
            letterSpacing: my ? 0 : 1,
            color,
            padding: style === "box" ? "18px 34px" : 0,
            background: style === "box" ? "rgba(10,10,12,0.72)" : "transparent",
            borderRadius: style === "box" ? 26 : 0,
          }}
        >
          {chunk.words.map((w, i) => {
            const on = t >= w.s;
            const bump = Math.sin(Math.PI * progress(t, w.s, w.s + 0.2)) * 0.07; // tiny pop as the word is spoken
            return (
              <span
                key={i}
                style={{
                  color: on ? highlight : color,
                  textShadow: style === "outline" ? OUTLINE(my ? 4 : 5, "#000") : "none",
                  display: my ? "inline" : "inline-block",
                  transform: my ? undefined : `scale(${1 + bump})`,
                  whiteSpace: my ? "normal" : "pre",
                }}
              >
                {my && i > 0 && !w.j ? " " : ""}
                {w.t}
                {!my && i < chunk.words.length - 1 ? " " : ""}
              </span>
            );
          })}
        </div>
      </div>
    </AbsoluteFill>
  );
};
