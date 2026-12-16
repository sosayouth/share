// One-shot non-mutating live staging check. No private credentials, no capture, no room creation.
import assert from 'node:assert/strict';
const endpoint='https://yopweozdrvhfiiqohkwe.supabase.co/functions/v1/share-web-signal';
const origin='https://sosayouth.github.io';
const key=process.env.SHARE_PUBLIC_ANON_JWT??'';
if(key){
 const parts=key.split('.');
 assert.equal(parts.length,3,'Legacy public JWT expected, never a secret or service-role key');
 const claim=JSON.parse(Buffer.from(parts[1],'base64url').toString('utf8'));
 assert.equal(claim.role,'anon','Only the public anon JWT may be used');
 assert.equal(claim.ref,'yopweozdrvhfiiqohkwe');
}
const request=async(headers={})=>fetch(endpoint,{method:'POST',redirect:'error',headers:{Origin:origin,'Content-Type':'application/json',...headers},body:'{"op":"health"}',signal:AbortSignal.timeout(10000)});
const blocked=await request();assert.ok([401,403].includes(blocked.status),'Gateway must reject unauthenticated requests: '+blocked.status);
const result={gatewayDenied:true,runtimeDisabled:null,actualMediaVerified:false};
if(key){const staged=await request({apikey:key,Authorization:'Bearer '+key});assert.equal(staged.status,503,'Staging must remain disabled');const body=await staged.json();assert.equal(body.error,'SHARE web mode disabled');result.runtimeDisabled=true;}
console.log('SHARE_HOSTED_STAGING_CHECK '+JSON.stringify(result));
