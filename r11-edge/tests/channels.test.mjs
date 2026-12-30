import test from 'node:test';
import assert from 'node:assert/strict';
import {channelOperation} from '../server/channels.js';
const key='a'.repeat(64);
function fixture(verifyPresenter=async(org,pin)=>pin===(org==='sosa'?'111111':'222222')){
 let record={},now=1000000;
 const run=async data=>{const x=await channelOperation(record,data,{hostKey:key,now,verifyPresenter});record=x.record;return x.result;};
 const start=(channel,participationCode,organization='sosa',pin='111111')=>run({op:'start',channel,organization,presenter:'시험 발표자',title:'시험 공유방',key:pin,participationCode});
 return {run,start,advance:ms=>now+=ms};
}
test('same institution can start three rooms, no fourth and no duplicate channel',async()=>{
 const f=fixture();for(let i=1;i<=3;i++)assert.equal((await f.start(i,String(123450+i))).status,200);
 assert.equal((await f.start(1,'123455')).status,409);assert.equal((await f.start(4,'123456')).status,400);
 const status=await f.run({op:'channels'});assert.equal(status.body.channels.filter(c=>c.active).length,3);
 assert.ok(status.body.channels.every(c=>!('presenter' in c)&&!('title' in c)));
});
test('organization authentication and unique codes across rooms',async()=>{
 const f=fixture();assert.equal((await f.start(1,'123451','women')).status,403);
 assert.equal((await f.start(1,'123451')).status,200);
 assert.equal((await f.start(2,'123451','women','222222')).status,409);
 assert.equal((await f.start(2,'123452','women','222222')).status,200);
});
test('join by code/link, channel validation, metadata after lookup, independent stop',async()=>{
 const f=fixture(),a=(await f.start(1,'123451')).body,b=(await f.start(2,'123452')).body;
 assert.equal((await f.run({op:'join',code:'123451',channel:2})).status,404);
 const found=await f.run({op:'lookup',code:'123451'});assert.equal(found.body.presenter,'시험 발표자');
 const v=(await f.run({op:'join',code:'123451'})).body,w=(await f.run({op:'join',code:b.code})).body;
 assert.equal(v.channel,1);assert.equal(w.channel,2);
 assert.equal((await f.run({op:'stop',token:v.token})).status,403);
 assert.equal((await f.run({op:'stop',token:a.token})).status,200);
 assert.equal((await f.run({op:'viewer-poll',token:v.token})).status,403);
 assert.equal((await f.run({op:'viewer-poll',token:w.token})).status,200);
 assert.equal((await f.run({op:'host-poll',token:b.token})).status,200);
 assert.equal((await f.start(1,'123451')).status,200);
});
test('expired host lease releases only stale room',async()=>{
 const f=fixture();await f.start(1,'123451');const b=(await f.start(2,'123452')).body;
 f.advance(90000);await f.run({op:'host-poll',token:b.token});f.advance(31000);
 const s=(await f.run({op:'channels'})).body.channels;assert.equal(s[0].active,false);assert.equal(s[1].active,true);
});
test('failed authentication bounded; other institutions unaffected',async()=>{
 const f=fixture();for(let i=0;i<12;i++)assert.equal((await f.start(1,'123451','sosa','333333')).status,403);
 assert.equal((await f.start(1,'123451')).status,429);
 assert.equal((await f.start(2,'123452','women','222222')).status,200);
 f.advance(60001);assert.equal((await f.start(1,'123451')).status,200);
});

test('new institutions are recognized but require their own registered presenter authentication',async()=>{
 const f=fixture(async(org,pin)=>org==='foundation'&&pin==='222222');
 for(const org of ['counseling','womenhall'])assert.equal((await f.start(1,'123451',org,'222222')).status,403);
 assert.equal((await f.start(1,'123451','unknown','222222')).status,400);
 assert.equal((await f.start(1,'123451','foundation','222222')).status,200);
});

 test('new institutions with registered credentials authenticate independently',async()=>{const f=fixture(async(org,pin)=>['counseling','womenhall'].includes(org)&&pin==='654321');assert.equal((await f.start(1,'123451','counseling','111111')).status,403);assert.equal((await f.start(1,'123451','counseling','654321')).status,200);assert.equal((await f.start(2,'123452','womenhall','654321')).status,200);});
