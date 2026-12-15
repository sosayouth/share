// Admin dashboard diagnostic only. No room operations or shared-key database access.
const digest=async x=>new Uint8Array(await crypto.subtle.digest('SHA-256',new TextEncoder().encode(x)));
async function equalSecret(a,b){
 if(typeof a!=='string'||typeof b!=='string'||a.length<32||b.length<32||a.length>4096||b.length>4096)return false;
 const x=await digest(a),y=await digest(b);let diff=0;for(let i=0;i<x.length;i++)diff|=x[i]^y[i];return diff===0;
}
export function adminDiagnostic({mode='disabled',adminKey,probe,configStatus='DB_URL_INVALID',now=Date.now}={}){
 let running=false,lastAttempt=-Infinity;
 return async req=>{
  const reply=(status,body)=>Response.json({...body,mediaRelay:false},{status,headers:{'Cache-Control':'no-store','X-Content-Type-Options':'nosniff'}});
  if(req.method!=='POST')return reply(405,{error:'POST only'});
  // Exact legacy project service-role bearer. Do not trust decoded JWT claims, Origin, or a public key.
  // The gateway also verifies JWT. Never forward this credential or log request headers.
  const bearer=/^Bearer ([^\s]+)$/i.exec(req.headers.get('Authorization')||'')?.[1];
  if(!await equalSecret(bearer,adminKey))return reply(403,{error:'Administrator diagnostic only'});
  if(mode!=='diagnostic')return reply(503,{error:'Diagnostic mode disabled',stage:'MODE'});
  if(typeof probe!=='function')return reply(503,{error:'Scoped DB configuration unavailable',stage:configStatus==='DRIVER_INIT'?'DRIVER_INIT':'DB_URL_INVALID'});
  // Dashboard default body is deliberately ignored. No user-controlled query or SQL arguments.
  // Best-effort per-isolate cooldown, not an account-wide quota cap.
  if(running||now()-lastAttempt<10000)return reply(429,{error:'Diagnostic cooldown'});
  running=true;lastAttempt=now();
  try{const result=await probe();if(result?.ready!==true||result.scope!=='share_signal_executor')return reply(503,{error:'Scoped role check failed',stage:'ROLE'});
   return reply(200,{ready:true,scope:'share_signal_executor',mode:'diagnostic'});
  }catch(e){
   const c=typeof e?.code==='string'?e.code:'';
   const stage=c==='28P01'||c==='28000'?'DB_AUTH':c==='42501'?'DB_PERMISSION':c==='CONNECT_TIMEOUT'||c==='ETIMEDOUT'?'DB_TIMEOUT':c.startsWith('CERT_')||c==='UNABLE_TO_VERIFY_LEAF_SIGNATURE'||c==='SELF_SIGNED_CERT_IN_CHAIN'?'DB_TLS':e?.message==='SHARE database role validation failed'?'ROLE':'DB_CONNECTION';
   return reply(503,{error:'Scoped database diagnostic failed',stage});
  }finally{running=false;}
 };
}
