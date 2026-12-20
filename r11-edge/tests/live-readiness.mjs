import assert from 'node:assert/strict';
import {WEB_CONFIG} from '../../docs/pilot/src/web-config-r11.js';
const headers={Origin:'https://sosayouth.github.io','Content-Type':'application/json',apikey:WEB_CONFIG.publishableKey,Authorization:'Bearer '+WEB_CONFIG.anonJwt};
async function call(op,fields={},origin=headers.Origin){
 const result=await fetch(WEB_CONFIG.endpoint,{method:'POST',headers:{...headers,Origin:origin},body:JSON.stringify({op,...fields}),signal:AbortSignal.timeout(15000)});
 let json={};try{json=await result.json()}catch{}
 return {status:result.status,json};
}
const health=await call('health');console.log('R11 health status',health.status,'version',health.json.version??'unavailable');
assert.equal(health.status,200);assert.equal(health.json.multiChannel,true);assert.equal(health.json.version,'0.5.0');assert.equal(health.json.maxViewers,30);
const list=await call('channels');assert.equal(list.status,200);assert.deepEqual(list.json.channels.map(c=>c.id),[1,2,3]);assert.ok(list.json.channels.every(c=>!('presenter' in c)&&!('title' in c)));
assert.equal((await call('channels',{},'https://example.com')).status,403);
assert.equal((await call('start',{})).status,400);
console.log('PASS: deployed Supabase gateway, database readiness, channel list and unauthenticated start rejection (no meetings created)');
