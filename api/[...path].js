const { neon } = require('@neondatabase/serverless');
const crypto = require('node:crypto');
const MODULES = new Set(['projects','clients','tasks','finance','procurement','staff','documents']);
const ROLES = new Set(['director','administrator','project_manager','architect','engineer','quantity_surveyor','accountant','procurement','hr','staff']);
const COOKIE='alibu_session', SESSION_SECONDS=60*60*12;
let sql;
function db(){if(!process.env.DATABASE_URL)throw new Error('DATABASE_URL is not configured');if(!sql)sql=neon(process.env.DATABASE_URL);return sql}
function json(res,status,payload){res.statusCode=status;res.setHeader('Content-Type','application/json; charset=utf-8');res.setHeader('Cache-Control','no-store');res.end(JSON.stringify(payload))}
function timingSafeText(a,b){const x=Buffer.from(String(a||'')),y=Buffer.from(String(b||''));return x.length===y.length&&crypto.timingSafeEqual(x,y)}
function cookies(req){return Object.fromEntries(String(req.headers.cookie||'').split(';').map(x=>x.trim()).filter(Boolean).map(x=>{const i=x.indexOf('=');return [x.slice(0,i),decodeURIComponent(x.slice(i+1))]}))}
function sign(uid){const p=Buffer.from(JSON.stringify({sub:uid,exp:Math.floor(Date.now()/1000)+SESSION_SECONDS})).toString('base64url');return p+'.'+crypto.createHmac('sha256',process.env.SESSION_SECRET).update(p).digest('base64url')}
function verify(t){try{if(!process.env.SESSION_SECRET||process.env.SESSION_SECRET.length<32)return null;const [p,s]=t.split('.');const e=crypto.createHmac('sha256',process.env.SESSION_SECRET).update(p).digest(),a=Buffer.from(s,'base64url');if(a.length!==e.length||!crypto.timingSafeEqual(a,e))return null;const d=JSON.parse(Buffer.from(p,'base64url').toString());return d.sub&&d.exp>=Math.floor(Date.now()/1000)?d:null}catch{return null}}
function cookie(v,age){const secure=process.env.NODE_ENV==='production'?'; Secure':'';return COOKIE+'='+encodeURIComponent(v)+'; Path=/; HttpOnly; SameSite=Lax; Max-Age='+age+secure}
async function body(req){if(req.body&&typeof req.body==='object')return req.body;let s='';for await(const c of req){s+=c;if(s.length>1048576)throw Error('Request too large')}return s?JSON.parse(s):{}}
function sameOrigin(req){const o=req.headers.origin;if(!o)return true;try{return new URL(o).host===req.headers.host}catch{return false}}
async function authUser(req){const d=verify(cookies(req)[COOKIE]||'');if(!d)return null;const r=await db()`SELECT id,full_name,email,role,active FROM app_users WHERE id=${d.sub} LIMIT 1`;return r[0]&&r[0].active?r[0]:null}
function admin(u){return ['director','administrator'].includes(u.role)}
function can(u,m){if(m==='finance')return ['director','administrator','accountant'].includes(u.role);if(m==='staff')return ['director','administrator','hr'].includes(u.role);return true}
function hash(p){const s=crypto.randomBytes(16),h=crypto.scryptSync(p,s,64,{N:16384,r:8,p:1,maxmem:64*1024*1024});return 'scrypt$'+s.toString('base64url')+'$'+h.toString('base64url')}
function passwordOk(p,v){try{const [scheme,salt,h]=v.split('$');if(scheme!=='scrypt')return false;const e=Buffer.from(h,'base64url'),a=crypto.scryptSync(p,Buffer.from(salt,'base64url'),e.length,{N:16384,r:8,p:1,maxmem:64*1024*1024});return a.length===e.length&&crypto.timingSafeEqual(a,e)}catch{return false}}
function validPassword(p){return typeof p==='string'&&p.length>=12&&p.length<=200&&/[a-z]/.test(p)&&/[A-Z]/.test(p)&&/[0-9]/.test(p)}
const email=e=>String(e||'').trim().toLowerCase().slice(0,254);
async function audit(u,a,t,id,details={}){await db()`INSERT INTO audit_logs(actor_id,action,table_name,record_id,details) VALUES (${u.id},${a},${t},${id||null},${JSON.stringify(details)}::jsonb)`}
module.exports=async function handler(req,res){
 try{
  const parts=new URL(req.url,'https://alibu.invalid').pathname.split('/').filter(Boolean).slice(1).join('/').split('__').filter(Boolean),method=req.method||'GET';
  res.setHeader('X-Content-Type-Options','nosniff');res.setHeader('Referrer-Policy','strict-origin-when-cross-origin');res.setHeader('X-Frame-Options','DENY');
  if(!sameOrigin(req)&&['POST','PUT','PATCH','DELETE'].includes(method))return json(res,403,{error:'Cross-origin request rejected'});
  if(method==='GET'&&parts[0]==='health')return json(res,200,{ok:true,service:'alibu-business-hub-api'});
  if(parts[0]==='auth'&&parts[1]==='status'&&method==='GET'){const r=await db()`SELECT count(*)::int AS total FROM app_users`;return json(res,200,{initialized:Number(r[0].total)>0})}
  if(parts[0]==='auth'&&parts[1]==='bootstrap'&&method==='POST'){
   if(!process.env.SESSION_SECRET||process.env.SESSION_SECRET.length<32)return json(res,500,{error:'SESSION_SECRET must be configured with at least 32 characters'});
   const b=await body(req),c=await db()`SELECT count(*)::int AS total FROM app_users`;if(Number(c[0].total)>0)return json(res,409,{error:'Initial Director account has already been created'});
   if(!process.env.ALIBU_BOOTSTRAP_SECRET||!timingSafeText(b.secret,process.env.ALIBU_BOOTSTRAP_SECRET))return json(res,403,{error:'Invalid setup secret'});
   const e=email(b.email);if(!b.name||!e.includes('@')||!validPassword(b.password))return json(res,400,{error:'Provide your name, valid email and a password of at least 12 characters with uppercase, lowercase and a number.'});
   const r=await db()`INSERT INTO app_users(full_name,email,password_hash,role) VALUES (${String(b.name).trim().slice(0,120)},${e},${hash(b.password)},'director') RETURNING id`;res.setHeader('Set-Cookie',cookie(sign(r[0].id),SESSION_SECONDS));return json(res,201,{ok:true});
  }
  if(parts[0]==='auth'&&parts[1]==='login'&&method==='POST'){
   if(!process.env.SESSION_SECRET||process.env.SESSION_SECRET.length<32)return json(res,500,{error:'SESSION_SECRET is not configured'});
   const b=await body(req),e=email(b.email);if(!e||typeof b.password!=='string')return json(res,400,{error:'Email and password are required'});
   const attempts=await db()`SELECT count(*)::int AS total FROM login_attempts WHERE email=${e} AND attempted_at>now()-interval '15 minutes'`;if(Number(attempts[0].total)>=8)return json(res,429,{error:'Too many failed attempts. Try again in 15 minutes.'});
   const r=await db()`SELECT id,full_name,email,password_hash,role,active FROM app_users WHERE lower(email)=${e} LIMIT 1`,u=r[0];if(!u||!u.active||!passwordOk(b.password,u.password_hash)){await db()`INSERT INTO login_attempts(email) VALUES (${e})`;return json(res,401,{error:'Email or password is incorrect'})}
   await db()`DELETE FROM login_attempts WHERE email=${e}`;res.setHeader('Set-Cookie',cookie(sign(u.id),SESSION_SECONDS));return json(res,200,{ok:true});
  }
  if(parts[0]==='auth'&&parts[1]==='logout'&&method==='POST'){res.setHeader('Set-Cookie',cookie('',0));return json(res,200,{ok:true})}
  const u=await authUser(req);
  if(parts[0]==='auth'&&parts[1]==='me'&&method==='GET'){if(!u)return json(res,401,{error:'Not signed in'});return json(res,200,{user:u})}
  if(!u)return json(res,401,{error:'Sign in required'});
  if(parts[0]==='users'){
   if(!admin(u))return json(res,403,{error:'Only Directors and Administrators can manage staff accounts'});
   if(parts.length===1&&method==='GET'){const r=await db()`SELECT id,full_name,email,role,active,created_at FROM app_users ORDER BY full_name`;return json(res,200,{users:r})}
   if(parts.length===1&&method==='POST'){const b=await body(req),e=email(b.email),role=String(b.role||'staff');if(!b.full_name||!e.includes('@')||!ROLES.has(role)||role==='director'||!validPassword(b.password))return json(res,400,{error:'Check name, email, role and password requirements'});const r=await db()`INSERT INTO app_users(full_name,email,password_hash,role) VALUES (${String(b.full_name).trim().slice(0,120)},${e},${hash(b.password)},${role}) RETURNING id,full_name,email,role,active,created_at`;await audit(u,'create','app_users',r[0].id,{email:e,role});return json(res,201,{user:r[0]})}
   if(parts.length===2&&method==='PATCH'){const b=await body(req),id=parts[1];if(id===u.id&&b.active===false)return json(res,400,{error:'Cannot disable your own account'});if(b.role&&!ROLES.has(b.role))return json(res,400,{error:'Invalid role'});if(b.role==='director'&&u.role!=='director')return json(res,403,{error:'Only a Director may assign the Director role'});const target=await db()`SELECT id,role FROM app_users WHERE id=${id} LIMIT 1`;if(!target.length)return json(res,404,{error:'Staff account not found'});if(target[0].role==='director'&&u.role!=='director')return json(res,403,{error:'Only a Director may modify another Director'});if(target[0].role==='director'&&b.active===false){const n=await db()`SELECT count(*)::int AS total FROM app_users WHERE role='director' AND active=true`;if(Number(n[0].total)<=1)return json(res,400,{error:'Cannot disable the last active Director'})}const r=await db()`UPDATE app_users SET full_name=COALESCE(${b.full_name?String(b.full_name).trim().slice(0,120):null},full_name),role=COALESCE(${b.role||null},role),active=COALESCE(${typeof b.active==='boolean'?b.active:null},active) WHERE id=${id} RETURNING id,full_name,email,role,active,created_at`;await audit(u,'update','app_users',id,{role:b.role,active:b.active});return json(res,200,{user:r[0]})}
   if(parts.length===3&&parts[2]==='password'&&method==='PUT'){const b=await body(req);if(!validPassword(b.password))return json(res,400,{error:'Password must be 12+ characters with uppercase, lowercase and a number'});const r=await db()`UPDATE app_users SET password_hash=${hash(b.password)} WHERE id=${parts[1]} RETURNING id`;if(!r.length)return json(res,404,{error:'Staff account not found'});await audit(u,'password_reset','app_users',parts[1]);return json(res,200,{ok:true})}
  }
  if(parts[0]==='records'&&parts.length>=2){const m=parts[1];if(!MODULES.has(m))return json(res,404,{error:'Unknown module'});if(!can(u,m))return json(res,403,{error:'Not authorised for this module'});
   if(parts.length===2&&method==='GET'){const r=await db()`SELECT id,data,created_at,updated_at FROM business_records WHERE module=${m} ORDER BY created_at DESC`;return json(res,200,{records:r.map(x=>({...x.data,id:x.id,created_at:x.created_at,updated_at:x.updated_at}))})}
   if(parts.length===2&&method==='POST'){const b=await body(req);if(!b||typeof b!=='object'||Array.isArray(b))return json(res,400,{error:'Record must be an object'});if(m==='finance'&&(!(Number(b.amount)>=0)||!['Income','Expense','Invoice','Payment'].includes(b.kind)))return json(res,400,{error:'Enter a valid transaction type and non-negative amount'});const r=await db()`INSERT INTO business_records(module,data,created_by) VALUES (${m},${JSON.stringify(b)}::jsonb,${u.id}) RETURNING id,data,created_at,updated_at`;await audit(u,'create',m,r[0].id);return json(res,201,{record:{...r[0].data,id:r[0].id,created_at:r[0].created_at}})}
   if(parts.length===3&&method==='PUT'){const b=await body(req);if(!b||typeof b!=='object'||Array.isArray(b))return json(res,400,{error:'Record must be an object'});const r=await db()`UPDATE business_records SET data=${JSON.stringify(b)}::jsonb,updated_at=now() WHERE id=${parts[2]} AND module=${m} RETURNING id,data,created_at,updated_at`;if(!r.length)return json(res,404,{error:'Record not found'});await audit(u,'update',m,parts[2]);return json(res,200,{record:{...r[0].data,id:r[0].id,created_at:r[0].created_at,updated_at:r[0].updated_at}})}
   if(parts.length===3&&method==='DELETE'){if(!admin(u))return json(res,403,{error:'Only management can delete records'});const r=await db()`DELETE FROM business_records WHERE id=${parts[2]} AND module=${m} RETURNING id`;if(!r.length)return json(res,404,{error:'Record not found'});await audit(u,'delete',m,parts[2]);return json(res,200,{ok:true})}
  }
  return json(res,404,{error:'Route not found'});
 }catch(e){console.error('ALIBU API error:',e);return json(res,500,{error:'A server error occurred. Check Vercel function logs.'})}
};