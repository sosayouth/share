// SHARE-only SQL path. No shared administrator credentials.
export function validateScopedUrl(value,project){
 if(typeof value!=='string'||! /^[a-z0-9]{20}$/.test(project))throw Error('SHARE DB configuration unavailable');
 let u;try{u=new URL(value);}catch{throw Error('SHARE DB configuration invalid');}
 if(!['postgres:','postgresql:'].includes(u.protocol)||u.username!=='share_signal_executor.'+project||!/^aws-\d+-ap-northeast-2\.pooler\.supabase\.com$/.test(u.hostname)||u.port!=='6543'||u.pathname!=='/postgres'||u.search||u.hash||!u.password)throw Error('SHARE DB connection must use scoped transaction pooler');
 let password;try{password=decodeURIComponent(u.password);}catch{throw Error('SHARE DB configuration invalid');}
 if(password.length<32||password.length>256)throw Error('SHARE DB password outside configured bounds');
 return u.href;
}
export function createScopedAdapter(sql){
 if(typeof sql?.begin!=='function')throw Error('Scoped transaction adapter unavailable');
 async function withRole(fn){
  return sql.begin(async tx=>{
   const [r]=await tx`select current_user::text as actor, session_user::text as login, (select not rolsuper and not rolbypassrls and not rolcreaterole and not rolcreatedb from pg_catalog.pg_roles where rolname=current_user) as limited, pg_catalog.has_function_privilege(current_user,'public.share_signal_v1(text,text,text,text,boolean,jsonb)','EXECUTE') as can_rpc, pg_catalog.has_function_privilege(current_user,'share_private.expire_signal()','EXECUTE') as can_cleanup`;
   if(r?.actor!=='share_signal_executor'||r?.login!=='share_signal_executor'||r.limited!==true||r.can_rpc!==true||r.can_cleanup!==false)throw Error('SHARE database role validation failed');
   return fn(tx);
  });
 }
 return {
  probe:()=>withRole(async()=>({ready:true,scope:'share_signal_executor',mediaRelay:false})),
  rpc:p=>withRole(async tx=>{
   if(!['create','join','answer','poll','close'].includes(p?.p_op))throw Error('Invalid operation');
   const [row]=await tx`select public.share_signal_v1(${p.p_op}::text,${p.p_actor_hash??null}::text,${p.p_code_hash??null}::text,${p.p_new_hash??null}::text,${p.p_host_allowed===true}::boolean,${p.p_message==null?null:JSON.stringify(p.p_message)}::jsonb) as result`;
   if(!row?.result||typeof row.result!=='object')throw Error('Invalid scoped RPC response');return row.result;
  })
 };
}
const hash=async x=>new Uint8Array(await crypto.subtle.digest('SHA-256',new TextEncoder().encode(x)));
async function same(a,b){if(typeof a!=='string'||a.length<32||a.length>256||typeof b!=='string'||b.length<32||b.length>256)return false;const x=await hash(a),y=await hash(b);let z=0;for(let i=0;i<x.length;i++)z|=x[i]^y[i];return z===0;}
export function createProbeHandler({mode='disabled',origin,probeKey,probe}={}){
 return async req=>{
  const allowed=origin==='https://sosayouth.github.io'&&req.headers.get('Origin')===origin;
  const cors=allowed?{'Access-Control-Allow-Origin':origin,Vary:'Origin'}:{};
  const send=(status,d)=>Response.json(d,{status,headers:{...cors,'Cache-Control':'no-store','X-Content-Type-Options':'nosniff'}});
  if(mode!=='diagnostic'||typeof probe!=='function'||typeof probeKey!=='string'||probeKey.length<32||probeKey.length>256)return send(503,{error:'SHARE diagnostic disabled',mediaRelay:false});
  if(!allowed)return send(403,{error:'Origin denied',mediaRelay:false});
  if(req.method==='OPTIONS')return new Response(null,{status:204,headers:{...cors,'Access-Control-Allow-Methods':'POST, OPTIONS','Access-Control-Allow-Headers':'authorization,apikey,x-share-probe-key','Access-Control-Max-Age':'60'}});
  if(req.method!=='POST')return send(405,{error:'POST only',mediaRelay:false});
  if(req.body){await req.body.cancel().catch(()=>{});return send(400,{error:'No request body permitted',mediaRelay:false});}
  if(!await same(req.headers.get('x-share-probe-key'),probeKey))return send(403,{error:'Diagnostic authorization denied',mediaRelay:false});
  try{const r=await probe();if(r?.ready!==true||r.scope!=='share_signal_executor')throw Error('Unexpected scope');return send(200,{ready:true,scope:'share_signal_executor',mediaRelay:false,mode:'diagnostic'});}
  catch{return send(503,{error:'SHARE database diagnostic failed',mediaRelay:false});}
 };
}
