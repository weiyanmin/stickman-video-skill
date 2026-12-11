import React from "react";
import {useCurrentFrame, useVideoConfig} from "remotion";
import {
  Canvas, Camera, StickFigure, Title, Ground, Coin, CoinPile, Glow, Sparkles,
  Ring, Flash, Sfx, Vignette, idle, push, giveUp, celebrate, locomote,
  lagged, mix, track, pose, POSES, blend, tween, ease, drift, shakeAt, addShake, at, C,
} from "../../stick";
import type {SceneProps, Pose} from "../../stick";

const FLOOR = 1200;
const SIZE = 500;
const crouch = pose({
  ...POSES.crouch, plant: 0, hipY: 0.24, hipX: -0.12, torso: 34,
  fFootX: 0.02, fFootY: 0, fFootW: 1,
  bFootX: -0.05, bFootY: 0, bFootW: 1,
});
const useTime = () => {
  const frame = useCurrentFrame();
  const {fps} = useVideoConfig();
  return {frame, fps, t: frame / fps};
};

// The boulder's flat left face meets the rig's two pinned hands.
const Burden: React.FC<{x:number; debt?:number; relief?:number; body?:boolean}> = ({x, debt=0, relief=0, body=true}) => (
  <g>
    {body && <g><path d={`M ${x+210} 925 L ${x+300} 805 L ${x+455} 790 L ${x+570} 890 L ${x+590} 1075 L ${x+480} 1200 L ${x+325} 1200 L ${x+210} 1090 Z`} fill="#4a515c" stroke="#78818c" strokeWidth={5}/>
    <path d={`M ${x+330} 840 L ${x+405} 875 L ${x+380} 920`} fill="none" stroke="#87909c" strokeWidth={9}/>
    <text x={x+395} y={1032} fill="#fff" textAnchor="middle" fontFamily="Montserrat" fontSize={40} fontWeight={800}>COSTS</text></g>}
    <g opacity={debt*(1-relief)} transform={`translate(0 ${-relief*230})`}>
      <rect x={x+278} y={667} width={235} height={125} rx={18} fill="#b25548" stroke="#f28a73" strokeWidth={4}/>
      <path d={`M ${x+355} 667 v -30 h 80 v 30`} stroke="#f28a73" strokeWidth={12} fill="none"/>
      <text x={x+395} y={746} fill="white" textAnchor="middle" fontFamily="Montserrat" fontSize={40} fontWeight={800}>DEBT</text>
    </g>
  </g>
);

const Stage: React.FC<{frame:number; duration:number; children:React.ReactNode; slope?:boolean; impact?:number; dark?:boolean}> = ({frame,duration,children,slope=false,impact=-100,dark=false}) => (
  <Canvas bg={C.black}>
    <Camera y={960} zoom={tween(frame,0,duration,1,1.035,ease.inOutSine)} shake={addShake(drift(frame,3),shakeAt(frame,impact,14))}>
      <g transform={slope ? "rotate(-7 540 1200)" : undefined}>
        <Ground y={FLOOR} color={dark ? "#15191e" : "#262d34"}/>
        <line x1={-200} y1={FLOOR} x2={1400} y2={FLOOR} stroke="#717a82" strokeWidth={4}/>
        {children}
      </g>
    </Camera>
    <Vignette strength={0.45}/>
  </Canvas>
);

export const Hook: React.FC<SceneProps> = ({durationInFrames}) => {
  const {frame,t}=useTime();
  const distance=(tt:number)=>Math.max(0,tt)*0.045;
  const x=210+distance(t)*SIZE;
  return <Stage frame={frame} duration={durationInFrames} slope>
    <Burden x={x}/>
    <StickFigure x={x} y={FLOOR} size={SIZE} pose={lagged(tt=>push(distance(tt)),t)} shadow/>
    <Title text={"THE POVERTY\nTRAP"} frame={frame} at={3} y={330} x={500} size={88} accentWords={["trap"]}/>
  </Stage>;
};

