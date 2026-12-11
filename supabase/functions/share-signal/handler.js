// Dedicated project draft. No third-party package, no media relay.
const hex=(x,n)=>typeof x==='string'&&x.length===n&&/^[a-f0-9]+$/.test(x);
const random=n=>Array.from(crypto.getRandomValues(new Uint8Array(n)),b=>b.toString(16).padStart(2,'0')).join('');
const hash=async x=>Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',new TextEncoder().encode(x))),b=>b.toString(16).padStart(2,'0')).join('');
async function same(a,b){if(typeof a!=='string'||a.length>256)return false;const x=await hash(a),y=await hash(b);let z=0;for(let i=0;i<x.length;i++)z|=x.charCodeAt(i)^y.charCodeAt(i);return z===0;}
function signal(x,type,now){
 if(!x||x.v!==1||!hex(x.session,32)||x.type!==type||!Number.isSafeInteger(x.created)||x.created>now+30000||now-x.created>300000||typeof x.sdp!=='string'||x.sdp.length>48000||!x.sdp.startsWith('v=0'))return null;
 const lines=x.sdp.split(/\r?\n/),media=lines.filter(l=>l.startsWith('m=')),directions=lines.filter(l=>/^a=(sendonly|recvonly|sendrecv|inactive)$/.test(l));
 if(media.length!==1||!media[0].startsWith('m=video ')||directions.length!==1||directions[0]!==('a='+(type==='offer'?'sendonly':'recvonly'))||lines.some(l=>/^a=candidate:.*\btyp relay\b/.test(l)))return null;
 return {v:1,session:x.session,type,sdp:x.sdp,created:x.created};
}
async function body(req){const reader=req.body?.getReader();if(!reader)throw Error('body');const chunks=[];let size=0;try{while(true){const {done,value}=await reader.read();if(done)break;size+=value.byteLength;if(size>100000){await reader.cancel();throw Error('size');}chunks.push(value);}}finally{reader.releaseLock();}const buf=new Uint8Array(size);let at=0;for(const c of chunks){buf.set(c,at);at+=c.byteLength;}const d=JSON.parse(new TextDecoder().decode(buf));if(!d||typeof d!=='object'||Array.isArray(d))throw Error('object');return d;}
export function createHandler({enabled=false,origin,hostSecret,rpc,now=Date.now}={}){
 return async req=>{
  const cors=req.headers.get('Origin')===origin?{'Access-Control-Allow-Origin':origin,'Vary':'Origin'}:{};
  const send=(status,data)=>Response.json(data,{status,headers:{...cors,'Cache-Control':'no-store','X-Content-Type-Options':'nosniff'}});
  if(!enabled||typeof hostSecret!=='string'||hostSecret.length<32||hostSecret.length>256||typeof rpc!=='function'||!origin)return send(503,{error:'시험 서버 비활성화'});
  if(req.headers.get('Origin')!==origin)return send(403,{error:'Origin denied'});
  if(req.method==='OPTIONS')return new Response(null,{status:204,headers:{...cors,'Access-Control-Allow-Methods':'POST, OPTIONS','Access-Control-Allow-Headers':'content-type, apikey','Access-Control-Max-Age':'300'}});
  if(req.method!=='POST')return send(405,{error:'POST only'});
  if(!/^application\/json(?:\s*;.*)?$/i.test(req.headers.get('Content-Type')||''))return send(415,{error:'JSON only'});
  let d;try{d=await body(req);}catch{return send(400,{error:'Invalid input'});}
  if(!['create','join','answer','poll','close'].includes(d.op))return send(400,{error:'지원하지 않는 작업'});
  const token=random(32),code=random(16),p={p_op:d.op,p_actor_hash:null,p_code_hash:null,p_new_hash:null,p_host_allowed:false,p_message:null};
  try{
   if(d.op==='create'){
    p.p_host_allowed=await same(d.secret,hostSecret);p.p_new_hash=await hash(token);p.p_code_hash=await hash(code);p.p_message=signal(d.message,'offer',now());
    if(!p.p_message)return send(400,{error:'제안문 오류'});
   }else if(d.op==='join'){
    if(!hex(d.code,32))return send(400,{error:'참여코드 오류'});
    p.p_code_hash=await hash(d.code);p.p_new_hash=await hash(token);
   }else{
    if(!hex(d.token,64))return send(403,{error:'권한 없음'});
    p.p_actor_hash=await hash(d.token);
    if(d.op==='answer'){p.p_message=signal(d.message,'answer',now());if(!p.p_message)return send(400,{error:'응답문 오류'});}
   }
   const r=await rpc(p);
   if(!r||![200,201,400,401,403,404,409,410,429].includes(r.status))return send(503,{error:'시험 서버 응답 오류'});
   if(r.status===201&&d.op==='create')return send(201,{...r,token,code});
   if(r.status===200&&d.op==='join')return send(200,{...r,token});
   return send(r.status,r);
  }catch{return send(503,{error:'시험 서버 오류 · 재접속 전 상태 확인 필요'});}
 };
}
export function createRpc({url,key,transport=fetch}={}){
 if(typeof key!=='string'||!key.startsWith('sb_secret_'))throw Error('Server-only secret key required');
 const base=new URL(url);if(base.protocol!=='https:'||! /^[a-z0-9]+\.supabase\.co$/.test(base.hostname)||base.port||base.username||base.password||base.pathname!=='/'||base.search||base.hash)throw Error('Invalid project URL');
 return async params=>{const r=await transport(new URL('/rest/v1/rpc/share_signal_v1',base),{method:'POST',redirect:'error',headers:{apikey:key,'Content-Type':'application/json'},body:JSON.stringify(params),signal:AbortSignal.timeout(8000)});if(!r.ok)throw Error('Database RPC failed');return r.json();};
}
