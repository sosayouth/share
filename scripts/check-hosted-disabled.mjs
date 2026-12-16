// One-shot live staging verification, using ONLY Supabase's explicitly public client keys.
// No privileged key, presenter key, DB credential, room creation or media capture.
import assert from 'node:assert/strict';
const endpoint='https://yopweozdrvhfiiqohkwe.supabase.co/functions/v1/share-web-signal';
const origin='https://sosayouth.github.io';
// Both keys below are intended for public browser use. They confer no host permission.
const anon="eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6InlvcHdlb3pkcnZoZmlpcW9oa3dlIiwicm9sZSI6ImFub24iLCJpYXQiOjE3ODkwMzIyODcsImV4cCI6MjEwNDYwODI4N30.q_8BC_Yz2AI9muR6x0ZTvw4y-TNMnOwZ9uscxA9HIuk";
const publishable="sb_publishable_-A-JAxDTvnaRkOGe5bXnUg_jopOZ5yr";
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

if(Date.now()<Date.parse('2026-12-16T06:49:00Z')){
 const r=await request({apikey:publishable,Authorization:'Bearer '+anon,'X-SHARE-Staging-Probe':'repair-v1'});
 const b=await r.json();
 const stages=['mode','host-config','missing','invalid-uri','db-config','password-format','driver','pool-auth','tls','network','connect','role','state','pass'];
 const stage=b?.format==='SHARE_REPAIR_V1'&&stages.includes(b.stage)?b.stage:'probe-not-served';
 console.log('SHARE_REPAIR_V1 '+JSON.stringify({status:r.status,stage}));
 assert.equal(stage,'pass','Repaired DB scoped read verification');
}
