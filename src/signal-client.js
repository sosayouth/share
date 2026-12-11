// Transport only; not enabled in public UI until dedicated project verified.
import {decodeSignal} from './direct-protocol.js';
const hex=(x,n)=>typeof x==='string'&&x.length===n&&/^[a-f0-9]+$/.test(x);
export function makeSignalClient({enabled=false,endpoint,publishableKey,transport=fetch,now=Date.now}={}){
 if(!enabled)throw Error('자동 연결 비활성화');
 const u=new URL(endpoint);
 if(u.protocol!=='https:'||!/^[a-z0-9]+\.supabase\.co$/.test(u.hostname)||u.port||u.username||u.password||u.pathname!=='/functions/v1/share-signal'||u.search||u.hash)throw Error('전용 신호 서버 주소 오류');
 if(typeof publishableKey!=='string'||!publishableKey.startsWith('sb_publishable_'))throw Error('공개용 API 키만 허용');
 let token=null,session=null,role=null,answerSeen=false;
 async function call(op,fields={}){
  const r=await transport(u.href,{method:'POST',redirect:'error',cache:'no-store',credentials:'omit',headers:{apikey:publishableKey,'Content-Type':'application/json'},body:JSON.stringify({op,...fields,...(token?{token}:{})}),signal:AbortSignal.timeout(10000)});
  const d=await r.json();if(!r.ok){if([403,410].includes(r.status)){token=session=role=null;}const e=Error(typeof d.error==='string'?d.error.slice(0,150):'신호 서버 오류');e.status=r.status;throw e;}
  if(d.mediaRelay!==false)throw Error('직접 연결 시험 서버 응답 오류');return d;
 }
 return {
  async create(secret,raw){if(token)throw Error('이미 참여 중');const message=decodeSignal(raw,{type:'offer',now:now()});const d=await call('create',{secret,message});if(!hex(d.token,64)||!hex(d.code,32))throw Error('토큰 오류');token=d.token;session=message.session;role='host';answerSeen=false;return {code:d.code,expires:d.expires};},
  async join(code){if(token||!hex(code,32))throw Error('참여코드 오류');const d=await call('join',{code});if(!hex(d.token,64))throw Error('토큰 오류');token=d.token;role='viewer';const message=decodeSignal(JSON.stringify(d.offer),{type:'offer',now:now()});session=message.session;return {offer:message,expires:d.expires};},
  async answer(raw){if(role!=='viewer'||!session)throw Error('수신자만 응답 가능');const message=decodeSignal(raw,{type:'answer',session,now:now()});return call('answer',{message});},
  async poll(){if(!token)throw Error('공유방 없음');const d=await call('poll');if(d.role!==role)throw Error('권한 오류');let answer=null;if(role==='host'&&d.answer&&!answerSeen){answer=decodeSignal(JSON.stringify(d.answer),{type:'answer',session,now:now()});answerSeen=true;}return {joined:d.joined,expires:d.expires,answer};},
  async close(){if(!token)return;try{return await call('close');}finally{token=session=role=null;}}
 };
}
