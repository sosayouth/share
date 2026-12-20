import test from 'node:test';
import assert from 'node:assert/strict';
import {createWebSignal,memoryWebStore} from '../server/web-signal.js';
const origin='https://sosayouth.github.io';
function fixture(){
 let now=1_000_000, unavailable=false;
 const core=memoryWebStore({verifyPresenter:async(org,pin)=>org==='sosa'&&pin==='111111'});
 const store={probe:async()=>!unavailable,run:fn=>unavailable?Promise.reject(Error('simulated offline')):core.run(fn)};
 const handler=createWebSignal({enabled:true,origin,hostKey:'a'.repeat(64),store,now:()=>now,requirePresenterPin:true});
 async function call(data,expected=200){const r=await handler(new Request(origin,{method:'POST',headers:{origin,'Content-Type':'application/json'},body:JSON.stringify(data)}));const b=await r.json();assert.equal(r.status,expected,data.op+' '+JSON.stringify(b));return b;}
 const start=(channel,code,expected=200)=>call({op:'start',organization:'sosa',presenter:'시험',title:'시험방',key:'111111',channel,participationCode:code},expected);
 return {call,start,advance:ms=>now+=ms,online:v=>unavailable=!v,inspect:core.inspect};
}
test('simultaneous collision is atomic, channel reuse rejects stale credentials',async()=>{
 const f=fixture();const attempts=await Promise.allSettled([f.start(1,'123451'),f.start(1,'123452')]);assert.equal(attempts.filter(x=>x.status==='fulfilled').length,1);assert.match(attempts.find(x=>x.status==='rejected').reason.message,/409/);
 const old=attempts.find(x=>x.status==='fulfilled').value;
 await f.call({op:'stop',token:old.token});const next=await f.start(1,'123453');
 assert.notEqual(old.trialId,next.trialId);await f.call({op:'host-poll',token:old.token},403);await f.call({op:'join',code:old.code},404);
});
test('host crash returns only its channel after 120 seconds; viewers and other hosts continue',async()=>{
 const f=fixture(),a=await f.start(1,'123451'),b=await f.start(2,'123452'),c=await f.start(3,'123453');
 const [va,vb,vc]=await Promise.all([a,b,c].map(h=>f.call({op:'join',code:h.code})));
 f.advance(119999);for(const h of [b,c])await f.call({op:'host-poll',token:h.token});for(const v of [vb,vc])await f.call({op:'viewer-poll',token:v.token});
 assert.equal((await f.call({op:'channels'})).channels[0].active,true);
 f.advance(1);assert.deepEqual((await f.call({op:'channels'})).channels.map(x=>x.active),[false,true,true]);
 await f.call({op:'viewer-poll',token:va.token},403);for(const v of [vb,vc])await f.call({op:'viewer-poll',token:v.token});
 await f.start(1,'123451');await f.call({op:'host-poll',token:a.token},403);
});
test('viewer dropout releases its slot, rejoin succeeds; stored state outage recovers',async()=>{
 const f=fixture(),a=await f.start(1,'123451'),b=await f.start(2,'123452');
 const v=await f.call({op:'join',code:a.code}),w=await f.call({op:'join',code:b.code});
 f.advance(60000);await f.call({op:'host-poll',token:a.token});await f.call({op:'host-poll',token:b.token});await f.call({op:'viewer-poll',token:w.token});
 f.online(false);await f.call({op:'health'},503);await f.call({op:'host-poll',token:a.token},503);
 f.advance(30000);f.online(true);await f.call({op:'health'});await f.call({op:'host-poll',token:a.token});await f.call({op:'host-poll',token:b.token});await f.call({op:'viewer-poll',token:w.token});
 f.advance(30000);assert.equal((await f.call({op:'host-poll',token:a.token})).slots.length,0);
 await f.call({op:'viewer-poll',token:v.token},403);const newV=await f.call({op:'join',code:a.code});assert.notEqual(newV.token,v.token);assert.equal((await f.call({op:'host-poll',token:b.token})).slots.length,1);
});
test('lock, link rotation, pause and stop are isolated per channel',async()=>{
 const f=fixture(),a=await f.start(1,'123451'),b=await f.start(2,'123452');
 const v=await f.call({op:'join',code:a.code}),w=await f.call({op:'join',code:b.code});
 await f.call({op:'admission',token:a.token,locked:true});await f.call({op:'join',code:a.code},403);await f.call({op:'join',code:b.code});
 await f.call({op:'pause',token:a.token,paused:true});assert.equal((await f.call({op:'viewer-poll',token:v.token})).paused,true);assert.equal((await f.call({op:'viewer-poll',token:w.token})).paused,false);
 const newCode=(await f.call({op:'rotate',token:a.token})).code;await f.call({op:'admission',token:a.token,locked:false});await f.call({op:'join',code:a.code},404);await f.call({op:'join',code:newCode});await f.call({op:'join',code:'123451'});
 await f.call({op:'stop',token:a.token});await f.call({op:'viewer-poll',token:w.token});assert.equal((await f.call({op:'channels'})).channels[1].active,true);
});
