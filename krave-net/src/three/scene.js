import * as THREE from 'three';
import {EffectComposer} from 'three/examples/jsm/postprocessing/EffectComposer.js';
import {RenderPass} from 'three/examples/jsm/postprocessing/RenderPass.js';
import {UnrealBloomPass} from 'three/examples/jsm/postprocessing/UnrealBloomPass.js';
import {OutputPass} from 'three/examples/jsm/postprocessing/OutputPass.js';
import {RoomEnvironment} from 'three/examples/jsm/environments/RoomEnvironment.js';
import {buildReactor} from './reactor.js';
import {buildBackdrop} from './backdrop.js';
import {buildLogo} from './logo.js';
import {cl,allTextures} from './util.js';
import {createQualityGovernor,createPerfHud} from '../perf/quality.js';

// Timeline constants (normalized progress 0..1; playback duration in seconds with global TIME_SCALE)
export const EXPLODE=[0.02,0.40];
export const CONVERGE=[0.46,0.66];
export const CHARGE=[0.60,0.72];
export const BURST=[0.68,0.92];
export const LOGO_READY=0.88;
export const LOGO_IN=[0.74,LOGO_READY];
export const SWEEP=[LOGO_READY,1.00];
export const LOGO_HOLD_MS=2000;
export const HERO_PLAY_SEC=9.6; // one gesture plays whole Hero sequence in ~9-10s (incl. hold)

