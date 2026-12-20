import * as THREE from 'three';
import {mergeGeometries} from 'three/examples/jsm/utils/BufferGeometryUtils.js';

// Original flock of 22 dark swept gull-wing craft (14 on mobile) gliding in curved mid/far distance streams
// strictly within the central sky/horizon band so outer 34% service card zones remain completely unobstructed.
export function createCraftFlock(desktopCount=22){
 const parts=[];
 const push=g=>{
  const ni=g.index?g.toNonIndexed():g;
  ni.deleteAttribute('uv');
  ni.computeVertexNormals();
  parts.push(ni);
 };

 // Sleek angular stealth fuselage needle along +Z nose / -Z tail
 const body=new THREE.ConeGeometry(0.18,1.55,5);
 body.rotateX(Math.PI*0.5);
 push(body);

 const canopy=new THREE.BoxGeometry(0.18,0.13,0.44);
 canopy.translate(0,0.08,0.08);
 push(canopy);

 // Swept gull-wings (inner dihedral + angled downward outer wingtips for unmistakable silhouette)
 [-1,1].forEach(side=>{
  const innerWing=new THREE.BoxGeometry(0.95,0.045,0.42);
  innerWing.rotateY(side*-0.42);
  innerWing.rotateZ(side*0.14);
  innerWing.translate(side*0.50,0.03,-0.08);
  push(innerWing);

  const outerWing=new THREE.BoxGeometry(0.62,0.04,0.28);
  outerWing.rotateY(side*-0.58);
  outerWing.rotateZ(side*-0.42);
  outerWing.translate(side*1.04,-0.06,-0.32);
  push(outerWing);

  const tailFin=new THREE.BoxGeometry(0.035,0.26,0.26);
  tailFin.rotateZ(side*-0.36);
  tailFin.translate(side*0.16,0.12,-0.56);
  push(tailFin);
 });

 const craftGeo=mergeGeometries(parts,false);
 parts.forEach(p=>p.dispose());

 const flockUniforms={uMood:{value:0},uReveal:{value:0}};
 const craftMat=new THREE.MeshStandardMaterial({
  color:0x080c16,roughness:0.55,metalness:0.45,envMapIntensity:0.06,fog:false
 });
 craftMat.customProgramCacheKey=()=>'craft_flock_v2';
 craftMat.onBeforeCompile=shader=>{
  shader.uniforms.uMood=flockUniforms.uMood;
  shader.uniforms.uReveal=flockUniforms.uReveal;
  shader.vertexShader=shader.vertexShader
   .replace('#include <common>',`#include <common>\nvarying vec3 vCraftWPos;\nvarying vec3 vCraftWNorm;`)
   .replace('#include <worldpos_vertex>',`#include <worldpos_vertex>\nvec4 cwp=modelMatrix*instanceMatrix*vec4(transformed,1.0);\nvCraftWPos=cwp.xyz;\nvCraftWNorm=normalize(mat3(modelMatrix)*mat3(instanceMatrix)*objectNormal);`);
  shader.fragmentShader=shader.fragmentShader
   .replace('#include <common>',`#include <common>\nuniform float uMood;\nuniform float uReveal;\nvarying vec3 vCraftWPos;\nvarying vec3 vCraftWNorm;`)
   .replace('#include <tonemapping_fragment>',`
    float cfT1=smoothstep(0.0,0.50,uMood);
    float cfT2=smoothstep(0.50,1.0,uMood);
    vec3 crd=normalize(vCraftWPos-cameraPosition);
    vec3 cZen=mix(mix(vec3(0.042,0.032,0.140),vec3(0.039,0.078,0.125),cfT1),vec3(0.085,0.030,0.100),cfT2);
    vec3 cMid=mix(mix(vec3(0.26,0.19,0.47),vec3(0.42,0.33,0.40),cfT1),vec3(0.50,0.21,0.38),cfT2);
    vec3 cHor=mix(mix(vec3(0.56,0.42,0.68),vec3(0.84,0.63,0.54),cfT1),vec3(0.86,0.46,0.56),cfT2);
    float cup=clamp(crd.y,0.0,1.0);
    vec3 cHaze=mix(cHor,cMid,smoothstep(0.0,0.11,cup));
    cHaze=mix(cHaze,cZen,smoothstep(0.08,0.27,cup));
    vec3 cBase=vec3(0.025,0.032,0.055)+gl_FragColor.rgb*0.18;
    float cRim=pow(clamp(dot(normalize(vCraftWNorm),normalize(vec3(0.94,0.18,0.28))),0.0,1.0),2.4);
    vec3 rimC=mix(mix(vec3(0.96,0.84,0.98),vec3(0.996,0.890,0.780),cfT1),vec3(1.0,0.82,0.82),cfT2);
    gl_FragColor.rgb=cBase+rimC*cRim*0.30;
    float dist=length(cameraPosition-vCraftWPos);
    float dHaze=mix(0.32,0.66,smoothstep(65.0,190.0,dist));
    float fMix=mix(1.0,dHaze,uReveal);
    gl_FragColor.rgb=mix(gl_FragColor.rgb,cHaze,fMix);
    #include <tonemapping_fragment>
   `);
 };

 const inst=new THREE.InstancedMesh(craftGeo,craftMat,desktopCount);
 inst.frustumCulled=false;
 inst.visible=false;

 // Sleek mid/far orbital glider streams sweeping cleanly past center-left sky without dropping reflections onto foreground path
 const slots=[];
 for(let i=0;i<desktopCount;i++){
  const stream=i<12?0:1;
  const u=stream===0?i/12:(i-12)/Math.max(1,desktopCount-12);
  slots.push({
   stream,
   phase0:u*Math.PI*2+(stream*1.3),
   speed:stream===0?(0.12+(i%5)*0.01):(0.08+(i%4)*0.01),
   latPhase:(i*1.97)%6.283,
   yOff:((i*37)%11-5)*0.55,
   zBias:stream===0?(-74-u*42):(-148-u*36),
   scale:stream===0?(0.36+(i%3)*0.05):(0.58+(i%3)*0.08)
  });
 }

 const posA=new THREE.Vector3(),posB=new THREE.Vector3(),fwd=new THREE.Vector3();
 const m4=new THREE.Matrix4(),qLook=new THREE.Quaternion(),qRoll=new THREE.Quaternion(),zAx=new THREE.Vector3(0,0,1),sV=new THREE.Vector3();
 const lookM=new THREE.Matrix4(),upV=new THREE.Vector3(0,1,0);

 function sampleCurve(s,tVal,anchorX,anchorZ,camAspect,out){
  const ph=s.phase0+tVal*s.speed;
  // Constrain mid/far streams inside central-left sky band above clouds (~38%..58% X) clear of 34% side cards and foreground path mirror
  const maxHalfX=camAspect<0.85?5.0:(s.stream===0?10.0:17.5);
  const centerBias=s.stream===0?-8.2:-11.0;
  const x=anchorX+centerBias+Math.sin(ph)*maxHalfX+Math.sin(ph*2.1+s.latPhase)*1.5;
  const baseY=s.stream===0?8.4:13.8;
  const y=baseY+s.yOff+Math.cos(ph*1.4+0.6)*1.35;
  const z=s.stream===0?(anchorZ+s.zBias-8+Math.cos(ph)*8.0):(-182+Math.sin(ph*0.8)*26+s.yOff*1.5);
  out.set(x,y,z);
 }

 return{
  mesh:inst,
  update(jCloud,revealOp,timeSec,pathX,camZ,camAspect,reduced){
   inst.visible=revealOp>0.004;
   if(!inst.visible)return;
   flockUniforms.uMood.value=THREE.MathUtils.clamp(jCloud,0,1);
   flockUniforms.uReveal.value=revealOp;

   const activeCount=camAspect<0.85?Math.min(15,desktopCount):desktopCount;
   inst.count=activeCount;
   const tAnim=reduced?1.5:timeSec;

   for(let i=0;i<activeCount;i++){
    const s=slots[i];
    sampleCurve(s,tAnim,pathX,camZ,camAspect,posA);
    sampleCurve(s,tAnim+0.08,pathX,camZ,camAspect,posB);
    fwd.subVectors(posB,posA);
    if(fwd.lengthSq()<1e-6)fwd.set(0,0,-1);
    fwd.normalize();
    lookM.lookAt(posB,posA,upV);
    qLook.setFromRotationMatrix(lookM);
    const bank=THREE.MathUtils.clamp(fwd.x*-0.75,-0.55,0.55);
    qRoll.setFromAxisAngle(zAx,bank);
    qLook.multiply(qRoll);
    sV.setScalar(s.scale);
    m4.compose(posA,qLook,sV);
    inst.setMatrixAt(i,m4);
   }
   inst.instanceMatrix.needsUpdate=true;
  },
  dispose(){
   craftGeo.dispose();
   craftMat.dispose();
  }
 };
}
