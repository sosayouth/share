// Provider request builder; intentionally requires injected test transport. No live network by default.
const ROOT='https://rtc.live.cloudflare.com/v1';
const id=v=>{if(typeof v!=='string'||!/^[-\w]{1,128}$/.test(v))throw Error('Invalid provider identifier');return encodeURIComponent(v)};
const desc=(d,type)=>{if(d?.type!==type||typeof d.sdp!=='string'||!d.sdp||d.sdp.length>100000)throw Error('Invalid SDP');return {type,sdp:d.sdp};};
function validateTrack(r){if(!Array.isArray(r.tracks)||r.tracks.length!==1||r.tracks[0].errorCode||typeof r.tracks[0].mid!=='string')throw Error('SFU track failed');return r;}
export function createSfu({appId,appSecret,transport}={}){
 if(!appId||!appSecret||typeof transport!=='function')throw Error('SFU disabled: explicit transport required');
 const base=ROOT+'/apps/'+id(appId);
 async function request(path,method,body){const r=await transport(base+path,{method,headers:{Authorization:'Bearer '+appSecret,'Content-Type':'application/json'},...(body===undefined?{}:{body:JSON.stringify(body)})});if(!r.ok)throw Error('SFU HTTP '+r.status);const data=await r.json();if(data.errorCode)throw Error('SFU operation failed');return data;}
 return {async session(){const r=await request('/sessions/new','POST');id(r.sessionId);return r.sessionId;},async publish(session,offer,mid){const r=validateTrack(await request('/sessions/'+id(session)+'/tracks/new','POST',{sessionDescription:desc(offer,'offer'),tracks:[{location:'local',mid:id(mid),trackName:'screen'}]}));desc(r.sessionDescription,'answer');return r;},async subscribe(session,publisher){const r=validateTrack(await request('/sessions/'+id(session)+'/tracks/new','POST',{tracks:[{location:'remote',sessionId:id(publisher),trackName:'screen'}]}));desc(r.sessionDescription,'offer');return r;},async answer(session,answer){return request('/sessions/'+id(session)+'/renegotiate','PUT',{sessionDescription:desc(answer,'answer')});},async close(session,mid){return validateTrack(await request('/sessions/'+id(session)+'/tracks/close','PUT',{tracks:[{mid:id(mid)}],force:true}));}};
}
