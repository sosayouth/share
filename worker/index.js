import {initialState} from './control.js';
import {integratedTransition,simulatedAlarm} from './integrated-control.js';
import {nextAlarm} from './media-journal.js';
const OPS=new Set(['create','join','status','heartbeat','leave','close','media-start','media-stop','media-status']);
const json=(data,status=200,extra={})=>new Response(JSON.stringify(data),{status,headers:{'Content-Type':'application/json; charset=utf-8','Cache-Control':'no-store','X-Content-Type-Options':'nosniff',...extra}});
const random=()=>Array.from(crypto.getRandomValues(new Uint8Array(32)),b=>b.toString(16).padStart(2,'0')).join('');
const hex=x=>typeof x==='string'&&/^[a-f0-9]{64}$/.test(x);
async function hash(x){return Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',new TextEncoder().encode(x))),b=>b.toString(16).padStart(2,'0')).join('');}
async function same(a,b){if(typeof a!=='string'||typeof b!=='string'||a.length>256||b.length>256)return false;const x=await hash(a),y=await hash(b);let z=0;for(let i=0;i<x.length;i++)z|=x.charCodeAt(i)^y.charCodeAt(i);return z===0;}
async function readBody(req){const reader=req.body?.getReader();if(!reader)throw Error('body');let n=0;const chunks=[];try{while(true){const {done,value}=await reader.read();if(done)break;n+=value.byteLength;if(n>4096){await reader.cancel();throw Error('large');}chunks.push(value);}}finally{reader.releaseLock();}const b=new Uint8Array(n);let i=0;for(const c of chunks){b.set(c,i);i+=c.byteLength;}const data=JSON.parse(new TextDecoder().decode(b));if(!data||typeof data!=='object'||Array.isArray(data))throw Error('object');return data;}
export default {async fetch(req,env){
 const origin=req.headers.get('Origin'),allowed=env.ALLOWED_ORIGIN;
 const cors=origin&&origin===allowed?{'Access-Control-Allow-Origin':origin,'Vary':'Origin'}:{};
 const respond=(data,status)=>json(data,status,cors);
 const path=new URL(req.url).pathname;
 if(path==='/health'&&req.method==='GET')return respond({version:'0.1.5',mode:env.SHARE_MODE==='control-lab'?'control-lab':'disabled',mediaEnabled:false},200);
 // No configuration value can turn this version into a media relay.
 if(env.SHARE_MODE!=='control-lab'||typeof env.LAB_HOST_SECRET!=='string'||env.LAB_HOST_SECRET.length<32||env.LAB_HOST_SECRET.length>256||!allowed||!env.CONTROL)return respond({error:'외부 시험 서버 비활성화'},503);
 if(origin!==allowed)return respond({error:'Origin denied'},403);
 const op=path.startsWith('/api/')?path.slice(5):'';
 if(!OPS.has(op))return respond({error:'Not found; media disabled'},404);
 if(req.method==='OPTIONS')return new Response(null,{status:204,headers:{...cors,'Access-Control-Allow-Methods':'POST, OPTIONS','Access-Control-Allow-Headers':'Content-Type, Authorization','Access-Control-Max-Age':'300'}});
 if(req.method!=='POST')return respond({error:'POST only'},405);
 if(!/^application\/json(?:\s*;.*)?$/i.test(req.headers.get('Content-Type')||''))return respond({error:'JSON only'},415);
 let body;try{body=await readBody(req);}catch{return respond({error:'Invalid or oversized JSON'},400);}
 try{
   const stub=env.CONTROL.get(env.CONTROL.idFromName('share-control-v1'));
   const raw=req.headers.get('Authorization')?.match(/^Bearer ([a-f0-9]{64})$/)?.[1];
   const token=random(),code=random();
   const cmd={op,body:{viewers:body.viewers,minutes:body.minutes,mbps:body.mbps},authHash:raw?await hash(raw):null,hostAuthorized:op==='create'&&await same(body.secret,env.LAB_HOST_SECRET),tokenHash:await hash(token),codeHash:op==='create'?await hash(code):hex(body.code)?await hash(body.code):null};
   const response=await stub.fetch('https://internal/transition',{method:'POST',body:JSON.stringify(cmd)});
   const data=await response.json();
   if(response.ok&&op==='create')Object.assign(data,{token,code});else if(response.ok&&op==='join')data.token=token;
   return respond(data,response.status);
 }catch{return respond({error:'제어 서버 오류 — 신규 연결 차단'},503);}
}};
export class ShareControl{
 constructor(ctx,env){this.ctx=ctx;this.env=env;}
 async fetch(req){
  if(req.method!=='POST'||new URL(req.url).pathname!=='/transition')return json({error:'Not found'},404);
  if(this.env.SHARE_MODE!=='control-lab')return json({error:'Disabled'},503);
  const cmd=await req.json();const n=Date.now();
  const outcome=await this.ctx.storage.transaction(async txn=>{const s=await txn.get('state')||initialState();const r=integratedTransition(s,cmd,n);await txn.put('state',s);const at=nextAlarm(s,n);if(typeof txn.setAlarm==='function'&&at!==null)await txn.setAlarm(at);else if(typeof txn.deleteAlarm==='function'&&at===null)await txn.deleteAlarm();return r;});
  return json(outcome.body,outcome.status);
 }
 async alarm(){if(this.env.SHARE_MODE!=='control-lab')return;const n=Date.now();await this.ctx.storage.transaction(async txn=>{const s=await txn.get('state')||initialState();simulatedAlarm(s,n);await txn.put('state',s);const at=nextAlarm(s,n);if(at!==null)await txn.setAlarm(at);else await txn.deleteAlarm();});}
}
