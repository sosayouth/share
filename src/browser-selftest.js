import {createDirectGroup,GROUP_LIMIT} from './direct-group.js';
import {directConfig,decodeSignal,encodeSignal,gatherIce,selectedRoute} from './direct-protocol.js';
export async function runBrowserSelfTest({count=GROUP_LIMIT,signal,onProgress=()=>{}}={}){
 if(!Number.isInteger(count)||count<1||count>GROUP_LIMIT)throw Error('시험 정원 오류');
 const canvas=document.createElement('canvas');canvas.width=640;canvas.height=360;
 if(!canvas.captureStream||!window.RTCPeerConnection||!window.isSecureContext)throw Error('브라우저 기술시험 미지원');
 const ctx=canvas.getContext('2d');if(!ctx)throw Error('시험 영상 생성 불가');
 let n=0;const draw=()=>{ctx.fillStyle='#15344b';ctx.fillRect(0,0,640,360);ctx.fillStyle='#ffffff';ctx.font='36px sans-serif';ctx.fillText('SHARE TEST',30,60);ctx.fillStyle='#41baaa';ctx.fillRect((n++*11)%540,110,100,100);};
 draw();const drawing=setInterval(draw,100);let stream=null,group=null;const peers=[],sinks=[];
 const start=performance.now(),results=[];const check=()=>{if(signal?.aborted)throw Error('시험 취소');if(performance.now()-start>45000)throw Error('45초 시험시간 초과');};
 try{
  stream=canvas.captureStream(10);group=createDirectGroup({stream});
  const jobs=Array.from({length:count},async(_,i)=>{check();const pc=new RTCPeerConnection(directConfig());peers.push(pc);pc.ontrack=e=>{const video=document.createElement('video');video.muted=true;video.autoplay=true;video.playsInline=true;video.srcObject=new MediaStream([e.track]);sinks.push(video);void video.play().catch(()=>{});};const {id,offer}=await group.add();check();const m=decodeSignal(offer,{type:'offer'});await pc.setRemoteDescription({type:'offer',sdp:m.sdp});await pc.setLocalDescription(await pc.createAnswer());await gatherIce(pc,{signal});check();await group.answer(id,encodeSignal({session:m.session,type:'answer',sdp:pc.localDescription.sdp}));onProgress('수신자 '+(i+1)+' 협상 완료');return {pc,i};});
  const receivers=await Promise.all(jobs);
  while(results.length<count){check();for(const {pc,i} of receivers){if(results.some(r=>r.slot===i+1))continue;if(pc.connectionState==='failed'||pc.connectionState==='closed')throw Error('수신자 연결 실패');const stats=await pc.getStats(),video=[...stats.values()].find(r=>r.type==='inbound-rtp'&&(r.kind==='video'||r.mediaType==='video')&&r.framesDecoded>=3);if(!video)continue;const route=await selectedRoute(pc);if(!route||route.local==='relay'||route.remote==='relay')throw Error('직접 경로 검증 실패');results.push({slot:i+1,framesDecoded:video.framesDecoded,width:video.frameWidth??null,height:video.frameHeight??null,route,observedMs:Math.round(performance.now()-start)});onProgress('수신자 '+(i+1)+' 실제 영상 확인');}if(results.length<count)await new Promise(r=>setTimeout(r,200));}
  return {result:'passed',scope:'same-browser-loopback',viewers:count,receivers:results.sort((a,b)=>a.slot-b.slot),durationMs:Math.round(performance.now()-start)};
 }finally{clearInterval(drawing);group?.end();for(const video of sinks){video.pause();video.srcObject=null;}for(const pc of peers)pc.close();stream?.getTracks().forEach(t=>t.stop());}
}
