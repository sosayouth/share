import {newSession,directConfig,encodeSignal,decodeSignal,gatherIce} from './direct-protocol.js';
import {qualityProfile,sendOptions,setCaptureHint,preferDetailResolution,preferDetailCodec} from './quality.js';
import {peerMetrics,createRatePolicy,applyRateCap} from './peer-monitor.js';
export const GROUP_LIMIT=3, GROUP_MS=15*60*1000, OFFER_MS=5*60*1000;
function createBoundedGroup(capacity,{stream,quality='standard',adaptive=true,makePeer=()=>new RTCPeerConnection(directConfig()),gather=gatherIce,now=Date.now,setTimer=setTimeout,clearTimer=clearTimeout,onChange=()=>{},onEnd=()=>{}}={}){
 qualityProfile(quality);
 const track=stream?.getVideoTracks?.()[0];
 if(!track||track.readyState==='ended'||stream.getTracks().some(t=>t.kind!=='video')||stream.getVideoTracks().length!==1)throw Error('영상 트랙 하나가 필요합니다.');
 const hintApplied=setCaptureHint(track,quality);
 const slots=new Map(),history=[];let closed=false,sequence=0,sampling=false,endedAt=null,peak=0;
 const started=now(),deadline=started+GROUP_MS;
 const snapshot=()=>({closed,deadline,quality,hintApplied,paused:!closed&&track.enabled===false,count:slots.size,slots:[...slots.values()].map(x=>({id:x.id,state:x.state,offer:x.offer,expires:x.expires,cap:x.policy.cap,metrics:x.metrics,metricsAt:x.metricsAt,adjustments:x.adjustments,resolutionPreference:x.resolutionPreference,codecPreference:x.codecPreference}))});
 const changed=()=>{peak=Math.max(peak,[...slots.values()].filter(x=>x.state==='connected').length);onChange(snapshot());};
 const record=x=>({slot:x.id,connected:x.connected,adjustments:x.adjustments,finalCapKbps:x.policy.cap/1000,metrics:x.metrics,resolutionPreference:x.resolutionPreference,codecPreference:x.codecPreference});
 const report=()=>({format:'SHARE_GROUP_V1',quality,hintApplied,adaptive:!!adaptive,durationMs:Math.max(0,(endedAt??now())-started),peakConnected:peak,totalSlots:sequence,ended:closed,receivers:[...history,...[...slots.values()].map(record)].map(x=>structuredClone(x))});
 const live=x=>!closed&&now()<deadline&&now()<x.expires&&slots.get(x.id)===x&&!x.abort.signal.aborted;
 function remove(id){const x=slots.get(id);if(!x)return false;slots.delete(id);history.push(record(x));if(history.length>30)history.shift();x.abort.abort();clearTimer(x.timer);x.pc.onconnectionstatechange=null;x.pc.close();x.offer='';changed();return true;}
 function end(reason='전체 종료'){if(closed)return;closed=true;endedAt=now();clearTimer(timer);track.removeEventListener?.('ended',onEnded);for(const id of [...slots.keys()])remove(id);stream.getTracks().forEach(t=>t.stop());changed();onEnd(reason);}
 const onEnded=()=>end('화면 공유 종료');
 const timer=setTimer(()=>end('15분 시험시간 종료'),GROUP_MS);track.addEventListener?.('ended',onEnded,{once:true});
 function ensure(x){if(!live(x))throw Error('공유방 또는 참여 슬롯이 종료되었습니다.');}
 async function add(){
  if(closed||now()>=deadline)throw Error('공유방 종료');
  if(slots.size>=capacity)throw Error('최대 '+capacity+'명까지 연결할 수 있습니다.');
  const pc=makePeer(),id=++sequence,x={id,pc,session:newSession(),abort:new AbortController(),state:'preparing',offer:'',expires:Math.min(deadline,now()+OFFER_MS),timer:null,applied:false,busy:false,sender:null,metrics:null,metricsAt:null,metricEpoch:0,previous:null,policy:createRatePolicy(quality,{enabled:adaptive,now}),adjustments:0,connected:false,resolutionPreference:'not-requested',codecPreference:'not-requested'};
  slots.set(id,x);x.timer=setTimer(()=>remove(id),Math.max(0,x.expires-now()));
  pc.onconnectionstatechange=()=>{if(!live(x))return;const s=pc.connectionState;if(s==='connected'){x.connected=true;clearTimer(x.timer);x.expires=deadline;x.offer='';}if(['failed','closed'].includes(s)){remove(id);return;}if(s!==x.state){x.metricEpoch++;x.metricsAt=null;x.previous=null;x.policy.reset();}x.state=s;changed();};
  changed();
  try{const transceiver=pc.addTransceiver(track,sendOptions(quality));x.sender=transceiver?.sender;x.codecPreference=preferDetailCodec(transceiver,quality);await pc.setLocalDescription(await pc.createOffer());ensure(x);await gather(pc,{signal:x.abort.signal});ensure(x);x.offer=encodeSignal({session:x.session,type:'offer',sdp:pc.localDescription.sdp,created:now()});x.state='waiting-answer';changed();return {id,offer:x.offer};}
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
 function setPaused(value){
  if(closed||now()>=deadline||track.readyState==='ended'||typeof value!=='boolean')throw Error('송출 상태 변경 불가');
  track.enabled=!value;changed();return track.enabled===false;
 }
 return {add,answer,remove,end,snapshot,sample,report,setPaused};
}

// The production entry always retains the three-viewer cap.
export function createDirectGroup(options){return createBoundedGroup(GROUP_LIMIT,options);}
// Only the synthetic capacity lab calls this entry; not linked to LAN admission.
export function createCapacityTrialGroup(count,options){if(![5,10,20].includes(count))throw Error('합성 확대 시험 정원 오류');return createBoundedGroup(count,options);}
