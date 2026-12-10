// Standalone browser negotiation adapter; not wired to the public UI.
// api is a trusted, role-bound adapter injected by a future authenticated backend.
export function waitFor(pc,property,events,predicate,{timeout=12000,signal}={}){
 return new Promise((resolve,reject)=>{let timer;const finish=(e)=>{clearTimeout(timer);for(const event of events)pc.removeEventListener(event,check);signal?.removeEventListener('abort',abort);e?reject(e):resolve();};const abort=()=>finish(Error('Cancelled'));const check=()=>{if(predicate(pc[property]))finish();else if(['failed','closed'].includes(pc.connectionState))finish(Error('Peer failed'));};for(const event of events)pc.addEventListener(event,check);signal?.addEventListener('abort',abort,{once:true});timer=setTimeout(()=>finish(Error('Connection timeout')),timeout);if(signal?.aborted)abort();else check();});
}
const gather=(pc,opts)=>waitFor(pc,'iceGatheringState',['icegatheringstatechange','connectionstatechange'],x=>x==='complete',opts);
const connected=(pc,opts)=>waitFor(pc,'connectionState',['connectionstatechange'],x=>x==='connected',opts);
const desc=(pc)=>({type:pc.localDescription.type,sdp:pc.localDescription.sdp});
function verify(d,type){if(d?.type!==type||typeof d.sdp!=='string'||!d.sdp)throw Error('Invalid remote description');return d;}
export async function publishScreen({pc,api,track,bitrate=1_000_000,signal,timeout=12000}){
 if(track?.kind!=='video'||!Number.isFinite(bitrate)||bitrate<1||bitrate>3_000_000)throw Error('Only one screen video track allowed');
 const opts={signal,timeout};try{const tx=pc.addTransceiver(track,{direction:'sendonly',sendEncodings:[{maxBitrate:bitrate}]});await pc.setLocalDescription(await pc.createOffer());await gather(pc,opts);if(typeof tx.mid!=='string')throw Error('Missing transceiver mid');
 const r=await api.publish(desc(pc),tx.mid);await pc.setRemoteDescription(verify(r.sessionDescription,'answer'));await connected(pc,opts);await api.ready();return pc;
 }catch(e){pc.close();track.stop();try{await api.end();}catch{}throw e;}
}
export async function receiveScreen({pc,api,onTrack,signal,timeout=12000}){
 const opts={signal,timeout};let targetMid=null;const handler=e=>{if(e.track.kind==='video'&&e.transceiver.mid===targetMid)onTrack(e.track);};pc.addEventListener('track',handler);
 try{const r=await api.subscribe();if(typeof r.mid!=='string')throw Error('Missing receiver mid');targetMid=r.mid;await pc.setRemoteDescription(verify(r.sessionDescription,'offer'));await pc.setLocalDescription(await pc.createAnswer());await gather(pc,opts);await api.answer(desc(pc));await connected(pc,opts);return pc;
 }catch(e){pc.removeEventListener('track',handler);pc.close();try{await api.end();}catch{}throw e;}
}
