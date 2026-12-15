// CI-only: same browser, actual HTTP signaling and synthetic video, never desktop capture.
import {createLanHost,createLanViewer,makeLanApi,localInvite,readLocalInvite} from '../src/lan-client.js';
import {createCapacityTrialGroup} from '../src/direct-group.js';
import {measuredVideoCodec} from '../src/quality.js';
import {directConfig,selectedRoute} from '../src/direct-protocol.js';
const wait=ms=>new Promise(r=>setTimeout(r,ms));
export async function runSignalSoak({key,count=10,holdMs=60000,profile='standard'}={}){
 if(![10,20].includes(count)||!['standard','detail'].includes(profile)||holdMs!==(profile==='detail'?300000:count===20?120000:60000)||profile==='detail'&&count!==20||location.hostname!=='127.0.0.1'||location.protocol!=='http:')throw Error('Invalid loopback test');
 const canvas=document.createElement('canvas');canvas.width=profile==='detail'?1920:640;canvas.height=profile==='detail'?1080:360;const ctx=canvas.getContext('2d');let n=0;
 const draw=()=>{ctx.fillStyle='#15344b';ctx.fillRect(0,0,canvas.width,canvas.height);ctx.fillStyle='#fff';ctx.font='28px sans-serif';ctx.fillText('SHARE SIGNAL SOAK '+n,20,50);ctx.fillRect((n++*13)%(canvas.width-120),90,100,100);if(profile==='detail'){ctx.font='20px monospace';for(let y=160;y<canvas.height;y+=32)ctx.fillText('SHARE 1080p detail sample | '+y+' | '+n,40,y);}};
 draw();const drawing=setInterval(draw,100),stream=canvas.captureStream(10),api=makeLanApi({transport:(_url,opts)=>fetch('/api/signal',opts)}),peers=[],viewers=[],senders=[];let state=null,host,armed=false;const faults={host:0,viewer:0},recovered={host:0,viewer:0};
 const exerciseRecovery=count===10&&profile==='standard';
 const faultApi=async(op,fields)=>{const role=op==='host-poll'?'host':op==='viewer-poll'?'viewer':null;if(armed&&role&&faults[role]===0){faults[role]++;throw Object.assign(Error('CI synthetic gateway failure'),{status:503});}return api(op,fields);};
 const started=performance.now(),deadline=started+(profile==='detail'?430000:count===20?220000:150000);
 const check=()=>{if(performance.now()>deadline)throw Error('Soak deadline');};
 async function until(fn,ms=count===20?45000:25000){const end=performance.now()+ms;for(;;){check();if(await fn())return;if(performance.now()>end)throw Error('Readiness timeout');await wait(200);}}
 async function getStats(pc){const s=await pc.getStats(),v=[...s.values()].find(x=>x.type==='inbound-rtp'&&(x.kind==='video'||x.mediaType==='video')),route=await selectedRoute({getStats:async()=>s});return {codec:measuredVideoCodec(s,v),frames:v?.framesDecoded??0,width:v?.frameWidth??null,height:v?.frameHeight??null,connected:pc.connectionState==='connected',direct:route?.local==='host'&&route?.remote==='host'&&route?.protocol==='udp'};}
 // Numeric allowlist only; no SDP, IP, token, or raw browser report.
 const metric=(r,k)=>typeof r?.[k]==='number'&&Number.isFinite(r[k])&&r[k]>=0?r[k]:null;
 async function mediaCounters(pc,direction){
  if(!pc)return null;
  try{const report=await pc.getStats(),r=[...report.values()].find(x=>x.type===direction+'-rtp'&&(x.kind==='video'||x.mediaType==='video')&&!x.isRemote);if(!r)return null;
   const keys=direction==='outbound'?['framesEncoded','framesSent','totalEncodeTime','bytesSent','packetsSent']:['framesReceived','framesDecoded','framesDropped','totalDecodeTime','bytesReceived','packetsReceived','packetsLost'];
   const counters=Object.fromEntries(keys.map(k=>[k,metric(r,k)]));
   if(direction==='outbound'){for(const k of ['cpu','bandwidth','other','none'])counters['limit_'+k]=metric(r.qualityLimitationDurations,k);}
   return {id:r.id,counters};
  }catch{return null;}
 }
 function difference(a,b){if(!a||!b||a.id!==b.id)return null;return Object.fromEntries(Object.keys(a.counters).map(k=>[k,a.counters[k]!==null&&b.counters[k]!==null&&b.counters[k]>=a.counters[k]?Number((b.counters[k]-a.counters[k]).toFixed(4)):null]));}
 async function diagnostics(active){
  const report=host.report(),byAdmission=new Map(report.receivers.map(x=>[x.admissionSlot,x.slot]));
  return Promise.all(active.map(async r=>{const id=r.viewer.report().admissionSlot,local=byAdmission.get(id);return {admissionSlot:id,outbound:await mediaCounters(senders[local-1],'outbound'),inbound:await mediaCounters(r.pc,'inbound')};}));
 }
 async function add(code){const pc=new RTCPeerConnection(directConfig()),video=document.createElement('video');video.muted=true;video.autoplay=true;video.playsInline=true;peers.push(pc);
  const viewer=createLanViewer({api:faultApi,onRecovery:v=>{if(!v)recovered.viewer++;},interval:count===20?5000:2500,makePeer:()=>pc,onTrack:t=>{video.srcObject=new MediaStream([t]);void video.play().catch(()=>{});},onEnd:()=>{video.pause();video.srcObject=null;}});
  const row={pc,viewer,video};viewers.push(row);await viewer.join(code);return row;}
 async function denied(code,status){try{await api('join',{code});throw Error('Unexpected admission');}catch(e){if(e.status!==status)throw e;}}
 try{
  host=createLanHost({api:faultApi,onRecovery:v=>{if(!v)recovered.host++;},stream,quality:profile,interval:1000,adaptive:false,makeGroup:o=>createCapacityTrialGroup(count,{...o,makePeer:()=>{const pc=new RTCPeerConnection(directConfig());senders.push(pc);return pc;}}),onState:v=>state=v});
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
  const diagBefore=profile==='detail'?await diagnostics(active):null;
  armed=exerciseRecovery;const begin=performance.now(),rows=before.map((x,i)=>({slot:i+1,first:x.frames,last:x.frames,samples:0,progressSamples:0,fullResolutionSamples:0,h264Samples:0,codec:x.codec,direct:true,width:x.width,height:x.height}));
  while(performance.now()-begin<holdMs){
   check();await wait(3000);const current=await Promise.all(active.map(r=>getStats(r.pc)));
   current.forEach((v,i)=>{const r=rows[i];r.samples++;r.codec=v.codec;if(v.codec==='H264')r.h264Samples++;if(v.width===1920&&v.height===1080)r.fullResolutionSamples++;if(v.connected&&v.frames>r.last)r.progressSamples++;r.direct=r.direct&&v.direct;r.last=v.frames;r.width=v.width;r.height=v.height;});
  }
  const duration=Math.round(performance.now()-begin),receivers=rows.map(r=>({slot:r.slot,frames:r.last-r.first,samples:r.samples,progressSamples:r.progressSamples,fullResolutionSamples:r.fullResolutionSamples,h264Samples:r.h264Samples,codec:r.codec,direct:r.direct,width:r.width,height:r.height}));
  const passed=receivers.every(r=>r.direct&&r.samples>=holdMs/3000&&r.progressSamples===r.samples&&r.frames>=duration/1000);
  const qualityTarget=profile==='detail'?receivers.every(r=>r.fullResolutionSamples>=Math.ceil(r.samples*.9)&&r.frames/(duration/1000)>=8):null;
  const recoveryPassed=!exerciseRecovery||faults.host===1&&faults.viewer===1&&recovered.host===1&&recovered.viewer===1;
  const diagAfter=profile==='detail'?await diagnostics(active):null;
  const mediaDiagnostics=diagBefore&&diagAfter?{browserLogicalCores:navigator.hardwareConcurrency??null,receivers:diagBefore.map((a,i)=>{const b=diagAfter[i];return {slot:i+1,admissionSlot:a.admissionSlot,outbound:difference(a.outbound,b.outbound),inbound:difference(a.inbound,b.inbound)};})}:null;
  const h=host.report(),reports=active.map(r=>r.viewer.report());const evidenceMatched=typeof h.trialId==='string'&&reports.every(r=>r.trialId===h.trialId&&h.receivers.some(x=>x.admissionSlot===r.admissionSlot&&x.connected))&&new Set(reports.map(r=>r.admissionSlot)).size===count;
  await host.stop();await until(()=>active.every(r=>r.video.srcObject===null),15000);
  return {scope:'same-browser-http-signaling-synthetic',result:passed&&evidenceMatched&&recoveryPassed?'passed':'not-passed',recovery:{exercised:exerciseRecovery,passed:recoveryPassed,hostFaults:faults.host,viewerFaults:faults.viewer},profile,qualityTarget,codecPreferences:profile==='detail'?h.receivers.filter(x=>reports.some(r=>r.admissionSlot===x.admissionSlot)).map(x=>({admissionSlot:x.admissionSlot,preference:x.codecPreference})):null,mediaDiagnostics,evidenceMatched,count,holdMs:duration,setupMs:Math.round(begin-started),rejoin:true,lock:true,oldInviteRejected:true,fullRoomRejected:true,allEnded:true,minFrames:Math.min(...receivers.map(r=>r.frames)),receivers};
 }finally{clearInterval(drawing);await host?.stop();await Promise.allSettled(viewers.map(r=>r.viewer.stop()));for(const pc of peers)pc.close();stream.getTracks().forEach(t=>t.stop());}
}
