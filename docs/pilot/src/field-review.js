// Local evidence review; reports are not authenticated and cannot establish co-location or approval.
const finite=(v,min=0,max=1e9)=>typeof v==='number'&&Number.isFinite(v)&&v>=min&&v<=max;
export function reviewFieldEvidence({host,viewers,expected,minSeconds=60,operatorConfirmed=false}={}){
 if(!Number.isInteger(expected)||expected<1||expected>30||![60,600,3600,7200,14390].includes(minSeconds)||!Array.isArray(viewers)||viewers.length>30)throw Error('시험 기준 오류');
 const minimum=minSeconds*1000,checks=[];
 const add=(label,ok)=>checks.push({label,ok:ok===true});
 add('발표자 종료 보고서',host?.format==='SHARE_GROUP_V1'&&host.ended===true&&finite(host.durationMs,minimum,14400000+10000));
 add('발표자 최대 동시 연결',host?.peakConnected===expected);
 add('수신자 보고서 수',viewers.length===expected);
 const trialId=host?.trialId;
 const validId=typeof trialId==='string'&&/^[a-f0-9]{32}$/.test(trialId);
 add('동일 시험 번호',validId&&viewers.every(v=>v?.trialId===trialId));
 const ids=viewers.map(v=>v?.admissionSlot);
 const hostSlots=new Set(Array.isArray(host?.receivers)?host.receivers.filter(r=>r?.connected===true).map(r=>r.admissionSlot):[]);
 add('수신 슬롯 중복 없음 및 발표자 기록 일치',ids.every(id=>Number.isInteger(id)&&id>=1&&id<=120&&hostSlots.has(id))&&new Set(ids).size===ids.length);
 const rows=viewers.map((v,i)=>{
  const received=v?.format==='SHARE_FIELD_V1'&&v.role==='viewer'&&v.result==='video-observed'&&finite(v.firstVideoMs)&&finite(v.durationMs,minimum,14410000)&&v.durationMs-v.firstVideoMs>=minimum;
  const direct=v?.route?.local==='host'&&v.route.remote==='host'&&['udp','tcp'].includes(v.route.protocol);
  const video=finite(v?.video?.width,1,16384)&&finite(v?.video?.height,1,16384)&&finite(v?.video?.framesDecoded,1,1e9);
  const stable=v?.interruptions===0;
  const reason=['user-stop','test-timeout','video-ended','screen-ended'].includes(v?.reason);
  const c=v?.continuity;const sustained=finite(c?.longestRunMs,minimum,v?.durationMs??0)&&finite(c?.lastSampleMs,0,v?.durationMs??0)&&v.durationMs-c.lastSampleMs<=6000&&Number.isInteger(c?.samples)&&c.samples>=Math.ceil(minimum/6000)+1&&Number.isInteger(c?.progressIntervals)&&c.progressIntervals>=Math.ceil(minimum/6000)&&c.progressIntervals<c.samples&&c.stalledIntervals===0&&c.gapIntervals===0;
  add('수신 '+(i+1)+' 최초 영상~종료 시간',received);add('수신 '+(i+1)+' 연속 프레임 증가 관측',sustained);add('수신 '+(i+1)+' 직접 경로 및 영상 통계',direct&&video);add('수신 '+(i+1)+' 중단 없음 및 종료 기록',stable&&reason);
  const q=v?.quality;const measured=q?.format==='SHARE_HD_OBSERVATION_V1'&&Number.isInteger(q.samples)&&q.samples>1&&q.samples===c?.samples&&Number.isInteger(q.hdSamples)&&q.hdSamples>=0&&q.hdSamples<=q.samples&&Number.isInteger(q.directSamples)&&q.directSamples>=0&&q.directSamples<=q.samples&&finite(q.intervalMs,minimum,v?.durationMs??0)&&Number.isInteger(q.decodedDelta)&&q.decodedDelta>0&&q.decodedDelta<=(v?.video?.framesDecoded??0);
  const hdRatio=measured?q.hdSamples/q.samples:null,avgFps=measured?q.decodedDelta*1000/q.intervalMs:null;
  const qualityStatus=!measured?'unmeasured':received&&direct&&stable&&sustained&&['user-stop','test-timeout','screen-ended'].includes(v?.reason)&&q.intervalMs===c.longestRunMs&&q.directSamples===q.samples&&hdRatio>=.9&&avgFps>=8?'met':'not-met';
  const issues=[];if(!received)issues.push('duration');if(!sustained)issues.push('continuity');if(!direct)issues.push('route');if(!video)issues.push('video');if(!stable)issues.push('interruptions');if(!reason)issues.push('termination');if(!measured)issues.push('measurement-missing');else{if(hdRatio<.9)issues.push('hd');if(avgFps<8)issues.push('fps');if(q.directSamples!==q.samples)issues.push('route-observations');if(q.intervalMs!==c.longestRunMs)issues.push('interval-mismatch');}
  return {slot:i+1,admissionSlot:Number.isInteger(v?.admissionSlot)&&v.admissionSlot>=1&&v.admissionSlot<=120?v.admissionSlot:null,issues,qualityStatus,hdRatio,avgFps,directSamples:measured?q.directSamples:null,qualitySamples:measured?q.samples:null,observedVideoSeconds:received?Math.floor((v.durationMs-v.firstVideoMs)/1000):null,continuousSampleSeconds:sustained?Math.floor(c.longestRunMs/1000):null,width:video?v.video.width:null,height:video?v.video.height:null,interruptions:finite(v?.interruptions)?v.interruptions:null};
 });
 add('담당자 현장 확인(서로 다른 승인 장치·동일 시험·실제 화면·정상 종료)',operatorConfirmed===true);
 const evidenceComplete=checks.every(x=>x.ok);const hdQuality=evidenceComplete&&rows.length===expected&&rows.every(r=>r.qualityStatus==='met')?'met':rows.some(r=>r.qualityStatus==='not-met')?'not-met':'review-required';
 const failedChecks=checks.filter(x=>!x.ok).map(x=>x.label);
 const actions=[];if(!evidenceComplete)actions.push('verify-evidence');if(rows.some(r=>r.qualityStatus==='unmeasured'))actions.push('collect-measurements');if(rows.some(r=>r.issues.some(x=>x!=='measurement-missing')))actions.push('review-symptoms');if(hdQuality!=='met')actions.push('retest-before-approval');else actions.push('submit-for-human-review');
 return {format:'SHARE_FIELD_REVIEW_V1',expected,minSeconds,result:evidenceComplete?'evidence-complete':'review-required',checks,receivers:rows,hdQuality,decision:hdQuality==='met'?'ready-for-human-review':hdQuality==='not-met'?'retest-required':'additional-evidence-required',summary:{submitted:rows.length,met:rows.filter(r=>r.qualityStatus==='met').length,notMet:rows.filter(r=>r.qualityStatus==='not-met').length,unmeasured:rows.filter(r=>r.qualityStatus==='unmeasured').length,failedChecks,actions},limitations:'시험 번호와 슬롯 일치 여부만 확인하며 보고서 진위 및 실제 장치 여부는 자동 인증하지 않음. 정식 운영 승인 아님. 관측 간격 사이의 영상 연속성·실제 지연은 보장하지 않음.'};
}

// In-memory revision guard: never publish a result for superseded inputs.
export function createReviewRevision(){let revision=0;return {invalidate(){return ++revision;},begin(){return ++revision;},isCurrent(value){return revision===value;}};}
// Previous valid ended report is retained separately while another attempt is made.
export function retainEndedReport(previous,candidate){const validId=typeof candidate?.trialId==='string'&&/^[a-f0-9]{32}$/.test(candidate.trialId);const endedHost=candidate?.format==='SHARE_GROUP_V1'&&candidate.ended===true;const endedViewer=candidate?.format==='SHARE_FIELD_V1'&&candidate.role==='viewer'&&candidate.result==='video-observed'&&typeof candidate.reason==='string';return validId&&(endedHost||endedViewer)?structuredClone(candidate):previous??null;}
