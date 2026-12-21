import {directConfig,decodeSignal,encodeSignal,gatherIce,selectedRoute} from './direct-protocol.js?v=25r1';
import {createDirectGroup} from './direct-group.js?v=25r1';
import {createTrial,videoSample} from './field-diagnostics.js?v=25r1';
import {createAttendance} from './attendance-r11.js?v=30';
import {pollWithRecovery} from './poll-recovery.js?v=25r1';
// R18: STUN discovers public-facing candidates; media remains encrypted peer-to-peer.
// No TURN credentials, relay endpoints or changes to the legacy LAN-only defaults.
export function internetDirectConfig(){return {...directConfig(),iceServers:[{urls:['stun:stun.cloudflare.com:3478','stun:stun.cloudflare.com:443']}]};}
// Non-trickle ICE: do not send an incomplete host-only SDP while public-facing
// candidates are still gathering. Keep the local fallback when STUN is blocked.
const candidateTypes=pc=>new Set([...String(pc.localDescription?.sdp??'').matchAll(/^a=candidate:[^\r\n]+\btyp (host|srflx|prflx)\b/gm)].map(m=>m[1]));
export async function gatherInternetIce(pc,{signal,timeout=6000,extraTimeout=timeout===6000?6000:0}={}){
 const wait=async ms=>{try{await gatherIce(pc,{signal,timeout:ms});}
 catch(e){if(signal?.aborted||e?.message!=='ICE 후보 수집 시간 초과')throw e;}};
 await wait(timeout);
 let types=candidateTypes(pc);
 if(pc.iceGatheringState!=='complete'&&!types.has('srflx')&&!types.has('prflx')&&extraTimeout>0){
  await wait(extraTimeout);types=candidateTypes(pc);
 }
 if(signal?.aborted)throw Error('연결 취소');
 if(!types.size)throw Error('ICE 후보 수집 시간 초과');
}
export function makeInternetPeer(){return new RTCPeerConnection(internetDirectConfig());}
export function makeLanApi({transport=fetch}={}){
 return async (op,fields={})=>{const r=await transport('./api/signal',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({op,...fields}),cache:'no-store',credentials:'omit',redirect:'error',signal:AbortSignal.timeout(8000)});if(!r.ok){let d;try{d=await r.json();}catch{}const e=Error(typeof d?.error==='string'?d.error:'신호 서버 오류');e.status=r.status;throw e;}return r.json();};
}
export function localInvite(origin,code){if(!/^[a-f0-9]{32}$/.test(code))throw Error('참여코드 오류');const u=new URL('/share/',origin);u.hash='room='+code;return u.href;}
export function readLocalInvite(raw,origin){if(typeof raw!=='string'||raw.length>512)return null;raw=raw.trim();if(/^(?:\d{6}|[a-f0-9]{32})$/.test(raw))return raw;try{const u=new URL(raw,origin),b=new URL(origin);if(u.origin!==b.origin||!['/share/','/share/index.html','/share/pilot/lan.html'].includes(u.pathname)||u.username||u.password)return null;const joins=u.searchParams.getAll('join');if(joins.length>1||(joins.length===1&&!/^\d{6}$/.test(joins[0])))return null;if(/^#room=[a-f0-9]{32}$/.test(u.hash))return u.hash.slice(6);if(u.hash.startsWith('#room='))return null;if(joins.length===1)return joins[0];return null;}catch{return null;}}
// Safe, fixed guidance; never echo server bodies or retain an invite for automatic replay.
export function viewerJoinHint(status){return ({403:'신규 참여가 잠겨 있거나 허용되지 않습니다. 발표자에게 참여 허용을 요청하세요.',404:'공유방을 찾을 수 없습니다. 현재 공유 중인지, 참여 코드가 맞는지 확인하세요.',409:'수신 정원이 찼거나 공유 상태가 변경되었습니다. 발표자에게 확인하세요.',429:'참여 요청 제한에 도달했습니다. 반복 요청하지 말고 발표자에게 확인하세요.'})[status]??'참여 실패 · 발표자의 최신 링크와 기관 네트워크를 확인하세요.';}
// Fixed public-facing error messages: no server response bodies, URLs, tokens or key material.
export function hostActionHint(error,action='start'){
 const name=error?.name,status=error?.status;
 if(status===401||status===403)return '발표자 권한 또는 운영시간을 확인하세요. 비밀번호를 확인하세요.';
 if(status===429)return '요청이 너무 많습니다. 반복 요청하지 말고 운영 담당자에게 확인하세요.';
 if(status===409)return '공유 상태가 변경되었습니다. 현재 공유 상태를 확인하세요.';
 if(action==='start'||action==='switch'){
  if(name==='NotAllowedError'||name==='AbortError')return action==='switch'?'화면 변경 취소 또는 권한 거부 · 기존 공유 상태를 확인하세요.':'화면 선택이 취소되었거나 권한이 거부되었습니다. 허용된 창을 선택해 다시 시작하세요.';
  if(name==='NotReadableError')return '화면을 읽을 수 없습니다. 다른 창을 선택하거나 기기 화면 공유 권한을 확인하세요.';
  if(name==='NotFoundError'||name==='NotSupportedError')return '공유할 화면을 찾을 수 없거나 브라우저가 지원하지 않습니다. 지원되는 PC 브라우저를 사용하세요.';
 }
 if(name==='TimeoutError'||name==='TypeError'||(Number.isInteger(status)&&status>=500))return '서버 응답 또는 연결을 확인할 수 없습니다. 접속 점검 후 운영 담당자에게 확인하세요.';
 return action==='start'?'공유 준비 실패 · 접속 점검 후 발표자 비밀번호와 운영시간을 확인하세요.':action==='switch'?'화면 변경 실패 · 현재 공유 상태를 확인하세요.':'요청 처리 실패 · 현재 공유 상태를 확인한 후 운영 담당자에게 문의하세요.';
}
// Display name only: not identity or authorization. Names are excluded from technical JSON reports; attendance export is separate.
export function normalizeViewerName(raw){
 if(typeof raw!=='string'||raw.length>60||/[\p{Cc}\p{Cf}\p{Zl}\p{Zp}]/u.test(raw))return null;
 const name=raw.normalize('NFC').trim();return name&&[...name].length<=30?name:null;
}
export function namedAnswerSignal(signal,name){
 const valid=normalizeViewerName(name);return valid?JSON.stringify({...JSON.parse(signal),viewerName:valid}):signal;
}
export function readAnswerName(raw){try{return normalizeViewerName(JSON.parse(raw).viewerName);}catch{return null;}}
const validTrialId=v=>typeof v==='string'&&/^[a-f0-9]{32}$/.test(v);
const connectionStages=Object.freeze({join:'참여 등록','viewer-poll':'발표자 신호 수신','offer-decode':'발표자 연결문 확인','remote-description':'발표자 영상 형식 적용','create-answer':'수신자 연결문 생성','local-description':'수신자 연결문 적용','ice-gather':'네트워크 연결 정보 수집','answer-send':'수신자 응답 전송','peer-connect':'직접 영상 연결','track-ended':'영상 트랙 종료','host-poll':'발표자 서버 확인','host-offer':'발표자 연결문 준비·전송','host-answer':'수신자 응답 적용','host-remove':'연결 슬롯 정리','host-peer-closed':'발표자 영상 연결 종료'});
export function safeConnectionFailure(stage,e){
 const known=Object.hasOwn(connectionStages,stage)?stage:'join';
 const status=Number.isInteger(e?.status)&&e.status>=400&&e.status<=599?e.status:null;
 const name=['AbortError','TimeoutError','NotSupportedError','InvalidStateError','OperationError','TypeError','RTCError','NetworkError','NotAllowedError'].includes(e?.name)?e.name:'Error';
 const kind=e?.message==='ICE 후보 수집 시간 초과'?'ice-timeout':name;
 return {stage:known,status,kind};
}
export function connectionFailureText(f){return '연결 실패 · '+(connectionStages[f.stage]??'연결 확인')+' ['+f.stage+(f.status?' / HTTP '+f.status:'')+(f.kind==='ice-timeout'?' / 시간 초과':'')+']';}
export function createLanHost({api,stream,quality='standard',adaptive=true,onState=()=>{},onEnd=()=>{},onRecovery=()=>{},interval=1000,steadyInterval=interval,maxViewers=3,maxMinutes=15,makeGroup=createDirectGroup}={}){
 let token=null,group=null,timer=null,monitor=null,stopped=false,flight=Promise.resolve(),closing=null,locked=false,expires=null,trialId=null;
 const evidenceSlots=new Map(),abort=new AbortController(),connectionFailures=[];
 const noteFailure=(id,stage,e)=>{connectionFailures.push({slot:id,...safeConnectionFailure(stage,e)});if(connectionFailures.length>20)connectionFailures.shift();};
 const recover=v=>{if(!stopped)onRecovery(v);};
 const report=()=>{const r=group?.report();return r?{...r,trialId,connectionFailures:[...connectionFailures],receivers:r.receivers.map(x=>({...x,admissionSlot:evidenceSlots.get(x.slot)??null}))}:null;};
 const slots=new Map(),remote=new Map(),names=new Map(),attendance=createAttendance();
 const check=()=>{if(stopped)throw Error('공유 종료');};
 const enqueue=job=>{const task=flight.catch(()=>{}).then(()=>{check();return job();});flight=task;return task;};
 function view(s=group?.snapshot()){
  const local=new Map((s?.slots??[]).map(x=>[x.id,x]));
  return {closed:stopped||!!s?.closed,deadline:expires??s?.deadline??null,locked,paused:s?.paused===true,count:remote.size,slots:[...remote].map(([id,phase])=>{const x=local.get(slots.get(id));return {id,phase,name:names.get(id)??null,state:x?.state??'waiting',cap:x?.cap??null,metrics:x?.metrics??null,metricsAt:x?.metricsAt??null,adjustments:x?.adjustments??0};})};
 }
 const emit=s=>{if(!stopped){const v=view(s);if(!v.closed)attendance.observe(v.slots);onState(v);}};
 function stop(reason='공유 종료'){
  if(closing)return closing;attendance.finish(reason);stopped=true;abort.abort();clearTimeout(timer);clearInterval(monitor);group?.end();stream?.getTracks().forEach(t=>t.stop());
  closing=(async()=>{try{await flight;}catch{}if(token)try{await api('stop',{token});}catch{}token=null;slots.clear();remote.clear();names.clear();onEnd(reason,report());})();return closing;
 }
 function forget(id){const local=slots.get(id);slots.delete(id);remote.delete(id);names.delete(id);if(local)group.remove(local);}
 async function tick(){
  const d=await pollWithRecovery(api,'host-poll',{token},{signal:abort.signal,deadline:expires,onRecovery:recover});check();locked=d.locked===true;expires=d.expires;
  const ids=new Set(d.slots.map(x=>x.id));
  for(const id of [...remote.keys()])if(!ids.has(id))forget(id);
  for(const x of d.slots)remote.set(x.id,x.phase);
  emit();
  // Existing answers must not wait behind a long queue of new receivers.
  // Gather at most three offers concurrently per heartbeat so a blocked STUN
  // request never serializes all 30 admissions or starves the host lease.
  async function processSlot(x){
   check();
   let stage='host-offer';try{
    if(x.phase==='pending'&&!slots.has(x.id)){const a=await group.add();check();slots.set(x.id,a.id);evidenceSlots.set(a.id,x.id);await api('offer',{token,id:x.id,signal:a.offer});}
    else if(x.phase==='answered'){stage='host-answer';const id=slots.get(x.id);if(!id)throw Error('슬롯 없음');const name=readAnswerName(x.answer);if(name)names.set(x.id,name);emit();await group.answer(id,x.answer);check();emit();await api('ack',{token,id:x.id});remote.set(x.id,'active');}
    else if(slots.has(x.id)&&!group.snapshot().slots.some(y=>y.id===slots.get(x.id))){stage='host-remove';noteFailure(x.id,'host-peer-closed',null);forget(x.id);await api('remove',{token,id:x.id});}
   }catch(e){if(stopped)throw e;noteFailure(x.id,stage,e);forget(x.id);await api('remove',{token,id:x.id});}
  }
  for(const x of d.slots.filter(x=>x.phase!=='pending'||slots.has(x.id)))await processSlot(x);
  const pending=d.slots.filter(x=>x.phase==='pending'&&!slots.has(x.id)).slice(0,3);
  const settled=await Promise.allSettled(pending.map(processSlot));
  const failure=settled.find(x=>x.status==='rejected');if(failure)throw failure.reason;
  emit();
 }
 function schedule(){if(stopped)return;const steady=locked&&[...remote.values()].every(v=>v==='active');timer=setTimeout(()=>{enqueue(tick).then(()=>schedule(),e=>{if(!stopped)noteFailure(null,'host-poll',e);void stop('신호 연결 종료');});},steady?steadyInterval:interval);}
 let roomMetadata=null;
 async function start(key,participationCode,metadata={}){
  try{if(stopped||group)throw Error('공유 상태 오류');group=makeGroup({stream,quality,adaptive,maxViewers,maxMinutes,makePeer:makeInternetPeer,gather:gatherInternetIce,onChange:emit,onEnd:reason=>{if(!stopped)void stop(reason);}});
   const d=await enqueue(async()=>{const v=await api('start',{...metadata,key,...(participationCode===undefined?{}:{participationCode})});token=v.token;if(v.limit!==maxViewers||!Number.isFinite(v.expires))throw Error('공유 정책이 변경되었습니다. 다시 점검하세요.');if(!validTrialId(v.trialId))throw Error('시험 번호 확인 실패');roomMetadata=v.channel?{channel:v.channel,organization:v.organization,presenter:v.presenter,title:v.title}:null;trialId=v.trialId;expires=v.expires;locked=v.locked===true;check();return v;});
   attendance.start();schedule();monitor=setInterval(()=>{if(!stopped)void group.sample();},3000);emit();return d;
  }catch(e){await stop();throw e;}
 }
 const setAdmission=value=>enqueue(async()=>{if(!token||typeof value!=='boolean')throw Error('발표자 권한 없음');const d=await api('admission',{token,locked:value});check();locked=d.locked===true;emit();return locked;});
 const rotateInvite=()=>enqueue(async()=>{if(!token)throw Error('발표자 권한 없음');const d=await api('rotate',{token});check();return d.code;});
 const kick=id=>enqueue(async()=>{if(!token||!remote.has(id))throw Error('수신자 없음');await api('remove',{token,id});check();forget(id);emit();});
 const setPaused=value=>enqueue(async()=>{if(!token||!group||typeof value!=='boolean')throw Error('공유 준비 중');try{if(value){const r=await api('pause',{token,paused:true});check();if(r.paused!==true)throw Error('송출 상태 확인 실패');}const paused=await group.setPaused(value);check();if(!value){const r=await api('pause',{token,paused:false});check();if(r.paused!==false)throw Error('송출 상태 확인 실패');}return paused;}catch(e){void stop('송출 상태 변경 실패 · 안전 종료');throw e;}});
 const replaceSource=next=>enqueue(async()=>{if(!token||!group)throw Error('공유 준비 중');const ok=await group.replaceSource(next);check();return ok;}).catch(e=>{next?.getTracks?.().forEach(t=>t.stop());throw e;});
 return {start,stop,setAdmission,rotateInvite,kick,report,setPaused,replaceSource,attendance:()=>{const a=attendance.snapshot();return a&&roomMetadata?{...a,...roomMetadata}:a;}};
}
export function createLanViewer({api,makePeer=makeInternetPeer,onTrack=()=>{},onState=()=>{},onPaused=()=>{},onMetrics=()=>{},onEnd=()=>{},onRecovery=()=>{},interval=1000,steadyInterval=interval}={}){
 let token=null,pc=null,stopped=false,timer=null,monitor=null,flight=null,closing=null,answered=false,deadline=0,previous=null,sampling=false,metricEpoch=0,lastState='new',trialId=null,admissionSlot=null,viewerName=null,stage='join',failure=null;
 const abort=new AbortController(),trial=createTrial('viewer');
 const report=()=>({...trial.snapshot(),trialId,admissionSlot,failure});
 const fail=(where,e,code='connection-failed')=>{if(!stopped){failure=safeConnectionFailure(where,e);return stop(connectionFailureText(failure),code);}return closing;};
 const check=()=>{if(stopped)throw Error('참여 종료');};
 function stop(reason='참여 종료',code='user-stop'){
  if(closing)return closing;stopped=true;abort.abort();clearTimeout(timer);clearInterval(monitor);pc?.close();trial.finish(code);const result=report();
  closing=(async()=>{try{await flight;}catch{}if(token)try{await api('leave',{token});}catch{}token=null;viewerName=null;onEnd(reason,result);})();return closing;
 }
 async function sample(){
  if(stopped||pc?.connectionState!=='connected'||sampling)return;sampling=true;const epoch=metricEpoch;
  try{const stats=await pc.getStats();if(stopped||pc.connectionState!=='connected'||epoch!==metricEpoch)return;const route=await selectedRoute({getStats:async()=>stats});if(stopped||pc.connectionState!=='connected'||epoch!==metricEpoch)return;if(route?.local==='relay'||route?.remote==='relay'){void stop('중계 경로 차단','relay-blocked');return;}
   const v=videoSample(stats,'viewer',previous);const reset=!!previous&&(!v.next||previous.id!==v.next.id);previous=v.next;trial.sample(route,v.sample,{reset});if(v.sample?.framesDecoded>0)trial.markVideo();onMetrics(trial.snapshot());
  }catch{}finally{sampling=false;}
 }
 async function tick(){
  stage='viewer-poll';if(Date.now()>=deadline)throw Error('공유 종료');
  const d=await pollWithRecovery(api,'viewer-poll',{token},{signal:abort.signal,deadline,onRecovery:v=>{if(!stopped)onRecovery(v);}});check();onPaused(d.paused===true);
  if(d.phase==='offered'&&!answered){
   stage='offer-decode';const m=decodeSignal(d.offer,{type:'offer'});
   stage='remote-description';await pc.setRemoteDescription({type:'offer',sdp:m.sdp});check();
   stage='create-answer';const answer=await pc.createAnswer();
   stage='local-description';await pc.setLocalDescription(answer);
   stage='ice-gather';await gatherInternetIce(pc,{signal:abort.signal});check();
   stage='answer-send';await api('answer',{token,signal:namedAnswerSignal(encodeSignal({session:m.session,type:'answer',sdp:pc.localDescription.sdp}),viewerName)});answered=true;
  }
 }
 function schedule(){if(stopped)return;timer=setTimeout(()=>{flight=tick();flight.then(()=>schedule(),e=>{void fail(stage,e);});},answered&&pc?.connectionState==='connected'?steadyInterval:interval);}
 async function join(code,name,channel){try{viewerName=normalizeViewerName(name);if(stopped||pc)throw Error('참여 상태 오류');pc=makePeer();pc.ontrack=e=>{if(!stopped&&e.track.kind==='video'){e.track.onended=()=>{void fail('track-ended',null,'video-ended');};onTrack(e.track);}};pc.onconnectionstatechange=()=>{if(!stopped){if(pc.connectionState!==lastState){metricEpoch++;previous=null;lastState=pc.connectionState;}trial.state(pc.connectionState);onState(pc.connectionState);if(['failed','closed'].includes(pc.connectionState))void fail('peer-connect',null);}};flight=(async()=>{const d=await api('join',{code,...(channel===undefined?{}:{channel})});token=d.token;if(!validTrialId(d.trialId)||!Number.isInteger(d.id)||d.id<1||d.id>120)throw Error('시험 번호 확인 실패');trialId=d.trialId;admissionSlot=d.id;deadline=d.expires;check();onPaused(d.paused===true);return d;})();const joined=await flight;schedule();monitor=setInterval(()=>void sample(),2500);return joined;}catch(e){await fail('join',e,'setup-failed');throw e;}}
 return {join,stop,report,markVideo:()=>{if(!stopped)trial.markVideo();}};
}

