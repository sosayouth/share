// One-shot live staging verification, using ONLY Supabase's explicitly public client keys.
// No privileged key, presenter key, DB credential, room creation or media capture.
import assert from 'node:assert/strict';
import {PUBLIC_WEB_CLIENT} from './public-web-client.mjs';
const {endpoint,anonJwt:anon,publishableKey:publishable}=PUBLIC_WEB_CLIENT;
const origin='https://sosayouth.github.io';
// Both keys below are intended for public browser use. They confer no host permission.
const claim=JSON.parse(Buffer.from(anon.split('.')[1],'base64url').toString('utf8'));
assert.equal(claim.role,'anon');assert.equal(claim.ref,"yopweozdrvhfiiqohkwe");
assert.match(publishable,/^sb_publishable_[A-Za-z0-9_-]+$/);
const request=async(headers={})=>fetch(endpoint,{method:'POST',redirect:'error',headers:{Origin:origin,'Content-Type':'application/json',...headers},body:'{"op":"health"}',signal:AbortSignal.timeout(10000)});
const denied=await request();
assert.ok([401,403].includes(denied.status),'Unauthenticated gateway request not rejected: '+denied.status);
const legacy=await request({apikey:anon,Authorization:'Bearer '+anon});
assert.equal(legacy.status,503,'Legacy anon gateway/runtime mismatch');
assert.equal((await legacy.json()).error,'SHARE web mode disabled');
const mixed=await request({apikey:publishable,Authorization:'Bearer '+anon});
assert.equal(mixed.status,503,'Browser header combination gateway/runtime mismatch');
assert.equal((await mixed.json()).error,'SHARE web mode disabled');
console.log('SHARE_HOSTED_STAGING_CHECK '+JSON.stringify({gatewayDenied:true,legacyRuntimeDisabled:true,mixedRuntimeDisabled:true,actualMediaVerified:false}));

if(Date.now()<Date.parse('2026-12-16T07:30:00Z')){
 const r=await request({apikey:publishable,Authorization:'Bearer '+anon,'X-SHARE-Staging-Probe':'lifecycle-v1'});
 const b=await r.json();
 const stages=['mode','config','connect','scope','start','join','pause','privacy','stop','rollback','pass'];
 const stage=b?.format==='SHARE_LIFECYCLE_V1'&&stages.includes(b.stage)?b.stage:'probe-not-served';
 console.log('SHARE_LIFECYCLE_V1 '+JSON.stringify({status:r.status,stage}));
 assert.equal(stage,'pass','Live synthetic lifecycle with rollback');
}
