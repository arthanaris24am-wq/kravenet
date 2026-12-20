// Mobile FPS benchmark (390x844, 4x CPU throttle) & desktop/mobile visual QA capture script (Revision 3).
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
import {createRequire} from 'node:module';

const require=createRequire(import.meta.url);
const __dirname=path.dirname(fileURLToPath(import.meta.url));
const DIST=path.resolve(__dirname,'..','dist');
const PW_PATH='C:/Users/dgb42/.gemini/antigravity/brain/edaaf437-1701-4c8c-bc2f-4fd78beb1432/scratch/pw/node_modules/playwright-core';
const ARTIFACTS='C:/Users/dgb42/.gemini/antigravity/brain/edaaf437-1701-4c8c-bc2f-4fd78beb1432';
const OUT=fs.existsSync(ARTIFACTS)?ARTIFACTS:path.resolve(__dirname,'..','qa-captures');
const EDGE='C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe';
const {chromium}=require(fs.existsSync(PW_PATH)?PW_PATH:'playwright-core');
const skipCaptures=process.argv.includes('--perf-only');
const qaQuick=process.argv.includes('--qa-quick');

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

async function measureFps(page,ms=3000){
 return await page.evaluate(dur=>new Promise(resolve=>{
  let n=0;const t0=performance.now();
  const loop=now=>{
   n++;
   if(now-t0>=dur){
    const fps=n/((now-t0)/1000);
    resolve({fps:Math.round(fps*10)/10,frames:n,tier:document.documentElement.dataset.quality||'?',heroDisp:window.__heroDebug?.disposed?.(),landDisp:window.__journeyDebug?.disposed?.(),resScale:window.__portalDebug?.resScale?.()??null});
    return;
   }
   requestAnimationFrame(loop);
  };
  requestAnimationFrame(loop);
 }),ms);
}

const {srv,port}=await startServer();
const browser=await chromium.launch({
 executablePath:fs.existsSync(EDGE)?EDGE:undefined,
 headless:true,
 args:['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader','--ignore-gpu-blocklist','--no-sandbox']
});

