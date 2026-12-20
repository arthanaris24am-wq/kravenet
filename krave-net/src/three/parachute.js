import * as THREE from 'three';

// Realistic procedural 7-cell ram-air parachute (zero external files, mobile-friendly):
// - Rounded leading edge (airfoil upper + lower surfaces), 7 puffed cells, arched span (anhedral), tip stabilizers
// - Generated ripstop grid-weave albedo + normal texture (deep violet & white panels, KN mark, cyan stripe, seams)
// - Full staged deployment: pilot chute -> bridle & bag -> line stretch -> slider drop & nose-first unfurl -> shock -> steady glide
// - A/B/C/D line groups (LineSegments per group, bowed catenary) + brake lines to hand toggles
// - Reusable scratch vectors (zero per-frame allocations!)

function makeRipstopTextures(){
 const w=512,h=256;
 const c=document.createElement('canvas');c.width=w;c.height=h;
 const ctx=c.getContext('2d');
 const n=document.createElement('canvas');n.width=256;n.height=128;
 const nctx=n.getContext('2d');

 const cells=7,cw=w/cells;
 for(let i=0;i<cells;i++){
  const isWhite=i===1||i===3||i===5;
  const g=ctx.createLinearGradient(0,0,0,h);
  if(isWhite){
   g.addColorStop(0,'#ddd7f2');
   g.addColorStop(0.5,'#cbc0ec');
   g.addColorStop(1,'#b09ede');
  }else{
   g.addColorStop(0,'#45209b');
   g.addColorStop(0.52,'#2c1468');
   g.addColorStop(1,'#180a3e');
  }
  ctx.fillStyle=g;ctx.fillRect(i*cw,0,cw+1,h);
  // Stitched seam ribs
  ctx.strokeStyle='rgba(12,6,30,0.62)';ctx.lineWidth=3;
  ctx.beginPath();ctx.moveTo(i*cw,0);ctx.lineTo(i*cw,h);ctx.stroke();
  ctx.setLineDash([4,4]);ctx.strokeStyle='rgba(255,255,255,0.28)';ctx.lineWidth=1;
  ctx.beginPath();ctx.moveTo(i*cw+3,0);ctx.lineTo(i*cw+3,h);ctx.stroke();
  ctx.setLineDash([]);
 }
 // Thin cyan accent stripe & magenta-violet nose trim
 ctx.fillStyle='#5ee6ff';ctx.fillRect(0,26,w,7);
 ctx.fillStyle='#c49eff';ctx.fillRect(0,0,w,6);
 ctx.fillStyle='#ff8cf0';ctx.fillRect(0,h-7,w,7);

 // Crisp subtle KN mark centered on middle white cell (cell 3), vertically flipped for v:0(nose)->1(tail) view
 ctx.save();
 ctx.translate(w*0.5,h*0.54);
 ctx.scale(1,-1);
 ctx.fillStyle='#1d0d4e';
 ctx.font='800 30px system-ui, Segoe UI, sans-serif';
 ctx.textAlign='center';ctx.textBaseline='middle';
 ctx.fillText('KN',0,0);
 ctx.restore();

 // Subtle ripstop grid weave on albedo
 ctx.strokeStyle='rgba(255,255,255,0.05)';ctx.lineWidth=1;
 for(let x=0;x<w;x+=8){ctx.beginPath();ctx.moveTo(x,0);ctx.lineTo(x,h);ctx.stroke();}
 for(let y=0;y<h;y+=8){ctx.beginPath();ctx.moveTo(0,y);ctx.lineTo(w,y);ctx.stroke();}

 // Procedural ripstop normal map (grid weave + soft rib creases)
 nctx.fillStyle='rgb(128,128,255)';nctx.fillRect(0,0,256,128);
 nctx.strokeStyle='rgb(154,128,255)';nctx.lineWidth=1;
 for(let x=0;x<256;x+=6){nctx.beginPath();nctx.moveTo(x,0);nctx.lineTo(x,128);nctx.stroke();}
 nctx.strokeStyle='rgb(128,154,255)';
 for(let y=0;y<128;y+=6){nctx.beginPath();nctx.moveTo(0,y);nctx.lineTo(256,y);nctx.stroke();}

 const map=new THREE.CanvasTexture(c);
 map.colorSpace=THREE.SRGBColorSpace;
 map.wrapS=THREE.ClampToEdgeWrapping;map.wrapT=THREE.ClampToEdgeWrapping;
 const nMap=new THREE.CanvasTexture(n);
 nMap.wrapS=THREE.RepeatWrapping;nMap.wrapT=THREE.RepeatWrapping;
 return{map,nMap};
}

