// Local-only field report. Never retain SDP, addresses, identifiers or raw errors.
const states=['new','connecting','connected','disconnected','failed','closed','unknown'];
const kinds=['host','srflx','prflx','relay','unknown'];
const protocols=['udp','tcp','unknown'];
const reasons=['user-stop','negotiation-timeout','test-timeout','connection-failed','screen-ended','video-ended','setup-failed','negotiation-failed','relay-blocked','page-exit','unknown'];
const one=(v,allowed)=>allowed.includes(v)?v:'unknown';
const num=(v,max=1e12)=>typeof v==='number'&&Number.isFinite(v)&&v>=0&&v<=max?Math.round(v):null;
export function videoSample(report,role,previous=null){
 const type=role==='host'?'outbound-rtp':'inbound-rtp';
 const x=Array.from(report.values()).find(r=>r.type===type&&(r.kind==='video'||r.mediaType==='video'));
 if(!x)return {sample:null,next:null};
 const bytes=role==='host'?x.bytesSent:x.bytesReceived;
 const next=typeof bytes==='number'&&Number.isFinite(bytes)&&bytes>=0&&Number.isFinite(x.timestamp)?{bytes,timestamp:x.timestamp,id:x.id}:null;
 let kbps=null;
 if(next&&previous&&next.id===previous.id&&next.timestamp>previous.timestamp&&next.bytes>=previous.bytes)kbps=num((next.bytes-previous.bytes)*8/(next.timestamp-previous.timestamp),1e7);
 return {sample:{width:num(x.frameWidth,16384),height:num(x.frameHeight,16384),fps:num(x.framesPerSecond,240),kbps,framesDecoded:role==='viewer'?num(x.framesDecoded):null,framesDropped:role==='viewer'?num(x.framesDropped):null},next};
}
export function createTrial(role,{now=()=>performance.now()}={}){
 const start=now();let connectedAt=null,firstVideo=null,lastState='new',interruptions=0,route=null,video=null,finished=null;
 let baseline=null,runMs=0;const continuity={samples:0,progressIntervals:0,stalledIntervals:0,gapIntervals:0,longestRunMs:0,lastSampleMs:null};
 const quality={format:'SHARE_HD_OBSERVATION_V1',samples:0,hdSamples:0,directSamples:0,intervalMs:0,decodedDelta:0};
 const breakRun=()=>{baseline=null;runMs=0;};
 const elapsed=()=>Math.max(0,Math.round(now()-start));
 const safeRoute=r=>r?{local:one(r.local,kinds),remote:one(r.remote,kinds),protocol:one(r.protocol,protocols),rttMs:num(r.rttMs,60000)}:null;
 const safeVideo=v=>v?{width:num(v.width,16384),height:num(v.height,16384),fps:num(v.fps,240),kbps:num(v.kbps,1e7),framesDecoded:num(v.framesDecoded),framesDropped:num(v.framesDropped)}:null;
 const snapshot=()=>({format:'SHARE_FIELD_V1',role:role==='host'?'host':'viewer',durationMs:finished?.durationMs??elapsed(),firstConnectedMs:connectedAt,firstVideoMs:firstVideo,interruptions,state:lastState,route:route?{...route}:null,video:video?{...video}:null,continuity:role==='viewer'?{...continuity}:null,quality:role==='viewer'?{...quality}:null,result:finished?.result??'in-progress',reason:finished?.reason??null});
 return {state(s){if(finished)return;const n=one(s,states);if(n==='disconnected'&&lastState!=='disconnected')interruptions++;if(n!=='connected')breakRun();lastState=n;if(n==='connected'&&connectedAt===null)connectedAt=elapsed();},
 markVideo(){if(!finished&&role==='viewer'&&firstVideo===null)firstVideo=elapsed();},
 sample(r,v,{reset=false}={}){if(finished)return;route=safeRoute(r);video=safeVideo(v);if(role!=='viewer')return;
 const t=elapsed(),frames=video?.framesDecoded;
 if(reset){if(baseline)continuity.gapIntervals++;breakRun();}
 if(lastState!=='connected'||!Number.isInteger(frames)||frames<1){if(baseline)continuity.gapIntervals++;breakRun();return;}
 continuity.samples++;continuity.lastSampleMs=t;
 quality.samples++;if(video.width>=1280&&video.height>=720)quality.hdSamples++;if(route?.local==='host'&&route.remote==='host'&&['udp','tcp'].includes(route.protocol))quality.directSamples++;
 if(baseline){const dt=t-baseline.t;if(dt<=0||dt>6000||frames<baseline.frames){continuity.gapIntervals++;runMs=0;}
 else if(frames===baseline.frames){continuity.stalledIntervals++;runMs=0;}
 else{quality.intervalMs+=dt;quality.decodedDelta+=frames-baseline.frames;continuity.progressIntervals++;runMs+=dt;continuity.longestRunMs=Math.max(continuity.longestRunMs,runMs);}}
 baseline={t,frames};
 },
 finish(reason){if(!finished){const end=one(reason,reasons);finished={durationMs:elapsed(),result:role==='viewer'&&firstVideo!==null?'video-observed':connectedAt!==null?'transport-observed':'not-connected',reason:end};}return snapshot();},
 snapshot};
}
export function trialText(r){return JSON.stringify(r,null,2);}
