import React from "react";
import {useCurrentFrame, useVideoConfig} from "remotion";
import {
  Canvas, Camera, StickFigure, Title, Ground, Coin, CoinPile, Glow, Sparkles,
  Ring, Sfx, Vignette, idle, locomote, celebrate, pointAt, lagged, mix,
  pose, POSES, tween, ease, drift, shakeAt, addShake, at, solve, C,
} from "../../stick";
import type {SceneProps, Pose} from "../../stick";

const FLOOR = 1200;
const SIZE = 500;
const TEAL = "#95dbc7";
const CORAL = "#ef927c";
const FONT = "Montserrat";
const useTime = () => {
  const frame=useCurrentFrame();
  const {fps}=useVideoConfig();
  return {frame, fps, t:frame/fps};
};
const Label:React.FC<{x:number;y:number;text:string;size?:number;color?:string}>=({x,y,text,size=35,color="#d8dee7"})=>(
  <text x={x} y={y} textAnchor="middle" fontFamily={FONT} fontWeight={800} fontSize={size}>{<tspan fill={color}>{text}</tspan>}</text>
);
const Stage:React.FC<{frame:number;duration:number;children:React.ReactNode;hit?:number;zoom?:number}>=({frame,duration,children,hit=-100,zoom=1})=>(
  <Canvas bg="#0c1015">
    <Camera y={960} zoom={tween(frame,0,duration,zoom,zoom+0.035,ease.inOutSine)} shake={addShake(drift(frame,2.5),shakeAt(frame,hit,10))}>
      <Ground y={FLOOR} color="#202a33"/>
      <line x1={0} y1={FLOOR} x2={1080} y2={FLOOR} stroke="#71808a" strokeWidth={4}/>
      {children}
    </Camera>
    <Vignette strength={0.35}/>
  </Canvas>
);
const Wallet:React.FC<{x:number;y:number;empty?:boolean}>=({x,y,empty=false})=>(
  <g transform={`translate(${x} ${y})`}>
    <rect x={-80} y={-58} width={160} height={105} rx={16} fill="#765039" stroke="#bc9671" strokeWidth={5}/>
    <path d="M 28 -20 h 65 v 45 h -65 Z" fill="#a87b50" stroke="#d4b18a" strokeWidth={4}/>
    <circle cx={53} cy={3} r={6} fill={C.gold}/>
    {empty&&<Label x={0} y={-85} text="EMPTY" size={29} color={CORAL}/>}
  </g>
);
const Bill:React.FC<{x:number;y:number;text:string;scale?:number;opacity?:number}>=({x,y,text,scale=1,opacity=1})=>(
  <g transform={`translate(${x} ${y}) scale(${scale})`} opacity={opacity}>
    <rect x={-117} y={-49} width={234} height={98} rx={12} fill="#303843" stroke={CORAL} strokeWidth={3}/>
    <Label x={0} y={8} text={text} size={29} color="#f4d5ca"/>
    <path d="M -72 27 h 144" stroke="#6c7886" strokeWidth={5}/>
  </g>
);
const Phone:React.FC<{x:number;y:number;h?:number;angle?:number}>=({x,y,h=180,angle=0})=>(
  <g transform={`translate(${x} ${y}) rotate(${angle}) scale(${h/180})`}>
    <rect x={-47} y={-90} width={94} height={180} rx={16} fill="#98a6bd" stroke="#d9e4f1" strokeWidth={4}/>
    <rect x={-38} y={-78} width={76} height={154} rx={10} fill="#1b2d42"/>
    <path d="M -30 49 L 26 -51 L 38 -25 L -3 67 Z" fill="#459caa"/>
    <circle cx={0} cy={-67} r={4} fill="#cbd9e7"/>
  </g>
);
const Fund:React.FC<{x:number;y:number;fill?:number}>=({x,y,fill=1})=>(
  <g transform={`translate(${x} ${y})`}>
    <rect x={-93} y={-197} width={186} height={197} rx={26} fill="#173b35" stroke={TEAL} strokeWidth={5}/>
    <rect x={-77} y={-217} width={154} height={26} rx={8} fill={TEAL}/>
    <rect x={-25} y={-209} width={50} height={7} rx={3} fill="#173b35"/>
    <g opacity={fill}><CoinPile x={0} y={-17} w={145}/></g>
    <Label x={0} y={-125} text="BUFFER" size={26} color={TEAL}/>
  </g>
);

