// Server-only adapter. No default transport or public endpoint.
const ROOT='https://rtc.live.cloudflare.com/v1/turn/keys/';
const id=x=>{if(typeof x!=='string'||!/^[-\w]{1,128}$/.test(x))throw Error('Invalid TURN key id');return x;};
const allowed=/^(?:stun:stun\.cloudflare\.com:(?:3478|443)|turn:turn\.cloudflare\.com:(?:3478|443|80)\?transport=(?:udp|tcp)|turns:turn\.cloudflare\.com:(?:5349|443)\?transport=tcp)$/;
export function createTurn({keyId,secret,transport}={}){
 if(typeof transport!=='function'||!secret)throw Error('TURN disabled: explicit transport required');
 const root=ROOT+id(keyId)+'/credentials/';
 const call=async(path,body)=>{const r=await transport(root+path,{method:'POST',headers:{Authorization:'Bearer '+secret,'Content-Type':'application/json'},...(body?{body:JSON.stringify(body)}:{})});if(!r.ok)throw Error('TURN HTTP '+r.status);return r;};
 return {
 async issue(ttl=120,{tlsOnly=false}={}){
  if(!Number.isInteger(ttl)||ttl<60||ttl>300)throw Error('TURN TTL outside lab bounds');
  const r=await call('generate-ice-servers',{ttl}),data=await r.json();
  if(!Array.isArray(data.iceServers)||data.iceServers.length>10)throw Error('Invalid ICE server response');
  const iceServers=[];
  for(const s of data.iceServers){const urls=(Array.isArray(s.urls)?s.urls:[s.urls]).filter(u=>typeof u==='string'&&allowed.test(u)&&(!tlsOnly||u==='turns:turn.cloudflare.com:443?transport=tcp'));if(!urls.length)continue;
   const relay=urls.some(u=>u.startsWith('turn'));if(relay&&(typeof s.username!=='string'||!s.username||s.username.length>512||typeof s.credential!=='string'||!s.credential||s.credential.length>512))throw Error('Missing relay credentials');
   iceServers.push(relay?{urls,username:s.username,credential:s.credential}:{urls});
  }
  if(!iceServers.some(s=>s.username))throw Error('No approved relay endpoint');return {iceServers,ttl};
 },
 async revoke(username){if(typeof username!=='string'||!username||username.length>512)throw Error('Invalid TURN username');const r=await call(encodeURIComponent(username)+'/revoke');if(r.status!==204)throw Error('Unconfirmed TURN revoke');return true;}
 };
}
