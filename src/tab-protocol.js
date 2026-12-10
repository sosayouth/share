// Local-only signaling. No network relay, no third-party service.
export const HOST='host', MAX_TABS=3, ROOM_MS=120*60*1000, PEER_TIMEOUT=30000;
export function validId(x){return typeof x==='string'&&/^[a-f0-9]{32}$/.test(x);}
export function newId(cryptoObject=globalThis.crypto){return Array.from(cryptoObject.getRandomValues(new Uint8Array(16)),v=>v.toString(16).padStart(2,'0')).join('');}
export function channelName(code){if(!validId(code))throw Error('참여 코드 오류');return 'share-local-v012:'+code;}
export function inviteURL(base,code){if(!validId(code))throw Error('참여 코드 오류');const u=new URL('./viewer.html',base);u.search='';u.hash='room='+code;return u.href;}
export function parseInvite(value,base){const x=String(value??'').trim();if(validId(x))return x;try{const u=new URL(x,base),expected=new URL('./viewer.html',base);if(u.origin!==expected.origin||u.pathname!==expected.pathname||u.search)return null;const code=new URLSearchParams(u.hash.slice(1)).get('room');return validId(code)?code:null;}catch{return null;}}
const types=new Set(['join','offer','answer','ice','reject','end','leave','ping','pong']);
export function packet(from,to,type,data=null){return {v:1,from,to,type,data};}
export function validPacket(m,to){if(!m||m.v!==1||m.to!==to||!types.has(m.type)||m.from===to||!(m.from===HOST||validId(m.from)))return false;if(['offer','answer'].includes(m.type))return m.data?.type===m.type&&typeof m.data.sdp==='string'&&m.data.sdp.length>0&&m.data.sdp.length<=100000;if(m.type==='ice')return typeof m.data?.candidate==='string'&&m.data.candidate.length<=4096;return true;}
export function isSupported({host=false}={}){return !!(globalThis.isSecureContext&&globalThis.BroadcastChannel&&globalThis.RTCPeerConnection&&globalThis.crypto?.getRandomValues&&(!host||globalThis.navigator?.mediaDevices?.getDisplayMedia));}
export async function acceptIce(pc,candidate,queue){if(!candidate)return;if(!pc.remoteDescription){if(queue.length<128)queue.push(candidate);return;}await pc.addIceCandidate(candidate);}
export async function flushIce(pc,queue){for(const c of queue.splice(0))await pc.addIceCandidate(c);}
