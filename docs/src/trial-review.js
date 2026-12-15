import {evaluateTrial,normalEvidenceEnd,evidenceStatsRecent} from './trial-gate.js';
// Correlation only. This digest is not an access credential, signature or proof of device identity.
export async function correlationId(session,cryptoImpl=globalThis.crypto){
 if(typeof session!=='string'||!/^[a-f0-9]{32}$/.test(session))throw Error('Invalid trial session');
 const b=await cryptoImpl.subtle.digest('SHA-256',new TextEncoder().encode('SHARE synthetic trial evidence v2:'+session));
 return Array.from(new Uint8Array(b).slice(0,16),v=>v.toString(16).padStart(2,'0')).join('');
}
export function reviewPair(host,viewer,operatorConfirmed=false){
 const valid=(r,role)=>r?.format==='SHARE_SYNTHETIC_TRIAL_V2'&&r.scope==='manual-direct-synthetic'&&typeof r.trialRef==='string'&&/^[a-f0-9]{32}$/.test(r.trialRef)&&r.evidence?.format==='SHARE_FIELD_V1'&&r.evidence.role===role;
 if(!valid(host,'host')||!valid(viewer,'viewer'))return {status:'invalid-reports',matched:false,continuous60s:false,operatorConfirmed:false,independentVerification:false};
 const matched=host.trialRef===viewer.trialRef,h=host.evidence,v=viewer.evidence;
 const hostConnected=evidenceStatsRecent(h)&&normalEvidenceEnd(h)&&h.state==='connected'&&Number.isFinite(h.firstConnectedMs)&&h.firstConnectedMs>=0&&Number.isFinite(h.durationMs)&&h.durationMs>=h.firstConnectedMs+60000&&['host','srflx','prflx'].includes(h.route?.local)&&['host','srflx','prflx'].includes(h.route?.remote);
 const continuous60s=matched&&hostConnected&&evaluateTrial(v).continuous60s;
 const confirmed=operatorConfirmed===true;
 return {status:!matched?'different-trials':!continuous60s?'insufficient-evidence':!confirmed?'operator-confirmation-needed':'operator-confirmed-evidence',matched,continuous60s,operatorConfirmed:confirmed,independentVerification:false};
}
