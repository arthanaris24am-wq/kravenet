import * as THREE from 'three';
import {RGBELoader} from 'three/examples/jsm/loaders/RGBELoader.js';
import {GLTFLoader} from 'three/examples/jsm/loaders/GLTFLoader.js';
import {FBXLoader} from 'three/examples/jsm/loaders/FBXLoader.js';
import {createQualityGovernor,createPerfHud} from '../perf/quality.js';
import {TIME_SCALE} from '../input/gestureIntent.js';
import {Reflector} from 'three/examples/jsm/objects/Reflector.js';
import {EffectComposer} from 'three/examples/jsm/postprocessing/EffectComposer.js';
import {RenderPass} from 'three/examples/jsm/postprocessing/RenderPass.js';
import {UnrealBloomPass} from 'three/examples/jsm/postprocessing/UnrealBloomPass.js';
import {OutputPass} from 'three/examples/jsm/postprocessing/OutputPass.js';
import {rtex,cl,ez,lp} from './util.js';
import {createHalfResCloudWorld} from './cloudWorld.js';
import {createProceduralTower,TOWER_START_POS,TOWER_FINAL_POS} from './proceduralTower.js';
import {createCraftFlock} from './craftFlock.js';
import {createParachute} from './parachute.js';
import {createFormWorld,FORM_WORLD_WIDTH,FORM_WORLD_DEPTH} from './formWorld.js';
import {INITIAL_Z,STRIDE_DIST,WALK_SPEED_MPS,WALK_EASE_SEC,PATH_END_Z,STEP_STOPS,STAGE1_MAX_STEP,getStopState,evaluateWalkZ,computeStepWalkPlan,sampleStepWalkPlan} from './journeyStops.js';
export {PATH_END_Z,TOWER_START_POS,TOWER_FINAL_POS,FORM_WORLD_WIDTH,FORM_WORLD_DEPTH};

// ---- Revision 3: Stylish Tower Jump, 5-Stage Parachute & Beat Tunables ----
export const USE_TOWER_JUMP=true;
export const JUMP_STYLE='frontflip'; // 'frontflip' | 'swandive' | 'backflip'
export const LIFT_SEC=3.0;
export const HERO_SHOT_SEC=0.8;
export const INTENT_SEC=1.1;
export const RUN_UP_SEC=0.9;
export const LEAP_FLIP_SEC=1.15;
export const FREEFALL_SEC=2.4;
export const DEPLOY_SEC=2.6;
export const JUMP_TOTAL_SEC=(USE_TOWER_JUMP?LIFT_SEC+HERO_SHOT_SEC:0)+INTENT_SEC+RUN_UP_SEC+LEAP_FLIP_SEC+FREEFALL_SEC+DEPLOY_SEC;

export const STATION_GLIDE_SEC=3.2;
export const STATION_FAST_GLIDE_SEC=1.6;
export const HOLD_DRIFT_MPS=0.05;           // calm living drift while waiting (never advances station!)
export const GLIDE_SPAN_METERS=34;
export const GLIDE_FREEFALL_DROP=28;

export const LANDING_APPROACH_SEC=1.6;
export const LANDING_FLARE_SEC=0.9;
export const FORM_PITCH_UP_SEC=1.8;
export const FORM_CROSSFADE_MS=300;
export const LANDING_TOTAL_SEC=LANDING_APPROACH_SEC+LANDING_FLARE_SEC+FORM_PITCH_UP_SEC;

const easeOutQuad=t=>1-(1-t)*(1-t);
const easeInQuad=t=>t*t;
const easeInOutCubic=t=>t<0.5?4*t*t*t:1-Math.pow(-2*t+2,3)/2;

function concreteMaps(){
 const w=512,h=512;
 const colC=document.createElement('canvas');colC.width=w;colC.height=h;
 const bmpC=document.createElement('canvas');bmpC.width=w;bmpC.height=h;
 const cx=colC.getContext('2d'),bx=bmpC.getContext('2d');
 cx.fillStyle='#aeb9c6';cx.fillRect(0,0,w,h);
 bx.fillStyle='#808080';bx.fillRect(0,0,w,h);
 for(let i=0;i<6000;i++){
  const x=Math.random()*w,y=Math.random()*h,r=.8+Math.random()*4.2,v=Math.random();
  cx.fillStyle=v>.5?'rgba(235,242,250,0.09)':'rgba(25,35,50,0.13)';
  cx.beginPath();cx.arc(x,y,r,0,Math.PI*2);cx.fill();
  const bv=v>.5?162:92;
  bx.fillStyle=`rgba(${bv},${bv},${bv},0.20)`;
  bx.beginPath();bx.arc(x,y,r*.75,0,Math.PI*2);bx.fill();
 }
 cx.strokeStyle='rgba(25,35,50,0.18)';cx.lineWidth=1;
 bx.strokeStyle='rgba(95,95,95,0.16)';bx.lineWidth=1;
 for(let y=64;y<h;y+=128){
  cx.beginPath();cx.moveTo(0,y);cx.lineTo(w,y);cx.stroke();
  bx.beginPath();bx.moveTo(0,y);bx.lineTo(w,y);bx.stroke();
 }
 for(let y=32;y<h;y+=128){
  for(let x=48;x<w;x+=96){
   cx.fillStyle='rgba(10,14,22,0.9)';cx.beginPath();cx.arc(x,y,3.2,0,Math.PI*2);cx.fill();
   cx.strokeStyle='rgba(210,224,240,0.32)';cx.lineWidth=1;cx.beginPath();cx.arc(x,y,4.3,0,Math.PI*2);cx.stroke();
   bx.fillStyle='#101010';bx.beginPath();bx.arc(x,y,3.5,0,Math.PI*2);bx.fill();
  }
 }
 const map=new THREE.CanvasTexture(colC);map.colorSpace=THREE.SRGBColorSpace;map.wrapS=map.wrapT=THREE.RepeatWrapping;
 const bump=new THREE.CanvasTexture(bmpC);bump.wrapS=bump.wrapT=THREE.RepeatWrapping;
 return{map,bump};
}

function buildPortalWallGeo(portalX,portalY,portalR,depth=1.6,curveK=.016){
 const segA=128,segR=20,pos=[],uv=[],idx=[];
 const slope=1.45/10.7,xL0=-2.35+.1355*.1;
 const rayHit=(cx,cy,dx,dy)=>{
  let t=1e9;
  if(dy>1e-5)t=Math.min(t,(10.6-cy)/dy);
  if(dy<-1e-5)t=Math.min(t,(-0.1-cy)/dy);
  if(dx>1e-5)t=Math.min(t,(16.0-cx)/dx);
  const den=dx-slope*dy;
  if(den<-1e-5){const tl=(xL0+slope*cy-cx)/den;if(tl>0)t=Math.min(t,tl)}
  return t;
 };
 for(let r=0;r<=segR;r++){
  const f=r/segR;
  for(let a=0;a<=segA;a++){
   const th=a/segA*Math.PI*2,dx=Math.cos(th),dy=Math.sin(th);
   const tMax=rayHit(portalX,portalY,dx,dy),rad=portalR+(tMax-portalR)*f;
   const x=portalX+dx*rad,y=portalY+dy*rad,z=(x-portalX)*(x-portalX)*curveK;
   pos.push(x,y,z);uv.push(x*.14,y*.14);
  }
 }
 const stride=segA+1;
 for(let r=0;r<segR;r++)for(let a=0;a<segA;a++){
  const i0=r*stride+a,i1=i0+1,i2=i0+stride,i3=i2+1;
  idx.push(i0,i2,i1,i1,i2,i3);
 }
 const sleeveBase=pos.length/3,segZ=10;
 for(let s=0;s<=segZ;s++){
  const f=s/segZ,bev=s===0?.045:0;
  for(let a=0;a<=segA;a++){
   const th=a/segA*Math.PI*2,dx=Math.cos(th),dy=Math.sin(th);
   const x=portalX+dx*(portalR+bev),y=portalY+dy*(portalR+bev);
   const z=(x-portalX)*(x-portalX)*curveK-f*depth-(s===0?0:.04);
   pos.push(x,y,z);uv.push(a/segA*4,f*.8);
  }
 }
 for(let s=0;s<segZ;s++)for(let a=0;a<segA;a++){
  const i0=sleeveBase+s*stride+a,i1=i0+1,i2=i0+stride,i3=i2+1;
  idx.push(i0,i1,i2,i1,i3,i2);
 }
 const leftBase=pos.length/3,segY=12;
 for(let j=0;j<=segY;j++){
  const fy=j/segY,y=-0.1+fy*10.7,x=-2.35+fy*1.45,zf=(x-portalX)*(x-portalX)*curveK;
  pos.push(x,y,zf,x,y,zf-depth);uv.push(0,y*.14,.25,y*.14);
 }
 for(let j=0;j<segY;j++){
  const i0=leftBase+j*2;
  idx.push(i0,i0+2,i0+1,i0+1,i0+2,i0+3);
 }
 const g=new THREE.BufferGeometry();
 g.setAttribute('position',new THREE.Float32BufferAttribute(pos,3));
 g.setAttribute('uv',new THREE.Float32BufferAttribute(uv,2));
 g.setIndex(idx);g.computeVertexNormals();
 return g;
}

function floorGlazeTex(){
 const c=document.createElement('canvas');c.width=256;c.height=128;
 const x=c.getContext('2d');
 const g=x.createLinearGradient(0,0,256,0);
 g.addColorStop(0,'rgba(7,12,22,0.95)');
 g.addColorStop(.38,'rgba(7,12,22,0.92)');
 g.addColorStop(.52,'rgba(7,12,22,0.44)');
 g.addColorStop(.68,'rgba(7,12,22,0.86)');
 g.addColorStop(1,'rgba(7,12,22,0.95)');
 x.fillStyle=g;x.fillRect(0,0,256,128);
 // Soft horizontal dark slate mist toward the far edge so left horizon blends cleanly into the dark floor
 const hg=x.createLinearGradient(0,0,0,128);
 hg.addColorStop(0,'rgba(8,14,25,0.65)');
 hg.addColorStop(.35,'rgba(8,14,25,0.12)');
 hg.addColorStop(1,'rgba(8,14,25,0)');
 x.fillStyle=hg;x.fillRect(0,0,256,128);
 const t=new THREE.CanvasTexture(c);t.colorSpace=THREE.SRGBColorSpace;return t;
}