// Both wrists follow reachable keyboard targets. Feet stay pinned under the desk chair.
const typing=(t:number,tired=false):Pose=>pose({
  plant:0, hipX:-0.06, hipY:0.315+Math.sin(t*1.8)*0.002,
  torso:(tired?22:10)+Math.sin(t*1.8)*1.2, head:(tired?17:3)+Math.sin(t*1.4)*2,
  fFootX:0.22,fFootY:0,fFootW:1,bFootX:0.14,bFootY:0,bFootW:1,
  fHandX:0.30,fHandY:0.486+Math.sin(t*9)*0.005,fHandW:1,
  bHandX:0.25,bHandY:0.486+Math.sin(t*9+2)*0.005,bHandW:1,
});
const Desk:React.FC<{frame:number;color?:string;learning?:boolean}>=({frame,color="#fff",learning=false})=>{
  const t=frame/30;
  return <g>
    <path d="M 280 1045 H 420 M 302 1045 V 1198 M 395 1045 V 1198 M 280 1045 V 951" stroke="#74818b" strokeWidth={12} fill="none"/>
    <StickFigure x={350} y={FLOOR} size={SIZE} color={color} pose={lagged(tt=>typing(tt,!learning),t)} shadow/>
    <path d="M 466 961 H 850 M 492 961 V 1200 M 820 961 V 1200" stroke="#a5b3bf" strokeWidth={14} fill="none"/>
    <path d="M 583 946 H 806 L 831 800 H 638 Z" fill="#233243" stroke="#8097aa" strokeWidth={6}/>
    <path d="M 483 946 H 807 L 796 958 H 473 Z" fill="#8297a9"/>
    {learning?<g><path d="M 690 858 l 22 24 l 48 -53" stroke={TEAL} strokeWidth={12} fill="none" strokeLinecap="round"/><Label x={724} y={925} text="LEARNING" size={23} color={TEAL}/></g>:<g>
      {[0,1,2].map(i=><rect key={i} x={664-i*8} y={833+i*27} width={110+Math.sin(t*3+i)*15} height={8} rx={4} fill="#8facbd"/>)}
    </g>}
  </g>;
};
const watchPhone=(t:number):Pose=>{
  const base=idle(t,{base:POSES.think});
  return {...base,fHandX:0.24,fHandY:0.52,fHandW:1,bHandX:0.20,bHandY:0.47,bHandW:1,head:12};
};
const heldPhone=(p:Pose,x:number,size=SIZE)=>{
  const hand=solve(p).fHand;
  return <Phone x={x+hand.x*size+10} y={FLOOR-hand.y*size-43} h={110} angle={8}/>;
};

export const Hook:React.FC<SceneProps>=({durationInFrames,words})=>{
  const {frame,t,fps}=useTime();
  const hit=Math.round(at(words,"harder",1.6)*fps);
  return <Stage frame={frame} duration={durationInFrames} hit={hit}>
    <Title text={"WORK MORE.\nKEEP LESS?"} frame={frame} at={0} x={505} y={315} size={85} accentWords={["less"]}/>
    <Desk frame={frame}/>
    <g transform="translate(810 651)"><circle r={66} fill="#1d2732" stroke="#8798aa" strokeWidth={5}/><path d="M 0 -43 V 0 L 35 18" fill="none" stroke="#dbe5f0" strokeWidth={6} transform={`rotate(${t*55})`}/></g>
    <Wallet x={825} y={1153} empty={t>2.4}/>
    {[0,1,2,3].map(i=>{
      const k=tween(frame,8+i*14,40+i*14,0,1,ease.inCubic);
      return <g key={i} opacity={1-k}><Coin x={805+i*9} y={1058-k*260} r={25} spin={k*180}/></g>;
    })}
    {[0,1,2].map(i=><Sfx key={i} at={12+i*14} sound="coin" volume={0.13}/>)}
    <Sfx at={hit} sound="tick" volume={0.14}/>
  </Stage>;
};

