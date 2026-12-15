import {createCapacityTrialGroup} from './direct-group.js';
import {measuredVideoCodec} from './quality.js';
import {directConfig,decodeSignal,encodeSignal,gatherIce,selectedRoute} from './direct-protocol.js';
export const CAPACITY_COUNTS=Object.freeze([5,10,20]);
export function capacitySummary({count,setupMs,holdMs,receivers,profile='standard',encoder=null}){
 if(!CAPACITY_COUNTS.includes(count)||!Array.isArray(receivers)||receivers.length!==count)throw Error('시험 결과 불완전');
 if(!['standard','detail'].includes(profile)||profile==='detail'&&count===20)throw Error('시험 품질 오류');
 const ids=new Set(receivers.map(r=>r.slot));
 if(ids.size!==count||receivers.some(r=>!Number.isInteger(r.slot)||r.slot<1||r.slot>count||!Number.isFinite(r.framesDuringHold)||r.framesDuringHold<0||!Number.isFinite(r.activeSamples)||!Number.isFinite(r.samples)||r.samples<1||r.activeSamples<0||r.activeSamples>r.samples))throw Error('시험 결과 오류');
 const targetMs=count===20?60000:20000;
 const passed=Number.isFinite(holdMs)&&holdMs>=targetMs&&receivers.every(r=>r.framesDuringHold>=targetMs/1000&&r.samples>=targetMs/2000&&r.activeSamples===r.samples&&r.direct===true);
 const qualityTarget=profile==='detail'?receivers.every(r=>Number.isInteger(r.fullResolutionSamples)&&r.fullResolutionSamples>=Math.ceil(r.samples*.9)&&r.framesDuringHold/(holdMs/1000)>=8):null;
 return {format:'SHARE_CAPACITY_V1',profile,qualityTarget,encoder,scope:'same-browser-synthetic-only',result:passed?'passed':'not-passed',count,setupMs,holdMs,minFrames:Math.min(...receivers.map(r=>r.framesDuringHold)),meanFps:Math.round(receivers.reduce((s,r)=>s+r.framesDuringHold,0)/count/(holdMs/1000)*100)/100,receivers};
}
const delay=ms=>new Promise(r=>setTimeout(r,ms));
export async function runCapacityTrial({count,profile='standard',signal,onProgress=()=>{}}={}){
 if(!CAPACITY_COUNTS.includes(count))throw Error('5명·10명·20명 합성 시험만 지원합니다.');
 if(!['standard','detail'].includes(profile)||profile==='detail'&&count===20)throw Error('시험 품질 오류');
 if(!isSecureContext||!window.RTCPeerConnection)throw Error('브라우저 시험 미지원');
 const canvas=document.createElement('canvas');canvas.width=profile==='detail'?1920:640;canvas.height=profile==='detail'?1080:360;
 const ctx=canvas.getContext('2d');if(!ctx||!canvas.captureStream)throw Error('합성 영상 미지원');
 let n=0;const draw=()=>{ctx.fillStyle='#15344b';ctx.fillRect(0,0,canvas.width,canvas.height);ctx.fillStyle='#ffffff';ctx.font='28px sans-serif';ctx.fillText('SHARE CAPACITY TEST '+n,24,40);ctx.fillStyle='#41baaa';ctx.fillRect((n++*13)%(canvas.width-120),90,100,100);if(profile==='detail'){ctx.font='20px monospace';ctx.fillStyle='#fff';for(let y=160;y<canvas.height;y+=32)ctx.fillText('SHARE 1080p detail sample | '+y+' | '+n,40,y);}};
 draw();const drawing=setInterval(draw,100);
 let stream=null,group=null;const peers=[],sinks=[];const started=performance.now(),controller=new AbortController();
 const abort=()=>controller.abort();signal?.addEventListener('abort',abort,{once:true});if(signal?.aborted)abort();
 const targetMs=count===20?60000:20000;
 const timeout=setTimeout(abort,count===20?150000:90000);
 const check=()=>{if(controller.signal.aborted)throw Error('시험 취소 또는 시간 초과');};
 async function stats(pc){
  const report=await pc.getStats(),v=[...report.values()].find(x=>x.type==='inbound-rtp'&&(x.kind==='video'||x.mediaType==='video'));
  const route=await selectedRoute({getStats:async()=>report});
  return {codec:measuredVideoCodec(report,v),frames:v?.framesDecoded??0,width:v?.frameWidth??null,height:v?.frameHeight??null,direct:route?.local==='host'&&route?.remote==='host'&&route?.protocol==='udp',connected:pc.connectionState==='connected'};
 }
 try{
  stream=canvas.captureStream(10);group=createCapacityTrialGroup(count,{stream,quality:profile,adaptive:false});
  // Limit simultaneous ICE setup to avoid an unbounded burst.
  for(let i=0;i<count;i++){
   check();const pc=new RTCPeerConnection(directConfig());peers.push(pc);
   pc.ontrack=e=>{if(controller.signal.aborted)return;const v=document.createElement('video');v.muted=true;v.autoplay=true;v.playsInline=true;v.srcObject=new MediaStream([e.track]);sinks.push(v);void v.play().catch(()=>{});};
   const a=await group.add();check();const m=decodeSignal(a.offer,{type:'offer'});
   await pc.setRemoteDescription({type:'offer',sdp:m.sdp});await pc.setLocalDescription(await pc.createAnswer());
   await gatherIce(pc,{signal:controller.signal});check();await group.answer(a.id,encodeSignal({session:m.session,type:'answer',sdp:pc.localDescription.sdp}));onProgress('연결 협상 '+(i+1)+' / '+count);
  }
  let before;const waitUntil=performance.now()+25000;
  for(;;){check();before=await Promise.all(peers.map(stats));if(before.every(x=>x.connected&&x.direct&&x.frames>=3))break;if(performance.now()>waitUntil)throw Error('초기 영상 수신 검증 실패');await delay(200);}
  const holdStart=performance.now(),setupMs=Math.round(holdStart-started),tracking=before.map((x,i)=>({slot:i+1,initial:x.frames,last:x.frames,activeSamples:0,samples:0,fullResolutionSamples:0,h264Samples:0,codec:x.codec,direct:true,width:x.width,height:x.height}));
  while(performance.now()-holdStart<targetMs){
   check();await delay(2000);check();const current=await Promise.all(peers.map(stats));
   current.forEach((v,i)=>{const r=tracking[i];r.samples++;r.codec=v.codec;if(v.codec==='H264')r.h264Samples++;if(v.width===1920&&v.height===1080)r.fullResolutionSamples++;if(v.connected&&v.frames>r.last)r.activeSamples++;r.direct=r.direct&&v.direct;r.last=v.frames;r.width=v.width;r.height=v.height;});
   onProgress('동시 수신 유지 '+Math.min(targetMs/1000,Math.round((performance.now()-holdStart)/1000))+' / '+targetMs/1000+'초');
  }
  const holdMs=Math.round(performance.now()-holdStart);
  const final=group.snapshot();const encoder={hintApplied:final.hintApplied,preferences:final.slots.map(x=>x.resolutionPreference),codecPreferences:final.slots.map(x=>x.codecPreference)};
  return capacitySummary({count,setupMs,holdMs,profile,encoder,receivers:tracking.map(r=>({slot:r.slot,framesDuringHold:r.last-r.initial,activeSamples:r.activeSamples,samples:r.samples,fullResolutionSamples:r.fullResolutionSamples,h264Samples:r.h264Samples,codec:r.codec,direct:r.direct,width:r.width,height:r.height}))});
 }finally{controller.abort();clearTimeout(timeout);signal?.removeEventListener('abort',abort);clearInterval(drawing);group?.end();for(const v of sinks){v.pause();v.srcObject=null;}for(const pc of peers)pc.close();stream?.getTracks().forEach(t=>t.stop());}
}
