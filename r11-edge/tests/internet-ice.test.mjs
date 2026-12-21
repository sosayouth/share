import {test} from 'node:test';
import assert from 'node:assert/strict';
import {internetDirectConfig,gatherInternetIce} from '../../docs/pilot/src/lan-client-r11.js';
class Peer extends EventTarget{constructor(sdp,state='gathering'){super();this.localDescription={sdp};this.iceGatheringState=state;}}
const host='v=0\r\na=candidate:1 1 udp 123 192.0.2.1 9999 typ host\r\n';
const srflx='v=0\r\na=candidate:1 1 udp 123 192.0.2.2 9999 typ srflx\r\n';
test('STUN only, allow direct candidates and no relay credentials',()=>{const c=internetDirectConfig();assert.equal(c.iceTransportPolicy,'all');assert.deepEqual(c.iceServers,[{urls:['stun:stun.cloudflare.com:3478','stun:stun.cloudflare.com:443']}]);});
test('completed gather returns normally',()=>gatherInternetIce(new Peer(host,'complete'),{timeout:10}));
test('blocked STUN preserves existing host or reflexive candidate',async()=>{for(const s of [host,srflx])await gatherInternetIce(new Peer(s),{timeout:10});});
test('missing candidate or relay-only does not count as successful gather',async()=>{for(const s of ['v=0',host.replace('typ host','typ relay')])await assert.rejects(gatherInternetIce(new Peer(s),{timeout:10}),/시간 초과/);});
test('cancellation never falls back',async()=>{const a=new AbortController();a.abort();await assert.rejects(gatherInternetIce(new Peer(host),{signal:a.signal,timeout:10}),/취소/);});

import {decodeSignal} from '../src/direct-protocol.js';
test('signaling server accepts server-reflexive candidates, rejects relay',()=>{const msg={v:1,session:'a'.repeat(32),type:'offer',created:Date.now(),sdp:'v=0\r\nm=video 9 UDP/TLS/RTP/SAVPF 96\r\na=sendonly\r\na=candidate:1 1 udp 123 192.0.2.2 9999 typ srflx\r\n'};assert.equal(decodeSignal(JSON.stringify(msg),{type:'offer'}).sdp,msg.sdp);assert.throws(()=>decodeSignal(JSON.stringify({...msg,sdp:msg.sdp.replace('typ srflx','typ relay')}),{type:'offer'}));});

import {safeConnectionFailure,connectionFailureText,createLanViewer} from '../../docs/pilot/src/lan-client-r11.js';
test('diagnostics never copy error text or secrets',()=>{const f=safeConnectionFailure('answer-send',Object.assign(new Error('private token and ICE address'),{status:400}));assert.deepEqual(f,{stage:'answer-send',status:400,kind:'Error'});assert.match(connectionFailureText(f),/answer-send \/ HTTP 400/);assert.ok(!JSON.stringify(f).includes('private'));});
test('mobile slow candidate gathers a second bounded interval',async()=>{const pc=new Peer('v=0');setTimeout(()=>{pc.localDescription.sdp=host;pc.iceGatheringState='complete';pc.dispatchEvent(new Event('icegatheringstatechange'));},15);await gatherInternetIce(pc,{timeout:10,extraTimeout:30});});
test('poll rejection records precise stage/status without exposing payload',async()=>{let done;const ended=new Promise(r=>done=r);let pc={close(){},connectionState:'new'};const v=createLanViewer({interval:1,makePeer:()=>pc,api:async op=>{if(op==='join')return {token:'not-in-report',trialId:'a'.repeat(32),id:1,expires:Date.now()+60000};if(op==='viewer-poll')throw Object.assign(new Error('private server body'),{status:403});return {};},onEnd:(reason,report)=>done({reason,report})});await v.join('123456','test');const x=await ended;assert.equal(x.report.failure.stage,'viewer-poll');assert.equal(x.report.failure.status,403);assert.match(x.reason,/viewer-poll/);assert.ok(!JSON.stringify(x).includes('not-in-report'));});

test('complete gathering with no usable candidate is rejected',async()=>{
 for(const s of ['v=0',host.replace('typ host','typ relay')])await assert.rejects(gatherInternetIce(new Peer(s,'complete'),{timeout:10}),/시간 초과/);
});
test('host-only SDP waits for late reflexive candidate rather than sending prematurely',async()=>{
 const pc=new Peer(host);setTimeout(()=>{pc.localDescription.sdp=host+srflx;pc.iceGatheringState='complete';pc.dispatchEvent(new Event('icegatheringstatechange'));},20);
 await gatherInternetIce(pc,{timeout:5,extraTimeout:100});assert.match(pc.localDescription.sdp,/typ srflx/);
});
test('STUN blocked: existing host fallback survives bounded second wait',async()=>{
 const pc=new Peer(host);await gatherInternetIce(pc,{timeout:5,extraTimeout:5});assert.equal(pc.localDescription.sdp,host);
});
test('late cancellation forbids host-only fallback',async()=>{
 const pc=new Peer(host),a=new AbortController();setTimeout(()=>a.abort(),15);
 await assert.rejects(gatherInternetIce(pc,{signal:a.signal,timeout:5,extraTimeout:100}),/취소/);
});
import {createLanHost} from '../../docs/pilot/src/lan-client-r11.js';
test('host prioritizes answers, gathers at most three pending offers together and polls again',async()=>{
 const serverSlots=Array.from({length:7},(_,i)=>({id:i+1,phase:'pending'}));
 const localSlots=[];const operations=[];let active=0,peak=0,seq=0,polls=0,resolveDone;
 const done=new Promise(r=>resolveDone=r);
 const fakeGroup={snapshot:()=>({slots:localSlots,closed:false}),report:()=>({receivers:[]}),sample:async()=>{},end:()=>{},remove:id=>{const i=localSlots.findIndex(s=>s.id===id);if(i>=0)localSlots.splice(i,1);},add:async()=>{let id=++seq;active++;peak=Math.max(peak,active);operations.push('add:'+id);await new Promise(r=>setTimeout(r,15));active--;localSlots.push({id,state:'waiting-answer'});return {id,offer:'test-offer'};},answer:async id=>{operations.push('answer:'+id);}};
 const api=async(op,fields)=>{
  if(op==='start')return {token:'test',trialId:'a'.repeat(32),expires:Date.now()+60000,limit:30};
  if(op==='host-poll'){polls++;operations.push('poll:'+polls);return {slots:structuredClone(serverSlots),expires:Date.now()+60000};}
  if(op==='offer'){serverSlots.find(s=>s.id===fields.id).phase='answered';}
  if(op==='ack'){serverSlots.find(s=>s.id===fields.id).phase='active';if(serverSlots.every(s=>s.phase==='active'))resolveDone();}
  return {};
 };
 const h=createLanHost({api,stream:{getTracks:()=>[]},makeGroup:()=>fakeGroup,interval:1,maxViewers:30,maxMinutes:240});
 let timeout;try{await h.start('key');await Promise.race([done,new Promise((_,reject)=>timeout=setTimeout(()=>reject(Error('host test timeout')),2000))]);assert.equal(peak,3);assert.ok(polls>=4);assert.ok(operations.indexOf('answer:1')<operations.indexOf('add:4'));}finally{clearTimeout(timeout);await h.stop();}
});
