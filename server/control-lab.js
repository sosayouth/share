// Local-only Node adapter runs the actual Worker handler against an in-memory
// Durable Object storage/alarm emulator. This is NOT Cloudflare runtime.
import http from 'node:http';import {randomBytes} from 'node:crypto';import {readFile} from 'node:fs/promises';import {pathToFileURL} from 'node:url';
import worker,{ShareControl} from '../worker/index.js';
const ROOT=new URL('../',import.meta.url);
const paths=new Set(['index.html','control-lab.html','style.css','src/control-lab.js','src/control-client.js','presenter.html','viewer.html','loopback.html','room-lab.html','src/presenter.js','src/viewer.js','src/tab-protocol.js','src/quota.js','src/app.js','src/loopback.js','src/room-lab.js']);
export function createStorage({clock=Date.now,onError=()=>{}}={}){
 let data=new Map(),alarmAt=null,tail=Promise.resolve(),timer=null,alarmHandler=null,disposed=false;
 function schedule(){clearTimeout(timer);if(disposed||alarmAt===null||!alarmHandler)return;timer=setTimeout(()=>{if(disposed)return;const fn=alarmHandler;alarmAt=null;Promise.resolve(fn()).catch(onError);},Math.max(1,alarmAt-clock()));timer.unref?.();}
 const storage={
 transaction(fn){const next=tail.then(async()=>{const draft=new Map([...data].map(([k,v])=>[k,structuredClone(v)]));let at=alarmAt;
  const result=await fn({get:async k=>draft.has(k)?structuredClone(draft.get(k)):undefined,put:async(k,v)=>{draft.set(k,structuredClone(v));},setAlarm:async t=>{at=t;},deleteAlarm:async()=>{at=null;}});
  data=draft;alarmAt=at;schedule();return result;});tail=next.catch(()=>{});return next;},
 bindAlarm(fn){alarmHandler=fn;schedule();},dispose(){disposed=true;clearTimeout(timer);},getAlarm(){return alarmAt;}
 };return storage;
}
export function makeControlLab({secret=randomBytes(24).toString('hex')}={}){
 const storage=createStorage({onError:()=>console.error('시험 알람 실행 실패')});const env={SHARE_MODE:'control-lab',LAB_HOST_SECRET:secret,ALLOWED_ORIGIN:''};
 const obj=new ShareControl({storage},env);env.CONTROL={idFromName:x=>x,get:()=>({fetch:(u,o)=>obj.fetch(new Request(u,o))})};storage.bindAlarm(()=>obj.alarm());
 const server=http.createServer(async(req,res)=>{
  const send=(status,data)=>{res.writeHead(status,{'Content-Type':'application/json; charset=utf-8','Cache-Control':'no-store','X-Content-Type-Options':'nosniff'});res.end(JSON.stringify(data));};
  try{
   if(!/^(localhost|127\.0\.0\.1)(:\d+)?$/.test(req.headers.host||''))return send(403,{error:'Local host only'});
   const origin='http://'+req.headers.host;const u=new URL(req.url,origin);
   if(u.origin!==origin)return send(403,{error:'Invalid target'});
   const path=u.pathname==='/'?'index.html':u.pathname.slice(1);
   if(req.method==='GET'&&paths.has(path)){
    const data=await readFile(new URL(path,ROOT));res.writeHead(200,{'Content-Type':path.endsWith('.js')?'text/javascript; charset=utf-8':path.endsWith('.css')?'text/css; charset=utf-8':'text/html; charset=utf-8','Cache-Control':'no-store','X-Content-Type-Options':'nosniff','Content-Security-Policy':"default-src 'self'; media-src 'self' blob:; object-src 'none'; frame-ancestors 'none'"});return res.end(data);
   }
   if(u.pathname!=='/health'&&!u.pathname.startsWith('/api/'))return send(404,{error:'Not found'});
   let chunks=[],n=0;for await(const chunk of req){n+=chunk.length;if(n>4096)return send(413,{error:'Request too large'});chunks.push(chunk);}
   const headers=new Headers();for(const k of ['origin','content-type','authorization'])if(req.headers[k])headers.set(k,req.headers[k]);
   const request=new Request(u.href,{method:req.method,headers,...(['GET','HEAD'].includes(req.method)?{}:{body:Buffer.concat(chunks)})});
   const r=await worker.fetch(request,{...env,ALLOWED_ORIGIN:origin});res.writeHead(r.status,Object.fromEntries(r.headers));res.end(Buffer.from(await r.arrayBuffer()));
  }catch{return send(500,{error:'Local control lab error'});}
 });
 server.on('close',()=>storage.dispose());return {server,secret,storage};
}
if(process.argv[1]&&pathToFileURL(process.argv[1]).href===import.meta.url){const {server,secret}=makeControlLab();server.listen(8788,'127.0.0.1',()=>console.log('SHARE 통합시험: http://127.0.0.1:8788/control-lab.html\n시험 발표자 키: '+secret+'\n영상 전송 없음 · 종료 Ctrl+C'));}
