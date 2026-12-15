import {directConfig,decodeSignal,encodeSignal,gatherIce} from './direct-protocol.js';
import {createDirectGroup} from './direct-group.js';
export function makeLanApi({transport=fetch}={}){
 return async (op,fields={})=>{const r=await transport('./api/signal',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({op,...fields}),cache:'no-store',credentials:'omit',redirect:'error',signal:AbortSignal.timeout(8000)});const d=await r.json();if(!r.ok)throw Error(typeof d.error==='string'?d.error:'신호 서버 오류');return d;};
}
export function localInvite(origin,code){if(!/^[a-f0-9]{32}$/.test(code))throw Error('참여코드 오류');const u=new URL('/lan.html',origin);u.hash='room='+code;return u.href;}
export function readLocalInvite(raw,origin){if(/^[a-f0-9]{32}$/.test(raw))return raw;try{const u=new URL(raw,origin),b=new URL(origin);const c=new URLSearchParams(u.hash.slice(1)).get('room');return u.origin===b.origin&&u.pathname==='/lan.html'&&!u.search&&/^[a-f0-9]{32}$/.test(c??'')?c:null;}catch{return null;}}
export function createLanHost({api,stream,quality='standard',onState=()=>{},onEnd=()=>{},interval=1000}={}){
 let token=null,group=null,timer=null,monitor=null,stopped=false,flight=null,closing=null,slots=new Map();
 const check=()=>{if(stopped)throw Error('공유 종료');};
 function stop(reason='공유 종료'){
  if(closing)return closing;stopped=true;clearTimeout(timer);clearInterval(monitor);group?.end();stream?.getTracks().forEach(t=>t.stop());
  closing=(async()=>{try{await flight;}catch{}if(token)try{await api('stop',{token});}catch{}token=null;onEnd(reason);})();return closing;
 }
 async function tick(){
  const d=await api('host-poll',{token});check();
  const ids=new Set(d.slots.map(x=>x.id));
  for(const [id,local] of slots)if(!ids.has(id)){group.remove(local);slots.delete(id);}
  for(const x of d.slots){
   check();
   try{
    if(x.phase==='pending'&&!slots.has(x.id)){const a=await group.add();check();slots.set(x.id,a.id);await api('offer',{token,id:x.id,signal:a.offer});}
    else if(x.phase==='answered'){const id=slots.get(x.id);if(!id)throw Error('슬롯 없음');await group.answer(id,x.answer);check();await api('ack',{token,id:x.id});}
    else if(slots.has(x.id)&&!group.snapshot().slots.some(y=>y.id===slots.get(x.id))){slots.delete(x.id);await api('remove',{token,id:x.id});}
   }catch(e){if(stopped)throw e;const id=slots.get(x.id);if(id)group.remove(id);slots.delete(x.id);await api('remove',{token,id:x.id});}
  }
  onState(group.snapshot());
 }
 function schedule(){if(stopped)return;timer=setTimeout(()=>{flight=tick();flight.then(()=>schedule(),()=>{void stop('신호 연결 종료');});},interval);}
 async function start(key){
  try{if(stopped||group)throw Error('공유 상태 오류');group=createDirectGroup({stream,quality,onChange:onState,onEnd:()=>{if(!stopped)void stop();}});flight=(async()=>{const d=await api('start',{key});token=d.token;check();return d;})();const d=await flight;schedule();monitor=setInterval(()=>{if(!stopped)void group.sample();},3000);return d;}
  catch(e){await stop();throw e;}
 }
 return {start,stop};
}
export function createLanViewer({api,makePeer=()=>new RTCPeerConnection(directConfig()),onTrack=()=>{},onState=()=>{},onEnd=()=>{},interval=1000}={}){
 let token=null,pc=null,stopped=false,timer=null,flight=null,closing=null,answered=false,deadline=0;const abort=new AbortController();
 const check=()=>{if(stopped)throw Error('참여 종료');};
 function stop(reason='참여 종료'){
  if(closing)return closing;stopped=true;abort.abort();clearTimeout(timer);pc?.close();
  closing=(async()=>{try{await flight;}catch{}if(token)try{await api('leave',{token});}catch{}token=null;onEnd(reason);})();return closing;
 }
 async function tick(){if(Date.now()>=deadline)throw Error('공유 종료');const d=await api('viewer-poll',{token});check();if(d.phase==='offered'&&!answered){const m=decodeSignal(d.offer,{type:'offer'});await pc.setRemoteDescription({type:'offer',sdp:m.sdp});check();await pc.setLocalDescription(await pc.createAnswer());await gatherIce(pc,{signal:abort.signal});check();await api('answer',{token,signal:encodeSignal({session:m.session,type:'answer',sdp:pc.localDescription.sdp})});answered=true;} }
 function schedule(){if(stopped)return;timer=setTimeout(()=>{flight=tick();flight.then(()=>schedule(),()=>{void stop('공유방 종료 또는 신호 연결 오류');});},interval);}
 async function join(code){try{if(stopped||pc)throw Error('참여 상태 오류');pc=makePeer();pc.ontrack=e=>{if(!stopped&&e.track.kind==='video'){e.track.onended=()=>{void stop('영상 종료');};onTrack(e.track);}};pc.onconnectionstatechange=()=>{if(!stopped){onState(pc.connectionState);if(['failed','closed'].includes(pc.connectionState))void stop('직접 연결 실패');}};flight=(async()=>{const d=await api('join',{code});token=d.token;deadline=d.expires;check();return d;})();await flight;schedule();}catch(e){await stop();throw e;}}
 return {join,stop};
}
