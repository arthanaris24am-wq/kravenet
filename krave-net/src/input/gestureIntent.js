// Shared gesture-driven scroll input, strict beat guard & TIME_SCALE constants.
// Models deliberate gestures (not raw wheel events) so trackpad inertia, free-spinning wheels,
// touch swipes and keyboard repeats never freeze or fight transitions.

export const TIME_SCALE=1.0;

export const BEATS={
 HERO_PLAY:'hero-play',
 HERO_HANDOFF:'hero-handoff',
 SERVICE_1:'service-1',
 SERVICE_2:'service-2',
 SERVICE_3:'service-3',
 SERVICE_4:'service-4',
 SERVICE_5:'service-5',
 JUMP_CINEMATIC:'jump-cinematic',
 STATION_ABOUT:'station-about',
 STATION_PROCESS:'station-process',
 STATION_EFFICIENCY:'station-efficiency',
 STATION_CONTACT:'station-contact',
 REGISTER_LANDING:'register-landing'
};

export const BEAT_DURATIONS={
 heroPlaySec:9.6,
 heroHandoffSec:1.4,
 jumpCinematicSec:16.8,
 stationGlideSec:3.2,
 stationFastGlideSec:1.6,
 registerLandingSec:9.0
};

const ALLOWED_ADVANCE_CALLERS=new Set(['gesture','queue','pill','nav','skip','debug']);
export function assertAdvanceCaller(caller,beat){
 const ok=ALLOWED_ADVANCE_CALLERS.has(caller);
 if(!ok){
  const msg=`[advance] Illegal auto-advance blocked for beat "${beat}" from caller "${caller}"`;
  if(import.meta.env?.DEV)throw new Error(msg);
  console.warn(msg);
  return false;
 }
 if(import.meta.env?.DEV)console.debug(`[advance] beat=${beat} caller=${caller}`);
 return true;
}

export const GESTURE_THRESHOLD_PX=40;
export const GESTURE_GAP_MS=90;
export const GESTURE_RISE_RATIO=1.35;
export const GESTURE_DECAY_MS=220;
export const GESTURE_SETTLE_MS=150;
export const TOUCH_THRESHOLD_PX=40;
export const HANDOFF_EASE_MS=600;
export const WHEEL_LINE_PX=32;

const EDITABLE_TAGS=new Set(['INPUT','TEXTAREA','SELECT','OPTION']);

function easeInOutCubic(t){
 return t<0.5?4*t*t*t:1-Math.pow(-2*t+2,3)/2;
}

export function normalizeWheelDeltaY(e){
 if(!e||e.ctrlKey)return 0; // ignore pinch-zoom
 let dy=e.deltaY;
 if(e.deltaMode===1)dy*=WHEEL_LINE_PX;
 else if(e.deltaMode===2)dy*=window.innerHeight||900;
 return dy;
}

// Optional tiny ?debugInput floating overlay showing recent accepted / queued / ignored events
let dbgEl=null;
const dbgLines=[];
function debugEnabled(){
 if(typeof window==='undefined')return false;
 return new URLSearchParams(window.location.search).has('debugInput');
}
export function logInputEvent(status,dir,reason,meta=''){
 if(!debugEnabled())return;
 if(!dbgEl){
  dbgEl=document.createElement('div');
  dbgEl.id='krave-input-debug';
  Object.assign(dbgEl.style,{
   position:'fixed',left:'12px',bottom:'12px',zIndex:'9999',
   width:'min(340px,88vw)',maxHeight:'170px',overflow:'hidden',
   padding:'8px 10px',borderRadius:'10px',pointerEvents:'none',
   background:'rgba(8,10,22,0.88)',border:'1px solid rgba(190,170,255,0.42)',
   color:'#e8e2ff',fontFamily:'ui-monospace,Consolas,monospace',
   fontSize:'10.5px',lineHeight:'1.45',whiteSpace:'pre'
  });
  document.body.appendChild(dbgEl);
 }
 const tag=status==='accepted'?'ACC':(status==='queued'?'QUE':'IGN');
 const dTxt=dir>0?'+1':(dir<0?'-1':' 0');
 const ts=((performance.now()/1000)%100).toFixed(2).padStart(5,' ');
 dbgLines.unshift(`${ts}s [${tag}] ${dTxt} ${reason}${meta?` (${meta})`:''}`);
 if(dbgLines.length>9)dbgLines.length=9;
 dbgEl.textContent=`INPUT DEBUG (?debugInput)\n${dbgLines.join('\n')}`;
}

