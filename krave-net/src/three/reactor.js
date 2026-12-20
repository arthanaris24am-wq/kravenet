import * as THREE from 'three';
import {RoundedBoxGeometry} from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import {GLTFLoader} from 'three/examples/jsm/loaders/GLTFLoader.js';
import {DRACOLoader} from 'three/examples/jsm/loaders/DRACOLoader.js';
import {MeshoptDecoder} from 'three/examples/jsm/libs/meshopt_decoder.module.js';
import {cl,ez,brushed,plateTex,triTex,rtex} from './util.js';
const lathe=pts=>{const g=new THREE.LatheGeometry(pts.map(p=>new THREE.Vector2(p[0],p[1])),96);g.rotateX(Math.PI/2);return g};
const rbox=(w,h,d,r=.04)=>new RoundedBoxGeometry(w,h,d,3,r);
const inst=(geo,mat,cnt,fn)=>{const m=new THREE.InstancedMesh(geo,mat,cnt),d=new THREE.Object3D();for(let i=0;i<cnt;i++){fn(d,i);d.updateMatrix();m.setMatrixAt(i,d.matrix)}m.instanceMatrix.needsUpdate=true;return m};
export function buildReactor(){
 const group=new THREE.Group(),rig=new THREE.Group();group.add(rig);
 const bgGlow=new THREE.Sprite(new THREE.SpriteMaterial({map:rtex([[0,'rgba(63,184,255,.45)'],[.5,'rgba(20,90,200,.15)'],[1,'rgba(0,0,0,0)']]),blending:THREE.AdditiveBlending,depthWrite:false,transparent:true,fog:false}));
 bgGlow.scale.set(16,16,1);bgGlow.position.z=-6;group.add(bgGlow);
 const br=brushed();
 const M=(c,r,x)=>new THREE.MeshPhysicalMaterial({color:c,metalness:1,roughness:r,bumpMap:br,bumpScale:.08,clearcoat:.2,envMapIntensity:.9,...x});
 const MS=(c,r,x)=>new THREE.MeshStandardMaterial({color:c,metalness:1,roughness:r,bumpMap:br,bumpScale:.08,envMapIntensity:.85,...x});
 const steel=M(0x5c6875,.32),tit=M(0x485461,.34,{clearcoat:.15});
 const steelS=MS(0x5c6875,.34),dark=MS(0x1b222b,.40),copper=MS(0xd97e36,.26,{envMapIntensity:.95}),wire=MS(0x8a481a,.38);
 const glow=new THREE.MeshBasicMaterial({color:new THREE.Color(.18,.72,1).multiplyScalar(1.6)});
 let parts=[];
 const add=(o,ex,s,e,x={})=>{rig.add(o);const q={o,r0:o.rotation.z,home:o.position.clone(),ex:new THREE.Vector3(...ex),s,e,
  dir:new THREE.Vector3(Math.random()-.5,Math.random()-.5,Math.random()-.15).normalize(),tx:(Math.random()-.5)*9,ty:(Math.random()-.5)*9,tilt:0,speed:0,spin:0,...x};parts.push(q);return o};
 const ring=(r,t,m,z=0)=>{const o=new THREE.Mesh(new THREE.TorusGeometry(r,t,8,96),m);o.position.z=z;return o};
 // 1. Thick rear backplate with radial heatsink ribs, exhaust vents, and cable ports
 let g=new THREE.Group();
 g.add(new THREE.Mesh(lathe([[0,-.44],[1.85,-.44],[2.25,-.38],[2.44,-.28],[2.44,-.16],[1.95,-.16],[1.95,-.24],[0,-.24]]),dark));
 g.add(inst(new THREE.BoxGeometry(.9,.08,.07),steelS,12,(d,i)=>{const a=i*Math.PI/6;d.position.set(Math.cos(a)*1.2,Math.sin(a)*1.2,-.46);d.rotation.z=a}));
 g.add(inst(new THREE.BoxGeometry(.42,.18,.08),steelS,4,(d,i)=>{const a=i*Math.PI/2+Math.PI/4;d.position.set(Math.cos(a)*2.05,Math.sin(a)*2.05,-.39);d.rotation.z=a}));
 g.add(inst(new THREE.CylinderGeometry(.11,.11,.14,12).rotateX(Math.PI/2),copper,4,(d,i)=>{const a=i*Math.PI/2;d.position.set(Math.cos(a)*1.65,Math.sin(a)*1.65,-.45)}));
 g.add(ring(1.35,.02,glow,-.45));
 add(g,[0,0,-6.2],.02,.26,{tilt:.06});
 // 2. Rear power conduit ring + couplers
 g=new THREE.Group();
 g.add(ring(1.75,.045,copper,-.20),ring(1.42,.018,glow,-.20));
 g.add(inst(new THREE.CylinderGeometry(.08,.08,.14,8),dark,8,(d,i)=>{const a=i*Math.PI/4;d.position.set(Math.cos(a)*1.75,Math.sin(a)*1.75,-.20);d.rotation.z=a}));
 add(g,[0,0,-4.8],.05,.28,{tilt:.10,spin:-.25});
 // 3. Outer housing: thick bevelled lathe shroud, inner structural braces, front+rear glow channels
 g=new THREE.Group();
 g.add(new THREE.Mesh(lathe([[1.96,-.22],[2.42,-.22],[2.48,-.18],[2.52,-.12],[2.52,.12],[2.48,.18],[2.42,.22],[1.96,.22],[1.90,.14],[1.90,-.14],[1.96,-.22]]),steel),ring(2.03,.022,glow,.19),ring(2.03,.022,glow,-.19));
 g.add(inst(new THREE.BoxGeometry(.22,.16,.28),dark,8,(d,i)=>{const a=i*Math.PI/4+Math.PI/8;d.position.set(Math.cos(a)*1.96,Math.sin(a)*1.96,0);d.rotation.z=a}));
 add(g,[0,0,-3.4],.08,.30,{tilt:.14,spin:.20});
 // 4. 8 locking lugs (each its own Object3D, pure radial + Z layer explode)
 const lugBody=rbox(.40,.34,.32),lugCap=rbox(.18,.26,.36,.03),lugGlow=new THREE.BoxGeometry(.04,.18,.37);
 for(let i=0;i<8;i++){const a=i*Math.PI/4,lg=new THREE.Group();
  const cap=new THREE.Mesh(lugCap,steelS);cap.position.x=.14;
  lg.add(new THREE.Mesh(lugBody,dark),cap,new THREE.Mesh(lugGlow,glow));
  lg.position.set(Math.cos(a)*2.62,Math.sin(a)*2.62,0);lg.rotation.z=a;
  add(lg,[Math.cos(a)*1.6,Math.sin(a)*1.6,-2.5],.10+i*.006,.31+i*.006,{tilt:.16})}
 // 5. 16 hex bolts (each its own Object3D)
 const boltGeo=new THREE.CylinderGeometry(.055,.055,.10,6).rotateX(Math.PI/2);
 for(let i=0;i<16;i++){const a=i*Math.PI/8+.2,b=new THREE.Mesh(boltGeo,steelS);
  b.position.set(Math.cos(a)*2.2,Math.sin(a)*2.2,.23);
  add(b,[Math.cos(a)*.65,Math.sin(a)*.65,-1.7],.11+i*.003,.32+i*.003)}
 // 6. Titanium ring
 add(new THREE.Mesh(lathe([[1.50,-.14],[1.78,-.14],[1.83,-.11],[1.86,-.06],[1.86,.06],[1.83,.11],[1.78,.14],[1.50,.14],[1.50,.08],[1.54,.08],[1.54,-.08],[1.50,-.08],[1.50,-.14]]),tit),[0,0,-1.2],.12,.33,{tilt:-.18,spin:-.30});
 // 7. Inner mechanical spacer + 8 piston dampers
 g=new THREE.Group();
 g.add(new THREE.Mesh(lathe([[1.16,-.15],[1.48,-.15],[1.48,.05],[1.42,.08],[1.20,.08],[1.16,.04],[1.16,-.15]]),dark),ring(1.34,.016,glow,-.04));
 g.add(inst(new THREE.CylinderGeometry(.045,.045,.28,8),copper,8,(d,i)=>{const a=i*Math.PI/4;d.position.set(Math.cos(a)*1.32,Math.sin(a)*1.32,-.06);d.rotation.z=a}));
 g.add(inst(new THREE.CylinderGeometry(.025,.025,.38,8),steelS,8,(d,i)=>{const a=i*Math.PI/4;d.position.set(Math.cos(a)*1.32,Math.sin(a)*1.32,-.06);d.rotation.z=a}));
 add(g,[0,0,-.3],.14,.34,{tilt:.10,spin:.15});
 // 8. Protection ring with 48 glowing ticks
 g=new THREE.Group();
 g.add(new THREE.Mesh(lathe([[1.24,-.07],[1.3,-.07],[1.314,-.058],[1.32,-.04],[1.32,.04],[1.314,.058],[1.3,.07],[1.24,.07]]),steelS));
 g.add(inst(new THREE.BoxGeometry(.035,.12,.04),glow,48,(d,i)=>{const a=i/48*Math.PI*2;d.position.set(Math.cos(a)*1.41,Math.sin(a)*1.41,0);d.rotation.z=a+Math.PI/2}));
 add(g,[0,0,.6],.16,.35,{tilt:-.12,spin:.40});
 // 9. 10 copper coil segments (each its own Object3D, radial explode)
 const segBase=rbox(.7,.34,.3),segCopper=rbox(.56,.26,.38,.06),ridgeGeo=new THREE.BoxGeometry(.025,.27,.4);
 for(let i=0;i<10;i++){const a=i*Math.PI/5,s=new THREE.Group();
  s.add(new THREE.Mesh(segBase,dark),new THREE.Mesh(segCopper,copper));
  s.add(inst(ridgeGeo,wire,5,(d,k)=>{d.position.set((k-2)*.1,0,0)}));
  s.position.set(Math.cos(a)*1.04,Math.sin(a)*1.04,0);s.rotation.z=a+Math.PI/2;
  add(s,[Math.cos(a)*2.9,Math.sin(a)*2.9,1.3],.15+i*.005,.37+i*.005,{tilt:.15})}
 // 10. Geared inner ring
 add(new THREE.Mesh(lathe([[.70,-.08],[.78,-.08],[.794,-.062],[.80,-.04],[.80,.04],[.794,.062],[.78,.08],[.70,.08]]),steelS),[0,0,2.0],.18,.37,{speed:.5,spin:.6,tilt:.14});
 // 11. 4 gear tooth quadrant groups (each its own Object3D)
 const toothGeo=rbox(.1,.1,.14,.02);
 for(let q=0;q<4;q++){const tg=new THREE.Group(),aMid=q*Math.PI/2+Math.PI/4;
  tg.position.set(Math.cos(aMid)*.82,Math.sin(aMid)*.82,0);
  for(let k=0;k<4;k++){const a=(q*4+k)/16*Math.PI*2,tm=new THREE.Mesh(toothGeo,steelS);
   tm.position.set(Math.cos(a)*.82-tg.position.x,Math.sin(a)*.82-tg.position.y,0);tm.rotation.z=a;tg.add(tm)}
  add(tg,[Math.cos(aMid)*.9,Math.sin(aMid)*.9,2.5],.19+q*.008,.38+q*.008)}
 // 12. Inner emissive wiring ring
 g=new THREE.Group();
 g.add(new THREE.Mesh(lathe([[.56,-.04],[.72,-.04],[.72,.04],[.56,.04]]),dark),ring(.64,.02,glow,.05));
 g.add(inst(new THREE.BoxGeometry(.14,.025,.04),copper,10,(d,i)=>{const a=i*Math.PI/5;d.position.set(Math.cos(a)*.64,Math.sin(a)*.64,.02);d.rotation.z=a}));
 add(g,[0,0,3.0],.20,.38,{tilt:-.10});
 // 13. Solid closed-back core housing
 g=new THREE.Group();
 g.add(new THREE.Mesh(lathe([[0,-.16],[.64,-.16],[.68,-.06],[.68,.12],[.62,.14],[.50,.14],[.46,.08],[.46,-.08],[0,-.08]]),dark),ring(.50,.022,glow,.14));
 add(g,[0,0,3.6],.21,.39,{tilt:.08});
 // 14. Glowing triangle core plate (solid dark back disc + blue-white emissive front + additive triangle)
 const pt=plateTex(),plateMat=new THREE.MeshStandardMaterial({map:pt,emissiveMap:pt,emissive:0x4cc3f2,emissiveIntensity:.85,roughness:.5});
 g=new THREE.Group();
 const disc=new THREE.Mesh(new THREE.CircleGeometry(.5,64),plateMat);disc.position.z=.02;
 const backDisc=new THREE.Mesh(new THREE.CircleGeometry(.5,48),dark);backDisc.rotation.y=Math.PI;backDisc.position.z=-.01;
 const triMat=new THREE.MeshBasicMaterial({map:triTex(),transparent:true,blending:THREE.AdditiveBlending,depthWrite:false,color:new THREE.Color(.28,.80,1)});
 const tri=new THREE.Mesh(new THREE.PlaneGeometry(1,1),triMat);tri.position.z=.035;
 g.add(disc,backDisc,tri);
 const plateGroup=add(g,[0,0,4.3],.22,.395,{pl:1,hide:.745});
 // Core PointLight lives directly on group (NEVER inside a hidden parent, intensity animated instead of .visible)
 const cl2=new THREE.PointLight(0x3fb8ff,2.2,14);cl2.position.z=.6;group.add(cl2);
 // 15. Glass dome
 const dome=new THREE.Mesh(new THREE.SphereGeometry(1,48,24,0,Math.PI*2,0,.62).rotateX(Math.PI/2).scale(.5/Math.sin(.62),.5/Math.sin(.62),.5/Math.sin(.62)),
  new THREE.MeshPhysicalMaterial({color:0xaee8ff,metalness:0,roughness:.02,transparent:true,opacity:.18,clearcoat:1,envMapIntensity:2.5,depthWrite:false}));
 dome.position.z=.03-.5/Math.tan(.62);add(dome,[0,0,5.1],.23,.4,{hide:.745});
 // Subtle cyan connector leader lines during explode (1 draw call, preallocated buffer)
 let linePos=new Float32Array(parts.length*6);
 const lineGeo=new THREE.BufferGeometry();lineGeo.setAttribute('position',new THREE.BufferAttribute(linePos,3));
 const lineMat=new THREE.LineBasicMaterial({color:0x3fb8ff,transparent:true,opacity:0,blending:THREE.AdditiveBlending,depthWrite:false});
 const connectors=new THREE.LineSegments(lineGeo,lineMat);connectors.frustumCulled=false;rig.add(connectors);
 // Burst: shock rings + metal shards
 const am=c=>new THREE.MeshBasicMaterial({color:c,transparent:true,opacity:0,blending:THREE.AdditiveBlending,depthWrite:false,side:2,fog:false});
 const rings=[0,1,2].map(i=>{const m=new THREE.Mesh(new THREE.RingGeometry(.92,1,64),am(i?0x6fd0ff:0x3fb8ff));m.visible=false;group.add(m);return m});
 const sd=[],shards=new THREE.InstancedMesh(new THREE.IcosahedronGeometry(1,0),steelS,90);shards.frustumCulled=false;shards.visible=false;group.add(shards);
 for(let i=0;i<90;i++)sd.push({v:new THREE.Vector3(Math.random()-.5,Math.random()-.5,Math.random()-.2).normalize(),s:5+Math.random()*13,r:Math.random()*2-1,z:.05+Math.random()*.16});
 const dm=new THREE.Object3D();
 // Optional GLB override from /public/models/arc_reactor.glb with safe magic-byte check & fallback
 const box=new THREE.Box3(),ctr=new THREE.Vector3(),sz=new THREE.Vector3(),mc=new THREE.Vector3();
 fetch('/models/arc_reactor.glb').then(r=>r.ok?r.arrayBuffer():null).then(buf=>{
  if(!buf||buf.byteLength<12||new DataView(buf).getUint32(0,true)!==0x46546C67)return;
  const loader=new GLTFLoader(),draco=new DRACOLoader();
  draco.setDecoderPath('https://www.gstatic.com/draco/versioned/decoders/1.5.7/');
  loader.setDRACOLoader(draco);loader.setMeshoptDecoder(MeshoptDecoder);
  loader.parse(buf,'',gltf=>{
   const root=gltf.scene;box.setFromObject(root);box.getSize(sz);box.getCenter(ctr);
   const sc=5.4/(Math.max(sz.x,sz.y,sz.z)||1);
   const glbParts=[];
   root.traverse(n=>{if(n.isMesh){n.updateWorldMatrix(true,false);const m=new THREE.Mesh(n.geometry,n.material);
    m.name=n.name;m.applyMatrix4(n.matrixWorld);
    m.position.sub(ctr).multiplyScalar(sc);m.scale.multiplyScalar(sc);glbParts.push(m)}});
   if(!glbParts.length){draco.dispose();return}
   parts.forEach(q=>rig.remove(q.o));parts=[];
   glbParts.forEach((m,i)=>{const nm=(m.name||'').toLowerCase();box.setFromObject(m);box.getCenter(mc);
    const radial=new THREE.Vector2(mc.x,mc.y),rn=radial.length()>.1?radial.normalize():new THREE.Vector2(Math.cos(i),Math.sin(i));
    let ex=[0,0,(i/glbParts.length-.5)*8],s=.04+i*.012,e=.28+i*.008,tilt=.12,pl=0,hide=0;
    if(/back|rear|plate_back/.test(nm))ex=[0,0,-6.0];
    else if(/outer|housing/.test(nm))ex=[0,0,-3.5];
    else if(/lug/.test(nm))ex=[rn.x*1.6,rn.y*1.6,-2.4];
    else if(/bolt/.test(nm))ex=[rn.x*.7,rn.y*.7,-1.6];
    else if(/titanium|tit/.test(nm))ex=[0,0,-1.1];
    else if(/coil|copper/.test(nm))ex=[rn.x*2.9,rn.y*2.9,1.2];
    else if(/gear/.test(nm))ex=[rn.x*.8,rn.y*.8,2.2];
    else if(/core/.test(nm)){ex=[0,0,3.6];if(/plate|tri/.test(nm)){ex=[0,0,4.3];pl=1;hide=.745}}
    else if(/dome|glass/.test(nm)){ex=[0,0,5.1];hide=.745}
    else ex=[rn.x*1.4,rn.y*1.4,(mc.z>=0?1:-1)*2.2];
    add(m,ex,Math.min(.24,s),Math.min(.40,e),{tilt,pl,hide})});
   linePos=new Float32Array(parts.length*6);
   lineGeo.setAttribute('position',new THREE.BufferAttribute(linePos,3));
   draco.dispose();
  });
 }).catch(()=>{});
 function update(p,t,cam){
  const u=cl(p,.46,.66),rem=u>=1?0:u<=0?1:(1-ez(u))-.045*Math.sin(Math.PI*cl(u,.72,1));
  const bk=ez(cl(p,.68,.875)),ch=cl(p,.6,.72),exTilt=Math.sin(Math.PI*cl(p,.02,.64));
  bgGlow.visible=p<=.745;
  cl2.intensity=(1-cl(p,.72,.76))*(2.2+ch*2.6);
  const convScale=1-ez(u)*.35;
  const arr=lineGeo.attributes.position.array;
  for(let i=0;i<parts.length;i++){const q=parts[i],o=q.o,e=ez(cl(p,q.s,q.e)),w=Math.sin(Math.PI*e);
   o.position.copy(q.home).addScaledVector(q.ex,e*rem).addScaledVector(q.dir,bk*16);
   o.scale.setScalar(convScale*(1-bk)*(q.pl?1+ch*1.2:1));
   o.rotation.set(q.tx*bk+w*q.tilt*.5,q.ty*bk+w*q.tilt*.7,q.r0+q.speed*t+q.spin*e*rem);
   o.visible=bk<.995&&!(q.hide&&p>q.hide);
   const idx=i*6;arr[idx]=q.home.x;arr[idx+1]=q.home.y;arr[idx+2]=q.home.z;
   arr[idx+3]=o.position.x;arr[idx+4]=o.position.y;arr[idx+5]=o.position.z}
  lineMat.opacity=exTilt*(1-bk)*(1-ez(u))*.28;
  connectors.visible=lineMat.opacity>.005;
  if(connectors.visible)lineGeo.attributes.position.needsUpdate=true;
  plateMat.emissiveIntensity=.85+ch*2.2+Math.sin(t*10)*.2*ch;
  triMat.color.setRGB(.28,.80,1).multiplyScalar(2.0+Math.sin(t*2.2)*.4+ch*2.2);
  rig.rotation.set(exTilt*.42,-exTilt*.50,0);
  rig.position.set(Math.sin(t*67)*.025*ch,Math.cos(t*83)*.025*ch,0);
  rings.forEach((r,i)=>{const s=cl(p,.69+i*.025,.83);r.visible=s>0&&s<1;r.scale.setScalar(.3+s*(12+i*4));r.material.opacity=(1-s)*.85;r.lookAt(cam.position)});
  const sb=ez(cl(p,.69,.875));shards.visible=sb>0&&sb<1;
  for(let i=0;i<90;i++){const s=sd[i];dm.position.copy(s.v).multiplyScalar(sb*s.s);dm.rotation.set(s.r*sb*6,s.r*sb*4,0);dm.scale.setScalar(s.z*(1-sb)*(1-sb*.3));dm.updateMatrix();shards.setMatrixAt(i,dm.matrix)}
  shards.instanceMatrix.needsUpdate=true;
 }
 return{group,update,setWarm:on=>{cl2.intensity=on?2.2:0},precompile:[bgGlow,plateGroup,connectors,shards,...rings,dome]};
}
