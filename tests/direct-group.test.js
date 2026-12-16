import test from 'node:test';import assert from 'node:assert/strict';
import {createDirectGroup,GROUP_LIMIT,GROUP_MS} from '../src/direct-group.js';
import {decodeSignal,encodeSignal} from '../src/direct-protocol.js';
const sdp='v=0\r\nm=video 9 UDP/TLS/RTP/SAVPF 96\r\na=sendonly\r\n';
class Track extends EventTarget{kind='video';readyState='live';enabled=true;stop(){this.readyState='ended';}}
class PC{connectionState='new';addTransceiver(t,o){this.track=t;this.options=o;return {sender:{replaceTrack:async t=>{if(this.failReplace)throw Error('replace failed');this.track=t;},getParameters:()=>({degradationPreference:this.preference,encodings:[{...this.options.sendEncodings[0]}]}),setParameters:async p=>{this.options.sendEncodings=p.encodings;this.preference=p.degradationPreference;}}};}async getStats(){return new Map([['t',{type:'transport',selectedCandidatePairId:'p'}],['p',{currentRoundTripTime:.4,availableOutgoingBitrate:300000}]]);}async createOffer(){return {type:'offer',sdp};}async setLocalDescription(d){this.localDescription=d;}async setRemoteDescription(d){this.remoteDescription=d;}close(){this.closed=true;}}
function setup({gather=async()=>{},quality='standard'}={}){let t=1700000000000,seq=0;const track=new Track(),blanks=[],peers=[],timers=new Map(),stream={getVideoTracks:()=>[track],getTracks:()=>[track]};const group=createDirectGroup({stream,quality,makeBlank:()=>{const t=new Track();blanks.push(t);return {track:t,close:()=>t.stop()};},makePeer:()=>{const p=new PC();peers.push(p);return p;},gather,now:()=>t,setTimer:(fn,ms)=>{timers.set(++seq,{fn,at:t+ms});return seq;},clearTimer:id=>timers.delete(id)});return {group,track,blanks,peers,now:()=>t,advance:ms=>{t+=ms;for(const [id,v] of [...timers])if(v.at<=t&&timers.has(id)){timers.delete(id);v.fn();}},timers};}
const answer=(offer,now)=>encodeSignal({type:'answer',session:decodeSignal(offer,{type:'offer',now}).session,sdp:sdp.replace('sendonly','recvonly'),created:now});
test('three independent peers share one track and enforce concurrent cap',async()=>{const x=setup();try{const slots=await Promise.all(Array.from({length:GROUP_LIMIT},()=>x.group.add()));assert.equal(new Set(slots.map(a=>decodeSignal(a.offer,{type:'offer',now:x.now()}).session)).size,3);assert.ok(x.peers.every(p=>p.track===x.track&&p.options.sendEncodings[0].maxBitrate===750000));await assert.rejects(x.group.add(),/최대 3명/);}finally{x.group.end();}assert.ok(x.peers.every(p=>p.closed));assert.equal(x.track.readyState,'ended');});
test('wrong slot answer rejected without closing valid waiting slot',async()=>{const x=setup();try{const a=await x.group.add(),b=await x.group.add();await assert.rejects(x.group.answer(a.id,answer(b.offer,x.now())));await x.group.answer(a.id,answer(a.offer,x.now()));await assert.rejects(x.group.answer(a.id,answer(a.offer,x.now())),/응답 적용 불가/);assert.equal(x.group.snapshot().count,2);}finally{x.group.end();}});
test('per-slot timeout and absolute group deadline, reconnect does not extend',async()=>{const x=setup();try{const a=await x.group.add();await x.group.answer(a.id,answer(a.offer,x.now()));x.peers[0].connectionState='connected';x.peers[0].onconnectionstatechange();await x.group.add();x.advance(300001);assert.equal(x.group.snapshot().count,1);assert.ok(x.peers[1].closed);x.peers[0].connectionState='disconnected';x.peers[0].onconnectionstatechange();x.peers[0].connectionState='connected';x.peers[0].onconnectionstatechange();x.advance(GROUP_MS-300001);assert.equal(x.group.snapshot().closed,true);}finally{x.group.end();}});
test('remove one receiver preserves stream and other peers',async()=>{const x=setup();try{const a=await x.group.add();await x.group.add();x.group.remove(a.id);assert.ok(x.peers[0].closed);assert.ok(!x.peers[1].closed);assert.equal(x.track.readyState,'live');assert.equal(x.group.snapshot().count,1);}finally{x.group.end();}});
test('capture ended stops group and cancels in-flight offer',async()=>{let release;const x=setup({gather:()=>new Promise(r=>release=r)});const p=x.group.add();const rejected=assert.rejects(p,/종료/);while(!release)await new Promise(r=>setImmediate(r));x.track.dispatchEvent(new Event('ended'));release();await rejected;assert.equal(x.group.snapshot().closed,true);assert.equal(x.group.snapshot().count,0);});

test('selected quality is fixed for group and all slots share bounded encoder cap',async()=>{const x=setup({quality:'detail'});try{await x.group.add();await x.group.add();assert.equal(x.group.snapshot().quality,'detail');assert.ok(x.peers.every(p=>p.options.sendEncodings[0].maxBitrate===1500000&&p.options.sendEncodings[0].maxFramerate===10));}finally{x.group.end();}});

