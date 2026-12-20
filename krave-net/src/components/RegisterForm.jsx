import {useState} from 'react';
import {SITE_SERVICES,SITE_CONTACTS,REGISTER_COPY} from '../content/site.js';
import {isSupabaseConfigured,submitProjectRequest} from '../lib/supabase.js';

const EMPTY={
 name:'',phone:'',email:'',company:'',
 services:[],budget:'not-sure',details:'',
 contactMethod:'WhatsApp',website:'' // honeypot
};

function buildWaText(data){
 return[
  'Hello KRAVE NET, I would like to start a project:',
  `Name: ${data.name}`,
  `Phone/WhatsApp: ${data.phone}`,
  `Email: ${data.email}`,
  data.company?`Company: ${data.company}`:null,
  `Services: ${data.services.join(', ')}`,
  `Budget: ${data.budget}`,
  `Preferred Contact: ${data.contactMethod}`,
  `Details: ${data.details}`
 ].filter(Boolean).join('\n');
}

function MiniIco({kind}){
 const p={width:17,height:17,viewBox:'0 0 24 24',fill:'none',stroke:'currentColor',strokeWidth:'1.8',strokeLinecap:'round',strokeLinejoin:'round'};
 if(kind==='instagram')return(<svg {...p}><rect x="3" y="3" width="18" height="18" rx="5"/><circle cx="12" cy="12" r="4"/><circle cx="17.4" cy="6.6" r="1" fill="currentColor" stroke="none"/></svg>);
 if(kind==='whatsapp')return(<svg {...p}><path d="M21 11.5a8.38 8.38 0 0 1-.9 3.8 8.5 8.5 0 0 1-7.6 4.7 8.38 8.38 0 0 1-3.8-.9L3 21l1.9-5.7a8.38 8.38 0 0 1-.9-3.8 8.5 8.5 0 0 1 4.7-7.6 8.38 8.38 0 0 1 3.8-.9h.5a8.48 8.48 0 0 1 8 8v.5z"/></svg>);
 return(<svg {...p}><rect x="3" y="5" width="18" height="14" rx="2"/><polyline points="3 7 12 13 21 7"/></svg>);
}

