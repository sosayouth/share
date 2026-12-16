// Per-peer adaptation based on observed path quality, not low bitrate of static slides.
import {qualityProfile,measuredVideoCodec} from './quality.js';
import {videoSample} from './field-diagnostics.js';
const finiteMetric=(x,max)=>typeof x==='number'&&Number.isFinite(x)&&x>=0&&x<=max?Math.round(x):null;
export function peerMetrics(stats,previous=null){
 const v=videoSample(stats,'host',previous);
 let pair=null;
 for(const r of stats.values())if(r.type==='transport'&&r.selectedCandidatePairId){pair=stats.get(r.selectedCandidatePairId);if(pair)break;}
 if(!pair)for(const r of stats.values())if(r.type==='candidate-pair'&&r.state==='succeeded'&&r.nominated){pair=r;break;}
 const local=pair&&stats.get(pair.localCandidateId),remote=pair&&stats.get(pair.remoteCandidateId);
 const kinds=['host','srflx','prflx','relay'];
 const type=x=>kinds.includes(x)?x:'unknown';
 const outbound=[...stats.values()].find(x=>x.type==='outbound-rtp'&&(x.kind==='video'||x.mediaType==='video')&&!x.isRemote);
 return {next:v.next,metrics:{video:v.sample,codec:measuredVideoCodec(stats,outbound),rttMs:finiteMetric(pair?.currentRoundTripTime*1000,60000),availableKbps:finiteMetric(pair?.availableOutgoingBitrate/1000,1e7),local:type(local?.candidateType),remote:type(remote?.candidateType)}};
}
export function createRatePolicy(name='standard',{enabled=true,now=Date.now}={}){
 const ceiling=qualityProfile(name).bitrate;
 const ladder=[175000,250000,350000,500000,750000,1000000,1500000].filter(x=>x<=ceiling);
 let index=ladder.length-1,bad=0,good=0,last=-Infinity;
 return {get cap(){return ladder[index];},observe(m){
  if(!enabled||!m){bad=good=0;return null;}
  const cap=ladder[index],rtt=m.rttMs,bw=m.availableKbps;
  // Missing stats, or low encoded bitrate alone, must not trigger a change.
  const degraded=(rtt!==null&&rtt!==undefined&&rtt>=350)||(bw!==null&&bw!==undefined&&bw>0&&bw*1000<cap*.7);
  const healthy=rtt!==null&&rtt!==undefined&&rtt<150&&bw!==null&&bw!==undefined&&bw*1000>=((ladder[index+1]??cap)*1.3);
  bad=degraded?bad+1:0;good=!degraded&&healthy?good+1:0;
  if(now()-last<15000)return null;
  if(bad>=3&&index>0)return ladder[index-1];
  if(good>=5&&index<ladder.length-1)return ladder[index+1];
  return null;
 },commit(cap){const i=ladder.indexOf(cap);if(i<0||Math.abs(i-index)!==1)throw Error('Invalid adaptation step');index=i;last=now();bad=good=0;},reset(){bad=good=0;}};
}
export async function applyRateCap(sender,cap){
 if(!sender?.getParameters||!sender?.setParameters)return false;
 try{const p=sender.getParameters();if(p.encodings?.length!==1)return false;p.encodings[0].maxBitrate=cap;await sender.setParameters(p);return true;}catch{return false;}
}

