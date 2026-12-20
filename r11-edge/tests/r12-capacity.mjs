import assert from 'node:assert/strict';
import {performance} from 'node:perf_hooks';
import {createWebSignal,memoryWebStore} from '../server/web-signal.js';
import {encodeSignal} from '../src/direct-protocol.js';
let now=1_000_000;
const base=now, minute=60000, hour=60*minute, origin='https://sosayouth.github.io';
const store=memoryWebStore({verifyPresenter:async(org,pin)=>org==='sosa'&&pin==='111111'});
const handle=createWebSignal({enabled:true,origin,hostKey:'a'.repeat(64),store,now:()=>now,requirePresenterPin:true});
let calls=0; const start=performance.now();
async function call(data,status=200){
 const r=await handle(new Request(origin,{method:'POST',headers:{origin,'Content-Type':'application/json'},body:JSON.stringify(data)}));
 const b=await r.json();calls++;assert.equal(r.status,status,data.op+' '+JSON.stringify(b));return b;
}
const hosts=await Promise.all([1,2,3].map(channel=>call({op:'start',organization:'sosa',presenter:'시험',title:'채널 '+channel,key:'111111',channel,participationCode:String(234560+channel)})));
const viewers=await Promise.all(hosts.map((h,i)=>Promise.all(Array.from({length:30},()=>call({op:'join',code:String(234561+i)})))));
assert.equal(new Set(viewers.flat().map(v=>v.token)).size,90);
for(const h of hosts) await call({op:'join',code:h.code},409);
for(let i=0;i<3;i++){
 const host=hosts[i];for(const v of viewers[i]){
  const session=(i*100+v.id).toString(16).padStart(32,'0');
  const signal=type=>encodeSignal({session,type,created:now,sdp:'v=0\r\nm=video 9 UDP/TLS/RTP/SAVPF 96\r\na='+(type==='offer'?'sendonly':'recvonly')+'\r\n'});
  await call({op:'offer',token:host.token,id:v.id,signal:signal('offer')});
  assert.equal((await call({op:'viewer-poll',token:v.token})).phase,'offered');
  await call({op:'answer',token:v.token,signal:signal('answer')});
  await call({op:'ack',token:host.token,id:v.id});
 }
}
console.log('PASS: 3 rooms, 90 unique viewers, 90 synthetic offer/answer exchanges, 31st viewer rejected in each channel');
async function wave(){
 const results=await Promise.all([...hosts.map(h=>call({op:'host-poll',token:h.token})),...viewers.flat().map(v=>call({op:'viewer-poll',token:v.token}))]);
 assert.ok(results.slice(0,3).every(r=>r.slots.length===30&&r.slots.every(s=>s.phase==='active')));
 assert.ok(results.slice(3).every(r=>r.phase==='active'));
}
for(let offset=2500;offset<=60000;offset+=2500){now=base+offset;await wave();}
console.log('PASS: peak 2.5 second polling cadence, 744 polls per channel per minute');
for(let offset=70000;offset<=10*minute;offset+=10000){now=base+offset;await wave();}
console.log('PASS: 10 virtual minutes including peak and steady 10-second cadence');
for(let offset=10*minute+30000;offset<4*hour;offset+=30000){now=base+offset;await wave();if(offset%hour===0)console.log('PASS: virtual hour',offset/hour);}
now=base+4*hour-1;await wave();
now=base+4*hour;assert.equal((await call({op:'channels'})).channels.filter(c=>c.active).length,0);
for(const h of hosts)await call({op:'host-poll',token:h.token},403);
for(const v of viewers.flat())await call({op:'viewer-poll',token:v.token},403);
console.log(JSON.stringify({test:'R12 synthetic signaling only',virtualHours:4,channels:3,viewers:90,requests:calls,wallSeconds:Math.round((performance.now()-start)/1000),result:'PASS'}));
