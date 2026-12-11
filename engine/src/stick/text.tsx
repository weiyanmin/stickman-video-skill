// On-screen titles (in addition to the engine's captions): short punchy words like "GOD'S PLAN".
import React from "react";
import { clamp, ease, progress, springAt } from "./math";

export const FONT = "Montserrat, NotoSansMyanmar, sans-serif";

/**
 * Big title that pops in with a spring (scale overshoot + rise + fade) at frame `at`; optional exit at `outAt`.
 * Lines split on "\n" (each line pops slightly after the previous one). accentWords are drawn in gold.
 * Keep lines <= ~14 characters at size 110 (the frame is 1080 px wide).
 */
export const Title: React.FC<{
  text: string; frame: number; at?: number; outAt?: number; x?: number; y?: number; size?: number;
  color?: string; accent?: string; accentWords?: string[]; weight?: number; lineDelay?: number; letterSpacing?: number;
  align?: "middle" | "start" | "end"; shadow?: boolean;
}> = ({ text, frame, at = 0, outAt, x = 540, y = 400, size = 110, color = "#fff", accent = "#f7c948", accentWords = [], weight = 800, lineDelay = 5, letterSpacing = 1, align = "middle", shadow = true }) => {
  const lines = text.split("\n");
  const out = outAt !== undefined ? ease.inCubic(progress(frame, outAt, outAt + 9)) : 0;
  const my = /[\u1000-\u109f]/.test(text);
  const clean = (w: string) => w.toLowerCase().replace(/[^\p{L}\p{M}\p{N}']/gu, "");
  return (
    <g>
      {lines.map((line, li) => {
        const st = at + li * lineDelay;
        const s = springAt(frame, st, 30, 180, 12); // overshoots ~10% then settles
        const o = clamp(progress(frame, st, st + 4)) * (1 - out);
        if (o <= 0) return null;
        const ly = y + li * size * (my ? 1.5 : 1.12);
        const scale = (0.6 + 0.4 * s) * (1 - 0.15 * out);
        const rise = (1 - s) * size * 0.35 - out * size * 0.3;
        return (
          <g key={li} opacity={o} transform={`translate(${x} ${ly + rise}) scale(${scale})`}>
            {shadow ? (
              <text x={0} y={size * 0.06} textAnchor={align} fontFamily={FONT} fontWeight={weight} fontSize={size} letterSpacing={letterSpacing} fill="rgba(0,0,0,0.35)">
                {line}
              </text>
            ) : null}
            <text x={0} y={0} textAnchor={align} fontFamily={FONT} fontWeight={weight} fontSize={size} letterSpacing={letterSpacing}>
              {line.split(" ").map((w, k) => (
                <tspan key={k} fill={accentWords.some((a) => clean(a) === clean(w)) ? accent : color}>
                  {(k ? " " : "") + w}
                </tspan>
              ))}
            </text>
          </g>
        );
      })}
    </g>
  );
};
