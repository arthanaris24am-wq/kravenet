import {useRef} from 'react';
import {ABOUT_COPY,PROCESS_STEPS,EFFICIENCY_PILLARS,SITE_CONTACTS,FALL_NAV_LABELS} from '../content/site.js';
import RegisterForm from './RegisterForm.jsx';

function BuildChipIcon({kind}){
 const p={width:14,height:14,viewBox:'0 0 24 24',fill:'none',stroke:'currentColor',strokeWidth:'1.9',strokeLinecap:'round',strokeLinejoin:'round'};
 if(kind==='code')return(<svg {...p}><polyline points="16 18 22 12 16 6"/><polyline points="8 6 2 12 8 18"/></svg>);
 if(kind==='chip')return(<svg {...p}><rect x="6" y="6" width="12" height="12" rx="2"/><path d="M9 2v4M15 2v4M9 18v4M15 18v4M2 9h4M2 15h4M18 9h4M18 15h4"/></svg>);
 if(kind==='receipt')return(<svg {...p}><path d="M5 3v18l3-2 3 2 3-2 3 2 2-1.5V3H5z"/><line x1="9" y1="8" x2="15" y2="8"/><line x1="9" y1="12" x2="15" y2="12"/></svg>);
 if(kind==='bag')return(<svg {...p}><path d="M6 8h12l1 13H5L6 8z"/><path d="M9 8V6a3 3 0 0 1 6 0v2"/></svg>);
 return(<svg {...p}><rect x="7" y="2" width="10" height="20" rx="2"/><line x1="12" y1="18" x2="12.01" y2="18"/></svg>);
}

function ContactIcon({kind}){
 const p={width:22,height:22,viewBox:'0 0 24 24',fill:'none',stroke:'currentColor',strokeWidth:'1.8',strokeLinecap:'round',strokeLinejoin:'round'};
 if(kind==='instagram')return(
  <svg {...p} className="fp-ico-svg fp-ico-ig">
   <rect x="3" y="3" width="18" height="18" rx="5"/><circle cx="12" cy="12" r="4"/><circle cx="17.4" cy="6.6" r="1" fill="currentColor" stroke="none"/>
  </svg>
 );
 if(kind==='whatsapp')return(
  <svg {...p} className="fp-ico-svg fp-ico-wa">
   <path d="M21 11.5a8.38 8.38 0 0 1-.9 3.8 8.5 8.5 0 0 1-7.6 4.7 8.38 8.38 0 0 1-3.8-.9L3 21l1.9-5.7a8.38 8.38 0 0 1-.9-3.8 8.5 8.5 0 0 1 4.7-7.6 8.38 8.38 0 0 1 3.8-.9h.5a8.48 8.48 0 0 1 8 8v.5z"/>
  </svg>
 );
 return(
  <svg {...p} className="fp-ico-svg fp-ico-gm">
   <rect x="3" y="5" width="18" height="14" rx="2"/><polyline points="3 7 12 13 21 7"/>
  </svg>
 );
}

function MagneticContactBtn({kind,info,reduced}){
 const ref=useRef(null);
 const ripRef=useRef(null);
 const onMove=e=>{
  if(reduced||window.innerWidth<=768||!ref.current)return;
  const r=ref.current.getBoundingClientRect();
  const mx=Math.max(-12,Math.min(12,(e.clientX-(r.left+r.width*0.5))*0.18));
  const my=Math.max(-12,Math.min(12,(e.clientY-(r.top+r.height*0.5))*0.18));
  ref.current.style.setProperty('--mx',`${mx.toFixed(1)}px`);
  ref.current.style.setProperty('--my',`${my.toFixed(1)}px`);
 };
 const onLeave=()=>{if(!ref.current)return;ref.current.style.setProperty('--mx','0px');ref.current.style.setProperty('--my','0px');};
 const onDown=e=>{
  const rip=ripRef.current;if(!rip||!ref.current)return;
  const r=ref.current.getBoundingClientRect();
  rip.style.left=`${e.clientX-r.left}px`;rip.style.top=`${e.clientY-r.top}px`;
  rip.classList.remove('is-go');void rip.offsetWidth;rip.classList.add('is-go');
 };
 return(
  <a ref={ref} href={info.href} target="_blank" rel="noopener noreferrer" className={`fp-mag-btn fp-mag-${kind}`} onPointerMove={onMove} onPointerLeave={onLeave} onPointerDown={onDown}>
   <span ref={ripRef} className="fp-mag-rip" aria-hidden="true"/>
   <span className="fp-mag-ico" aria-hidden="true"><span className="fp-ico-ring"/><ContactIcon kind={kind}/></span>
   <span className="fp-mag-body"><strong>{info.label.toUpperCase()}</strong><span>{info.handle}</span></span>
   <svg className="fp-mag-arr" width="20" height="12" viewBox="0 0 24 12" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    <line className="fp-arr-line" pathLength="100" x1="1" y1="6" x2="22" y2="6"/><polyline points="17 1.5 22 6 17 10.5"/>
   </svg>
  </a>
 );
}

