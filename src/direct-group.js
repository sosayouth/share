import {newSession,directConfig,encodeSignal,decodeSignal,gatherIce} from './direct-protocol.js';
import {qualityProfile,sendOptions} from './quality.js';
export const GROUP_LIMIT=3, GROUP_MS=15*60*1000, OFFER_MS=5*60*1000;
export function createDirectGroup({stream,quality='standard',makePeer=()=>new RTCPeerConnection(directConfig()),gather=gatherIce,now=Date.now,setTimer=setTimeout,clearTimer=clearTimeout,onChange=()=>{},onEnd=()=>{}}={}){
 qualityProfile(quality);
 const track=stream?.getVideoTracks?.()[0];
 if(!track||track.readyState==='ended'||stream.getTracks().some(t=>t.kind!=='video')||stream.getVideoTracks().length!==1)throw Error('영상 트랙 하나가 필요합니다.');
 const slots=new Map();let closed=false,sequence=0;
 const deadline=now()+GROUP_MS;
 const snapshot=()=>({closed,deadline,quality,count:slots.size,slots:[...slots.values()].map(x=>({id:x.id,state:x.state,offer:x.offer,expires:x.expires}))});
 const changed=()=>onChange(snapshot());
 const live=x=>!closed&&now()<deadline&&now()<x.expires&&slots.get(x.id)===x&&!x.abort.signal.aborted;
 function remove(id){const x=slots.get(id);if(!x)return false;slots.delete(id);x.abort.abort();clearTimer(x.timer);x.pc.onconnectionstatechange=null;x.pc.close();x.offer='';changed();return true;}
 function end(reason='전체 종료'){if(closed)return;closed=true;clearTimer(timer);track.removeEventListener?.('ended',onEnded);for(const id of [...slots.keys()])remove(id);stream.getTracks().forEach(t=>t.stop());changed();onEnd(reason);}
 const onEnded=()=>end('화면 공유 종료');
 const timer=setTimer(()=>end('15분 시험시간 종료'),GROUP_MS);track.addEventListener?.('ended',onEnded,{once:true});
 function ensure(x){if(!live(x))throw Error('공유방 또는 참여 슬롯이 종료되었습니다.');}
 async function add(){
  if(closed||now()>=deadline)throw Error('공유방 종료');
  if(slots.size>=GROUP_LIMIT)throw Error('최대 3명까지 연결할 수 있습니다.');
  const pc=makePeer(),id=++sequence,x={id,pc,session:newSession(),abort:new AbortController(),state:'preparing',offer:'',expires:Math.min(deadline,now()+OFFER_MS),timer:null,applied:false,busy:false};
  slots.set(id,x);x.timer=setTimer(()=>remove(id),Math.max(0,x.expires-now()));
  pc.onconnectionstatechange=()=>{if(!live(x))return;const s=pc.connectionState;if(s==='connected'){clearTimer(x.timer);x.expires=deadline;x.offer='';}if(['failed','closed'].includes(s)){remove(id);return;}x.state=s;changed();};
  changed();
  try{pc.addTransceiver(track,sendOptions(quality));await pc.setLocalDescription(await pc.createOffer());ensure(x);await gather(pc,{signal:x.abort.signal});ensure(x);x.offer=encodeSignal({session:x.session,type:'offer',sdp:pc.localDescription.sdp,created:now()});x.state='waiting-answer';changed();return {id,offer:x.offer};}
  catch(e){remove(id);throw e;}
 }
 async function answer(id,raw){const x=slots.get(id);if(!x||!live(x)||now()>=x.expires||x.applied||x.busy||!x.offer)throw Error('응답 적용 불가');const m=decodeSignal(raw,{type:'answer',session:x.session,now:now()});x.busy=true;
  try{await x.pc.setRemoteDescription({type:'answer',sdp:m.sdp});ensure(x);x.applied=true;x.offer='';if(x.state!=='connected')x.state='connecting';changed();}
  catch(e){remove(id);throw e;}finally{x.busy=false;}
 }
 return {add,answer,remove,end,snapshot};
}
