import {useCallback,useEffect,useMemo,useState} from 'react';
import {
 isSupabaseConfigured,
 getStoredAdminSession,
 adminSignIn,
 adminSignOut,
 adminListRequests,
 adminUpdateRequest,
 adminDeleteRequest
} from '../lib/supabase.js';

const STATUS_OPTS=['new','contacted','in-progress','closed','spam'];

function formatDate(iso){
 try{
  return new Date(iso).toLocaleString(undefined,{
   day:'2-digit',month:'short',year:'numeric',hour:'2-digit',minute:'2-digit'
  });
 }catch{
  return iso||'';
 }
}

function waCleanLink(phone,name){
 const digits=String(phone||'').replace(/\D/g,'');
 if(!digits)return null;
 return `https://wa.me/${digits}?text=${encodeURIComponent(`Hello ${name||''}, thank you for contacting KRAVE NET regarding your project enquiry.`)}`;
}

function csvCell(v){
 const s=Array.isArray(v)?v.join('; '):String(v??'');
 return `"${s.replace(/"/g,'""')}"`;
}

export function AdminShieldIcon({size=16}){
 return(
  <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
   <path d="M12 3l7 3v5c0 5-3.4 8.9-7 10-3.6-1.1-7-5-7-10V6l7-3z"/>
   <rect x="9.5" y="10.5" width="5" height="4.2" rx="1"/>
   <path d="M10.5 10.5V9.2a1.5 1.5 0 0 1 3 0v1.3"/>
  </svg>
 );
}

function AdminRow({row,onSave,onDelete}){
 const [status,setStatus]=useState(row.status||'new');
 const [notes,setNotes]=useState(row.notes||'');
 const [saving,setSaving]=useState(false);
 const [confirmDel,setConfirmDel]=useState(false);
 const [savedMsg,setSavedMsg]=useState('');

 useEffect(()=>{
  setStatus(row.status||'new');
  setNotes(row.notes||'');
 },[row.id,row.status,row.notes]);

 const dirty=status!==(row.status||'new')||notes!==(row.notes||'');
 const waHref=waCleanLink(row.phone,row.full_name);

 const save=async()=>{
  setSaving(true);setSavedMsg('');
  try{
   await onSave(row.id,{status,notes:notes.trim()||null});
   setSavedMsg('Saved');
   setTimeout(()=>setSavedMsg(''),1600);
  }finally{
   setSaving(false);
  }
 };

 return(
  <article className={`adm-row adm-st-${row.status||'new'}`}>
   <div className="adm-row-top">
    <div className="adm-row-id">
     <h3>{row.full_name}</h3>
     {row.company&&<span className="adm-company">{row.company}</span>}
     <span className="adm-date">{formatDate(row.created_at)}</span>
    </div>
    <span className={`adm-badge adm-b-${row.status||'new'}`}>{row.status||'new'}</span>
   </div>

   <div className="adm-meta">
    <a href={`mailto:${row.email}`} className="adm-link">{row.email}</a>
    <span className="adm-sep">·</span>
    {waHref?(
     <a href={waHref} target="_blank" rel="noopener noreferrer" className="adm-link">{row.phone} (WhatsApp)</a>
    ):(
     <span>{row.phone}</span>
    )}
    <span className="adm-sep">·</span>
    <span>Budget: <strong>{row.budget||'not-sure'}</strong></span>
    <span className="adm-sep">·</span>
    <span>Via: <strong>{row.contact_method||'WhatsApp'}</strong></span>
   </div>

   <div className="adm-chips">
    {(row.services||[]).map(s=><span key={s} className="adm-chip">{s}</span>)}
   </div>

   <p className="adm-details">{row.details}</p>

   <div className="adm-controls">
    <div className="adm-ctrl-group">
     <label htmlFor={`st-${row.id}`}>Status</label>
     <select id={`st-${row.id}`} value={status} onChange={e=>setStatus(e.target.value)}>
      {STATUS_OPTS.map(o=><option key={o} value={o}>{o}</option>)}
     </select>
    </div>
    <div className="adm-ctrl-group adm-ctrl-notes">
     <label htmlFor={`nt-${row.id}`}>Internal Notes</label>
     <input id={`nt-${row.id}`} type="text" value={notes} onChange={e=>setNotes(e.target.value)} placeholder="Add follow-up note..."/>
    </div>
    <div className="adm-ctrl-btns">
     <button type="button" className="adm-btn adm-btn-pri" disabled={!dirty||saving} onClick={save}>
      {saving?'Saving...':(savedMsg||'Save')}
     </button>
     {confirmDel?(
      <>
       <button type="button" className="adm-btn adm-btn-danger" onClick={()=>onDelete(row.id)}>Confirm</button>
       <button type="button" className="adm-btn" onClick={()=>setConfirmDel(false)}>Cancel</button>
      </>
     ):(
      <button type="button" className="adm-btn adm-btn-ghost-del" onClick={()=>setConfirmDel(true)}>Delete</button>
     )}
    </div>
   </div>
  </article>
 );
}

