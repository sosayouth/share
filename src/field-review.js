// Local evidence review; reports are not authenticated and cannot establish co-location or approval.
const finite=(v,min=0,max=1e9)=>typeof v==='number'&&Number.isFinite(v)&&v>=min&&v<=max;
export function reviewFieldEvidence({host,viewers,expected,minSeconds=60,operatorConfirmed=false}={}){
 if(![1,3].includes(expected)||![60,600].includes(minSeconds)||!Array.isArray(viewers)||viewers.length>3)throw Error('시험 기준 오류');
 const minimum=minSeconds*1000,checks=[];
 const add=(label,ok)=>checks.push({label,ok:ok===true});
 add('발표자 종료 보고서',host?.format==='SHARE_GROUP_V1'&&host.ended===true&&finite(host.durationMs,minimum,900000+10000));
 add('발표자 최대 동시 연결',host?.peakConnected===expected);
 add('수신자 보고서 수',viewers.length===expected);
 const distinct=new Set(viewers.map(v=>JSON.stringify([v?.durationMs,v?.firstVideoMs,v?.firstConnectedMs,v?.interruptions,v?.video?.framesDecoded,v?.continuity?.longestRunMs])));
 add('완전히 동일한 수신 보고서 중복 없음',distinct.size===viewers.length);
 const rows=viewers.map((v,i)=>{
  const received=v?.format==='SHARE_FIELD_V1'&&v.role==='viewer'&&v.result==='video-observed'&&finite(v.firstVideoMs)&&finite(v.durationMs,minimum,910000)&&v.durationMs-v.firstVideoMs>=minimum;
  const direct=v?.route?.local==='host'&&v.route.remote==='host'&&['udp','tcp'].includes(v.route.protocol);
  const video=finite(v?.video?.width,1,16384)&&finite(v?.video?.height,1,16384)&&finite(v?.video?.framesDecoded,1,1e9);
  const stable=v?.interruptions===0;
  const reason=['user-stop','test-timeout','video-ended','screen-ended','connection-failed'].includes(v?.reason);
  const c=v?.continuity;const sustained=finite(c?.longestRunMs,minimum,v?.durationMs??0)&&finite(c?.lastSampleMs,0,v?.durationMs??0)&&v.durationMs-c.lastSampleMs<=6000&&Number.isInteger(c?.samples)&&c.samples>=Math.ceil(minimum/6000)+1&&Number.isInteger(c?.progressIntervals)&&c.progressIntervals>=Math.ceil(minimum/6000)&&c.progressIntervals<c.samples&&c.stalledIntervals===0&&c.gapIntervals===0;
  add('수신 '+(i+1)+' 최초 영상~종료 시간',received);add('수신 '+(i+1)+' 연속 프레임 증가 관측',sustained);add('수신 '+(i+1)+' 직접 경로 및 영상 통계',direct&&video);add('수신 '+(i+1)+' 중단 없음 및 종료 기록',stable&&reason);
  return {slot:i+1,observedVideoSeconds:received?Math.floor((v.durationMs-v.firstVideoMs)/1000):null,continuousSampleSeconds:sustained?Math.floor(c.longestRunMs/1000):null,width:video?v.video.width:null,height:video?v.video.height:null,interruptions:finite(v?.interruptions)?v.interruptions:null};
 });
 add('담당자 현장 확인(서로 다른 승인 장치·동일 시험·실제 화면·정상 종료)',operatorConfirmed===true);
 return {format:'SHARE_FIELD_REVIEW_V1',expected,minSeconds,result:checks.every(x=>x.ok)?'evidence-complete':'review-required',checks,receivers:rows,limitations:'보고서 간 동일 세션 및 실제 장치 여부를 자동 인증하지 않음. 정식 운영 승인 아님. 관측 간격 사이의 영상 연속성·실제 지연은 보장하지 않음.'};
}
