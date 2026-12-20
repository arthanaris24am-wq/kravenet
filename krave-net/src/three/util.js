import * as THREE from 'three';
export const cl=(x,a,b)=>Math.min(1,Math.max(0,(x-a)/(b-a))),ez=t=>t*t*(3-2*t),lp=(a,b,t)=>a+(b-a)*t;
const cv=(w,h)=>{const c=document.createElement('canvas');c.width=w;c.height=h;return c};
const textures=[];
export const allTextures=()=>textures;
const tx=(c,srgb)=>{const t=new THREE.CanvasTexture(c);if(srgb)t.colorSpace=THREE.SRGBColorSpace;textures.push(t);return t};
export function rtex(st){const c=cv(256,256),x=c.getContext('2d'),g=x.createRadialGradient(128,128,0,128,128,128);st.forEach(a=>g.addColorStop(a[0],a[1]));x.fillStyle=g;x.fillRect(0,0,256,256);return tx(c,true)}
export function gtex(c1,c2){const c=cv(64,256),x=c.getContext('2d'),g=x.createLinearGradient(0,0,0,256);g.addColorStop(0,c1);g.addColorStop(1,c2);x.fillStyle=g;x.fillRect(0,0,64,256);return tx(c,true)}
export function brushed(){const c=cv(256,256),x=c.getContext('2d');x.fillStyle='#808080';x.fillRect(0,0,256,256);
 for(let i=0;i<1800;i++){const g=90+Math.random()*90|0,y=Math.random()*256;x.strokeStyle=`rgba(${g},${g},${g},.3)`;x.beginPath();x.moveTo(0,y);x.lineTo(256,y+(Math.random()-.5)*2);x.stroke()}
 const t=tx(c);t.wrapS=t.wrapT=THREE.RepeatWrapping;t.repeat.set(6,2);return t}
export function plateTex(){const c=cv(512,512),x=c.getContext('2d'),g=x.createRadialGradient(256,256,10,256,256,250);
 g.addColorStop(0,'#7fd3f7');g.addColorStop(.6,'#3aa6e6');g.addColorStop(1,'#1a74b8');x.fillStyle=g;x.beginPath();x.arc(256,256,250,0,7);x.fill();
 x.strokeStyle='#06202c';x.lineJoin='miter';const P=(r,a)=>[256+Math.cos(a)*r,256+Math.sin(a)*r];
 const tri=(r,w)=>{x.lineWidth=w;x.beginPath();for(let i=0;i<3;i++){const p=P(r,Math.PI/2+i*2.0944);x[i?'lineTo':'moveTo'](p[0],p[1])}x.closePath();x.stroke()};
 tri(190,16);tri(112,12);x.lineWidth=14;
 for(let i=0;i<6;i++){const a=Math.PI/2+i*1.0472,p=P(190,a),q=P(256,a);x.beginPath();x.moveTo(p[0],p[1]);x.lineTo(q[0],q[1]);x.stroke()}
 for(let i=0;i<3;i++){const a=Math.PI/2+i*2.0944,p=P(112,a),q=P(190,a);x.beginPath();x.moveTo(p[0],p[1]);x.lineTo(q[0],q[1]);x.stroke()}
 x.fillStyle='#06202c';x.beginPath();x.arc(256,256,34,0,7);x.fill();return tx(c,true)}
export function triTex(){const c=cv(512,512),x=c.getContext('2d'),P=(r,a)=>[256+Math.cos(a)*r,256+Math.sin(a)*r];
 x.strokeStyle='#8fdcff';x.shadowColor='#3fb8ff';x.shadowBlur=22;x.lineJoin='miter';
 const tri=(r,w)=>{x.lineWidth=w;x.beginPath();for(let i=0;i<3;i++){const p=P(r,Math.PI/2+i*2.0944);x[i?'lineTo':'moveTo'](p[0],p[1])}x.closePath();x.stroke()};
 tri(190,12);tri(112,9);x.lineWidth=10;
 for(let i=0;i<6;i++){const a=Math.PI/2+i*1.0472,p=P(190,a),q=P(256,a);x.beginPath();x.moveTo(p[0],p[1]);x.lineTo(q[0],q[1]);x.stroke()}
 for(let i=0;i<3;i++){const a=Math.PI/2+i*2.0944,p=P(112,a),q=P(190,a);x.beginPath();x.moveTo(p[0],p[1]);x.lineTo(q[0],q[1]);x.stroke()}
 x.fillStyle='#8fdcff';x.beginPath();x.arc(256,256,16,0,7);x.fill();return tx(c,true)}
