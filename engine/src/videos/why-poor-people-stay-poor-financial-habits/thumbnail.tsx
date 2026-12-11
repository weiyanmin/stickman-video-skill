import React from "react";
import {Composition, registerRoot, staticFile} from "remotion";
import {loadFont} from "@remotion/fonts";
import {Canvas, Coin, StickFigure, idle, lagged, solve, POSES, C} from "../../stick";

loadFont({
  family: "Montserrat",
  url: staticFile("fonts/Montserrat-ExtraBold.woff2"),
  weight: "800",
});

const FLOOR = 1570;
const SIZE = 790;
const CORAL = "#ef927c";

const Thumbnail: React.FC = () => {
  const character = lagged((time) => ({
    ...idle(time, {base: POSES.tired}),
    torso: 14,
    head: 17,
    fHandX: 0.25,
    fHandY: 0.48,
    fHandW: 1,
    bHandX: 0.18,
    bHandY: 0.43,
    bHandW: 1,
  }), 1.4);
  const hand = solve(character).fHand;
  const walletX = 300 + hand.x * SIZE + 105;
  const walletY = FLOOR - hand.y * SIZE + 10;

  return (
    <Canvas bg="#0c1015">
      <rect x={0} y={FLOOR} width={1080} height={350} fill="#18222c" />
      <line x1={75} y1={FLOOR} x2={1005} y2={FLOOR} stroke="#536472" strokeWidth={5} />

      <g fontFamily="Montserrat" fontWeight={800} textAnchor="middle">
        <text x={540} y={320} fontSize={116} fill="#ffffff" letterSpacing={-3}>WORK HARD.</text>
        <text x={540} y={466} fontSize={114} fill={C.gold} letterSpacing={-3}>STILL BROKE?</text>
      </g>

      <g transform="translate(795 790) rotate(9)">
        <rect x={-136} y={-83} width={272} height={166} rx={15}
          fill="#28323d" stroke={CORAL} strokeWidth={6} />
        <text x={0} y={-7} textAnchor="middle" fontFamily="Montserrat"
          fontWeight={800} fontSize={48} fill="#ffe4d9">RENT</text>
        <path d="M -82 28 H 82 M -82 51 H 35" stroke="#778493" strokeWidth={7} />
      </g>

      <g transform="translate(805 1000) rotate(-7)">
        <rect x={-136} y={-83} width={272} height={166} rx={15}
          fill="#5b3432" stroke={CORAL} strokeWidth={6} />
        <text x={0} y={-7} textAnchor="middle" fontFamily="Montserrat"
          fontWeight={800} fontSize={48} fill="#ffe4d9">DEBT</text>
        <path d="M -82 28 H 82 M -82 51 H 35" stroke="#c58b7d" strokeWidth={7} />
      </g>

      <path d="M 610 1150 Q 630 1075 696 1054" stroke={CORAL} strokeWidth={11}
        strokeLinecap="round" fill="none" />
      <path d="M 676 1032 L 704 1052 L 684 1080" stroke={CORAL} strokeWidth={11}
        strokeLinecap="round" strokeLinejoin="round" fill="none" />
      <Coin x={610} y={1055} r={30} spin={18} />
      <Coin x={640} y={982} r={24} spin={38} />

      <circle cx={825} cy={1365} r={180} fill={C.gold} opacity={0.06} />
      <g transform="translate(816 1360) rotate(13)">
        <rect x={-78} y={-152} width={156} height={304} rx={27}
          fill={C.gold} stroke={C.goldLight} strokeWidth={6} />
        <rect x={-65} y={-138} width={130} height={272} rx={20} fill="#1b2d42" />
        <path d="M -54 78 L 36 -105 L 63 -58 L -8 123 Z" fill="#459caa" />
        <rect x={-24} y={-125} width={48} height={9} rx={4} fill="#b9d2dd" />
      </g>

      <StickFigure x={300} y={FLOOR} size={SIZE} pose={character}
        color="#ffffff" backColor="#b7c4d0" shadow />

      <g transform={`translate(${walletX} ${walletY}) rotate(-9)`}>
        <path d="M -115 -52 Q 0 -92 115 -52 V 82 Q 0 119 -115 82 Z"
          fill="#765039" stroke="#c09970" strokeWidth={7} />
        <ellipse cx={0} cy={-49} rx={115} ry={34} fill="#0c1015"
          stroke="#c09970" strokeWidth={7} />
        <path d="M 43 -9 H 129 V 51 H 43 Z" fill="#aa7b4e" stroke="#d8b288" strokeWidth={5} />
        <circle cx={76} cy={21} r={8} fill={C.gold} />
      </g>
    </Canvas>
  );
};

registerRoot(() => (
  <Composition id="Thumbnail" component={Thumbnail} width={2160} height={3840}
    fps={30} durationInFrames={1} />
));
