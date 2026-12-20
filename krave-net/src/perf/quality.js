// Mobile-first quality tier detector, dynamic resolution governor & ?perf live HUD.
// Tiers: 'high' | 'medium' | 'low', overridable with ?quality=high|medium|low.

export const QUALITY_TIERS={
 low:{
  name:'low',
  dprMax:1.15,
  antialias:false,
  smaa:false,
  shadows:false,
  reflectorScale:0,      // 0 = disabled, fake reflection only (no extra scene pass!)
  cloudScale:0.25,       // quarter res + smooth tent filter
  cloudSteps:16,
  cloudShadows:false,
  bloom:false,
  bloomScale:0,
  dustCount:70,
  moteCount:40,
  canopySegX:21,         // ~half triangles on mobile/low
  canopySegZ:6,
  lineSegs:1,
  formTexW:512,
  formTexH:344,
  backdropFilter:false
 },
 medium:{
  name:'medium',
  dprMax:1.25,
  antialias:false,
  smaa:false,
  shadows:false,         // blob shadow under man
  reflectorScale:0.35,   // reduced mirror RT
  cloudScale:0.42,
  cloudSteps:24,
  cloudShadows:false,
  bloom:true,
  bloomScale:0.25,       // quarter-res bloom
  dustCount:130,
  moteCount:70,
  canopySegX:35,
  canopySegZ:8,
  lineSegs:2,
  formTexW:768,
  formTexH:516,
  backdropFilter:false
 },
 high:{
  name:'high',
  dprMax:1.5,
  antialias:false,       // composer handles final target -> no wasted MSAA
  smaa:true,
  shadows:true,
  reflectorScale:0.50,
  cloudScale:0.55,
  cloudSteps:32,
  cloudShadows:true,
  bloom:true,
  bloomScale:0.50,
  dustCount:220,
  moteCount:100,
  canopySegX:42,
  canopySegZ:10,
  lineSegs:3,
  formTexW:1024,
  formTexH:688,
  backdropFilter:true
 }
};

export function detectInitialTier(){
 if(typeof window==='undefined')return 'medium';
 const q=new URLSearchParams(window.location.search).get('quality');
 if(q==='high'||q==='medium'||q==='low')return q;
 const mob=window.innerWidth<=768||window.matchMedia?.('(pointer: coarse)')?.matches;
 const mem=navigator.deviceMemory||4;
 const cores=navigator.hardwareConcurrency||4;
 // Quick micro-benchmark (~2ms max) to catch very slow CPUs / software WebGL
 let slowBench=false;
 try{
  const t0=performance.now();
  let s=0;for(let i=0;i<60000;i++)s+=Math.sin(i*0.001);
  if(s>1e9)console.log(s);
  if(performance.now()-t0>12)slowBench=true;
 }catch{}
 if(mob){
  if(mem<=4||cores<=4||slowBench)return 'low';
  return 'medium';
 }
 if(mem<=2||cores<=2||slowBench)return 'low';
 if(mem<=4||cores<=4)return 'medium';
 return 'high';
}

export function applyTierToDocument(tier){
 if(typeof document==='undefined')return;
 document.documentElement.dataset.quality=tier;
}

const ORDER=['low','medium','high'];

// Runtime governor: rolling frame-time average.
// Drops dynamic resolution first (1.0 -> 0.7), then steps down one tier if < 40 fps for 2s.
// Steps back up only after 10s stable >= 55 fps.
export function createQualityGovernor(onChange){
 const forced=typeof window!=='undefined'&&['high','medium','low'].includes(new URLSearchParams(window.location.search).get('quality'));
 let tier=detectInitialTier();
 let resScale=1.0;
 let lowTime=0,stableTime=0,avgDt=0.016;
 applyTierToDocument(tier);

 return{
  get tier(){return tier;},
  get settings(){return QUALITY_TIERS[tier];},
  get resScale(){return resScale;},
  get effectiveDpr(){
   const dpr=typeof window!=='undefined'?(window.devicePixelRatio||1):1;
   return Math.max(0.7,Math.min(dpr,QUALITY_TIERS[tier].dprMax)*resScale);
  },
  sample(rawDtSec){
   if(rawDtSec<=0||rawDtSec>0.5)return;
   avgDt=avgDt*0.92+rawDtSec*0.08;
   if(forced)return;
   const fps=1/Math.max(0.001,avgDt);
   if(fps<40){
    lowTime+=rawDtSec;stableTime=0;
    if(lowTime>=2.0){
     lowTime=0;
     if(resScale>0.74){
      resScale=Math.max(0.7,resScale-0.15);
      onChange&&onChange(tier,resScale,QUALITY_TIERS[tier]);
     }else{
      const idx=ORDER.indexOf(tier);
      if(idx>0){
       tier=ORDER[idx-1];resScale=1.0;
       applyTierToDocument(tier);
       onChange&&onChange(tier,resScale,QUALITY_TIERS[tier]);
      }
     }
    }
   }else if(fps>=55){
    stableTime+=rawDtSec;lowTime=0;
    if(stableTime>=10.0){
     stableTime=0;
     if(resScale<0.98){
      resScale=Math.min(1.0,resScale+0.15);
      onChange&&onChange(tier,resScale,QUALITY_TIERS[tier]);
     }else{
      const idx=ORDER.indexOf(tier);
      if(idx<ORDER.length-1){
       tier=ORDER[idx+1];resScale=1.0;
       applyTierToDocument(tier);
       onChange&&onChange(tier,resScale,QUALITY_TIERS[tier]);
      }
     }
    }
   }else{
    lowTime=Math.max(0,lowTime-rawDtSec*0.5);
    stableTime=0;
   }
  }
 };
}

// Tiny ?perf HUD (zero React state, updated ~3x/s)
export function createPerfHud(label=''){
 if(typeof window==='undefined'||!new URLSearchParams(window.location.search).has('perf'))return null;
 let el=document.getElementById('krave-perf-hud');
 if(!el){
  el=document.createElement('pre');
  el.id='krave-perf-hud';
  Object.assign(el.style,{
   position:'fixed',top:'12px',right:'12px',zIndex:'9999',margin:'0',
   padding:'8px 10px',borderRadius:'8px',pointerEvents:'none',
   background:'rgba(8,10,20,0.86)',border:'1px solid rgba(159,228,255,0.45)',
   color:'#b6e8ff',font:'11px/1.4 ui-monospace,Consolas,monospace'
  });
  document.body.appendChild(el);
 }
 let acc=0,frames=0,lastWrite=0;
 return{
  tick(rawDtSec,renderer,gov){
   frames++;acc+=rawDtSec;
   const now=performance.now();
   if(now-lastWrite<350)return;
   const fps=acc>0?Math.round(frames/acc):0;
   const ms=acc>0?((acc/frames)*1000).toFixed(1):'0.0';
   frames=0;acc=0;lastWrite=now;
   const inf=renderer?.info?.render||{calls:0,triangles:0};
   const mem=renderer?.info?.memory||{textures:0,geometries:0};
   const heap=performance?.memory?.usedJSHeapSize
    ?`${(performance.memory.usedJSHeapSize/1048576).toFixed(0)}MB`:'n/a';
   el.textContent=`PERF ${label} [${gov?.tier||'?'}:${(gov?.resScale||1).toFixed(2)}]\nFPS: ${fps}  dt: ${ms}ms\ncalls: ${inf.calls}  tris: ${inf.triangles}\ntex: ${mem.textures}  geo: ${mem.geometries}\nheap: ${heap}`;
  },
  dispose(){}
 };
}
