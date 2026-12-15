// Manual non-trickle ICE exchange. No signaling service or paid relay.
export const MAX_AGE=5*60*1000, MAX_SDP=48000;
const ID=/^[0-9a-f]{32}$/;
const signalError=(code,message)=>Object.assign(new Error(message),{code});
export function newSession(c=globalThis.crypto){return Array.from(c.getRandomValues(new Uint8Array(16)),b=>b.toString(16).padStart(2,'0')).join('');}
export function directConfig(){return {iceServers:[],iceTransportPolicy:'all',bundlePolicy:'max-bundle'};}
export function encodeSignal({session,type,sdp,created=Date.now()}){
 const msg={v:1,session,type,sdp,created};validate(msg,type,session,created);return JSON.stringify(msg);
}
function validate(m,type,session,now){
 if(!m||typeof m!=='object'||m.v!==1||typeof m.session!=='string'||!ID.test(m.session)||!['offer','answer'].includes(m.type)||!Number.isSafeInteger(m.created)||typeof m.sdp!=='string'||m.sdp.length>MAX_SDP||!m.sdp.startsWith('v=0'))throw signalError('format','연결문 형식 오류');
 if(!['offer','answer'].includes(type)||m.type!==type)throw signalError('role','연결문 역할 오류');
 if(session&&m.session!==session)throw signalError('session','연결문 세션 오류');
 if(m.created>now+30000)throw signalError('clock','기기 시간 확인 필요');
 if(now-m.created>MAX_AGE)throw signalError('expired','연결문 유효시간 초과');
 const media=m.sdp.split(/\r?\n/).filter(x=>x.startsWith('m='));
 if(media.length!==1||!media[0].startsWith('m=video ')||!/^a=(sendonly|recvonly)\r?$/m.test(m.sdp)||/^a=candidate:.*\btyp relay\b/m.test(m.sdp))throw signalError('media','화면 영상 1개 직접 연결만 허용');
 const expected=type==='offer'?'sendonly':'recvonly';
 const directions=m.sdp.split(/\r?\n/).filter(x=>/^a=(sendonly|recvonly|sendrecv|inactive)$/.test(x));
 if(directions.length!==1||directions[0]!=='a='+expected)throw signalError('media','영상 방향 오류');
 return m;
}
export function decodeSignal(raw,{type,session,now=Date.now()}){
 if(typeof raw!=='string'||raw.length>MAX_SDP*2)throw signalError('length','연결문 길이 오류');
 if(!raw.trim())throw signalError('empty','연결문 입력 필요');
 let m;try{m=JSON.parse(raw);}catch{throw signalError('format','연결문 형식 오류');}
 return validate(m,type,session,now);
}
export function gatherIce(pc,{timeout=12000,signal}={}){
 return new Promise((resolve,reject)=>{
 let timer,done=false;
 const finish=e=>{if(done)return;done=true;clearTimeout(timer);pc.removeEventListener('icegatheringstatechange',check);signal?.removeEventListener('abort',abort);e?reject(e):resolve();};
 const check=()=>{if(pc.iceGatheringState==='complete')finish();};
 const abort=()=>finish(Error('연결 취소'));
 timer=setTimeout(()=>finish(Error('ICE 후보 수집 시간 초과')),timeout);
 pc.addEventListener('icegatheringstatechange',check);signal?.addEventListener('abort',abort,{once:true});
 if(signal?.aborted)abort();else check();
 });
}
export async function selectedRoute(pc){
 const stats=await pc.getStats();let pair;
 for(const r of stats.values())if(r.type==='transport'&&r.selectedCandidatePairId){pair=stats.get(r.selectedCandidatePairId);break;}
 if(!pair)for(const r of stats.values())if(r.type==='candidate-pair'&&r.state==='succeeded'&&r.nominated){pair=r;break;}
 if(!pair)return null;
 const l=stats.get(pair.localCandidateId),r=stats.get(pair.remoteCandidateId);
 return {local:l?.candidateType||'unknown',remote:r?.candidateType||'unknown',protocol:l?.protocol||'unknown',rttMs:Number.isFinite(pair.currentRoundTripTime)?Math.round(pair.currentRoundTripTime*1000):null};
}

// A local file is accepted only within the same bounded decoder; never auto-applied.
export async function readSignalFile(file,options){if(!file||!Number.isFinite(file.size)||file.size<1||file.size>MAX_SDP*2)throw signalError('length','연결문 파일 크기 오류');const raw=await file.text();decodeSignal(raw,options);return raw;}
