// Fixed, bounded trial profiles: requested capture and encoder caps, not throughput guarantees.
export const QUALITY_PROFILES=Object.freeze({
 low:Object.freeze({label:'저대역폭',width:854,height:480,fps:8,bitrate:350000}),
 standard:Object.freeze({label:'표준',width:1280,height:720,fps:10,bitrate:750000}),
 detail:Object.freeze({label:'문서·도면',width:1920,height:1080,fps:10,bitrate:1500000})
});
export function qualityProfile(name='standard'){
 if(!Object.hasOwn(QUALITY_PROFILES,name))throw Error('지원하지 않는 영상 품질');
 return QUALITY_PROFILES[name];
}
export function captureOptions(name='standard'){
 const q=qualityProfile(name);
 return {video:{width:{ideal:q.width,max:q.width},height:{ideal:q.height,max:q.height},frameRate:{ideal:q.fps,max:q.fps}},audio:false};
}
export function sendOptions(name='standard'){
 const q=qualityProfile(name);
 return {direction:'sendonly',sendEncodings:[{maxBitrate:q.bitrate,maxFramerate:q.fps}]};
}
export function qualityText(name,count=1){
 const q=qualityProfile(name);if(!Number.isInteger(count)||count<0||count>3)throw Error('시험 정원 오류');
 return q.label+' · '+q.width+' × '+q.height+' · '+q.fps+'fps · 최대 영상 목표 '+(q.bitrate*count/1000000).toFixed(2)+'Mbps (오버헤드 제외)';
}
