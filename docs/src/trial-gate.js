// A stale connected state must not turn an explicitly failed termination into a pass.
export const normalEvidenceEnd=r=>r?.reason==null||['user-stop','test-timeout'].includes(r.reason);
// Older V1 records lack this field. Preserve legacy import compatibility, but new records require fresh stats.
export function evidenceStatsRecent(r){return r!=null&&(!Object.hasOwn(r,'lastStatsMs')||(Number.isFinite(r.lastStatsMs)&&Number.isFinite(r.durationMs)&&r.durationMs>=r.lastStatsMs&&r.durationMs-r.lastStatsMs<=6000));}
export function evaluateTrial(r){
 const c=r?.continuity;
 const observed=r?.role==='viewer'&&r.firstVideoMs!==null&&Number.isFinite(r.firstVideoMs)&&Number.isFinite(r.video?.framesDecoded)&&r.video.framesDecoded>=3;
 const recent=Number.isFinite(c?.lastSampleMs)&&Number.isFinite(r?.durationMs)&&r.durationMs>=c.lastSampleMs&&r.durationMs-c.lastSampleMs<=6000;
 const direct=['host','srflx','prflx'].includes(r?.route?.local)&&['host','srflx','prflx'].includes(r?.route?.remote);
 return {videoObserved:!!observed,continuous60s:!!(observed&&recent&&direct&&evidenceStatsRecent(r)&&normalEvidenceEnd(r)&&r.state==='connected'&&Number.isFinite(c.currentRunMs)&&c.currentRunMs>=60000&&c.currentRunMs<=c.longestRunMs),separateDevicesVerified:false};
}

// Display-only live status; never promotes a trial to independently verified.
export function monitorStatus({state='new',phase='idle',nowMs=0,deadlineMs=null,lastStatsMs=null,role='viewer',evidence=null}={}){
 const remainingSeconds=Number.isFinite(deadlineMs)&&Number.isFinite(nowMs)?Math.max(0,Math.ceil((deadlineMs-nowMs)/1000)):null;
 const recent=Number.isFinite(lastStatsMs)&&Number.isFinite(nowMs)&&nowMs>=lastStatsMs&&nowMs-lastStatsMs<=6000;
 const direct=['host','srflx','prflx'].includes(evidence?.route?.local)&&['host','srflx','prflx'].includes(evidence?.route?.remote);
 let status='idle';if(phase==='ended')status='ended';else if(phase!=='idle'){if(state==='failed'||state==='closed')status='failed';else if(state==='disconnected')status='disconnected';else if(state!=='connected')status='negotiating';else if(!recent)status='stats-pending';else if(!direct)status='route-unconfirmed';else if(role==='host')status='host-direct';else if(evaluateTrial(evidence).continuous60s)status='viewer-continuous';else status='viewer-observing';}
 return {status,remainingSeconds,statsRecent:recent,separateDevicesVerified:false};
}
