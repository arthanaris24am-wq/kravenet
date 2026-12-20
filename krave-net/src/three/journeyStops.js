import {cl,lp} from './util.js';

export const STRIDE_DIST=1.6896;
export const INITIAL_Z=-1.68;

// Tunable constants: walking speed/ease, cut reset speed, card timing & misty path end z
export const WALK_SPEED_MPS=2.0;
export const WALK_EASE_SEC=0.5;
export const CUT_WALK_SPEED_MULT=2.2;
export const CUT_DURATION_MS=540;
export const JOURNEY_END_J=0.92;
export const FORM_WINDOW_STEP1=[0.64,1.0];
export const FORM_WINDOW_DEFAULT=[0.05,1.0];
export const FINISH_DURATION_MS=600;
export const CLOSE_DURATION_MS=250;
export const PATH_END_Z=-73.40;
export const PATH_EDGE_Z=PATH_END_Z; // alias for compatibility

// Tunable Stage 2 station indices during the station-by-station parachute glide
export const FALL_STATION_WINDOWS={
 about:[0.0,0.0],
 process:[0.25,0.25],
 efficiency:[0.50,0.50],
 contact:[0.75,0.75],
 register:[1.00,1.00]
};

// Discrete journey steps: 0=Landing, 1..5=Service Cards 01..05, 6=Tower jump & parachute cinematic,
// 7..10=Parachute glide stations (wait for user scroll), 11=Landing on giant form & centered Register modal
export const STEP_STOPS=[
 {step:0,id:'landing',j:0.000},
 {step:1,id:'web-pages',j:0.385},
 {step:2,id:'software-solutions',j:0.501},
 {step:3,id:'billing-softwares',j:0.617},
 {step:4,id:'ecommerce-websites',j:0.733},
 {step:5,id:'mobile-apps',j:0.849},
 {step:6,id:'tower-jump',j:0.953,fall:0.00},
 {step:7,id:'about-us',j:0.953,fall:0.00},
 {step:8,id:'process',j:0.953,fall:0.25},
 {step:9,id:'efficiency',j:0.953,fall:0.50},
 {step:10,id:'contact',j:0.953,fall:0.75},
 {step:11,id:'register',j:0.953,fall:1.00}
];

export const STAGE1_MAX_STEP=6;
export const FALL_FIRST_STEP=7;
export const FALL_LAST_STEP=11;

export const SERVICE_CARDS=[
 {
  id:'web-pages',
  step:1,
  num:'01',
  side:'right',
  title:'Web Pages',
  desc:'Fast, modern websites that present your business well.',
  icon:'code',
  start:0.330,
  end:0.440
 },
 {
  id:'software-solutions',
  step:2,
  num:'02',
  side:'left',
  title:'Software Solution',
  desc:'Custom software built around the way you work.',
  icon:'chip',
  start:0.446,
  end:0.556
 },
 {
  id:'billing-softwares',
  step:3,
  num:'03',
  side:'right',
  title:'Billing Softwares',
  desc:'Simple invoicing and billing for your business.',
  icon:'receipt',
  start:0.562,
  end:0.672
 },
 {
  id:'ecommerce-websites',
  step:4,
  num:'04',
  side:'left',
  title:'E-Commerce Websites',
  desc:'Online stores where customers can browse and order.',
  icon:'bag',
  start:0.678,
  end:0.788
 },
 {
  id:'mobile-apps',
  step:5,
  num:'05',
  side:'right',
  title:'Android or IOS Applications',
  desc:'Mobile apps for your customers and your team.',
  icon:'phone',
  start:0.794,
  end:0.904
 }
];

const PORTAL_EXIT_Z=-7.70;
const PORTAL_EXIT_SLOPE=52.3333;
const CLOUD_JOIN_J=0.32;
const CLOUD_JOIN_Z=-12.60;
const CLOUD_CRUISE_SLOPE=96.09; // meters per j across linear cloud walk (up to j=0.953 => -73.43m, misty end)
const CLOUD_MAX_J=0.953;
const CLOUD_END_Z=CLOUD_JOIN_Z-CLOUD_CRUISE_SLOPE*(CLOUD_MAX_J-CLOUD_JOIN_J); // -73.43m

export function getFormWindow(fromStep,destStep,fromZ,toZ){
 if(destStep===1&&fromStep===0)return FORM_WINDOW_STEP1;
 if(fromStep===0&&destStep>=2&&destStep<=5&&Math.abs(toZ-fromZ)>1e-4){
  const pCloud=cl((CLOUD_JOIN_Z-fromZ)/(toZ-fromZ),0,1);
  return[Math.max(FORM_WINDOW_DEFAULT[0],pCloud),1.0];
 }
 return FORM_WINDOW_DEFAULT;
}

function hermiteSmooth(t,m0,m1){
 const t2=t*t,t3=t2*t;
 return m0*t+(3-2*m0-m1)*t2+(m0+m1-2)*t3;
}