test('group sampling changes only connected peer and report omits offer and session',async()=>{const x=setup();try{const a=await x.group.add();await x.group.add();await x.group.answer(a.id,answer(a.offer,x.now()));x.peers[0].connectionState='connected';x.peers[0].onconnectionstatechange();for(let i=0;i<3;i++)await x.group.sample();assert.equal(x.peers[0].options.sendEncodings[0].maxBitrate,500000);assert.equal(x.peers[1].options.sendEncodings[0].maxBitrate,750000);const r=x.group.report();assert.equal(r.peakConnected,1);assert.equal(r.receivers[0].adjustments,1);assert.ok(!JSON.stringify(r).includes('offer'));assert.ok(!JSON.stringify(r).includes('sdp'));x.group.remove(a.id);assert.equal(x.group.report().receivers.length,2);}finally{x.group.end();}assert.equal(x.group.report().ended,true);});

test('detail group requests resolution after answer and records confirmation',async()=>{const x=setup({quality:'detail'});try{const a=await x.group.add();await x.group.answer(a.id,answer(a.offer,x.now()));assert.equal(x.group.snapshot().slots[0].resolutionPreference,'applied');assert.equal(x.peers[0].options.sendEncodings[0].maxBitrate,1500000);assert.equal(x.peers[0].preference,'maintain-resolution');}finally{x.group.end();}});

test('late sample from disconnected epoch cannot become current metrics after recovery',async()=>{const x=setup();try{const a=await x.group.add();await x.group.answer(a.id,answer(a.offer,x.now()));const p=x.peers[0];p.connectionState='connected';p.onconnectionstatechange();await x.group.sample();assert.equal(x.group.snapshot().slots[0].metricsAt,x.now());let release;const orig=p.getStats.bind(p);p.getStats=()=>new Promise(r=>release=r);const sample=x.group.sample();p.connectionState='disconnected';p.onconnectionstatechange();p.connectionState='connected';p.onconnectionstatechange();release(await orig());await sample;assert.equal(x.group.snapshot().slots[0].metricsAt,null);p.getStats=orig;await x.group.sample();assert.equal(x.group.snapshot().slots[0].metricsAt,x.now());p.getStats=async()=>{throw Error('stats unavailable')};await x.group.sample();assert.equal(x.group.snapshot().slots[0].metricsAt,null);}finally{x.group.end();}});

test('presenter pause sends a replacement black track to existing and newly joined peers without extending deadline',async()=>{
 const x=setup();try{
  await x.group.add();const deadline=x.group.snapshot().deadline;
  assert.equal(await x.group.setPaused(true),true);assert.equal(x.track.enabled,false);
  await x.group.add();assert.ok(x.peers.every(p=>p.track===x.blanks[0]&&p.track.enabled&&!p.closed));
  assert.equal(x.group.snapshot().paused,true);assert.equal(x.group.snapshot().deadline,deadline);
  assert.equal(await x.group.setPaused(false),false);assert.ok(x.peers.every(p=>p.track===x.track&&p.track.enabled&&!p.closed));
  assert.equal(x.blanks[0].readyState,'ended');assert.equal(x.group.snapshot().count,2);await assert.rejects(x.group.setPaused('true'));
 }finally{x.group.end();}
 assert.equal(x.track.readyState,'ended');await assert.rejects(x.group.setPaused(false));
});
test('partial sender replacement failure closes every peer and stops captured and black tracks',async()=>{
 const x=setup();await x.group.add();await x.group.add();x.peers[1].failReplace=true;
 await assert.rejects(x.group.setPaused(true),/replace failed/);
 assert.equal(x.group.snapshot().closed,true);assert.ok(x.peers.every(p=>p.closed));assert.equal(x.track.readyState,'ended');assert.equal(x.blanks[0].readyState,'ended');
});

const sourceFor=t=>({getTracks:()=>[t],getVideoTracks:()=>[t]});
test('source replacement keeps slots, expires at original deadline and stops old capture',async()=>{
 const x=setup(),next=new Track();
 try{await x.group.add();await x.group.add();const expiry=x.group.snapshot().deadline;
  assert.equal(await x.group.replaceSource(sourceFor(next)),true);
  assert.equal(x.track.readyState,'ended');assert.equal(next.readyState,'live');
  assert.ok(x.peers.every(p=>p.track===next&&!p.closed));
  await x.group.add();assert.equal(x.peers[2].track,next);assert.equal(x.group.snapshot().deadline,expiry);
  x.track.dispatchEvent(new Event('ended'));assert.equal(x.group.snapshot().closed,false);
  next.dispatchEvent(new Event('ended'));assert.equal(x.group.snapshot().closed,true);
 }finally{x.group.end();}
 assert.equal(next.readyState,'ended');
});
test('source replacement while paused never enables new capture before resume',async()=>{
 const x=setup(),next=new Track();
 try{await x.group.add();await x.group.setPaused(true);
  await x.group.replaceSource(sourceFor(next));assert.equal(next.enabled,false);assert.equal(x.track.readyState,'ended');
  assert.equal(x.peers[0].track,x.blanks[0]);await x.group.add();assert.equal(x.peers[1].track,x.blanks[0]);
  await x.group.setPaused(false);assert.ok(x.peers.every(p=>p.track===next&&p.track.enabled));
 }finally{x.group.end();}
 assert.equal(next.readyState,'ended');
});
test('partial source replacement failure stops both captures and closes all peers',async()=>{
 const x=setup(),next=new Track();await x.group.add();await x.group.add();x.peers[1].failReplace=true;
 await assert.rejects(x.group.replaceSource(sourceFor(next)),/replace failed/);
 assert.equal(x.group.snapshot().closed,true);assert.equal(x.track.readyState,'ended');assert.equal(next.readyState,'ended');assert.ok(x.peers.every(p=>p.closed));
});
