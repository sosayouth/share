import test from 'node:test';
import assert from 'node:assert/strict';
import {createWebSignal,memoryWebStore} from '../server/web-signal.js';
import {createWebTransport} from '../src/web-transport.js';
import {makeLanApi} from '../src/lan-client.js';
const origin='https://sosayouth.github.io',endpoint='https://yopweozdrvhfiiqohkwe.supabase.co/functions/v1/share-web-signal',key='a'.repeat(64),publishableKey='sb_publishable_test';
function rig(){
 let time=1700000000000;const store=memoryWebStore();
 const handler=()=>createWebSignal({enabled:true,origin,hostKey:key,store,now:()=>time});
 const request=(data,from=origin)=>handler()(new Request(endpoint,{method:'POST',headers:{Origin:from,'Content-Type':'application/json'},body:JSON.stringify(data)}));
 const transport=createWebTransport({enabled:true,endpoint,publishableKey,transport:(url,opts)=>handler()(new Request(url,{...opts,headers:{...opts.headers,Origin:origin}}))});
 return {store,request,api:makeLanApi({transport}),advance:ms=>time+=ms};
}
test('separate HTTPS requests preserve room tokens, cap and host-only commands',async()=>{
 const {api,store,request}=rig();await assert.rejects(api('start',{key:'wrong'}),e=>e.status===403);
 const h=await api('start',{key}),v=await api('join',{code:h.code});
 assert.ok(h.token&&v.token);assert.equal((await api('viewer-poll',{token:v.token})).paused,false);
 await assert.rejects(api('pause',{token:v.token,paused:true}),e=>e.status===403);
 await api('pause',{token:h.token,paused:true});assert.equal((await api('viewer-poll',{token:v.token})).paused,true);
 const joins=await Promise.allSettled([1,2,3].map(()=>api('join',{code:h.code})));assert.equal(joins.filter(x=>x.status==='fulfilled').length,2);
 const persisted=JSON.stringify(store.inspect());for(const secret of [key,h.token,h.code,v.token])assert.ok(!persisted.includes(secret));
 assert.equal((await request({op:'health'},'https://wrong.invalid')).status,403);
 await api('stop',{token:h.token});assert.equal(store.inspect().room,null);await assert.rejects(api('viewer-poll',{token:v.token}),e=>e.status===403);
});
test('absolute expiry and rate window survive separate invocations',async()=>{
 const {api,request,advance,store}=rig();const h=await api('start',{key});
 const responses=await Promise.all(Array.from({length:245},()=>request({op:'host-poll',token:h.token})));
 assert.ok(responses.some(r=>r.status===429));assert.equal(store.inspect().calls,240);
 advance(60001);assert.equal((await request({op:'host-poll',token:h.token})).status,200);
 advance(900000);assert.equal((await request({op:'host-poll',token:h.token})).status,403);assert.equal(store.inspect().room,null);
});
test('disabled mode, wrong endpoints and secret keys fail closed',async()=>{
 const h=createWebSignal();assert.equal((await h(new Request(endpoint))).status,503);
 for(const cfg of [{enabled:false,endpoint,publishableKey},{enabled:true,endpoint:'https://other.supabase.co/functions/v1/share-web-signal',publishableKey},{enabled:true,endpoint,publishableKey:'sb_secret_test'}])assert.throws(()=>createWebTransport(cfg));
});

test('invalid traffic cannot exhaust authorized room quota; shutdown survives quota exhaustion',async()=>{
 const {api,request,store}=rig(),h=await api('start',{key}),v=await api('join',{code:h.code});
 const bad=await Promise.all(Array.from({length:100},()=>request({op:'viewer-poll',token:'f'.repeat(64)})));
 assert.equal(bad.filter(r=>r.status===429).length,40);
 assert.equal(store.inspect().calls,2);
 assert.equal((await api('viewer-poll',{token:v.token})).paused,false);
 const results=await Promise.all(Array.from({length:240},()=>request({op:'host-poll',token:h.token})));
 assert.ok(results.some(r=>r.status===429));
 await api('stop',{token:h.token});assert.equal(store.inspect().room,null);
});