export default function RegisterForm({onSuccess,onBackToStart,modalRef}){
 const [data,setData]=useState(EMPTY);
 const [errors,setErrors]=useState({});
 const [status,setStatus]=useState('idle'); // idle | loading | success | fallback | error
 const [statusMsg,setStatusMsg]=useState('');
 const [freezeOrigin,setFreezeOrigin]=useState({x:'50%',y:'88%'});

 const update=(k,v)=>{
  setData(prev=>({...prev,[k]:v}));
  if(errors[k])setErrors(prev=>{const n={...prev};delete n[k];return n;});
 };

 const toggleService=svc=>{
  setData(prev=>{
   const has=prev.services.includes(svc);
   const next=has?prev.services.filter(x=>x!==svc):[...prev.services,svc];
   return{...prev,services:next};
  });
  if(errors.services)setErrors(prev=>{const n={...prev};delete n.services;return n;});
 };

 const validate=()=>{
  const e={};
  if(data.name.trim().length<2)e.name='Please enter your full name.';
  if(data.phone.replace(/\D/g,'').length<7)e.phone='Enter a valid phone or WhatsApp number.';
  if(!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(data.email.trim()))e.email='Enter a valid email address.';
  if(data.services.length<1)e.services='Select at least one service.';
  if(data.details.trim().length<10)e.details='Tell us a bit more (at least 10 characters).';
  return e;
 };

 const handleSubmit=async ev=>{
  ev.preventDefault();
  if(data.website)return; // honeypot spam guard
  const btn=ev.currentTarget.querySelector('button[type="submit"]');
  if(btn){
   const fr=ev.currentTarget.getBoundingClientRect(),br=btn.getBoundingClientRect();
   setFreezeOrigin({x:`${Math.round(br.left-fr.left+br.width/2)}px`,y:`${Math.round(br.top-fr.top+br.height/2)}px`});
  }
  const e=validate();
  if(Object.keys(e).length>0){
   setErrors(e);setStatus('error');setStatusMsg('Please check the highlighted fields above.');
   return;
  }

  setErrors({});setStatus('loading');setStatusMsg('Sending request...');
  const endpoint=import.meta.env.VITE_FORM_ENDPOINT||'';
  const waHref=`https://wa.me/${SITE_CONTACTS.whatsapp.number}?text=${encodeURIComponent(buildWaText(data))}`;

  if(isSupabaseConfigured()){
   try{
    await submitProjectRequest(data);
    setStatus('success');setStatusMsg('Thank you. We will get back to you shortly.');
    onSuccess&&onSuccess();
    return;
   }catch(err){
    console.error('[RegisterForm] Supabase submit failed:',err);
    window.open(waHref,'_blank','noopener,noreferrer');
    setStatus('fallback');
    setStatusMsg('Could not save your request right now — we opened WhatsApp with your details prefilled so nothing is lost.');
    return;
   }
  }

  if(!endpoint){
   window.open(waHref,'_blank','noopener,noreferrer');
   setStatus('fallback');
   setStatusMsg('No database or form endpoint configured yet — we opened WhatsApp with your details. You can also email us directly below.');
   return;
  }

  try{
   const res=await fetch(endpoint,{
    method:'POST',
    headers:{'Content-Type':'application/json',Accept:'application/json'},
    body:JSON.stringify({
     subject:`KRAVE NET Project Request — ${data.name}`,
     name:data.name,phone:data.phone,email:data.email,company:data.company,
     services:data.services.join(', '),budget:data.budget,
     contactMethod:data.contactMethod,details:data.details,
     to:SITE_CONTACTS.gmail.handle
    })
   });
   if(!res.ok)throw new Error(`HTTP ${res.status}`);
   setStatus('success');setStatusMsg('Thank you. We will get back to you shortly.');
   onSuccess&&onSuccess();
  }catch{
   window.open(waHref,'_blank','noopener,noreferrer');
   setStatus('fallback');
   setStatusMsg('Could not reach the form service — we opened WhatsApp with your details prefilled so nothing is lost.');
  }
 };

 const mailFallback=`mailto:${SITE_CONTACTS.gmail.handle}?subject=${encodeURIComponent('Project Request — KRAVE NET')}&body=${encodeURIComponent(buildWaText(data))}`;

 return(
  <div ref={modalRef} className={`reg-modal${status==='success'?' is-frozen':''}`} style={{'--fx':freezeOrigin.x,'--fy':freezeOrigin.y}}>
   <div className="reg-bg" aria-hidden="true"/>
   <div className="ig-frost-spread" aria-hidden="true"/>

   <div className="reg-grid">
    {/* Left column (~36%): Editorial heading, promise, 3 compact magnetic contacts & 3-step next list */}
    <aside className="reg-side">
     <span className="ig-mono-tag">{REGISTER_COPY.kicker}</span>
     <h2 className="reg-heading">{REGISTER_COPY.heading}</h2>
     <p className="reg-promise">{REGISTER_COPY.promise}</p>

     <div className="reg-contacts">
      {['instagram','whatsapp','gmail'].map(k=>{
       const info=SITE_CONTACTS[k];
       return(
        <a key={k} href={info.href} target="_blank" rel="noopener noreferrer" className="reg-cbtn">
         <span className="reg-cico" aria-hidden="true"><MiniIco kind={k}/></span>
         <span className="reg-ctxt"><strong>{info.label}</strong><span>{info.handle}</span></span>
         <span className="reg-carr" aria-hidden="true">→</span>
        </a>
       );
      })}
     </div>

     <div className="reg-next">
      <span className="ig-mono-tag">{REGISTER_COPY.stepsTitle}</span>
      <ol>
       {REGISTER_COPY.nextSteps.map(s=>(
        <li key={s.num}>
         <span className="reg-snum">{s.num}</span>
         <div><strong>{s.title}</strong><p>{s.desc}</p></div>
        </li>
       ))}
      </ol>
     </div>

     {onBackToStart&&(
      <button type="button" className="fp-back-btn reg-back-desk" onClick={onBackToStart}>
       ↑ Back to start
      </button>
     )}
    </aside>

    {/* Right column: Full registration form */}
    <div className="reg-main">
     {status==='success'?(
      <div className="ig-form-done" role="status" aria-live="polite">
       <span className="ig-mono-tag">REQUEST RECEIVED</span>
       <h3>Thank you. We will get back to you shortly.</h3>
       <p>We received your details for {data.services.join(', ')}.</p>
       <button type="button" className="ig-btn-ghost" onClick={()=>{setData(EMPTY);setStatus('idle');setStatusMsg('');}}>
        Send another request
       </button>
      </div>
     ):(
      <form className="ig-form" onSubmit={handleSubmit} noValidate>
       <div className="ig-hp" aria-hidden="true">
        <label htmlFor="ig-website">Website</label>
        <input id="ig-website" type="text" tabIndex={-1} autoComplete="off" value={data.website} onChange={e=>update('website',e.target.value)}/>
       </div>

       <div className="ig-grid-2">
        <div className={`ig-field${errors.name?' is-err':''}`}>
         <label htmlFor="ig-name">FULL NAME *</label>
         <input id="ig-name" type="text" required autoComplete="name" value={data.name} onChange={e=>update('name',e.target.value)} placeholder="Your name"/>
         {errors.name&&<span className="ig-err">{errors.name}</span>}
        </div>
        <div className={`ig-field${errors.phone?' is-err':''}`}>
         <label htmlFor="ig-phone">WHATSAPP / PHONE *</label>
         <input id="ig-phone" type="tel" required autoComplete="tel" value={data.phone} onChange={e=>update('phone',e.target.value)} placeholder="+91 ..."/>
         {errors.phone&&<span className="ig-err">{errors.phone}</span>}
        </div>
       </div>

       <div className="ig-grid-2">
        <div className={`ig-field${errors.email?' is-err':''}`}>
         <label htmlFor="ig-email">EMAIL *</label>
         <input id="ig-email" type="email" required autoComplete="email" value={data.email} onChange={e=>update('email',e.target.value)} placeholder="you@company.com"/>
         {errors.email&&<span className="ig-err">{errors.email}</span>}
        </div>
        <div className="ig-field">
         <label htmlFor="ig-company">COMPANY / BUSINESS (OPTIONAL)</label>
         <input id="ig-company" type="text" autoComplete="organization" value={data.company} onChange={e=>update('company',e.target.value)} placeholder="Business name"/>
        </div>
       </div>

       <fieldset className={`ig-field ig-chips-wrap${errors.services?' is-err':''}`}>
        <legend>SERVICES INTERESTED IN *</legend>
        <div className="ig-chips">
         {SITE_SERVICES.map(svc=>{
          const on=data.services.includes(svc);
          return(
           <button key={svc} type="button" className={`ig-chip${on?' is-on':''}`} aria-pressed={on} onClick={()=>toggleService(svc)}>{svc}</button>
          );
         })}
        </div>
        {errors.services&&<span className="ig-err">{errors.services}</span>}
       </fieldset>

       <div className="ig-grid-2">
        <div className="ig-field">
         <label htmlFor="ig-budget">ROUGH BUDGET</label>
         <select id="ig-budget" value={data.budget} onChange={e=>update('budget',e.target.value)}>
          <option value="not-sure">Not sure</option>
          <option value="small">Small</option>
          <option value="medium">Medium</option>
          <option value="large">Large</option>
         </select>
        </div>
        <div className="ig-field">
         <label htmlFor="ig-pref">PREFERRED CONTACT</label>
         <select id="ig-pref" value={data.contactMethod} onChange={e=>update('contactMethod',e.target.value)}>
          <option value="WhatsApp">WhatsApp</option>
          <option value="Email">Email</option>
          <option value="Call">Call</option>
         </select>
        </div>
       </div>

       <div className={`ig-field${errors.details?' is-err':''}`}>
        <label htmlFor="ig-details">PROJECT DETAILS *</label>
        <textarea id="ig-details" rows={3} required value={data.details} onChange={e=>update('details',e.target.value)} placeholder="Briefly describe goals, features or timeline..."/>
        {errors.details&&<span className="ig-err">{errors.details}</span>}
       </div>

       <p className="ig-consent">By submitting, you agree to be contacted by KRAVE NET regarding this enquiry.</p>

       <button type="submit" className="ig-submit" disabled={status==='loading'}>
        {status==='loading'?'SUBMITTING...':'SUBMIT REQUEST →'}
       </button>

       <div className="ig-status" aria-live="polite">
        {statusMsg&&<p className={status==='fallback'||status==='error'?'is-warn':''}>{statusMsg}</p>}
        {(status==='fallback'||status==='error')&&(
         <a href={mailFallback} className="ig-inline-link">Send via Email ({SITE_CONTACTS.gmail.handle}) ↗</a>
        )}
       </div>
      </form>
     )}

     <div className="ig-contact-plain">
      <a href={SITE_CONTACTS.instagram.href} target="_blank" rel="noopener noreferrer">Instagram: {SITE_CONTACTS.instagram.handle}</a>
      <a href={SITE_CONTACTS.whatsapp.href} target="_blank" rel="noopener noreferrer">WhatsApp: {SITE_CONTACTS.whatsapp.handle}</a>
      <a href={SITE_CONTACTS.gmail.href} target="_blank" rel="noopener noreferrer">Gmail: {SITE_CONTACTS.gmail.handle}</a>
     </div>

     {onBackToStart&&(
      <button type="button" className="fp-back-btn reg-back-mob" onClick={onBackToStart}>
       ↑ Back to start
      </button>
     )}
    </div>
   </div>
  </div>
 );
}
