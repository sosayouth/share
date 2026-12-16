// Same-origin, read-only diagnostics. No address, invite, token or screen capture.
export function assessReadiness({secure,peer,capture,qr,health}={}){
 const valid=health?.format==='SHARE_HEALTH_V1'&&/^\d+\.\d+\.\d+$/.test(health.version??'')&&['loopback','https'].includes(health.mode)&&((health.maxViewers===3&&health.maxMinutes===15)||(health.mode==='https'&&health.maxViewers===30&&health.maxMinutes===240))&&health.relay===false;
 const mode=valid?health.mode:'unknown';
 return {format:'SHARE_READINESS_V1',server:valid?'ok':'unavailable',version:valid?health.version:null,mode,customParticipationCode:valid&&health.customParticipationCode===true,presenterAuth:valid&&health.presenterAuth==='pin6'?'pin6':'key64',maxViewers:valid?health.maxViewers:null,maxMinutes:valid?health.maxMinutes:null,secure:secure===true,webRTC:peer===true,screenCapture:capture===true,qr:qr===true,viewerReady:valid&&secure===true&&peer===true,hostReady:valid&&secure===true&&peer===true&&capture===true,otherDevicePossible:mode==='https',actualMediaVerified:false};
}
export async function checkReadiness({transport=fetch}={}){
 let health=null,qr=false;
 try{const r=await transport('/api/health',{method:'GET',cache:'no-store',credentials:'omit',redirect:'error',signal:AbortSignal.timeout(5000)});if(r.ok)health=await r.json();}catch{}
 try{const m=await import('../vendor/qrcode.mjs');qr=typeof m.default==='function';}catch{}
 return assessReadiness({secure:globalThis.isSecureContext,peer:typeof globalThis.RTCPeerConnection==='function',capture:typeof globalThis.navigator?.mediaDevices?.getDisplayMedia==='function',qr,health});
}
