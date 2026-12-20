import {useCallback,useEffect,useState} from 'react';
import Hero from './components/Hero.jsx';
import LandingSection from './components/LandingSection.jsx';
import AdminModal from './components/AdminModal.jsx';

// Single-screen gesture-driven app (no 700vh native scrolling!):
// Only ONE WebGL scene renders at a time (Hero pauses/disposes when Landing is active and vice versa).
export default function App(){
 const q=typeof window!=='undefined'?new URLSearchParams(location.search):null;
 const startOnLanding=Boolean(q&&(q.has('portal')||q.has('step')||q.has('fall')||q.has('j')));
 const [view,setView]=useState(startOnLanding?'landing':'hero');
 const [handoff,setHandoff]=useState(false);
 const [adminOpen,setAdminOpen]=useState(Boolean(q&&q.has('admin')));

 useEffect(()=>{
  if(typeof window!=='undefined')window.__appView=view;
 },[view]);

 const enterLanding=useCallback(()=>{
  setHandoff(true);
  setView('landing');
  setTimeout(()=>setHandoff(false),1450);
 },[]);

 const returnHero=useCallback(()=>{
  setHandoff(true);
  setView('hero');
  setTimeout(()=>setHandoff(false),800);
 },[]);

 const openAdmin=useCallback(()=>setAdminOpen(true),[]);
 const closeAdmin=useCallback(()=>setAdminOpen(false),[]);

 return(
  <div className={`app-shell view-${view}${handoff?' is-handoff':''}`}>
   <Hero active={view==='hero'} onComplete={enterLanding} onOpenAdmin={openAdmin}/>
   <main className={`landing-shell${view==='landing'?' is-active':''}`}>
    <LandingSection active={view==='landing'} onReturnHome={returnHero} onOpenAdmin={openAdmin}/>
   </main>
   <AdminModal open={adminOpen} onClose={closeAdmin}/>
  </div>
 );
}
