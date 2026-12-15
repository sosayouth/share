// Planning only. This is not a provider integration or account-wide enforcement.
export const BUILD_ALLOWANCE=Object.freeze({participantMinutes:5000,downstreamGB:50});
export const CAPACITY_TARGET=Object.freeze({viewers:30,minutes:240,kbps:1500});
export const CAPACITY_STAGES=Object.freeze([1,5,10,20,30,50]);
export function estimate({viewers,minutes,kbps,usedMinutes=0,usedGB=0,availableUplinkMbps=null}={}){
 if(!Number.isInteger(viewers)||viewers<1||viewers>50||!Number.isFinite(minutes)||minutes<=0||minutes>2400||!Number.isFinite(kbps)||kbps<1||kbps>1500||!Number.isFinite(usedMinutes)||usedMinutes<0||!Number.isFinite(usedGB)||usedGB<0)throw Error('Invalid estimate');
 if(availableUplinkMbps!==null&&(!Number.isFinite(availableUplinkMbps)||availableUplinkMbps<0.1||availableUplinkMbps>10000))throw Error('Invalid uplink estimate');
 const participantMinutes=(viewers+1)*minutes,downstreamGB=viewers*kbps*1000*minutes*60/8/1e9;
 const remainingMinutes=Math.max(0,BUILD_ALLOWANCE.participantMinutes-usedMinutes),remainingGB=Math.max(0,BUILD_ALLOWANCE.downstreamGB-usedGB);
 const directHostMbps=viewers*kbps/1000,plannedDirectMbps=directHostMbps*1.2;
 return {plannedDirectMbps,availableUplinkMbps,uplinkPlanFits:availableUplinkMbps===null?null:availableUplinkMbps>=plannedDirectMbps,participants:viewers+1,participantMinutes,downstreamGB,directHostMbps:viewers*kbps/1000,sfuHostVideoMbps:kbps/1000,withinPublishedAllowance:participantMinutes<=remainingMinutes&&downstreamGB<=remainingGB,excludesOverhead:true,providerActivationAllowed:false};
}

// Explicit planning and synthetic source presets, not guarantees of negotiated quality.
const PROFILES=Object.freeze({low:Object.freeze({id:'low',width:640,height:360,fps:10,kbps:350}),slides:Object.freeze({id:'slides',width:1280,height:720,fps:10,kbps:750}),motion:Object.freeze({id:'motion',width:640,height:360,fps:10,kbps:750}),detail:Object.freeze({id:'detail',width:1920,height:1080,fps:10,kbps:1500})});
export function contentProfile(id,{trial=false}={}){if(typeof id!=='string'||!Object.hasOwn(PROFILES,id)||trial&&id==='detail')throw Error('Unsupported content profile');return PROFILES[id];}