export const Salary:React.FC<SceneProps>=({durationInFrames,words})=>{
  const {frame,t,fps}=useTime();
  const labels=["RENT","BILLS","FOOD","DEBT"];
  const times=labels.map((text,i)=>Math.round(at(words,text,1.3+i*0.45)*fps));
  const drain=times[0]/fps;
  const clip=(tt:number)=>mix(x=>celebrate(x,{front:true}),x=>idle(x,{base:POSES.tired}),tt,drain,0.6);
  return <Stage frame={frame} duration={durationInFrames} hit={times[3]}>
    <Title text="PAYDAY" frame={frame} at={0} x={505} y={340} size={92} accentWords={["payday"]}/>
    <StickFigure x={300} y={FLOOR} size={SIZE} pose={lagged(clip,t)} view="front" shadow/>
    <Wallet x={360} y={640} empty={frame>times[3]+25}/>
    {labels.map((text,i)=>{
      const show=tween(frame,times[i]-5,times[i]+7,0,1,ease.outBack);
      const pay=tween(frame,times[i],times[i]+22,0,1,ease.inOutCubic);
      return <g key={text}>
        <Bill x={735+(1-show)*150} y={640+i*133} text={text} opacity={show}/>
        <g opacity={1-pay}><Coin x={435+(735-435)*pay} y={640+(i*133)*pay} r={32} spin={pay*180}/></g>
        <Sfx at={times[i]} sound="coin" volume={0.19}/>
      </g>;
    })}
  </Stage>;
};

export const PhoneAd:React.FC<SceneProps>=({durationInFrames,words})=>{
  const {frame,t,fps}=useTime();
  const buy=Math.round(at(words,"Installments",2.8)*fps);
  const clip=(tt:number)=>mix(x=>idle(x,{base:POSES.think}),watchPhone,tt,buy/fps-0.55,0.6);
  const p=lagged(clip,t);
  return <Stage frame={frame} duration={durationInFrames} hit={buy}>
    <Title text="SAVE... OR?" frame={frame} at={0} x={505} y={335} size={80}/>
    <StickFigure x={300} y={FLOOR} size={SIZE} pose={p} shadow/>
    {frame>buy-12&&<g opacity={tween(frame,buy-12,buy+4,0,1)}>{heldPhone(p,300)}</g>}
    <g transform={`translate(710 ${845+Math.sin(t*1.5)*5})`}>
      <rect x={-162} y={-278} width={324} height={556} rx={24} fill="#1f303c" stroke={C.gold} strokeWidth={4}/>
      <Label x={0} y={-221} text="NEW PHONE" size={35} color={C.goldLight}/>
      <Phone x={0} y={-40} h={250}/>
      <Label x={0} y={120} text="PREMIUM" size={22} color="#b6c8da"/>
      <Label x={0} y={167} text="PAY LATER" size={34} color={C.gold}/>
      <path d="M -94 201 H 94" stroke={C.gold} strokeWidth={5}/>
      <Label x={0} y={244} text="INSTALLMENTS" size={25}/>
    </g>
    <Sparkles frame={frame} x={710} y={800} radius={150} count={6}/>
    <Ring frame={frame} start={buy} x={420} y={920} r={145} color={C.gold}/>
    <Sfx at={buy} sound="pop" volume={0.22}/>
  </Stage>;
};

export const FutureBills:React.FC<SceneProps>=({durationInFrames})=>{
  const {frame,t}=useTime();
  const positions=[[270,655],[760,655],[235,830],[800,850],[245,1055],[800,1070]];
  const despair=(tt:number):Pose=>{
    const base=idle(tt,{base:POSES.tired});
    const head=solve(base).headC;
    return {...base,
      fHandX:head.x+0.045,fHandY:head.y-0.025,fHandW:1,
      bHandX:head.x-0.055,bHandY:head.y-0.035,bHandW:1,
    };
  };
  const clip=(tt:number)=>mix(watchPhone,despair,tt,0.25,0.7);
  return <Stage frame={frame} duration={durationInFrames}>
    <Title text="FUTURE YOU" frame={frame} at={0} x={505} y={340} size={86} accentWords={["future"]}/>
    <StickFigure x={515} y={FLOOR} size={SIZE} pose={lagged(clip,t)} shadow/>
    {positions.map(([x,y],i)=><g key={i} transform={`translate(0 ${Math.sin(t*1.4+i)*6})`}><Bill x={x} y={y} text={i%2?"UNPAID":"DUE"} scale={0.79} opacity={tween(frame,i*5,i*5+8,0,1)}/><Sfx at={i*5} sound="tick" volume={0.08}/></g>)}
  </Stage>;
};

