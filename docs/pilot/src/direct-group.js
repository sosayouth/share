import {newSession,directConfig,encodeSignal,decodeSignal,gatherIce} from './direct-protocol.js?v=25r1';
import {qualityProfile,sendOptions,setCaptureHint,preferDetailResolution,preferDetailCodec} from './quality.js?v=25r1';
import {peerMetrics,createRatePolicy,applyRateCap} from './peer-monitor.js?v=25r1';
export const GROUP_LIMIT=3, GROUP_MS=15*60*1000, OFFER_MS=5*60*1000;
function blankVideo(source){
 const c=document.createElement('canvas'),settings=source.getSettings?.()??{};
 // Small black frames are deliberate: no captured screen content is used.
 c.width=Math.max(2,Math.min(320,settings.width||320));c.height=Math.max(2,Math.min(180,settings.height||180));
 const ctx=c.getContext('2d');if(!ctx)throw Error('검은 영상 생성 불가');
 let frame=0;const paint=()=>{ctx.fillStyle=(frame++%2===0?'#000000':'#080808');ctx.fillRect(0,0,c.width,c.height);};
 paint();const stream=c.captureStream(5),track=stream.getVideoTracks()[0];
 if(!track){stream.getTracks().forEach(t=>t.stop());throw Error('검은 영상 트랙 생성 불가');}
 const timer=setInterval(()=>{track.requestFrame?.();paint();},200);
 track.requestFrame?.();paint();
 return {track,close(){clearInterval(timer);stream.getTracks().forEach(t=>t.stop());c.width=c.height=0;}};
}
function createBoundedGroup(capacity,{roomMs=GROUP_MS,stream,quality='standard',adaptive=true,makePeer=()=>new RTCPeerConnection(directConfig()),gather=gatherIce,now=Date.now,setTimer=setTimeout,clearTimer=clearTimeout,onChange=()=>{},onEnd=()=>{},makeBlank=blankVideo}={}){
 qualityProfile(quality);
 const validSource=s=>{const t=s?.getVideoTracks?.()[0];if(!t||t.readyState==='ended'||s.getTracks().some(x=>x.kind!=='video')||s.getVideoTracks().length!==1)throw Error('영상 트랙 하나가 필요합니다.');return t;};
 let sourceStream=stream,track=validSource(stream),hintApplied=setCaptureHint(track,quality),pendingSource=null;
 let blank=null,paused=false,switching=false;
 const slots=new Map(),history=[];let closed=false,sequence=0,sampling=false,endedAt=null,peak=0;
 const started=now(),deadline=started+roomMs;
 const snapshot=()=>({closed,deadline,quality,hintApplied,paused:!closed&&paused,count:slots.size,slots:[...slots.values()].map(x=>({id:x.id,state:x.state,offer:x.offer,expires:x.expires,cap:x.policy.cap,metrics:x.metrics,metricsAt:x.metricsAt,adjustments:x.adjustments,resolutionPreference:x.resolutionPreference,codecPreference:x.codecPreference}))});
 const changed=()=>{peak=Math.max(peak,[...slots.values()].filter(x=>x.state==='connected').length);onChange(snapshot());};
 const record=x=>({slot:x.id,connected:x.connected,adjustments:x.adjustments,finalCapKbps:x.policy.cap/1000,metrics:x.metrics,resolutionPreference:x.resolutionPreference,codecPreference:x.codecPreference});
 const report=()=>({format:'SHARE_GROUP_V1',quality,hintApplied,adaptive:!!adaptive,durationMs:Math.max(0,(endedAt??now())-started),peakConnected:peak,totalSlots:sequence,ended:closed,receivers:[...history,...[...slots.values()].map(record)].map(x=>structuredClone(x))});
 const live=x=>!closed&&now()<deadline&&now()<x.expires&&slots.get(x.id)===x&&!x.abort.signal.aborted;
 function remove(id){const x=slots.get(id);if(!x)return false;slots.delete(id);history.push(record(x));if(history.length>120)history.shift();x.abort.abort();clearTimer(x.timer);x.pc.onconnectionstatechange=null;x.pc.close();x.offer='';changed();return true;}
 function end(reason='전체 종료'){if(closed)return;closed=true;endedAt=now();clearTimer(timer);track.removeEventListener?.('ended',onEnded);blank?.close();blank=null;for(const id of [...slots.keys()])remove(id);sourceStream.getTracks().forEach(t=>t.stop());pendingSource?.getTracks().forEach(t=>t.stop());pendingSource=null;changed();onEnd(reason);}
 const onEnded=()=>end('화면 공유 종료');
 const timer=setTimer(()=>end('공유시간 종료'),roomMs);track.addEventListener?.('ended',onEnded,{once:true});
 function ensure(x){if(!live(x))throw Error('공유방 또는 참여 슬롯이 종료되었습니다.');}
 async function add(){
  if(closed||now()>=deadline||switching)throw Error('공유방 종료 또는 송출 변경 중');
  if(slots.size>=capacity)throw Error('최대 '+capacity+'명까지 연결할 수 있습니다.');
  const pc=makePeer(),id=++sequence,x={id,pc,session:newSession(),abort:new AbortController(),state:'preparing',offer:'',expires:Math.min(deadline,now()+OFFER_MS),timer:null,applied:false,busy:false,sender:null,metrics:null,metricsAt:null,metricEpoch:0,previous:null,policy:createRatePolicy(quality,{enabled:adaptive,now}),adjustments:0,connected:false,resolutionPreference:'not-requested',codecPreference:'not-requested'};
  slots.set(id,x);x.timer=setTimer(()=>remove(id),Math.max(0,x.expires-now()));
  pc.onconnectionstatechange=()=>{if(!live(x))return;const s=pc.connectionState;if(s==='connected'){x.connected=true;clearTimer(x.timer);x.expires=deadline;x.offer='';}if(['failed','closed'].includes(s)){remove(id);return;}if(s!==x.state){x.metricEpoch++;x.metricsAt=null;x.previous=null;x.policy.reset();}x.state=s;changed();};
  changed();
  try{const transceiver=pc.addTransceiver(paused?blank.track:track,sendOptions(quality));x.sender=transceiver?.sender;x.codecPreference=preferDetailCodec(transceiver,quality);await pc.setLocalDescription(await pc.createOffer());ensure(x);await gather(pc,{signal:x.abort.signal});ensure(x);x.offer=encodeSignal({session:x.session,type:'offer',sdp:pc.localDescription.sdp,created:now()});x.state='waiting-answer';changed();return {id,offer:x.offer};}
  catch(e){remove(id);throw e;}
 }
 async function answer(id,raw){const x=slots.get(id);if(!x||!live(x)||now()>=x.expires||x.applied||x.busy||!x.offer)throw Error('응답 적용 불가');const m=decodeSignal(raw,{type:'answer',session:x.session,now:now()});x.busy=true;
  try{await x.pc.setRemoteDescription({type:'answer',sdp:m.sdp});ensure(x);x.resolutionPreference=await preferDetailResolution(x.sender,quality);ensure(x);x.applied=true;x.offer='';if(x.state!=='connected')x.state='connecting';changed();}
  catch(e){remove(id);throw e;}finally{x.busy=false;}
 }
 async function sample(){
  if(closed||sampling)return snapshot();sampling=true;
  try{await Promise.all([...slots.values()].filter(x=>x.state==='connected').map(async x=>{
   const epoch=x.metricEpoch;try{const stats=await x.pc.getStats();if(!live(x)||x.state!=='connected'||epoch!==x.metricEpoch)return;
    const {metrics,next}=peerMetrics(stats,x.previous);x.previous=next;x.metrics=metrics;x.metricsAt=now();
    if(metrics.local==='relay'||metrics.remote==='relay'){remove(x.id);return;}
    const target=x.policy.observe(metrics);
    if(target!==null){const ok=await applyRateCap(x.sender,target);if(!live(x))return;if(ok){x.policy.commit(target);x.adjustments++;}else x.policy.reset();}
   }catch{if(epoch===x.metricEpoch){x.metricsAt=null;x.policy.reset();}}
  }));if(!closed)changed();return snapshot();}finally{sampling=false;}
 }
 // Replace the capture only after a fresh user-authorized source is supplied.
 // LAN host serializes this with offer/answer and pause operations.
 async function replaceSource(nextStream){
  if(nextStream===sourceStream)throw Error('현재 공유 중인 영상입니다.');
  let next;
  try{next=validSource(nextStream);if(closed||switching||now()>=deadline)throw Error('공유방 종료 또는 송출 변경 중');if(next===track)throw Error('현재 공유 중인 영상입니다.');}
  catch(e){nextStream?.getTracks?.().filter(t=>t!==track).forEach(t=>t.stop());throw e;}
  switching=true;pendingSource=nextStream;
  const old=track,oldStream=sourceStream;
  old.enabled=false;next.enabled=false;
  try{
   const hint=setCaptureHint(next,quality);
   if(!paused)await Promise.all([...slots.values()].map(async x=>{if(live(x)){if(!x.sender?.replaceTrack)throw Error('송출 트랙 교체 미지원');await x.sender.replaceTrack(next);}}));
   if(closed||now()>=deadline||next.readyState==='ended'||old.readyState==='ended')throw Error('화면 변경 중 공유 종료');
   old.removeEventListener?.('ended',onEnded);
   sourceStream=nextStream;track=next;hintApplied=hint;pendingSource=null;
   track.addEventListener?.('ended',onEnded,{once:true});
   track.enabled=!paused;
   oldStream.getTracks().forEach(t=>t.stop());
   changed();return true;
  }catch(e){end('공유 화면 변경 실패 · 안전 종료');throw e;}
  finally{switching=false;}
 }
 async function setPaused(value){
  if(closed||switching||now()>=deadline||track.readyState==='ended'||typeof value!=='boolean')throw Error('송출 상태 변경 불가');
  if(value===paused)return paused;
  switching=true;
  // Disable the source first. Explicit black frames replace a retained last frame.
  track.enabled=false;
  try{
   if(value)blank=makeBlank(track);
   const next=value?blank.track:track;
   const current=[...slots.values()];
   await Promise.all(current.map(async x=>{if(live(x)){if(!x.sender?.replaceTrack)throw Error('송출 트랙 교체 미지원');await x.sender.replaceTrack(next);}}));
   if(closed||now()>=deadline||track.readyState==='ended'||next.readyState==='ended')throw Error('송출 변경 중 공유 종료');
   paused=value;
   if(!value){track.enabled=true;blank?.close();blank=null;}
   changed();return paused;
  }catch(e){end('송출 변경 실패 · 안전 종료');throw e;}
  finally{switching=false;}
 }
 return {add,answer,remove,end,snapshot,sample,report,setPaused,replaceSource};
}

// Only the two explicitly supported hosted policies are accepted.
export function createDirectGroup(options={}){const {maxViewers=GROUP_LIMIT,maxMinutes=15,...rest}=options;if(!((maxViewers===3&&maxMinutes===15)||(maxViewers===30&&maxMinutes===240)))throw Error('공유 정원 또는 시간 설정 오류');return createBoundedGroup(maxViewers,{...rest,roomMs:maxMinutes*60000});}
// Only the synthetic capacity lab calls this entry; not linked to LAN admission.
export function createCapacityTrialGroup(count,options){if(![5,10,20].includes(count))throw Error('합성 확대 시험 정원 오류');return createBoundedGroup(count,options);}
