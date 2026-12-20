// Strict auto-advance test (Revision 3 Fix A):
// Opens ?step=7, 8, 9, 10 in parallel, waits 45 s with ZERO input, verifies each station holds
// and its panel remains opaque, then sends 1 wheel notch (100 px) and verifies exactly 1 beat advance.
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
import {createRequire} from 'node:module';

const require=createRequire(import.meta.url);
const __dirname=path.dirname(fileURLToPath(import.meta.url));
const DIST=path.resolve(__dirname,'..','dist');
const PW_PATH='C:/Users/dgb42/.gemini/antigravity/brain/edaaf437-1701-4c8c-bc2f-4fd78beb1432/scratch/pw/node_modules/playwright-core';
const EDGE='C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe';
const {chromium}=require(fs.existsSync(PW_PATH)?PW_PATH:'playwright-core');

const MIME={'.html':'text/html','.js':'application/javascript','.css':'text/css','.hdr':'application/octet-stream','.glb':'model/gltf-binary','.fbx':'application/octet-stream','.svg':'image/svg+xml','.png':'image/png','.woff2':'font/woff2','.json':'application/json'};

function startServer(){
 return new Promise(resolve=>{
  const srv=http.createServer((req,res)=>{
   const urlPath=(req.url||'/').split('?')[0];
   const file=path.join(DIST,urlPath==='/'?'index.html':urlPath);
   if(!file.startsWith(DIST)||!fs.existsSync(file)||fs.statSync(file).isDirectory()){res.writeHead(404);res.end();return;}
   res.writeHead(200,{'Content-Type':MIME[path.extname(file)]||'application/octet-stream'});
   fs.createReadStream(file).pipe(res);
  });
  srv.listen(0,'127.0.0.1',()=>resolve({srv,port:srv.address().port}));
 });
}

const PANEL_SEL={
 7:'article[aria-label="About Us"]',
 8:'article[aria-label="Development Process"]',
 9:'article[aria-label="Our Efficiency"]',
 10:'article[aria-label="Contact"]'
};

async function testStation(browser,port,station){
 const ctx=await browser.newContext({viewport:{width:1280,height:720}});
 const page=await ctx.newPage();
 const errors=[];
 page.on('pageerror',e=>errors.push(e.message));
 await page.goto(`http://127.0.0.1:${port}/?step=${station}&quality=low`,{waitUntil:'domcontentloaded'});
 await page.waitForFunction(st=>window.__journeyDebug&&window.__journeyDebug.step()===st&&window.__journeyDebug.fallMode()&&!window.__journeyDebug.gliding(),station,{timeout:45000});
 await page.waitForTimeout(800);

 const before=await page.evaluate(sel=>{
  const el=document.querySelector(sel);
  return{step:window.__journeyDebug.step(),op:el?parseFloat(getComputedStyle(el).opacity):0};
 },PANEL_SEL[station]);

 console.log(`[station ${station}] Ready (step=${before.step}, panelOp=${before.op.toFixed(2)}). Waiting 45s with ZERO input...`);
 await page.waitForTimeout(45000);

 const afterIdle=await page.evaluate(sel=>{
  const el=document.querySelector(sel);
  return{step:window.__journeyDebug.step(),gliding:window.__journeyDebug.gliding(),op:el?parseFloat(getComputedStyle(el).opacity):0};
 },PANEL_SEL[station]);

 const holdOk=afterIdle.step===station&&!afterIdle.gliding&&afterIdle.op>0.9;

 // Send exactly ONE wheel notch (100 px) and verify exact 1-beat advance
 // (Under 4 parallel SwiftShader tabs, 3.2 s of clamped sim time can take ~25-40 s wall-clock!)
 await page.mouse.move(640,360);
 await page.mouse.wheel(0,100);
 await page.waitForFunction(nextSt=>window.__journeyDebug.gliding()||window.__journeyDebug.step()===nextSt,station+1,{timeout:10000}).catch(()=>{});
 const startedGlide=await page.evaluate(()=>({step:window.__journeyDebug.step(),gliding:window.__journeyDebug.gliding()}));
 await page.waitForFunction(nextSt=>window.__journeyDebug.step()===nextSt&&!window.__journeyDebug.gliding(),station+1,{timeout:60000}).catch(()=>{});
 await page.waitForTimeout(2000);
 const afterNotch=await page.evaluate(()=>({
  step:window.__journeyDebug.step(),
  gliding:window.__journeyDebug.gliding()
 }));
 const notchOk=afterNotch.step===station+1&&!afterNotch.gliding;

 await ctx.close();
 return{station,before,afterIdle,startedGlide,afterNotch,holdOk,notchOk,errors};
}

const {srv,port}=await startServer();
const browser=await chromium.launch({
 executablePath:fs.existsSync(EDGE)?EDGE:undefined,
 headless:true,
 args:['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader','--ignore-gpu-blocklist','--no-sandbox']
});

try{
 const results=await Promise.all([7,8,9,10].map(st=>testStation(browser,port,st)));
 console.log('\n=== IDLE & SINGLE-NOTCH TEST SUMMARY ===');
 let allOk=true;
 for(const r of results){
  const ok=r.holdOk&&r.notchOk&&r.errors.length===0;
  if(!ok)allOk=false;
  console.log(`Station ${r.station}: hold45s=${r.holdOk?'PASS':'FAIL'} (step=${r.afterIdle.step}, op=${r.afterIdle.op.toFixed(2)}) | 1notch=${r.notchOk?'PASS':'FAIL'} (startedGlide=${r.startedGlide.gliding}, finalStep=${r.afterNotch.step}, exp=${r.station+1}) | errs=${r.errors.length}`);
  if(r.errors.length)console.log('  Errors:',r.errors);
 }
 if(!allOk)process.exitCode=1;
}finally{
 await browser.close();
 srv.close();
}