export const SkillFund:React.FC<SceneProps>=({durationInFrames,words})=>{
  const {frame,t,fps}=useTime();
  const skill=Math.round(at(words,"learns",1.4)*fps);
  const fund=Math.round(at(words,"emergency",3.4)*fps);
  return <Stage frame={frame} duration={durationInFrames}>
    <Title text="SAME SALARY" frame={frame} at={0} x={505} y={315} size={78}/>
    <g opacity={1-tween(frame,skill,skill+12,0,1)}>
      <Coin x={390} y={470} r={36}/><Label x={505} y={482} text="=" size={49}/><Coin x={620} y={470} r={36}/>
    </g>
    <Title text="NEW SKILL" frame={frame} at={skill+8} x={505} y={470} size={65} accentWords={["skill"]}/>
    <Desk frame={frame} color={TEAL} learning/>
    <g opacity={tween(frame,fund-15,fund+3,0,1)}><Fund x={820} y={1190} fill={tween(frame,fund,fund+20,0,1)}/></g>
    {[0,1,2].map(i=>{
      const k=tween(frame,fund+i*8,fund+i*8+16,0,1,ease.inQuad);
      return <g key={i} opacity={frame>=fund+i*8&&k<1?1:0}><Coin x={820} y={860+k*110} r={23}/><Sfx at={fund+i*8} sound="coin" volume={0.12}/></g>;
    })}
    <Sfx at={skill} sound="chime" volume={0.18}/>
  </Stage>;
};

export const Progress:React.FC<SceneProps>=({durationInFrames,words})=>{
  const {frame,t,fps}=useTime();
  const more=Math.round(at(words,"more",2.4)*fps);
  return <Stage frame={frame} duration={durationInFrames}>
    <Title text="OVER TIME" frame={frame} at={0} x={505} y={335} size={88}/>
    <StickFigure x={300} y={FLOOR} size={SIZE} color={TEAL} view="front" pose={lagged(tt=>mix(x=>idle(x,{base:POSES.standFront}),x=>celebrate(x-more/fps,{front:true}),tt,more/fps,0.4),t)} shadow/>
    {[0,1,2].map(i=>{
      const height=tween(frame,i*15,i*15+36,0,170+i*135,ease.inOutCubic);
      return <g key={i}><rect x={560+i*120} y={FLOOR-height} width={85} height={height} rx={9} fill={i===2?C.gold:TEAL} opacity={0.6+i*0.2}/><Coin x={602+i*120} y={FLOOR-height-40} r={26}/></g>;
    })}
    <Label x={730} y={630} text="INCOME" size={36} color={TEAL}/>
    <Sfx at={more} sound="chime" volume={0.24}/>
  </Stage>;
};

export const Realization:React.FC<SceneProps>=({durationInFrames,words})=>{
  const {frame,t,fps}=useTime();
  const items=[{text:"SPENDING",word:"Spending",x:245,y:660},{text:"KNOWLEDGE",word:"knowledge",x:780,y:660},{text:"OPPORTUNITY",word:"opportunities",x:245,y:1015},{text:"DEBT",word:"debt",x:780,y:1015}];
  return <Stage frame={frame} duration={durationInFrames}>
    <Title text={"WHAT HOLDS\nYOU BACK?"} frame={frame} at={0} x={505} y={310} size={78}/>
    {items.map((item,i)=>{
      const start=Math.round(at(words,item.word,1+i*0.8)*fps);
      const k=tween(frame,start-5,start+10,0,1,ease.outBack);
      return <g key={item.text} opacity={k}>
        <path d={`M ${item.x} ${item.y+50} L 515 1165`} stroke="#3b4d5e" strokeWidth={5} strokeDasharray="12 10"/>
        <Bill x={item.x} y={item.y} text={item.text} scale={0.94}/>
        <Ring frame={frame} start={start} x={item.x} y={item.y} r={130} color={i===2?TEAL:CORAL}/>
        <Sfx at={start} sound="tick" volume={0.1}/>
      </g>;
    })}
    <StickFigure x={515} y={FLOOR} size={SIZE} pose={lagged(tt=>idle(tt,{base:POSES.think}),t)} shadow/>
  </Stage>;
};