// Ref-driven glass panels for the station-by-station parachute glide & centered Register modal.
// NOTE: backdrop-filter sits strictly on .fp-bg BEHIND .fp-content so resting panel text is 100% pixel-sharp!
export default function FallPanels({
 active,reduced,
 layerRef,indRef,dotRefs,hintRef,
 aboutRef,processRef,procStepRefs,effRef,contactRef,regWrapRef,regModalRef,
 onJumpStation,onBackToStart,onFormSuccess,formKey
}){
 const stations=[7,8,9,10,11];
 return(
  <div ref={layerRef} className={`fall-layer${active?' is-active':''}${reduced?' is-reduced':''}`} aria-label="Studio Overview">
   <div ref={indRef} className="fall-indicator">
    <div className="fall-ind-labels" role="tablist" aria-label="Descent stations">
     {FALL_NAV_LABELS.map((lbl,i)=>(
      <button key={lbl} type="button" ref={el=>{dotRefs.current[i]=el;}} className="fall-ind-btn" onClick={()=>onJumpStation&&onJumpStation(stations[i])}>
       <span className="fall-dot" aria-hidden="true"/>
       <span className="fall-dot-lbl">{lbl}</span>
      </button>
     ))}
    </div>
   </div>

   <div ref={hintRef} className="fall-hint" aria-hidden="true">SCROLL TO CONTINUE</div>

   {/* 7. ABOUT KRAVE NET — Style 03 "Floating Elements" (RIGHT side, rich full footprint) */}
   <article ref={aboutRef} className="fp-card fp-right fp-s-floating" aria-label="About Us">
    <div className="fp-float-cube" aria-hidden="true">
     <svg viewBox="0 0 64 64" fill="none">
      <polygon points="32,6 54,19 54,45 32,58 10,45 10,19" fill="url(#fpCubeG)" stroke="rgba(220,235,255,0.75)" strokeWidth="1.4"/>
      <polyline points="10,19 32,32 54,19" stroke="rgba(255,255,255,0.55)" strokeWidth="1.2"/>
      <line x1="32" y1="32" x2="32" y2="58" stroke="rgba(255,255,255,0.45)" strokeWidth="1.2"/>
      <defs><linearGradient id="fpCubeG" x1="0%" y1="0%" x2="100%" y2="100%"><stop offset="0%" stopColor="rgba(168,214,255,0.65)"/><stop offset="100%" stopColor="rgba(138,88,255,0.42)"/></linearGradient></defs>
     </svg>
    </div>
    <div className="fp-float-sphere" aria-hidden="true"/>
    <div className="fp-surface">
     <div className="fp-bg" aria-hidden="true"/>
     <div className="fp-content fp-about-content">
      <div className="fp-kicker">{ABOUT_COPY.kicker}</div>
      <h2 className="fp-title">{ABOUT_COPY.heading}</h2>
      <p className="fp-body fp-about-lead">{ABOUT_COPY.lead}</p>
      <p className="fp-mission">{ABOUT_COPY.mission}</p>

      <div className="fp-subhead">{ABOUT_COPY.buildTitle}</div>
      <div className="fp-chip-grid">
       {ABOUT_COPY.buildChips.map(ch=>(
        <span key={ch.label} className="fp-bchip"><BuildChipIcon kind={ch.icon}/>{ch.label}</span>
       ))}
      </div>

      <div className="fp-subhead">{ABOUT_COPY.workTitle}</div>
      <div className="fp-work-grid">
       {ABOUT_COPY.howWeWork.map(w=>(
        <div key={w.title} className="fp-work-card">
         <h3>{w.title}</h3>
         <p>{w.desc}</p>
        </div>
       ))}
      </div>

      <p className="fp-closing">{ABOUT_COPY.closing}</p>
     </div>
    </div>
   </article>

   {/* 8. DEVELOPMENT PROCESS — Style 05 "Animated Border" (LEFT side, approved design) */}
   <article ref={processRef} className="fp-card fp-left fp-s-border" aria-label="Development Process">
    <div className="fp-border-frame" aria-hidden="true"><div className="fp-border-spin"/></div>
    <div className="fp-surface">
     <div className="fp-bg" aria-hidden="true"/>
     <div className="fp-content">
      <div className="fp-kicker">HOW WE BUILD</div>
      <h2 className="fp-title">DEVELOPMENT PROCESS</h2>
      <ol className="fp-stepper">
       {PROCESS_STEPS.map((st,i)=>(
        <li key={st.num} ref={el=>{procStepRefs.current[i]=el;}} className="fp-step" style={{'--st-col':st.color}}>
         <span className="fp-step-dot" aria-hidden="true"/>
         <div className="fp-step-txt">
          <span className="fp-step-num">{st.num}</span>
          <h3>{st.title}</h3>
          <p>{st.desc}</p>
         </div>
        </li>
       ))}
      </ol>
     </div>
    </div>
   </article>

   {/* 9. OUR EFFICIENCY — Style 10 "Orbital Rings" (RIGHT side) */}
   <article ref={effRef} className="fp-card fp-right fp-s-orbital" aria-label="Our Efficiency">
    <svg className="fp-orb-ring fp-orb-1" viewBox="0 0 460 220" aria-hidden="true">
     <ellipse cx="230" cy="110" rx="212" ry="66" fill="none" stroke="url(#fpOrbA)" strokeWidth="2.2"/>
     <circle cx="42" cy="110" r="6" fill="#d8eeff"/><circle cx="386" cy="64" r="5" fill="#e59eff"/>
     <defs><linearGradient id="fpOrbA" x1="0%" y1="0%" x2="100%" y2="0%"><stop offset="0%" stopColor="#6ce6ff"/><stop offset="50%" stopColor="#a774ff"/><stop offset="100%" stopColor="#ff88f4"/></linearGradient></defs>
    </svg>
    <svg className="fp-orb-ring fp-orb-2" viewBox="0 0 460 220" aria-hidden="true">
     <ellipse cx="230" cy="110" rx="206" ry="60" fill="none" stroke="url(#fpOrbB)" strokeWidth="1.8" opacity="0.82"/>
     <circle cx="290" cy="166" r="5.5" fill="#9cf2ff"/>
     <defs><linearGradient id="fpOrbB" x1="100%" y1="0%" x2="0%" y2="100%"><stop offset="0%" stopColor="#ff96e8"/><stop offset="100%" stopColor="#60d4ff"/></linearGradient></defs>
    </svg>
    <div className="fp-surface">
     <div className="fp-bg" aria-hidden="true"/>
     <div className="fp-content">
      <div className="fp-kicker">WHY KRAVE NET</div>
      <h2 className="fp-title">OUR EFFICIENCY</h2>
      <div className="fp-eff-grid">
       {EFFICIENCY_PILLARS.map(pl=>(
        <div key={pl.id} className="fp-eff-item">
         <span className="fp-eff-code">{pl.code}</span>
         <h3>{pl.title}</h3>
         <p>{pl.desc}</p>
         {pl.metric&&<strong className="fp-eff-metric">{pl.metric}</strong>}
        </div>
       ))}
      </div>
     </div>
    </div>
   </article>

   {/* 10. CONTACT — Style 09 + 06 (LEFT side) */}
   <article ref={contactRef} className="fp-card fp-left fp-s-contact" aria-label="Contact">
    <div className="fp-surface">
     <div className="fp-bg" aria-hidden="true"/>
     <div className="fp-content">
      <div className="fp-kicker">DIRECT CHANNELS</div>
      <h2 className="fp-title">LET&apos;S TALK</h2>
      <div className="fp-mag-list">
       <MagneticContactBtn kind="instagram" info={SITE_CONTACTS.instagram} reduced={reduced}/>
       <MagneticContactBtn kind="whatsapp" info={SITE_CONTACTS.whatsapp} reduced={reduced}/>
       <MagneticContactBtn kind="gmail" info={SITE_CONTACTS.gmail} reduced={reduced}/>
      </div>
     </div>
    </div>
   </article>

   {/* 11. CENTERED REGISTRATION FORM MODAL (soft scrim + 2-column glass panel) */}
   <div ref={regWrapRef} className="reg-scrim-wrap" aria-label="Project Registration">
    <div className="reg-scrim" aria-hidden="true"/>
    <RegisterForm key={formKey} modalRef={regModalRef} onSuccess={onFormSuccess} onBackToStart={onBackToStart}/>
   </div>

   <div className="sr-only">
    <h2>About KRAVE NET</h2>
    <p>{ABOUT_COPY.lead} {ABOUT_COPY.mission}</p>
    <ul>{ABOUT_COPY.buildChips.map(c=><li key={c.label}>{c.label}</li>)}</ul>
    <ul>{ABOUT_COPY.howWeWork.map(w=><li key={w.title}>{w.title}: {w.desc}</li>)}</ul>
    <p>{ABOUT_COPY.closing}</p>
    <h2>Development Process</h2>
    <ol>{PROCESS_STEPS.map(s=><li key={s.num}>{s.num} {s.title}: {s.desc}</li>)}</ol>
    <h2>Our Efficiency</h2>
    <ul>{EFFICIENCY_PILLARS.map(p=><li key={p.id}>{p.title}: {p.desc}</li>)}</ul>
    <h2>Contact</h2>
    <p>Instagram: {SITE_CONTACTS.instagram.handle}. WhatsApp: {SITE_CONTACTS.whatsapp.handle}. Email: {SITE_CONTACTS.gmail.handle}.</p>
   </div>
  </div>
 );
}
