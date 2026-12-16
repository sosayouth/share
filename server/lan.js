import http from 'node:http';import https from 'node:https';import {randomBytes,createHash,timingSafeEqual} from 'node:crypto';import {readFile} from 'node:fs/promises';import {pathToFileURL} from 'node:url';import {createLanBroker,createSyntheticBroker,SignalError} from './lan-signal.js';
const root=new URL('../',import.meta.url);
const paths=new Set(['lan.html','connection-check.html','src/connection-check.js','join-display.html','src/join-display-window.js','style.css','src/lan.js','src/lan-client.js','src/poll-recovery.js','src/direct-group.js','src/direct-protocol.js','src/quality.js','src/field-diagnostics.js','src/peer-monitor.js','src/invite-qr.js','src/readiness.js','field-review.html','src/field-review.js','src/field-review-ui.js','vendor/qrcode.mjs']);
function boundedServer({origin,hostKey,now=Date.now,tls,limit=3,synthetic=false,launchToken,launchAddress}={}){
 const u=new URL(origin);if(u.origin!==origin||u.username||u.password||u.search||u.hash||u.pathname!=='/')throw Error('Exact origin required');
 if(u.protocol!=='https:'&&!(u.protocol==='http:'&&['127.0.0.1','localhost'].includes(u.hostname)))throw Error('LAN access requires trusted HTTPS');
 if((u.protocol==='https:')!==!!tls)throw Error('TLS configuration mismatch');
 const labPaths=new Set(['capacity.html','src/capacity-trial.js','src/capacity-ui.js']);const allowLab=u.protocol==='http:'&&['127.0.0.1','localhost'].includes(u.hostname);
 if(synthetic&&(!allowLab||u.hostname!=='127.0.0.1'))throw Error('Synthetic trial must be loopback only');
 const privateAddress=a=>typeof a==='string'&&/^(10\.\d{1,3}\.\d{1,3}\.\d{1,3}|192\.168\.\d{1,3}\.\d{1,3}|172\.(1[6-9]|2\d|3[01])\.\d{1,3}\.\d{1,3})$/.test(a)&&a.split('.').every(x=>Number(x)<=255);
 const launchPeer=allowLab&&u.hostname==='127.0.0.1'?'127.0.0.1':u.protocol==='https:'&&privateAddress(launchAddress)?launchAddress:null;
 if(launchToken!==undefined&&(!launchPeer||synthetic||! /^[a-f0-9]{64}$/.test(launchToken)))throw Error('Launch authentication requires normal IPv4 loopback or explicitly configured private HTTPS address');
 const tokenDigest=v=>createHash('sha256').update(v).digest();let launchDigest=launchToken?tokenDigest(launchToken):null;const launchDeadline=now()+120000;
 const ciPaths=new Set(['tests/signal-soak.html','tests/signal-soak-ui.js','tests/signal-soak.js']);
 const broker=(synthetic?createSyntheticBroker:createLanBroker)({hostKey,now,limit});let windowStart=now(),calls=0;
 const handler=async(req,res)=>{
  const headers={'Cache-Control':'no-store','X-Content-Type-Options':'nosniff','Referrer-Policy':'no-referrer','Content-Security-Policy':"default-src 'self'; script-src 'self'; style-src 'self'; media-src 'self' blob:; connect-src 'self'; object-src 'none'; base-uri 'none'; frame-ancestors 'none'; form-action 'none'"};
  const send=(s,d)=>{res.writeHead(s,{...headers,'Content-Type':'application/json; charset=utf-8'});res.end(JSON.stringify(d));};
  try{
   if(synthetic&&req.socket.remoteAddress!=='127.0.0.1')return send(403,{error:'Loopback required'});
   if(req.headers.host!==u.host)return send(403,{error:'Host denied'});
   const path=new URL(req.url,origin);if(path.origin!==origin||path.search)return send(404,{error:'Not found'});
   if(req.method==='GET'&&path.pathname==='/api/health')return send(200,{format:'SHARE_HEALTH_V1',version:'0.4.0',mode:synthetic?'synthetic':allowLab?'loopback':'https',maxViewers:limit,maxMinutes:15,relay:false});
   if(req.method==='GET'){const file=path.pathname==='/'?'lan.html':path.pathname.slice(1);if(!paths.has(file)&&!(allowLab&&labPaths.has(file))&&!(synthetic&&ciPaths.has(file)))return send(404,{error:'Not found'});const body=await readFile(new URL(file,root));res.writeHead(200,{...headers,'Content-Type':(file.endsWith('.js')||file.endsWith('.mjs'))?'text/javascript; charset=utf-8':file.endsWith('.css')?'text/css; charset=utf-8':'text/html; charset=utf-8'});return res.end(body);}
   const launchAuth=path.pathname==='/api/launch-auth';
   if((path.pathname!=='/api/signal'&&!launchAuth)||req.method!=='POST')return send(404,{error:'Not found'});
   if(req.headers.origin!==origin||req.headers['sec-fetch-site']==='cross-site')return send(403,{error:'Origin denied'});
   if(!/^application\/json(?:;.*)?$/i.test(req.headers['content-type']??''))return send(415,{error:'JSON required'});
   if(now()-windowStart>=60000){windowStart=now();calls=0;}if(++calls>480)return send(429,{error:'시험 호출 한도 초과'});
   let length=0;const chunks=[];for await(const c of req){length+=c.length;if(length>100000){send(413,{error:'Request too large'});return;}chunks.push(c);}
   let data;try{data=JSON.parse(Buffer.concat(chunks).toString('utf8'));}catch{return send(400,{error:'JSON 오류'});}
   if(launchAuth){
    if(!launchPeer||req.socket.remoteAddress!==launchPeer||req.socket.localAddress!==launchPeer||!launchDigest||now()>=launchDeadline||!data||typeof data.token!=='string'||! /^[a-f0-9]{64}$/.test(data.token)||!timingSafeEqual(tokenDigest(data.token),launchDigest))return send(403,{error:'발표자 자동 인증을 사용할 수 없습니다.'});
    launchDigest=null;return send(200,{format:'SHARE_LAUNCH_AUTH_V1',key:hostKey});
   }
   return send(200,broker.handle(data));
  }catch(e){return send(e instanceof SignalError?e.status:500,{error:e instanceof SignalError?e.message:'로컬 신호 서버 오류'});}
 };
 const server=tls?https.createServer(tls,handler):http.createServer(handler);server.requestTimeout=10000;server.headersTimeout=5000;server.maxConnections=40;
 const timer=setInterval(()=>broker.status(),1000);timer.unref();server.on('close',()=>{clearInterval(timer);broker.clear();});return server;
}
export function makeLanServer(options={}){return boundedServer({...options,synthetic:false});}
export function makeSyntheticLanServer(options={}){return boundedServer({...options,synthetic:true});}
if(process.argv[1]&&pathToFileURL(process.argv[1]).href===import.meta.url){
 const lan=process.env.SHARE_LAN==='1',hostKey=randomBytes(32).toString('hex');
 let origin='http://127.0.0.1:8788',bind='127.0.0.1',tls;
 if(lan){
  if(process.env.SHARE_NETWORK_APPROVED!=='YES'||!process.env.SHARE_ORIGIN||!process.env.SHARE_BIND||!process.env.SHARE_TLS_CERT||!process.env.SHARE_TLS_KEY)throw Error('Approved network, explicit bind and trusted TLS certificate required');
  origin=process.env.SHARE_ORIGIN;bind=process.env.SHARE_BIND;
  if(!/^(10\.\d{1,3}\.\d{1,3}\.\d{1,3}|192\.168\.\d{1,3}\.\d{1,3}|172\.(1[6-9]|2\d|3[01])\.\d{1,3}\.\d{1,3})$/.test(bind)||bind.split('.').some(x=>Number(x)>255)||new URL(origin).protocol!=='https:')throw Error('Explicit private IPv4 and HTTPS required');
  tls={cert:await readFile(process.env.SHARE_TLS_CERT),key:await readFile(process.env.SHARE_TLS_KEY),minVersion:'TLSv1.2'};
 }
 const port=Number(new URL(origin).port||443);const server=makeLanServer({origin,hostKey,tls});
 server.listen(port,bind,()=>console.log('SHARE 기관 내부 시험: '+origin+'\n발표자 전용 키 (이 PC 콘솔에서만 확인): '+hostKey+'\n종료 Ctrl+C. 외부 영상 중계 없음.'));
}
