// In-memory, single-room LAN signaling. No media relay or external dependency.
import {randomBytes,timingSafeEqual,createHash,createHmac} from 'node:crypto';
import {Buffer} from 'node:buffer';
import {decodeSignal} from '../src/direct-protocol.js';
const token=()=>randomBytes(32).toString('hex'), digest=s=>createHash('sha256').update(s).digest();
const matches=(s,h)=>typeof s==='string'&&s.length<=256&&Buffer.isBuffer(h)&&timingSafeEqual(digest(s),h);
const hex=(s,n)=>typeof s==='string'&&s.length===n&&/^[a-f0-9]+$/.test(s);
export class SignalError extends Error{constructor(status,message){super(message);this.status=status;}}
const fail=(s,m)=>{throw new SignalError(s,m)};
function boundedBroker({hostKey,now=Date.now,limit,roomMs=900000,admissionLimit=30,storedState=null,allowShortCode=false}={}){
 if(!hex(hostKey,64)||!Number.isInteger(limit)||limit<1||limit>30||![900000,14400000].includes(roomMs)||![30,120].includes(admissionLimit))throw Error('Invalid local server configuration');
 const hostHash=digest(hostKey);const shortDigest=code=>createHmac('sha256',hostKey).update('share-join:'+code).digest('hex');
 const isShort=code=>typeof code==='string'&&/^\d{6}$/.test(code);
 const validJoin=code=>!!room&&((hex(code,32)&&matches(code,room.code))||(allowShortCode&&isShort(code)&&hex(room.shortCodeHash,64)&&timingSafeEqual(Buffer.from(shortDigest(code),'hex'),Buffer.from(room.shortCodeHash,'hex'))));let room=null;const TTL=roomMs,SLOT_TTL=300000,LEASE=120000;
 // Only an authenticated server-side durable store may supply storedState.
 if(storedState!==null){
  if(storedState.format!=='SHARE_ROOM_STATE_V1'||!Array.isArray(storedState.slots)||storedState.slots.length>limit)throw Error('Invalid durable room state');
  const {format,slots,...r}=storedState;
  const digestFrom=s=>{if(!hex(s,64))throw Error('Invalid stored digest');return Buffer.from(s,'hex');};
  room={...r,host:digestFrom(r.host),code:digestFrom(r.code),slots:new Map(slots.map(x=>[x.id,{...x,hash:digestFrom(x.hash)}]))};
 }
 const exportState=()=>{refresh();if(!room)return null;const {slots,...r}=room;return {format:'SHARE_ROOM_STATE_V1',...r,host:r.host.toString('hex'),code:r.code.toString('hex'),slots:[...slots.values()].map(x=>({...x,hash:x.hash.toString('hex')}))};};
 const clear=()=>{room=null;};
 function refresh(){const t=now();if(room&&(room.expires<=t||room.lease<=t))clear();if(room)for(const [id,x] of room.slots)if(x.expires<=t||x.lease<=t)room.slots.delete(id);}
 function authHost(t){if(!room||!matches(t,room.host))fail(403,'발표자 권한 없음');return room;}
 function authViewer(t){if(!room||!hex(t,64))fail(403,'수신자 권한 없음');for(const x of room.slots.values())if(matches(t,x.hash))return x;fail(403,'수신자 권한 없음');}
 function checkSignal(raw,type,session){try{return decodeSignal(raw,{type,session,now:now()});}catch{fail(400,'연결문 오류');}}
 function publicSlot(x){return {id:x.id,phase:x.phase,answer:x.answer};}
 // Read-only credential classification for the hosted gateway. Invalid requests never
 // consume the reserved authenticated-session operation budget.
 function authorize(d){
  refresh();
  if(d?.op==='start'){if(!matches(d.key,hostHash))fail(403,'발표자 인증 실패');return 'start';}
  if(d?.op==='join'){if(!validJoin(d.code))fail(404,'참여할 공유방 없음');return 'join';}
  if(['host-poll','offer','ack','admission','rotate','remove','stop','pause'].includes(d?.op)){authHost(d.token);return 'host';}
  if(['viewer-poll','answer','leave'].includes(d?.op)){authViewer(d.token);return 'viewer';}
  fail(400,'지원하지 않는 요청');
 }
 return {clear,exportState,authorize,handle(d){refresh();if(!d||typeof d!=='object'||Array.isArray(d))fail(400,'요청 오류');switch(d.op){
  case 'start':{if(!matches(d.key,hostHash))fail(403,'발표자 인증 실패');if(room)fail(409,'이미 공유 중');if(d.participationCode!==undefined&&(!allowShortCode||!isShort(d.participationCode)))fail(400,'참여 코드는 숫자 6자리입니다.');const t=token(),code=randomBytes(16).toString('hex');room={trialId:randomBytes(16).toString('hex'),host:digest(t),code:digest(code),...(allowShortCode&&isShort(d.participationCode)?{shortCodeHash:shortDigest(d.participationCode)}:{}),expires:now()+TTL,lease:now()+LEASE,locked:false,paused:false,slots:new Map(),seq:0};return {token:t,code,trialId:room.trialId,expires:room.expires,limit,locked:false};}
  case 'join':{if(!validJoin(d.code))fail(404,'참여할 공유방 없음');if(room.locked)fail(403,'신규 참여가 잠겨 있습니다.');if(room.slots.size>=limit)fail(409,'수신 정원 초과');if(room.seq>=admissionLimit)fail(429,'시험 참여 횟수 초과');const t=token(),id=++room.seq;room.slots.set(id,{id,hash:digest(t),phase:'pending',expires:Math.min(room.expires,now()+SLOT_TTL),lease:now()+LEASE,offer:null,answer:null,session:null});return {token:t,id,trialId:room.trialId,expires:room.expires,paused:room.paused};}
  case 'host-poll':{const r=authHost(d.token);r.lease=now()+LEASE;return {expires:r.expires,locked:r.locked,limit,slots:[...r.slots.values()].map(publicSlot)};}
  case 'offer':{const r=authHost(d.token),x=r.slots.get(d.id);if(!x||x.phase!=='pending')fail(409,'슬롯 상태 오류');const m=checkSignal(d.signal,'offer');x.offer=JSON.stringify(m);x.session=m.session;x.phase='offered';return {ok:true};}
  case 'viewer-poll':{const x=authViewer(d.token);x.lease=now()+LEASE;return {phase:x.phase,offer:x.phase==='offered'?x.offer:null,expires:room.expires,paused:room.paused};}
  case 'answer':{const x=authViewer(d.token);if(x.phase!=='offered')fail(409,'응답 단계 오류');x.answer=JSON.stringify(checkSignal(d.signal,'answer',x.session));x.offer=null;x.phase='answered';return {ok:true};}
  case 'ack':{const r=authHost(d.token),x=r.slots.get(d.id);if(!x||x.phase!=='answered')fail(409,'응답 단계 오류');x.answer=null;x.phase='active';x.expires=r.expires;return {ok:true};}
  case 'pause':{const r=authHost(d.token);if(typeof d.paused!=='boolean')fail(400,'송출 상태 오류');r.paused=d.paused;return {paused:r.paused};}
  case 'admission':{const r=authHost(d.token);if(typeof d.locked!=='boolean')fail(400,'참여 잠금 값 오류');r.locked=d.locked;return {locked:r.locked};}
  case 'rotate':{const r=authHost(d.token),code=randomBytes(16).toString('hex');r.code=digest(code);return {code,locked:r.locked};}
  case 'remove':{const r=authHost(d.token);r.slots.delete(d.id);return {ok:true};}
  case 'leave':{const x=authViewer(d.token);room.slots.delete(x.id);return {ok:true};}
  case 'stop':authHost(d.token);clear();return {ok:true};
  default:fail(400,'지원하지 않는 요청');
 }},status(){refresh();return {active:!!room,count:room?.slots.size??0};}};
}

// Normal application admission stays capped at three. Larger broker is for loopback CI only.
export function createLanBroker(options={}){const limit=options.limit??3;if(!Number.isInteger(limit)||limit<1||limit>3)throw Error('Invalid local server configuration');return boundedBroker({...options,limit});}
export function createSyntheticBroker(options={}){if(![5,10,20].includes(options.limit))throw Error('Invalid synthetic trial configuration');return boundedBroker(options);}

// Hosted operational capacity; local and synthetic limits remain unchanged.
export function createHostedBroker(options={}){return boundedBroker({...options,limit:30,roomMs:14400000,admissionLimit:120,allowShortCode:true});}

