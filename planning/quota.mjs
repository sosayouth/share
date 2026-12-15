// Planning only. This is not a provider integration or account-wide enforcement.
export const BUILD_ALLOWANCE=Object.freeze({participantMinutes:5000,downstreamGB:50});
export function estimate({viewers,minutes,kbps,usedMinutes=0,usedGB=0}={}){
 if(!Number.isInteger(viewers)||viewers<1||viewers>50||!Number.isFinite(minutes)||minutes<=0||minutes>2400||!Number.isFinite(kbps)||kbps<1||kbps>1500||!Number.isFinite(usedMinutes)||usedMinutes<0||!Number.isFinite(usedGB)||usedGB<0)throw Error('Invalid estimate');
 const participantMinutes=(viewers+1)*minutes,downstreamGB=viewers*kbps*1000*minutes*60/8/1e9;
 const remainingMinutes=Math.max(0,BUILD_ALLOWANCE.participantMinutes-usedMinutes),remainingGB=Math.max(0,BUILD_ALLOWANCE.downstreamGB-usedGB);
 return {participantMinutes,downstreamGB,withinPublishedAllowance:participantMinutes<=remainingMinutes&&downstreamGB<=remainingGB,excludesOverhead:true,providerActivationAllowed:false};
}
