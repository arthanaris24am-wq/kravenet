import * as THREE from 'three';

// Giant floating glass registration form far below the cloud glider (procedural CanvasTexture, zero external files).
// Visibly recognizable as a real FORM from high altitude, receives a soft landing ripple when he touches down,
// then pitches up to face the camera and matches the exact CSS bounding rectangle of the centered HTML <RegisterForm />.

export const FORM_WORLD_WIDTH=14.0;
export const FORM_WORLD_DEPTH=9.4;

function buildFormTexture(texW=1024,texH=688){
 const w=1024,h=688;
 const c=document.createElement('canvas');c.width=texW;c.height=texH;
 const ctx=c.getContext('2d');
 ctx.scale(texW/w,texH/h);

 // Frosted violet-navy rounded base
 const rad=46;
 const roundPath=(x,y,rw,rh,rr)=>{
  ctx.beginPath();
  ctx.moveTo(x+rr,y);
  ctx.lineTo(x+rw-rr,y);ctx.quadraticCurveTo(x+rw,y,x+rw,y+rr);
  ctx.lineTo(x+rw,y+rh-rr);ctx.quadraticCurveTo(x+rw,y+rh,x+rw-rr,y+rh);
  ctx.lineTo(x+rr,y+rh);ctx.quadraticCurveTo(x,y+rh,x,y+rh-rr);
  ctx.lineTo(x,y+rr);ctx.quadraticCurveTo(x,y,x+rr,y);
  ctx.closePath();
 };

 const bg=ctx.createLinearGradient(0,0,w,h);
 bg.addColorStop(0,'rgba(44,32,96,0.92)');
 bg.addColorStop(0.5,'rgba(22,18,54,0.94)');
 bg.addColorStop(1,'rgba(48,28,96,0.92)');
 roundPath(18,18,w-36,h-36,rad);
 ctx.fillStyle=bg;ctx.fill();

 // Crisp rim highlight
 const rim=ctx.createLinearGradient(0,0,w,h);
 rim.addColorStop(0,'rgba(244,234,255,0.95)');
 rim.addColorStop(0.5,'rgba(164,132,255,0.85)');
 rim.addColorStop(1,'rgba(130,224,255,0.92)');
 ctx.strokeStyle=rim;ctx.lineWidth=6;ctx.stroke();

 // Soft top sheen
 ctx.save();roundPath(22,22,w-44,h-44,rad-4);ctx.clip();
 const sheen=ctx.createRadialGradient(210,80,10,210,80,520);
 sheen.addColorStop(0,'rgba(226,214,255,0.22)');
 sheen.addColorStop(1,'rgba(226,214,255,0)');
 ctx.fillStyle=sheen;ctx.fillRect(0,0,w,h);
 ctx.restore();

 // Left editorial column (~36%)
 ctx.fillStyle='rgba(208,188,255,0.88)';
 ctx.font='600 18px ui-monospace, Consolas, monospace';
 ctx.fillText('REGISTER',72,102);

 ctx.fillStyle='#ffffff';
 ctx.font='800 44px system-ui, Segoe UI, sans-serif';
 ctx.fillText('START YOUR',72,162);
 ctx.fillText('PROJECT',72,212);

 // Two crisp description placeholder lines
 ctx.fillStyle='rgba(222,212,252,0.42)';
 roundPath(72,248,268,12,6);ctx.fill();
 roundPath(72,272,212,12,6);ctx.fill();

 // Three compact contact channel pill bars
 for(let i=0;i<3;i++){
  const py=332+i*60;
  roundPath(72,py,280,44,14);
  ctx.fillStyle='rgba(76,56,154,0.46)';ctx.fill();
  ctx.strokeStyle='rgba(220,204,255,0.36)';ctx.lineWidth=2;ctx.stroke();
  ctx.fillStyle='rgba(196,172,255,0.75)';
  ctx.beginPath();ctx.arc(100,py+22,11,0,Math.PI*2);ctx.fill();
  ctx.fillStyle='rgba(240,234,255,0.72)';
  roundPath(124,py+17,156-(i*22),10,5);ctx.fill();
 }

 // Subtle vertical divider
 ctx.strokeStyle='rgba(218,202,255,0.22)';
 ctx.lineWidth=2;
 ctx.beginPath();ctx.moveTo(394,76);ctx.lineTo(394,h-76);ctx.stroke();

 // Right column: 5 labeled field bars, service chips row, and glowing SUBMIT button
 const rx=432;
 const drawField=(x,y,fw,fh,label)=>{
  ctx.fillStyle='rgba(212,196,255,0.82)';
  ctx.font='600 14px ui-monospace, Consolas, monospace';
  ctx.fillText(label,x,y-8);
  roundPath(x,y,fw,fh,12);
  ctx.fillStyle='rgba(16,12,42,0.78)';ctx.fill();
  ctx.strokeStyle='rgba(214,198,255,0.42)';ctx.lineWidth=2;ctx.stroke();
  ctx.fillStyle='rgba(214,200,248,0.28)';
  roundPath(x+16,y+fh*0.5-5,Math.min(180,fw*0.55),10,5);ctx.fill();
 };
 drawField(rx,112,248,48,'FULL NAME');
 drawField(rx+268,112,248,48,'WHATSAPP / PHONE');
 drawField(rx,204,248,48,'EMAIL');
 drawField(rx+268,204,248,48,'COMPANY');

 // Service chip row
 ctx.fillStyle='rgba(212,196,255,0.82)';
 ctx.font='600 14px ui-monospace, Consolas, monospace';
 ctx.fillText('SERVICES INTERESTED IN',rx,292);
 const chips=[96,122,126,142];
 let cx=rx;
 for(let i=0;i<chips.length;i++){
  roundPath(cx,304,chips[i],34,17);
  ctx.fillStyle=i===0?'rgba(156,118,255,0.52)':'rgba(40,30,86,0.76)';ctx.fill();
  ctx.strokeStyle=i===0?'rgba(244,234,255,0.88)':'rgba(214,198,255,0.34)';ctx.lineWidth=2;ctx.stroke();
  ctx.fillStyle='rgba(240,234,255,0.68)';
  roundPath(cx+16,317,chips[i]-32,8,4);ctx.fill();
  cx+=chips[i]+10;
 }

 // Project details textarea bar
 drawField(rx,390,516,120,'PROJECT DETAILS');

 // Submit gradient button
 const sbg=ctx.createLinearGradient(rx,548,rx+516,548);
 sbg.addColorStop(0,'#f2e9ff');
 sbg.addColorStop(0.5,'#c8dcff');
 sbg.addColorStop(1,'#f8c8ff');
 roundPath(rx,548,516,62,16);
 ctx.fillStyle=sbg;ctx.fill();
 ctx.fillStyle='#130a29';
 ctx.font='800 22px ui-monospace, Consolas, monospace';
 ctx.textAlign='center';
 ctx.fillText('SUBMIT REQUEST  →',rx+258,586);
 ctx.textAlign='left';

 const tex=new THREE.CanvasTexture(c);
 tex.colorSpace=THREE.SRGBColorSpace;
 tex.anisotropy=4;
 return tex;
}

