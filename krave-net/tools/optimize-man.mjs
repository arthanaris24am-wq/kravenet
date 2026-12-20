// Optimizes public/models/man.fbx (52 MB with 6 unused embedded PNG textures)
// -> public/models/man.glb (strips unused textures/maps, keeps exact Mixamo skeleton,
// skin weights & walk clip, moves raw FBX to tools/source-assets/man.fbx so dist/ stays tiny).
// Uses Three.js FBXLoader + GLTFExporter inside headless Edge (no extra npm packages).

import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import {createRequire} from 'node:module';
import {fileURLToPath} from 'node:url';

const require=createRequire(import.meta.url);
const ROOT=path.resolve(path.dirname(fileURLToPath(import.meta.url)),'..');
const FBX_SRC=fs.existsSync(path.join(ROOT,'public/models/man.fbx'))
 ?path.join(ROOT,'public/models/man.fbx')
 :path.join(ROOT,'tools/source-assets/man.fbx');
const GLB_OUT=path.join(ROOT,'public/models/man.glb');
const FBX_BAK=path.join(ROOT,'tools/source-assets/man.fbx');
const THREE_DIR=path.join(ROOT,'node_modules/three');

const PW_PATH=process.env.PW_PATH||'C:/Users/dgb42/.gemini/antigravity/brain/edaaf437-1701-4c8c-bc2f-4fd78beb1432/scratch/pw/node_modules/playwright-core';
const EDGE=process.env.EDGE_PATH||'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe';
const {chromium}=require(PW_PATH);

if(!fs.existsSync(FBX_SRC))throw new Error('Missing man.fbx at '+FBX_SRC);
const beforeBytes=fs.statSync(FBX_SRC).size;

const HTML=`<!doctype html><html><body>
<script type="importmap">
{"imports":{"three":"/three/build/three.module.js","three/addons/":"/three/examples/jsm/"}}
</script>
<script type="module">
import * as THREE from 'three';
import {FBXLoader} from 'three/addons/loaders/FBXLoader.js';
import {GLTFExporter} from 'three/addons/exporters/GLTFExporter.js';
import {mergeVertices} from 'three/addons/utils/BufferGeometryUtils.js';

window.__convertDone=false;
window.__convertErr=null;

try{
 const loader=new FBXLoader();
 const fbx=await loader.loadAsync('/man.fbx');
 const bareMat=new THREE.MeshStandardMaterial({name:'silhouette_black',color:0x000000,roughness:0.46,metalness:0.0});
 let meshCount=0,vertTotal=0,triTotal=0;
 fbx.traverse(o=>{
  if(o.isMesh){
   meshCount++;
   const g=o.geometry;
   if(g?.attributes?.position)vertTotal+=g.attributes.position.count;
   if(g?.index)triTotal+=g.index.count/3;
   else if(g?.attributes?.position)triTotal+=g.attributes.position.count/3;
   // Drop unused embedded 4K textures & morph UVs/colors that aren't needed for silhouette
   if(g){
    g.deleteAttribute('uv');
    g.deleteAttribute('uv1');
    g.deleteAttribute('color');
    try{
     const indexed=mergeVertices(g,1e-4);
     if(indexed?.index)o.geometry=indexed;
    }catch{}
   }
   o.material=bareMat;
  }
 });
 // Keep only the first animation clip (walk) and drop empty/redundant scale tracks
 const anims=fbx.animations.slice(0,1).map(clip=>{
  const keep=clip.tracks.filter(t=>!t.name.endsWith('.scale'));
  return new THREE.AnimationClip('walk',clip.duration,keep);
 });
 const exporter=new GLTFExporter();
 const buf=await exporter.parseAsync(fbx,{binary:true,animations:anims,onlyVisible:true});
 const resp=await fetch('/save',{method:'POST',headers:{'Content-Type':'application/octet-stream'},body:buf});
 if(!resp.ok)throw new Error('Save failed: '+resp.status);
 window.__convertStats={meshCount,vertTotal,triTotal:Math.round(triTotal),glbBytes:buf.byteLength,clipDur:anims[0]?.duration||0,tracks:anims[0]?.tracks.length||0};
 window.__convertDone=true;
}catch(err){
 window.__convertErr=String(err?.stack||err);
 window.__convertDone=true;
}
</script>
</body></html>`;

const MIME={'.js':'application/javascript','.mjs':'application/javascript','.json':'application/json'};

const srv=http.createServer((req,res)=>{
 if(req.method==='POST'&&req.url==='/save'){
  const chunks=[];
  req.on('data',c=>chunks.push(c));
  req.on('end',()=>{
   fs.mkdirSync(path.dirname(GLB_OUT),{recursive:true});
   fs.writeFileSync(GLB_OUT,Buffer.concat(chunks));
   res.writeHead(200);res.end('ok');
  });
  return;
 }
 if(req.url==='/'||req.url==='/index.html'){
  res.writeHead(200,{'Content-Type':'text/html; charset=utf-8'});res.end(HTML);return;
 }
 if(req.url==='/man.fbx'){
  res.writeHead(200,{'Content-Type':'application/octet-stream'});fs.createReadStream(FBX_SRC).pipe(res);return;
 }
 if(req.url?.startsWith('/three/')){
  const fp=path.join(THREE_DIR,req.url.slice('/three/'.length));
  if(fs.existsSync(fp)){
   res.writeHead(200,{'Content-Type':MIME[path.extname(fp)]||'application/octet-stream'});
   fs.createReadStream(fp).pipe(res);return;
  }
 }
 res.writeHead(404);res.end('not found');
});

await new Promise(r=>srv.listen(0,'127.0.0.1',r));
const url=`http://127.0.0.1:${srv.address().port}`;
const browser=await chromium.launch({
 executablePath:EDGE,headless:true,
 args:['--no-sandbox','--disable-setuid-sandbox']
});

try{
 const page=await browser.newPage();
 await page.goto(url,{waitUntil:'domcontentloaded'});
 await page.waitForFunction(()=>window.__convertDone,{timeout:60000});
 const err=await page.evaluate(()=>window.__convertErr);
 if(err)throw new Error(err);
 const stats=await page.evaluate(()=>window.__convertStats);
 // Move original FBX out of public/ so Vite dist/ stays lean
 if(FBX_SRC!==FBX_BAK){
  fs.mkdirSync(path.dirname(FBX_BAK),{recursive:true});
  fs.renameSync(FBX_SRC,FBX_BAK);
 }
 console.log('OPTIMIZE_MAN_DONE:',JSON.stringify({
  beforeMB:(beforeBytes/1024/1024).toFixed(2),
  afterMB:(stats.glbBytes/1024/1024).toFixed(2),
  savedPct:((1-stats.glbBytes/beforeBytes)*100).toFixed(1)+'%',
  ...stats
 }));
}finally{
 await browser.close();
 srv.close();
}
