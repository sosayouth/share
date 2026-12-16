// Certificate-free client path: HTTPS is terminated by the approved hosting provider.
// No media relay. The durable store is private and serializes every room mutation.
import {createLanBroker,SignalError} from './lan-signal.js';
const operations=new Set(['start','join','host-poll','viewer-poll','offer','answer','ack','admission','rotate','remove','leave','stop','pause']);
export function createWebSignal({enabled=false,origin,hostKey,store,now=Date.now}={}){
 if(enabled&&(origin!=='https://sosayouth.github.io'||! /^[a-f0-9]{64}$/.test(hostKey??'')||typeof store?.run!=='function'))throw Error('Invalid SHARE web signal configuration');
 return async req=>{
  const allowed=req.headers.get('Origin')===origin&&!!origin;
  const cors=allowed?{'Access-Control-Allow-Origin':origin,Vary:'Origin'}:{};
  const send=(status,body)=>Response.json(body,{status,headers:{...cors,'Cache-Control':'no-store','X-Content-Type-Options':'nosniff'}});
  if(!enabled)return send(503,{error:'SHARE web mode disabled'});
  if(!allowed)return send(403,{error:'Origin denied'});
  if(req.method==='OPTIONS')return new Response(null,{status:204,headers:{...cors,'Access-Control-Allow-Methods':'POST, OPTIONS','Access-Control-Allow-Headers':'content-type, apikey','Access-Control-Max-Age':'300'}});
  if(req.method!=='POST'||!/^application\/json(?:;.*)?$/i.test(req.headers.get('Content-Type')??''))return send(400,{error:'JSON POST required'});
  let data;
  try{
   const reader=req.body?.getReader();if(!reader)throw Error('missing body');
   const chunks=[];let size=0;
   try{for(;;){const {done,value}=await reader.read();if(done)break;size+=value.length;if(size>100000){await reader.cancel();return send(413,{error:'Request too large'});}chunks.push(value);}}finally{reader.releaseLock();}
   const bytes=new Uint8Array(size);let offset=0;for(const c of chunks){bytes.set(c,offset);offset+=c.length;}
   data=JSON.parse(new TextDecoder().decode(bytes));
   if(!data||typeof data!=='object'||Array.isArray(data))throw Error('invalid data');
  }catch{return send(400,{error:'Invalid JSON'});}
  if(data.op==='health')return send(200,{format:'SHARE_HEALTH_V1',version:'0.4.0',mode:'https',maxViewers:3,maxMinutes:15,relay:false});
  if(!operations.has(data.op))return send(400,{error:'Invalid operation'});
  try{
   const result=await store.run(async record=>{
    const t=now();
    const sameWindow=Number.isFinite(record?.windowStart)&&t-record.windowStart<60000&&t>=record.windowStart;
    const windowStart=sameWindow?record.windowStart:t;
    const calls=sameWindow?(record.calls??0)+1:1;
    const broker=createLanBroker({hostKey,now,storedState:record?.room??null});
    let status=200,body;
    if(calls>240){status=429;body={error:'시험 호출 한도 초과'};}
    else{try{body=broker.handle(data);}catch(e){if(!(e instanceof SignalError))throw e;status=e.status;body={error:e.message};}}
    return {record:{windowStart,calls:Math.min(calls,241),room:broker.exportState()},result:{status,body}};
   });
   return send(result.status,result.body);
  }catch{return send(503,{error:'신호 서버 연결 오류'});}
 };
}
// Test adapter only: no production state or secrets are persisted here.
export function memoryWebStore(){
 let state=null,tail=Promise.resolve();
 return {run(fn){const task=tail.then(async()=>{const x=await fn(structuredClone(state));state=structuredClone(x.record);return x.result;});tail=task.catch(()=>{});return task;},inspect:()=>structuredClone(state)};
}
