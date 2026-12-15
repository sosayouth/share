// No external service calls, credentials or identifiers.
const labels=new Set(['unknown','office-pc','other-pc','mobile-wifi','mobile-cellular']);
const kinds=new Set(['host','srflx','prflx','relay','unknown']);
const num=(v,max)=>typeof v==='number'&&Number.isFinite(v)&&v>=0&&v<=max?Math.round(v):null;
export function assess({protocol,secure,peer,capture,canvas,device}={}){
 const webPage=protocol==='https:';
 return {format:'SHARE_WEB_PREFLIGHT_V1',version:'0.5.0-alpha.10',device:labels.has(device)?device:'unknown',webPage,secure:secure===true,webRTC:peer===true,screenSelection:capture===true,syntheticSource:canvas===true,viewerCapability:secure===true&&peer===true,hostCapability:secure===true&&peer===true&&capture===true,selfTestCapability:secure===true&&peer===true&&canvas===true,externalMediaEnabled:false,otherDeviceMediaVerified:false};
}
export function safeSelfTest(r){
 if(!r||r.result!=='passed'||r.scope!=='same-browser-loopback'||r.viewers!==1||r.receivers?.length!==1)return {result:'not-verified',scope:'same-browser-only'};
 const v=r.receivers[0],frames=num(v.framesDecoded,1e8);
 if(frames===null||frames<3||!kinds.has(v.route?.local)||!kinds.has(v.route?.remote)||v.route.local==='relay'||v.route.remote==='relay')return {result:'not-verified',scope:'same-browser-only'};
 return {result:'passed',scope:'same-browser-only',framesDecoded:frames,width:num(v.width,16384),height:num(v.height,16384),durationMs:num(r.durationMs,60000),route:{local:v.route.local,remote:v.route.remote,protocol:['udp','tcp'].includes(v.route.protocol)?v.route.protocol:'unknown'}};
}

export function fieldPreparation(input={}){const checks={approved:input.approved===true,devices:input.devices===true,safe:input.safe===true,stop:input.stop===true};return {format:'SHARE_FIELD_PREP_V1',checks,confirmedCount:Object.values(checks).filter(Boolean).length,requiredCount:4,operatorPreparationComplete:Object.values(checks).every(Boolean),independentVerification:false,fieldApproved:false,otherDeviceMediaVerified:false,normalLimit:3,normalMinutes:15};}
