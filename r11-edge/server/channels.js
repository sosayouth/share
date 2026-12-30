import {createHostedBroker,SignalError} from './lan-signal.js';
export const organizations=Object.freeze(['foundation','women','bucheon','sanullim','sosa','goriul','counseling','womenhall']);
const channelIds=[1,2,3];
const label=(s,max)=>typeof s==='string'&&s.trim().length>0&&s.trim().length<=max&&!/[\x00-\x1f\x7f]/.test(s)?s.trim():null;
const error=(status,message)=>({status,body:{error:message}});
const ok=body=>({status:200,body});
// All three brokers are mutated under one database row lock, including code uniqueness.
export async function channelOperation(record,data,{hostKey,now=Date.now(),verifyPresenter}){
 const previous=record?.channels??{};
 const brokers=channelIds.map(id=>createHostedBroker({hostKey,now:()=>now,storedState:previous[id]?.room??null}));
 const metadata=channelIds.map((id,i)=>brokers[i].status().active?previous[id]?.meta??null:null);
 const same=Number.isFinite(record?.windowStart)&&now>=record.windowStart&&now-record.windowStart<60000;
 const calls=channelIds.map(id=>same?(record?.channels?.[id]?.calls??0):0);
 const failures=same?{...(record?.failures??{})}:{};
 const save=result=>({record:{windowStart:same?record.windowStart:now,failures,channels:Object.fromEntries(channelIds.map((id,i)=>[id,{room:brokers[i].exportState(),meta:brokers[i].status().active?metadata[i]:null,calls:calls[i]}]))},result});
 const reject=(status,message)=>save(error(status,message));
 const match=(b,d)=>{try{return b.authorize(d);}catch(e){if(e instanceof SignalError)return null;throw e;}};
 if(data.op==='channels')return save(ok({channels:channelIds.map((id,i)=>({id,active:brokers[i].status().active,organization:metadata[i]?.organization??null}))}));
 if(data.op==='start'){
  const i=channelIds.indexOf(data.channel),org=data.organization,name=label(data.presenter,30),title=label(data.title,60);
  if(i<0||!organizations.includes(org)||!name||!title||!/^\d{6}$/.test(data.participationCode??'')||typeof data.key!=='string'||!/^\d{6}$/.test(data.key))return reject(400,'기관, 발표자, 공유방, 채널 및 6자리 코드를 확인하세요.');
  if((failures[org]??0)>=12)return reject(429,'인증 요청 제한 · 잠시 후 다시 시도하세요.');
  if(!await verifyPresenter(org,data.key)){failures[org]=(failures[org]??0)+1;return reject(403,'발표자 인증 실패');}
  if(brokers[i].status().active)return reject(409,'선택한 채널이 이미 사용 중입니다.');
  if(brokers.some(b=>match(b,{op:'join',code:data.participationCode})))return reject(409,'이미 사용 중인 참여 코드입니다. 다른 숫자 6자리를 지정하세요.');
  const body=brokers[i].handle({op:'start',key:hostKey,participationCode:data.participationCode});
  metadata[i]={organization:org,presenter:name,title};calls[i]=0;
  return save(ok({...body,channel:data.channel,...metadata[i]}));
 }
 const lookup=data.op==='lookup';
 if((lookup||data.op==='join')&&(failures.join??0)>=60)return reject(429,'참여 요청 제한 · 잠시 후 다시 시도하세요.');
 const probe=lookup?{op:'join',code:data.code}:data;
 const candidates=brokers.map((b,i)=>({i,kind:match(b,probe)})).filter(x=>x.kind);
 if(candidates.length!==1){
  if(data.op==='join'||lookup){failures.join=Math.min((failures.join??0)+1,61);return reject(failures.join>60?429:404,'참여할 공유방 없음');}
  return reject(403,'공유방 권한 없음');
 }
 const {i}=candidates[0];
 if((data.op==='join'||lookup)&&data.channel!==undefined&&data.channel!==channelIds[i])return reject(404,'선택한 채널과 참여 코드가 일치하지 않습니다.');
 if(lookup)return save(ok({channel:channelIds[i],...metadata[i]}));
 const teardown=['stop','leave','remove'].includes(data.op);
 if(calls[i]>=1200&&!teardown)return reject(429,'채널 호출 한도 초과');
 calls[i]=Math.min(calls[i]+1,1201);
 try{const body=brokers[i].handle(data);return save(ok(data.op==='join'?{...body,channel:channelIds[i],...metadata[i]}:body));}
 catch(e){if(e instanceof SignalError)return reject(e.status,e.message);throw e;}
}
