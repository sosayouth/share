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
 return {direction:'sendonly',sendEncodings:[{maxBitrate:q.bitrate,maxFramerate:q.fps,...(name==='detail'?{scaleResolutionDownBy:1}:{})}]};
}
export function qualityText(name,count=1){
 const q=qualityProfile(name);if(!Number.isInteger(count)||count<0||count>30)throw Error('시험 정원 오류');
 return q.label+' · '+q.width+' × '+q.height+' · '+q.fps+'fps · 최대 영상 목표 '+(q.bitrate*count/1000000).toFixed(2)+'Mbps (오버헤드 제외)';
}

// A preference, not a guarantee: retain the existing bitrate and frame-rate ceilings.
export function setCaptureHint(track,name='standard'){
 qualityProfile(name);
 if(!track||!('contentHint' in track))return false;
 try{track.contentHint=name==='detail'?'detail':'motion';return track.contentHint===(name==='detail'?'detail':'motion');}catch{return false;}
}
export async function preferDetailResolution(sender,name='standard'){
 qualityProfile(name);
 if(name!=='detail')return 'not-requested';
 if(!sender?.getParameters||!sender?.setParameters)return 'unsupported';
 try{
  const p=sender.getParameters();
  if(p.encodings?.length!==1)return 'unsupported';
  p.degradationPreference='maintain-resolution';
  p.encodings[0].scaleResolutionDownBy=1;
  // Preserve, and never raise, the original sender ceilings.
  await sender.setParameters(p);
  const after=sender.getParameters();
  return after.degradationPreference==='maintain-resolution'&&after.encodings?.[0]?.scaleResolutionDownBy===1?'applied':'unconfirmed';
 }catch{return 'unsupported';}
}

// Only detail group transmission requests H.264. No SDP rewriting or raised caps.
// Missing local support leaves browser defaults; this is not a remote fallback guarantee.
export function preferDetailCodec(transceiver,name='standard',senderApi=globalThis.RTCRtpSender){
 qualityProfile(name);if(name!=='detail')return 'not-requested';
 try{const codecs=senderApi?.getCapabilities?.('video')?.codecs?.filter(c=>typeof c.mimeType==='string'&&c.mimeType.toLowerCase()==='video/h264')??[];
  if(!codecs.length||typeof transceiver?.setCodecPreferences!=='function')return 'unsupported';
  transceiver.setCodecPreferences(codecs);return 'h264-requested';
 }catch{return 'unsupported';}
}
export function measuredVideoCodec(report,rtp){const mime=report?.get?.(rtp?.codecId)?.mimeType;const value=typeof mime==='string'?mime.toUpperCase():'';return ['VIDEO/H264','VIDEO/VP8','VIDEO/VP9','VIDEO/AV1','VIDEO/H265'].includes(value)?value.slice(6):null;}