export function createScene(host,{onUpdate}={}){
 const gov=createQualityGovernor(()=>{applyTier();});
 const hud=createPerfHud('HERO');

 const renderer=new THREE.WebGLRenderer({antialias:false,powerPreference:'high-performance'});
 let pr=gov.effectiveDpr;
 renderer.setPixelRatio(pr);
 renderer.toneMapping=THREE.ACESFilmicToneMapping;
 renderer.toneMappingExposure=.9;
 renderer.domElement.style.cssText='position:absolute;inset:0;width:100%;height:100%';
 host.prepend(renderer.domElement);

 const flash=document.createElement('div');
 flash.style.cssText='position:absolute;inset:0;pointer-events:none;opacity:0;will-change:opacity;transform:translateZ(0);background:radial-gradient(circle,#9fe4ff 0,#3fb8ff 45%,#0a5fb0 85%)';
 host.appendChild(flash);

 const scene=new THREE.Scene();
 scene.background=new THREE.Color(0x0a0d12);
 scene.fog=new THREE.FogExp2(0x0a0d12,.022);
 const pmrem=new THREE.PMREMGenerator(renderer);
 const envRT=pmrem.fromScene(new RoomEnvironment(),.04);
 scene.environment=envRT.texture;
 scene.environmentIntensity=.8;
 pmrem.dispose();

 const cam=new THREE.PerspectiveCamera(40,1,.1,200);
 const R=buildReactor(),B=buildBackdrop(),L=buildLogo();
 scene.add(R.group,B.group,L.group,L.lights,new THREE.AmbientLight(0x6a8aa0,.25),new THREE.HemisphereLight(0x3a8fd0,0x0a1220,.6));
 [[0xcfe8ff,.9,-3,4,8],[0x3fb8ff,2,-6,2,-4],[0xffa860,1.1,8,1,3]].forEach(a=>{
  const l=new THREE.DirectionalLight(a[0],a[1]);l.position.set(a[2],a[3],a[4]);scene.add(l);
 });
 [[0x19e6ff,45,-8,4,4],[0xff8a3a,35,9,-3,2]].forEach(a=>{
  const l=new THREE.PointLight(a[0],a[1],55);l.position.set(a[2],a[3],a[4]);scene.add(l);
 });

 const composer=new EffectComposer(renderer);
 const renderPass=new RenderPass(scene,cam);
 const bloom=new UnrealBloomPass(new THREE.Vector2(1,1),.35,.5,.95);
 const outputPass=new OutputPass();
 composer.addPass(renderPass);
 composer.addPass(bloom);
 composer.addPass(outputPass);

 let baseZ=16,useBloom=gov.settings.bloom;
 const size=()=>{
  const w=host.clientWidth||innerWidth,h=host.clientHeight||innerHeight,a=w/h;
  pr=gov.effectiveDpr;
  renderer.setPixelRatio(pr);
  renderer.setSize(w,h,false);
  composer.setPixelRatio(pr);
  composer.setSize(w,h);
  const bScale=gov.settings.bloomScale||0.25;
  bloom.setSize(Math.max(1,Math.round(w*pr*bScale)),Math.max(1,Math.round(h*pr*bScale)));
  cam.aspect=a;baseZ=16*Math.max(1,1.15/a);cam.updateProjectionMatrix();
 };
 const applyTier=()=>{
  useBloom=gov.settings.bloom;
  bloom.enabled=useBloom;
  size();
 };
 applyTier();
 const ro=new ResizeObserver(size);ro.observe(host);

 allTextures().forEach(t=>renderer.initTexture(t));
 const pre=[L.group,...R.precompile],vis=pre.map(o=>o.visible);
 pre.forEach(o=>{o.visible=true});R.setWarm(true);L.setWarm(true);
 cam.position.set(0,0,baseZ);cam.lookAt(0,0,0);
 renderer.compile(scene,cam);
 for(let i=0;i<2;i++)composer.render();
 pre.forEach((o,i)=>{o.visible=vis[i]});L.setWarm(false);

 let target=0,cur=0,raf=0,paused=false,hold=false,last=performance.now(),lastFlash=0;
 let disposed=false;

 function renderOnce(p,t,dt,vel){
  R.update(p,t,cam);
  const f=Math.sin(Math.PI*cl(p,.70,.79)),fOp=f*f*.75;
  if(Math.abs(fOp-lastFlash)>.002||(fOp===0&&lastFlash!==0)){lastFlash=fOp;flash.style.opacity=fOp;}
  B.update(p,t,dt,vel,1-cl(fOp,.25,.75));
  L.update(p,t,dt,hold);
  cam.position.set(0,0,baseZ+6*Math.sin(Math.PI*cl(p,EXPLODE[0],CONVERGE[0])));
  cam.lookAt(0,0,0);
  const chargePulse=cl(p,CHARGE[0],CHARGE[1])*(1-cl(p,.75,.83));
  if(useBloom)bloom.strength=.35+f*.8+chargePulse*.25;
  onUpdate&&onUpdate(p);
  if(useBloom)composer.render();
  else renderer.render(scene,cam);
 }

 function frame(now){
  if(paused||disposed||document.hidden){raf=0;return;}
  raf=requestAnimationFrame(frame);
  const rawDtSec=(now-last)/1000;
  const dt=Math.min(.05,rawDtSec)||.016,t=now/1000;last=now;
  gov.sample(rawDtSec);
  const prev=cur;
  if(hold){cur=LOGO_READY;target=LOGO_READY;}
  else{cur+=(target-cur)*(1-Math.exp(-dt*7.5));}
  const p=cur,vel=hold?0:(p-prev)/dt;
  renderOnce(p,t,dt,vel);
  hud&&hud.tick(rawDtSec,renderer,gov);
 }

 const onVis=()=>{
  if(document.hidden){if(raf){cancelAnimationFrame(raf);raf=0;}}
  else if(!paused&&!disposed&&!raf){last=performance.now();raf=requestAnimationFrame(frame);}
 };
 document.addEventListener('visibilitychange',onVis);
 raf=requestAnimationFrame(frame);

 return{
  setProgress:v=>{if(!hold)target=Math.max(0,Math.min(1,v));},
  snapProgress:v=>{target=cur=Math.max(0,Math.min(1,v));},
  setHold:v=>{hold=v;if(v){target=LOGO_READY;cur=LOGO_READY;}},
  setPaused:v=>{
   if(paused===v)return;
   paused=v;
   if(paused){if(raf){cancelAnimationFrame(raf);raf=0;}}
   else if(!disposed&&!document.hidden&&!raf){last=performance.now();raf=requestAnimationFrame(frame);}
  },
  getPaused:()=>paused,
  getTier:()=>gov.tier,
  dispose(){
   if(disposed)return;disposed=true;
   cancelAnimationFrame(raf);raf=0;
   document.removeEventListener('visibilitychange',onVis);
   ro.disconnect();
   hud&&hud.dispose();
   composer.dispose();
   envRT.dispose();
   renderer.dispose();
   renderer.domElement.remove();
   flash.remove();
  }
 };
}
