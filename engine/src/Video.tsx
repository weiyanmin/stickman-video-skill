import React from "react";
import { AbsoluteFill, Audio, Sequence, staticFile, useCurrentFrame } from "remotion";
import { Captions } from "./stick/captions";
import { clamp, ease, progress } from "./stick/math";
import type { SceneMap, Timeline, Word } from "./types";

const Missing: React.FC<{ name: string }> = ({ name }) => (
  <AbsoluteFill style={{ background: "#e8463c", color: "#fff", fontFamily: "Montserrat", fontWeight: 800, fontSize: 60, padding: 80 }}>
    Missing scene component: {name}
  </AbsoluteFill>
);

const FADE = 12; // cross-fade length (frames)
const DIP = 9; // dip-to-black half length (frames)

/** Wraps a scene: keeps it visible FADE frames past its end so the next scene can cross-fade under it. */
const SceneShell: React.FC<{ children: React.ReactNode; duration: number; fadeOut: number; dipOut: boolean; dipIn: boolean }> = ({ children, duration, fadeOut, dipOut, dipIn }) => {
  const f = useCurrentFrame();
  const o = fadeOut ? 1 - ease.inOutSine(progress(f, duration, duration + fadeOut)) : 1;
  const darkIn = dipIn ? 1 - ease.outQuad(progress(f, 0, DIP)) : 0;
  const darkOut = dipOut ? ease.inQuad(progress(f, duration - DIP, duration)) : 0;
  const dark = clamp(Math.max(darkIn, darkOut));
  return (
    <AbsoluteFill style={{ opacity: o }}>
      {children}
      {dark > 0 ? <AbsoluteFill style={{ background: "#000", opacity: dark }} /> : null}
    </AbsoluteFill>
  );
};

export const StickVideo: React.FC<{ timeline: Timeline; scenes: SceneMap; muted?: boolean }> = ({ timeline, scenes, muted }) => {
  const fps = timeline.fps;
  const allWords: Word[] = timeline.scenes.flatMap((s) => s.words.map((w) => ({ ...w, s: w.s + s.start / fps, e: w.e + s.start / fps })));
  // speech intervals (frames) for music ducking
  const speech = timeline.scenes.flatMap((s) => (s.words.length ? [[s.start + s.words[0].s * fps, s.start + s.words[s.words.length - 1].e * fps]] : []));
  const duckAt = (f: number) => {
    let k = 0;
    for (const [a, b] of speech) k = Math.max(k, Math.min(progress(f, a - 8, a + 4), 1 - progress(f, b, b + 14)));
    return k;
  };
  const S = timeline.scenes;
  return (
    <AbsoluteFill style={{ background: "#000" }}>
      {/* visuals: earlier scenes are drawn ON TOP so they can fade out over the next one */}
      {[...S.keys()].reverse().map((i) => {
        const s = S[i];
        const next = S[i + 1];
        const fadeOut = next && (next.transition ?? "fade") === "fade" ? FADE : 0;
        const C = scenes[s.component];
        return (
          <Sequence key={s.id} from={s.start} durationInFrames={s.duration + fadeOut} name={`${i + 1}. ${s.id}`}>
            <SceneShell duration={s.duration} fadeOut={fadeOut} dipOut={!!next && next.transition === "dip"} dipIn={i > 0 && s.transition === "dip"}>
              {C ? <C scene={s} index={i} durationInFrames={s.duration} words={s.words} /> : <Missing name={s.component} />}
            </SceneShell>
          </Sequence>
        );
      })}
      {/* audio */}
      {muted
        ? null
        : S.map((s) => (
            <Sequence key={`a-${s.id}`} from={s.start} durationInFrames={s.duration} layout="none">
              {s.audio ? <Audio src={staticFile(s.audio)} /> : null}
              {s.sfx.map((x, k) => (
                <Sequence key={k} from={Math.round(x.at * fps)} layout="none">
                  <Audio src={staticFile(`sfx/${x.sound}.wav`)} volume={x.volume ?? 0.4} />
                </Sequence>
              ))}
            </Sequence>
          ))}
      {timeline.music && !muted ? (
        <Audio src={staticFile(timeline.music)} volume={(f) => timeline.musicVolume * (timeline.duck === false ? 1 : 1 - 0.38 * duckAt(f))} />
      ) : null}
      {timeline.captions ? <Captions words={allWords} lang={timeline.lang} y={timeline.captionY} style={timeline.captionStyle} /> : null}
    </AbsoluteFill>
  );
};
