import * as THREE from 'three';
import LD from './logoData.js';
import {cl,ez,lp,rtex} from './util.js';
export function buildLogo(){
 const group=new THREE.Group(),lights=new THREE.Group(),mats=[];group.visible=false;
 const mk=(sh,cf,d,met,rou)=>{const sp=new THREE.Shape(sh.p.map(q=>new THREE.Vector2(q[0],q[1])));
  sh.h.forEach(h=>sp.holes.push(new THREE.Path(h.map(q=>new THREE.Vector2(q[0],q[1])))));
  const g=new THREE.ExtrudeGeometry(sp,{depth:d,bevelEnabled:true,bevelThickness:d*.12,bevelSize:.012,bevelSegments:2}),P=g.attributes.position,C=new Float32Array(P.count*3);
  for(let i=0;i<P.count;i++){const x=P.getX(i),y=P.getY(i);for(let k=0;k<3;k++)C[i*3+k]=Math.pow(Math.min(1,Math.max(0,(cf[k*3]+cf[k*3+1]*x+cf[k*3+2]*y)/255)),2.2)}
  g.setAttribute('color',new THREE.BufferAttribute(C,3));
  const m=new THREE.MeshPhysicalMaterial({vertexColors:true,metalness:met,roughness:rou,clearcoat:.5,emissive:0x0b3a66,emissiveIntensity:.5}),o=new THREE.Mesh(g,m);mats.push(m);o.position.z=-d/2;group.add(o)};
 mk(LD.K,LD.K.c,.34,.35,.38);mk(LD.N,LD.N.c,.34,.7,.28);
 LD.W.forEach(w=>mk(w,LD.Wc,.14,.7,.3));LD.L.forEach(w=>mk(w,LD.Lc,.05,.5,.3));
 const lglow=new THREE.Sprite(new THREE.SpriteMaterial({map:rtex([[0,'rgba(80,190,255,.55)'],[.5,'rgba(20,90,200,.18)'],[1,'rgba(0,0,0,0)']]),blending:THREE.AdditiveBlending,depthWrite:false,transparent:true,opacity:0,fog:false}));
 lglow.scale.set(11,6,1);lglow.position.z=-.4;group.add(lglow);
 const key=new THREE.DirectionalLight(0xffffff,0);key.position.set(2,3,6);lights.add(key);
 const sweep=new THREE.PointLight(0xbfefff,0,14);sweep.position.set(-6,1,4);lights.add(sweep);
 let holdBlend=0;
 function update(p,t=0,dt=.016,hold=false){const lr=ez(cl(p,.74,.88));group.visible=lr>0;
  if(lr<=0){key.intensity=0;sweep.intensity=0;holdBlend=0;return}
  holdBlend+=((hold?1:0)-holdBlend)*Math.min(1,dt*8);
  key.intensity=2.2*lr;group.scale.setScalar(.05+lr*.95);
  const g=lp(1.9,.62,cl(p,.8,.95)),em=.5+holdBlend*(Math.sin(t*2.2)*.5+.5)*.25;
  for(let i=0;i<mats.length;i++){mats[i].color.setScalar(g);mats[i].emissiveIntensity=em}
  const idleY=Math.sin(t*1.4)*.12,idleRY=Math.sin(t*.75)*.09,idleRX=Math.cos(t*.95)*.035;
  group.position.y=idleY*holdBlend;
  group.rotation.x=idleRX*holdBlend;
  group.rotation.y=(1-lr)*2.6*(1-holdBlend)+idleRY*holdBlend;
  const scrollSweep=Math.sin(Math.PI*cl(p,.88,1))*14,scrollSweepX=lp(-6,6,cl(p,.88,1));
  const holdSweep=11+Math.sin(t*1.5)*3,holdSweepX=Math.sin(t*.9)*6;
  sweep.intensity=lp(scrollSweep,holdSweep,holdBlend);
  sweep.position.x=lp(scrollSweepX,holdSweepX,holdBlend);
  lglow.material.opacity=lp(cl(p,.8,.95)*.9,.78+Math.sin(t*2.2)*.15,holdBlend)}
 return{group,lights,setWarm:on=>{key.intensity=on?2.2:0;sweep.intensity=on?10:0},update};
}
