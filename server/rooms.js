import { randomBytes, timingSafeEqual } from 'node:crypto';
export class RoomError extends Error { constructor(status,message){super(message);this.status=status;} }
const fail=(s,m)=>{throw new RoomError(s,m)};
const token=()=>randomBytes(32).toString('hex');
const equal=(a,b)=>{if(typeof a!=='string'||typeof b!=='string')return false;const x=Buffer.from(a),y=Buffer.from(b);return x.length===y.length&&timingSafeEqual(x,y);};
export class Rooms {
 constructor({secret,now=Date.now,capGB=800}={}){if(typeof secret!=='string'||secret.length<24)throw Error('시험용 관리자 키 최소 24자');this.secret=secret;this.now=now;this.capBytes=Math.floor(capGB*1e9);this.month='';this.reserved=0;this.room=null;this.attempts=new Map();}
 refresh(){const month=new Date(this.now()).toISOString().slice(0,7);if(this.room&&this.room.expires<=this.now())this.room=null;if(this.month!==month&&!this.room){this.month=month;this.reserved=0;} }
 throttle(key){const n=this.now();for(const [k,v] of this.attempts)if(v.until<=n)this.attempts.delete(k);if(!this.attempts.has(key)&&this.attempts.size>=1000)fail(429,'시험 요청 한도 초과');const v=this.attempts.get(key)||{count:0,until:n+60000};v.count++;this.attempts.set(key,v);if(v.count>10)fail(429,'잠시 후 다시 시도하세요.');}
 create(secret,{viewers=10,minutes=120,mbps=1}={}){this.refresh();if(!equal(secret,this.secret))fail(401,'발표자 인증 실패');if(this.room)fail(409,'시험 공유방은 1개만 허용');if(!Number.isInteger(viewers)||viewers<1||viewers>10||!Number.isInteger(minutes)||minutes<1||minutes>120||![.75,1,1.5].includes(mbps))fail(400,'시험 운영 범위 초과');const bytes=Math.ceil(viewers*minutes*mbps*9_000_000);if(this.reserved+bytes>this.capBytes)fail(429,'모의 예약 한도 초과');this.reserved+=bytes;this.room={code:randomBytes(12).toString('hex'),host:token(),members:new Set(),expires:this.now()+minutes*60000,viewers,minutes,mbps};return {...this.info(),token:this.room.host,code:this.room.code};}
 info(){const r=this.room;return {expires:r.expires,viewers:r.viewers,connected:r.members.size,minutes:r.minutes,mbps:r.mbps,simulatedReservedGB:this.reserved/1e9};}
 join(code){this.refresh();const r=this.room;if(!r||!equal(code,r.code))fail(404,'공유방 없음 또는 종료');if(r.members.size>=r.viewers)fail(409,'수신 정원 초과');const t=token();r.members.add(t);return {...this.info(),token:t};}
 auth(t,hostOnly=false){this.refresh();const r=this.room;if(!r)fail(410,'공유방 종료');const isHost=equal(t,r.host);if(!isHost&&(hostOnly||!r.members.has(t)))fail(403,'권한 없음');return {r,isHost};}
 status(t){const {isHost}=this.auth(t);return {...this.info(),role:isHost?'host':'viewer'};}
 leave(t){const {r,isHost}=this.auth(t);if(isHost)this.room=null;else r.members.delete(t);return {closed:isHost};}
 close(t){this.auth(t,true);this.room=null;return {closed:true};}
}
