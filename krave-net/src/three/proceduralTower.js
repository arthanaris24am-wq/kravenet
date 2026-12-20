import * as THREE from 'three';
import {mergeGeometries} from 'three/examples/jsm/utils/BufferGeometryUtils.js';

// Tunable tower anchor positions (smooth approach from start -> final overhead position during walk)
export const TOWER_START_POS={x:-8.5,y:27.5,z:-230};
export const TOWER_FINAL_POS={x:1.05,y:34.0,z:-98.0};

// Iteration 2+: Detailed procedural orbital spire station matching reference proportions (~1.25:1 H:W):
// crisp dark slate-navy metal silhouette (darker than horizon sky), subtle one-sided warm sunset rim on +X edges,
// sleek dual-rail antenna mast, wider oval outer ring cutout, chamfered lower industrial block module,
// ultra-fine hanging catenary cables, small warm pinpoint window slits, launch ledge on outer +Z rim, and distance haze.
export function createProceduralTower(){
 const group=new THREE.Group();
 group.visible=false;

 const disposables=[];
 const track=r=>{disposables.push(r);return r};

 const hazeUniforms={
  uMood:{value:0},
  uReveal:{value:0},
  uClear:{value:0}
 };

 function attachTowerHaze(mat,opts={}){
  const{isWindow=false,isCable=false}=opts;
  mat.fog=false;
  mat.customProgramCacheKey=()=>isWindow?'tower_win_v2':(isCable?'tower_cable_v2':'tower_hull_v2');
  mat.onBeforeCompile=shader=>{
   shader.uniforms.uMood=hazeUniforms.uMood;
   shader.uniforms.uReveal=hazeUniforms.uReveal;
   shader.uniforms.uClear=hazeUniforms.uClear;
   shader.vertexShader=shader.vertexShader
    .replace('#include <common>',`#include <common>\nvarying vec3 vTowerWPos;\nvarying vec3 vTowerWNorm;`)
    .replace('#include <worldpos_vertex>',`#include <worldpos_vertex>\nvec4 twp=modelMatrix*vec4(transformed,1.0);\n#ifdef USE_INSTANCING\ntwp=modelMatrix*instanceMatrix*vec4(transformed,1.0);\n#endif\nvTowerWPos=twp.xyz;\nvTowerWNorm=normalize(mat3(modelMatrix)*objectNormal);`);

   const shadeOverride=isWindow?`
    gl_FragColor.rgb*=1.1;
   `:`
    // Isolate from foreground colored rimLights so shaded faces stay cool dark twilight metal
    // and ONLY sun-facing +X edges catch warm golden-peach rim highlight
    vec3 twLight=gl_FragColor.rgb*0.18;
    vec3 baseDark=mix(vec3(0.026,0.030,0.060),vec3(0.020,0.028,0.050),twT1);
    baseDark=mix(baseDark,vec3(0.042,0.024,0.048),twT2);
    float upShade=clamp(vTowerWNorm.y*0.5+0.5,0.0,1.0);
    vec3 coolSide=baseDark*(0.70+0.35*upShade)+twLight;
    float rSun=pow(clamp(dot(normalize(vTowerWNorm),normalize(vec3(0.95,0.16,0.26))),0.0,1.0),2.2);
    float rimThin=pow(clamp(dot(normalize(vTowerWNorm),normalize(vec3(0.98,0.06,0.14))),0.0,1.0),4.5);
    vec3 sunRimCol=mix(mix(vec3(0.98,0.88,1.0),vec3(0.996,0.890,0.780),twT1),vec3(1.0,0.83,0.80),twT2);
    gl_FragColor.rgb=coolSide+sunRimCol*(rSun*0.26+rimThin*0.48)*(0.80+0.42*uClear);
   `;

   const cableExtraHaze=isCable?'0.22':'0.0';

   shader.fragmentShader=shader.fragmentShader
    .replace('#include <common>',`#include <common>
     uniform float uMood;
     uniform float uReveal;
     uniform float uClear;
     varying vec3 vTowerWPos;
     varying vec3 vTowerWNorm;
    `)
    .replace('#include <tonemapping_fragment>',`
     float twT1=smoothstep(0.0,0.50,uMood);
     float twT2=smoothstep(0.50,1.0,uMood);
     vec3 trd=normalize(vTowerWPos-cameraPosition);
     vec3 hZen=mix(mix(vec3(0.042,0.032,0.140),vec3(0.039,0.078,0.125),twT1),vec3(0.085,0.030,0.100),twT2);
     vec3 hMid=mix(mix(vec3(0.26,0.19,0.47),vec3(0.42,0.33,0.40),twT1),vec3(0.50,0.21,0.38),twT2);
     vec3 hHor=mix(mix(vec3(0.56,0.42,0.68),vec3(0.84,0.63,0.54),twT1),vec3(0.86,0.46,0.56),twT2);
     float tup=clamp(trd.y,0.0,1.0);
     vec3 skyHaze=mix(hHor,hMid,smoothstep(0.0,0.11,tup));
     skyHaze=mix(skyHaze,hZen,smoothstep(0.08,0.27,tup));
     vec3 sunDirH=normalize(vec3(mix(0.36,0.24,uMood),0.06,-0.92));
     float sDot=max(0.0,dot(trd,sunDirH));
     vec3 glowCol=mix(mix(vec3(0.96,0.85,0.98),vec3(0.996,0.890,0.780),twT1),vec3(1.0,0.82,0.82),twT2);
     skyHaze+=glowCol*(pow(sDot,3.0)*0.14+pow(sDot,14.0)*0.20);

     ${shadeOverride}

     // Subtle atmospheric silhouette haze (44% far -> 24% closer) + soft cloud-deck horizon fade on lower shaft
     float baseHaze=mix(0.42,0.23,uClear)+${cableExtraHaze};
     float cloudVeil=smoothstep(4.8,-7.5,vTowerWPos.y);
     vec3 targetHaze=mix(skyHaze,hHor*0.92,cloudVeil*0.65);
     float topVeil=smoothstep(34.0,56.0,vTowerWPos.y)*0.22;
     float hazeMix=clamp(max(baseHaze+topVeil,cloudVeil),0.0,1.0);
     hazeMix=mix(1.0,hazeMix,uReveal);
     gl_FragColor.rgb=mix(gl_FragColor.rgb,targetHaze,hazeMix);
     #include <tonemapping_fragment>
    `);
  };
  return track(mat);
 }

 const hullParts=[];
 const darkParts=[];
 const cableParts=[];

 const pushClean=(arr,geo)=>{
  const g=geo.index?geo.toNonIndexed():geo;
  g.deleteAttribute('uv');
  g.computeVertexNormals();
  arr.push(g);
 };
 const addHull=g=>pushClean(hullParts,g);
 const addDark=g=>pushClean(darkParts,g);

 // 1. OUTER FLAT RING ANNULUS (R = 23.0, inner cutout R = 15.8 -> generous crescent cutout like reference)
 const ringProfile=[
  new THREE.Vector2(15.8,-0.32),
  new THREE.Vector2(16.2,-0.58),
  new THREE.Vector2(22.2,-0.56),
  new THREE.Vector2(23.0,-0.22),
  new THREE.Vector2(23.0,0.24),
  new THREE.Vector2(22.2,0.54),
  new THREE.Vector2(16.2,0.52),
  new THREE.Vector2(15.8,0.28),
  new THREE.Vector2(15.8,-0.32)
 ];
 addHull(new THREE.LatheGeometry(ringProfile,72));

 // Radial structural spoke bridges spanning ring <-> hub
 for(let i=0;i<4;i++){
  const a=(i/4)*Math.PI*2+0.42;
  const spoke=new THREE.BoxGeometry(i%2===0?1.1:0.55,0.55,4.6);
  spoke.translate(0,0,14.2);
  spoke.rotateY(a);
  addDark(spoke);
 }
 // Subtle rim stabilizer cleats
 for(let i=0;i<12;i++){
  const a=(i/12)*Math.PI*2;
  const fin=new THREE.BoxGeometry(0.32,0.85,0.75);
  fin.translate(0,0,23.1);
  fin.rotateY(a);
  addDark(fin);
 }

 // 2. INNER STEPPED SAUCER HUB (R = 13.0, concave stepped undersides matching close orbit view)
 const hubProfile=[
  new THREE.Vector2(0.0,-2.6),
  new THREE.Vector2(3.8,-2.5),
  new THREE.Vector2(4.2,-1.9),
  new THREE.Vector2(8.0,-1.75),
  new THREE.Vector2(8.5,-1.15),
  new THREE.Vector2(12.2,-0.95),
  new THREE.Vector2(13.0,-0.35),
  new THREE.Vector2(13.0,0.35),
  new THREE.Vector2(11.8,1.05),
  new THREE.Vector2(6.8,1.55),
  new THREE.Vector2(3.8,2.05),
  new THREE.Vector2(0.0,2.25)
 ];
 addHull(new THREE.LatheGeometry(hubProfile,56));

 // 14 radial underside structural bay girders
 for(let i=0;i<14;i++){
  const a=(i/14)*Math.PI*2;
  const rib=new THREE.BoxGeometry(0.24,0.44,8.6);
  rib.rotateX(-0.12);
  rib.translate(0,-1.55,8.0);
  rib.rotateY(a);
  addDark(rib);
 }

 // 4 crisp solar/radiator vane fins angled cleanly off upper hub base
 for(let i=0;i<4;i++){
  const a=(i/4)*Math.PI*2+0.6;
  const vane=new THREE.BoxGeometry(0.14,1.65,5.2);
  vane.rotateZ(0.22);
  vane.translate(0,1.9,4.6);
  vane.rotateY(a);
  addDark(vane);
 }

 // 3. UPPER ANTENNA SPIRE (sleek tapered dual-rail needle staying cleanly below navbar even at closest approach)
 const mastBase=new THREE.CylinderGeometry(1.10,3.0,2.1,24);
 mastBase.translate(0,3.0,0);
 addHull(mastBase);

 const mainSpire=new THREE.CylinderGeometry(0.15,0.54,15.8,16);
 mainSpire.translate(0,11.8,0);
 addHull(mainSpire);

 const auxSpire=new THREE.CylinderGeometry(0.085,0.13,12.8,8);
 auxSpire.translate(0.48,10.5,0);
 addDark(auxSpire);
 for(let y=5.2;y<=15.4;y+=2.4){
  const rung=new THREE.BoxGeometry(0.52,0.11,0.15);
  rung.translate(0.24,y,0);
  addDark(rung);
 }
 [[9.2,0.82,0.38],[13.8,0.64,0.32],[19.3,0.86,0.42],[20.0,0.48,0.28]].forEach(([y,r,h])=>{
  const c=new THREE.CylinderGeometry(r,r*1.06,h,16);
  c.translate(0,y,0);
  addHull(c);
 });

 // 4. MID NECK & CYLINDRICAL CORE MODULE (y = -2.2 .. -10.4)
 const neck=new THREE.CylinderGeometry(1.85,2.8,2.8,24);
 neck.translate(0,-3.6,0);
 addDark(neck);

 const cylModule=new THREE.CylinderGeometry(2.15,2.15,4.6,24);
 cylModule.translate(0,-7.1,0);
 addHull(cylModule);
 [-5.3,-8.9].forEach(y=>{
  const band=new THREE.CylinderGeometry(2.34,2.34,0.36,24);
  band.translate(0,y,0);
  addDark(band);
 });

 const transCollar=new THREE.CylinderGeometry(1.35,2.05,1.5,20);
 transCollar.translate(0,-10.1,0);
 addDark(transCollar);

 // 5. LOWER CHAMFERED INDUSTRIAL BOX MODULE (rounded/chamfered extruded cross-section like reference zoom)
 function beveledBlockGeo(w,d,h,r,yCenter){
  const s=new THREE.Shape();
  const hw=w*0.5,hd=d*0.5;
  s.moveTo(-hw+r,-hd); s.lineTo(hw-r,-hd); s.quadraticCurveTo(hw,-hd,hw,-hd+r);
  s.lineTo(hw,hd-r); s.quadraticCurveTo(hw,hd,hw-r,hd);
  s.lineTo(-hw+r,hd); s.quadraticCurveTo(-hw,hd,-hw,hd-r);
  s.lineTo(-hw,-hd+r); s.quadraticCurveTo(-hw,-hd,-hw+r,-hd);
  const g=new THREE.ExtrudeGeometry(s,{depth:h,bevelEnabled:true,bevelThickness:0.45,bevelSize:0.45,bevelSegments:2,curveSegments:8});
  g.rotateX(Math.PI*0.5);
  g.translate(0,yCenter+h*0.5,0);
  return g;
 }
 addHull(beveledBlockGeo(6.8,5.6,8.4,0.85,-15.6));
 addDark(beveledBlockGeo(7.6,6.2,2.1,0.75,-15.0));

 // 6. LOWER ANCHOR SPINDLE & TAPERED HORIZON SPIRE (y = -20.2 .. -36.5)
 const lowerCollar=new THREE.CylinderGeometry(1.45,0.95,2.2,20);
 lowerCollar.translate(0,-21.2,0);
 addHull(lowerCollar);

 const subPod=new THREE.CylinderGeometry(1.18,1.02,1.9,18);
 subPod.translate(0,-23.6,0);
 addDark(subPod);

 const lowerNeedle=new THREE.CylinderGeometry(0.48,0.18,12.5,12);
 lowerNeedle.translate(0,-30.5,0);
 addHull(lowerNeedle);

 for(let i=0;i<4;i++){
  const a=(i/4)*Math.PI*2+0.38;
  const lf=new THREE.BoxGeometry(0.14,4.8,1.1);
  lf.translate(0,-25.4,0.88);
  lf.rotateY(a);
  addDark(lf);
 }

 // 7. DELICATE HANGING CATENARY CABLES (thin hairline arcs matching reference zoom_t0)
 for(let i=0;i<14;i++){
  const a=(i/14)*Math.PI*2+0.12;
  const ca=Math.cos(a),sa=Math.sin(a);
  const p0=new THREE.Vector3(ca*20.8,-0.55,sa*20.8);
  const p2=new THREE.Vector3(ca*2.9,-10.8,sa*2.9);
  const p1=new THREE.Vector3(ca*12.6,-8.8,sa*12.6);
  const g=new THREE.TubeGeometry(new THREE.CatmullRomCurve3([p0,p1,p2]),10,0.032,4,false);
  pushClean(cableParts,g);
 }
 for(let i=0;i<12;i++){
  const a=(i/12)*Math.PI*2+0.35;
  const ca=Math.cos(a),sa=Math.sin(a);
  const p0=new THREE.Vector3(ca*10.6,-1.3,sa*10.6);
  const p2=new THREE.Vector3(ca*2.1,-9.1,sa*2.1);
  const p1=new THREE.Vector3(ca*6.4,-7.5,sa*6.4);
  const g=new THREE.TubeGeometry(new THREE.CatmullRomCurve3([p0,p1,p2]),8,0.026,4,false);
  pushClean(cableParts,g);
 }

 // Merge into 3 base draw calls + 1 InstancedMesh pinpoint windows
 const hullMat=attachTowerHaze(new THREE.MeshStandardMaterial({
  color:0x0b101b,roughness:0.70,metalness:0.45,envMapIntensity:0.06
 }));
 const darkMat=attachTowerHaze(new THREE.MeshStandardMaterial({
  color:0x060912,roughness:0.78,metalness:0.35,envMapIntensity:0.04
 }));
 const cableMat=attachTowerHaze(new THREE.MeshStandardMaterial({
  color:0x050810,roughness:0.85,metalness:0.20,envMapIntensity:0.02
 }),{isCable:true});

 const hullMesh=new THREE.Mesh(track(mergeGeometries(hullParts,false)),hullMat);
 const darkMesh=new THREE.Mesh(track(mergeGeometries(darkParts,false)),darkMat);
 const cableMesh=new THREE.Mesh(track(mergeGeometries(cableParts,false)),cableMat);
 group.add(hullMesh,darkMesh,cableMesh);

 hullParts.forEach(g=>g.dispose());
 darkParts.forEach(g=>g.dispose());
 cableParts.forEach(g=>g.dispose());

 // Subtle pinpoint warm window slits & mast top beacon (tiny glints softened by haze)
 const winGeo=track(new THREE.BoxGeometry(0.20,0.12,0.12));
 const winMat=attachTowerHaze(new THREE.MeshStandardMaterial({
  color:0xffe4be,emissive:0xffbe76,emissiveIntensity:0.85,roughness:0.3,metalness:0.1
 }),{isWindow:true});
 const winPos=[];
 for(let i=0;i<16;i++){
  const a=(i/16)*Math.PI*2;
  winPos.push([Math.cos(a)*12.95,-0.1,Math.sin(a)*12.95,a]);
 }
 for(let r=0;r<4;r++){
  const wy=-12.8-r*1.8;
  winPos.push([2.5,wy,3.22,0],[-2.5,wy,3.22,0],[3.82,wy,1.4,Math.PI*0.5]);
 }
 winPos.push([0,20.1,0.48,0]);

 const winInst=new THREE.InstancedMesh(winGeo,winMat,winPos.length);
 const m4=new THREE.Matrix4(),q4=new THREE.Quaternion(),vS=new THREE.Vector3(1,1,1),vP=new THREE.Vector3(),yAx=new THREE.Vector3(0,1,0);
 winPos.forEach(([x,y,z,ry],i)=>{
  vP.set(x,y,z);
  q4.setFromAxisAngle(yAx,ry);
  m4.compose(vP,q4,vS);
  winInst.setMatrixAt(i,m4);
 });
 winInst.instanceMatrix.needsUpdate=true;
 group.add(winInst);

 // Cantilevered launch ledge deck on the outer +Z rim (revealed for the deliberate tower jump!)
 const launchLedge=new THREE.Group();
 const ledgeDeck=new THREE.Mesh(track(new THREE.BoxGeometry(3.4,0.48,4.6)),darkMat);
 ledgeDeck.position.set(0,0.28,24.6);
 const ledgeTrim=new THREE.Mesh(track(new THREE.BoxGeometry(3.52,0.12,4.72)),hullMat);
 ledgeTrim.position.set(0,0.52,24.6);
 const safetyMat=track(new THREE.MeshBasicMaterial({color:0xb8a6ff,transparent:true,opacity:0.82}));
 const safetyFront=new THREE.Mesh(track(new THREE.BoxGeometry(3.3,0.06,0.10)),safetyMat);
 safetyFront.position.set(0,0.59,26.86);
 const safetyL=new THREE.Mesh(track(new THREE.BoxGeometry(0.08,0.06,4.5)),safetyMat);
 safetyL.position.set(-1.66,0.59,24.6);
 const safetyR=safetyL.clone();safetyR.position.x=1.66;
 launchLedge.add(ledgeDeck,ledgeTrim,safetyFront,safetyL,safetyR);
 launchLedge.visible=false;
 group.add(launchLedge);

 // Standing target anchor right on top of the cantilevered launch ledge (world-space helper)
 const ledgeAnchorLocal=new THREE.Vector3(0,0.58,23.6);
 const ledgeEdgeLocal=new THREE.Vector3(0,0.58,26.4);

 // Negative rotation.x (-0.15 rad) tips back edge down / front edge up so camera views the elliptical underside cutout (~16 deg) cleanly,
 // positioned at TOWER_START_POS so top mast stays strictly below nav pill & outer ring fits cleanly inside mobile 390px view
 group.position.set(TOWER_START_POS.x,TOWER_START_POS.y,TOWER_START_POS.z);
 group.rotation.set(-0.15,-0.24,0);

 return{
  group,
  launchLedge,
  getLedgeWorldPos(out=new THREE.Vector3(),edge=false){
   group.updateMatrixWorld(true);
   return out.copy(edge?ledgeEdgeLocal:ledgeAnchorLocal).applyMatrix4(group.matrixWorld);
  },
  update(jCloud,revealOp,approachT=0,showLedge=false){
   group.visible=revealOp>0.004;
   launchLedge.visible=Boolean(showLedge)&&group.visible;
   if(!group.visible)return;
   const u=THREE.MathUtils.clamp(approachT,0,1);
   group.position.set(
    THREE.MathUtils.lerp(TOWER_START_POS.x,TOWER_FINAL_POS.x,u),
    THREE.MathUtils.lerp(TOWER_START_POS.y,TOWER_FINAL_POS.y,u),
    THREE.MathUtils.lerp(TOWER_START_POS.z,TOWER_FINAL_POS.z,u)
   );
   group.rotation.set(
    THREE.MathUtils.lerp(-0.15,-0.04,u),
    THREE.MathUtils.lerp(-0.24,0.0,u),
    0
   );
   hazeUniforms.uMood.value=THREE.MathUtils.clamp(jCloud,0,1);
   hazeUniforms.uReveal.value=revealOp;
   hazeUniforms.uClear.value=THREE.MathUtils.smoothstep(jCloud,0.02,1.0);
  },
  dispose(){
   disposables.forEach(d=>d.dispose());
  }
 };
}
