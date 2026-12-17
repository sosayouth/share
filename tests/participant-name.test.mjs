import test from 'node:test';
import assert from 'node:assert/strict';
import {normalizeViewerName,namedAnswerSignal,readAnswerName,createLanHost,createLanViewer} from '../docs/pilot/src/lan-client.js';
import {encodeSignal,decodeSignal} from '../docs/pilot/src/direct-protocol.js';
const trialId='a'.repeat(32),session='b'.repeat(32);
const signal=(type)=>encodeSignal({session,type,sdp:'v=0\r\nm=video 9 UDP/TLS/RTP/SAVPF 96\r\na='+(type==='offer'?'sendonly':'recvonly')+'\r\n'});
test('name validation and existing signal envelope',()=>{
 assert.equal(normalizeViewerName('  김낙현  '),'김낙현');
 for(const x of ['',null,'a'.repeat(31),'a\nB','a\u202eB'])assert.equal(normalizeViewerName(x),null);
 const raw=namedAnswerSignal(signal('answer'),'참여자 A');
 assert.equal(readAnswerName(raw),'참여자 A');assert.equal(decodeSignal(raw,{type:'answer',session}).viewerName,'참여자 A');
 assert.equal(readAnswerName(signal('answer')),null);assert.equal(readAnswerName('bad'),null);
});
const until=async f=>{for(let i=0;i<100;i++){if(f())return;await new Promise(r=>setTimeout(r,10));}throw Error('timed out');};
test('viewer name reaches host slot and is not exported',async()=>{
 const slots=new Map();let next=0,latest,storedAnswer,deadline=Date.now()+60000;
 const api=async(op,d)=>{switch(op){
 case 'start':return {token:'host',code:'c'.repeat(32),trialId,expires:deadline,limit:3,locked:false};
 case 'join':{const id=++next;slots.set(id,{id,phase:'pending'});return {token:String(id),id,trialId,expires:deadline};}
 case 'host-poll':return {slots:[...slots.values()],expires:deadline,locked:false};
 case 'offer':Object.assign(slots.get(d.id),{phase:'offered',offer:d.signal});return {};
 case 'viewer-poll':return slots.get(Number(d.token))??{phase:'ended'};
 case 'answer':storedAnswer=d.signal;Object.assign(slots.get(Number(d.token)),{phase:'answered',answer:d.signal});return {};
 case 'ack':Object.assign(slots.get(d.id),{phase:'active',answer:null});return {};
 case 'remove':slots.delete(d.id);return {};
 case 'leave':slots.delete(Number(d.token));return {};
 case 'stop':slots.clear();return {};
 default:throw Error(op);}
 };
 const grouped=new Map();let seq=0;
 const makeGroup=()=>({add:async()=>{let id=++seq;grouped.set(id,{id,state:'waiting'});return {id,offer:signal('offer')};},answer:async(id,raw)=>{decodeSignal(raw,{type:'answer',session});grouped.get(id).state='connected';},snapshot:()=>({slots:[...grouped.values()]}),remove:id=>grouped.delete(id),end:()=>grouped.clear(),report:()=>({receivers:[]}),sample:async()=>{}});
 const host=createLanHost({api,stream:{getTracks:()=>[]},makeGroup,interval:5,onState:v=>latest=v});
 const makePeer=()=>({connectionState:'new',iceGatheringState:'complete',setRemoteDescription:async()=>{},createAnswer:async()=>({type:'answer',sdp:JSON.parse(signal('answer')).sdp}),setLocalDescription:async function(x){this.localDescription=x;},addEventListener(){},removeEventListener(){},close(){}});
 const viewer=createLanViewer({api,makePeer,interval:5});
 try{await host.start('key');await viewer.join('123456','테스트 참여자');await until(()=>latest?.slots[0]?.name==='테스트 참여자');assert.equal(readAnswerName(storedAnswer),'테스트 참여자');assert.equal(latest.slots[0].state,'connected');assert.ok(!JSON.stringify(host.report()).includes('테스트 참여자'));assert.ok(!JSON.stringify(viewer.report()).includes('테스트 참여자'));await host.kick(1);assert.equal(latest.slots.length,0);assert.equal(host.attendance().participants[0].name,'테스트 참여자');assert.equal(host.attendance().participants[0].status,'개별 연결 종료');}finally{await viewer.stop();await host.stop();}
});
