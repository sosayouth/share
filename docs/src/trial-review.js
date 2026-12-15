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

// Aggregate independent manual trial records, never concurrent receiver telemetry.
export function summarizeTrialRecords(reports){
 if(!Array.isArray(reports)||reports.length>60)throw Error('Maximum 60 files');
 const groups=new Map();let invalid=0;
 for(const r of reports){const role=r?.evidence?.role;if(r?.format!=='SHARE_SYNTHETIC_TRIAL_V2'||r.scope!=='manual-direct-synthetic'||typeof r.trialRef!=='string'||!/^[a-f0-9]{32}$/.test(r.trialRef)||r.evidence?.format!=='SHARE_FIELD_V1'||!['host','viewer'].includes(role)){invalid++;continue;}if(!groups.has(r.trialRef))groups.set(r.trialRef,{host:[],viewer:[]});groups.get(r.trialRef)[role].push(r);}
 const rows=[];for(const g of groups.values()){const status=g.host.length>1||g.viewer.length>1?'duplicate-role':!g.host.length||!g.viewer.length?'missing-role':reviewPair(g.host[0],g.viewer[0]).continuous60s?'matched-continuous':'insufficient-evidence';const v=g.viewer.length===1?g.viewer[0].evidence:null;
 const bounded=(n,max)=>Number.isFinite(n)&&n>=0&&n<=max?Math.round(n):null;
 rows.push({slot:rows.length+1,status,continuousSeconds:bounded(v?.continuity?.currentRunMs/1000,1200),width:bounded(v?.video?.width,16384),height:bounded(v?.video?.height,16384)});}
 const count=s=>rows.filter(r=>r.status===s).length;
 return {format:'SHARE_BATCH_REVIEW_V1',scope:'offline-independent-trial-records',fileCount:reports.length,invalidFileCount:invalid,trialCount:rows.length,matchedContinuous:count('matched-continuous'),missingRole:count('missing-role'),duplicateRole:count('duplicate-role'),insufficientEvidence:count('insufficient-evidence'),rows,concurrentViewersVerified:false,independentVerification:false,fieldApproved:false};
}