// Strictly monotonic mapping j [0..0.94] -> mz [-1.68..-72.18]
export function evaluateWalkZ(j){
 if(j<=0)return INITIAL_Z;
 if(j<=0.08){
  const u=cl(j,0.03,0.08);
  return INITIAL_Z-0.28*u*u;
 }
 if(j<=0.20)return lp(-1.96,-4.56,cl(j,0.08,0.20));
 if(j<=0.26)return lp(-4.56,PORTAL_EXIT_Z,cl(j,0.20,0.26));
 if(j<=CLOUD_JOIN_J){
  const span=CLOUD_JOIN_J-0.26;
  const dist=PORTAL_EXIT_Z-CLOUD_JOIN_Z;
  const m0=(PORTAL_EXIT_SLOPE*span)/dist;
  const m1=(CLOUD_CRUISE_SLOPE*span)/dist;
  return lp(PORTAL_EXIT_Z,CLOUD_JOIN_Z,hermiteSmooth(cl((j-0.26)/span,0,1),m0,m1));
 }
 if(j<=CLOUD_MAX_J){
  return CLOUD_JOIN_Z-CLOUD_CRUISE_SLOPE*(j-CLOUD_JOIN_J);
 }
 return CLOUD_END_Z;
}

// Notice: at step 0 (j=0), u is 0 for j<=0.03. To make portal start crisp on step 0->1,
// start inverting smoothly from j=0.025 (or monotonic linear blend over 0..0.03 so j(z) stays exact!).
export function evaluateMonotonicZ(j){
 if(j<=0)return INITIAL_Z;
 if(j<=0.08){
  const f=cl(j/0.08,0,1);
  return INITIAL_Z-0.28*(0.15*f+0.85*f*f);
 }
 return evaluateWalkZ(j);
}

// Exact inverse z -> j so constant ground speed drives scene/camera/clouds in lockstep
export function jFromWalkZ(z){
 if(z>=INITIAL_Z)return 0;
 if(z<=CLOUD_END_Z)return CLOUD_MAX_J;
 if(z<=CLOUD_JOIN_Z)return CLOUD_JOIN_J+(CLOUD_JOIN_Z-z)/CLOUD_CRUISE_SLOPE;
 let lo=0,hi=CLOUD_JOIN_J;
 for(let i=0;i<22;i++){
  const mid=(lo+hi)*0.5;
  if(evaluateMonotonicZ(mid)>z)lo=mid;else hi=mid;
 }
 return (lo+hi)*0.5;
}

export function getStopState(stepIdx){
 const idx=Math.max(0,Math.min(STEP_STOPS.length-1,Math.round(stepIdx)));
 const stop=STEP_STOPS[idx];
 return{step:idx,j:stop.j,z:evaluateMonotonicZ(stop.j)};
}

// Trapezoidal ground-speed profile (forward only):
// 0.5s smooth cosine ease-in -> pure constant speed (speedMps) -> 0.5s smooth cosine ease-out (or no ease-out when noEaseOut=true)
export function computeStepWalkPlan(fromZ,toZ,speedMps=WALK_SPEED_MPS,easeSec=WALK_EASE_SEC,reduced=false,noEaseOut=false){
 const dist=Math.abs(toZ-fromZ);
 if(dist<1e-4)return{fromZ,toZ,dist:0,duration:0,easeIn:0,easeOut:0,speed:0,reduced,noEaseOut};
 if(reduced){
  const duration=Math.max(0.25,Math.min(0.6,dist/Math.max(1,speedMps*5)));
  return{fromZ,toZ,dist,duration,easeIn:duration*0.5,easeOut:noEaseOut?0:duration*0.5,speed:dist/duration,reduced:true,noEaseOut};
 }
 const easeIn=Math.min(easeSec,dist/speedMps*0.5);
 const easeOut=noEaseOut?0:easeIn;
 const peakV=dist>=speedMps*(easeIn+easeOut)*0.5?speedMps:dist/Math.max(0.05,easeIn+easeOut);
 const cruiseDist=Math.max(0,dist-peakV*(easeIn+easeOut)*0.5);
 const cruiseDur=cruiseDist/peakV;
 const duration=cruiseDur+easeIn+easeOut;
 return{fromZ,toZ,dist,duration,easeIn,easeOut,speed:peakV,reduced:false,noEaseOut};
}

export function sampleStepWalkPlan(plan,elapsedSec){
 if(plan.dist<=0||elapsedSec>=plan.duration){
  return{z:plan.toZ,j:jFromWalkZ(plan.toZ),speed:plan.noEaseOut?plan.speed:0,done:true};
 }
 const t=Math.max(0,elapsedSec);
 const {dist,duration,easeIn,easeOut,speed}=plan;
 let s=0,v=0;
 if(t<easeIn){
  const u=t/easeIn;
  v=speed*0.5*(1-Math.cos(Math.PI*u));
  s=speed*(0.5*t-(easeIn/(2*Math.PI))*Math.sin(Math.PI*u));
 }else if(easeOut<=0||t<=duration-easeOut){
  v=speed;
  s=speed*0.5*easeIn+speed*(t-easeIn);
 }else{
  const r=t-(duration-easeOut);
  const u=r/easeOut;
  v=speed*0.5*(1+Math.cos(Math.PI*u));
  s=(dist-0.5*speed*easeOut)+speed*(0.5*r+(easeOut/(2*Math.PI))*Math.sin(Math.PI*u));
 }
 const frac=cl(s/dist,0,1);
 const z=lp(plan.fromZ,plan.toZ,frac);
 return{z,j:jFromWalkZ(z),speed:v,done:false};
}