// Display freshness is derived from the last completed observation, not proof of remote rendering.
export function freshHostMetrics(slot,now=Date.now()){return slot?.state==='connected'&&Number.isFinite(slot.metricsAt)&&Number.isFinite(now)&&now>=slot.metricsAt&&now-slot.metricsAt<=6000?slot.metrics??null:null;}
export function summarizeHostSlots(slots,now=Date.now()){
 if(!Array.isArray(slots))throw Error('Invalid slot list');
 const connected=slots.filter(s=>s.state==='connected');
 const values=connected.map(s=>freshHostMetrics(s,now)?.video?.kbps).filter(n=>typeof n==='number'&&Number.isFinite(n)&&n>=0&&n<=1e7);
 const caps=connected.map(s=>s.cap).filter(n=>typeof n==='number'&&Number.isFinite(n)&&n>=0&&n<=1500000);
 const rtts=connected.map(s=>freshHostMetrics(s,now)?.rttMs).filter(n=>typeof n==='number'&&Number.isFinite(n)&&n>=0&&n<=60000);
 return {slots:slots.length,connected:connected.length,pending:slots.filter(s=>['waiting','preparing','waiting-answer','new','connecting'].includes(s.state)).length,other:slots.filter(s=>s.state!=='connected'&&!['waiting','preparing','waiting-answer','new','connecting'].includes(s.state)).length,measured:values.length,sendKbps:values.length?Math.round(values.reduce((a,b)=>a+b,0)):null,capMeasured:caps.length,capKbps:caps.length?Math.round(caps.reduce((a,b)=>a+b,0)/1000):null,rttMeasured:rtts.length,maxRttMs:rtts.length?Math.max(...rtts):null,remoteRenderingVerified:false};
}

// Display-only observation; a fresh statistic is not proof of a moving video.
export function viewerFrameStatus({connected=false,observedAt=null,advancedAt=null,now=Date.now(),frozen=false}={}){if(frozen)return 'frozen';if(!connected)return 'disconnected';const recent=t=>Number.isFinite(t)&&Number.isFinite(now)&&now>=t&&now-t<=6000;if(!recent(observedAt))return 'unconfirmed';return recent(advancedAt)?'progressing':'no-progress';}
export function remainingTrialSeconds(deadline,now=Date.now()){return Number.isFinite(deadline)&&Number.isFinite(now)?Math.max(0,Math.ceil((deadline-now)/1000)):null;}

// Advisory observations only: never infer a network fault from a single metric or low static-slide bitrate.
const validMetric=(v,max)=>typeof v==='number'&&Number.isFinite(v)&&v>=0&&v<=max;
export function viewerDiagnostic({connected=false,observedAt=null,advancedAt=null,now=Date.now(),frozen=false,recovering=false,online=true,metrics=null}={}){
 if(frozen)return 'frozen';
 if(online===false)return 'browser-offline';
 if(recovering)return 'signal-retry';
 const state=viewerFrameStatus({connected,observedAt,advancedAt,now});
 if(state!=='progressing')return state;
 const r=metrics?.route,v=metrics?.video;
 if(!r||!v)return 'unconfirmed';
 if(r.local==='relay'||r.remote==='relay')return 'relay-observed';
 if(!['host','srflx','prflx'].includes(r.local)||!['host','srflx','prflx'].includes(r.remote)||!['udp','tcp'].includes(r.protocol))return 'route-unconfirmed';
 if(validMetric(r.rttMs,60000)&&r.rttMs>=350)return 'rtt-high';
 if(validMetric(v.width,16384)&&v.width>0&&validMetric(v.height,16384)&&v.height>0&&(v.width<1280||v.height<720))return 'below-hd';
 if(validMetric(v.fps,240)&&v.fps<8)return 'fps-low';
 if(!validMetric(r.rttMs,60000)||!validMetric(v.width,16384)||v.width===0||!validMetric(v.height,16384)||v.height===0||!validMetric(v.fps,240))return 'partial-metrics';
 return 'progressing';
}
export function hostDiagnostic(slots,{now=Date.now(),recovering=false,online=true}={}){
 if(online===false)return 'browser-offline';
 if(recovering)return 'signal-retry';
 const s=summarizeHostSlots(slots,now);
 if(s.other>0)return 'slot-interrupted';
 if(s.connected===0)return s.pending?'waiting':'no-receivers';
 if(s.maxRttMs!==null&&s.maxRttMs>=350)return 'rtt-high';
 if(s.measured<s.connected||s.rttMeasured<s.connected)return 'partial-metrics';
 if(s.pending)return 'waiting';
 return 'host-observed';
}
