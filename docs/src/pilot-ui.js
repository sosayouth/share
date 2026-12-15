import {assess,safeSelfTest,fieldPreparation} from './pilot-core.js';
import {runBrowserSelfTest} from './browser-selftest.js';
import {estimate,contentProfile} from './capacity-plan.js';
const $=id=>document.getElementById(id);let selfTest=null,active=null,preflight;
function report(){return {...preflight,selfTest:selfTest??{result:'not-run',scope:'same-browser-only'}};}
function refresh(){preflight=assess({protocol:location.protocol,secure:globalThis.isSecureContext,peer:typeof globalThis.RTCPeerConnection==='function',capture:typeof navigator.mediaDevices?.getDisplayMedia==='function',canvas:typeof HTMLCanvasElement.prototype.captureStream==='function',device:$('device').value});const yn=x=>x?'지원':'미확인';$('capabilities').textContent=['접속: '+(preflight.webPage?'HTTPS 웹페이지':'로컬 시험환경'),'보안 컨텍스트 '+yn(preflight.secure),'영상 통신 '+yn(preflight.webRTC),'발표 화면 선택 '+yn(preflight.screenSelection),'합성 영상 자체시험 '+yn(preflight.syntheticSource),'다른 장치 간 송수신: 미검증'].join('\n');$('start').disabled=!!active||!preflight.selfTestCapability;$('cancel').disabled=!active;$('report').value=JSON.stringify(report(),null,2);}
$('check').onclick=refresh;$('device').onchange=refresh;
$('start').onclick=async()=>{if(active||!preflight.selfTestCapability)return;const a=new AbortController();active=a;selfTest=null;$('result').textContent='시험 중';$('progress').textContent='합성 영상 연결 준비';refresh();try{const r=await runBrowserSelfTest({count:1,signal:a.signal,onProgress:s=>{$('progress').textContent=s;}});if(a.signal.aborted)throw Error('cancel');selfTest=safeSelfTest(r);$('result').textContent=JSON.stringify(selfTest,null,2);$('progress').textContent=selfTest.result==='passed'?'이 브라우저 내부 영상 수신 확인':'자체시험 추가 확인 필요';}catch{selfTest={result:a.signal.aborted?'cancelled':'not-verified',scope:'same-browser-only'};$('result').textContent=JSON.stringify(selfTest,null,2);$('progress').textContent='자체시험 종료 · 실제 다른 기기 연결은 미검증';}finally{if(active===a)active=null;refresh();}};
$('cancel').onclick=()=>active?.abort();
$('copy').onclick=async()=>{try{await navigator.clipboard.writeText($('report').value);$('copy-status').textContent='복사했습니다.';}catch{$('report').focus();$('report').select();$('copy-status').textContent='선택한 내용을 복사하세요.';}};
$('save').onclick=()=>{const url=URL.createObjectURL(new Blob([$('report').value],{type:'application/json'}));const a=document.createElement('a');a.href=url;a.download='SHARE-web-preflight.json';a.click();setTimeout(()=>URL.revokeObjectURL(url),1000);};
window.addEventListener('pagehide',()=>active?.abort());refresh();

function capacityRefresh(){const input=$('capacity-uplink');if(input.value!==''&&!input.validity.valid){$('capacity-result').textContent='업로드 속도는 0.1~10000 Mbps로 입력하세요.';return;}const r=estimate({viewers:Number($('capacity-viewers').value),minutes:Number($('capacity-minutes').value),kbps:Number($('capacity-rate').value),availableUplinkMbps:input.value===''?null:Number(input.value)});const f=n=>n.toLocaleString('ko-KR',{maximumFractionDigits:3});$('capacity-result').textContent=['총 접속 인원: '+f(r.participants)+'명 (발표자 포함)','누적 참여시간: '+f(r.participantMinutes)+'분','중계 서버 송출량: 약 '+f(r.downstreamGB)+' GB','직접 전송 시 발표자 업로드: 약 '+f(r.directHostMbps)+' Mbps','직접 연결 계획 대역폭(20% 여유): '+f(r.plannedDirectMbps)+' Mbps','입력 업로드 속도 비교: '+(r.uplinkPlanFits===null?'미측정':r.uplinkPlanFits?'계획 수치 충족 (실제 연결 보장 아님)':'계획 수치 미달'),'단일 영상 중계 시 발표자 업로드: 약 '+f(r.sfuHostVideoMbps)+' Mbps','무료 한도 비교: '+(r.withinPublishedAllowance?'추정치 범위 내 (운영 승인 아님)':'무료 한도 초과'),'실제 동시 수신 성능: 미검증'].join('\n');}
for(const id of ['capacity-viewers','capacity-minutes'])$(id).onchange=capacityRefresh;
function profileRefresh(){const id=$('content-profile').value;if(id==='custom'){$('content-note').textContent='전송률을 직접 선택합니다. 실제 영상 설정이나 자동 품질 전환이 아닙니다.';}else{const p=contentProfile(id);$('capacity-rate').value=String(p.kbps);$('content-note').textContent='계획: '+p.width+'×'+p.height+' · '+p.fps+'fps · '+p.kbps+'kbps. '+(id==='detail'?'FHD는 추가 검증 필요. ':'')+'실제 영상 설정이나 자동 품질 전환이 아닙니다.';}capacityRefresh();}
$('content-profile').onchange=profileRefresh;$('capacity-rate').onchange=()=>{$('content-profile').value='custom';profileRefresh();};
$('capacity-uplink').oninput=capacityRefresh;
capacityRefresh();

const fieldKeys=['approved','devices','safe','stop'];
function fieldRefresh(){const r=fieldPreparation(Object.fromEntries(fieldKeys.map(k=>[k,$('field-'+k).checked])));$('field-status').textContent='담당자 준비 확인 '+r.confirmedCount+'/4 · '+(r.operatorPreparationComplete?'준비 항목 확인 완료':'추가 확인 필요')+'\n실제 송수신·운영 승인: 미검증';return r;}
function fieldReset(){for(const k of fieldKeys)$('field-'+k).checked=false;fieldRefresh();}
for(const k of fieldKeys)$('field-'+k).onchange=fieldRefresh;
$('field-reset').onclick=fieldReset;
$('field-save').onclick=()=>{const url=URL.createObjectURL(new Blob([JSON.stringify(fieldRefresh(),null,2)],{type:'application/json'}));const a=document.createElement('a');a.href=url;a.download='SHARE-field-preparation.json';a.click();setTimeout(()=>URL.revokeObjectURL(url),1000);};
window.addEventListener('pagehide',fieldReset);fieldReset();
