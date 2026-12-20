import * as THREE from 'three';
import {cl,ez,lp} from './util.js';
export function buildBackdrop(){
 const R=Math.random,CY=0x19e6ff,group=new THREE.Group();
 const addBlend={blending:THREE.AdditiveBlending,transparent:true,depthWrite:false};
 // 700 metal shards: scattered -> ordered tunnel around the reactor
 const N=700,shMat=new THREE.MeshStandardMaterial({color:0x243444,metalness:.8,roughness:.3,envMapIntensity:.85});
 const sh=new THREE.InstancedMesh(new THREE.BoxGeometry(1,1,.12),shMat,N),sd=[];
 for(let i=0;i<N;i++){const a=(i%28)/28*6.283,z=4-Math.floor(i/28)*2.2;
  let ax=(R()-.5)*50,ay=(R()-.5)*30,az=8-R()*55;
  if(ax*ax+ay*ay<36){const ang=R()*6.283,rad=6.2+R()*6;ax=Math.cos(ang)*rad;ay=Math.sin(ang)*rad}
  sd.push({ax,ay,az,bx:Math.cos(a)*9,by:Math.sin(a)*9,bz:z,rx:R()*6,ry:R()*6,rz:R()*6,s:.3+R()*1.1,q:a})}
 sh.frustumCulled=false;group.add(sh);
 // 500 cyan warp streams
 const M=500,sp=new Float32Array(M*6),sv=[];
 for(let i=0;i<M;i++){const a=R()*6.283,r=4.5+R()*9.5;sv.push({x:Math.cos(a)*r,y:Math.sin(a)*r,z:-R()*60,v:3+R()*12})}
 const lg=new THREE.BufferGeometry().setAttribute('position',new THREE.BufferAttribute(sp,3));
 const streamMat=new THREE.LineBasicMaterial({color:CY,opacity:.35,...addBlend});
 const streams=new THREE.LineSegments(lg,streamMat);streams.frustumCulled=false;group.add(streams);
 // Perspective grid floor
 const grid=new THREE.GridHelper(120,80,CY,CY);grid.material.opacity=.12;grid.material.transparent=true;grid.position.y=-11;group.add(grid);
 const dm=new THREE.Object3D();
 function update(p,t,dt,vel,fade=1){
  group.position.z=lp(0,5,p);
  const e=ez(cl(p,.1,.7));
  for(let i=0;i<N;i++){const s=sd[i];
   dm.position.set(lp(s.ax,s.bx,e),lp(s.ay,s.by,e)+Math.sin(t*.5+i)*.4*(1-e),lp(s.az,s.bz,e));
   dm.rotation.set(s.rx*(1-e)+t*.15*(1-e),s.ry*(1-e),s.rz*(1-e)+s.q*e);
   dm.scale.setScalar(s.s);dm.updateMatrix();sh.setMatrixAt(i,dm.matrix)}
  sh.instanceMatrix.needsUpdate=true;sh.rotation.z=t*.04+p*2;
  const tail=.4+p*3,sBoost=1+p*5+Math.min(4,Math.abs(vel)*6);
  for(let i=0;i<M;i++){const s=sv[i];let z=s.z+s.v*sBoost*dt;if(z>10)z-=70;s.z=z;
   const k=i*6;sp[k]=s.x;sp[k+1]=s.y;sp[k+2]=z;sp[k+3]=s.x;sp[k+4]=s.y;sp[k+5]=z-tail}
  lg.attributes.position.needsUpdate=true;
  streamMat.opacity=.35*fade;
  grid.material.opacity=.12*fade;
 }
 return{group,update};
}