export default function AdminModal({open,onClose}){
 const [session,setSession]=useState(()=>getStoredAdminSession());
 const [email,setEmail]=useState('');
 const [password,setPassword]=useState('');
 const [showPw,setShowPw]=useState(false);
 const [authErr,setAuthErr]=useState('');
 const [busy,setBusy]=useState(false);

 const [rows,setRows]=useState([]);
 const [loadingRows,setLoadingRows]=useState(false);
 const [dataErr,setDataErr]=useState('');
 const [filter,setFilter]=useState('all');
 const [search,setSearch]=useState('');

 // Guard global scroll/gesture listeners while modal is open
 useEffect(()=>{
  if(typeof window!=='undefined')window.__adminOpen=Boolean(open);
  if(!open)return;
  const onKey=e=>{if(e.key==='Escape')onClose?.();};
  window.addEventListener('keydown',onKey);
  return()=>{
   if(typeof window!=='undefined')window.__adminOpen=false;
   window.removeEventListener('keydown',onKey);
  };
 },[open,onClose]);

 const handleAuthExpiry=useCallback(err=>{
  if(err?.status===401){
   adminSignOut(session?.accessToken);
   setSession(null);
   setRows([]);
   setAuthErr('Your session expired. Please sign in again.');
   return true;
  }
  return false;
 },[session]);

 const fetchRows=useCallback(async(tok)=>{
  const token=tok||session?.accessToken;
  if(!token)return;
  setLoadingRows(true);setDataErr('');
  try{
   const list=await adminListRequests(token);
   setRows(Array.isArray(list)?list:[]);
  }catch(err){
   if(!handleAuthExpiry(err))setDataErr(err?.message||'Could not load enquiries.');
  }finally{
   setLoadingRows(false);
  }
 },[session,handleAuthExpiry]);

 useEffect(()=>{
  if(open&&session?.accessToken)fetchRows(session.accessToken);
 },[open,session?.accessToken,fetchRows]);

 const onLogin=async e=>{
  e.preventDefault();
  setAuthErr('');
  if(!email.trim()||!password){setAuthErr('Enter both email and password.');return;}
  setBusy(true);
  try{
   const next=await adminSignIn(email,password);
   setSession(next);
   setPassword('');
   await fetchRows(next.accessToken);
  }catch(err){
   setAuthErr(err?.message||'Login failed.');
  }finally{
   setBusy(false);
  }
 };

 const onLogout=async()=>{
  await adminSignOut(session?.accessToken);
  setSession(null);
  setRows([]);
  setAuthErr('');
  setDataErr('');
 };

 const onSaveRow=async(id,patch)=>{
  if(!session?.accessToken)return;
  setDataErr('');
  try{
   const updated=await adminUpdateRequest(session.accessToken,id,patch);
   if(updated)setRows(prev=>prev.map(r=>r.id===id?updated:r));
  }catch(err){
   if(!handleAuthExpiry(err))setDataErr(err?.message||'Failed to save update.');
  }
 };

 const onDeleteRow=async id=>{
  if(!session?.accessToken)return;
  setDataErr('');
  try{
   await adminDeleteRequest(session.accessToken,id);
   setRows(prev=>prev.filter(r=>r.id!==id));
  }catch(err){
   if(!handleAuthExpiry(err))setDataErr(err?.message||'Failed to delete enquiry.');
  }
 };

 const counts=useMemo(()=>{
  const c={all:rows.length,new:0,contacted:0,'in-progress':0,closed:0,spam:0};
  for(const r of rows)if(c[r.status]!==undefined)c[r.status]++;
  return c;
 },[rows]);

 const visibleRows=useMemo(()=>{
  const q=search.trim().toLowerCase();
  return rows.filter(r=>{
   if(filter!=='all'&&r.status!==filter)return false;
   if(!q)return true;
   const hay=[r.full_name,r.email,r.phone,r.company,r.details,(r.services||[]).join(' ')].join(' ').toLowerCase();
   return hay.includes(q);
  });
 },[rows,filter,search]);

 const exportCsv=()=>{
  const cols=['created_at','status','full_name','phone','email','company','services','budget','contact_method','details','notes'];
  const lines=[cols.join(',')];
  for(const r of visibleRows)lines.push(cols.map(k=>csvCell(r[k])).join(','));
  const blob=new Blob([lines.join('\n')],{type:'text/csv;charset=utf-8;'});
  const url=URL.createObjectURL(blob);
  const a=document.createElement('a');
  a.href=url;a.download=`kravenet-enquiries-${new Date().toISOString().slice(0,10)}.csv`;
  a.click();
  URL.revokeObjectURL(url);
 };

 if(!open)return null;
 const configured=isSupabaseConfigured();

 return(
  <div className="adm-overlay" role="dialog" aria-modal="true" aria-label={session?'Admin Enquiries Dashboard':'Admin Login'}>
   <div className="adm-backdrop" onClick={onClose}/>
   <div className={`adm-shell${session?' is-dash':''}`}>
    <header className="adm-head">
     <div className="adm-brand">
      <span className="adm-brand-ico"><AdminShieldIcon size={18}/></span>
      <div>
       <span className="adm-kicker">KRAVE NET // ADMIN</span>
       <h2>{session?'Project Enquiries':'Admin Sign In'}</h2>
      </div>
     </div>
     <div className="adm-head-actions">
      {session&&(
       <>
        <span className="adm-user-email">{session.email}</span>
        <button type="button" className="adm-btn" onClick={()=>fetchRows()} disabled={loadingRows}>
         {loadingRows?'Refreshing...':'Refresh'}
        </button>
        <button type="button" className="adm-btn" onClick={exportCsv} disabled={!visibleRows.length}>Export CSV</button>
        <button type="button" className="adm-btn" onClick={onLogout}>Sign Out</button>
       </>
      )}
      <button type="button" className="adm-close" aria-label="Close admin panel" onClick={onClose}>×</button>
     </div>
    </header>

    {!configured?(
     <div className="adm-body adm-center-msg">
      <p>Supabase is not configured. Add <code>VITE_SUPABASE_URL</code> and <code>VITE_SUPABASE_PUBLISHABLE_KEY</code> to <code>krave-net/.env.local</code> and restart Vite.</p>
     </div>
    ):!session?(
     <form className="adm-login" onSubmit={onLogin}>
      <p className="adm-login-sub">Authorized studio administrators only. Verified directly through Supabase Auth &amp; <code>public.admin_users</code>.</p>
      <div className="adm-field">
       <label htmlFor="adm-email">ADMIN EMAIL</label>
       <input id="adm-email" type="email" autoComplete="username" required value={email} onChange={e=>setEmail(e.target.value)} placeholder="name@domain.com"/>
      </div>
      <div className="adm-field">
       <label htmlFor="adm-pw">PASSWORD</label>
       <div className="adm-pw-wrap">
        <input id="adm-pw" type={showPw?'text':'password'} autoComplete="current-password" required value={password} onChange={e=>setPassword(e.target.value)} placeholder="Enter password"/>
        <button type="button" className="adm-pw-toggle" onClick={()=>setShowPw(v=>!v)} aria-label={showPw?'Hide password':'Show password'}>
         {showPw?'Hide':'Show'}
        </button>
       </div>
      </div>
      {authErr&&<p className="adm-err" role="alert">{authErr}</p>}
      <button type="submit" className="adm-submit" disabled={busy}>
       {busy?'SIGNING IN...':'SIGN IN →'}
      </button>
     </form>
    ):(
     <div className="adm-body">
      <div className="adm-toolbar">
       <div className="adm-filters" role="tablist" aria-label="Filter by status">
        {['all',...STATUS_OPTS].map(st=>(
         <button key={st} type="button" className={`adm-pill${filter===st?' is-on':''}`} onClick={()=>setFilter(st)}>
          {st} <span>{counts[st]??0}</span>
         </button>
        ))}
       </div>
       <input className="adm-search" type="search" value={search} onChange={e=>setSearch(e.target.value)} placeholder="Search name, email, service..."/>
      </div>

      {dataErr&&<p className="adm-err adm-data-err" role="alert">{dataErr}</p>}

      {loadingRows&&rows.length===0?(
       <div className="adm-center-msg"><p>Loading project enquiries...</p></div>
      ):visibleRows.length===0?(
       <div className="adm-center-msg"><p>{rows.length===0?'No project enquiries yet.':'No enquiries match this filter.'}</p></div>
      ):(
       <div className="adm-list">
        {visibleRows.map(r=>(
         <AdminRow key={r.id} row={r} onSave={onSaveRow} onDelete={onDeleteRow}/>
        ))}
       </div>
      )}
     </div>
    )}
   </div>
  </div>
 );
}
