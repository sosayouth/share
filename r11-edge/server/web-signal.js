// Certificate-free client path: HTTPS is terminated by the approved hosting provider.
// No media relay. The durable store is private and serializes every room mutation.
import {createHash,timingSafeEqual} from 'node:crypto';
import {Buffer} from 'node:buffer';
import {channelOperation} from './channels.js';
const operations=new Set(['start','join','host-poll','viewer-poll','offer','answer','ack','admission','rotate','remove','leave','stop','pause','channels','lookup']);
export function createWebSignal({enabled=false,origin,hostKey,store,now=Date.now,pilotWindow=null,temporaryHostKeyHash=null,temporaryHostKeyUntil=null,requirePresenterPin=false}={}){
 const trialMs=14400000;
 if(temporaryHostKeyHash!==null&&(!Number.isSafeInteger(temporaryHostKeyUntil)||! /^[a-f0-9]{64}$/.test(temporaryHostKeyHash)))throw Error('Invalid temporary credential');
 if(pilotWindow!==null&&(!Number.isSafeInteger(pilotWindow.start)||!Number.isSafeInteger(pilotWindow.end)||pilotWindow.end-pilotWindow.start<trialMs||pilotWindow.end-pilotWindow.start>28800000))throw Error('Invalid pilot window');
 const windowOpen=t=>pilotWindow===null||(t>=pilotWindow.start&&t<pilotWindow.end);
 const canStart=t=>pilotWindow===null||t+trialMs<=pilotWindow.end;
 if(enabled&&(origin!=='https://sosayouth.github.io'||! /^[a-f0-9]{64}$/.test(hostKey??'')||(typeof store?.run!=='function'||typeof store?.probe!=='function')))throw Error('Invalid SHARE web signal configuration');
 return async req=>{
  const allowed=req.headers.get('Origin')===origin&&!!origin;
  const cors=allowed?{'Access-Control-Allow-Origin':origin,Vary:'Origin'}:{};
  const send=(status,body)=>Response.json(body,{status,headers:{...cors,'Cache-Control':'no-store','X-Content-Type-Options':'nosniff'}});
  if(!enabled||!windowOpen(now()))return send(503,{error:'SHARE web mode disabled'});
  if(!allowed)return send(403,{error:'Origin denied'});
  if(req.method==='OPTIONS')return new Response(null,{status:204,headers:{...cors,'Access-Control-Allow-Methods':'POST, OPTIONS','Access-Control-Allow-Headers':'content-type, apikey, authorization','Access-Control-Max-Age':'300'}});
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
  if(data.op==='health'){
   try{if(await store.probe()!==true)throw Error('State unavailable');}
   catch{return send(503,{error:'신호 저장소 연결 미확인'});}
   return send(200,{format:'SHARE_HEALTH_V1',version:'0.5.0',mode:'https',maxViewers:30,maxMinutes:240,relay:false,presenterAuth:requirePresenterPin?'pin6':'key64',customParticipationCode:true,multiChannel:true});
  }
  if(!operations.has(data.op))return send(400,{error:'Invalid operation'});
  if(data.op==='start'&&!canStart(now()))return send(503,{error:'시험 운영시간 종료 임박'});
  // Alternate credential remains bounded by its own original deadline; no new room may outlive it.
  // Verify inside the serialized operation below to avoid crossing the expiry while waiting for the lock.
  try{
   const result=await store.run(async (record,verifyPresenter)=>{
    const t=now();
    if(!windowOpen(t)||(data.op==='start'&&!canStart(t)))return {record:record??{},result:{status:503,body:{error:'시험 운영시간 종료'}}};
    return channelOperation(record,data,{hostKey,now:t,verifyPresenter});
   });
   return send(result.status,result.body);
  }catch{return send(503,{error:'신호 서버 연결 오류'});}
 };
}
// Test adapter only: no production state or secrets are persisted here.
export function memoryWebStore({verifyPresenter}={}){
 let state=null,tail=Promise.resolve();
 return {probe:async()=>true,run(fn){const task=tail.then(async()=>{const x=await fn(structuredClone(state),verifyPresenter);state=structuredClone(x.record);return x.result;});tail=task.catch(()=>{});return task;},inspect:()=>structuredClone(state)};
}