export function createFormWorld(texW=1024,texH=688){
 const group=new THREE.Group();
 group.visible=false;

 const tex=buildFormTexture(texW,texH);
 const geo=new THREE.PlaneGeometry(FORM_WORLD_WIDTH,FORM_WORLD_DEPTH);
 const uniforms={
  tForm:{value:tex},
  uTime:{value:0},
  uOpacity:{value:0},
  uGlow:{value:0.35},
  uLandRipple:{value:0},
  uSheen:{value:0}
 };

 const mat=new THREE.ShaderMaterial({
  transparent:true,
  depthWrite:false,
  side:THREE.DoubleSide,
  uniforms,
  vertexShader:`varying vec2 vUv;void main(){vUv=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.0);}`,
  fragmentShader:`
   precision highp float;
   uniform sampler2D tForm;
   uniform float uTime;
   uniform float uOpacity;
   uniform float uGlow;
   uniform float uLandRipple;
   uniform float uSheen;
   varying vec2 vUv;
   void main(){
    vec4 tex=texture2D(tForm,vUv);
    vec2 p=(vUv-0.5)*2.0;
    float edge=max(abs(p.x),abs(p.y));
    float borderGlow=smoothstep(0.84,0.985,edge);
    float rad=length((vUv-0.5)*vec2(1.0,0.68));
    float ripple=0.0;
    if(uLandRipple>0.01){
     float rr=uLandRipple*0.72;
     ripple=smoothstep(0.06,0.0,abs(rad-rr))*(1.0-uLandRipple)*1.45;
    }
    float sweep=smoothstep(0.20,0.0,abs((vUv.x*0.7+vUv.y*0.3)-fract(uTime*0.14)))*uSheen*0.24;
    vec3 col=tex.rgb*(0.76+0.48*uGlow)+vec3(0.76,0.62,1.0)*(borderGlow*0.42*uGlow+ripple)+vec3(0.95,0.92,1.0)*sweep;
    float alpha=tex.a*uOpacity;
    if(alpha<0.01)discard;
    gl_FragColor=vec4(col,alpha);
   }
  `
 });

 const mesh=new THREE.Mesh(geo,mat);
 mesh.rotation.x=-Math.PI/2;
 group.add(mesh);

 // Soft ambient violet cloud glow beneath the form so it sits inside the sky
 const haloC=document.createElement('canvas');haloC.width=256;haloC.height=256;
 const hx=haloC.getContext('2d');
 const hg=hx.createRadialGradient(128,128,18,128,128,126);
 hg.addColorStop(0,'rgba(164,126,255,0.55)');
 hg.addColorStop(0.45,'rgba(104,70,210,0.22)');
 hg.addColorStop(1,'rgba(0,0,0,0)');
 hx.fillStyle=hg;hx.fillRect(0,0,256,256);
 const haloTex=new THREE.CanvasTexture(haloC);
 const haloGeo=new THREE.PlaneGeometry(FORM_WORLD_WIDTH*1.65,FORM_WORLD_DEPTH*1.95);
 const haloMat=new THREE.MeshBasicMaterial({map:haloTex,transparent:true,opacity:0,blending:THREE.AdditiveBlending,depthWrite:false,fog:false});
 const haloMesh=new THREE.Mesh(haloGeo,haloMat);
 haloMesh.rotation.x=-Math.PI/2;
 haloMesh.position.y=-0.25;
 group.add(haloMesh);

 // Exact zero-allocation projection helper matching CSS rect pixel-for-pixel
 const tmpFwd=new THREE.Vector3(),tmpRight=new THREE.Vector3(),tmpUp=new THREE.Vector3();
 const outPose={pos:new THREE.Vector3(),sx:1,sy:1,quat:new THREE.Quaternion()};
 function computeCameraAlignedPose(cam,dist=12,cssRect=null){
  const vh=window.innerHeight||900;
  const vw=window.innerWidth||1440;
  const vFov=THREE.MathUtils.degToRad(cam.fov);
  const fullH=2*dist*Math.tan(vFov*0.5);
  const fullW=fullH*(vw/vh);
  let targetW=fullW*0.62;
  let targetH=fullH*0.74;
  let offX=0,offY=0;
  if(cssRect&&cssRect.width>10&&cssRect.height>10){
   targetW=(cssRect.width/vw)*fullW;
   targetH=(cssRect.height/vh)*fullH;
   const cx=(cssRect.left+cssRect.width*0.5)/vw-0.5;
   const cy=0.5-(cssRect.top+cssRect.height*0.5)/vh;
   offX=cx*fullW;
   offY=cy*fullH;
  }
  cam.getWorldDirection(tmpFwd);
  tmpRight.set(1,0,0).applyQuaternion(cam.quaternion);
  tmpUp.set(0,1,0).applyQuaternion(cam.quaternion);
  outPose.pos.copy(cam.position).addScaledVector(tmpFwd,dist).addScaledVector(tmpRight,offX).addScaledVector(tmpUp,offY);
  outPose.sx=targetW/FORM_WORLD_WIDTH;
  outPose.sy=targetH/FORM_WORLD_DEPTH;
  outPose.quat.copy(cam.quaternion);
  return outPose;
 }

 return{
  group,
  mesh,
  computeCameraAlignedPose,
  setState({opacity=1,glow=0.5,ripple=0,sheen=0,haloOp=0.4},nowSec){
   group.visible=opacity>0.01;
   uniforms.uTime.value=nowSec;
   uniforms.uOpacity.value=opacity;
   uniforms.uGlow.value=glow;
   uniforms.uLandRipple.value=ripple;
   uniforms.uSheen.value=sheen;
   haloMat.opacity=haloOp*opacity;
  },
  dispose(){
   geo.dispose();mat.dispose();tex.dispose();
   haloGeo.dispose();haloMat.dispose();haloTex.dispose();
  }
 };
}
