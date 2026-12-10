// Pure control-plane state transition. No media provider calls.
export const MAX_VIEWERS=10,MAX_MINUTES=120,CAP_BYTES=800_000_000_000,LEASE_MS=90_000;
export function reserveBytes(viewers,minutes,mbps){
 if(!Number.isInteger(viewers)||viewers<1||viewers>MAX_VIEWERS||!Number.isInteger(minutes)||minutes<1||minutes>MAX_MINUTES||![.75,1,1.5].includes(mbps))return null;
 return Math.ceil(viewers*minutes*mbps*9_000_000);
}
export function initialState(){return {room:null,months:{},rate:{}};}
const result=(status,body)=>({status,body});
const fail=(status,error)=>result(status,{error});
function month(n){return new Date(n).toISOString().slice(0,7);}
function reservedMonths(n,end){const a=month(n),b=month(end-1);return a===b?[a]:[a,b];}
function info(s,n){const r=s.room;return {mode:'control-lab',mediaEnabled:false,connected:Object.keys(r.members).length,viewers:r.viewers,expires:r.expires,reservedBytes:s.months[month(n)]||0,capBytes:CAP_BYTES};}
export function transition(s,cmd,n){
 // Reservation deliberately remains charged after room closes. Cross-month rooms reserve full amount in both months.
 const current=month(n);for(const k of Object.keys(s.months))if(k<current)delete s.months[k];
 if(s.room&&(s.room.expires<=n||s.room.hostUntil<=n))s.room=null;
 if(s.room)for(const [k,until] of Object.entries(s.room.members))if(until<=n)delete s.room.members[k];
 const {op,body={},authHash,hostAuthorized,tokenHash,codeHash}=cmd;
 if(op==='create'||op==='join'){
   const key=op,win=Math.floor(n/60000),limit=op==='create'?12:60;
   if(s.rate[key]?.win!==win)s.rate[key]={win,count:0};
   if(++s.rate[key].count>limit)return fail(429,'요청 한도 초과');
 }
 if(op==='create'){
   if(!hostAuthorized)return fail(401,'시험 발표자 인증 실패');
   if(s.room)return fail(409,'공유방은 1개만 허용');
   const {viewers,minutes,mbps}=body,bytes=reserveBytes(viewers,minutes,mbps);
   if(bytes===null)return fail(400,'시험 운영범위 초과');
   const expires=n+minutes*60000,months=reservedMonths(n,expires);
   if(months.some(k=>(s.months[k]||0)+bytes>CAP_BYTES))return fail(429,'모의 예약 한도 초과');
   for(const k of months)s.months[k]=(s.months[k]||0)+bytes;
   s.room={host:tokenHash,code:codeHash,viewers,expires,hostUntil:Math.min(expires,n+LEASE_MS),members:{}};
   return result(201,info(s,n));
 }
 const r=s.room;
 if(op==='join'){
   if(!r||r.code!==codeHash)return fail(404,'공유방 없음 또는 만료');
   if(Object.keys(r.members).length>=r.viewers)return fail(409,'정원 초과');
   r.members[tokenHash]=Math.min(r.expires,n+LEASE_MS);return result(200,info(s,n));
 }
 if(!r)return fail(410,'공유방 종료');
 const host=authHash===r.host,viewer=typeof authHash==='string'&&Object.hasOwn(r.members,authHash);
 if(!host&&!viewer)return fail(403,'권한 없음');
 if(op==='status')return result(200,{...info(s,n),role:host?'host':'viewer'});
 if(op==='heartbeat'){const until=Math.min(r.expires,n+LEASE_MS);if(host)r.hostUntil=until;else r.members[authHash]=until;return result(200,info(s,n));}
 if(op==='close'&&!host)return fail(403,'발표자만 종료 가능');
 if(op==='close'||op==='leave'){if(host)s.room=null;else delete r.members[authHash];return result(200,{closed:host,mediaEnabled:false});}
 return fail(404,'지원하지 않는 작업');
}
