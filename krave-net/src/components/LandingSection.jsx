import {Fragment,useEffect,useRef,useState} from 'react';
import {createPortalScene} from '../three/portalScene.js';
import {SERVICE_CARDS,STAGE1_MAX_STEP,FALL_FIRST_STEP,FALL_LAST_STEP,FORM_WINDOW_DEFAULT,FINISH_DURATION_MS,CLOSE_DURATION_MS,CUT_WALK_SPEED_MULT,CUT_DURATION_MS,getFormWindow,getStopState} from '../three/journeyStops.js';
import {PROCESS_STEPS,SITE_CONTACTS,LANDING_HERO_COPY} from '../content/site.js';
import {cl,ez} from '../three/util.js';
import {CrystalCityArt,CloudBuildingArt} from './CardArt.jsx';
import FallPanels from './FallPanels.jsx';
import KraveLogoSvg from './KraveLogoSvg.jsx';
import {AdminShieldIcon} from './AdminModal.jsx';
import {createGestureController,BEATS,assertAdvanceCaller,resetScrollOrchestrator,setLandingOrchLocked} from '../input/gestureIntent.js';

// Tunable style-per-card mapping array & interaction constants (reorder styles freely here)
export const CARD_STYLES=['glow-orbit','tilt','layers','split','expand'];
export const CARD_ORBIT_PERIOD_SEC=9;
export const CARD_ORBIT_HOVER_MULT=2.2;
export const CARD2_REST_ROT_DEG=-9;
export const CARD2_FORM_ROT_DEG=-22;
export const CARD2_MAX_TILT_DEG=8;
export const CARD3_MAX_TILT_DEG=7;
export const CARD_DEFAULT_MAX_TILT_DEG=5;
export const CARD5_EXPAND_PCT=55;
export const CARD_EXIT_PARTICLE_COUNT=16;

const ORBIT_REST_ANGLE=0.16*Math.PI;
const ORBIT_ROT_RAD=(-22*Math.PI)/180;
const ORBIT_COS=Math.cos(ORBIT_ROT_RAD);
const ORBIT_SIN=Math.sin(ORBIT_ROT_RAD);
const ORBIT_RX=46.5;
const ORBIT_RY=17.5;

function orbitPoint(theta){
 const lx=ORBIT_RX*Math.cos(theta);
 const ly=ORBIT_RY*Math.sin(theta);
 const rx=lx*ORBIT_COS-ly*ORBIT_SIN;
 const ry=lx*ORBIT_SIN+ly*ORBIT_COS;
 const front=Math.sin(theta);
 return{x:50+rx,y:50+ry,scale:0.82+0.24*((front+1)*0.5),op:0.68+0.32*((front+1)*0.5),isFront:front>=0};
}

function stepToBeat(step){
 if(step<=0)return BEATS.HERO_HANDOFF;
 if(step>=1&&step<=5)return BEATS[`SERVICE_${step}`];
 if(step===6)return BEATS.JUMP_CINEMATIC;
 if(step===7)return BEATS.STATION_ABOUT;
 if(step===8)return BEATS.STATION_PROCESS;
 if(step===9)return BEATS.STATION_EFFICIENCY;
 if(step===10)return BEATS.STATION_CONTACT;
 return BEATS.REGISTER_LANDING;
}

const STREAKS=Array.from({length:22},(_,i)=>{
 const a=(i/22)*Math.PI*2+(i%3)*0.14;
 const x=50+Math.cos(a)*48,y=50+Math.sin(a)*47;
 return{
  x:`${x.toFixed(1)}%`,y:`${y.toFixed(1)}%`,len:`${28+(i%4)*14}px`,
  d:`${68+(i%5)*22}px`,yd:`${((i%5)-2)*16}px`,mx:`${((i%5)-2)*18}px`,my:`${-86-(i%4)*18}px`,
  s0:((i*0.024)%0.50).toFixed(3),sd:(0.34+(i%3)*0.06).toFixed(3),
  col:i%3===0?'#ffffff':(i%3===1?'#ffd2fa':'#9ceeff'),mobHide:i>=10
 };
});

const EXIT_PARTICLES=Array.from({length:CARD_EXIT_PARTICLE_COUNT},(_,i)=>({
 x:`${8+((i*29+11)%84)}%`,y:`${8+((i*41+17)%84)}%`,sz:`${(4+(i%4)*2.5).toFixed(1)}px`,
 d:`${48+(i%5)*22}px`,yd:`${((i%5)-2)*22}px`,del:`${((i%6)*0.014).toFixed(3)}s`,
 col:i%3===0?'#ffffff':(i%3===1?'#ffbdf4':'#9ceeff')
}));

const STEPS=PROCESS_STEPS;

function StepIcon({idx}){
 const p={width:18,height:18,viewBox:'0 0 24 24',fill:'none',stroke:'currentColor',strokeWidth:1.7,strokeLinecap:'round',strokeLinejoin:'round'};
 if(idx===0)return(<svg {...p}><circle cx="12" cy="12" r="9"/><circle cx="12" cy="12" r="4"/><path d="M12 2v3M12 19v3M2 12h3M19 12h3"/></svg>);
 if(idx===1)return(<svg {...p}><path d="M12 19l7-7 3 3-7 7-3-3z"/><path d="M18 13l-1.5-7.5L2 2l3.5 14.5L13 18l5-5z"/><path d="M2 2l7.586 7.586"/></svg>);
 if(idx===2)return(<svg {...p}><polyline points="16 18 22 12 16 6"/><polyline points="8 6 2 12 8 18"/></svg>);
 return(<svg {...p}><path d="M4.5 16.5c-1.5 1.26-2 5-2 5s3.74-.5 5-2c.71-.84.7-2.13-.09-2.91a2.18 2.18 0 0 0-2.91-.09z"/><path d="M12 15l-3-3a22 22 0 0 1 2-3.95A12.88 12.88 0 0 1 22 2c0 2.72-.78 7.5-6 11a22.35 22.35 0 0 1-4 2z"/></svg>);
}

function ServiceIcon({type,uid}){
 const gId=`icoG-${uid}`,gSoft=`icoS-${uid}`;
 const defs=(
  <defs>
   <linearGradient id={gId} x1="0%" y1="0%" x2="100%" y2="100%">
    <stop offset="0%" stopColor="#f4f7ff"/><stop offset="50%" stopColor="#c9ccff"/><stop offset="100%" stopColor="#f0c8ff"/>
   </linearGradient>
   <linearGradient id={gSoft} x1="0%" y1="0%" x2="100%" y2="100%">
    <stop offset="0%" stopColor="#b8ccff" stopOpacity="0.46"/><stop offset="100%" stopColor="#e2a8ff" stopOpacity="0.18"/>
   </linearGradient>
  </defs>
 );
 const p={width:42,height:42,viewBox:'0 0 28 28',fill:'none',strokeLinecap:'round',strokeLinejoin:'round',className:`ico-svg ico-${type}`};
 if(type==='code')return(<svg {...p}>{defs}<polyline className="ico-brk ico-brk-r" points="18.2 20.2 24.8 14 18.2 7.8" stroke={`url(#${gId})`} strokeWidth="2.45"/><polyline className="ico-brk ico-brk-l" points="9.8 7.8 3.2 14 9.8 20.2" stroke={`url(#${gId})`} strokeWidth="2.45"/><line className="ico-slash" pathLength="100" x1="16.2" y1="6" x2="11.8" y2="22" stroke="#ffffff" strokeWidth="2.1"/></svg>);
 if(type==='chip')return(<svg {...p}>{defs}<rect x="7" y="7" width="14" height="14" rx="2.8" fill={`url(#${gSoft})`} stroke={`url(#${gId})`} strokeWidth="1.9"/><rect className="ico-core" x="10.4" y="10.4" width="7.2" height="7.2" rx="1.4" fill={`url(#${gId})`} fillOpacity="0.68" stroke="#f5f0ff" strokeWidth="1.3"/><path className="ico-pins-a" d="M10.5 3.2v3.8M17.5 3.2v3.8M10.5 21v3.8M17.5 21v3.8" stroke={`url(#${gId})`} strokeWidth="1.9"/><path className="ico-pins-b" d="M14 3.2v3.8M14 21v3.8M3.2 10.5h3.8M3.2 14h3.8M3.2 17.5h3.8M21 10.5h3.8M21 14h3.8M21 17.5h3.8" stroke={`url(#${gId})`} strokeWidth="1.9"/></svg>);
 if(type==='receipt')return(<svg {...p}>{defs}<path d="M6.5 4.2v19.4l2.5-1.6 2.5 1.6 2.5-1.6 2.5 1.6 2.5-1.6 2.5 1.6V4.2H6.5z" fill={`url(#${gSoft})`} stroke={`url(#${gId})`} strokeWidth="1.9"/><line className="ico-rline ico-rline-1" pathLength="100" x1="10" y1="10" x2="18" y2="10" stroke="#f5f0ff" strokeWidth="1.8"/><line className="ico-rline ico-rline-2" pathLength="100" x1="10" y1="14" x2="18" y2="14" stroke="#f5f0ff" strokeWidth="1.8"/><line className="ico-rline ico-rline-3" pathLength="100" x1="10" y1="18" x2="14.5" y2="18" stroke="#f5f0ff" strokeWidth="1.8"/></svg>);
 if(type==='bag')return(<svg {...p}>{defs}<path className="ico-handle" d="M10 9.5V7.5a4 4 0 0 1 8 0v2" stroke="#f5f0ff" strokeWidth="1.9"/><path d="M6.4 9.5h15.2l1.3 13.6a1.5 1.5 0 0 1-1.5 1.6H6.6a1.5 1.5 0 0 1-1.5-1.6L6.4 9.5z" fill={`url(#${gSoft})`} stroke={`url(#${gId})`} strokeWidth="1.9"/><circle className="ico-bdot ico-bdot-1" cx="10.5" cy="13.5" r="1.1" fill="#f5f0ff"/><circle className="ico-bdot ico-bdot-2" cx="17.5" cy="13.5" r="1.1" fill="#f5f0ff"/></svg>);
 return(<svg {...p}>{defs}<rect x="7.5" y="3.5" width="13" height="21" rx="3" fill={`url(#${gSoft})`} stroke={`url(#${gId})`} strokeWidth="1.9"/><rect className="ico-scr" x="9.5" y="6.2" width="9" height="13.8" rx="1.2" fill={`url(#${gSoft})`}/><circle className="ico-ping" cx="16.4" cy="8.8" r="1.45" fill="#9cf2ff"/><line x1="12.5" y1="22" x2="15.5" y2="22" stroke="#f5f0ff" strokeWidth="1.8"/></svg>);
}

