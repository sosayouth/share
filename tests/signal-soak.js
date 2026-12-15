// CI-only: same browser, actual HTTP signaling and synthetic video, never desktop capture.
import {createLanHost,createLanViewer,createSyntheticRejoinViewer,makeLanApi,localInvite,readLocalInvite} from '../src/lan-client.js';
import {createCapacityTrialGroup,createLongCapacityTrialGroup} from '../src/direct-group.js';
import {directConfig,selectedRoute} from '../src/direct-protocol.js';
const wait=ms=>new Promise(r=>setTimeout(r,ms));
export async function runSignalSoak({key,count=10,holdMs=60000,profile='standard',resolution=360,codec='default',workload='baseline',rejoinTrial=false,bitrate=750000}={}){
 const hd30=count===30&&resolution===720&&profile==='standard',fhd20=count===20&&profile==='detail'&&resolution===360;
 if(![750000,1000000,1500000].includes(bitrate)||bitrate!==750000&&!(hd30&&codec==='H264'&&holdMs===120000&&workload==='motion'&&!rejoinTrial)||typeof rejoinTrial!=='boolean'||rejoinTrial&&!(hd30&&codec==='H264'&&holdMs===120000&&workload==='baseline')||!['baseline','slides','motion'].includes(workload)||workload!=='baseline'&&!(hd30&&codec==='H264'&&(holdMs===120000||workload==='slides'&&[600000,1800000].includes(holdMs)))||!['default','VP8','H264'].includes(codec)||codec!=='default'&&!hd30&&!(fhd20&&codec==='H264')||![360,720].includes(resolution)||resolution===720&&(count!==30||profile!=='standard')||![10,20,30].includes(count)||!['standard','detail'].includes(profile)||(holdMs!==(profile==='detail'?300000:count>=20?120000:60000)&&!(hd30&&codec==='H264'&&(holdMs===300000||[600000,1800000].includes(holdMs)&&workload==='slides')))||profile==='detail'&&count!==20||location.hostname!=='127.0.0.1'||location.protocol!=='http:')throw Error('Invalid loopback test');
 const canvas=document.createElement('canvas');canvas.width=profile==='detail'?1920:resolution===720?1280:640;canvas.height=profile==='detail'?1080:resolution;const ctx=canvas.getContext('2d');let n=0;
 const draw=()=>{if(workload==='slides'){const frame=n++,page=Math.floor(frame/100);ctx.fillStyle='#f7f9fc';ctx.fillRect(0,0,1280,720);ctx.fillStyle='#15344b';ctx.font='bold 32px sans-serif';ctx.fillText('SHARE | Training slide '+page,36,60);ctx.font='22px monospace';for(let row=0;row<12;row++)ctx.fillText('Section '+(row+1)+' | Sample text | '+(page*12+row),36,110+row*43);for(let col=0;col<8;col++){const h=80+(page*37+col*71)%300;ctx.fillStyle=col%2?'#407eaa':'#216b7c';ctx.fillRect(730+col*62,610-h,44,h);}ctx.fillStyle='#bb3344';ctx.fillRect(36+(frame*11)%620,655,38,12);return;}
 if(workload==='motion'){const frame=n++;ctx.fillStyle='#101e30';ctx.fillRect(0,0,1280,720);for(let y=0;y<12;y++)for(let x=0;x<20;x++){const k=(x*17+y*31+frame*7)%360;ctx.fillStyle='hsl('+k+' 75% 50%)';ctx.fillRect(x*64+(frame%8),y*60,58,54);}ctx.fillStyle='#fff';ctx.font='28px sans-serif';ctx.fillText('Motion pattern '+frame,24,45);return;}
 ctx.fillStyle='#15344b';ctx.fillRect(0,0,canvas.width,canvas.height);ctx.fillStyle='#fff';ctx.font='28px sans-serif';ctx.fillText('SHARE SIGNAL SOAK '+n,20,50);ctx.fillRect((n++*13)%(canvas.width-120),90,100,100);if(profile==='detail'){ctx.font='20px monospace';for(let y=160;y<canvas.height;y+=32)ctx.fillText('SHARE 1080p detail sample | '+y+' | '+n,40,y);}};
 draw();const drawing=setInterval(draw,100),stream=canvas.captureStream(10),api=makeLanApi({transport:(_url,opts)=>fetch('/api/signal',opts)}),peers=[],viewers=[],senders=[];let state=null,host,armed=false;const faults={host:0,viewer:0},recovered={host:0,viewer:0};
 const exerciseRecovery=count===10&&profile==='standard';
 const faultApi=async(op,fields)=>{const role=op==='host-poll'?'host':op==='viewer-poll'?'viewer':null;if(armed&&role&&faults[role]===0){faults[role]++;throw Object.assign(Error('CI synthetic gateway failure'),{status:503});}return api(op,fields);};
 const started=performance.now(),deadline=started+(holdMs===1800000?2100000:holdMs===600000?810000:holdMs===300000?480000:count===30?330000:count===20?220000:150000);
 const check=()=>{if(performance.now()>deadline)throw Error('Soak deadline');};
 async function until(fn,ms=count===30?90000:count===20?45000:25000){const end=performance.now()+ms;for(;;){check();if(await fn())return;if(performance.now()>end)throw Error('Readiness timeout');await wait(200);}}
 function makeSenderPeer(){const pc=new RTCPeerConnection(directConfig());senders.push(pc);if(codec==='default')return pc;const original=pc.addTransceiver.bind(pc);pc.addTransceiver=(...args)=>{const tr=original(...args.map((a,i)=>i===1&&bitrate!==750000?{...a,sendEncodings:a.sendEncodings.map(e=>({...e,maxBitrate:bitrate}))}:a));try{const matches=RTCRtpSender.getCapabilities('video')?.codecs?.filter(c=>c.mimeType.toUpperCase()==='VIDEO/'+codec)??[];if(!matches.length||typeof tr.setCodecPreferences!=='function')throw Error('Requested codec unavailable: '+codec);tr.setCodecPreferences(matches);return tr;}catch(e){pc.close();throw e;}};return pc;}
 async function getStats(pc){const s=await pc.getStats(),v=[...s.values()].find(x=>x.type==='inbound-rtp'&&(x.kind==='video'||x.mediaType==='video')),route=await selectedRoute({getStats:async()=>s});const mime=s.get(v?.codecId)?.mimeType??null;return {codec:typeof mime==='string'&&/^video\/(VP8|VP9|H264|AV1|H265)$/i.test(mime)?mime:null,frames:v?.framesDecoded??0,width:v?.frameWidth??null,height:v?.frameHeight??null,connected:pc.connectionState==='connected',direct:route?.local==='host'&&route?.remote==='host'&&route?.protocol==='udp'};}
 // Measure source generation and per-peer encoder deltas, without recording addresses or raw reports.
 const finite=v=>typeof v==='number'&&Number.isFinite(v)&&v>=0?v:null;
 async function encoderCounters(pc){try{const s=await pc.getStats(),r=[...s.values()].find(x=>x.type==='outbound-rtp'&&(x.kind==='video'||x.mediaType==='video')&&!x.isRemote);if(!r)return null;const source=s.get(r.mediaSourceId);return {id:r.id,sourceId:source?.id??null,framesEncoded:finite(r.framesEncoded),framesSent:finite(r.framesSent),encodeSeconds:finite(r.totalEncodeTime),sourceFrames:finite(source?.frames),configuredBitrate:finite(pc.getSenders().find(x=>x.track?.kind==='video')?.getParameters()?.encodings?.[0]?.maxBitrate),cpuSeconds:finite(r.qualityLimitationDurations?.cpu),bandwidthSeconds:finite(r.qualityLimitationDurations?.bandwidth),bytesSent:finite(r.bytesSent)};}catch{return null;}}
 function encoderDelta(a,b){if(!a||!b||a.id!==b.id)return null;return Object.fromEntries(['framesEncoded','framesSent','encodeSeconds','sourceFrames','cpuSeconds','bandwidthSeconds','bytesSent'].map(k=>[k,a[k]!==null&&b[k]!==null&&b[k]>=a[k]&&(k!=='sourceFrames'||a.sourceId===b.sourceId)?Number((b[k]-a[k]).toFixed(4)):null]));}
 async function add(code){const pc=new RTCPeerConnection(directConfig()),video=document.createElement('video');video.muted=true;video.autoplay=true;video.playsInline=true;peers.push(pc);
  const viewer=(rejoinTrial?createSyntheticRejoinViewer:createLanViewer)({api:faultApi,onRecovery:v=>{if(!v)recovered.viewer++;},interval:count===30?8000:count===20?5000:2500,makePeer:()=>pc,onTrack:t=>{video.srcObject=new MediaStream([t]);void video.play().catch(()=>{});},onEnd:()=>{video.pause();video.srcObject=null;}});
  const row={pc,viewer,video};viewers.push(row);await viewer.join(code);return row;}
 async function denied(code,status){try{await api('join',{code});throw Error('Unexpected admission');}catch(e){if(e.status!==status)throw e;}}
 try{
  host=createLanHost({api:faultApi,onRecovery:v=>{if(!v)recovered.host++;},stream,quality:profile,interval:1000,adaptive:false,makeGroup:o=>holdMs===1800000?createLongCapacityTrialGroup({...o,makePeer:makeSenderPeer}):createCapacityTrialGroup(count,{...o,experimentalMaintainResolution:resolution===720,makePeer:makeSenderPeer}),onState:v=>state=v});
  const d=await host.start(key),link=localInvite(location.origin,d.code),code=readLocalInvite(link,location.origin);
  if(d.limit!==count||!code||holdMs===1800000&&d.expires-Date.now()<2600000)throw Error('Trial capacity mismatch');
  for(let i=0;i<count;i++)await add(code);
  await until(async()=>state?.slots.filter(x=>x.state==='connected').length===count&&(await Promise.all(viewers.map(r=>getStats(r.pc)))).every(v=>v.connected&&v.direct&&v.frames>=3));
  await denied(code,409);
  // Actual leave, rotate, lock, stale invite rejection, then refill one released slot.
  await host.setAdmission(true);const next=await host.rotateInvite();
  let active=viewers;
  if(count===30&&!rejoinTrial){
   // A 30-slot room exhausts the existing 30 lifetime admissions. Do not relax that guard.
   await denied(next,403);await host.setAdmission(false);await denied(code,404);await denied(next,409);
  }else{
   await viewers[0].viewer.stop();await until(()=>state?.count===count-1);
   await denied(next,403);await host.setAdmission(false);await denied(code,404);
   const replacement=await add(readLocalInvite(localInvite(location.origin,next),location.origin));
   await until(async()=>state?.slots.filter(x=>x.state==='connected').length===count&&(await getStats(replacement.pc)).frames>=3);
   active=viewers.slice(1);
  }
  const rejoinAdmission=rejoinTrial?active.at(-1).viewer.report().admissionSlot:null;if(rejoinTrial&&rejoinAdmission!==31)throw Error('Rejoin slot not confirmed');
  const before=await Promise.all(active.map(r=>getStats(r.pc)));
  const measureMotion=workload==='motion';const encoderBefore=measureMotion?await Promise.all(senders.map(encoderCounters)):null;const drawnBefore=n;
  armed=exerciseRecovery;const begin=performance.now(),rows=before.map((x,i)=>({slot:i+1,first:x.frames,last:x.frames,samples:0,progressSamples:0,stalledSamples:0,disconnectedSamples:0,counterResetSamples:0,fullResolutionSamples:0,standardResolutionSamples:0,codecSamples:0,codec:x.codec,direct:true,width:x.width,height:x.height}));
  while(performance.now()-begin<holdMs){
   check();await wait(3000);const current=await Promise.all(active.map(r=>getStats(r.pc)));
   current.forEach((v,i)=>{const r=rows[i];r.samples++;if(codec==='default'||v.codec?.toUpperCase()==='VIDEO/'+codec)r.codecSamples++;r.codec=v.codec;if(v.width===1920&&v.height===1080)r.fullResolutionSamples++;if(v.width===canvas.width&&v.height===canvas.height)r.standardResolutionSamples++;if(!v.connected)r.disconnectedSamples++;if(v.frames<r.last)r.counterResetSamples++;if(v.connected&&v.frames>r.last)r.progressSamples++;else if(v.connected&&v.frames===r.last)r.stalledSamples++;r.direct=r.direct&&v.direct;r.last=v.frames;r.width=v.width;r.height=v.height;});
  }
  const duration=Math.round(performance.now()-begin),receivers=rows.map(r=>({slot:r.slot,frames:r.last-r.first,samples:r.samples,progressSamples:r.progressSamples,stalledSamples:r.stalledSamples,disconnectedSamples:r.disconnectedSamples,counterResetSamples:r.counterResetSamples,fullResolutionSamples:r.fullResolutionSamples,standardResolutionSamples:r.standardResolutionSamples,codecSamples:r.codecSamples,codec:r.codec,direct:r.direct,width:r.width,height:r.height}));
  const drawnDuringHold=n-drawnBefore;const encoderAfter=measureMotion?await Promise.all(senders.map(encoderCounters)):null;
  const motionDiagnostics=measureMotion?{drawnDuringHold,sourceDrawFps:Number((drawnDuringHold/(duration/1000)).toFixed(3)),logicalCores:navigator.hardwareConcurrency??null,senders:encoderBefore.map((a,i)=>({slot:i+1,configuredBitrateBefore:a?.configuredBitrate??null,configuredBitrateAfter:encoderAfter[i]?.configuredBitrate??null,...encoderDelta(a,encoderAfter[i])}))}:null;
  const passed=receivers.every(r=>r.direct&&r.samples>=holdMs/3000&&r.progressSamples===r.samples&&r.frames>=duration/1000);
  const qualityTarget=profile==='detail'?receivers.every(r=>r.fullResolutionSamples>=Math.ceil(r.samples*.9)&&r.frames/(duration/1000)>=8):null;
  const standardTarget=count===30?receivers.every(r=>r.frames/(duration/1000)>=8&&r.standardResolutionSamples>=Math.ceil(r.samples*.9)&&r.width===canvas.width&&r.height===canvas.height):null;
  const recoveryPassed=!exerciseRecovery||faults.host===1&&faults.viewer===1&&recovered.host===1&&recovered.viewer===1;
  const h=host.report(),reports=active.map(r=>r.viewer.report()),resolutionPreference=resolution===720?h.receivers.filter(x=>reports.some(r=>r.admissionSlot===x.admissionSlot)).map(x=>({slot:x.slot,status:x.resolutionPreference})):null;const evidenceMatched=typeof h.trialId==='string'&&reports.every(r=>r.trialId===h.trialId&&h.receivers.some(x=>x.admissionSlot===r.admissionSlot&&x.connected))&&new Set(reports.map(r=>r.admissionSlot)).size===count;
  await host.stop();await until(()=>active.every(r=>r.video.srcObject===null),15000);
  return {scope:'same-browser-http-signaling-synthetic',result:passed&&evidenceMatched&&recoveryPassed?'passed':'not-passed',recovery:{exercised:exerciseRecovery,passed:recoveryPassed,hostFaults:faults.host,viewerFaults:faults.viewer},profile,workload,motionDiagnostics,requestedBitrate:bitrate,longTrial:holdMs===1800000,requestedHoldMs:holdMs,requestedCodec:codec,qualityTarget,standardTarget,resolutionPreference,sourceWidth:canvas.width,sourceHeight:canvas.height,evidenceMatched,count,holdMs:duration,setupMs:Math.round(begin-started),rejoin:count!==30||rejoinTrial,rejoinTrial,rejoinAdmission,lock:true,oldInviteRejected:true,fullRoomRejected:true,allEnded:true,minFrames:Math.min(...receivers.map(r=>r.frames)),receivers};
 }finally{clearInterval(drawing);await host?.stop();await Promise.allSettled(viewers.map(r=>r.viewer.stop()));for(const pc of peers)pc.close();stream.getTracks().forEach(t=>t.stop());}
}