// Double-surface airfoil canopy (upper + lower skin forming rounded nose cells & stabilizer tips)
function buildRamAirGeo(span=5.1,chord=2.05,arch=1.12,cells=7,segX=42,segZ=10){
 const pos=[],uv=[],idx=[];
 const pushStrip=(isUpper)=>{
  const base=pos.length/3;
  for(let iz=0;iz<=segZ;iz++){
   const v=iz/segZ; // 0 = nose (+Z), 1 = tail (-Z)
   const z=(0.5-v)*chord;
   const thick=Math.sin(Math.pow(v,0.68)*Math.PI)*(isUpper?0.34:-0.11);
   for(let ix=0;ix<=segX;ix++){
    const u=ix/segX;
    const sx=(u-0.5)*2;
    const x=sx*span*0.5;
    const archY=-sx*sx*arch*0.64;
    const cellBulge=Math.pow(Math.abs(Math.sin(u*cells*Math.PI)),0.52)*(isUpper?0.15:-0.04)*(0.45+0.55*Math.sin(v*Math.PI));
    // Nose opening slightly recessed on lower skin so cells read hollow from front
    const noseOpen=!isUpper&&v<0.12?0.06*(1-v/0.12):0;
    pos.push(x,archY+thick+cellBulge+noseOpen,z);
    uv.push(u,v);
   }
  }
  const stride=segX+1;
  for(let iz=0;iz<segZ;iz++){
   for(let ix=0;ix<segX;ix++){
    const a=base+iz*stride+ix,b=a+1,c=a+stride,d=c+1;
    if(isUpper)idx.push(a,c,b,b,c,d);
    else idx.push(a,b,c,b,d,c);
   }
  }
 };
 pushStrip(true);
 pushStrip(false);

 // Tip stabilizer panels (left & right end-cells)
 for(const side of [-1,1]){
  const b=pos.length/3;
  const x=side*span*0.5;
  const yTop=-arch*0.64+0.12;
  pos.push(
   x,yTop,chord*0.48,
   x,yTop-0.56,chord*0.18,
   x,yTop-0.50,-chord*0.48,
   x,yTop+0.02,-chord*0.48
  );
  uv.push(side<0?0:1,0, side<0?0:1,0.4, side<0?0:1,1, side<0?0:1,1);
  idx.push(b,b+1,b+2,b,b+2,b+3);
 }
 const geo=new THREE.BufferGeometry();
 geo.setAttribute('position',new THREE.Float32BufferAttribute(pos,3));
 geo.setAttribute('uv',new THREE.Float32BufferAttribute(uv,2));
 geo.setIndex(idx);
 geo.computeVertexNormals();
 return geo;
}