function ArrowSvg({cls='srv-arr'}){
 return(
  <svg className={cls} width="22" height="12" viewBox="0 0 24 12" fill="none" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
   <line className="srv-arr-line" pathLength="100" x1="1" y1="6" x2="22" y2="6"/>
   <polyline className="srv-arr-head" points="17 1.5 22 6 17 10.5"/>
  </svg>
 );
}

// Single-screen gesture-driven Landing + Services + Jump/Parachute + Register section.
// Lazily creates its WebGL scene only when `active` becomes true and disposes after leaving
// so only ONE WebGL context renders at a time!
export default function LandingSection({active=true,onJourneyEnd,onReturnHome,onOpenAdmin}={}){
 const wrap=useRef(),canvasHost=useRef(),heroUi=useRef(),navRef=useRef(),hintRef=useRef(),exploreRef=useRef(),jumpSkipRef=useRef();
 const srvLayer=useRef(),indRef=useRef(),cutWipeRef=useRef();
 const cardRefs=useRef([]),dotRefs=useRef([]),enqRefs=useRef([]),sphereRefs=useRef([]);
 const fallLayerRef=useRef(),fallIndRef=useRef(),fallDotRefs=useRef([]),fallHintRef=useRef();
 const fallAboutRef=useRef(),fallProcRef=useRef(),fallProcStepRefs=useRef([]),fallEffRef=useRef(),fallContactRef=useRef(),fallRegWrapRef=useRef(),fallRegModalRef=useRef();

 const activeRef=useRef(active);activeRef.current=active;
 const endCbRef=useRef(onJourneyEnd);endCbRef.current=onJourneyEnd;
 const homeCbRef=useRef(onReturnHome);homeCbRef.current=onReturnHome;
 const sceneCtrlRef=useRef(null);
 const stepApiRef=useRef(null);
 const ptrApiRef=useRef(null);
 const initFnRef=useRef(null);
 const disposeTimerRef=useRef(0);

 const q=typeof window!=='undefined'?new URLSearchParams(location.search):null;
 const tParam=q?Number(q.get('t')):NaN;
 const stepParamRaw=q&&q.has('step')?Math.round(Number(q.get('step'))||0):null;
 const directFall=(stepParamRaw!==null&&stepParamRaw>=FALL_FIRST_STEP)||Boolean(q&&q.has('fall'));
 const hasT=Number.isFinite(tParam)&&tParam>0;
 const hasPreviewT=hasT||(q&&q.has('j'))||(q&&q.has('step'))||(q&&q.has('fall'));

 const [pct,setPct]=useState(0);
 const [ready,setReady]=useState(false);
 const [fontsReady,setFontsReady]=useState(false);
 const [err,setErr]=useState('');
 const [counts,setCounts]=useState(hasPreviewT?[5,2,4]:[0,0,0]);
 const [activeStep,setActiveStep]=useState(hasT?(tParam<8600?Math.min(3,Math.floor(tParam/2000)):Math.floor(((tParam-8600)/2200)%4)):0);
 const [hoverStep,setHoverStep]=useState(-1);
 const [fallUiActive,setFallUiActive]=useState(directFall);
 const [formKey,setFormKey]=useState(0);

 useEffect(()=>{
  let alive=true;
  const markLoaded=()=>{if(alive)setFontsReady(true);};
  const fallback=setTimeout(markLoaded,500);
  if(document.fonts&&document.fonts.ready)document.fonts.ready.then(markLoaded,markLoaded);
  else markLoaded();
  return()=>{alive=false;clearTimeout(fallback);};
 },[]);

 useEffect(()=>{
  const el=wrap.current,host=canvasHost.current;
  let sceneReady=false,fallMode=false,lastFallF=0,lastFinalePh='none';
  const reducedMotion=matchMedia('(prefers-reduced-motion: reduce)').matches;
  const qLocal=typeof window!=='undefined'?new URLSearchParams(location.search):null;
  const directStepParam=Boolean(qLocal&&(qLocal.has('step')||qLocal.has('fall')));

  let curStep=0,destStep=0,walking=false,jumping=false,gliding=false,cutting=false,locked=false;
  let fallStation=7,arriveTime=performance.now();
  let hintTimer=0,fallHintTimer=0,cutTimer1=0,cutTimer2=0;
  let gestureCtrl=null;
  let openCardIdx=-1,formingCardIdx=-1,finishingCardIdx=-1;
  let formWin=FORM_WINDOW_DEFAULT;
  const finishTimers=new Array(SERVICE_CARDS.length).fill(0);
  const closeTimers=new Array(SERVICE_CARDS.length).fill(0);
  const ripTimers=new Array(SERVICE_CARDS.length).fill(0);

  const ptrState=SERVICE_CARDS.map(()=>({
   rx:0,ry:0,trx:0,try_:0,px:50,py:50,tpx:50,tpy:50,
   apx:0,tapx:0,ex:0,ey:0,tex:0,tey:0,hover:false,orbitAngle:ORBIT_REST_ANGLE
  }));
  let motionRaf=0,lastMotionTs=0;
  const isDesktopPtr=()=>!reducedMotion&&window.innerWidth>768;

  const writeSphere=(idx,theta)=>{
   const sp=sphereRefs.current[idx];if(!sp)return;
   const pt=orbitPoint(theta);
   sp.style.setProperty('--orb-x',`${pt.x.toFixed(2)}%`);
   sp.style.setProperty('--orb-y',`${pt.y.toFixed(2)}%`);
   sp.style.setProperty('--orb-sc',pt.scale.toFixed(3));
   sp.style.setProperty('--orb-op',pt.op.toFixed(3));
   sp.classList.toggle('is-front',pt.isFront);
  };
  for(let i=0;i<SERVICE_CARDS.length;i++)if(CARD_STYLES[i]==='glow-orbit')writeSphere(i,ORBIT_REST_ANGLE);

  const resetCardPtr=(idx,immediate=false)=>{
   const st=ptrState[idx];if(!st)return;
   st.trx=0;st.try_=0;st.tpx=50;st.tpy=50;st.tapx=0;st.tex=0;st.tey=0;st.hover=false;
   const c=cardRefs.current[idx],e=enqRefs.current[idx];
   if(immediate){
    st.rx=0;st.ry=0;st.px=50;st.py=50;st.apx=0;st.ex=0;st.ey=0;
    if(c){c.style.setProperty('--rx','0deg');c.style.setProperty('--ry','0deg');c.style.setProperty('--px','50%');c.style.setProperty('--py','50%');c.style.setProperty('--art-px','0px');c.classList.remove('is-hovered');}
    if(e){e.style.setProperty('--ex','0px');e.style.setProperty('--ey','0px');}
   }else{c&&c.classList.remove('is-hovered');ensureMotionRaf();}
  };
  const stopMotionRaf=()=>{if(motionRaf){cancelAnimationFrame(motionRaf);motionRaf=0;}lastMotionTs=0;};
  const stepMotionRaf=ts=>{
   motionRaf=0;
   const dt=lastMotionTs?Math.min(0.05,(ts-lastMotionTs)/1000):0.016;
   lastMotionTs=ts;
   const activeIdx=openCardIdx>=0?openCardIdx:finishingCardIdx;
   if(reducedMotion||fallMode||!activeRef.current||activeIdx<0){lastMotionTs=0;return;}
   const st=ptrState[activeIdx],style=CARD_STYLES[activeIdx];
   const c=cardRefs.current[activeIdx],e=enqRefs.current[activeIdx];
   const desktop=window.innerWidth>768;
   let keepGoing=false;
   if(style==='glow-orbit'&&desktop){
    st.orbitAngle=(st.orbitAngle+dt*((Math.PI*2)/CARD_ORBIT_PERIOD_SEC)*(st.hover?CARD_ORBIT_HOVER_MULT:1))%(Math.PI*2);
    writeSphere(activeIdx,st.orbitAngle);keepGoing=true;
   }
   if(desktop){
    const k=1-Math.exp(-dt*9.5),ek=1-Math.exp(-dt*12.0);
    st.rx+=(st.trx-st.rx)*k;st.ry+=(st.try_-st.ry)*k;st.px+=(st.tpx-st.px)*k;st.py+=(st.tpy-st.py)*k;
    st.apx+=(st.tapx-st.apx)*k;st.ex+=(st.tex-st.ex)*ek;st.ey+=(st.tey-st.ey)*ek;
    if(c){
     c.style.setProperty('--rx',`${st.rx.toFixed(2)}deg`);c.style.setProperty('--ry',`${st.ry.toFixed(2)}deg`);
     c.style.setProperty('--px',`${st.px.toFixed(1)}%`);c.style.setProperty('--py',`${st.py.toFixed(1)}%`);
     c.style.setProperty('--art-px',`${st.apx.toFixed(2)}px`);
    }
    if(e){e.style.setProperty('--ex',`${st.ex.toFixed(2)}px`);e.style.setProperty('--ey',`${st.ey.toFixed(2)}px`);}
    const rem=Math.abs(st.trx-st.rx)+Math.abs(st.try_-st.ry)+Math.abs(st.tpx-st.px)+Math.abs(st.tpy-st.py)+Math.abs(st.tapx-st.apx)+Math.abs(st.tex-st.ex)+Math.abs(st.tey-st.ey);
    if(st.hover||rem>0.04)keepGoing=true;
   }
   if(keepGoing)motionRaf=requestAnimationFrame(stepMotionRaf);else lastMotionTs=0;
  };
  function ensureMotionRaf(){
   if(reducedMotion||fallMode||!activeRef.current)return;
   const activeIdx=openCardIdx>=0?openCardIdx:finishingCardIdx;
   if(activeIdx<0)return;
   if(!motionRaf)motionRaf=requestAnimationFrame(stepMotionRaf);
  }

  ptrApiRef.current={
   onCardMove:(idx,e)=>{
    if(!isDesktopPtr()||idx!==openCardIdx)return;
    const c=cardRefs.current[idx];if(!c)return;
    const r=c.getBoundingClientRect();if(r.width<1||r.height<1)return;
    const nx=Math.min(1,Math.max(0,(e.clientX-r.left)/r.width));
    const ny=Math.min(1,Math.max(0,(e.clientY-r.top)/r.height));
    const st=ptrState[idx],style=CARD_STYLES[idx];
    const maxTilt=style==='tilt'?CARD2_MAX_TILT_DEG:(style==='layers'?CARD3_MAX_TILT_DEG:CARD_DEFAULT_MAX_TILT_DEG);
    st.hover=true;st.try_=(nx-0.5)*2*maxTilt;st.trx=(0.5-ny)*2*maxTilt;st.tpx=nx*100;st.tpy=ny*100;st.tapx=(nx-0.5)*16;
    c.classList.add('is-hovered');
    const enqEl=enqRefs.current[idx];
    if(enqEl){
     const er=enqEl.getBoundingClientRect(),dx=e.clientX-(er.left+er.width*0.5),dy=e.clientY-(er.top+er.height*0.5),dist=Math.hypot(dx,dy);
     if(dist<92){const pull=1-dist/92;st.tex=Math.max(-10,Math.min(10,dx*0.34*pull));st.tey=Math.max(-10,Math.min(10,dy*0.34*pull));}
     else{st.tex=0;st.tey=0;}
    }
    ensureMotionRaf();
   },
   onCardLeave:idx=>resetCardPtr(idx,false),
   onCardClick:(idx,e)=>{if(CARD_STYLES[idx]!=='expand'||idx!==openCardIdx||e.target.closest('a'))return;cardRefs.current[idx]?.classList.toggle('is-expanded');},
   onEnqDown:(idx,e)=>{
    const enqEl=enqRefs.current[idx];if(!enqEl)return;
    const er=enqEl.getBoundingClientRect();
    enqEl.style.setProperty('--rip-x',`${(e.clientX-er.left).toFixed(1)}px`);enqEl.style.setProperty('--rip-y',`${(e.clientY-er.top).toFixed(1)}px`);
    enqEl.classList.remove('is-rippling');void enqEl.offsetWidth;enqEl.classList.add('is-rippling');
    if(ripTimers[idx])clearTimeout(ripTimers[idx]);
    ripTimers[idx]=setTimeout(()=>{ripTimers[idx]=0;enqEl.classList.remove('is-rippling');},480);
   }
  };

  const fallPanelRefs=[fallAboutRef,fallProcRef,fallEffRef,fallContactRef];
  let lastHoldStation=-1,fallHintShown=false,lastJumpMode='walk';
  const clearFallHintTimer=()=>{if(fallHintTimer){clearTimeout(fallHintTimer);fallHintTimer=0;}};
  const hideFallHint=()=>{clearFallHintTimer();fallHintShown=false;fallHintRef.current?.classList.remove('is-show');};
  const scheduleFallHint=(isHolding)=>{
   if(!isHolding){hideFallHint();return;}
   if(fallHintTimer||fallHintShown||reducedMotion)return;
   fallHintTimer=setTimeout(()=>{
    fallHintTimer=0;
    if(activeRef.current&&fallMode&&!gliding&&!jumping&&lastFinalePh==='none'&&fallStation<11){
     fallHintShown=true;fallHintRef.current?.classList.add('is-show');
    }
   },1200);
  };

  const setPanelState=(node,mode,u=1,isMob=false)=>{
   if(!node)return;
   if(mode==='hidden'){
    node.classList.remove('is-on','is-live','is-interactive','is-crisp');
    node.style.opacity='0';
    node.style.pointerEvents='none';
    node.style.transform='';
    node.style.filter='';
    node.style.willChange='auto';
    return;
   }
   if(mode==='crisp'){
    node.classList.add('is-on','is-live','is-interactive','is-crisp');
    node.style.opacity='1';
    node.style.pointerEvents='auto';
    node.style.transform='none';
    node.style.filter='none';
    node.style.willChange='auto';
    node.style.setProperty('--u','1');
    return;
   }
   if(mode==='exit'){
    const e=ez(cl(u,0,1));
    node.classList.add('is-on');
    node.classList.remove('is-live','is-interactive','is-crisp');
    node.style.pointerEvents='none';
    node.style.opacity=(1-e).toFixed(3);
    if(reducedMotion){
     node.style.transform='none';node.style.filter='none';node.style.willChange='opacity';
    }else{
     const px=Math.round(-e*(isMob?26:window.innerHeight*0.40));
     node.style.transform=`translateY(${px}px)`;
     node.style.filter=e>0.03?`blur(${(e*5).toFixed(1)}px)`:'none';
     node.style.willChange='transform, opacity, filter';
    }
    return;
   }
   const e=ez(cl(u,0,1));
   node.classList.add('is-on');
   node.classList.remove('is-crisp');
   node.classList.toggle('is-live',e>0.8);
   node.classList.toggle('is-interactive',false);
   node.style.pointerEvents='none';
   node.style.opacity=e.toFixed(3);
   node.style.setProperty('--u',e.toFixed(3));
   if(reducedMotion||e>=0.995){
    node.style.transform='none';node.style.filter='none';node.style.willChange='auto';
   }else{
    const px=Math.round((1-e)*28);
    node.style.transform=`translateY(${px}px)`;
    node.style.filter=e<0.96?`blur(${((1-e)*4.5).toFixed(1)}px)`:'none';
    node.style.willChange='transform, opacity, filter';
   }
  };

  let prevGlideFrom=7;
  const applyFallVisuals=info=>{
   lastJumpMode=info.mode||'walk';
   jumping=lastJumpMode==='jump';
   gliding=Boolean(info.gliding);
   fallMode=Boolean(info.active);
   fallStation=info.station??7;
   lastFallF=info.f||0;
   lastFinalePh=info.landingPhase||'none';
   setFallUiActive(fallMode);

   if(jumpSkipRef.current){
    jumpSkipRef.current.style.opacity=jumping?'1':'0';
    jumpSkipRef.current.style.pointerEvents=jumping?'auto':'none';
   }

   const isMob=window.innerWidth<=768;
   const inCinematic=jumping||fallMode;
   if(srvLayer.current)srvLayer.current.style.opacity=inCinematic?'0':'1';
   if(inCinematic){
    navRef.current?.classList.add('is-mob-off');
    for(let i=0;i<SERVICE_CARDS.length;i++){
     const c=cardRefs.current[i];if(c){c.classList.remove('is-visible','is-finishing','is-settled','is-interactive');c.style.setProperty('--p','0');}
    }
   }

   const layer=fallLayerRef.current;
   if(layer)layer.classList.toggle('is-active',fallMode);
   if(!fallMode){
    hideFallHint();lastHoldStation=-1;
    if(fallIndRef.current)fallIndRef.current.style.opacity='0';
    for(let i=0;i<fallPanelRefs.length;i++)setPanelState(fallPanelRefs[i].current,'hidden');
    const reg=fallRegWrapRef.current;
    if(reg){reg.classList.remove('is-on','is-interactive','is-rest');reg.style.opacity='0';reg.style.pointerEvents='none';}
    return;
   }

   const activeIdx=Math.max(0,Math.min(4,(info.targetStation??fallStation)-7));
   if(fallIndRef.current){
    const hidePill=lastFinalePh==='crossfade'||lastFinalePh==='rest';
    fallIndRef.current.style.opacity=hidePill?'0':'1';
    fallIndRef.current.style.pointerEvents=hidePill?'none':'auto';
   }
   for(let i=0;i<5;i++){
    const d=fallDotRefs.current[i];if(!d)continue;
    d.classList.toggle('is-active',i===activeIdx);
    d.classList.toggle('is-done',i<activeIdx);
   }

   const inLanding=lastJumpMode==='landing'||lastJumpMode==='rest';
   if(inLanding){
    hideFallHint();
    for(let i=0;i<fallPanelRefs.length;i++)setPanelState(fallPanelRefs[i].current,'hidden');
    const reg=fallRegWrapRef.current;
    if(reg){
     const cf=info.rest?1:(info.formCrossfade||0);
     const showReg=cf>0.01;
     reg.classList.toggle('is-on',showReg);
     reg.classList.toggle('is-rest',Boolean(info.rest));
     reg.classList.toggle('is-interactive',cf>=0.4);
     reg.style.opacity=cf.toFixed(3);
     reg.style.pointerEvents=cf>=0.4?'auto':'none';
    }
    return;
   }

   const reg=fallRegWrapRef.current;
   if(reg){reg.classList.remove('is-on','is-interactive','is-rest');reg.style.opacity='0';reg.style.pointerEvents='none';}

   if(gliding){
    hideFallHint();
    const gp=cl(info.glideP||0,0,1);
    const fromIdx=prevGlideFrom-7;
    const toIdx=(info.targetStation??7)-7;
    for(let i=0;i<fallPanelRefs.length;i++){
     const node=fallPanelRefs[i].current;
     if(i===fromIdx&&fromIdx!==toIdx){
      setPanelState(node,'exit',cl(gp/0.48,0,1),isMob);
     }else if(i===toIdx&&toIdx<4){
      const eu=cl((gp-0.46)/0.54,0,1);
      if(eu>0.01)setPanelState(node,'enter',eu,isMob);
      else setPanelState(node,'hidden');
      if(i===1)for(let s=0;s<PROCESS_STEPS.length;s++)fallProcStepRefs.current[s]?.classList.toggle('is-lit',eu>0.12+s*0.16);
     }else{
      setPanelState(node,'hidden');
     }
    }
   }else{
    prevGlideFrom=fallStation;
    const sIdx=fallStation-7;
    for(let i=0;i<fallPanelRefs.length;i++){
     setPanelState(fallPanelRefs[i].current,i===sIdx?'crisp':'hidden',1,isMob);
     if(i===1&&sIdx===1)for(let s=0;s<PROCESS_STEPS.length;s++)fallProcStepRefs.current[s]?.classList.add('is-lit');
    }
    if(lastHoldStation!==fallStation){lastHoldStation=fallStation;fallHintShown=false;}
    scheduleFallHint(fallStation<11);
   }
  };

  const clearCardTimers=idx=>{if(finishTimers[idx]){clearTimeout(finishTimers[idx]);finishTimers[idx]=0;}if(closeTimers[idx]){clearTimeout(closeTimers[idx]);closeTimers[idx]=0;}};
  const clearCutTimers=()=>{if(cutTimer1){clearTimeout(cutTimer1);cutTimer1=0;}if(cutTimer2){clearTimeout(cutTimer2);cutTimer2=0;}};

  const updateScrollHint=()=>{
   const now=performance.now();
   const isIdleReady=locked&&activeRef.current&&!fallMode&&!jumping&&!walking&&!cutting&&sceneReady&&curStep<STAGE1_MAX_STEP&&(now-arriveTime>=160);
   exploreRef.current?.classList.toggle('is-idle',isIdleReady&&curStep===0);
   hintRef.current?.classList.toggle('show',isIdleReady&&curStep>=1&&curStep<=5);
  };
  const scheduleHintRefresh=()=>{
   if(hintTimer){clearTimeout(hintTimer);hintTimer=0;}
   updateScrollHint();
   if(!walking&&!jumping&&!cutting&&!fallMode&&locked&&curStep<STAGE1_MAX_STEP){
    const delay=Math.max(0,165-(performance.now()-arriveTime));
    if(delay>0)hintTimer=setTimeout(updateScrollHint,delay+8);
   }
  };

  const syncDots=(stepHint,isWalk,targetHint)=>{
   const activeDot=isWalk?(targetHint>=1&&targetHint<=5?targetHint-1:-1):(stepHint>=1&&stepHint<=5?stepHint-1:-1);
   const refStep=isWalk?targetHint:stepHint;
   for(let i=0;i<SERVICE_CARDS.length;i++){
    const d=dotRefs.current[i];if(!d)continue;
    const passed=refStep>0&&(i+1)<refStep;
    d.classList.toggle('is-active',i===activeDot);
    d.classList.toggle('is-done',passed&&i!==activeDot);
   }
  };

  const syncProgressVisuals=(jVal,stepHint=curStep,isWalk=walking,walkP=0,targetHint=destStep)=>{
   if(heroUi.current){
    const op=1-cl(jVal,0,0.08);
    heroUi.current.style.opacity=op.toFixed(3);
    heroUi.current.classList.toggle('is-off',op<0.08);
   }
   navRef.current?.classList.toggle('is-mob-off',jVal>0.06||stepHint>0);
   if(indRef.current){
    const inOp=ez(cl(jVal,0.28,0.34)),outOp=1-ez(cl(jVal,0.88,0.93));
    const showInd=(!isWalk&&stepHint>=1&&stepHint<=5)||(isWalk&&jVal>0.28&&jVal<0.93);
    indRef.current.style.opacity=(showInd?(isWalk?(inOp*outOp):1):0).toFixed(3);
    indRef.current.style.transform='translate3d(-50%,0,0)';
   }
   if(isWalk&&!reducedMotion&&formingCardIdx>=0){
    const c=cardRefs.current[formingCardIdx];
    if(c){
     const fp=cl(walkP,formWin[0],formWin[1]);
     c.style.setProperty('--p',fp.toFixed(4));
     c.classList.toggle('is-forming-active',fp>0.002);
     if(CARD_STYLES[formingCardIdx]==='glow-orbit'){
      const fu=ez(cl(fp,0.58,1.0));
      const ang=-0.92*Math.PI+fu*(ORBIT_REST_ANGLE+0.92*Math.PI);
      ptrState[formingCardIdx].orbitAngle=ang;
      writeSphere(formingCardIdx,ang);
     }
    }
   }
  };

  const startClosingCard=i=>{
   const c=cardRefs.current[i];if(!c)return;
   if(finishTimers[i]){clearTimeout(finishTimers[i]);finishTimers[i]=0;}
   resetCardPtr(i,true);
   c.classList.remove('is-forming','is-forming-active','is-finishing','is-settled','is-interactive','is-hovered','is-expanded');
   if(reducedMotion){
    if(closeTimers[i]){clearTimeout(closeTimers[i]);closeTimers[i]=0;}
    c.classList.remove('is-visible','is-closing');c.style.setProperty('--p','0');
   }else if(c.classList.contains('is-visible')&&!c.classList.contains('is-closing')){
    if(closeTimers[i]){clearTimeout(closeTimers[i]);closeTimers[i]=0;}
    c.classList.add('is-closing');
    closeTimers[i]=setTimeout(()=>{
     closeTimers[i]=0;
     if(formingCardIdx!==i&&finishingCardIdx!==i&&openCardIdx!==i){c.classList.remove('is-visible','is-closing');c.style.setProperty('--p','0');}
    },CLOSE_DURATION_MS);
   }
  };

  const syncWalkStartUi=(fromSt,targetSt,fromZ,toZ,jVal)=>{
   stopMotionRaf();destStep=targetSt;
   const nextForm=(!reducedMotion&&targetSt>=1&&targetSt<=5)?(targetSt-1):-1;
   formingCardIdx=nextForm;finishingCardIdx=-1;openCardIdx=-1;
   formWin=getFormWindow(fromSt,targetSt,fromZ,toZ);
   syncProgressVisuals(jVal,fromSt,true,0,targetSt);
   syncDots(fromSt,true,targetSt);
   for(let i=0;i<SERVICE_CARDS.length;i++){
    const c=cardRefs.current[i];if(!c)continue;
    if(i===nextForm){
     clearCardTimers(i);resetCardPtr(i,true);
     c.classList.remove('is-closing','is-finishing','is-settled','is-interactive','is-forming-active','is-hovered','is-expanded');
     c.style.setProperty('--p','0');c.classList.add('is-visible','is-forming');
     if(CARD_STYLES[i]==='glow-orbit')writeSphere(i,-0.92*Math.PI);
    }else startClosingCard(i);
   }
  };

  const syncArrivalUi=(stepIdx,jVal,instant=false)=>{
   destStep=stepIdx;formingCardIdx=-1;
   const nextCard=(stepIdx>=1&&stepIdx<=5)?(stepIdx-1):-1;
   syncProgressVisuals(jVal,stepIdx,false,1,stepIdx);
   syncDots(stepIdx,false,stepIdx);
   for(let i=0;i<SERVICE_CARDS.length;i++){
    const c=cardRefs.current[i];if(!c)continue;
    if(i===nextCard){
     clearCardTimers(i);
     const wasVis=c.classList.contains('is-visible')&&!c.classList.contains('is-closing');
     c.style.setProperty('--p','1');c.classList.remove('is-forming','is-forming-active','is-closing');
     if(CARD_STYLES[i]==='glow-orbit'){ptrState[i].orbitAngle=ORBIT_REST_ANGLE;writeSphere(i,ORBIT_REST_ANGLE);}
     if(reducedMotion||instant){
      c.classList.remove('is-finishing');c.classList.add('is-visible','is-settled','is-interactive');
      openCardIdx=i;finishingCardIdx=-1;ensureMotionRaf();
     }else{
      if(!wasVis)void c.offsetWidth;
      c.classList.remove('is-settled','is-interactive');c.classList.add('is-visible','is-finishing');
      finishingCardIdx=i;openCardIdx=-1;ensureMotionRaf();
      finishTimers[i]=setTimeout(()=>{
       finishTimers[i]=0;
       if(finishingCardIdx===i){c.classList.remove('is-finishing');c.classList.add('is-settled','is-interactive');finishingCardIdx=-1;openCardIdx=i;ensureMotionRaf();}
      },FINISH_DURATION_MS);
     }
    }else startClosingCard(i);
   }
   if(nextCard<0){openCardIdx=-1;finishingCardIdx=-1;stopMotionRaf();}
  };

  const engageLock=()=>{
   if(locked)return;
   locked=true;setLandingOrchLocked(true);
   gestureCtrl?.attach();
   scheduleHintRefresh();
  };
  const releaseLock=()=>{
   gestureCtrl?.detach();
   setLandingOrchLocked(false);
   locked=false;
   if(hintTimer){clearTimeout(hintTimer);hintTimer=0;}
   hideFallHint();
   hintRef.current?.classList.remove('show');exploreRef.current?.classList.remove('is-idle');
  };

  const performCutTo=(dest,goHome=false,stationTarget=null,playLanding=false)=>{
   const ctrl=sceneCtrlRef.current;
   if(!ctrl||cutting)return;
   clearCutTimers();gestureCtrl?.clearQueue();hideFallHint();
   cutting=true;walking=false;jumping=false;gliding=false;stopMotionRaf();
   hintRef.current?.classList.remove('show');exploreRef.current?.classList.remove('is-idle');
   if(!locked&&!goHome)engageLock();
   for(let i=0;i<SERVICE_CARDS.length;i++)startClosingCard(i);
   formingCardIdx=-1;finishingCardIdx=-1;openCardIdx=-1;ctrl.stopMotion();
   const wipeMs=reducedMotion?260:CUT_DURATION_MS,peakMs=Math.round(wipeMs*0.5);
   const wipeEl=cutWipeRef.current;
   if(wipeEl){wipeEl.style.setProperty('--cut-ms',`${wipeMs}ms`);wipeEl.classList.remove('is-active');void wipeEl.offsetWidth;wipeEl.classList.add('is-active');}
   cutTimer1=setTimeout(()=>{
    cutTimer1=0;
    if(stationTarget!==null){
     fallMode=true;fallStation=stationTarget;prevGlideFrom=stationTarget;lastHoldStation=-1;
     ctrl.jumpToStation(stationTarget,playLanding);
     return;
    }
    jumping=false;gliding=false;fallMode=false;lastFallF=0;lastFinalePh='none';
    fallStation=7;prevGlideFrom=7;lastHoldStation=-1;lastJumpMode='walk';
    if(srvLayer.current)srvLayer.current.style.opacity='1';
    if(jumpSkipRef.current){jumpSkipRef.current.style.opacity='0';jumpSkipRef.current.style.pointerEvents='none';}
    setFormKey(k=>k+1);
    resetScrollOrchestrator();
    ctrl.resetToStart();
    for(let i=0;i<SERVICE_CARDS.length;i++){
     clearCardTimers(i);resetCardPtr(i,true);
     const c=cardRefs.current[i];
     if(c){c.classList.remove('is-visible','is-closing','is-forming','is-forming-active','is-finishing','is-settled','is-interactive','is-hovered','is-expanded');c.style.setProperty('--p','0');}
    }
    syncDots(0,false,0);
    if(goHome){releaseLock();homeCbRef.current&&homeCbRef.current();}
   },peakMs);
   cutTimer2=setTimeout(()=>{
    cutTimer2=0;wipeEl&&wipeEl.classList.remove('is-active');cutting=false;
    if(goHome||stationTarget!==null){
     if(stationTarget!==null&&stationTarget<11){lastHoldStation=stationTarget;scheduleFallHint(true);}
     return;
    }
    if(dest>=1){walking=true;ctrl.goToStep(dest,dest>=2?CUT_WALK_SPEED_MULT:1);}
    else{arriveTime=performance.now();scheduleHintRefresh();gestureCtrl?.onArrival();}
   },wipeMs);
  };

  // Strict single beat gate — every forward transition must pass an allowed caller!
  const advance=(stepIdx,caller,opts={})=>{
   const dest=Math.max(0,Math.min(FALL_LAST_STEP,Math.round(stepIdx)));
   if(!assertAdvanceCaller(caller,stepToBeat(dest)))return;
   const ctrl=sceneCtrlRef.current;
   if(!ctrl||cutting)return;
   if(dest>=FALL_FIRST_STEP){
    if(!locked&&activeRef.current)engageLock();
    if(fallMode&&lastJumpMode==='glide'&&!gliding&&dest>fallStation){
     hideFallHint();gliding=true;prevGlideFrom=fallStation;
     ctrl.glideToStation(dest,dest-fallStation>1||dest===11);
     return;
    }
    if(fallMode&&lastJumpMode==='glide'&&dest===fallStation)return;
    performCutTo(dest,false,dest,Boolean(opts.playLanding||dest===11));
    return;
   }
   const curSt=ctrl.getState();
   const destZ=getStopState(dest).z;
   const isBackward=fallMode||jumping||dest<curStep||destZ>curSt.mz+1e-4||(walking&&dest<destStep);
   if(isBackward){performCutTo(dest,false,null);return;}
   if((dest===curStep&&!walking)||(walking&&dest===destStep))return;
   if(!locked&&activeRef.current)engageLock();
   walking=true;
   hintRef.current?.classList.remove('show');exploreRef.current?.classList.remove('is-idle');
   ctrl.goToStep(dest,1);
  };

  const requestHome=(caller='nav')=>{
   if(!assertAdvanceCaller(caller,BEATS.HERO_HANDOFF))return;
   const ctrl=sceneCtrlRef.current;
   if(!ctrl||cutting){releaseLock();homeCbRef.current&&homeCbRef.current();return;}
   const st=ctrl.getState();
   if(fallMode||jumping||st.step>0||walking){performCutTo(0,true,null);return;}
   releaseLock();
   homeCbRef.current&&homeCbRef.current();
  };

  function handleDirection(dir,caller='gesture'){
   if(cutting||jumping||!activeRef.current)return;
   const ctrl=sceneCtrlRef.current;if(!ctrl)return;
   if(fallMode){
    if(lastJumpMode==='landing'||lastJumpMode==='rest'||lastFinalePh!=='none')return;
    if(dir<0)return;
    if(gliding)return;
    hideFallHint();
    const nextSt=Math.min(FALL_LAST_STEP,fallStation+1);
    if(nextSt>fallStation)advance(nextSt,caller);
    return;
   }
   if(dir<0&&curStep===0){
    requestHome(caller);
    return;
   }
   const next=Math.max(0,Math.min(STAGE1_MAX_STEP,curStep+dir));
   if(next!==curStep)advance(next,caller);
  }

  gestureCtrl=createGestureController({
   onIntent:(dir,meta)=>handleDirection(dir,meta?.queued?'queue':'gesture'),
   isBusy:()=>walking||jumping||gliding||cutting||(lastJumpMode==='landing'),
   canAllowEvent:(e,kind)=>{
    if(!locked||!activeRef.current||window.__adminOpen)return false;
    if(kind==='wheel'||kind==='touch'){
     if(fallMode&&e.target&&e.target.closest){
      if(e.target.closest('.reg-modal')||e.target.closest('.fp-content'))return false;
     }
    }
    return true;
   }
  });

  const skipJump=()=>{
   if(!jumping)return;
   if(!assertAdvanceCaller('skip',BEATS.STATION_ABOUT))return;
   sceneCtrlRef.current?.skipJump();
  };

  stepApiRef.current={requestStep:advance,requestHome,releaseLock,engageLock,skipJump};

  const syncPause=()=>{
   const ctrl=sceneCtrlRef.current;
   if(ctrl)ctrl.setPaused(!activeRef.current||document.hidden);
  };

  const initScene=()=>{
   if(disposeTimerRef.current){clearTimeout(disposeTimerRef.current);disposeTimerRef.current=0;}
   if(sceneCtrlRef.current)return;
   setErr('');
   const s=createPortalScene(host,{
    getRegRect:()=>{
     const m=fallRegModalRef.current;
     if(!m)return null;
     const r=m.getBoundingClientRect();
     return r.width>10&&r.height>10?r:null;
    },
    onProgress:p=>setPct(p),
    onReady:()=>{
     sceneReady=true;setReady(true);
     if(activeRef.current)engageLock();
     scheduleHintRefresh();
    },
    onError:e=>setErr(e?.message||'Failed to load 3D scene assets'),
    onUpdate:(jVal,_spd,_ww,walkP,targetSt,isWalk)=>syncProgressVisuals(jVal,curStep,isWalk,walkP,targetSt),
    onFallUpdate:applyFallVisuals,
    onStepChange:info=>{
     if(cutting&&!info.arrived)return;
     curStep=info.step;walking=info.walking;
     if(cutting){syncProgressVisuals(info.j,curStep,false,0,curStep);syncDots(curStep,false,curStep);return;}
     if(walking){
      syncWalkStartUi(info.fromStep??curStep,info.targetStep??curStep,info.fromZ??0,info.toZ??0,info.j);
     }else if(info.arrived){
      if(info.step<FALL_FIRST_STEP)syncArrivalUi(curStep,info.j,directStepParam&&!sceneReady);
      arriveTime=performance.now();
      scheduleHintRefresh();
      gestureCtrl?.onArrival();
     }else{
      syncProgressVisuals(info.j,curStep,false,1,curStep);syncDots(curStep,false,curStep);
     }
    },
    onJourneyEnd:info=>{
     if(el){el.dataset.journeyEnded=info.ended?'1':'0';el.dataset.journeyEndProgress=info.progress.toFixed(3);}
     endCbRef.current&&endCbRef.current(info);
    }
   });
   sceneCtrlRef.current=s;
   const initSt=s.getState();
   curStep=initSt.step;destStep=initSt.targetStep;
   if(curStep<FALL_FIRST_STEP)syncArrivalUi(curStep,initSt.j,true);
   syncPause();
  };

  initFnRef.current={
   activate:()=>{
    initScene();
    syncPause();
    if(sceneReady)engageLock();
   },
   deactivate:()=>{
    stopMotionRaf();releaseLock();
    const ctrl=sceneCtrlRef.current;
    if(ctrl)ctrl.setPaused(true);
    if(ctrl&&!disposeTimerRef.current){
     disposeTimerRef.current=setTimeout(()=>{
      disposeTimerRef.current=0;
      if(!activeRef.current&&sceneCtrlRef.current){
       sceneCtrlRef.current.dispose();sceneCtrlRef.current=null;sceneReady=false;setReady(false);setPct(0);
      }
     },1400);
    }
   }
  };

  if(typeof window!=='undefined'){
   window.__journeyDebug={
    step:()=>fallMode?(lastJumpMode==='landing'||lastJumpMode==='rest'?11:fallStation):(jumping?6:curStep),
    destStep:()=>destStep,walking:()=>walking,jumping:()=>jumping,gliding:()=>gliding,
    cutting:()=>cutting,locked:()=>locked,
    fallMode:()=>fallMode,
    fallF:()=>Number(lastFallF.toFixed(4)),
    finalePhase:()=>lastFinalePh,
    setFall:f=>sceneCtrlRef.current?.setFall(f,f>=0.98),
    triggerFinale:()=>sceneCtrlRef.current?.triggerFinale(),
    skipJump,
    advance,
    disposed:()=>sceneCtrlRef.current===null,
    formingCard:()=>formingCardIdx>=0?formingCardIdx+1:0,
    finishingCard:()=>finishingCardIdx>=0?finishingCardIdx+1:0,
    openCard:()=>openCardIdx>=0?openCardIdx+1:0,
    cardStyle:idx=>CARD_STYLES[idx-1]||null,
    reverseWalkCount:()=>window.__portalDebug?.reverseWalkCount?.()??0,
    cutCount:()=>window.__portalDebug?.cutCount?.()??0,
    cardP:idx=>{const c=cardRefs.current[idx-1];return c?Number(c.style.getPropertyValue('--p')||0):0;},
    cardVars:idx=>{
     const c=cardRefs.current[idx-1],e=enqRefs.current[idx-1],sp=sphereRefs.current[idx-1];if(!c)return null;
     return{rx:c.style.getPropertyValue('--rx'),ry:c.style.getPropertyValue('--ry'),px:c.style.getPropertyValue('--px'),py:c.style.getPropertyValue('--py'),apx:c.style.getPropertyValue('--art-px'),ex:e?.style.getPropertyValue('--ex')||'',ey:e?.style.getPropertyValue('--ey')||'',orbX:sp?.style.getPropertyValue('--orb-x')||'',orbY:sp?.style.getPropertyValue('--orb-y')||'',hovered:c.classList.contains('is-hovered'),expanded:c.classList.contains('is-expanded')};
    },
    hintShown:()=>Boolean(exploreRef.current?.classList.contains('is-idle')||hintRef.current?.classList.contains('show')||fallHintRef.current?.classList.contains('is-show')),
    goToStep:(idx,opts)=>advance(idx,'debug',opts)
   };
  }

  addEventListener('visibilitychange',syncPause);
  if(activeRef.current)initFnRef.current.activate();

  return()=>{
   stopMotionRaf();clearCutTimers();clearFallHintTimer();
   if(disposeTimerRef.current){clearTimeout(disposeTimerRef.current);disposeTimerRef.current=0;}
   for(let i=0;i<SERVICE_CARDS.length;i++){clearCardTimers(i);if(ripTimers[i]){clearTimeout(ripTimers[i]);ripTimers[i]=0;}}
   releaseLock();
   removeEventListener('visibilitychange',syncPause);
   if(sceneCtrlRef.current){sceneCtrlRef.current.dispose();sceneCtrlRef.current=null;}
  };
 },[]);

 useEffect(()=>{
  if(active)initFnRef.current?.activate();
  else initFnRef.current?.deactivate();
 },[active]);

 const handleNavJump=(e,targetStep,fallbackId)=>{
  const api=stepApiRef.current;if(!api)return;
  e.preventDefault();
  if(fallbackId==='top'){api.requestHome('nav');return;}
  api.requestStep(targetStep,'nav');
 };

 const entered=ready&&active&&fontsReady;
 const reduced=typeof window!=='undefined'&&matchMedia('(prefers-reduced-motion: reduce)').matches;

 useEffect(()=>{
  if(!entered)return;
  if(reduced||hasPreviewT){setCounts([5,2,4]);if(!hasPreviewT)setActiveStep(0);return;}
  const start=performance.now();let raf=0;
  const tick=now=>{
   const elapsed=Math.max(0,now-start),cu=Math.min(1,elapsed/1100),ease=1-Math.pow(1-cu,3);
   setCounts([Math.round(5*ease),Math.round(2*ease),Math.round(4*ease)]);
   setActiveStep(elapsed<8600?Math.min(3,Math.floor(elapsed/2000)):Math.floor(((elapsed-8600)/2200)%4));
   raf=requestAnimationFrame(tick);
  };
  raf=requestAnimationFrame(tick);return()=>cancelAnimationFrame(raf);
 },[entered,reduced,hasPreviewT]);

 const shownStep=hoverStep>=0?hoverStep:activeStep;
 const stepTheme=STEPS[shownStep];

 return(
  <section ref={wrap} className={`landing${active?' is-active':''}`} id="about">
   <div ref={canvasHost} className="landing-canvas"/>

   <div className={`landing-ui${entered?' is-entered':''}${fontsReady?' is-fonts-ready':''}`}>
    <header ref={navRef} className="ui-nav ui-anim" style={{'--d':'0s'}}>
     <a href="#top" className="ui-brand" aria-label="KRAVE NET Home" onClick={e=>handleNavJump(e,0,'top')}>
      <KraveLogoSvg className="ui-logo"/>
     </a>
     <nav className="ui-links glass-pill" aria-label="Primary">
      <a href="#top" onClick={e=>handleNavJump(e,0,'top')}>Home</a>
      <a href="#about" onClick={e=>handleNavJump(e,7,'about')}>About</a>
      <a href="#services" onClick={e=>handleNavJump(e,1,'services')}>Services</a>
      <a href="#process" onClick={e=>handleNavJump(e,8,'process')}>Process</a>
      <a href="#efficiency" onClick={e=>handleNavJump(e,9,'efficiency')}>Efficiency</a>
      <a href="#contact" onClick={e=>handleNavJump(e,10,'contact')}>Contact</a>
      <a href="#services" className="ui-search" aria-label="Explore Services" onClick={e=>handleNavJump(e,1,'services')}>
       <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><circle cx="11" cy="11" r="8"/><line x1="21" y1="21" x2="16.65" y2="16.65"/></svg>
      </a>
     </nav>
     <div className="ui-actions">
      <a href={SITE_CONTACTS.whatsapp.href} target="_blank" rel="noopener noreferrer" className="ui-wa">WhatsApp</a>
      <a href="#register" className="ui-hire" onClick={e=>handleNavJump(e,11,'contact')}>Hire Us</a>
      <button type="button" className="ui-admin-btn" aria-label="Admin login" title="Admin Login" onClick={onOpenAdmin}>
       <AdminShieldIcon size={16}/>
      </button>
     </div>
    </header>

    <div ref={heroUi} className="landing-hero">
     <div className="ui-badge glass-pill ui-anim" style={{'--d':'.1s'}}>
      <span className="ui-badge-dot" aria-hidden="true"/>{LANDING_HERO_COPY.badge}
     </div>
     <h1 className="ui-headline ui-anim" style={{'--d':'.2s'}}>
      <span>{LANDING_HERO_COPY.line1}</span>
      <span>{LANDING_HERO_COPY.line2}<span className="ui-grad">{LANDING_HERO_COPY.gradWord}</span></span>
     </h1>
     <p className="ui-copy ui-anim" style={{'--d':'.32s'}}>{LANDING_HERO_COPY.copy}</p>
     <p className="ui-copy-extra ui-anim" style={{'--d':'.36s'}}>{LANDING_HERO_COPY.extra}</p>
     <div className="ui-tags ui-anim" style={{'--d':'.39s'}}>{LANDING_HERO_COPY.tags}</div>
     <div className="ui-cta-row ui-anim" style={{'--d':'.42s'}}>
      <a href="#contact" className="ui-btn-main glass-pill" onClick={e=>handleNavJump(e,11,'contact')}>
       <span className="ui-btn-label">Start Your Project</span>
       <span className="ui-btn-arrow" aria-hidden="true">→</span>
      </a>
      <a href="#services" className="ui-btn-sub" onClick={e=>handleNavJump(e,1,'services')}>View Services</a>
     </div>

     <aside className="ui-stats glass-card ui-anim" style={{'--d':'.46s'}} aria-label="Highlights">
      <div className="ui-stat-block">
       <div className="ui-stat-icon" aria-hidden="true"><svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6"><polygon points="12 2 2 7 12 12 22 7 12 2"/><polyline points="2 17 12 22 22 17"/><polyline points="2 12 12 17 22 12"/></svg></div>
       <div className="ui-stat-num">{counts[0]}</div>
       <div className="ui-stat-lbl">Core Services</div>
      </div>
      <div className="ui-stat-block">
       <div className="ui-stat-icon" aria-hidden="true"><svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6"><rect x="5" y="2" width="14" height="20" rx="2"/><line x1="12" y1="18" x2="12.01" y2="18"/></svg></div>
       <div className="ui-stat-num">{counts[1]}</div>
       <div className="ui-stat-lbl">Mobile Platforms</div>
       <div className="ui-stat-sub">Android &amp; iOS</div>
      </div>
      <div className="ui-stat-block">
       <div className="ui-stat-icon" aria-hidden="true"><svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6"><circle cx="6" cy="6" r="3"/><circle cx="18" cy="18" r="3"/><path d="M8.59 7.41L15.42 16.59"/><circle cx="18" cy="6" r="3"/><path d="M8.59 6H15"/></svg></div>
       <div className="ui-stat-num">{counts[2]}</div>
       <div className="ui-stat-lbl">Step Process</div>
      </div>
     </aside>

     <svg className="ui-sparkle ui-anim" style={{'--d':'.55s'}} width="22" height="22" viewBox="0 0 24 24" fill="none" aria-hidden="true">
      <path d="M12 2L14.2 9.8L22 12L14.2 14.2L12 22L9.8 14.2L2 12L9.8 9.8L12 2Z" fill="rgba(220,235,255,0.82)"/>
     </svg>

     <div className="ui-process-wrap ui-anim" id="process" style={{'--d':'.58s','--beam-x':`${shownStep*25}%`,'--beam-col':stepTheme.color,'--beam-glow':stepTheme.glow}}>
      <div className="ui-process glass-card">
       <div className="ui-beam" aria-hidden="true"/>
       {STEPS.map((st,i)=>(
        <div key={st.num} className={`ui-step${i===shownStep?' is-active':''}`} style={{'--st-col':st.color,'--st-glow':st.glow}} onMouseEnter={()=>setHoverStep(i)} onMouseLeave={()=>setHoverStep(-1)}>
         <div className="ui-step-ico"><StepIcon idx={i}/></div>
         <div className="ui-step-body"><h3>{st.title}</h3><p>{st.desc}</p></div>
         <span className="ui-step-num">{st.num}</span>
        </div>
       ))}
      </div>
      <div ref={exploreRef} className="ui-explore" aria-hidden="true">SCROLL TO EXPLORE <span>↓</span></div>
     </div>
    </div>

    <div ref={srvLayer} className="srv-layer" id="services" aria-label="Our Services" style={{'--finish-ms':`${FINISH_DURATION_MS}ms`,'--close-ms':`${CLOSE_DURATION_MS}ms`,'--c2-rest':`${CARD2_REST_ROT_DEG}deg`,'--c2-form':`${CARD2_FORM_ROT_DEG}deg`,'--c5-exp-h':`${Math.round(CARD5_EXPAND_PCT*4.34)}px`}}>
     <div ref={indRef} className="srv-indicator">
      <span className="srv-ind-lbl">OUR SERVICES</span>
      <div className="srv-dots" role="tablist" aria-label="Service steps">
       {SERVICE_CARDS.map((card,i)=>(
        <button key={card.id} type="button" ref={el=>{dotRefs.current[i]=el;}} className="srv-dot" aria-label={`Jump to service ${i+1}: ${card.title}`} onClick={()=>stepApiRef.current?.requestStep(i+1,'pill')}/>
       ))}
      </div>
     </div>

     {SERVICE_CARDS.map((card,i)=>{
      const style=CARD_STYLES[i]||'glow-orbit';
      const waHref=`https://wa.me/${SITE_CONTACTS.whatsapp.number}?text=${encodeURIComponent(`Hello KRAVE NET, I'd like to enquire about ${card.title}.`)}`;
      const uid=`${i}`;
      const words=card.title.split(' ');
      const sideSign=card.side==='right'?-1:1;
      const showGhost=style==='glow-orbit'||style==='tilt'||style==='layers';
      const showCircBtn=style==='tilt'||style==='expand';
      return(
       <article key={card.id} ref={el=>{cardRefs.current[i]=el;}} tabIndex={style==='expand'?0:undefined} className={`srv-card srv-${card.side} srv-s-${style}`} onPointerMove={e=>ptrApiRef.current?.onCardMove(i,e)} onPointerLeave={()=>ptrApiRef.current?.onCardLeave(i)} onClick={style==='expand'?e=>ptrApiRef.current?.onCardClick(i,e):undefined}>
        <div className="srv-streaks" aria-hidden="true">
         {STREAKS.map((st,si)=>(<span key={si} className={`srv-st${st.mobHide?' is-desk-only':''}`} style={{left:st.x,top:st.y,width:st.len,'--sx':`calc(${sideSign} * ${st.d})`,'--sy':st.yd,'--msx':st.mx,'--msy':st.my,'--s0':st.s0,'--sd':st.sd,'--col':st.col}}/>))}
        </div>
        <div className="srv-exit-particles" aria-hidden="true">
         {EXIT_PARTICLES.map((pt,pi)=>(<span key={pi} className="srv-ep" style={{left:pt.x,top:pt.y,width:pt.sz,height:pt.sz,'--ex-dx':`calc(${-sideSign} * ${pt.d})`,'--ex-dy':pt.yd,'--ex-del':pt.del,'--ex-col':pt.col}}/>))}
        </div>
        <div className="srv-gold-line" aria-hidden="true"/>
        <div className="srv-reveal-shell">
         <div className="srv-tilt-wrap">
          {style==='glow-orbit'&&(
           <>
            <svg className="srv-orbit-svg srv-orbit-back" viewBox="0 0 560 480" preserveAspectRatio="none" aria-hidden="true">
             <defs><linearGradient id={`orbGBack-${uid}`} x1="0%" y1="60%" x2="100%" y2="20%"><stop offset="0%" stopColor="#ff74f0"/><stop offset="48%" stopColor="#9d6eff"/><stop offset="100%" stopColor="#58dbff"/></linearGradient></defs>
             <g transform="rotate(-22 280 240)"><path className="srv-orb-path" pathLength="1000" d="M 20 240 A 260 84 0 0 1 540 240" fill="none" stroke={`url(#orbGBack-${uid})`} strokeWidth="2.8" strokeLinecap="round"/></g>
            </svg>
            <div ref={el=>{sphereRefs.current[i]=el;}} className="srv-orbit-sph-wrap" aria-hidden="true"><div className="srv-orbit-sphere"/></div>
            <svg className="srv-orbit-svg srv-orbit-front" viewBox="0 0 560 480" preserveAspectRatio="none" aria-hidden="true">
             <defs>
              <linearGradient id={`orbGFront-${uid}`} x1="0%" y1="40%" x2="100%" y2="80%"><stop offset="0%" stopColor="#ff88f4"/><stop offset="32%" stopColor="#ffd8ff"/><stop offset="68%" stopColor="#a672ff"/><stop offset="100%" stopColor="#6ce6ff"/></linearGradient>
              <filter id={`orbBlur-${uid}`} x="-20%" y="-40%" width="140%" height="180%"><feGaussianBlur stdDeviation="4.2"/></filter>
             </defs>
             <g transform="rotate(-22 280 240)">
              <path className="srv-orb-path srv-orb-glow" pathLength="1000" d="M 540 240 A 260 84 0 0 1 20 240" fill="none" stroke={`url(#orbGFront-${uid})`} strokeWidth="9" strokeLinecap="round" filter={`url(#orbBlur-${uid})`} opacity="0.65"/>
              <path className="srv-orb-path" pathLength="1000" d="M 540 240 A 260 84 0 0 1 20 240" fill="none" stroke={`url(#orbGFront-${uid})`} strokeWidth="2.8" strokeLinecap="round"/>
             </g>
            </svg>
           </>
          )}
          {style==='layers'&&(
           <div className="srv-layers-stack" aria-hidden="true">
            <div className="srv-layer-sheet srv-ls-3"/><div className="srv-layer-sheet srv-ls-2"/><div className="srv-layer-sheet srv-ls-1"/>
           </div>
          )}
          <div className="srv-card-inner">
           <div className="srv-glass-fill" aria-hidden="true"><div className="srv-noise"/><div className="srv-edge-glow"/><div className="srv-spec"/><div className="srv-sheen"/></div>
           {style==='split'&&(
            <>
             <div className="srv-split-art" aria-hidden="true"><CrystalCityArt uid={uid}/></div>
             <svg className="srv-split-seam" viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true">
              <line className="srv-seam-glow" x1="74" y1="0" x2="54" y2="100" stroke="#7fe4ff" strokeWidth="2.4" vectorEffect="non-scaling-stroke"/>
              <line className="srv-seam-core" x1="74" y1="0" x2="54" y2="100" stroke="#ffffff" strokeWidth="1.2" vectorEffect="non-scaling-stroke"/>
             </svg>
             <svg className="srv-split-seam-mob" viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true">
              <line x1="72" y1="0" x2="56" y2="100" stroke="#9cf2ff" strokeWidth="1.8" vectorEffect="non-scaling-stroke"/>
             </svg>
            </>
           )}
           {style==='expand'?(
            <div className="srv-exp-grid">
             <div className="srv-exp-art" aria-hidden="true"><CloudBuildingArt uid={uid}/><div className="srv-exp-shimmer"/></div>
             <div className="srv-content srv-content-exp">
              <div className="srv-exp-meta"><div className="srv-ico srv-ico-sm" aria-hidden="true"><ServiceIcon type={card.icon} uid={uid}/></div><div className="srv-kicker">OUR SERVICES</div></div>
              <h2 className="srv-title">{words.map((w,wi)=>(<Fragment key={wi}><span className="srv-word" style={{'--wi':wi}}>{w}</span>{wi<words.length-1?' ':''}</Fragment>))}</h2>
              <p className="srv-desc">{card.desc}</p>
              <div className="srv-action-row">
               <a ref={el=>{enqRefs.current[i]=el;}} href={waHref} target="_blank" rel="noopener noreferrer" className="srv-enquire" onPointerDown={e=>ptrApiRef.current?.onEnqDown(i,e)}><span className="srv-enq-rip" aria-hidden="true"/><span className="srv-enq-txt">ENQUIRE</span><ArrowSvg/></a>
               <a href={waHref} target="_blank" rel="noopener noreferrer" className="srv-circ-btn" aria-label={`Enquire about ${card.title}`}><ArrowSvg cls="srv-circ-arr"/></a>
              </div>
             </div>
            </div>
           ):(
            <div className="srv-content">
             {showGhost&&<div className="srv-ghost-num" aria-hidden="true">{card.num}</div>}
             <div className="srv-ico" aria-hidden="true"><ServiceIcon type={card.icon} uid={uid}/></div>
             <div className="srv-kicker">OUR SERVICES</div>
             <h2 className="srv-title">{words.map((w,wi)=>(<Fragment key={wi}><span className="srv-word" style={{'--wi':wi}}>{w}</span>{wi<words.length-1?' ':''}</Fragment>))}</h2>
             <p className="srv-desc">{card.desc}</p>
             <div className="srv-action-row">
              <a ref={el=>{enqRefs.current[i]=el;}} href={waHref} target="_blank" rel="noopener noreferrer" className="srv-enquire" onPointerDown={e=>ptrApiRef.current?.onEnqDown(i,e)}><span className="srv-enq-rip" aria-hidden="true"/><span className="srv-enq-txt">ENQUIRE</span><ArrowSvg/></a>
              {showCircBtn&&<a href={waHref} target="_blank" rel="noopener noreferrer" className="srv-circ-btn" aria-label={`Enquire about ${card.title}`}><ArrowSvg cls="srv-circ-arr"/></a>}
             </div>
            </div>
           )}
          </div>
          {style==='layers'&&<a href={waHref} target="_blank" rel="noopener noreferrer" className="srv-capsule-btn" aria-label={`Enquire about ${card.title}`}><ArrowSvg cls="srv-cap-arr"/></a>}
         </div>
        </div>
       </article>
      );
     })}
     <div ref={hintRef} className="journey-hint" aria-hidden="true">Scroll</div>
    </div>
   </div>

   <button ref={jumpSkipRef} type="button" className="jump-skip-btn" aria-label="Skip jump sequence" onClick={()=>stepApiRef.current?.skipJump()}>
    SKIP ▸
   </button>

   <FallPanels
    active={fallUiActive}
    reduced={reduced}
    layerRef={fallLayerRef}
    indRef={fallIndRef}
    dotRefs={fallDotRefs}
    hintRef={fallHintRef}
    aboutRef={fallAboutRef}
    processRef={fallProcRef}
    procStepRefs={fallProcStepRefs}
    effRef={fallEffRef}
    contactRef={fallContactRef}
    regWrapRef={fallRegWrapRef}
    regModalRef={fallRegModalRef}
    onJumpStation={st=>stepApiRef.current?.requestStep(st,'pill')}
    onBackToStart={()=>stepApiRef.current?.requestHome('nav')}
    formKey={formKey}
   />

   <div ref={cutWipeRef} className="cut-wipe" aria-hidden="true"/>

   <div className={`landing-loader${ready?' is-ready':''}${(q&&(q.has('step')||q.has('fall'))&&ready)?' is-instant':''}`}>
    {err?(<p className="landing-err">{err}</p>):(<><span className="landing-load-txt">Loading sunset portal... {pct}%</span><div className="landing-load-bar"><i style={{width:`${pct}%`}}/></div></>)}
   </div>
  </section>
 );
}