const consoleErrs=[];
try{
 // ---- 1. Mobile 390x844 CPU-4x throttled FPS check ----
 if(!qaQuick){
 console.log('=== MOBILE PERF BENCHMARK (390x844, 4x CPU throttle, software SwiftShader) ===');
 const mCtx=await browser.newContext({viewport:{width:390,height:844},deviceScaleFactor:2,isMobile:true,hasTouch:true});
 const mPage=await mCtx.newPage();
 mPage.on('pageerror',e=>consoleErrs.push(`[mob] ${e.message}`));
 const cdp=await mCtx.newCDPSession(mPage);
 await cdp.send('Emulation.setCPUThrottlingRate',{rate:4});

 await mPage.goto(`http://127.0.0.1:${port}/`,{waitUntil:'domcontentloaded'});
 await mPage.waitForFunction(()=>window.__heroDebug&&!window.__heroDebug.disposed(),{timeout:30000});
 await mPage.waitForTimeout(500);
 if(!skipCaptures)await mPage.screenshot({path:path.join(OUT,'r3_mob_hero.png'),timeout:20000});
 await mPage.evaluate(()=>window.__heroDebug.play());
 const fHero=await measureFps(mPage,3000);
 console.log(`Hero play      : ${fHero.fps} fps (tier=${fHero.tier}, heroDisposed=${fHero.heroDisp}, landDisposed=${fHero.landDisp})`);

 await mPage.goto(`http://127.0.0.1:${port}/?step=0`,{waitUntil:'domcontentloaded'});
 await mPage.waitForFunction(()=>window.__portalDebug&&window.__journeyDebug&&!window.__journeyDebug.disposed(),{timeout:45000});
 await mPage.waitForTimeout(1000);
 const fS0=await measureFps(mPage,2500);
 console.log(`Landing step 0 : ${fS0.fps} fps (tier=${fS0.tier}, resScale=${fS0.resScale}, heroDisposed=${fS0.heroDisp})`);
 if(!skipCaptures)await mPage.screenshot({path:path.join(OUT,'r3_mob_s0.png'),timeout:20000});

 await mPage.evaluate(()=>window.__journeyDebug.goToStep(1));
 const fWalk=await measureFps(mPage,3000);
 console.log(`Service walk   : ${fWalk.fps} fps (tier=${fWalk.tier}, resScale=${fWalk.resScale})`);

 await mPage.goto(`http://127.0.0.1:${port}/?step=6`,{waitUntil:'domcontentloaded'});
 await mPage.waitForFunction(()=>window.__portalDebug&&window.__portalDebug.mode()==='jump',{timeout:45000});
 const fJump=await measureFps(mPage,3000);
 console.log(`Jump cinematic : ${fJump.fps} fps (tier=${fJump.tier}, resScale=${fJump.resScale})`);

 await mPage.goto(`http://127.0.0.1:${port}/?step=7`,{waitUntil:'domcontentloaded'});
 await mPage.waitForFunction(()=>window.__journeyDebug&&window.__journeyDebug.step()===7&&window.__journeyDebug.fallMode(),{timeout:45000});
 await mPage.waitForTimeout(700);
 const fS7=await measureFps(mPage,2500);
 console.log(`Glide ABOUT    : ${fS7.fps} fps (tier=${fS7.tier}, resScale=${fS7.resScale})`);
 if(!skipCaptures)await mPage.screenshot({path:path.join(OUT,'r3_mob_s7.png'),timeout:20000});

 await mPage.goto(`http://127.0.0.1:${port}/?step=11`,{waitUntil:'domcontentloaded'});
 await mPage.waitForFunction(()=>window.__portalDebug&&window.__portalDebug.mode()==='rest',{timeout:45000});
 await mPage.waitForTimeout(600);
 const fS11=await measureFps(mPage,2000);
 console.log(`Register modal : ${fS11.fps} fps (tier=${fS11.tier}, resScale=${fS11.resScale})`);
 if(!skipCaptures)await mPage.screenshot({path:path.join(OUT,'r3_mob_s11.png'),timeout:20000});
 await mCtx.close();
 }

 // ---- 2. Desktop 1440x900 visual QA captures ----
 if(!skipCaptures){
  console.log('\n=== DESKTOP VISUAL QA CAPTURES (1440x900) ===');
  const dCtx=await browser.newContext({viewport:{width:1440,height:900}});
  const dPage=await dCtx.newPage();
  dPage.on('pageerror',e=>consoleErrs.push(`[desk] ${e.message}`));

  await dPage.goto(`http://127.0.0.1:${port}/`,{waitUntil:'domcontentloaded'});
  await dPage.waitForFunction(()=>window.__heroDebug&&!window.__heroDebug.disposed(),{timeout:30000});
  await dPage.waitForTimeout(900);
  await dPage.screenshot({path:path.join(OUT,'r3_hero_open.png'),timeout:20000});
  await dPage.evaluate(()=>window.__heroDebug.skip());
  await dPage.waitForTimeout(700);
  await dPage.screenshot({path:path.join(OUT,'r3_hero_logo.png'),timeout:20000});
  console.log('Saved r3_hero_open.png, r3_hero_logo.png');

  await dPage.goto(`http://127.0.0.1:${port}/?step=0`,{waitUntil:'domcontentloaded'});
  await dPage.waitForFunction(()=>{
   const c=document.querySelector('.ui-copy'),p=document.querySelector('.ui-process-wrap');
   return Boolean(document.querySelector('.landing-ui.is-entered')&&window.__portalDebug&&c&&p&&parseFloat(getComputedStyle(c).opacity)>0.98&&parseFloat(getComputedStyle(p).opacity)>0.98);
  },null,{timeout:45000});
  await dPage.waitForTimeout(300);
  await dPage.screenshot({path:path.join(OUT,'r3_land_s0.png'),timeout:20000});
  console.log('Saved r3_land_s0.png');

  if(!qaQuick){
  // Capture every jump phase deterministically via setJumpT (LIFT=3.0, HERO_SHOT=0.8, INTENT=1.1, RUN_UP=0.9, LEAP_FLIP=1.15, FREEFALL=2.4, DEPLOY=2.6)
  await dPage.goto(`http://127.0.0.1:${port}/?step=6`,{waitUntil:'domcontentloaded'});
  await dPage.waitForFunction(()=>window.__portalDebug&&window.__portalDebug.mode()==='jump',{timeout:45000});
  const capAtT=async(tTarget,fileName)=>{
   await dPage.evaluate(tt=>window.__portalDebug.setJumpT(tt),tTarget);
   await dPage.waitForTimeout(160);
   const actual=await dPage.evaluate(()=>({mode:window.__portalDebug.mode(),ph:window.__portalDebug.jumpPhase(),t:window.__portalDebug.jumpT(),fov:window.__portalDebug.fov()}));
   await dPage.screenshot({path:path.join(OUT,fileName),timeout:20000});
   console.log(`Saved ${fileName} (mode=${actual.mode}, phase=${actual.ph}, t=${actual.t}, fov=${actual.fov})`);
  };
  await capAtT(3.35,'r3_j_heroshot.png');
  await capAtT(5.35,'r3_j_runup.png');
  await capAtT(6.35,'r3_j_flip.png');
  await capAtT(9.75,'r3_j_deploy_bag.png');
  await capAtT(11.15,'r3_j_deploy_slider.png');
  }

  for(const st of (qaQuick?[7,11]:[7,8,9,10,11])){
   await dPage.goto(`http://127.0.0.1:${port}/?step=${st}`,{waitUntil:'domcontentloaded'});
   if(st===11){
    await dPage.waitForFunction(()=>window.__portalDebug&&window.__portalDebug.mode()==='rest',null,{timeout:90000});
   }else{
    await dPage.waitForFunction(s=>window.__journeyDebug&&window.__journeyDebug.step()===s&&window.__journeyDebug.fallMode(),st,{timeout:45000});
   }
   await dPage.waitForTimeout(900);
   await dPage.screenshot({path:path.join(OUT,`r3_desk_s${st}.png`),timeout:20000});
   console.log(`Saved r3_desk_s${st}.png`);
  }
  await dCtx.close();
 }

 console.log(`\nPage errors: ${consoleErrs.length}`);
 if(consoleErrs.length){console.log(consoleErrs);process.exitCode=1;}
}finally{
 await browser.close();
 srv.close();
}
