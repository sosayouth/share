import test from 'node:test';
import assert from 'node:assert/strict';
import {once} from 'node:events';
import {makeLanServer,makeSyntheticLanServer} from '../server/lan.js';
const key='a'.repeat(64),token='b'.repeat(64);
async function exercise(options,fn){
 const probe=makeLanServer({origin:'http://127.0.0.1:1',hostKey:key});probe.listen(0,'127.0.0.1');await once(probe,'listening');
 const port=probe.address().port;await new Promise(r=>probe.close(r));
 const origin='http://127.0.0.1:'+port,s=makeLanServer({origin,hostKey:key,...options});
 s.listen(port,'127.0.0.1');await once(s,'listening');
 const request=(value=token,headers={})=>fetch(origin+'/api/launch-auth',{method:'POST',headers:{Origin:origin,'Content-Type':'application/json',...headers},body:JSON.stringify({token:value})});
 try{await fn({origin,request});}finally{s.closeAllConnections();await new Promise(r=>s.close(r));}
}
test('launch auth rejects wrong token, cross-origin, GET, replay; permits one same-origin POST',async()=>{
 await exercise({launchToken:token},async({origin,request})=>{
  assert.equal((await fetch(origin+'/api/launch-auth')).status,404);
  assert.equal((await request('c'.repeat(64))).status,403);
  assert.equal((await request(token,{Origin:'https://other.example'})).status,403);
  assert.equal((await request(token,{'Sec-Fetch-Site':'cross-site'})).status,403);
  const r=await request();assert.equal(r.status,200);assert.equal(r.headers.get('cache-control'),'no-store');
  assert.deepEqual(await r.json(),{format:'SHARE_LAUNCH_AUTH_V1',key});
  assert.equal((await request()).status,403);
 });
});
test('launch auth expires and remains disabled unless explicitly opted in',async()=>{
 let clock=1000;await exercise({launchToken:token,now:()=>clock},async({request})=>{clock+=120000;assert.equal((await request()).status,403);});
 await exercise({},async({request})=>assert.equal((await request()).status,403));
 assert.throws(()=>makeLanServer({origin:'http://localhost:8788',hostKey:key,launchToken:token}),/loopback/);
 assert.throws(()=>makeSyntheticLanServer({origin:'http://127.0.0.1:8788',hostKey:key,launchToken:token}),/loopback/);
});
