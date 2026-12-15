// CI-only: same browser, actual HTTP signaling and synthetic video, never desktop capture.
import {createLanHost,createLanViewer,makeLanApi,localInvite,readLocalInvite} from '../src/lan-client.js';
import {createCapacityTrialGroup} from '../src/direct-group.js';
import {directConfig,selectedRoute} from '../src/direct-protocol.js';
const wait=ms=>new Promise(r=>setTimeout(r,ms));
export async function runSignalSoak({key,count=10,holdMs=60000}={}){
 if(![10,20].includes(count)||holdMs!==(count===20?120000:60000)||location.hostname!=='127.0.0.1'||location.protocol!=='http:')throw Error('Invalid loopback test');
 const canvas=document.createElement('canvas');canvas.width=640;canvas.height=360;const ctx=canvas.getContext('2d');let n=0;
 const draw=()=>{ctx.fillStyle='#15344b';ctx.fillRect(0,0,640,360);ctx.fillStyle='#fff';ctx.font='28px sans-serif';ctx.fillText('SHARE SIGNAL SOAK '+n,20,50);ctx.fillRect((n++*13)%520,90,100,100);};
 draw();const drawing=setInterval(draw,100),stream=canvas.captureStream(10),api=makeLanApi({transport:(_url,opts)=>fetch('/api/signal',opts)}),peers=[],viewers=[];let state=null,host;
 const started=performance.now(),deadline=started+(count===20?220000:150000);
 const check=()=>{if(performance.now()>deadline)throw Error('Soak deadline');};
 async function until(fn,ms=count===20?45000:25000){const end=performance.now()+ms;for(;;){check();if(await fn())return;if(performance.now()>end)throw Error('Readiness timeout');await wait(200);}}
 async function getStats(pc){const s=await pc.getStats(),v=[...s.values()].find(x=>x.type==='inbound-rtp'&&(x.kind==='video'||x.mediaType==='video')),route=await selectedRoute({getStats:async()=>s});return {frames:v?.framesDecoded??0,width:v?.frameWidth??null,height:v?.frameHeight??null,connected:pc.connectionState==='connected',direct:route?.local==='host'&&route?.remote==='host'&&route?.protocol==='udp'};}
 async function add(code){const pc=new RTCPeerConnection(directConfig()),video=document.createElement('video');video.muted=true;video.autoplay=true;video.playsInline=true;peers.push(pc);
  const viewer=createLanViewer({api,interval:count===20?5000:2500,makePeer:()=>pc,onTrack:t=>{video.srcObject=new MediaStream([t]);void video.play().catch(()=>{});},onEnd:()=>{video.pause();video.srcObject=null;}});
  const row={pc,viewer,video};viewers.push(row);await viewer.join(code);return row;}
 async function denied(code,status){try{await api('join',{code});throw Error('Unexpected admission');}catch(e){if(e.status!==status)throw e;}}
 try{
  host=createLanHost({api,stream,interval:1000,adaptive:false,makeGroup:o=>createCapacityTrialGroup(count,o),onState:v=>state=v});
  const d=await host.start(key),link=localInvite(location.origin,d.code),code=readLocalInvite(link,location.origin);
  if(d.limit!==count||!code)throw Error('Trial capacity mismatch');
  for(let i=0;i<count;i++)await add(code);
  await until(async()=>state?.slots.filter(x=>x.state==='connected').length===count&&(await Promise.all(viewers.map(r=>getStats(r.pc)))).every(v=>v.connected&&v.direct&&v.frames>=3));
  await denied(code,409);
  // Actual leave, rotate, lock, stale invite rejection, then refill one released slot.
  await host.setAdmission(true);const next=await host.rotateInvite();
  await viewers[0].viewer.stop();await until(()=>state?.count===count-1);
  await denied(next,403);await host.setAdmission(false);await denied(code,404);
  const replacement=await add(readLocalInvite(localInvite(location.origin,next),location.origin));
  await until(async()=>state?.slots.filter(x=>x.state==='connected').length===count&&(await getStats(replacement.pc)).frames>=3);
  const active=viewers.slice(1),before=await Promise.all(active.map(r=>getStats(r.pc)));
  const begin=performance.now(),rows=before.map((x,i)=>({slot:i+1,first:x.frames,last:x.frames,samples:0,progressSamples:0,direct:true,width:x.width,height:x.height}));
  while(performance.now()-begin<holdMs){
   check();await wait(3000);const current=await Promise.all(active.map(r=>getStats(r.pc)));
   current.forEach((v,i)=>{const r=rows[i];r.samples++;if(v.connected&&v.frames>r.last)r.progressSamples++;r.direct=r.direct&&v.direct;r.last=v.frames;r.width=v.width;r.height=v.height;});
  }
  const duration=Math.round(performance.now()-begin),receivers=rows.map(r=>({slot:r.slot,frames:r.last-r.first,samples:r.samples,progressSamples:r.progressSamples,direct:r.direct,width:r.width,height:r.height}));
  const passed=receivers.every(r=>r.direct&&r.samples>=holdMs/3000&&r.progressSamples===r.samples&&r.frames>=duration/1000);
  await host.stop();await until(()=>active.every(r=>r.video.srcObject===null),15000);
  return {scope:'same-browser-http-signaling-synthetic',result:passed?'passed':'not-passed',count,holdMs:duration,setupMs:Math.round(begin-started),rejoin:true,lock:true,oldInviteRejected:true,fullRoomRejected:true,allEnded:true,minFrames:Math.min(...receivers.map(r=>r.frames)),receivers};
 }finally{clearInterval(drawing);await host?.stop();await Promise.allSettled(viewers.map(r=>r.viewer.stop()));for(const pc of peers)pc.close();stream.getTracks().forEach(t=>t.stop());}
}
