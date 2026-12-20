import {useEffect,useRef} from 'react';
import {createScene,LOGO_READY,LOGO_HOLD_MS,HERO_PLAY_SEC} from '../three/scene.js';
import {HERO_CAPTIONS} from '../content/site.js';
import {createGestureController,TIME_SCALE} from '../input/gestureIntent.js';
import {AdminShieldIcon} from './AdminModal.jsx';

// One-gesture Hero playback (replaces 700vh scrubbed scroll):
// - Gesture 1: plays the entire Hero reactor -> burst -> logo -> hold sequence (~9.6s * TIME_SCALE)
// - Gesture during playback: fast-forwards once at 2x
// - Visible SKIP control jumps straight to the settled logo frame
// - Gesture 2 (at rest on logo): calls onComplete() to hand off cleanly to Landing step 0
// - Only one WebGL scene renders at a time: Hero pauses/disposes when inactive!
export default function Hero({active=true,onComplete,onStateChange,onOpenAdmin}){
 const stage=useRef(),fill=useRef(),hint=useRef(),skipRef=useRef(),caps=useRef([]);
 const activeRef=useRef(active);activeRef.current=active;
 const completeCb=useRef(onComplete);completeCb.current=onComplete;
 const stateCb=useRef(onStateChange);stateCb.current=onStateChange;

 useEffect(()=>{
  const q=new URLSearchParams(location.search);
  const qHold=Number(q.get('hold'));
  const reduced=matchMedia('(prefers-reduced-motion: reduce)').matches;
  const holdMs=Number.isFinite(qHold)&&qHold>0?qHold:(reduced?350:LOGO_HOLD_MS);
  const totalSec=(HERO_PLAY_SEC*TIME_SCALE);
  const mainDurSec=Math.max(1.0,totalSec-holdMs/1000);

  let scene=null,disposeTimer=0,raf=0,lastTs=0;
  let phase='idle'; // 'idle' | 'playing' | 'holding' | 'done'
  let elapsed=0,holdElapsed=0,ffMult=1,lastP=-1,activeCap=0;

  const getCap=p=>p<=.05?0:p>=.08&&p<=.22?1:p>=.26&&p<=.46?2:p>=.50&&p<=.64?3:p>=.65&&p<.71?4:p>=.85&&p<=1?5:-1;
  const setCap=p=>{
   const idx=getCap(p);
   if(idx!==activeCap){
    if(activeCap>=0)caps.current[activeCap]?.classList.remove('is-on');
    if(idx>=0)caps.current[idx]?.classList.add('is-on');
    activeCap=idx;
   }
  };
  const syncChrome=()=>{
   if(skipRef.current)skipRef.current.style.opacity=(phase==='playing'||phase==='holding')?'1':'0';
   if(skipRef.current)skipRef.current.style.pointerEvents=(phase==='playing'||phase==='holding')?'auto':'none';
   hint.current?.classList.toggle('show',phase==='done');
   stateCb.current&&stateCb.current(phase);
  };

  const ensureScene=()=>{
   if(disposeTimer){clearTimeout(disposeTimer);disposeTimer=0;}
   if(!scene&&stage.current){
    scene=createScene(stage.current,{
     onUpdate:p=>{
      if(Math.abs(p-lastP)>.002&&fill.current){lastP=p;fill.current.style.height=(p*100)+'%';}
      setCap(p);
     }
    });
    if(phase==='done'){scene.snapProgress(1.0);scene.setHold(false);}
    else if(phase==='holding'){scene.setHold(true);}
    else{scene.snapProgress(0);}
   }
   scene?.setPaused(!activeRef.current);
  };

  const stopLoop=()=>{if(raf){cancelAnimationFrame(raf);raf=0;}};

  const finishPlayback=()=>{
   phase='done';ffMult=1;stopLoop();
   if(scene){scene.setHold(false);scene.snapProgress(1.0);}
   setCap(1.0);
   if(fill.current)fill.current.style.height='100%';
   syncChrome();
  };

  const tick=now=>{
   if(!activeRef.current){stopLoop();return;}
   const dt=lastTs?Math.min(0.05,(now-lastTs)/1000):0.016;
   lastTs=now;
   if(phase==='playing'){
    if(reduced){finishPlayback();return;}
    elapsed+=dt*ffMult;
    const u=Math.min(1,elapsed/mainDurSec);
    const p=u<=0.88?u:LOGO_READY;
    scene?.setProgress(Math.min(LOGO_READY,p));
    if(u>=0.88){
     phase='holding';holdElapsed=0;
     scene?.setHold(true);
     syncChrome();
    }
    raf=requestAnimationFrame(tick);
   }else if(phase==='holding'){
    holdElapsed+=dt*1000*ffMult;
    if(holdElapsed>=holdMs){
     finishPlayback();
     return;
    }
    raf=requestAnimationFrame(tick);
   }else{
    stopLoop();
   }
  };

  const startPlayback=()=>{
   if(phase!=='idle')return;
   if(reduced){finishPlayback();return;}
   phase='playing';elapsed=0;holdElapsed=0;ffMult=1;lastTs=performance.now();
   syncChrome();
   raf=requestAnimationFrame(tick);
  };

  const onGesture=dir=>{
   if(!activeRef.current)return;
   if(dir<0)return;
   if(phase==='idle'){
    startPlayback();
   }else if(phase==='playing'||phase==='holding'){
    // Single new gesture during playback fast-forwards at 2x
    ffMult=2;
   }else if(phase==='done'){
    completeCb.current&&completeCb.current('hero-complete');
   }
  };

  const gCtrl=createGestureController({
   onIntent:dir=>onGesture(dir),
   isBusy:()=>false, // allow 1x fast-forward gesture during playback
   canAllowEvent:()=>activeRef.current&&!window.__adminOpen
  });

  if(typeof window!=='undefined'){
   window.__heroDebug={
    phase:()=>phase,
    ff:()=>ffMult,
    p:()=>lastP,
    play:()=>startPlayback(),
    skip:()=>finishPlayback(),
    handoff:()=>completeCb.current&&completeCb.current('hero-skip'),
    disposed:()=>scene===null
   };
  }

  ensureScene();
  syncChrome();
  gCtrl.attach();

  // Pause & lazily dispose Hero WebGL context after leaving Hero for >3.5s
  const onVisSync=()=>{
   if(!activeRef.current){
    stopLoop();
    scene?.setPaused(true);
    if(scene&&!disposeTimer){
     disposeTimer=setTimeout(()=>{
      disposeTimer=0;
      if(!activeRef.current&&scene){scene.dispose();scene=null;}
     },3500);
    }
   }else{
    ensureScene();
    if(phase==='playing'||phase==='holding'){lastTs=performance.now();if(!raf)raf=requestAnimationFrame(tick);}
   }
  };
  const iv=setInterval(onVisSync,400);

  const onSkip=()=>{
   if(phase==='playing'||phase==='holding'){finishPlayback();}
   else if(phase==='done'){completeCb.current&&completeCb.current('hero-skip');}
  };
  const skipEl=skipRef.current;
  skipEl?.addEventListener('click',onSkip);

  return()=>{
   clearInterval(iv);
   if(disposeTimer){clearTimeout(disposeTimer);disposeTimer=0;}
   stopLoop();
   gCtrl.detach();
   skipEl?.removeEventListener('click',onSkip);
   scene?.dispose();scene=null;
  };
 },[]);

 return(
  <section className={`hero hero-single${active?' is-active':' is-hidden'}`} id="top" aria-hidden={!active}>
   <div ref={stage} className="stage">
    <div className="bar"><i ref={fill}/></div>

    {HERO_CAPTIONS.map((c,i)=>{
     const cls=`cap cap-${c.pos}${i===0?' is-on':''}`;
     return(
      <div key={c.id} ref={el=>{caps.current[i]=el;}} className={cls}>
       <span className={i===0?'cap-title':'cap-head'}>{c.title}</span>
       {c.tags&&<span className="cap-tags">{c.tags}</span>}
       {c.sub&&<span className="cap-sup">{c.sub}</span>}
       {c.hint&&<span className="cap-sub">{c.hint}</span>}
      </div>
     );
    })}

    <button type="button" className="hero-admin-btn" aria-label="Admin login" title="Admin Login" onClick={onOpenAdmin}>
     <AdminShieldIcon size={16}/>
    </button>

    <button ref={skipRef} type="button" className="hero-skip-btn" aria-label="Skip intro animation">
     SKIP ▸
    </button>
    <span ref={hint} className="scroll-hint">Scroll to enter</span>
   </div>
  </section>
 );
}