export function createParachute(tierSettings={}){
 const segX=tierSettings.canopySegX||42;
 const segZ=tierSettings.canopySegZ||10;
 const lineSegs=tierSettings.lineSegs||3;
 const group=new THREE.Group();
 group.visible=false;

 const canopyPivot=new THREE.Group();
 group.add(canopyPivot);

 const {map:tex,nMap}=makeRipstopTextures();
 const canopyGeo=buildRamAirGeo(5.1,2.05,1.12,7,segX,segZ);
 const uniforms={
  uTime:{value:0},
  uRipple:{value:0.25},
  uBrake:{value:0},
  uOpacity:{value:0},
  tMap:{value:tex},
  tNormal:{value:nMap}
 };

 const canopyMat=new THREE.ShaderMaterial({
  transparent:true,
  side:THREE.DoubleSide,
  depthWrite:false,
  uniforms,
  vertexShader:`
   uniform float uTime;uniform float uRipple;uniform float uBrake;
   varying vec2 vUv;varying vec3 vN;varying vec3 vW;
   void main(){
    vUv=uv;
    vec3 p=position;
    float tail=smoothstep(0.55,1.0,uv.y);
    float edge=abs(uv.x-0.5)*2.0;
    float flutter=sin(uTime*8.2+uv.x*18.0+uv.y*10.0)*0.055*uRipple*(0.2+0.8*tail);
    float breathe=sin(uTime*2.0)*0.038*(1.0-edge*0.4);
    // Brake pull curls trailing edge cleanly downward during turns & final flare!
    p.y+=flutter+breathe-uBrake*tail*0.58;
    p.z-=uBrake*tail*0.18;
    vN=normalize(mat3(modelMatrix)*normal);
    vec4 wp=modelMatrix*vec4(p,1.0);
    vW=wp.xyz;
    gl_Position=projectionMatrix*viewMatrix*wp;
   }
  `,
  fragmentShader:`
   precision highp float;
   uniform sampler2D tMap;uniform sampler2D tNormal;uniform float uOpacity;
   varying vec2 vUv;varying vec3 vN;varying vec3 vW;
   void main(){
    vec3 albedo=texture2D(tMap,vUv).rgb;
    vec3 weave=texture2D(tNormal,vUv*vec2(14.0,7.0)).rgb*2.0-1.0;
    vec3 n=normalize(vN+weave*0.08);
    vec3 vd=normalize(cameraPosition-vW);
    float ndv=abs(dot(n,vd));
    float fres=pow(1.0-ndv,2.3);
    // Soft sun-backlit translucency + warm rim + crisp cyan/violet edge
    vec3 sunD=normalize(vec3(0.45,0.22,-0.86));
    float sss=pow(max(0.0,dot(-vd,sunD)),2.4)*0.32;
    vec3 inner=mix(vec3(0.28,0.16,0.58),vec3(0.76,0.66,0.92),vUv.y)*0.16;
    vec3 warmRim=vec3(0.96,0.78,0.90)*(fres*0.44+sss*0.65);
    vec3 col=albedo*(0.58+0.34*ndv)+inner+warmRim;
    gl_FragColor=vec4(col,uOpacity);
   }
  `
 });

 const canopyMesh=new THREE.Mesh(canopyGeo,canopyMat);
 canopyMesh.frustumCulled=false;
 canopyPivot.add(canopyMesh);

 // Pilot chute + bridle + deployment bag (visible in real staged deployment sequence!)
 const pilotGeo=new THREE.SphereGeometry(0.30,10,7,0,Math.PI*2,0,Math.PI*0.62);
 const pilotMat=new THREE.MeshBasicMaterial({color:0xefe2ff,transparent:true,opacity:0,side:THREE.DoubleSide,depthWrite:false});
 const pilotMesh=new THREE.Mesh(pilotGeo,pilotMat);
 group.add(pilotMesh);

 const bagGeo=new THREE.BoxGeometry(0.46,0.52,0.28);
 const bagMat=new THREE.MeshBasicMaterial({color:0x2b185c,transparent:true,opacity:0,depthWrite:false});
 const bagMesh=new THREE.Mesh(bagGeo,bagMat);
 group.add(bagMesh);

 const bridleGeo=new THREE.BufferGeometry();
 bridleGeo.setAttribute('position',new THREE.BufferAttribute(new Float32Array(6),3));
 const bridleMat=new THREE.LineBasicMaterial({color:0xd8c8ff,transparent:true,opacity:0,depthWrite:false});
 const bridleLine=new THREE.Line(bridleGeo,bridleMat);
 bridleLine.frustumCulled=false;
 group.add(bridleLine);

 // Slider rectangle that rides down the suspension lines during unfurl
 const sliderGeo=new THREE.PlaneGeometry(0.86,0.52);
 const sliderMat=new THREE.MeshBasicMaterial({color:0xd8c8ff,transparent:true,opacity:0,side:THREE.DoubleSide,depthWrite:false});
 const sliderMesh=new THREE.Mesh(sliderGeo,sliderMat);
 sliderMesh.rotation.x=-Math.PI/2;
 group.add(sliderMesh);

 // Structured A, B, C, D line groups (8 lines per side = 16 total across 4 chordwise rows) + 2 brake lines -> toggles
 const rowsV=[0.10,0.36,0.64,0.92];
 const rowColors=[0xe8dcff,0xd2c4ff,0xc2b2fa,0x9ee8ff];
 const groupMeshes=[];
 const groupAnchors=[];

 for(let r=0;r<4;r++){
  const anchors=[];
  for(const side of [-1,1]){
   for(let j=0;j<2;j++){
    const u=0.5+side*(0.16+j*0.26);
    const sx=(u-0.5)*2;
    anchors.push({local:new THREE.Vector3(sx*2.55,-sx*sx*1.12*0.64-0.02,(0.5-rowsV[r])*2.05),side});
   }
  }
  const posArr=new Float32Array(anchors.length*lineSegs*6);
  const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.BufferAttribute(posArr,3));
  const m=new THREE.LineBasicMaterial({color:rowColors[r],transparent:true,opacity:0,depthWrite:false});
  const ls=new THREE.LineSegments(g,m);ls.frustumCulled=false;group.add(ls);
  groupMeshes.push({ls,geo:g,mat:m});
  groupAnchors.push(anchors);
 }

 // Two brake lines from trailing edge tips -> hand toggles
 const brakeGeo=new THREE.BufferGeometry();
 brakeGeo.setAttribute('position',new THREE.BufferAttribute(new Float32Array(2*lineSegs*6),3));
 const brakeMat=new THREE.LineBasicMaterial({color:0xffa8f2,transparent:true,opacity:0,depthWrite:false});
 const brakeLines=new THREE.LineSegments(brakeGeo,brakeMat);brakeLines.frustumCulled=false;
 group.add(brakeLines);
 const brakeAnchors=[
  {local:new THREE.Vector3(-2.35,-0.58,-0.94),side:-1},
  {local:new THREE.Vector3(2.35,-0.58,-0.94),side:1}
 ];

 const spring={px:0,pz:0,vx:0,vz:0};
 const tmpW=new THREE.Vector3(),tmpMid=new THREE.Vector3(),tmpPrev=new THREE.Vector3();

 return{
  group,
  canopyPivot,
  reset(){
   group.visible=false;
   spring.px=spring.pz=spring.vx=spring.vz=0;
   uniforms.uOpacity.value=0;
   for(let i=0;i<groupMeshes.length;i++)groupMeshes[i].mat.opacity=0;
   brakeMat.opacity=0;pilotMat.opacity=0;bagMat.opacity=0;bridleMat.opacity=0;sliderMat.opacity=0;
   canopyPivot.scale.setScalar(0.05);
  },
  // Reusable zero-alloc update
  update(opts,dt,nowSec){
   const{
    lShoulderPos,rShoulderPos,lHandPos,rHandPos,
    canopyScaleX=1,canopyScaleY=1,canopyScaleZ=1,
    opacity=1,ripple=0.22,brake=0,
    pilotOut=0,bagOut=0,linePay=1,sliderFrac=0,
    flarePitch=0,bodyYaw=0,swayX=0,swayZ=0,lineSlack=0,collapseDrop=0
   }=opts;
   group.visible=opacity>0.01||pilotOut>0.01||bagOut>0.01;
   if(!group.visible)return;

   // Damped spring pendulum lag (~1s natural lag)
   const stiff=12,damp=3.8;
   spring.vx+=((swayX-spring.px)*stiff-spring.vx*damp)*dt;
   spring.vz+=((swayZ-spring.pz)*stiff-spring.vz*damp)*dt;
   spring.px+=spring.vx*dt;spring.pz+=spring.vz*dt;

   const midX=(lShoulderPos.x+rShoulderPos.x)*0.5;
   const midY=(lShoulderPos.y+rShoulderPos.y)*0.5;
   const midZ=(lShoulderPos.z+rShoulderPos.z)*0.5;

   const lineLen=2.55*linePay-collapseDrop*1.1;
   canopyPivot.position.set(
    midX+spring.px*1.15,
    midY+Math.max(0.35,lineLen-collapseDrop*1.45),
    midZ+spring.pz*1.15-flarePitch*0.62-collapseDrop*0.85
   );
   canopyPivot.rotation.set(flarePitch*0.50+spring.pz*0.18,bodyYaw,-spring.px*0.24);
   canopyPivot.scale.set(
    Math.max(0.04,canopyScaleX),
    Math.max(0.04,canopyScaleY*(1-collapseDrop*0.45)),
    Math.max(0.04,canopyScaleZ*(1-collapseDrop*0.22))
   );
   canopyPivot.updateMatrixWorld(true);

   uniforms.uTime.value=nowSec;
   uniforms.uRipple.value=ripple;
   uniforms.uBrake.value=brake;
   uniforms.uOpacity.value=opacity;

   // Pilot chute + bridle + deployment bag
   const showPilot=pilotOut>0.02&&opacity<0.95;
   pilotMesh.visible=showPilot;bridleLine.visible=showPilot;
   if(showPilot){
    const pOff=0.8+pilotOut*3.2;
    pilotMesh.position.set(midX,midY+0.55+pOff*0.65,midZ-pOff*0.65);
    pilotMesh.rotation.set(-0.75,bodyYaw,0);
    pilotMat.opacity=Math.min(1,pilotOut*0.9)*(1-Math.max(0,(canopyScaleX-0.75)*3.5));
    const bp=bridleGeo.attributes.position.array;
    bp[0]=midX;bp[1]=midY+0.15;bp[2]=midZ;
    bp[3]=pilotMesh.position.x;bp[4]=pilotMesh.position.y;bp[5]=pilotMesh.position.z;
    bridleGeo.attributes.position.needsUpdate=true;
    bridleMat.opacity=pilotMat.opacity*0.88;
   }
   bagMesh.visible=bagOut>0.02&&bagOut<0.98;
   if(bagMesh.visible){
    bagMesh.position.set(midX,midY+0.35+bagOut*2.3,midZ-0.25);
    bagMesh.rotation.set(0.15,bodyYaw,0);
    bagMat.opacity=Math.sin(bagOut*Math.PI)*0.9;
   }

   // Slider drops down lines from canopy base toward shoulders as canopy unfurls
   sliderMesh.visible=opacity>0.12&&sliderFrac>0.01&&sliderFrac<0.98;
   if(sliderMesh.visible){
    const sy=midY+THREE.MathUtils.lerp(lineLen-0.2,0.55,sliderFrac);
    sliderMesh.position.set(midX+spring.px*0.5,sy,midZ+spring.pz*0.5);
    sliderMesh.scale.setScalar(THREE.MathUtils.lerp(1.0,0.45,sliderFrac));
    sliderMat.opacity=Math.min(0.85,opacity*(1-sliderFrac*0.7));
   }

   // A/B/C/D line groups
   const lineOp=Math.max(opacity*0.78,linePay>0.05?linePay*0.72:0);
   for(let r=0;r<4;r++){
    const gm=groupMeshes[r],anchors=groupAnchors[r];
    gm.mat.opacity=lineOp*(r<Math.ceil(linePay*4)?1:0.25);
    const arr=gm.geo.attributes.position.array;let k=0;
    for(let i=0;i<anchors.length;i++){
     const a=anchors[i],riser=a.side<0?lShoulderPos:rShoulderPos;
     tmpW.copy(a.local).applyMatrix4(canopyPivot.matrixWorld);
     tmpPrev.copy(riser);
     for(let s=1;s<=lineSegs;s++){
      const t=s/lineSegs;tmpMid.lerpVectors(riser,tmpW,t);
      const bow=Math.sin(t*Math.PI)*(0.06+lineSlack*0.48);
      tmpMid.x+=a.side*bow*0.8;tmpMid.z-=bow*0.4;
      arr[k++]=tmpPrev.x;arr[k++]=tmpPrev.y;arr[k++]=tmpPrev.z;
      arr[k++]=tmpMid.x;arr[k++]=tmpMid.y;arr[k++]=tmpMid.z;
      tmpPrev.copy(tmpMid);
     }
    }
    gm.geo.attributes.position.needsUpdate=true;
   }

   // Brake lines from trailing tips straight to hands/toggles
   brakeMat.opacity=opacity*0.82;
   const bArr=brakeGeo.attributes.position.array;let bk=0;
   for(let i=0;i<2;i++){
    const ba=brakeAnchors[i];
    const hand=ba.side<0?(lHandPos||lShoulderPos):(rHandPos||rShoulderPos);
    tmpW.copy(ba.local).applyMatrix4(canopyPivot.matrixWorld);
    tmpPrev.copy(hand);
    for(let s=1;s<=lineSegs;s++){
     const t=s/lineSegs;tmpMid.lerpVectors(hand,tmpW,t);
     const bow=Math.sin(t*Math.PI)*(0.05+lineSlack*0.35);
     tmpMid.x+=ba.side*bow*0.5;
     bArr[bk++]=tmpPrev.x;bArr[bk++]=tmpPrev.y;bArr[bk++]=tmpPrev.z;
     bArr[bk++]=tmpMid.x;bArr[bk++]=tmpMid.y;bArr[bk++]=tmpMid.z;
     tmpPrev.copy(tmpMid);
    }
   }
   brakeGeo.attributes.position.needsUpdate=true;
  },
  dispose(){
   canopyGeo.dispose();canopyMat.dispose();tex.dispose();nMap.dispose();
   pilotGeo.dispose();pilotMat.dispose();bagGeo.dispose();bagMat.dispose();
   bridleGeo.dispose();bridleMat.dispose();sliderGeo.dispose();sliderMat.dispose();
   groupMeshes.forEach(g=>{g.geo.dispose();g.mat.dispose();});
   brakeGeo.dispose();brakeMat.dispose();
  }
 };
}