test('health checks the state store, never creates or mutates a room, and rejects unavailable databases',async()=>{
 const {store,request}=rig();assert.equal((await request({op:'health'})).status,200);assert.equal(store.inspect(),null);
 const broken=createWebSignal({enabled:true,origin,hostKey:key,store:{probe:async()=>{throw Error('db offline');},run:async()=>assert.fail('health must not mutate state')}});
 const res=await broken(new Request(endpoint,{method:'POST',headers:{Origin:origin,'Content-Type':'application/json'},body:'{"op":"health"}'}));
 assert.equal(res.status,503);assert.doesNotMatch(await res.text(),/db offline/);
});

test('legacy public JWT compatibility never accepts admin roles or foreign projects',async()=>{
 const fake=(role,ref)=>Buffer.from(JSON.stringify({alg:'HS256',typ:'JWT'})).toString('base64url')+'.'+Buffer.from(JSON.stringify({role,ref})).toString('base64url')+'.fixture';
 const jwt=fake('anon','yopweozdrvhfiiqohkwe');
 let seen;
 const t=createWebTransport({enabled:true,endpoint,publishableKey,anonJwt:jwt,transport:async(url,opts)=>{seen=opts.headers;return Response.json({ok:true});}});
 await t('/api/health',{method:'GET'});assert.equal(seen.Authorization,'Bearer '+jwt);assert.equal(seen.apikey,publishableKey);
 for(const anonJwt of [fake('service_role','yopweozdrvhfiiqohkwe'),fake('authenticated','yopweozdrvhfiiqohkwe'),fake('anon','other'), 'invalid'])assert.throws(()=>createWebTransport({enabled:true,endpoint,publishableKey,anonJwt}));
 const r=await createWebSignal({enabled:true,origin,hostKey:key,store:memoryWebStore()})(new Request(endpoint,{method:'OPTIONS',headers:{Origin:origin,'Access-Control-Request-Headers':'authorization,apikey,content-type'}}));
 assert.equal(r.status,204);assert.match(r.headers.get('Access-Control-Allow-Headers'),/authorization/i);
});

test('approved pilot fails closed outside a bounded window and drains existing rooms',async()=>{
 const start=1700000000000,end=start+1800000;
 let time=start-1;const store=memoryWebStore();
 const handler=createWebSignal({enabled:true,origin,hostKey:key,store,now:()=>time,pilotWindow:{start,end}});
 const request=data=>handler(new Request(endpoint,{method:'POST',headers:{Origin:origin,'Content-Type':'application/json'},body:JSON.stringify(data)}));
 assert.equal((await request({op:'health'})).status,503);
 assert.equal((await request({op:'start',key})).status,503);
 assert.equal(store.inspect(),null);
 time=start;
 assert.equal((await request({op:'health'})).status,200);
 const first=await request({op:'start',key});assert.equal(first.status,200);
 const h=await first.json();assert.equal((await request({op:'stop',token:h.token})).status,200);
 time=end-900000;
 const last=await request({op:'start',key});assert.equal(last.status,200);
 const room=await last.json();
 time+=1;
 assert.equal((await request({op:'start',key})).status,503);
 assert.equal((await request({op:'join',code:room.code})).status,200);
 assert.equal((await request({op:'host-poll',token:room.token})).status,200);
 assert.equal((await request({op:'stop',token:room.token})).status,200);
 time=end;
 assert.equal((await request({op:'health'})).status,503);
 assert.equal((await request({op:'join',code:room.code})).status,503);
 assert.equal(store.inspect().room,null);
 for(const window of [{start,end:start+1800001},{start,end:start+899999},{start:NaN,end}]){
  assert.throws(()=>createWebSignal({enabled:true,origin,hostKey:key,store,pilotWindow:window}),/Invalid pilot window/);
 }
});
