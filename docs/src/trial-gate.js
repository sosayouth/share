// A stale connected state must not turn an explicitly failed termination into a pass.
export const normalEvidenceEnd=r=>r?.reason==null||['user-stop','test-timeout'].includes(r.reason);
export function evaluateTrial(r){
 const c=r?.continuity;
 const observed=r?.role==='viewer'&&r.firstVideoMs!==null&&Number.isFinite(r.firstVideoMs)&&Number.isFinite(r.video?.framesDecoded)&&r.video.framesDecoded>=3;
 const recent=Number.isFinite(c?.lastSampleMs)&&Number.isFinite(r?.durationMs)&&r.durationMs>=c.lastSampleMs&&r.durationMs-c.lastSampleMs<=6000;
 const direct=['host','srflx','prflx'].includes(r?.route?.local)&&['host','srflx','prflx'].includes(r?.route?.remote);
 return {videoObserved:!!observed,continuous60s:!!(observed&&recent&&direct&&normalEvidenceEnd(r)&&r.state==='connected'&&Number.isFinite(c.currentRunMs)&&c.currentRunMs>=60000&&c.currentRunMs<=c.longestRunMs),separateDevicesVerified:false};
}