export const Payday: React.FC<SceneProps> = ({durationInFrames,words}) => {
  const {frame,t,fps}=useTime();
  const x=200+t*0.055*SIZE;
  const rent=Math.round(at(words,"Rent",2.1)*fps);
  const food=Math.round(at(words,"food",2.7)*fps);
  return <Stage frame={frame} duration={durationInFrames} slope>
    <Burden x={x}/>
    <StickFigure x={x} y={FLOOR} size={SIZE} pose={lagged(tt=>push(Math.max(0,tt)*0.055),t)} shadow/>
    <text x={505} y={380} textAnchor="middle" fontFamily="Montserrat" fontSize={46} fill="#aeb7c2">PAYDAY</text>
    {[0,1,2,3].map(i=>{
      const start=i<2?rent:food;
      const k=tween(frame,start+i*2,start+24+i*2,0,1,ease.inOutCubic);
      return <g key={i} opacity={1-k}><Coin x={370+i*87+k*100} y={500+k*240} r={32} spin={k*180}/></g>;
    })}
    <Title text="RENT + FOOD" frame={frame} at={rent} x={510} y={645} size={49} color="#cad1da"/>
    <Sfx at={rent} sound="coin" volume={0.2}/><Sfx at={food} sound="coin" volume={0.2}/>
  </Stage>;
};

export const Emergency: React.FC<SceneProps> = ({durationInFrames,words}) => {
  const {frame,t,fps}=useTime();
  const hit=Math.round(at(words,"Borrowing",1.8)*fps);
  const fall=tween(frame,hit-18,hit,0,1,ease.inQuad);
  const x=240+t*0.025*SIZE;
  return <Stage frame={frame} duration={durationInFrames} slope impact={hit}>
    <Burden x={x}/>
    <g transform={`translate(0 ${-420*(1-fall)})`}><Burden x={x} debt={1} body={false}/></g>
    <StickFigure x={x} y={FLOOR} size={SIZE} pose={lagged(tt=>push(Math.max(0,tt)*0.025),t)} shadow/>
    <Title text="CAR REPAIR" frame={frame} at={3} x={510} y={370} size={68} color="#f28a73"/>
    <Sfx at={hit} sound="thud" volume={0.45}/>
  </Stage>;
};

export const Cycle: React.FC<SceneProps> = ({durationInFrames}) => {
  const {frame,t}=useTime();
  // The pair remain in contact while the camera follows their slow climb.
  const distance=(tt:number)=>0.15*Math.sin(Math.max(0,tt)*0.65);
  const d=distance(t);
  const x=230+d*SIZE;
  return <Stage frame={frame} duration={durationInFrames} slope dark>
    <Burden x={x} debt={1}/>
    <StickFigure x={x} y={FLOOR} size={SIZE} pose={lagged(tt=>push(distance(tt)),t)} shadow/>
    <Title text={`MONTH ${1+Math.floor(t/1.2)}`} frame={frame} at={2} x={510} y={340} size={72} color="#c0c7ce"/>
    <path d="M 720 550 H 390 l 60 -40 M 390 550 l 60 40" stroke="#e08471" strokeWidth={13} strokeLinecap="round" fill="none"/>
  </Stage>;
};

export const Exhausted: React.FC<SceneProps> = ({durationInFrames}) => {
  const {frame,t}=useTime();
  const clip=(tt:number):Pose=>{
    if(tt>=1.8) return giveUp(tt);
    return track(tt,[{t:0,pose:push(0)},{t:0.75,pose:crouch,ease:ease.inOutSine},{t:1.8,pose:giveUp(1.8),ease:ease.outCubic}]);
  };
  return <Stage frame={frame} duration={durationInFrames} dark>
    <Burden x={300} debt={1}/>
    <StickFigure x={300} y={FLOOR} size={SIZE} pose={lagged(clip,t)} shadow/>
    <text x={505} y={420} textAnchor="middle" fontFamily="Montserrat" fontSize={65} fill="#8c96a4">NOTHING LEFT</text>
  </Stage>;
};