export function createPortalScene(host,{onProgress,onReady,onError,onUpdate,onStepChange,onJourneyEnd,onFallUpdate,getRegRect}={}){
 const reduced=matchMedia('(prefers-reduced-motion: reduce)').matches;
 const gov=createQualityGovernor(()=>{applyTier();});
 const hud=createPerfHud('PORTAL');
 const renderer=new THREE.WebGLRenderer({antialias:false,powerPreference:'high-performance'});
 let pr=gov.effectiveDpr;
 renderer.setPixelRatio(pr);
 renderer.toneMapping=THREE.ACESFilmicToneMapping;
 renderer.toneMappingExposure=0.56;
 renderer.shadowMap.enabled=gov.settings.shadows;
 renderer.shadowMap.type=THREE.PCFSoftShadowMap;
 renderer.localClippingEnabled=true;
 renderer.domElement.style.cssText='position:absolute;inset:0;width:100%;height:100%';
 host.prepend(renderer.domElement);

 const scene=new THREE.Scene();
 scene.background=new THREE.Color(0x09101b);
 scene.fog=new THREE.FogExp2(0x0b1220,.0035);

 const BASE_FOV=42;
 const cam=new THREE.PerspectiveCamera(BASE_FOV,1,.1,420);
 const baseCam={x:-0.55,y:0.86,z:7.2},lookBase={x:0.10,y:2.28,z:-4.5};
 cam.position.set(baseCam.x,baseCam.y,baseCam.z);
 cam.lookAt(lookBase.x,lookBase.y,lookBase.z);
 cam.layers.enable(1);

 const portalX=1.05,portalY=3.74,portalR=2.98,portalZ=-4.5;

 // Curved concrete portal monument (smooth polar-subdivided curved wall, zero diagonal creases)
 const portalGroup=new THREE.Group();
 scene.add(portalGroup);

 const {map:concMap,bump:concBump}=concreteMaps();
 const wallGeo=buildPortalWallGeo(portalX,portalY,portalR,1.6,.016);
 const wallMat=new THREE.MeshStandardMaterial({
  color:0x4e6076,map:concMap,bumpMap:concBump,bumpScale:.032,
  roughness:.86,metalness:.04,envMapIntensity:.26,transparent:true,opacity:1
 });
 const wall=new THREE.Mesh(wallGeo,wallMat);
 wall.position.z=portalZ;wall.castShadow=true;wall.receiveShadow=true;wall.layers.enable(1);
 wall.renderOrder=1;
 portalGroup.add(wall);

 // Upper-left dark diagonal curved architectural overhang framing the open sunset sky
 const finShape=new THREE.Shape();
 finShape.moveTo(-12,-0.5);finShape.lineTo(-12,10);finShape.lineTo(-1.45,10);
 finShape.quadraticCurveTo(-3.4,4.2,-8.2,0.6);finShape.lineTo(-12,-0.5);
 const finGeo=new THREE.ExtrudeGeometry(finShape,{depth:.9,bevelEnabled:true,bevelThickness:.04,bevelSize:.04,bevelSegments:2,curveSegments:48});
 const fp=finGeo.attributes.position,fuv=finGeo.attributes.uv;
 for(let i=0;i<fp.count;i++){fuv.setXY(i,fp.getX(i)*.14,fp.getY(i)*.14)}
 const finMat=new THREE.MeshStandardMaterial({
  color:0x101824,map:concMap,bumpMap:concBump,bumpScale:.03,
  roughness:.88,metalness:.04,envMapIntensity:.14,transparent:true,opacity:1
 });
 const fin=new THREE.Mesh(finGeo,finMat);
 fin.position.z=-2.2;fin.layers.enable(1);fin.renderOrder=2;
 portalGroup.add(fin);

 // Thin crisp warm rim glow line inside the portal opening
 const rimMat=new THREE.MeshBasicMaterial({color:0xffb87e,transparent:true,opacity:.48,depthWrite:false});
 const rim=new THREE.Mesh(new THREE.TorusGeometry(portalR+.006,.018,12,128),rimMat);
 rim.position.set(portalX,portalY,portalZ+.015);rim.renderOrder=3;
 portalGroup.add(rim);

 // Subtle low-opacity warm glint at the right portal rim (no white washout)
 const flareTex=rtex([[0,'rgba(255,212,162,0.55)'],[.28,'rgba(255,148,84,0.18)'],[.65,'rgba(255,115,60,0.02)'],[1,'rgba(0,0,0,0)']]);
 const flare=new THREE.Sprite(new THREE.SpriteMaterial({map:flareTex,blending:THREE.AdditiveBlending,depthWrite:false,transparent:true,opacity:.18,fog:false}));
 flare.position.set(portalX+portalR*.84,portalY-.2,portalZ+.08);
 flare.scale.set(1.4,1.4,1);
 portalGroup.add(flare);

 // Brief warm golden-peach bloom sprite during portal pass-through (never pure white)
 const passGlowTex=rtex([[0,'rgba(255,208,158,0.42)'],[.38,'rgba(255,152,92,0.14)'],[.75,'rgba(192,145,126,0.02)'],[1,'rgba(0,0,0,0)']]);
 const passGlowMat=new THREE.SpriteMaterial({map:passGlowTex,blending:THREE.AdditiveBlending,depthWrite:false,transparent:true,opacity:0,fog:false});
 const passGlow=new THREE.Sprite(passGlowMat);
 passGlow.position.set(portalX,2.35,portalZ-.05);
 passGlow.scale.set(5.2,5.2,1);
 passGlow.visible=false;
 scene.add(passGlow);

 // Continuous dark slate wet stone plaza across the entire foreground
 const plazaGroup=new THREE.Group();
 scene.add(plazaGroup);

 const useRealRefl=gov.settings.reflectorScale>0;
 const refW=Math.max(128,Math.round(512*Math.max(0.25,gov.settings.reflectorScale)));
 const refH=Math.max(64,Math.round(256*Math.max(0.25,gov.settings.reflectorScale)));
 const reflector=useRealRefl?new Reflector(new THREE.PlaneGeometry(44,20),{clipBias:.003,textureWidth:refW,textureHeight:refH,color:0x4b596e,multisample:0}):new THREE.Mesh(new THREE.PlaneGeometry(44,20),new THREE.MeshStandardMaterial({color:0x101724,roughness:0.22,metalness:0.55,envMapIntensity:0.45}));
 reflector.rotation.x=-Math.PI/2;
 reflector.position.set(0,0,3.2);
 plazaGroup.add(reflector);

 const floorGlaze=floorGlazeTex();
 const wetMat=new THREE.MeshBasicMaterial({map:floorGlaze,transparent:true,opacity:1,depthWrite:false});
 const wetOverlay=new THREE.Mesh(new THREE.PlaneGeometry(44,20),wetMat);
 wetOverlay.rotation.x=-Math.PI/2;
 wetOverlay.position.set(0,.002,3.2);
 plazaGroup.add(wetOverlay);

 const shadowFloorMat=new THREE.ShadowMaterial({opacity:.42});
 const shadowFloor=new THREE.Mesh(new THREE.PlaneGeometry(44,20),shadowFloorMat);
 shadowFloor.rotation.x=-Math.PI/2;
 shadowFloor.position.set(0,.003,3.2);
 shadowFloor.receiveShadow=true;
 plazaGroup.add(shadowFloor);

 // Soft horizon fade plane on left floor so left sky/water blends smoothly into dark stone
 const curbMat=new THREE.MeshStandardMaterial({color:0x0a111c,roughness:.95,metalness:0,envMapIntensity:0,transparent:true,opacity:.45});
 const curb=new THREE.Mesh(new THREE.BoxGeometry(28,.02,.6),curbMat);
 curb.position.set(-12,.01,-6.8);curb.layers.set(1);
 plazaGroup.add(curb);

 // 4 wide clearly-shaded concrete steps leading cleanly to the portal sill (y = 0.84 clears circular sleeve)
 const stepMat=new THREE.MeshStandardMaterial({
  color:0x2b3749,map:concMap,bumpMap:concBump,bumpScale:.03,
  roughness:.78,metalness:.03,envMapIntensity:.18,transparent:true,opacity:1
 });
 const edgeLipMat=new THREE.MeshStandardMaterial({color:0x5b6e8a,roughness:.52,metalness:.05,envMapIntensity:.28,transparent:true,opacity:1});
 const stepsGroup=new THREE.Group();
 const stepSpecs=[
  {w:6.4,h:.21,d:.44,y:.105,z:-2.45},
  {w:6.4,h:.42,d:.44,y:.21,z:-2.89},
  {w:6.4,h:.63,d:.44,y:.315,z:-3.33},
  {w:6.4,h:.84,d:1.00,y:.42,z:-4.05}
 ];
 stepSpecs.forEach((st,i)=>{
  const m=new THREE.Mesh(new THREE.BoxGeometry(st.w,st.h,st.d),stepMat);
  m.position.set(portalX,st.y,st.z);m.castShadow=true;m.receiveShadow=true;m.layers.enable(1);
  m.renderOrder=2;stepsGroup.add(m);
  const lip=new THREE.Mesh(new THREE.BoxGeometry(st.w,.02,.028),edgeLipMat);
  lip.position.set(portalX,(i+1)*.21-.01,st.z+st.d*.5-.01);lip.layers.enable(1);
  lip.renderOrder=2;stepsGroup.add(lip);
 });
 portalGroup.add(stepsGroup);

 // Seamless wide dark wet polished stone plain extending continuously from the portal threshold (z = -4.50)
 // out into the sunset horizon (custom Reflector shader: central dark wet walkway, fine stone grain, horizon mist melt, wall clip)
 const pathShader={
  name:'PathReflectorShader',
  uniforms:THREE.UniformsUtils.merge([Reflector.ReflectorShader.uniforms,{
   uOpacity:{value:0},
   uPortalMask:{value:1},
   uCloudCut:{value:0},
   uMistCut:{value:0},
   uFalling:{value:0},
   uMood:{value:0},
   uPortalX:{value:portalX},
   uPortalZ:{value:portalZ},
   uEndZ:{value:PATH_END_Z}
  }]),
  vertexShader:`
   uniform mat4 textureMatrix;
   varying vec4 vUv;
   varying vec3 vWorld;
   #include <common>
   #include <logdepthbuf_pars_vertex>
   void main(){
    vUv=textureMatrix*vec4(position,1.0);
    vec4 wp=modelMatrix*vec4(position,1.0);
    vWorld=wp.xyz;
    gl_Position=projectionMatrix*viewMatrix*wp;
    #include <logdepthbuf_vertex>
   }`,
  fragmentShader:`
   uniform vec3 color;
   uniform sampler2D tDiffuse;
   uniform float uOpacity;
   uniform float uPortalMask;
   uniform float uCloudCut;
   uniform float uMistCut;
   uniform float uFalling;
   uniform float uMood;
   uniform float uPortalX;
   uniform float uPortalZ;
   uniform float uEndZ;
   varying vec4 vUv;
   varying vec3 vWorld;
   #include <logdepthbuf_pars_fragment>
   float blendOverlay(float b,float a){return b<.5?(2.0*b*a):(1.0-2.0*(1.0-b)*(1.0-a));}
   vec3 blendOverlay(vec3 b,vec3 a){return vec3(blendOverlay(b.r,a.r),blendOverlay(b.g,a.g),blendOverlay(b.b,a.b));}
   float hash12(vec2 p){
    vec3 p3=fract(vec3(p.xyx)*0.1031);
    p3+=dot(p3,p3.yzx+33.33);
    return fract((p3.x+p3.y)*p3.z);
   }
   void main(){
    #include <logdepthbuf_fragment>
    float dx=abs(vWorld.x-uPortalX);
    float clipMask=1.0;
    if(uPortalMask>0.001){
     // Inside the 1.6m circular portal sleeve (-4.5..-6.12), keep stone path cleanly inside the circular chord
     float sleeveMask=vWorld.z>-6.12?smoothstep(0.66,0.56,dx):1.0;
     float wallClip=1.0;
     if(cameraPosition.z>uPortalZ+0.22){
      float t=(uPortalZ+0.17-cameraPosition.z)/min(-0.001,vWorld.z-cameraPosition.z);
      float wallHitX=mix(cameraPosition.x,vWorld.x,t);
      wallClip=smoothstep(-2.10,-1.94,wallHitX);
     }
     clipMask=mix(1.0,min(sleeveMask,wallClip),uPortalMask);
    }
    // In Cloud World (uCloudCut -> 1), show the clean 4.0m stone path all the way to the solid PATH_END_Z platform edge
    float wEdge=max(0.02,fwidth(dx)*1.4);
    float corridorMask=mix(1.0,1.0-smoothstep(1.96-wEdge,2.04+wEdge,dx),uCloudCut);
    float zEdge=max(0.03,fwidth(vWorld.z)*1.5);
    float hardEnd=smoothstep(uEndZ-zEdge,uEndZ+zEdge,vWorld.z);
    float endMask=mix(1.0,hardEnd,uCloudCut);
    float totalMask=clipMask*corridorMask*endMask;
    if(totalMask*uOpacity<0.02)discard;

    vec4 base=texture2DProj(tDiffuse,vUv);
    vec3 refl=blendOverlay(base.rgb,color);

    // Dark wet polished stone path with subtle hairline slab joints & brushed mineral grain
    float grain=hash12(floor(vWorld.xz*38.0))*0.10+hash12(floor(vWorld.xz*10.0))*0.07;
    float jointZ=smoothstep(0.032,0.0,abs(fract((vWorld.z+4.5)/3.4)-0.5)-0.486);
    float seamX=smoothstep(0.055,0.0,abs(dx-1.86));
    float pathBand=smoothstep(2.4,0.2,dx);
    float pathFill=smoothstep(1.98,1.76,dx);
    vec3 deepStone=vec3(0.011,0.016,0.026)*(0.90+grain);
    vec3 pathStone=vec3(0.020,0.027,0.042)*(0.92+grain);
    vec3 stoneBase=mix(deepStone,pathStone,pathFill);
    stoneBase*=(1.0-0.38*jointZ*pathFill);
    stoneBase+=vec3(0.026,0.030,0.042)*seamX;
    float reflAmt=mix(0.04,0.34,pathBand)*(1.0-0.35*jointZ)*(1.0-grain*0.4);
    vec3 reflAmtTint=mix(vec3(0.66,0.70,0.76),mix(vec3(0.62,0.52,0.92),mix(vec3(0.84,0.72,0.74),vec3(0.96,0.62,0.76),smoothstep(0.45,1.0,uMood)),smoothstep(0.0,0.55,uMood)),uCloudCut);
    vec3 surf=mix(stoneBase,refl*reflAmtTint,reflAmt);

    // Smooth dusk horizon mist blends distant edges cleanly (no hidden path-end wipeout)
    float dist=length(cameraPosition-vWorld);
    float mist=smoothstep(52.0,190.0,dist);
    vec3 mistCol=mix(vec3(0.085,0.095,0.135),mix(vec3(0.09,0.075,0.175),vec3(0.16,0.10,0.15),uMood),uCloudCut);
    surf=mix(surf,mistCol,clamp(mist*0.72,0.0,1.0));
    float horizonFade=smoothstep(238.0,110.0,dist);
    float finalAlpha=uOpacity*totalMask*mix(horizonFade,smoothstep(145.0,36.0,dist),uCloudCut);
    if(finalAlpha<0.02)discard;

    gl_FragColor=vec4(surf,finalAlpha);
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
   }`
 };

 const pathGroup=new THREE.Group();
 scene.add(pathGroup);

 const pRefSz=Math.max(128,Math.round(512*Math.max(0.25,gov.settings.reflectorScale)));
 const pathFakeMat=new THREE.MeshStandardMaterial({color:0x14192a,roughness:0.28,metalness:0.52,envMapIntensity:0.35,transparent:true,opacity:1});
 const pathReflector=useRealRefl?new Reflector(new THREE.PlaneGeometry(240,242),{clipBias:.003,textureWidth:pRefSz,textureHeight:pRefSz,color:0x4b596e,multisample:0,shader:pathShader}):new THREE.Mesh(new THREE.PlaneGeometry(4.0,73),pathFakeMat);
 pathReflector.material.transparent=true;
 pathReflector.material.depthWrite=false;
 pathReflector.rotation.x=-Math.PI/2;
 pathReflector.position.set(portalX,.84,-125.5);
 pathReflector.renderOrder=1;
 pathGroup.add(pathReflector);

 const pathShadowFloor=new THREE.Mesh(new THREE.PlaneGeometry(4.1,240),new THREE.ShadowMaterial({opacity:.48,depthWrite:false}));
 pathShadowFloor.rotation.x=-Math.PI/2;
 pathShadowFloor.position.set(portalX,.843,-124.5);
 pathShadowFloor.receiveShadow=true;
 pathShadowFloor.renderOrder=2;
 pathGroup.add(pathShadowFloor);

 // Lighting:
 // - Layer 0+1: focused warm sunset backlight & rim light (creates thin warm rim on man + portal shadow)
 // - Layer 1 ONLY: cool slate architectural fill on concrete wall & steps (excluded from man so he stays near-black)
 scene.add(new THREE.HemisphereLight(0x3a5278,0x060a10,.22));
 const sunLight=new THREE.DirectionalLight(0xffa76c,1.6);
 sunLight.position.set(portalX+2.6,portalY+.2,portalZ-11);
 sunLight.target.position.set(portalX-.1,0,-1.8);
 sunLight.castShadow=gov.settings.shadows;
 const blobTex=rtex([[0,'rgba(0,0,0,0.68)'],[.55,'rgba(0,0,0,0.28)'],[1,'rgba(0,0,0,0)']]);
 const blobShadow=new THREE.Mesh(new THREE.PlaneGeometry(1.15,1.15),new THREE.MeshBasicMaterial({map:blobTex,transparent:true,depthWrite:false,opacity:0.65}));
 blobShadow.rotation.x=-Math.PI/2;
 blobShadow.visible=!gov.settings.shadows;
 scene.add(blobShadow);
 sunLight.shadow.mapSize.set(1024,1024);
 sunLight.shadow.camera.near=2;sunLight.shadow.camera.far=26;
 sunLight.shadow.camera.left=-6;sunLight.shadow.camera.right=6;
 sunLight.shadow.camera.top=6;sunLight.shadow.camera.bottom=-2;
 sunLight.shadow.bias=-0.0005;
 scene.add(sunLight,sunLight.target);

 const rimLight=new THREE.DirectionalLight(0xffb47c,1.3);
 rimLight.position.set(portalX+1.2,2.5,portalZ-6);
 rimLight.target.position.set(portalX-.15,.8,-2.0);
 scene.add(rimLight,rimLight.target);

 const wallFill=new THREE.DirectionalLight(0x52729c,.78);
 wallFill.position.set(-5,4,5);
 wallFill.layers.set(1);
 scene.add(wallFill);

 const portalGlow=new THREE.PointLight(0xff985a,3.8,14,1.6);
 portalGlow.position.set(portalX+1.1,portalY-.4,portalZ+1.2);
 portalGlow.layers.set(1);
 scene.add(portalGlow);

 // Postprocessing: low bloom strength & high threshold so clouds stay rich and crisp
 const composer=new EffectComposer(renderer);
 composer.setPixelRatio(pr);
 const bloom=new UnrealBloomPass(new THREE.Vector2(1,1),.20,.50,.95);
 composer.addPass(new RenderPass(scene,cam));
 composer.addPass(bloom);
 composer.addPass(new OutputPass());

 let hdrTex=null,cloudSuspended=false;
 let useBloom=gov.settings.bloom;
 let cloudWorld=createHalfResCloudWorld(renderer,pr,gov.settings);
 scene.add(cloudWorld.bgMesh);
 let tower=createProceduralTower();
 scene.add(tower.group);
 let flock=createCraftFlock(gov.settings.name==='low'?10:(gov.settings.name==='medium'?16:22));
 scene.add(flock.mesh);
 const size=()=>{
  const w=host.clientWidth||innerWidth,h=host.clientHeight||innerHeight;
  pr=gov.effectiveDpr;
  renderer.setPixelRatio(pr);
  renderer.setSize(w,h,false);
  composer.setPixelRatio(pr);
  composer.setSize(w,h);
  const bs=gov.settings.bloomScale||0.25;
  bloom.setSize(Math.max(1,Math.round(w*pr*bs)),Math.max(1,Math.round(h*pr*bs)));
  if(cloudWorld)cloudWorld.setSize(w,h);
  cam.aspect=w/h;cam.updateProjectionMatrix();
 };
 const applyTier=()=>{
  useBloom=gov.settings.bloom;
  bloom.enabled=useBloom;
  renderer.shadowMap.enabled=gov.settings.shadows;
  sunLight.castShadow=gov.settings.shadows;
  blobShadow.visible=!gov.settings.shadows;
  if(cloudWorld)cloudWorld.setTier(gov.settings);
  size();
 };
 applyTier();
 const ro=new ResizeObserver(size);ro.observe(host);

 let hdrProgress=0,fbxProgress=0,ready=false,disposed=false;
 const report=()=>{const p=Math.min(100,Math.round(hdrProgress*20+fbxProgress*80));onProgress&&onProgress(p)};

 let envRT=null,mixer=null,walkAct=null,standAct=null,walkDur=1.0333,man=null,manScale=0.01;
 const manMats=[];
 const rigBones={};
 const allBones=[];
 let hipsStandPos=null;
 let poses=null;
 const cloudClipPlane=new THREE.Plane(new THREE.Vector3(0,1,0),9999);
 const tmpQ=new THREE.Quaternion(),tmpQ2=new THREE.Quaternion();
 const wRight=new THREE.Vector3(1,0,0),wFwd=new THREE.Vector3(0,0,-1);
 const sunColPurple=new THREE.Color(0xdcb4ff),sunColMid=new THREE.Color(0xffb47c),sunColPink=new THREE.Color(0xff9ad8),rimColTmp=new THREE.Color();
 const initialX=portalX-.12,initialZ=INITIAL_Z;

 // Pooled take-off puff sprites at feet (zero runtime allocations)
 const puffTex=rtex([[0,'rgba(248,218,248,0.58)'],[.42,'rgba(202,162,238,0.22)'],[1,'rgba(0,0,0,0)']]);
 const puffGroup=new THREE.Group();
 puffGroup.visible=false;
 scene.add(puffGroup);
 const puffs=Array.from({length:12},(_,idx)=>{
  const spMat=new THREE.SpriteMaterial({map:puffTex,transparent:true,opacity:0,depthWrite:false,fog:false});
  const sp=new THREE.Sprite(spMat);
  const a=(idx/12)*Math.PI*2;
  puffGroup.add(sp);
  return{sp,mat:spMat,vx:Math.cos(a)*(0.85+(idx%3)*0.38),vy:0.22+(idx%4)*0.14,vz:Math.sin(a)*(0.65+(idx%2)*0.32)-0.35,s0:0.42+(idx%3)*0.16};
 });

 // Pooled billowing cloud-entry occlusion bank around CLOUD_OCCLUDE_Y (swallows the diver organically)
 const entryCloudTex=rtex([[0,'rgba(210,168,204,0.92)'],[.46,'rgba(148,108,158,0.68)'],[.78,'rgba(92,66,118,0.26)'],[1,'rgba(0,0,0,0)']]);
 const entryCloudGroup=new THREE.Group();
 entryCloudGroup.visible=false;
 scene.add(entryCloudGroup);
 const entryClouds=Array.from({length:14},(_,idx)=>{
  const spMat=new THREE.SpriteMaterial({map:entryCloudTex,transparent:true,opacity:0,depthWrite:false,fog:false});
  const sp=new THREE.Sprite(spMat);
  sp.renderOrder=6;
  const a=(idx/14)*Math.PI*2+0.25;
  const rad=idx<4?0.25+idx*0.28:1.15+(idx%4)*0.55;
  entryCloudGroup.add(sp);
  return{sp,mat:spMat,ox:Math.cos(a)*rad*1.25,oy:(idx%3-1)*0.42,oz:Math.sin(a)*rad*0.85,s0:2.6+(idx%4)*0.85,drift:0.55+(idx%3)*0.32};
 });

 // Cheap wind-streak lines rushing upward during the accidental fall
 const windCount=18;
 const windPos=new Float32Array(windCount*6);
 const windSeeds=Array.from({length:windCount},(_,i)=>({
  x:portalX+((i%2===0?1:-1)*(1.3+(i*0.37)%3.8)),
  z:PATH_END_Z-0.8-((i*1.13)%7.0),
  y0:-1.8+((i*0.89)%5.6),
  len:0.65+(i%4)*0.35,
  spd:7.5+(i%5)*1.4
 }));
 const windGeo=new THREE.BufferGeometry();
 windGeo.setAttribute('position',new THREE.BufferAttribute(windPos,3));
 const windMat=new THREE.LineBasicMaterial({color:0xf3d8ff,transparent:true,opacity:0,depthWrite:false,fog:false});
 const windLines=new THREE.LineSegments(windGeo,windMat);
 windLines.visible=false;
 windLines.frustumCulled=false;
 windLines.renderOrder=5;
 scene.add(windLines);

 // ---- Stage 2 Deliberate Tower Jump, Parachute, Light Lift Beam & Giant Glass Form ----
 const parachute=createParachute(gov.settings);
 scene.add(parachute.group);

 const formWorld=createFormWorld(gov.settings.formTexW,gov.settings.formTexH);
 // Ledge takeoff ripple ring mesh (expands when planting final stride before leap!)
 const ledgeRipGeo=new THREE.RingGeometry(0.18,0.42,32);
 const ledgeRipMat=new THREE.MeshBasicMaterial({color:0xbceeff,transparent:true,opacity:0,blending:THREE.AdditiveBlending,depthWrite:false,side:THREE.DoubleSide,fog:false});
 const ledgeRipMesh=new THREE.Mesh(ledgeRipGeo,ledgeRipMat);
 ledgeRipMesh.rotation.x=-Math.PI/2;
 ledgeRipMesh.visible=false;
 scene.add(ledgeRipMesh);
 scene.add(formWorld.group);

 const glideStartY=USE_TOWER_JUMP?TOWER_FINAL_POS.y-GLIDE_FREEFALL_DROP:-14.0;
 const glideStartZ=USE_TOWER_JUMP?-63.0:PATH_END_Z-12.0;
 const formBaseY=glideStartY-GLIDE_SPAN_METERS-2.8;
 const formBaseZ=glideStartZ-4.5;
 formWorld.group.position.set(portalX,formBaseY,formBaseZ);

 // Vertical Light Lift Beam connecting path end (portalX, 0.84, PATH_END_Z) -> tower ring launch ledge
 const beamGroup=new THREE.Group();
 beamGroup.visible=false;
 scene.add(beamGroup);

 const beamGeo=new THREE.CylinderGeometry(0.68,0.88,1,24,1,true);
 const beamMat=new THREE.ShaderMaterial({
  transparent:true,depthWrite:false,side:THREE.DoubleSide,blending:THREE.AdditiveBlending,
  uniforms:{uTime:{value:0},uOpacity:{value:0}},
  vertexShader:`varying vec2 vUv;void main(){vUv=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.0);}`,
  fragmentShader:`
   precision highp float;uniform float uTime;uniform float uOpacity;varying vec2 vUv;
   void main(){
    float endFade=smoothstep(0.0,0.08,vUv.y)*smoothstep(1.0,0.92,vUv.y);
    float band=0.55+0.45*sin(vUv.y*24.0-uTime*5.2);
    float core=0.65+0.35*sin(vUv.x*37.7+uTime*1.8);
    vec3 col=mix(vec3(0.46,0.34,1.0),vec3(0.84,0.90,1.0),band*0.65);
    gl_FragColor=vec4(col,endFade*core*uOpacity*(0.24+0.14*band));
   }`
 });
 const beamCyl=new THREE.Mesh(beamGeo,beamMat);
 beamGroup.add(beamCyl);

 const beamDiscGeo=new THREE.RingGeometry(0.18,1.95,48);
 const beamDiscMat=new THREE.MeshBasicMaterial({color:0xcbb4ff,transparent:true,opacity:0,blending:THREE.AdditiveBlending,depthWrite:false,side:THREE.DoubleSide,fog:false});
 const beamDisc=new THREE.Mesh(beamDiscGeo,beamDiscMat);
 beamDisc.rotation.x=-Math.PI/2;
 beamDisc.position.set(portalX,0.858,PATH_END_Z);
 beamGroup.add(beamDisc);

 const beamMoteCount=48;
 const beamMotePos=new Float32Array(beamMoteCount*3);
 const beamMoteSeeds=Array.from({length:beamMoteCount},(_,i)=>({a:(i/beamMoteCount)*Math.PI*2,r:0.55+(i%5)*0.22,h:(i/beamMoteCount),spd:0.32+(i%4)*0.11}));
 const beamMoteGeo=new THREE.BufferGeometry();
 beamMoteGeo.setAttribute('position',new THREE.BufferAttribute(beamMotePos,3));
 const beamMoteMat=new THREE.PointsMaterial({color:0xf0e4ff,size:0.15,transparent:true,opacity:0,blending:THREE.AdditiveBlending,depthWrite:false,fog:false});
 const beamMotes=new THREE.Points(beamMoteGeo,beamMoteMat);
 beamMotes.frustumCulled=false;
 beamGroup.add(beamMotes);

 const fallCuesGroup=new THREE.Group();
 fallCuesGroup.visible=false;
 scene.add(fallCuesGroup);

 const dustCount=gov.settings.dustCount;
 const dustPos=new Float32Array(dustCount*3);
 const dustSeeds=new Float32Array(dustCount*3);
 for(let i=0;i<dustCount;i++){
  dustPos[i*3]=(Math.random()-0.5)*26;
  dustPos[i*3+1]=(Math.random()-0.5)*22;
  dustPos[i*3+2]=(Math.random()-0.5)*22;
  dustSeeds[i*3]=0.7+Math.random()*1.6;
  dustSeeds[i*3+1]=Math.random()*Math.PI*2;
  dustSeeds[i*3+2]=0.8+Math.random()*1.6;
 }
 const dustGeo=new THREE.BufferGeometry();
 dustGeo.setAttribute('position',new THREE.BufferAttribute(dustPos,3));
 dustGeo.setAttribute('aSeed',new THREE.BufferAttribute(dustSeeds,3));
 const dustMat=new THREE.ShaderMaterial({
  transparent:true,depthWrite:false,blending:THREE.AdditiveBlending,
  uniforms:{uTime:{value:0},uOffset:{value:0},uOpacity:{value:0}},
  vertexShader:`
   attribute vec3 aSeed;uniform float uTime;uniform float uOffset;
   varying float vA;
   void main(){
    vec3 p=position;
    p.y=mod(p.y+uOffset*aSeed.x*0.55+uTime*0.45+11.0,22.0)-11.0;
    p.x+=sin(uTime*0.5+aSeed.y)*0.5;
    vec4 mv=modelViewMatrix*vec4(p,1.0);
    gl_PointSize=clamp(aSeed.z*18.0/max(1.8,-mv.z),1.4,4.6);
    vA=smoothstep(20.0,4.0,-mv.z)*smoothstep(0.6,2.2,-mv.z);
    gl_Position=projectionMatrix*mv;
   }`,
  fragmentShader:`
   uniform float uOpacity;varying float vA;
   void main(){
    float d=length(gl_PointCoord-0.5);if(d>0.5)discard;
    float g=smoothstep(0.5,0.06,d)*vA*uOpacity;
    gl_FragColor=vec4(0.86,0.78,1.0,g);
   }`
 });
 const dustPoints=new THREE.Points(dustGeo,dustMat);
 dustPoints.frustumCulled=false;
 fallCuesGroup.add(dustPoints);

 const shaftTex=rtex([[0,'rgba(210,180,255,0.0)'],[.35,'rgba(190,162,255,0.16)'],[.65,'rgba(155,192,255,0.10)'],[1,'rgba(0,0,0,0)']]);
 const shaftMat=new THREE.MeshBasicMaterial({map:shaftTex,transparent:true,opacity:0,blending:THREE.AdditiveBlending,depthWrite:false,side:THREE.DoubleSide,fog:false});
 const shaftGeo=new THREE.PlaneGeometry(1.6,18);
 const shafts=Array.from({length:4},(_,i)=>{
  const m=new THREE.Mesh(shaftGeo,shaftMat);
  m.position.set((i%2===0?-1:1)*(3.2+i*1.2),0,-3.5-i*2.2);
  m.rotation.z=(i%2===0?0.12:-0.14);
  fallCuesGroup.add(m);
  return{m,y0:(i-1.5)*4.5,spd:0.42+i*0.14};
 });

 const wispMat=new THREE.SpriteMaterial({map:entryCloudTex,transparent:true,opacity:0,depthWrite:false,fog:false,color:0xa892dc});
 const wisps=Array.from({length:6},(_,i)=>{
  const sp=new THREE.Sprite(wispMat);
  const side=i%2===0?-1:1;
  sp.scale.set(9.5+i*1.8,2.6+i*0.35,1);
  fallCuesGroup.add(sp);
  return{sp,ox:side*(5.2+(i%3)*2.4),oz:-2.0-i*2.6,y0:-8+i*3.2,spd:0.48+i*0.16};
 });

 // Landing light motes lifting from body & sinking into form during touchdown dissolve
 const moteCount=gov.settings.moteCount;
 const motePos=new Float32Array(moteCount*3);
 const moteSeeds=Array.from({length:moteCount},(_,i)=>({
  a:(i/moteCount)*Math.PI*2+Math.random()*0.4,
  r:0.18+Math.random()*1.6,
  spd:1.2+Math.random()*2.2,
  yOff:Math.random()*0.8
 }));
 const moteGeo=new THREE.BufferGeometry();
 moteGeo.setAttribute('position',new THREE.BufferAttribute(motePos,3));
 const moteMat=new THREE.PointsMaterial({color:0xead8ff,size:0.14,transparent:true,opacity:0,blending:THREE.AdditiveBlending,depthWrite:false,fog:false});
 const motePoints=new THREE.Points(moteGeo,moteMat);
 motePoints.visible=false;
 motePoints.frustumCulled=false;
 formWorld.group.add(motePoints);

 // Smooth stair climbing height curve across the 4 concrete steps (0 -> 0.84m)
 const stepRamp=(z,edge)=>ez(cl(edge+.20-z,0,.30));
 const floorYAtZ=z=>0.21*(stepRamp(z,-2.23)+stepRamp(z,-2.67)+stepRamp(z,-3.11)+stepRamp(z,-3.55));

 const baseYaw=1.60;
 const pmrem=new THREE.PMREMGenerator(renderer);
 const hdrPromise=new Promise((resolve,reject)=>{
  new RGBELoader().load('/hdri/sunset.hdr',tex=>{
   if(disposed){tex.dispose();return resolve()}
   tex.mapping=THREE.EquirectangularReflectionMapping;
   hdrTex=tex;
   envRT=pmrem.fromEquirectangular(tex);
   scene.background=tex;
   scene.backgroundIntensity=.34;
   scene.environment=envRT.texture;
   scene.environmentIntensity=.26;
   if(scene.backgroundRotation){scene.backgroundRotation.y=baseYaw;scene.backgroundRotation.x=.03}
   if(scene.environmentRotation){scene.environmentRotation.y=baseYaw;scene.environmentRotation.x=.03}
   hdrProgress=1;report();resolve(tex);
  },e=>{if(e.total)hdrProgress=e.loaded/e.total;report()},reject);
 });

 const fbxPromise=new Promise((resolve,reject)=>{
  const onManLoaded=(fbx,clips)=>{
   if(disposed)return resolve();
   const box=new THREE.Box3().setFromObject(fbx),sz=new THREE.Vector3();
   box.getSize(sz);
   manScale=1.74/(sz.y||178);
   fbx.scale.setScalar(manScale);
   fbx.rotation.y=Math.PI;
   fbx.position.set(initialX,floorYAtZ(initialZ)-.014,initialZ);
   fbx.traverse(o=>{
    if(o.isBone){
     const n=o.name.toLowerCase();
     let key=null;
     if(/hips$/.test(n))key='hips';
     else if(/spine2$/.test(n))key='spine2';
     else if(/spine1$/.test(n))key='spine1';
     else if(/spine$/.test(n))key='spine';
     else if(/head$/.test(n))key='head';
     else if(/leftupleg$/.test(n))key='lUpLeg';
     else if(/rightupleg$/.test(n))key='rUpLeg';
     else if(/leftleg$/.test(n))key='lLeg';
     else if(/rightleg$/.test(n))key='rLeg';
     else if(/leftfoot$/.test(n))key='lFoot';
     else if(/rightfoot$/.test(n))key='rFoot';
     else if(/leftshoulder$/.test(n))key='lShoulder';
     else if(/rightshoulder$/.test(n))key='rShoulder';
     else if(/leftarm$/.test(n))key='lArm';
     else if(/rightarm$/.test(n))key='rArm';
     else if(/leftforearm$/.test(n))key='lForeArm';
     else if(/rightforearm$/.test(n))key='rForeArm';
     else if(/lefthand$/.test(n))key='lHand';
     else if(/righthand$/.test(n))key='rHand';
     allBones.push({bone:o,standQ:new THREE.Quaternion()});
     if(key&&!rigBones[key])rigBones[key]={bone:o,standQ:new THREE.Quaternion(),axRight:new THREE.Vector3(1,0,0),axFwd:new THREE.Vector3(0,0,-1)};
    }
    if(o.isMesh){
     o.castShadow=true;o.receiveShadow=false;o.frustumCulled=false;
     const src=Array.isArray(o.material)?o.material:[o.material];
     const next=src.map(()=>{
      // Pure silhouette black diffuse with dielectric warm grazing rim light; clipped cleanly by cloud plane during dive
      const std=new THREE.MeshStandardMaterial({
       color:0x000000,roughness:.46,metalness:.0,
       envMapIntensity:0,fog:false,
       transparent:reduced,opacity:1,
       clippingPlanes:[cloudClipPlane]
      });
      manMats.push(std);return std;
     });
     o.material=Array.isArray(o.material)?next:next[0];
    }
   });
   if(clips&&clips.length){
    const clip=clips[0];
    walkDur=clip.duration||1.0333;
    const tR=0.086,tL=tR+walkDur*0.5;
    const sTracks=clip.tracks.map(tr=>{
     const interp=tr.createInterpolant(),n=tr.name.toLowerCase();
     const isL=/left(upleg|leg|foot|toe)/.test(n),isR=/right(upleg|leg|foot|toe)/.test(n);
     const a=interp.evaluate(isL?tL:tR),b=interp.evaluate(isR?tR:tL);
     if(tr.ValueTypeName==='quaternion'){
      const q1=new THREE.Quaternion(a[0],a[1],a[2],a[3]),q2=new THREE.Quaternion(b[0],b[1],b[2],b[3]);
      q1.slerp(q2,0.5);
      return new THREE.QuaternionKeyframeTrack(tr.name,[0],[q1.x,q1.y,q1.z,q1.w]);
     }
     const v=[];for(let i=0;i<a.length;i++)v.push((a[i]+b[i])*0.5);
     return new THREE.VectorKeyframeTrack(tr.name,[0],v);
    });
    const standClip=new THREE.AnimationClip('stand',0,sTracks);
    mixer=new THREE.AnimationMixer(fbx);
    standAct=mixer.clipAction(standClip);
    walkAct=mixer.clipAction(clip);
    standAct.play();walkAct.play();
    standAct.setEffectiveWeight(1);walkAct.setEffectiveWeight(0);
    mixer.setTime(0);
    fbx.updateMatrixWorld(true);
    for(let bi=0;bi<allBones.length;bi++){
     allBones[bi].standQ.copy(allBones[bi].bone.quaternion);
    }
    if(rigBones.hips)hipsStandPos=rigBones.hips.bone.position.clone();
    for(const key of Object.keys(rigBones)){
     const entry=rigBones[key];
     entry.standQ.copy(entry.bone.quaternion);
     entry.bone.getWorldQuaternion(tmpQ);
     tmpQ.invert();
     entry.axRight.copy(wRight).applyQuaternion(tmpQ).normalize();
     entry.axFwd.copy(wFwd).applyQuaternion(tmpQ).normalize();
    }
    // Precompute keyed pose quaternions from the captured stand pose (zero runtime allocations)
    const buildPose=spec=>{
     const out={};
     for(const key of Object.keys(rigBones)){
      const entry=rigBones[key];
      const q=entry.standQ.clone();
      const s=spec[key];
      if(s){
       if(s.out){tmpQ2.setFromAxisAngle(entry.axFwd,s.out);q.multiply(tmpQ2);}
       if(s.fwd){tmpQ2.setFromAxisAngle(entry.axRight,s.fwd);q.multiply(tmpQ2);}
      }
      out[key]=q;
     }
     return out;
    };
    poses={
     stand:buildPose({}),
     lookDown:buildPose({
      spine:{fwd:-0.14},spine1:{fwd:-0.10},head:{fwd:-0.42},
      lArm:{fwd:-0.08,out:0.16},rArm:{fwd:-0.08,out:-0.16},
      lForeArm:{fwd:-0.18},rForeArm:{fwd:-0.18}
     }),
     leapOff:buildPose({
      spine:{fwd:-0.26},spine1:{fwd:-0.18},head:{fwd:-0.22},
      lUpLeg:{fwd:-0.42,out:0.10},lLeg:{fwd:0.25},
      rUpLeg:{fwd:0.26,out:-0.10},rLeg:{fwd:0.42},
      lShoulder:{out:0.16},rShoulder:{out:-0.16},
      lArm:{fwd:-0.55,out:1.25},rArm:{fwd:-0.55,out:-1.25},
      lForeArm:{fwd:-0.28},rForeArm:{fwd:-0.28}
     }),
     // Athletic arched belly-down skydiver (elbows out, hands near head, knees bent — NOT limp!)
     skydiver:buildPose({
      spine:{fwd:0.22},spine1:{fwd:0.18},spine2:{fwd:0.12},head:{fwd:0.32},
      lUpLeg:{fwd:0.34,out:0.22},lLeg:{fwd:-0.88},lFoot:{fwd:0.20},
      rUpLeg:{fwd:0.34,out:-0.22},rLeg:{fwd:-0.88},rFoot:{fwd:0.20},
      lShoulder:{out:0.18},rShoulder:{out:-0.18},
      lArm:{fwd:-1.18,out:1.28},lForeArm:{fwd:-1.15},
      rArm:{fwd:-1.18,out:-1.28},rForeArm:{fwd:-1.15}
     }),
     // Right hand reaches back to pull pilot chute
     reachPilot:buildPose({
      spine:{fwd:0.16},spine1:{fwd:0.14},head:{fwd:0.22},
      lUpLeg:{fwd:0.26,out:0.20},lLeg:{fwd:-0.78},
      rUpLeg:{fwd:0.26,out:-0.20},rLeg:{fwd:-0.78},
      lArm:{fwd:-1.25,out:1.15},lForeArm:{fwd:-1.05},
      rArm:{fwd:0.85,out:-0.62},rForeArm:{fwd:-0.95}
     }),
     // Upright alive parachute glide pose (hands holding toggles/risers above shoulders, legs relaxed)
     glide:buildPose({
      spine:{fwd:0.04},spine1:{fwd:0.02},head:{fwd:0.06},
      lUpLeg:{fwd:-0.28,out:0.08},lLeg:{fwd:0.34},lFoot:{fwd:0.14},
      rUpLeg:{fwd:-0.18,out:-0.08},rLeg:{fwd:0.28},rFoot:{fwd:0.10},
      lShoulder:{out:0.14},rShoulder:{out:-0.14},
      lArm:{fwd:-2.15,out:0.42},lForeArm:{fwd:-0.55},
      rArm:{fwd:-2.15,out:-0.42},rForeArm:{fwd:-0.55}
     }),
     // Tight tuck for frontflip/backflip somersault!
     tuck:buildPose({
      spine:{fwd:-0.55},spine1:{fwd:-0.52},spine2:{fwd:-0.40},head:{fwd:-0.55},
      lUpLeg:{fwd:-1.45,out:0.12},lLeg:{fwd:1.85},lFoot:{fwd:0.25},
      rUpLeg:{fwd:-1.45,out:-0.12},rLeg:{fwd:1.85},rFoot:{fwd:0.25},
      lShoulder:{out:0.08},rShoulder:{out:-0.08},
      lArm:{fwd:-1.05,out:0.15},lForeArm:{fwd:-0.85},
      rArm:{fwd:-1.05,out:-0.15},rForeArm:{fwd:-0.85}
     }),
     swandive:buildPose({
      spine:{fwd:0.28},spine1:{fwd:0.22},head:{fwd:0.35},
      lUpLeg:{fwd:0.22,out:0.18},lLeg:{fwd:-0.25},
      rUpLeg:{fwd:0.22,out:-0.18},rLeg:{fwd:-0.25},
      lArm:{fwd:-0.35,out:1.48},lForeArm:{fwd:-0.12},
      rArm:{fwd:-0.35,out:-1.48},rForeArm:{fwd:-0.12}
     }),
     // Landing flare: arms pull toggles down beside hips, legs extend forward ready to touch down on feet
     flare:buildPose({
      spine:{fwd:-0.14},spine1:{fwd:-0.08},head:{fwd:-0.18},
      lUpLeg:{fwd:-0.52,out:0.08},lLeg:{fwd:0.22},lFoot:{fwd:-0.18},
      rUpLeg:{fwd:-0.48,out:-0.08},rLeg:{fwd:0.20},rFoot:{fwd:-0.18},
      lShoulder:{out:0.10},rShoulder:{out:-0.10},
      lArm:{fwd:-0.95,out:0.48},lForeArm:{fwd:-0.95},
      rArm:{fwd:-0.95,out:-0.48},rForeArm:{fwd:-0.95}
     })
    };
   }
   // Attach sleek contoured parachute container rig & cyan trim to spine2
   if(rigBones.spine2){
    const ws=new THREE.Vector3();rigBones.spine2.bone.getWorldScale(ws);
    const invS=1/Math.max(1e-4,ws.x);
    const rigPack=new THREE.Group();
    const packMat=new THREE.MeshStandardMaterial({color:0x0b0e18,roughness:0.62,metalness:0.18});
    const trimMat=new THREE.MeshBasicMaterial({color:0x5ce2ff});
    const packBox=new THREE.Mesh(new THREE.BoxGeometry(0.21,0.34,0.095),packMat);
    packBox.position.set(0,-0.03,-0.125);
    const trimLine=new THREE.Mesh(new THREE.BoxGeometry(0.214,0.015,0.102),trimMat);
    trimLine.position.set(0,0.105,-0.125);
    const strapL=new THREE.Mesh(new THREE.BoxGeometry(0.028,0.28,0.018),packMat);
    strapL.position.set(-0.075,0.02,-0.04);
    const strapR=strapL.clone();strapR.position.x=0.075;
    const rib=new THREE.Mesh(new THREE.BoxGeometry(0.16,0.018,0.014),packMat);
    rib.position.set(0,-0.09,-0.174);
    rigPack.add(packBox,trimLine,strapL,strapR,rib);
    rigPack.scale.setScalar(invS);
    rigBones.spine2.bone.add(rigPack);
    rigPack.visible=false;
    fbx.userData.rigPack=rigPack;
   }
   man=fbx;scene.add(man);
   fbxProgress=1;report();resolve(fbx);
  };
  new GLTFLoader().load('/models/man.glb',gltf=>{
   if(disposed)return resolve();
   onManLoaded(gltf.scene,gltf.animations);
  },e=>{if(e.total)fbxProgress=e.loaded/e.total;report()},()=>{
   // Fallback to legacy FBX if GLB is missing
   new FBXLoader().load('/models/man.fbx',fbx=>{
    if(disposed)return resolve();
    onManLoaded(fbx,fbx.animations);
   },e=>{if(e.total)fbxProgress=e.loaded/e.total;report()},reject);
  });
 });

 const q=new URLSearchParams(location.search);
 const tParam=Number(q.get('t'));
 const rawStepParam=q.has('step')?Math.round(Number(q.get('step'))||0):null;
 const fallParam=q.has('fall')?cl(Number(q.get('fall'))||0,0,1):null;
 const stepParam=rawStepParam!==null?Math.max(0,Math.min(STAGE1_MAX_STEP,rawStepParam)):null;
 const jParam=q.has('j')?Math.min(1,Math.max(0,Number(q.get('j'))||0)):null;
 const initStop=stepParam!==null?getStopState(stepParam):(jParam!==null?{step:0,j:jParam,z:evaluateWalkZ(jParam)}:getStopState(0));
 let animSec=Number.isFinite(tParam)&&tParam>0?tParam/1000:0;
 let curStep=initStop.step,targetStep=initStop.step,curJ=initStop.j,curMz=initStop.z,walkWeight=0;
 let activePlan=null,walkElapsed=0,walking=false;
 let walkFromStep=initStop.step,walkFromZ=initStop.z,walkToZ=initStop.z,walkP=0;

 // Stage 2 deliberate state machine:
 // mode: 'walk' (steps 0..6) | 'jump' (lift -> intent -> freefall -> deploy) | 'glide' (stations 7..10, holds!) | 'landing' (approach -> flare -> pitchUp -> rest)
 let mode='walk';
 let jumpT=0,jumpDone=false,jumpVisited=false;
 let glidePos=0;          // 0=ABOUT(7), 1=PROCESS(8), 2=EFFICIENCY(9), 3=CONTACT(10), 4=REGISTER(11)
 let glideTime=0;
 let glideActive=null;    // {fromPos, toPos, fromStep, toStep, elapsed, duration}
 let glideStation=7;      // active station when holding
 let holdDrift=0;         // gentle calm living drift (m) while holding at a station
 let landT=0,landDone=false;
 let formCrossfade=0;     // 0..1 HTML crossfade after pitchUp
 let formCrossfading=false;
 let fallUserInteracted=false;
 let reverseWalkViolations=0,cutCount=0;
 let pendingDescentCb=null;

 const ptr={x:0,y:0,tx:0,ty:0};
 const tmpLSh=new THREE.Vector3(),tmpRSh=new THREE.Vector3();
 const tmpLedge=new THREE.Vector3(),tmpLedgeEdge=new THREE.Vector3();
 const tmpHeadQ=new THREE.Quaternion(),tmpYAx=new THREE.Vector3(0,1,0);
 const lagState={swX:0,swZ:0,vSwX:0,vSwZ:0};
 const resetLagState=()=>{lagState.swX=lagState.swZ=lagState.vSwX=lagState.vSwZ=0;};

 const rotBoneAdd=(entry,axisVec,rad)=>{
  if(!entry||Math.abs(rad)<1e-4)return;
  tmpQ2.setFromAxisAngle(axisVec,rad);
  entry.bone.quaternion.multiply(tmpQ2);
 };

 const blendPose=(nameA,nameB,u)=>{
  if(!poses||!rigBones)return;
  for(let bi=0;bi<allBones.length;bi++)allBones[bi].bone.quaternion.copy(allBones[bi].standQ);
  if(rigBones.hips&&hipsStandPos)rigBones.hips.bone.position.copy(hipsStandPos);
  const pA=poses[nameA]||poses.stand,pB=poses[nameB]||poses.stand;
  const k=cl(u,0,1);
  for(const key of Object.keys(rigBones)){
   if(pA[key]&&pB[key])rigBones[key].bone.quaternion.slerpQuaternions(pA[key],pB[key],k);
  }
 };

 let jumpSpeedMult=1;
 let brakeDeflect=0;
 const tmpLHand=new THREE.Vector3(),tmpRHand=new THREE.Vector3();
 const tmpEuler=new THREE.Euler(0,0,0);

 const getJumpPhase=()=>{
  if(mode!=='jump')return 'none';
  const lD=USE_TOWER_JUMP?LIFT_SEC:0;
  const hD=USE_TOWER_JUMP?HERO_SHOT_SEC:0;
  if(USE_TOWER_JUMP&&jumpT<lD)return 'lift';
  if(USE_TOWER_JUMP&&jumpT<lD+hD)return 'heroShot';
  if(jumpT<lD+hD+INTENT_SEC)return 'intent';
  if(jumpT<lD+hD+INTENT_SEC+RUN_UP_SEC)return 'runUp';
  if(jumpT<lD+hD+INTENT_SEC+RUN_UP_SEC+LEAP_FLIP_SEC)return 'leapFlip';
  if(jumpT<lD+hD+INTENT_SEC+RUN_UP_SEC+LEAP_FLIP_SEC+FREEFALL_SEC)return 'freefall';
  return 'deploy';
 };

 const getLandingPhase=()=>{
  if(mode!=='landing'&&!landDone)return 'none';
  if(landDone)return formCrossfading?'crossfade':'rest';
  if(landT<LANDING_APPROACH_SEC)return 'approach';
  if(landT<LANDING_APPROACH_SEC+LANDING_FLARE_SEC)return 'flare';
  return 'pitchUp';
 };

 const getFallInfo=()=>{
  const active=mode==='glide'||mode==='landing'||landDone;
  const f=cl(glidePos/4,0,1);
  const gp=glideActive?easeInOutCubic(cl(glideActive.elapsed/glideActive.duration,0,1)):1;
  const lpPh=getLandingPhase();
  const pitchU=mode==='landing'?ez(cl((landT-LANDING_APPROACH_SEC-LANDING_FLARE_SEC)/FORM_PITCH_UP_SEC,0,1)):(landDone?1:0);
  return{
   active,mode,jumpPhase:getJumpPhase(),jumpT,
   station:glideStation,
   targetStation:glideActive?glideActive.toStep:(mode==='landing'||landDone?11:glideStation),
   gliding:Boolean(glideActive),glideP:gp,f,landingPhase:lpPh,pitchUpProg:pitchU,
   formCrossfade:landDone?formCrossfade:0,rest:landDone&&formCrossfade>=1,
   interacted:fallUserInteracted,tier:gov.tier
  };
 };

 function readAttachPoints(outLS,outRS,outLH,outRH){
  if(rigBones.lShoulder)rigBones.lShoulder.bone.getWorldPosition(outLS);
  else if(man)outLS.set(man.position.x-0.2,man.position.y+1.45,man.position.z);
  if(rigBones.rShoulder)rigBones.rShoulder.bone.getWorldPosition(outRS);
  else if(man)outRS.set(man.position.x+0.2,man.position.y+1.45,man.position.z);
  if(rigBones.lHand)rigBones.lHand.bone.getWorldPosition(outLH);
  else outLH.copy(outLS);
  if(rigBones.rHand)rigBones.rHand.bone.getWorldPosition(outRH);
  else outRH.copy(outRS);
 }

 const setPathUniforms=(op,pm,cc,mood)=>{
  if(useRealRefl&&pathReflector.material.uniforms){
   pathReflector.material.uniforms.uOpacity.value=op;
   pathReflector.material.uniforms.uPortalMask.value=pm;
   pathReflector.material.uniforms.uCloudCut.value=cc;
   pathReflector.material.uniforms.uMood.value=mood;
  }else if(pathReflector.material){
   pathReflector.material.opacity=op;
  }
 };

 function applyJourney(j,mz,blend,nowSec,dt=0.016){
  const kIntro=reduced?0:ez(cl(animSec/8,0,1));
  const introMix=1-cl(j,0,0.05);
  const isMob=innerWidth<=768;

  const mx=lp(initialX,portalX,ez(cl(j,0,0.08)));
  const groundY=floorYAtZ(mz);
  cloudClipPlane.constant=9999;
  puffGroup.visible=false;
  entryCloudGroup.visible=false;
  ledgeRipMesh.visible=false;

  // Toggle container rig pack visibility ONLY during tower jump / glide / flare
  if(man?.userData?.rigPack){
   man.userData.rigPack.visible=(mode==='jump'&&getJumpPhase()!=='lift')||mode==='glide'||(mode==='landing'&&getLandingPhase()!=='pitchUp');
  }

  // ---- MODE: STYLISH TOWER JUMP + 5-STAGE PARACHUTE DEPLOY ----
  if(mode==='jump'){
   const lD=USE_TOWER_JUMP?LIFT_SEC:0;
   const hD=USE_TOWER_JUMP?HERO_SHOT_SEC:0;
   const jPh=getJumpPhase();
   const tHero=Math.max(0,jumpT-lD);
   const tInt=Math.max(0,jumpT-lD-hD);
   const tRun=Math.max(0,jumpT-lD-hD-INTENT_SEC);
   const tFlip=Math.max(0,jumpT-lD-hD-INTENT_SEC-RUN_UP_SEC);
   const tFF=Math.max(0,jumpT-lD-hD-INTENT_SEC-RUN_UP_SEC-LEAP_FLIP_SEC);
   const tDep=Math.max(0,jumpT-lD-hD-INTENT_SEC-RUN_UP_SEC-LEAP_FLIP_SEC-FREEFALL_SEC);

   portalGroup.visible=false;plazaGroup.visible=false;passGlow.visible=false;
   pathGroup.visible=jPh==='lift';
   if(pathGroup.visible){
    pathReflector.position.z=useRealRefl?Math.min(-125.5,PATH_END_Z-115):-37;
    setPathUniforms(1,0,1,1);
   }
   blobShadow.visible=false;

   const twShow=jPh==='lift'||jPh==='heroShot'||jPh==='intent'||jPh==='runUp'||jPh==='leapFlip'||jPh==='freefall';
   const twOp=jPh==='freefall'?Math.max(0,1-tFF/FREEFALL_SEC*1.15):(twShow?1:0);
   tower.update(1.0,twOp,1.0,USE_TOWER_JUMP);
   if(jPh==='freefall')tower.group.position.y=TOWER_FINAL_POS.y+easeInQuad(cl(tFF/FREEFALL_SEC,0,1))*22.0;
   tower.getLedgeWorldPos(tmpLedge,false);
   tower.getLedgeWorldPos(tmpLedgeEdge,true);

   const baseStartY=groundY;
   let manX=portalX,manY=baseStartY,manZ=PATH_END_Z-0.2;
   let mRx=0,mRy=Math.PI,mRz=0;
   let paraOp=0,paraSX=0.05,paraSY=0.05,paraSZ=0.05,paraRip=0.2,pilotOut=0,bagOut=0,linePay=0,sliderFrac=0,lineSlack=0,flarePitch=0;
   let fovTarget=BASE_FOV,twilightAmt=0;
   let camPX=portalX,camPY=groundY+1.6,camPZ=PATH_END_Z+5.4;
   let lookX=portalX,lookY=groundY+1.4,lookZ=PATH_END_Z-6;

   if(jPh==='lift'){
    const u=easeInOutCubic(cl(jumpT/Math.max(0.1,LIFT_SEC),0,1));
    manX=lp(portalX,tmpLedge.x,u);manY=lp(baseStartY,tmpLedge.y,u);manZ=lp(PATH_END_Z-0.2,tmpLedge.z,u);
    if(mixer&&walkAct&&standAct){walkAct.setEffectiveWeight(0);standAct.setEffectiveWeight(1);mixer.update(0);}
    beamGroup.visible=true;
    const dx=tmpLedge.x-portalX,dy=tmpLedge.y-0.84,dz=tmpLedge.z-PATH_END_Z;
    const len=Math.max(1,Math.hypot(dx,dy,dz));
    beamCyl.position.set(portalX+dx*0.5,0.84+dy*0.5,PATH_END_Z+dz*0.5);
    beamCyl.scale.set(1,len,1);beamCyl.rotation.set(Math.atan2(dz,dy),0,0);
    const bOp=Math.sin(Math.min(1,jumpT/0.4)*Math.PI*0.5)*(1-ez(cl(u,0.88,1.0))*0.45);
    beamMat.uniforms.uTime.value=nowSec;beamMat.uniforms.uOpacity.value=bOp;
    beamDiscMat.opacity=bOp*0.72;beamMoteMat.opacity=bOp*0.9;
    for(let i=0;i<beamMoteCount;i++){
     const ms=beamMoteSeeds[i],f=((ms.h+nowSec*ms.spd)%1),o=i*3;
     beamMotePos[o]=portalX+dx*f+Math.cos(ms.a+nowSec*2.4+f*5)*ms.r;
     beamMotePos[o+1]=0.86+dy*f;
     beamMotePos[o+2]=PATH_END_Z+dz*f+Math.sin(ms.a+nowSec*2.4+f*5)*ms.r;
    }
    beamMoteGeo.attributes.position.needsUpdate=true;
    camPX=lp(portalX+4.2,tmpLedge.x+9.2,u);camPY=lp(groundY+2.4,manY-1.6,u);camPZ=lp(PATH_END_Z+12.5,tmpLedge.z+17.5,u);
    lookX=lp(portalX,tmpLedge.x,u);lookY=lp(groundY+6.0,manY+2.6,u);lookZ=lp(PATH_END_Z-2.0,tmpLedge.z-2.0,u);
    windLines.visible=false;
   }else if(jPh==='heroShot'){
    beamGroup.visible=false;windLines.visible=false;
    const u=ez(cl(tHero/HERO_SHOT_SEC,0,1));
    manX=tmpLedge.x;manY=tmpLedge.y;manZ=tmpLedge.z;mRy=0;
    if(mixer&&walkAct&&standAct){walkAct.setEffectiveWeight(0);standAct.setEffectiveWeight(1);mixer.update(0);}
    // Low-angle hero silhouette push-in against sunset clouds!
    camPX=lp(tmpLedge.x+2.6,tmpLedge.x+1.9,u);
    camPY=tmpLedge.y+0.55;
    camPZ=lp(tmpLedge.z-5.6,tmpLedge.z-4.0,u);
    lookX=manX;lookY=manY+1.25;lookZ=manZ;
   }else if(jPh==='intent'){
    beamGroup.visible=false;windLines.visible=false;
    const u=cl(tInt/INTENT_SEC,0,1);
    const edge=USE_TOWER_JUMP?tmpLedgeEdge:{x:portalX,y:baseStartY,z:PATH_END_Z-2.0};
    const orig=USE_TOWER_JUMP?tmpLedge:{x:portalX,y:baseStartY,z:PATH_END_Z-0.2};
    const dirZ=USE_TOWER_JUMP?1:-1;mRy=USE_TOWER_JUMP?0:Math.PI;
    if(u<0.45){
     const s=ez(u/0.45);
     manX=lp(orig.x,edge.x,s);manY=orig.y;manZ=lp(orig.z,edge.z-dirZ*0.5,s);
     if(mixer&&walkAct&&standAct){walkAct.setEffectiveWeight(0);standAct.setEffectiveWeight(0);blendPose('stand','lookDown',s);}
    }else if(u<0.78){
     const b=Math.sin((u-0.45)/0.33*Math.PI);
     manX=edge.x;manY=edge.y;manZ=edge.z-dirZ*0.5;
     if(mixer&&walkAct&&standAct){
      walkAct.setEffectiveWeight(0);standAct.setEffectiveWeight(0);blendPose('lookDown','stand',b*0.7);
      rotBoneAdd(rigBones.lShoulder,rigBones.lShoulder?.axFwd,-b*0.18);
      rotBoneAdd(rigBones.rShoulder,rigBones.rShoulder?.axFwd,b*0.18);
     }
    }else{
     // Step back for confident run-up!
     const b=ez((u-0.78)/0.22);
     manX=orig.x;manY=orig.y;manZ=lp(edge.z-dirZ*0.5,orig.z-dirZ*1.3,b);
     if(mixer&&walkAct&&standAct){walkAct.setEffectiveWeight(0);standAct.setEffectiveWeight(1);mixer.update(0);}
    }
    camPX=edge.x+(USE_TOWER_JUMP?5.8:3.0);camPY=edge.y+2.2;camPZ=edge.z+(USE_TOWER_JUMP?-6.2:6.4);
    lookX=manX;lookY=manY+0.8;lookZ=manZ+dirZ*0.5;
   }else if(jPh==='runUp'){
    beamGroup.visible=false;windLines.visible=false;
    const u=easeInQuad(cl(tRun/RUN_UP_SEC,0,1));
    const orig=USE_TOWER_JUMP?tmpLedge:{x:portalX,y:baseStartY,z:PATH_END_Z-0.2};
    const edge=USE_TOWER_JUMP?tmpLedgeEdge:{x:portalX,y:baseStartY,z:PATH_END_Z-2.0};
    const dirZ=USE_TOWER_JUMP?1:-1;mRy=USE_TOWER_JUMP?0:Math.PI;
    manX=orig.x;manY=orig.y;manZ=lp(orig.z-dirZ*1.3,edge.z,u);
    if(mixer&&walkAct&&standAct){
     standAct.setEffectiveWeight(0);walkAct.setEffectiveWeight(1);
     walkAct.time=((u*1.5)%1)*walkDur;mixer.update(0);
    }
    // Ledge takeoff ripple ring on final plant stride
    if(u>0.65){
     const ru=(u-0.65)/0.35;
     ledgeRipMesh.visible=true;ledgeRipMesh.position.set(edge.x,edge.y+0.03,edge.z);
     ledgeRipMesh.scale.setScalar(0.6+ru*4.2);ledgeRipMat.opacity=(1-ru)*0.85;
    }
    camPX=edge.x+(USE_TOWER_JUMP?5.2:2.8);camPY=edge.y+1.6;camPZ=edge.z+(USE_TOWER_JUMP?3.8:-3.8);
    lookX=manX;lookY=manY+0.9;lookZ=manZ;
   }else if(jPh==='leapFlip'){
    // Leap with slow-motion apex + frontflip/backflip tuck (or swandive) + +6° FOV punch!
    beamGroup.visible=false;
    const u=cl(tFlip/LEAP_FLIP_SEC,0,1);
    const edge=USE_TOWER_JUMP?tmpLedgeEdge:{x:portalX,y:baseStartY,z:PATH_END_Z-2.0};
    const dirZ=USE_TOWER_JUMP?1:-1;
    manX=edge.x;manY=edge.y+Math.sin(u*Math.PI)*2.4-u*u*3.2;manZ=edge.z+dirZ*u*5.4;
    if(JUMP_STYLE==='swandive'){
     mRy=USE_TOWER_JUMP?0:Math.PI;
     mRx=lp(0.2,Math.PI*0.42,ez(u));
     if(mixer&&walkAct&&standAct){walkAct.setEffectiveWeight(0);standAct.setEffectiveWeight(0);blendPose('leapOff','swandive',ez(cl(u,0,0.65)));}
    }else{
     const sign=JUMP_STYLE==='backflip'?-1:1;
     const flipAng=easeInOutCubic(u)*Math.PI*2*sign;
     mRy=USE_TOWER_JUMP?0:Math.PI;
     mRx=flipAng;
     if(mixer&&walkAct&&standAct){
      walkAct.setEffectiveWeight(0);standAct.setEffectiveWeight(0);
      if(u<0.18)blendPose('stand','tuck',u/0.18);
      else if(u<0.74)blendPose('tuck','tuck',1);
      else blendPose('tuck','skydiver',(u-0.74)/0.26);
     }
    }
    const slowBell=Math.sin(u*Math.PI);
    fovTarget=BASE_FOV+6.0*slowBell;
    twilightAmt=u*0.30;
    camPX=manX+5.4*(1-u*0.45);camPY=manY+1.4+u*2.0;camPZ=manZ+(USE_TOWER_JUMP?6.4:-6.4);
    lookX=manX;lookY=manY+0.2;lookZ=manZ;
    windLines.visible=u>0.5;
    if(windLines.visible){windMat.opacity=(u-0.5)*0.6;}
   }else if(jPh==='freefall'){
    beamGroup.visible=false;
    const u=cl(tFF/FREEFALL_SEC,0,1);
    const edge=USE_TOWER_JUMP?tmpLedgeEdge:{x:portalX,y:baseStartY,z:PATH_END_Z-2.0};
    const dirZ=USE_TOWER_JUMP?1:-1;
    manX=portalX+Math.sin(tFF*1.4)*0.32;
    manY=lp(edge.y-1.0,glideStartY+7.0,easeInQuad(u)*0.82+u*0.18);
    manZ=lp(edge.z+dirZ*5.4,glideStartZ,ez(cl(u,0,0.8)));
    mRx=lp(-Math.PI*0.36,-Math.PI*0.44,ez(cl(u,0,0.35)));
    mRy=Math.PI+Math.sin(tFF*1.6)*0.22;
    mRz=Math.cos(tFF*1.2)*0.09;
    if(mixer&&walkAct&&standAct){walkAct.setEffectiveWeight(0);standAct.setEffectiveWeight(0);blendPose('skydiver','skydiver',1);}
    twilightAmt=lp(0.30,0.84,u);
    fovTarget=lp(BASE_FOV+4.5,BASE_FOV+3.5,u);
    camPX=manX+Math.sin(tFF*0.7)*0.45;camPY=manY+4.2;camPZ=manZ+6.0;
    lookX=manX;lookY=manY-1.6;lookZ=manZ-1.2;
    windLines.visible=true;windMat.opacity=ez(cl(u,0,0.2))*0.56;
    for(let i=0;i<windCount;i++){
     const ws=windSeeds[i],wy=manY-3.0+((ws.y0+tFF*15.0+i*0.9)%8.5),o=i*6;
     windPos[o]=manX+(ws.x-portalX)*0.8;windPos[o+1]=wy;windPos[o+2]=manZ+(i%3-1)*2.0;
     windPos[o+3]=windPos[o];windPos[o+4]=wy+ws.len*1.9;windPos[o+5]=windPos[o+2];
    }
    windGeo.attributes.position.needsUpdate=true;
   }else{
    // 5-STAGE REALISTIC PARACHUTE DEPLOYMENT (pilot -> bridle/bag -> line stretch -> slider drop & nose-first unfurl -> shock -> glide)
    beamGroup.visible=false;
    const u=cl(tDep/DEPLOY_SEC,0,1);
    pilotOut=cl(u/0.24,0,1);
    bagOut=cl((u-0.20)/0.24,0,1);
    linePay=cl((u-0.34)/0.24,0,1);
    lineSlack=1-ez(cl(u,0.52,0.80));
    const infU=cl((u-0.56)/0.34,0,1);
    sliderFrac=cl((u-0.60)/0.34,0,1);
    // Nose-first uneven cell inflation with opening shock overshoot
    const infE=infU<=0?0:(infU<0.72?lp(0.08,1.09,easeOutQuad(infU/0.72)):lp(1.09,1.0,ez((infU-0.72)/0.28)));
    paraSX=infU<=0?0.10:infE;
    paraSY=infU<=0?0.06:lp(0.35,1.0,easeOutQuad(infU));
    paraSZ=infU<=0?0.12:infE;
    paraOp=cl((u-0.46)/0.14,0,1);
    paraRip=lp(0.95,0.22,ez(cl(u,0.68,1.0)));

    manX=portalX;manY=lp(glideStartY+7.0,glideStartY,easeOutQuad(u));manZ=glideStartZ;
    // Opening shock jolt & body swing upright
    const shock=Math.sin(Math.max(0,u-0.66)*30)*Math.exp(-Math.max(0,u-0.66)*11)*0.55;
    mRx=lp(-Math.PI*0.44,0.0,ez(cl(u,0.54,0.92)))+shock*0.18;
    mRy=Math.PI+Math.sin(u*Math.PI)*0.10;mRz=0;
    if(mixer&&walkAct&&standAct){
     walkAct.setEffectiveWeight(0);standAct.setEffectiveWeight(0);
     if(u<0.24)blendPose('skydiver','reachPilot',cl(u/0.18,0,1));
     else if(u<0.58)blendPose('reachPilot','skydiver',cl((u-0.24)/0.22,0,1));
     else blendPose('skydiver','glide',ez(cl((u-0.58)/0.34,0,1)));
    }
    const snapCam=ez(cl(u,0.52,0.96));
    twilightAmt=lp(0.84,0.88,u);
    fovTarget=lp(BASE_FOV+3.5,BASE_FOV,ez(cl(u,0.55,0.95)));
    camPX=manX;camPY=lp(manY+4.2,manY+0.85,snapCam)+shock*0.45;camPZ=lp(manZ+6.0,manZ+10.8,snapCam);
    lookX=manX;lookY=lp(manY-1.6,manY+2.25,snapCam);lookZ=manZ;
    windLines.visible=u<0.68;windMat.opacity=Math.max(0,0.52*(1-u/0.66));
    if(windLines.visible){
     for(let i=0;i<windCount;i++){
      const ws=windSeeds[i],wy=manY-2.8+((ws.y0+tDep*9.0+i*0.9)%8.0),o=i*6;
      windPos[o]=manX+(ws.x-portalX)*0.8;windPos[o+1]=wy;windPos[o+2]=manZ+(i%3-1)*2.0;
      windPos[o+3]=windPos[o];windPos[o+4]=wy+ws.len*1.3;windPos[o+5]=windPos[o+2];
     }
     windGeo.attributes.position.needsUpdate=true;
    }
   }

   if(man){man.visible=true;man.position.set(manX,manY,manZ);man.rotation.set(mRx,mRy,mRz);man.updateMatrixWorld(true);}
   readAttachPoints(tmpLSh,tmpRSh,tmpLHand,tmpRHand);
   parachute.update({
    lShoulderPos:tmpLSh,rShoulderPos:tmpRSh,lHandPos:tmpLHand,rHandPos:tmpRHand,
    canopyScaleX:paraSX,canopyScaleY:paraSY,canopyScaleZ:paraSZ,
    opacity:paraOp,ripple:paraRip,brake:0,pilotOut,bagOut,linePay,sliderFrac,
    flarePitch,bodyYaw:mRy-Math.PI,swayX:0,swayZ:0,lineSlack,collapseDrop:0
   },dt,nowSec);

   formWorld.group.position.set(portalX,formBaseY,formBaseZ);
   formWorld.group.rotation.set(0,0,0);formWorld.group.scale.set(1,1,1);
   formWorld.mesh.rotation.x=-Math.PI/2;
   formWorld.setState({opacity:jPh==='freefall'||jPh==='deploy'?0.42:0,glow:0.35,ripple:0,sheen:0,haloOp:0.4},nowSec);

   fallCuesGroup.visible=!reduced&&(jPh==='leapFlip'||jPh==='freefall'||jPh==='deploy');
   if(fallCuesGroup.visible){
    fallCuesGroup.position.set(portalX,manY,manZ);
    dustMat.uniforms.uTime.value=nowSec;dustMat.uniforms.uOffset.value=(tFF+tDep)*14;dustMat.uniforms.uOpacity.value=0.68;
    shaftMat.opacity=0.16;wispMat.opacity=0.20;
    for(let i=0;i<shafts.length;i++)shafts[i].m.position.y=((shafts[i].y0+(tFF+tDep)*9)%22)-11;
    for(let i=0;i<wisps.length;i++)wisps[i].sp.position.set(wisps[i].ox,((wisps[i].y0+(tFF+tDep)*8)%20)-10,wisps[i].oz);
   }

   if(Math.abs(cam.fov-fovTarget)>0.05){cam.fov=fovTarget;cam.updateProjectionMatrix();}
   cam.position.set(camPX,camPY,camPZ);cam.lookAt(lookX,lookY,lookZ);cam.updateMatrixWorld();

   if(hdrTex)scene.background=null;
   if(cloudWorld)cloudWorld.update(cam,1.0,reduced?0:nowSec,1.0,portalX,initialZ-PATH_END_Z,twilightAmt,(tFF+tDep)*10);
   if(flock)flock.update(1.0,1.0-twilightAmt*0.45,nowSec,portalX,manZ,cam.aspect,reduced);

   renderer.toneMappingExposure=lp(0.58,0.68,twilightAmt);
   if(useBloom)bloom.strength=lp(0.20,0.30,twilightAmt);
   sunLight.color.setHex(0xdcb8ff);sunLight.intensity=lp(2.15,1.8,twilightAmt);
   sunLight.target.position.set(manX,manY,manZ);sunLight.target.updateMatrixWorld();
   sunLight.position.set(manX+3.2,manY-1.0,manZ-3.2);
   rimLight.color.setHex(0xf4dcff);rimLight.intensity=lp(2.9,3.2,twilightAmt);
   rimLight.target.position.set(manX,manY,manZ);rimLight.target.updateMatrixWorld();
   rimLight.position.set(manX-2.8,manY+1.4,manZ+2.8);
   return;
  }

  // ---- MODE: STATION-BY-STATION PARACHUTE GLIDE (7..10) & FORM LANDING (11) ----
  if(mode==='glide'||mode==='landing'||landDone){
   beamGroup.visible=false;windLines.visible=false;blobShadow.visible=false;
   portalGroup.visible=false;plazaGroup.visible=false;passGlow.visible=false;pathGroup.visible=false;

   const f=cl(glidePos/4,0,1);
   const twilight=lp(0.86,1.0,cl(f,0,0.6));
   let manX=portalX+Math.sin(glideTime*0.32)*0.22;
   let manY=lp(glideStartY,formBaseY+4.2,f)-holdDrift;
   let manZ=glideStartZ;
   let mRx=0,mRy=Math.PI+Math.sin(glideTime*0.24)*0.16,mRz=0;
   const pendSway=Math.sin(glideTime*1.05)*0.058;
   let paraOp=reduced?0:1,paraSc=1.0,paraRip=0.22,flarePitch=0,collapseDrop=0,manOp=reduced?0:1;
   let landRipple=0,formSheen=0,formGlow=0.45+f*0.45,formOp=1.0;
   brakeDeflect=0;

   const panelSideForPos=p=>{
    const sIdx=Math.round(THREE.MathUtils.clamp(p,0,3));
    return (sIdx===0||sIdx===2)?1:-1;
   };
   const gClamped=THREE.MathUtils.clamp(glidePos,0,3);
   const sLo=Math.floor(gClamped),sHi=Math.min(3,sLo+1),sFrac=gClamped-sLo;
   const sideTarget=lp(panelSideForPos(sLo),panelSideForPos(sHi),easeInOutCubic(sFrac));
   let camOffX=isMob?0:sideTarget*3.15;

   let camPX=manX+ptr.x*0.35;
   let camPY=manY+(isMob?0.15:0.85);
   let camPZ=manZ+(isMob?13.2:10.8);
   let lookX=manX+camOffX+ptr.x*0.12;
   let lookY=manY+(isMob?0.05:2.25);
   let lookZ=manZ;

   if(mode==='landing'||landDone){
    camOffX=0;
    const lpPh=getLandingPhase();
    if(lpPh==='approach'){
     const u=easeInOutCubic(cl(landT/LANDING_APPROACH_SEC,0,1));
     manX=lp(manX,portalX,u);manZ=lp(glideStartZ,formBaseZ,u);manY=lp(formBaseY+4.2,formBaseY+1.45,u);
     mRy=lp(mRy,Math.PI,u);
     camPX=portalX+ptr.x*0.2;camPY=lp(manY+0.55,formBaseY+6.2,u);camPZ=lp(manZ+10.8,formBaseZ+11.2,u);
     lookX=portalX;lookY=lp(manY+2.25,formBaseY+0.4,u);lookZ=lp(manZ,formBaseZ,u);
     formGlow=0.9+u*0.3;
    }else if(lpPh==='flare'){
     const u=cl((landT-LANDING_APPROACH_SEC)/LANDING_FLARE_SEC,0,1);
     manX=portalX;manZ=formBaseZ;manY=lp(formBaseY+1.45,formBaseY+0.02,easeOutQuad(cl(u,0,0.62)));
     flarePitch=Math.sin(Math.min(1,u*1.4)*Math.PI)*0.92;
     brakeDeflect=Math.min(1,u*1.5);
     mRx=lp(0,-0.08,ez(cl(u,0,0.6)));mRy=Math.PI;
     const dU=cl((u-0.45)/0.55,0,1);
     landRipple=ez(dU);collapseDrop=ez(dU);paraOp=reduced?0:(1-dU*0.92);manOp=reduced?0:(1-ez(cl(u,0.52,1.0)));
     camPX=portalX;camPY=formBaseY+6.2;camPZ=formBaseZ+11.2;lookX=portalX;lookY=formBaseY+0.6;lookZ=formBaseZ;
     formGlow=1.2;
    }else{
     const pu=mode==='landing'?easeInOutCubic(cl((landT-LANDING_APPROACH_SEC-LANDING_FLARE_SEC)/FORM_PITCH_UP_SEC,0,1)):1;
     manOp=0;paraOp=0;landRipple=1;formGlow=1.0;formSheen=1.0;
     camPX=portalX;camPY=lp(formBaseY+6.2,formBaseY+2.0,pu);camPZ=lp(formBaseZ+11.2,formBaseZ+12.0,pu);
     lookX=portalX;lookY=lp(formBaseY+0.6,formBaseY+2.0,pu);lookZ=formBaseZ;
     formOp=landDone?Math.max(0,1-formCrossfade):1;
     cam.position.set(camPX,camPY,camPZ);cam.lookAt(lookX,lookY,lookZ);cam.updateMatrixWorld();
     const cssRect=getRegRect?getRegRect():null;
     const aligned=formWorld.computeCameraAlignedPose(cam,12,cssRect);
     formWorld.group.position.set(lp(portalX,aligned.pos.x,pu),lp(formBaseY,aligned.pos.y,pu),lp(formBaseZ,aligned.pos.z,pu));
     formWorld.group.scale.set(lp(1,aligned.sx,pu),lp(1,aligned.sy,pu),1);
     tmpEuler.set(0,0,0);tmpQ.setFromEuler(tmpEuler);
     formWorld.group.quaternion.copy(tmpQ).slerp(aligned.quat,pu);
     formWorld.mesh.rotation.x=lp(-Math.PI/2,0,pu);
     formWorld.setState({opacity:formOp,glow:formGlow,ripple:landRipple,sheen:formSheen,haloOp:0.55*(1-pu*0.4)},nowSec);
     const moteEnv=mode==='landing'?Math.max(0,1-pu*1.6):0;
     motePoints.visible=moteEnv>0.02&&!reduced;
     if(motePoints.visible){
      moteMat.opacity=moteEnv*0.88;
      for(let i=0;i<moteCount;i++){
       const ms=moteSeeds[i],o=i*3,rad=ms.r*(1+pu*0.9);
       motePos[o]=Math.cos(ms.a+pu*1.2)*rad;motePos[o+1]=ms.yOff+Math.sin(pu*Math.PI)*2.2;motePos[o+2]=Math.sin(ms.a+pu*1.2)*rad;
      }
      moteGeo.attributes.position.needsUpdate=true;
     }
     if(man)man.visible=false;
     parachute.update({lShoulderPos:tmpLSh,rShoulderPos:tmpRSh,lHandPos:tmpLHand,rHandPos:tmpRHand,opacity:0},dt,nowSec);
     if(cloudWorld)cloudWorld.update(cam,1.0,reduced?0:nowSec,1.0,portalX,initialZ-PATH_END_Z,1.0,GLIDE_SPAN_METERS);
     fallCuesGroup.visible=false;renderer.toneMappingExposure=0.68;if(useBloom)bloom.strength=0.26;
     return;
    }
   }

   if(man){
    man.visible=manOp>0.01&&!reduced;
    man.position.set(manX,manY,manZ);man.rotation.set(mRx,mRy,mRz+pendSway);
    for(let m=0;m<manMats.length;m++){manMats[m].transparent=true;manMats[m].opacity=manOp;}
    if(mixer&&walkAct&&standAct&&poses){
     walkAct.setEffectiveWeight(0);standAct.setEffectiveWeight(0);
     if(mode==='landing'&&getLandingPhase()==='flare'){
      blendPose('glide','flare',ez(cl((landT-LANDING_APPROACH_SEC)/LANDING_FLARE_SEC,0,0.65)));
     }else{
      blendPose('glide','glide',0);
      rotBoneAdd(rigBones.lUpLeg,rigBones.lUpLeg?.axRight,Math.sin(glideTime*0.9)*0.08);
      rotBoneAdd(rigBones.rUpLeg,rigBones.rUpLeg?.axRight,Math.cos(glideTime*0.85)*0.08);
      if(rigBones.head){tmpHeadQ.setFromAxisAngle(tmpYAx,Math.sin(glideTime*0.42)*0.22);rigBones.head.bone.quaternion.multiply(tmpHeadQ);}
     }
     man.updateMatrixWorld(true);
    }
   }
   readAttachPoints(tmpLSh,tmpRSh,tmpLHand,tmpRHand);
   parachute.update({
    lShoulderPos:tmpLSh,rShoulderPos:tmpRSh,lHandPos:tmpLHand,rHandPos:tmpRHand,
    canopyScaleX:paraSc,canopyScaleY:paraSc,canopyScaleZ:paraSc,
    opacity:paraOp,ripple:paraRip,brake:brakeDeflect,pilotOut:0,bagOut:0,linePay:1,sliderFrac:1,
    flarePitch,bodyYaw:mRy-Math.PI,
    swayX:Math.sin(glideTime*1.05)*0.16,swayZ:Math.cos(glideTime*0.72)*0.06,
    lineSlack:collapseDrop*0.8,collapseDrop
   },dt,nowSec);

   formWorld.group.position.set(portalX,formBaseY,formBaseZ);
   formWorld.group.rotation.set(0,0,0);formWorld.group.scale.set(1,1,1);
   formWorld.mesh.rotation.x=-Math.PI/2;
   formWorld.setState({opacity:lp(0.55,1.0,cl(f,0,0.8)),glow:formGlow,ripple:landRipple,sheen:formSheen,haloOp:0.55},nowSec);
   motePoints.visible=false;

   fallCuesGroup.visible=!reduced;
   if(fallCuesGroup.visible){
    fallCuesGroup.position.set(portalX,manY,manZ);
    dustMat.uniforms.uTime.value=nowSec;dustMat.uniforms.uOffset.value=glidePos*9+holdDrift*2;dustMat.uniforms.uOpacity.value=0.62;
    shaftMat.opacity=0.14;wispMat.opacity=0.20;
    for(let i=0;i<shafts.length;i++)shafts[i].m.position.y=((shafts[i].y0+glidePos*4+nowSec*0.25)%22)-11;
    for(let i=0;i<wisps.length;i++)wisps[i].sp.position.set(wisps[i].ox,((wisps[i].y0+glidePos*3.5+nowSec*0.22)%20)-10,wisps[i].oz);
   }

   if(cam.fov!==BASE_FOV){cam.fov=BASE_FOV;cam.updateProjectionMatrix();}
   cam.position.set(camPX,camPY,camPZ);cam.lookAt(lookX,lookY,lookZ);cam.updateMatrixWorld();

   if(hdrTex)scene.background=null;
   if(cloudWorld)cloudWorld.update(cam,1.0,reduced?0:nowSec,1.0,portalX,initialZ-PATH_END_Z,twilight,f*GLIDE_SPAN_METERS);
   if(tower)tower.update(1.0,0,1.0,false);
   if(flock)flock.update(1.0,Math.max(0.15,0.65-f*0.45),nowSec,portalX,manZ,cam.aspect,reduced);

   renderer.toneMappingExposure=0.68;if(useBloom)bloom.strength=0.28;
   sunLight.color.setHex(0xdcb8ff);sunLight.intensity=2.0;
   sunLight.target.position.set(manX,manY,manZ);sunLight.target.updateMatrixWorld();
   sunLight.position.set(manX+3.4,manY+1.8,manZ-3.4);
   rimLight.color.setHex(0xf4dcff);rimLight.intensity=3.2;
   rimLight.target.position.set(manX,manY,manZ);rimLight.target.updateMatrixWorld();
   rimLight.position.set(manX-2.8,manY+0.8,manZ+2.8);
   return;
  }

  // ---- MODE: WALK (Stage 1 portal -> cloud corridor -> tower approach!) ----
  beamGroup.visible=false;parachute.reset();formWorld.group.visible=false;fallCuesGroup.visible=false;windLines.visible=false;motePoints.visible=false;

  if(man){
   man.visible=true;man.position.set(mx,groundY-.014,mz);man.rotation.set(0,Math.PI,0);
   for(let m=0;m<manMats.length;m++){manMats[m].opacity=1;manMats[m].transparent=reduced;}
   if(mixer&&walkAct&&standAct){
    standAct.setEffectiveWeight(1-blend);walkAct.setEffectiveWeight(blend);
    if(blend>0.002){const dist=Math.max(0,initialZ-mz),phase=((dist/STRIDE_DIST)%1+1)%1;walkAct.time=phase*walkDur;}
    mixer.update(0);
   }
  }
  blobShadow.visible=!gov.settings.shadows&&Boolean(man);
  if(blobShadow.visible)blobShadow.position.set(mx,groundY+0.008,mz);

  if(cam.fov!==BASE_FOV){cam.fov=BASE_FOV;cam.updateProjectionMatrix();}
  const pulseRaw=Math.sin(Math.PI*cl(j,0.19,0.27)),portalPulse=pulseRaw>0?Math.pow(pulseRaw,1.25):0;
  const portalOp=1-ez(cl(j,0.255,0.295));

  renderer.toneMappingExposure=.56+kIntro*.07*introMix+.02*(1-introMix)+.05*portalPulse;
  scene.backgroundIntensity=.34+kIntro*.07*introMix+.03*(1-introMix);
  if(useBloom)bloom.strength=.18+kIntro*.06*introMix+.04*(1-introMix)+.14*portalPulse;
  if(scene.backgroundRotation&&!reduced)scene.backgroundRotation.y=baseYaw+Math.sin(nowSec*.04)*.025;

  const camFollow=ez(cl(j,0,0.08));
  let dz=4.85;
  if(j>0.20&&j<=0.26)dz=lp(4.85,4.15,ez(cl(j,0.20,0.26)));
  else if(j>0.26)dz=lp(4.15,4.85,ez(cl(j,0.26,0.32)));
  const lCamY=baseCam.y+(reduced?0:kIntro*.15*introMix);
  const lCamZ=baseCam.z-(reduced?0:kIntro*1.7*introMix);
  const lLookY=lookBase.y+(reduced?0:kIntro*.15*introMix);
  cam.position.set(lp(baseCam.x,mx,camFollow)+ptr.x*lp(.35,.14,camFollow),lp(lCamY,groundY+1.48,camFollow)-ptr.y*lp(.16,.07,camFollow),lp(lCamZ,mz+dz,camFollow));
  cam.lookAt(lp(lookBase.x,mx,camFollow)+ptr.x*lp(.10,.05,camFollow),lp(lLookY,groundY+1.06+ez(cl(j,0.85,0.953))*1.2,camFollow)-ptr.y*lp(.06,.03,camFollow),lp(lookBase.z,mz-7.5,camFollow));
  cam.updateMatrixWorld();

  const cloudOp=ez(cl(j,0.250,0.305)),jCloud=cl(j,0.28,1.0),horizonReveal=ez(cl(j,0.265,0.320));
  const towerApproachT=USE_TOWER_JUMP?ez(cl(j,0.56,0.953)):0;
  if(hdrTex)scene.background=cloudOp>0.99?null:hdrTex;
  if(cloudWorld&&tower&&flock){
   cloudWorld.update(cam,jCloud,reduced?0:nowSec,cloudOp,portalX,initialZ-mz,0,0);
   tower.update(jCloud,horizonReveal,towerApproachT,USE_TOWER_JUMP&&towerApproachT>0.82);
   flock.update(jCloud,horizonReveal,nowSec,portalX,cam.position.z,cam.aspect,reduced);
  }

  portalGroup.visible=portalOp>0.005;
  if(portalGroup.visible){
   const dw=portalOp>0.99;
   wallMat.opacity=finMat.opacity=stepMat.opacity=edgeLipMat.opacity=portalOp;
   wallMat.depthWrite=finMat.depthWrite=stepMat.depthWrite=edgeLipMat.depthWrite=dw;
   rimMat.opacity=(.48+kIntro*.18*introMix+.36*portalPulse)*portalOp;
   flare.material.opacity=(.18+kIntro*.12*introMix)*portalOp;
  }
  plazaGroup.visible=cam.position.z>-4.6&&portalOp>0.005;
  if(plazaGroup.visible){wetMat.opacity=portalOp;shadowFloorMat.opacity=.42*portalOp;curbMat.opacity=.45*portalOp;}
  passGlow.visible=portalPulse>0.01;
  if(passGlow.visible)passGlowMat.opacity=.15*portalPulse;

  const pathOp=ez(cl(j,0.04,0.12));
  pathGroup.visible=pathOp>0.005;
  if(pathGroup.visible){
   const useCloud=j>=0.255;
   pathReflector.position.z=useRealRefl?(useCloud?Math.min(-125.5,mz-115):-125.5):-37;
   pathShadowFloor.position.z=pathReflector.position.z+1.0;
   pathShadowFloor.material.opacity=gov.settings.shadows?0.48:0;
   if(useRealRefl)pathReflector.material.depthWrite=useCloud;
   setPathUniforms(pathOp,portalOp*(1-ez(cl(j,0.235,0.260))),ez(cl(j,0.26,0.30)),cl(j,0.28,1.0));
  }

  const useCloudLights=cloudOp>0.05;
  if(useCloudLights){
   const mMid=cl(jCloud,0,0.52)/0.52,mPink=cl(jCloud-0.48,0,0.52)/0.52;
   rimColTmp.copy(sunColPurple).lerp(sunColMid,mMid).lerp(sunColPink,mPink);
   sunLight.color.lerpColors(sunColMid,rimColTmp,cloudOp);
   rimLight.color.lerpColors(sunColMid,rimColTmp,cloudOp);
  }else{sunLight.color.setHex(0xffa76c);rimLight.color.setHex(0xffb47c);}
  const sunT=ez(cl(j,0.16,0.28)),targetZ=lp(-1.8,mz-.5,sunT);
  sunLight.intensity=lp(lp(1.6,1.15,camFollow),2.15,cloudOp);
  sunLight.target.position.set(portalX-.1,groundY,targetZ);sunLight.target.updateMatrixWorld();
  sunLight.position.set(portalX+2.6,groundY+3.0,targetZ-10);
  rimLight.intensity=lp(lp(1.3,1.25,camFollow),2.9,cloudOp);
  rimLight.target.position.set(portalX-.1,groundY+.9,mz);rimLight.target.updateMatrixWorld();
  rimLight.position.set(portalX+1.8,groundY+1.6,mz-10);
 }

 const renderFrame=()=>{
  if(useBloom)composer.render();
  else renderer.render(scene,cam);
 };

 const jumpToDescentStation=(stepIdx,playLanding=false)=>{
  const st=Math.max(7,Math.min(11,Math.round(stepIdx)));
  const dest6=getStopState(STAGE1_MAX_STEP);
  curStep=STAGE1_MAX_STEP;targetStep=STAGE1_MAX_STEP;curJ=dest6.j;curMz=dest6.z;
  animSec=8;walking=false;activePlan=null;walkWeight=0;lastSpeedZ=0;planSpeedZ=0;
  jumpVisited=true;jumpDone=true;jumpT=JUMP_TOTAL_SEC;jumpSpeedMult=1;holdDrift=0;
  glideActive=null;formCrossfade=0;formCrossfading=false;
  if(st===11){glidePos=3.0;glideStation=10;mode='landing';landT=0;landDone=false;}
  else{mode='glide';landT=0;landDone=false;glideStation=st;glidePos=st-7;}
  resetLagState();
  if(ready){applyJourney(curJ,curMz,0,performance.now()/1000,0.016);renderFrame();}
  onFallUpdate&&onFallUpdate(getFallInfo());
 };

 const setFallImmediate=(fVal,playLandingIfEnd=false)=>{
  if(fVal>=0.99||playLandingIfEnd){jumpToDescentStation(11,true);return;}
  const dest6=getStopState(STAGE1_MAX_STEP);
  curStep=STAGE1_MAX_STEP;targetStep=STAGE1_MAX_STEP;curJ=dest6.j;curMz=dest6.z;
  animSec=8;walking=false;activePlan=null;walkWeight=0;lastSpeedZ=0;planSpeedZ=0;
  jumpVisited=true;jumpDone=true;jumpT=JUMP_TOTAL_SEC;jumpSpeedMult=1;
  mode='glide';landT=0;landDone=false;glideActive=null;holdDrift=0;
  glidePos=cl(fVal,0,0.75)*4;glideStation=7+Math.round(glidePos);
  if(ready){applyJourney(curJ,curMz,0,performance.now()/1000,0.016);renderFrame();}
  onFallUpdate&&onFallUpdate(getFallInfo());
 };

 const glideToStation=(destStep,fast=false,onDone=null)=>{
  const dest=Math.max(7,Math.min(11,Math.round(destStep)));
  fallUserInteracted=true;
  if(dest===11){
   if(mode==='landing'||landDone)return;
   if(glideStation<10&&fast){
    glideActive={fromPos:glidePos,toPos:3,fromStep:glideStation,toStep:10,elapsed:0,duration:Math.max(0.8,(10-glideStation)*STATION_FAST_GLIDE_SEC*0.6*TIME_SCALE)};
    pendingDescentCb=()=>{mode='landing';landT=0;landDone=false;onDone&&onDone();};
    return;
   }
   mode='landing';landT=0;landDone=false;glideActive=null;pendingDescentCb=onDone||null;
   onFallUpdate&&onFallUpdate(getFallInfo());return;
  }
  if(mode!=='glide')return;
  const targetPos=dest-7;
  if(targetPos<=glidePos-1e-3)return;
  const stepsDelta=Math.max(1,Math.abs(targetPos-glidePos));
  const dur=(fast?stepsDelta*STATION_FAST_GLIDE_SEC:STATION_GLIDE_SEC)*TIME_SCALE;
  glideActive={fromPos:glidePos,toPos:targetPos,fromStep:glideStation,toStep:dest,elapsed:0,duration:dur};
  pendingDescentCb=onDone||null;
  onFallUpdate&&onFallUpdate(getFallInfo());
 };

 const resetToStart=()=>{
  cutCount++;
  const dest=getStopState(0);
  curStep=0;targetStep=0;walkFromStep=0;walkFromZ=dest.z;walkToZ=dest.z;walkP=0;
  curJ=0;curMz=dest.z;animSec=8;
  activePlan=null;walking=false;walkWeight=0;lastSpeedZ=0;planSpeedZ=0;
  mode='walk';jumpT=0;jumpDone=false;jumpVisited=false;jumpSpeedMult=1;
  glidePos=0;glideTime=0;glideActive=null;glideStation=7;holdDrift=0;
  landT=0;landDone=false;formCrossfade=0;formCrossfading=false;fallUserInteracted=false;pendingDescentCb=null;
  resetLagState();beamGroup.visible=false;parachute.reset();formWorld.group.visible=false;motePoints.visible=false;ledgeRipMesh.visible=false;
  tower.update(0,0,0,false);cam.fov=BASE_FOV;cam.updateProjectionMatrix();
  if(man){
   man.visible=true;man.rotation.set(0,Math.PI,0);
   for(let m=0;m<manMats.length;m++){manMats[m].opacity=1;manMats[m].transparent=reduced;}
   for(let bi=0;bi<allBones.length;bi++)allBones[bi].bone.quaternion.copy(allBones[bi].standQ);
   if(rigBones.hips&&hipsStandPos)rigBones.hips.bone.position.copy(hipsStandPos);
  }
  if(ready){applyJourney(curJ,curMz,0,performance.now()/1000,0.016);renderFrame();}
  onUpdate&&onUpdate(curJ,0,0,0,0,false,0,dest.z,dest.z);
  onFallUpdate&&onFallUpdate(getFallInfo());
  onStepChange&&onStepChange({step:0,fromStep:0,targetStep:0,fromZ:dest.z,toZ:dest.z,walking:false,arrived:true,j:0,mz:dest.z,speed:0,walkP:0});
  onJourneyEnd&&onJourneyEnd({ended:false,step:0,progress:0});
 };

 const startStepWalk=(stepIdx,speedMult=1)=>{
  const nextStep=Math.max(0,Math.min(STAGE1_MAX_STEP,Math.round(stepIdx)));
  const dest=getStopState(nextStep);
  if(dest.z>curMz+1e-4){reverseWalkViolations++;resetToStart();return;}
  mode='walk';jumpSpeedMult=1;
  walkFromStep=curStep;walkFromZ=curMz;walkToZ=dest.z;
  if(Math.abs(dest.z-curMz)<1e-3){
   curStep=nextStep;targetStep=nextStep;curJ=dest.j;curMz=dest.z;
   activePlan=null;walking=false;lastSpeedZ=0;planSpeedZ=0;walkP=1;
   if(curStep===STAGE1_MAX_STEP&&!jumpVisited){
    jumpVisited=true;
    if(reduced)jumpToDescentStation(7,false);
    else{mode='jump';jumpT=0;}
   }
   onStepChange&&onStepChange({step:curStep,fromStep:walkFromStep,targetStep,fromZ:walkFromZ,toZ:walkToZ,walking:false,arrived:true,j:curJ,mz:curMz,speed:0,walkP:1});
   return;
  }
  targetStep=nextStep;
  activePlan=computeStepWalkPlan(curMz,dest.z,WALK_SPEED_MPS*speedMult/TIME_SCALE,WALK_EASE_SEC,reduced,false);
  walkElapsed=0;walkP=0;walking=true;
  onStepChange&&onStepChange({step:curStep,fromStep:walkFromStep,targetStep,fromZ:walkFromZ,toZ:walkToZ,walking:true,arrived:false,j:curJ,mz:curMz,speed:0,walkP:0});
 };

 const snapStepImmediate=stepIdx=>{
  if(stepIdx>=7){jumpToDescentStation(stepIdx,stepIdx===11);return;}
  const dest=getStopState(stepIdx);
  if(dest.step===0){resetToStart();return;}
  mode='walk';curStep=dest.step;targetStep=dest.step;walkFromStep=dest.step;walkFromZ=dest.z;walkToZ=dest.z;walkP=1;
  curJ=dest.j;curMz=dest.z;animSec=8;
  activePlan=null;walking=false;walkWeight=0;lastSpeedZ=0;planSpeedZ=0;
  jumpT=0;jumpDone=false;jumpVisited=false;jumpSpeedMult=1;
  cam.fov=BASE_FOV;cam.updateProjectionMatrix();
  if(ready){applyJourney(curJ,curMz,0,performance.now()/1000,0.016);renderFrame();}
  onUpdate&&onUpdate(curJ,0,0,1,targetStep,false,walkFromStep,walkFromZ,walkToZ);
  onStepChange&&onStepChange({step:curStep,fromStep:walkFromStep,targetStep,fromZ:walkFromZ,toZ:walkToZ,walking:false,arrived:true,j:curJ,mz:curMz,speed:0,walkP:1});
 };

 Promise.all([hdrPromise,fbxPromise]).then(()=>{
  if(disposed)return;
  pmrem.dispose();
  portalGroup.visible=true;plazaGroup.visible=true;passGlow.visible=true;pathGroup.visible=true;
  tower.group.visible=true;flock.mesh.visible=true;parachute.group.visible=true;formWorld.group.visible=true;
  cloudWorld.update(cam,0,0,1,portalX,0,0,0);
  renderer.compile(scene,cam);
  parachute.reset();formWorld.group.visible=false;
  applyJourney(curJ,curMz,0,0);
  renderFrame();
  ready=true;
  onUpdate&&onUpdate(curJ,0,0,0,targetStep,false,walkFromStep,walkFromZ,walkToZ);
  onStepChange&&onStepChange({step:curStep,fromStep:walkFromStep,targetStep,fromZ:walkFromZ,toZ:walkToZ,walking:false,arrived:true,j:curJ,mz:curMz,speed:0,walkP:0});
  onJourneyEnd&&onJourneyEnd({ended:false,step:curStep,progress:0});
  if(fallParam!==null){setFallImmediate(fallParam,fallParam>=0.99);}
  else if(rawStepParam!==null&&rawStepParam>=7){jumpToDescentStation(rawStepParam,rawStepParam===11);}
  else if(curStep===STAGE1_MAX_STEP&&stepParam!==null){
   jumpVisited=true;
   if(reduced)jumpToDescentStation(7,false);
   else{mode='jump';jumpT=0;onFallUpdate&&onFallUpdate(getFallInfo());}
  }
  onReady&&onReady();
 }).catch(err=>{pmrem.dispose();onError&&onError(err);});

 const onMove=e=>{if(reduced)return;ptr.tx=(e.clientX/innerWidth-.5)*2;ptr.ty=(e.clientY/innerHeight-.5)*2;};
 addEventListener('pointermove',onMove,{passive:true});

 let paused=true,raf=0,last=performance.now(),fpsFrames=0,fpsAcc=0,measuredFps=0;
 let lastSpeedZ=0,planSpeedZ=0,lastEnded=null;

 if(typeof window!=='undefined'){
  window.__portalDebug={
   fps:()=>measuredFps,tier:()=>gov.tier,resScale:()=>gov.resScale,
   j:()=>curJ,mz:()=>curMz,walkP:()=>walkP,animSec:()=>Number(animSec.toFixed(2)),fov:()=>Number(cam.fov.toFixed(2)),
   reverseWalkCount:()=>reverseWalkViolations,cutCount:()=>cutCount,speed:()=>lastSpeedZ,
   step:()=>curStep,targetStep:()=>targetStep,walking:()=>walking,
   mode:()=>mode,jumpPhase:getJumpPhase,jumpT:()=>Number(jumpT.toFixed(2)),
   jumpStyle:()=>JUMP_STYLE,
   setJumpT:tv=>{mode='jump';jumpVisited=true;jumpSpeedMult=0;jumpT=Math.max(0,Math.min(JUMP_TOTAL_SEC-0.01,tv));applyJourney(curJ,curMz,0,0);renderFrame();onFallUpdate&&onFallUpdate(getFallInfo());},
   station:()=>glideStation,gliding:()=>Boolean(glideActive),glidePos:()=>Number(glidePos.toFixed(3)),
   landingPhase:getLandingPhase,
   manVisible:()=>man?man.visible:false,
   bones:()=>Object.keys(rigBones),
   towerPos:()=>({x:Number(tower.group.position.x.toFixed(2)),y:Number(tower.group.position.y.toFixed(2)),z:Number(tower.group.position.z.toFixed(2))}),
   fallMode:()=>mode==='glide'||mode==='landing'||landDone,
   fallF:()=>Number((glidePos/4).toFixed(4)),
   finalePhase:getLandingPhase,
   setFall:setFallImmediate,
   jumpToStation:jumpToDescentStation,
   glideToStation,
   skipJump:()=>{if(mode==='jump')jumpSpeedMult=3;},
   triggerFinale:()=>jumpToDescentStation(11,true),
   goToStep:startStepWalk,
   resetToStart
  };
 }

 function frame(now){
  if(paused||document.hidden){raf=0;return;}
  raf=requestAnimationFrame(frame);
  const rawDt=(now-last)/1000;
  const dt=Math.min(.05,rawDt)||.016,t=now/1000;last=now;
  if(!ready)return;
  gov.sample(rawDt);

  if(rawDt>0&&rawDt<0.5){
   fpsFrames++;fpsAcc+=rawDt;
   if(fpsAcc>=0.8){measuredFps=Math.round((fpsFrames/fpsAcc)*10)/10;fpsFrames=0;fpsAcc=0;}
  }

  if(!reduced&&curJ<0.02&&!walking&&mode==='walk')animSec=Math.min(8,animSec+dt);

  let arrivedThisFrame=false,descentArrived=false;
  if(mode==='walk'){
   if(walking&&activePlan){
    const prevZ=curMz;walkElapsed+=dt;
    const sample=sampleStepWalkPlan(activePlan,walkElapsed);
    curMz=sample.z;curJ=sample.j;
    if(curMz>prevZ+1e-4){reverseWalkViolations++;console.assert(false,'Reverse walk!');}
    const walkSpan=walkToZ-walkFromZ;
    walkP=sample.done?1:(Math.abs(walkSpan)>1e-4?Math.min(1,Math.max(0,(curMz-walkFromZ)/walkSpan)):1);
    planSpeedZ=sample.speed;lastSpeedZ=Math.abs(curMz-prevZ)/dt;
    const targetWalk=sample.done?0:ez(cl(sample.speed,0.01,0.42));
    walkWeight+=(targetWalk-walkWeight)*(1-Math.exp(-dt*16));
    if(sample.done){
     walking=false;activePlan=null;curStep=targetStep;walkP=1;planSpeedZ=0;lastSpeedZ=0;walkWeight=0;
     arrivedThisFrame=true;
     if(curStep===STAGE1_MAX_STEP&&!jumpVisited){
      jumpVisited=true;
      if(reduced){jumpToDescentStation(7,false);return;}
      mode='jump';jumpT=0;jumpSpeedMult=1;
     }
    }
   }else{
    planSpeedZ=0;lastSpeedZ=0;
    walkWeight+=(0-walkWeight)*(1-Math.exp(-dt*12));
    if(walkWeight<0.002)walkWeight=0;
   }
  }else if(mode==='jump'){
   // Slow-motion time scale (~0.35x) eased around the leap apex!
   const jPh=getJumpPhase();
   let ts=jumpSpeedMult/TIME_SCALE;
   if(jPh==='leapFlip'){
    const lD=USE_TOWER_JUMP?LIFT_SEC:0,hD=USE_TOWER_JUMP?HERO_SHOT_SEC:0;
    const fu=cl((jumpT-lD-hD-INTENT_SEC-RUN_UP_SEC)/LEAP_FLIP_SEC,0,1);
    const slowBell=Math.sin(fu*Math.PI);
    ts*=lp(1.0,0.35,slowBell*slowBell);
   }
   jumpT+=dt*ts;
   if(jumpT>=JUMP_TOTAL_SEC){
    jumpT=JUMP_TOTAL_SEC;jumpDone=true;jumpSpeedMult=1;
    mode='glide';glideStation=7;glidePos=0;glideTime=0;holdDrift=0;
    descentArrived=true;
   }
  }else if(mode==='glide'){
   glideTime+=dt;
   if(glideActive){
    glideActive.elapsed+=dt;
    const u=easeInOutCubic(cl(glideActive.elapsed/glideActive.duration,0,1));
    glidePos=lp(glideActive.fromPos,glideActive.toPos,u);
    if(glideActive.elapsed>=glideActive.duration){
     glidePos=glideActive.toPos;glideStation=glideActive.toStep;
     glideActive=null;holdDrift=0;descentArrived=true;
     const cb=pendingDescentCb;pendingDescentCb=null;cb&&cb();
    }
   }else{
    // Strict FIX A: NEVER auto-advance! Only subtle living sway + tiny bounded hover bob.
    holdDrift=Math.sin(glideTime*0.55)*0.08;
   }
  }else if(mode==='landing'){
   glideTime+=dt;landT+=dt;
   if(landT>=LANDING_TOTAL_SEC){
    landT=LANDING_TOTAL_SEC;landDone=true;mode='rest';formCrossfading=true;formCrossfade=0;descentArrived=true;
   }
  }else if(mode==='rest'&&formCrossfading){
   formCrossfade=Math.min(1,formCrossfade+(dt*1000)/FORM_CROSSFADE_MS);
   if(formCrossfade>=1)formCrossfading=false;
  }

  ptr.x+=(ptr.tx-ptr.x)*(1-Math.exp(-dt*4));
  ptr.y+=(ptr.ty-ptr.y)*(1-Math.exp(-dt*4));
  applyJourney(curJ,curMz,walkWeight,t,dt);
  renderFrame();
  hud&&hud.tick(rawDt,renderer,gov);

  if(mode==='jump'||mode==='glide'||mode==='landing'||landDone){onFallUpdate&&onFallUpdate(getFallInfo());}
  onUpdate&&onUpdate(curJ,lastSpeedZ,walkWeight,walkP,targetStep,walking,walkFromStep,walkFromZ,walkToZ);
  if(arrivedThisFrame){onStepChange&&onStepChange({step:curStep,fromStep:walkFromStep,targetStep,fromZ:walkFromZ,toZ:walkToZ,walking:false,arrived:true,j:curJ,mz:curMz,speed:0,walkP:1});}
  if(descentArrived){onStepChange&&onStepChange({step:mode==='rest'?11:glideStation,fromStep:glideStation,targetStep:mode==='rest'?11:glideStation,fromZ:curMz,toZ:curMz,walking:false,arrived:true,j:curJ,mz:curMz,speed:0,walkP:1});}
  const ended=landDone||mode==='glide';
  if(ended!==lastEnded){lastEnded=ended;onJourneyEnd&&onJourneyEnd({ended,step:mode==='rest'?11:glideStation,progress:ended?1:0});}
 }

 return{
  goToStep:startStepWalk,
  jumpToStep:snapStepImmediate,
  jumpToStation:jumpToDescentStation,
  glideToStation,
  skipJump:()=>{if(mode==='jump')jumpSpeedMult=3;},
  resetToStart,
  setFall:setFallImmediate,
  triggerFinale:()=>jumpToDescentStation(11,true),
  stopMotion:()=>{walking=false;activePlan=null;glideActive=null;pendingDescentCb=null;walkWeight=0;lastSpeedZ=0;planSpeedZ=0;jumpSpeedMult=1;},
  getState:()=>({step:mode==='walk'?curStep:(mode==='jump'?6:(mode==='rest'||mode==='landing'?11:glideStation)),fromStep:walkFromStep,targetStep,fromZ:walkFromZ,toZ:walkToZ,walkP,walking,mode,jumpPhase:getJumpPhase(),gliding:Boolean(glideActive),fallActive:mode==='glide'||mode==='landing'||landDone,fallF:glidePos/4,finalePhase:getLandingPhase(),j:curJ,mz:curMz,speed:lastSpeedZ}),
  setPaused:v=>{if(paused===v)return;paused=v;if(!paused&&!raf&&!document.hidden){last=performance.now();fpsFrames=0;fpsAcc=0;raf=requestAnimationFrame(frame);}else if(paused&&raf){cancelAnimationFrame(raf);raf=0;}},
  dispose(){
   disposed=true;cancelAnimationFrame(raf);removeEventListener('pointermove',onMove);ro.disconnect();hud&&hud.dispose();
   if(cloudWorld)cloudWorld.dispose();
   if(tower)tower.dispose();
   if(flock)flock.dispose();
   if(parachute)parachute.dispose();
   if(formWorld)formWorld.dispose();
   if(hdrTex)hdrTex.dispose();
   if(envRT)envRT.dispose();
   wallGeo.dispose();wallMat.dispose();finGeo.dispose();finMat.dispose();concMap.dispose();concBump.dispose();
   floorGlaze.dispose();flareTex.dispose();passGlowTex.dispose();puffTex.dispose();entryCloudTex.dispose();blobTex.dispose();
   ledgeRipGeo.dispose();ledgeRipMat.dispose();
   beamGeo.dispose();beamMat.dispose();beamDiscGeo.dispose();beamDiscMat.dispose();beamMoteGeo.dispose();beamMoteMat.dispose();
   dustGeo.dispose();dustMat.dispose();shaftTex.dispose();shaftGeo.dispose();shaftMat.dispose();wispMat.dispose();
   moteGeo.dispose();moteMat.dispose();windGeo.dispose();windMat.dispose();
   stepMat.dispose();edgeLipMat.dispose();
   if(reflector.dispose)reflector.dispose();
   if(pathReflector.dispose)pathReflector.dispose();
   composer.dispose();renderer.dispose();renderer.domElement.remove();
  }
 };
}