// Shared Hero <-> Landing orchestrator (single owner of programmatic scroll & lock handoff)
const orch={
 heroState:'scrolling', // scrolling | holding | released
 heroHoldRelease:null,
 landingLocked:false,
 easeRaf:0,
 easeCancelCb:null
};

export function setHeroOrchState(st,releaseFn=null){
 orch.heroState=st;
 if(releaseFn!==null)orch.heroHoldRelease=releaseFn;
}
export function getHeroOrchState(){return orch.heroState;}
export function setLandingOrchLocked(v){orch.landingLocked=Boolean(v);}
export function isLandingOrchLocked(){return orch.landingLocked;}
export function isEasingScroll(){return orch.easeRaf!==0;}

export function cancelEasedScroll(){
 if(orch.easeRaf){
  cancelAnimationFrame(orch.easeRaf);
  orch.easeRaf=0;
 }
 if(orch.easeCancelCb){
  const cb=orch.easeCancelCb;
  orch.easeCancelCb=null;
  cb();
 }
}

export function easedScrollTo(targetY,durationMs=HANDOFF_EASE_MS,onDone=null,onCancel=null){
 cancelEasedScroll();
 const startY=window.scrollY;
 const destY=Math.max(0,Math.round(targetY));
 const dist=destY-startY;
 if(Math.abs(dist)<2||durationMs<=16){
  window.scrollTo({top:destY,behavior:'auto'});
  onDone&&onDone();
  return;
 }
 const t0=performance.now();
 orch.easeCancelCb=onCancel||null;
 const tick=now=>{
  const u=Math.min(1,(now-t0)/durationMs);
  const y=startY+dist*easeInOutCubic(u);
  window.scrollTo({top:y,behavior:'auto'});
  if(u<1){
   orch.easeRaf=requestAnimationFrame(tick);
  }else{
   orch.easeRaf=0;
   orch.easeCancelCb=null;
   window.scrollTo({top:destY,behavior:'auto'});
   onDone&&onDone();
  }
 };
 orch.easeRaf=requestAnimationFrame(tick);
}

export function resetScrollOrchestrator(){
 cancelEasedScroll();
 orch.landingLocked=false;
 if(orch.heroState==='holding'&&orch.heroHoldRelease)orch.heroHoldRelease();
}