export const Support: React.FC<SceneProps> = ({durationInFrames,words}) => {
  const {frame,t,fps}=useTime();
  const help=Math.round(at(words,"Help",2.6)*fps);
  const relief=tween(frame,help,help+25,0,1,ease.inOutCubic);
  const stand=(tt:number):Pose=>tt<0.5?giveUp(tt+4):tt>2?mix(x=>idle(x),x=>blend(idle(x),POSES.proud,0.5),tt,2,0.5):track(tt,[{t:0.5,pose:giveUp(4.5)},{t:1.2,pose:crouch,ease:ease.inOutSine},{t:2,pose:idle(2),ease:ease.outCubic}]);
  return <Stage frame={frame} duration={durationInFrames}>
    <Burden x={300} debt={1} relief={relief}/>
    <StickFigure x={300} y={FLOOR} size={SIZE} pose={lagged(stand,t)} shadow/>
    <Title text="BETTER PAY" frame={frame} at={Math.round(at(words,"fairer",1.5)*fps)} x={510} y={370} size={65} accentWords={["pay"]}/>
    <Title text="SUPPORT" frame={frame} at={help} x={510} y={480} size={65} color="#9cdbc6"/>
    <Ring frame={frame} start={help} x={695} y={735} color={C.gold} r={190}/>
    <Sfx at={help} sound="chime" volume={0.35}/>
  </Stage>;
};

export const Cushion: React.FC<SceneProps> = ({durationInFrames,words}) => {
  const {frame,t,fps}=useTime();
  const save=Math.round(at(words,"cushion",3)*fps);
  const walk=(tt:number)=>locomote(tt,{t0:0.2,t1:2.5,dist:0.52});
  return <Stage frame={frame} duration={durationInFrames}>
    <Glow id="savings" x={745} y={1080} r={260} opacity={0.28}/>
    <rect x={615} y={1105} width={255} height={95} rx={30} fill="#306455" stroke="#9cdbc6" strokeWidth={4}/>
    <CoinPile x={740} y={1100} w={200}/>
    <StickFigure x={270+walk(t).dx*SIZE} y={FLOOR} size={SIZE} pose={lagged(tt=>mix(x=>walk(x).pose,x=>blend(idle(x),POSES.proud,0.6),tt,2.6,0.5),t)} shadow/>
    <Title text={"A SMALL\nSAFETY NET"} frame={frame} at={save-10} x={510} y={350} size={78} accentWords={["safety","net"]}/>
    <Sparkles frame={frame} x={740} y={1030} radius={140} count={7}/>
    <Sfx at={save} sound="sparkle" volume={0.25}/>
  </Stage>;
};

export const Lesson: React.FC<SceneProps> = ({durationInFrames,words}) => {
  const {frame,t,fps}=useTime();
  const help=Math.round(at(words,"Help",2.5)*fps);
  const movement=(tt:number)=>locomote(tt,{t0:0.2,t1:2,dist:0.3});
  return <Stage frame={frame} duration={durationInFrames}>
    <StickFigure x={280+movement(t).dx*SIZE} y={FLOOR} size={SIZE} pose={lagged(tt=>mix(x=>movement(x).pose,x=>celebrate(x-help/fps),tt,help/fps,0.5),t)} shadow/>
    <StickFigure x={745} y={FLOOR} dir={-1} size={460} color="#9cdbc6" pose={lagged(tt=>mix(x=>idle(x),x=>celebrate(x-help/fps),tt,help/fps,0.5),t)} shadow/>
    <Title text={"HELP LIGHTEN\nTHE LOAD"} frame={frame} at={Math.ceil(((words[words.length-1]?.e ?? 4.35)+0.35)*fps)} x={510} y={340} size={85} accentWords={["lighten","load"]}/>
    <Sfx at={help} sound="success" volume={0.3}/>
    <Flash frame={frame} at={help} color={C.goldLight} max={0.18} len={12}/>
  </Stage>;
};