const Both:React.FC<{t:number;frame:number;hope?:boolean}>=({t,frame,hope=false})=>{
  const white=(tt:number)=>idle(tt,{base:hope?POSES.think:POSES.tired});
  return <g>
    <StickFigure x={295} y={FLOOR} size={470} pose={lagged(white,t)} shadow/>
    <StickFigure x={735} y={FLOOR} size={470} dir={-1} color={TEAL} pose={lagged(tt=>idle(tt,{base:POSES.think}),t)} shadow/>
    <Wallet x={250} y={1153}/><Fund x={805} y={1195}/>
    <Bill x={270} y={665} text="PAYMENTS" scale={0.85}/>
    <Label x={757} y={676} text="SAVINGS" size={31} color={TEAL}/>
    <Sparkles frame={frame} x={805} y={1090} radius={90} count={4} opacity={0.5}/>
  </g>;
};

export const Context:React.FC<SceneProps>=({durationInFrames,words})=>{
  const {frame,t,fps}=useTime();
  const system=Math.round(at(words,"system",3.3)*fps);
  return <Stage frame={frame} duration={durationInFrames}>
    <Title text={"CHOICES +\nCIRCUMSTANCES"} frame={frame} at={0} x={505} y={300} size={66} accentWords={["circumstances"]}/>
    <Both t={t} frame={frame}/>
    <g opacity={tween(frame,system-8,system+10,0,1)}>
      <rect x={95} y={490} width={825} height={45} rx={7} fill="#394656"/>
      {[0,1,2,3,4].map(i=><path key={i} d={`M ${135+i*165} 490 l 35 45`} stroke={CORAL} strokeWidth={15}/>)}
      <Label x={505} y={465} text="ACCESS TO OPPORTUNITY" size={31} color="#c6d2e0"/>
    </g>
    <Sfx at={system} sound="thud" volume={0.12}/>
  </Stage>;
};

export const Future:React.FC<SceneProps>=({durationInFrames,words})=>{
  const {frame,t,fps}=useTime();
  const title=Math.ceil(((words[words.length-1]?.e??4)+0.35)*fps);
  const step=at(words,"step",1.8);
  const move=(tt:number)=>locomote(tt,{t0:step,t1:step+1.2,dist:0.16});
  const clip=(tt:number)=>mix(x=>move(x).pose,x=>idle(x,{base:POSES.proud}),tt,step+1.3,0.5);
  return <Stage frame={frame} duration={durationInFrames}>
    <Title text={"YOUR INCOME\nMATTERS.\nYOUR FINANCIAL\nHABITS MATTER TOO."} frame={frame} at={title} x={505} y={285} size={62} lineDelay={4} accentWords={["income","habits"]}/>
    <StickFigure x={295+move(t).dx*470} y={FLOOR} size={470} pose={lagged(clip,t)} shadow/>
    <StickFigure x={735} y={FLOOR} size={470} color={TEAL} dir={-1} pose={lagged(tt=>pointAt(tt,{t0:0.6,angle:100}),t)} shadow/>
    <g transform="translate(515 1115)">
      <path d="M -105 0 Q -50 -35 0 -10 Q 50 -35 105 0 V 70 Q 50 35 0 60 Q -50 35 -105 70 Z" fill="#dce7ed" stroke="#8297a7" strokeWidth={4}/>
      <path d="M 0 -10 V 60 M -75 15 H -24 M -75 34 H -24 M 25 15 H 75 M 25 34 H 75" stroke="#647e8e" strokeWidth={5}/>
    </g>
    <Fund x={850} y={1195}/>
    <Glow id="future-light" x={515} y={1115} r={280} opacity={0.14+tween(frame,title,title+20,0,0.15)}/>
    <Sfx at={Math.round(step*fps)} sound="step" volume={0.12}/>
    <Sfx at={title} sound="chime" volume={0.2}/>
  </Stage>;
};
