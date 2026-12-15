import {newSession,directConfig,encodeSignal,gatherIce} from './direct-protocol.js';
const validCode=x=>typeof x==='string'&&/^[a-f0-9]{32}$/.test(x);
export function inviteLink(base,code){if(!validCode(code))throw Error('참여코드 오류');const u=new URL('./auto.html',base);u.search='';u.hash='room='+code;return u.href;}
export function parseInvite(raw,base){const x=String(raw??'').trim();if(validCode(x))return x;try{const u=new URL(x,base),b=new URL('./auto.html',base),c=new URLSearchParams(u.hash.slice(1)).get('room');return u.origin===b.origin&&u.pathname===b.pathname&&!u.search&&validCode(c)?c:null;}catch{return null;}}
export function createAutoSession({api,makePeer=()=>new RTCPeerConnection(directConfig()),now=Date.now,onState=()=>{},onTrack=()=>{},onEnd=()=>{},gather=gatherIce}={}){
 let r=null,closing=null;
 const active=x=>r===x&&!x.abort.signal.aborted;
 const state=(x,message)=>{if(active(x))onState(message);};
 function end(reason='연결 종료'){
  if(closing)return closing;
  const x=r;if(!x)return Promise.resolve();
  r=null;x.abort.abort();clearTimeout(x.timer);clearTimeout(x.poll);x.pc.close();x.stream?.getTracks().forEach(t=>t.stop());
  // Block the next session until the previous token has been revoked.
  closing=(async()=>{
   try{await x.pending;}catch{}
   try{await api.close();}catch{}
  })().finally(()=>{closing=null;onEnd(reason);});
  return closing;
 }
 function begin(role,stream=null){
  if(r||closing)throw Error('이전 공유방 종료 중이거나 이미 시험 중');const pc=makePeer(),x={role,pc,stream,abort:new AbortController(),timer:null,poll:null,pending:null,answered:false,deadline:now()+300000};r=x;
  pc.onconnectionstatechange=()=>{if(!active(x))return;state(x,pc.connectionState);if(['failed','closed'].includes(pc.connectionState))void end('직접 연결 실패 또는 종료');};
  pc.ontrack=e=>{if(active(x)&&role==='viewer'&&e.track.kind==='video'){e.track.onended=()=>{if(active(x))void end('수신 영상 종료');};onTrack(e.track);}};
  x.timer=setTimeout(()=>{if(active(x))void end('협상 시간 초과');},300000);
  return x;
 }
 function setDeadline(x,value){
  const t=Date.parse(value);if(!Number.isFinite(t)||t<=now()||t>now()+900000+30000)throw Error('공유방 만료시간 오류');
  x.deadline=t;clearTimeout(x.timer);x.timer=setTimeout(()=>{if(active(x))void end('공유방 만료');},Math.max(0,t-now()));
 }
 async function pollOnce(x){
  if(!active(x))return;
  try{x.pending=api.poll();const d=await x.pending;if(!active(x))return;
   if(x.role==='host'&&!x.answered&&d.answer){await x.pc.setRemoteDescription({type:'answer',sdp:d.answer.sdp});if(!active(x))return;x.answered=true;}
   if(now()>=x.deadline)throw Error('공유방 만료');
   if(active(x))x.poll=setTimeout(()=>void pollOnce(x),x.answered||x.role==='viewer'?15000:4000);
  }catch(e){if(active(x))await end('서버 상태 확인 실패: '+e.message);}
 }
 async function host(secret,stream){
  let x;try{x=begin('host',stream);const track=stream.getVideoTracks()[0];if(!track)throw Error('화면 없음');track.onended=()=>{if(active(x))void end('화면 공유 종료');};x.pc.addTransceiver(track,{direction:'sendonly',sendEncodings:[{maxBitrate:750000}]});
  await x.pc.setLocalDescription(await x.pc.createOffer());await gather(x.pc,{signal:x.abort.signal});if(!active(x))throw Error('취소');
  const raw=encodeSignal({session:newSession(),type:'offer',sdp:x.pc.localDescription.sdp,created:now()});
  x.pending=api.create(secret,raw);const d=await x.pending;if(!active(x))throw Error('취소');setDeadline(x,d.expires);state(x,'수신자 참여 대기');x.poll=setTimeout(()=>void pollOnce(x),4000);return d;
  }catch(e){if(x&&active(x))await end('공유 준비 실패: '+e.message);else if(!x)stream?.getTracks().forEach(t=>t.stop());throw e;}
 }
 async function viewer(code){
  if(!validCode(code))throw Error('참여코드 오류');let x;
  try{x=begin('viewer');x.pending=api.join(code);const d=await x.pending;if(!active(x))throw Error('취소');setDeadline(x,d.expires);
   await x.pc.setRemoteDescription({type:'offer',sdp:d.offer.sdp});if(!active(x))throw Error('취소');await x.pc.setLocalDescription(await x.pc.createAnswer());await gather(x.pc,{signal:x.abort.signal});if(!active(x))throw Error('취소');
   x.pending=api.answer(encodeSignal({session:d.offer.session,type:'answer',sdp:x.pc.localDescription.sdp,created:now()}));await x.pending;if(!active(x))throw Error('취소');state(x,'직접 연결 확인 중');x.poll=setTimeout(()=>void pollOnce(x),15000);return d;
  }catch(e){if(x&&active(x))await end('참여 실패: '+e.message);throw e;}
 }
 return {host,viewer,end};
}