// Gesture classifier: converts wheel / touch / keyboard into deliberate +1 / -1 intents
export function createGestureController(opts){
 const{
  onIntent,              // (dir: +1|-1, meta: {source, queued}) => void
  isBusy=()=>false,      // true while walk/glide/cut is running
  canAllowEvent=()=>true,// false when unlocked or inside form scrollable container
  thresholdPx=GESTURE_THRESHOLD_PX,
  gapMs=GESTURE_GAP_MS,
  riseRatio=GESTURE_RISE_RATIO,
  decayMs=GESTURE_DECAY_MS,
  settleMs=GESTURE_SETTLE_MS,
  touchThresholdPx=TOUCH_THRESHOLD_PX
 }=opts;

 let acc=0;
 let lastEvtTime=-9999;
 let prevAbsDelta=0;
 let decCount=0;
 let consumed=false;
 let queuedDir=0;
 let settleTimer=0;
 let touchStartY=0,touchStartX=0,touchActive=false,touchFired=false;

 const clearSettle=()=>{
  if(settleTimer){clearTimeout(settleTimer);settleTimer=0;}
 };

 const emitOrQueue=(dir,source)=>{
  if(isBusy()||settleTimer){
   queuedDir=dir;
   logInputEvent('queued',dir,isBusy()?'busy':'settle',source);
   return;
  }
  logInputEvent('accepted',dir,'intent',source);
  onIntent&&onIntent(dir,{source,queued:false});
 };

 const onArrival=()=>{
  clearSettle();
  settleTimer=setTimeout(()=>{
   settleTimer=0;
   if(queuedDir!==0&&!isBusy()){
    const d=queuedDir;
    queuedDir=0;
    logInputEvent('accepted',d,'queued-fire');
    onIntent&&onIntent(d,{source:'queue',queued:true});
   }
  },settleMs);
 };

 const resetGesture=()=>{
  acc=0;prevAbsDelta=0;decCount=0;consumed=false;
 };

 const handleWheel=e=>{
  if(!canAllowEvent(e,'wheel'))return;
  if(e.ctrlKey){
   logInputEvent('ignored',0,'ctrl-zoom');
   return;
  }
  const dy=normalizeWheelDeltaY(e);
  if(dy===0){
   logInputEvent('ignored',0,'zero-delta');
   return;
  }
  e.preventDefault();
  const now=performance.now();
  const dt=now-lastEvtTime;
  const absD=Math.abs(dy);

  // Decay accumulator over time (never blocks a fresh wheel notch!)
  if(dt>gapMs){
   // Clear gap with no events -> brand new gesture!
   resetGesture();
  }else if(dt>0){
   const decay=Math.exp(-dt/decayMs);
   acc*=decay;
   if(absD<prevAbsDelta*0.97)decCount++;
   else if(absD>prevAbsDelta*riseRatio&&decCount>=2){
    // Deliberate second swipe rising cleanly above decaying inertia!
    consumed=false;
    acc=0;
    decCount=0;
    logInputEvent('accepted',dy>0?1:-1,'new-rise',`r=${(absD/Math.max(1,prevAbsDelta)).toFixed(2)}`);
   }
  }
  lastEvtTime=now;
  prevAbsDelta=absD;

  if(consumed){
   logInputEvent('ignored',dy>0?1:-1,'inertia',`dy=${dy.toFixed(0)}`);
   return;
  }

  acc+=dy;
  if(Math.abs(acc)>=thresholdPx){
   const dir=acc>0?1:-1;
   consumed=true;
   acc=0;
   decCount=0;
   emitOrQueue(dir,`wheel:${dy.toFixed(0)}`);
  }else{
   logInputEvent('ignored',dy>0?1:-1,'accum',`${acc.toFixed(0)}/${thresholdPx}`);
  }
 };

 const handleTouchStart=e=>{
  if(!e.touches?.length)return;
  touchActive=true;touchFired=false;
  touchStartY=e.touches[0].clientY;
  touchStartX=e.touches[0].clientX;
 };

 const handleTouchMove=e=>{
  if(!touchActive||!canAllowEvent(e,'touch'))return;
  if(!e.touches?.length)return;
  e.preventDefault();
  if(touchFired){
   logInputEvent('ignored',0,'touch-consumed');
   return;
  }
  const dy=touchStartY-e.touches[0].clientY;
  const dx=touchStartX-e.touches[0].clientX;
  if(Math.abs(dy)>=touchThresholdPx&&Math.abs(dy)>Math.abs(dx)*1.2){
   touchFired=true;
   emitOrQueue(dy>0?1:-1,`touch:${dy.toFixed(0)}`);
  }
 };

 const handleTouchEnd=()=>{touchActive=false;touchFired=false;};

 const handleKeyDown=e=>{
  if(!canAllowEvent(e,'key'))return;
  if(e.target&&EDITABLE_TAGS.has(e.target.tagName))return;
  const fwd=(e.code==='ArrowDown'||e.code==='PageDown'||(e.code==='Space'&&!e.shiftKey));
  const bck=(e.code==='ArrowUp'||e.code==='PageUp'||(e.code==='Space'&&e.shiftKey));
  if(!fwd&&!bck)return;
  e.preventDefault();
  if(e.repeat&&(isBusy()||settleTimer)){
   logInputEvent('ignored',fwd?1:-1,'key-repeat-busy');
   return;
  }
  emitOrQueue(fwd?1:-1,`key:${e.code}`);
 };

 return{
  attach(){
   window.addEventListener('wheel',handleWheel,{passive:false});
   window.addEventListener('touchstart',handleTouchStart,{passive:true});
   window.addEventListener('touchmove',handleTouchMove,{passive:false});
   window.addEventListener('touchend',handleTouchEnd,{passive:true});
   window.addEventListener('keydown',handleKeyDown,{passive:false});
  },
  detach(){
   clearSettle();
   window.removeEventListener('wheel',handleWheel);
   window.removeEventListener('touchstart',handleTouchStart);
   window.removeEventListener('touchmove',handleTouchMove);
   window.removeEventListener('touchend',handleTouchEnd);
   window.removeEventListener('keydown',handleKeyDown);
  },
  onArrival,
  clearQueue(){queuedDir=0;clearSettle();},
  resetGesture
 };
}
