// Durable intent and cleanup journal for a future provider-backed media path.
// This version never makes a live provider request. Operations below are pure
// state transitions; callers must persist intent BEFORE any provider side effect.
export const RETRY_MS=30_000, INTENT_MS=30_000, MAX_RETRIES=5;
const response=(status,body)=>({status,body});
const error=(status,message)=>response(status,{error:message});
const validId=x=>typeof x==='string'&&/^[-\w]{1,128}$/.test(x);
const own=(obj,k)=>typeof k==='string'&&Object.hasOwn(obj,k);
export function journal(s){return s.media??=( {entries:{},hold:false} );}
function role(s,actor,n){
 const r=s.room;if(!r||r.expires<=n||r.hostUntil<=n)return null;
 if(actor===r.host)return 'host';
 return own(r.members,actor)&&r.members[actor]>n?'viewer':null;
}
export function sweep(s,n){
 const j=journal(s);
 for(const e of Object.values(j.entries)){
   if(e.phase==='allocating'&&e.deadline<=n){e.phase='unknown';j.hold=true;}
   if(e.phase==='closing'&&e.deadline<=n){e.phase='pending';e.nextAt=n+RETRY_MS;j.hold=true;}
   if(!role(s,e.actor,n)||s.room?.host!==e.room){
      if(e.phase==='active'){e.phase='pending';e.nextAt=n;j.hold=true;}
      if(e.phase==='allocating'){e.phase='unknown';j.hold=true;}
   }
 }
 // No new publication if any member's cleanup is unresolved.
 j.hold=Object.values(j.entries).some(e=>['unknown','pending','closing','manual'].includes(e.phase));
 return j;
}
export function begin(s,{actor,operationId},n){
 const j=sweep(s,n),r=role(s,actor,n);
 if(!r)return error(403,'공유방 권한 만료');
 if(j.hold)return error(409,'미디어 종료 확인 필요');
 if(!validId(operationId)||own(j.entries,operationId)||Object.values(j.entries).some(e=>e.actor===actor))return error(409,'중복 또는 잘못된 작업');
 if(r==='viewer'&&!Object.values(j.entries).some(e=>e.role==='host'&&e.phase==='active'&&e.room===s.room.host))return error(409,'발표자 송출 대기');
 if(Object.keys(j.entries).length>=s.room.viewers+1)return error(409,'미디어 정원 초과');
 // IDs are not known yet. A crash here is an unknown allocation, NOT a safe retry.
 j.entries[operationId]={operationId,actor,role:r,room:s.room.host,phase:'allocating',deadline:n+INTENT_MS,attempts:0,session:null,mid:null};
 return response(201,{operationId,phase:'allocating',simulated:true});
}
export function allocated(s,{operationId,session,mid},n){
 const j=journal(s),e=own(j.entries,operationId)?j.entries[operationId]:null;
 if(!e||!['allocating','unknown'].includes(e.phase))return error(409,'작업 상태 불일치');
 if(!validId(session)||!validId(mid)){e.phase='unknown';j.hold=true;return error(503,'미확인 자원');}
 e.session=session;e.mid=mid;
 if(e.phase==='allocating'&&e.deadline>n&&role(s,e.actor,n)===e.role&&s.room?.host===e.room){e.phase='active';}
 else{e.phase='pending';e.nextAt=n;j.hold=true;}
 sweep(s,n);
 return response(200,{operationId,phase:e.phase,simulated:true});
}
export function requestClose(s,actor,n){
 const j=journal(s);const r=role(s,actor,n);
 if(!r)return error(403,'권한 없음');
 for(const e of Object.values(j.entries))if(e.room===s.room.host&&(r==='host'||e.actor===actor)){
   if(e.phase==='active'){e.phase='pending';e.nextAt=n;}
   else if(e.phase==='allocating')e.phase='unknown';
 }
 sweep(s,n);return response(200,{pending:Object.values(j.entries).filter(e=>e.phase!=='active').length,simulated:true});
}
export function nextCleanup(s,n){
 const j=sweep(s,n);
 const e=Object.values(j.entries).find(e=>e.phase==='pending'&&e.nextAt<=n);
 if(!e)return null;
 if(!e.session||!e.mid||e.attempts>=MAX_RETRIES){e.phase='manual';j.hold=true;return null;}
 e.phase='closing';e.attempts++;e.deadline=n+INTENT_MS;
 return {operationId:e.operationId,session:e.session,mid:e.mid,attempt:e.attempts};
}
export function closed(s,{operationId,attempt,confirmed},n){
 const j=journal(s),e=own(j.entries,operationId)?j.entries[operationId]:null;
 if(!e||e.phase!=='closing'||e.attempts!==attempt)return error(409,'종료 응답 불일치');
 if(confirmed===true)delete j.entries[operationId];
 else if(e.attempts>=MAX_RETRIES)e.phase='manual';
 else{e.phase='pending';e.nextAt=n+RETRY_MS*Math.min(e.attempts,5);}
 sweep(s,n);return response(200,{confirmed:confirmed===true,pending:Object.keys(j.entries).length,simulated:true});
}
export function nextAlarm(s,n){
 const times=[];if(s.room){times.push(s.room.expires,s.room.hostUntil,...Object.values(s.room.members));}
 for(const e of Object.values(journal(s).entries)){if(e.phase==='pending')times.push(e.nextAt);if(['allocating','closing'].includes(e.phase))times.push(e.deadline);}
 return times.length?Math.max(n+1000,Math.min(...times)):null;
}
export function summary(s,n){const j=sweep(s,n);return {mediaEnabled:false,simulated:true,hold:j.hold,active:Object.values(j.entries).filter(e=>e.phase==='active').length,pending:Object.values(j.entries).filter(e=>['pending','closing'].includes(e.phase)).length,manual:Object.values(j.entries).filter(e=>['unknown','manual'].includes(e.phase)).length};}
