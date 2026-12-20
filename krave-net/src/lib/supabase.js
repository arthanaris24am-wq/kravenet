// Zero-dependency Supabase PostgREST + Auth client.
// Supports both modern opaque keys (`sb_publishable_...`) and legacy JWT `anon` keys (`eyJ...`).

const SUPABASE_URL=(import.meta.env.VITE_SUPABASE_URL||'').trim().replace(/\/+$/,'');
const SUPABASE_KEY=(
 import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY||
 import.meta.env.VITE_SUPABASE_ANON_KEY||
 ''
).trim();
const TABLE='project_requests';
const SESSION_KEY='kravenet_admin_session';

export function isSupabaseConfigured(){
 return Boolean(SUPABASE_URL&&SUPABASE_KEY);
}

function baseHeaders(accessToken='',extra={}){
 const headers={apikey:SUPABASE_KEY,...extra};
 if(accessToken){
  headers.Authorization=`Bearer ${accessToken}`;
 }else if(SUPABASE_KEY.startsWith('eyJ')){
  // Legacy JWT anon keys require Authorization: Bearer <jwt>.
  // Modern sb_publishable_* keys are NOT JWTs and must ONLY be sent in `apikey`.
  headers.Authorization=`Bearer ${SUPABASE_KEY}`;
 }
 return headers;
}

async function parseErrorMessage(res,fallback){
 try{
  const json=await res.json();
  return json.error_description||json.msg||json.message||json.error||fallback;
 }catch{
  const txt=await res.text().catch(()=>'');
  return txt||fallback;
 }
}

// Public project registration form insert (anon INSERT-only RLS)
export async function submitProjectRequest(data){
 if(!isSupabaseConfigured()){
  throw new Error('Supabase environment variables are not configured.');
 }
 const payload={
  full_name:data.name.trim(),
  phone:data.phone.trim(),
  email:data.email.trim().toLowerCase(),
  company:data.company.trim()||null,
  services:data.services,
  budget:data.budget||'not-sure',
  contact_method:data.contactMethod||'WhatsApp',
  details:data.details.trim()
 };
 const res=await fetch(`${SUPABASE_URL}/rest/v1/${TABLE}`,{
  method:'POST',
  headers:baseHeaders('',{'Content-Type':'application/json',Prefer:'return=minimal'}),
  body:JSON.stringify(payload)
 });
 if(!res.ok){
  throw new Error(await parseErrorMessage(res,`Supabase insert failed (HTTP ${res.status})`));
 }
}

// ---- Admin Auth & Enquiry Management (session stored in sessionStorage only) ----

export function getStoredAdminSession(){
 try{
  const raw=sessionStorage.getItem(SESSION_KEY);
  if(!raw)return null;
  const s=JSON.parse(raw);
  if(!s?.accessToken||!s?.expiresAt||Date.now()>=s.expiresAt-15000){
   sessionStorage.removeItem(SESSION_KEY);
   return null;
  }
  return s;
 }catch{
  return null;
 }
}

function saveAdminSession(session){
 try{sessionStorage.setItem(SESSION_KEY,JSON.stringify(session));}catch{}
}

function clearAdminSession(){
 try{sessionStorage.removeItem(SESSION_KEY);}catch{}
}

async function verifyIsAdmin(accessToken,userId){
 const url=`${SUPABASE_URL}/rest/v1/admin_users?select=user_id,email&user_id=eq.${encodeURIComponent(userId)}&limit=1`;
 const res=await fetch(url,{headers:baseHeaders(accessToken)});
 if(!res.ok){
  throw new Error(await parseErrorMessage(res,`Admin check failed (HTTP ${res.status})`));
 }
 const rows=await res.json();
 return Array.isArray(rows)&&rows.length>0;
}

export async function adminSignIn(email,password){
 if(!isSupabaseConfigured()){
  throw new Error('Supabase is not configured in .env.local.');
 }
 const res=await fetch(`${SUPABASE_URL}/auth/v1/token?grant_type=password`,{
  method:'POST',
  headers:baseHeaders('',{'Content-Type':'application/json'}),
  body:JSON.stringify({email:email.trim(),password})
 });
 if(!res.ok){
  throw new Error(await parseErrorMessage(res,'Invalid email or password.'));
 }
 const data=await res.json();
 const accessToken=data?.access_token;
 const user=data?.user;
 if(!accessToken||!user?.id){
  throw new Error('Supabase returned an incomplete session.');
 }
 let allowed=false;
 try{
  allowed=await verifyIsAdmin(accessToken,user.id);
 }catch(err){
  await adminSignOut(accessToken);
  throw err;
 }
 if(!allowed){
  await adminSignOut(accessToken);
  throw new Error('This account is not listed in public.admin_users.');
 }
 const session={
  accessToken,
  expiresAt:Date.now()+(Number(data.expires_in)||3600)*1000,
  email:user.email||email.trim(),
  userId:user.id
 };
 saveAdminSession(session);
 return session;
}

export async function adminSignOut(accessToken=''){
 clearAdminSession();
 if(!isSupabaseConfigured()||!accessToken)return;
 try{
  await fetch(`${SUPABASE_URL}/auth/v1/logout`,{
   method:'POST',
   headers:baseHeaders(accessToken)
  });
 }catch{}
}

function makeAuthError(res,msg){
 const err=new Error(msg);
 err.status=res.status;
 return err;
}

export async function adminListRequests(accessToken){
 const url=`${SUPABASE_URL}/rest/v1/${TABLE}?select=*&order=created_at.desc`;
 const res=await fetch(url,{headers:baseHeaders(accessToken)});
 if(!res.ok){
  throw makeAuthError(res,await parseErrorMessage(res,`Failed to load requests (HTTP ${res.status})`));
 }
 return await res.json();
}

export async function adminUpdateRequest(accessToken,id,patch){
 const url=`${SUPABASE_URL}/rest/v1/${TABLE}?id=eq.${encodeURIComponent(id)}`;
 const res=await fetch(url,{
  method:'PATCH',
  headers:baseHeaders(accessToken,{'Content-Type':'application/json',Prefer:'return=representation'}),
  body:JSON.stringify(patch)
 });
 if(!res.ok){
  throw makeAuthError(res,await parseErrorMessage(res,`Failed to update request (HTTP ${res.status})`));
 }
 const rows=await res.json();
 return Array.isArray(rows)&&rows[0]?rows[0]:null;
}

export async function adminDeleteRequest(accessToken,id){
 const url=`${SUPABASE_URL}/rest/v1/${TABLE}?id=eq.${encodeURIComponent(id)}`;
 const res=await fetch(url,{
  method:'DELETE',
  headers:baseHeaders(accessToken)
 });
 if(!res.ok){
  throw makeAuthError(res,await parseErrorMessage(res,`Failed to delete request (HTTP ${res.status})`));
 }
}
