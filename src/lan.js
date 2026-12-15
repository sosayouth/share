import {makeLanApi,localInvite,readLocalInvite,createLanHost,createLanViewer} from './lan-client.js';
import {captureOptions,qualityText} from './quality.js';
import {qrMatrix,drawQr} from './invite-qr.js';
import {checkReadiness} from './readiness.js';
const $=id=>document.getElementById(id),say=v=>$('status').textContent=v;
let session=null,run=0,busy=false,role=null,hostState=null,controlBusy=false,lastReport=null;
const secure=()=>isSecureContext&&!!window.RTCPeerConnection;
const local=()=>location.protocol==='https:'||['127.0.0.1','localhost'].includes(location.hostname);
const stateLabels={waiting:'대기',preparing:'준비 중','waiting-answer':'응답 대기',new:'협상 준비',connecting:'연결 중',connected:'연결됨',disconnected:'중단'};
const make=(tag,t)=>{const e=document.createElement(tag);if(t!==undefined)e.textContent=t;return e;};
function zoom(v='fit'){const z=['fit','125','150','200'].includes(v)?v:'fit';$('zoom').value=z;$('screen').classList.remove('zoom-125','zoom-150','zoom-200');if(z!=='fit')$('screen').classList.add('zoom-'+z);else{$('screen').scrollLeft=0;$('screen').scrollTop=0;}}
function clearFreeze(){const c=$('frozen');c.hidden=true;c.width=0;c.height=0;$('video').hidden=false;$('resume').disabled=true;}
function focusView(active){const on=!!active&&role==='viewer';document.body.classList.toggle('lan-focus',on);const b=$('focus-view');b.setAttribute('aria-pressed',String(on));b.textContent=on?'집중 모드 해제':'영상 집중 모드';if(on)$('lan-view-panel').scrollIntoView({block:'start'});}
function viewerControls(){const ready=role==='viewer'&&!!$('video').videoWidth&&!!$('video').srcObject;$('zoom').disabled=!ready;$('freeze').disabled=!ready||!$('frozen').hidden;$('resume').disabled=!ready||$('frozen').hidden;}
function refresh(){
 $('quality-info').textContent=qualityText($('quality').value,3)+($('quality').value==='detail'?' · H.264 지원 시 요청, 연결 불가 시 표준 품질로 새 시험':'');
 $('host').disabled=busy||!secure()||!local()||!navigator.mediaDevices?.getDisplayMedia;$('join').disabled=busy||!secure()||!local();
 $('quality').disabled=$('adaptive').disabled=busy;$('lock-joins').disabled=controlBusy||role!=='host'||!hostState;$('rotate').disabled=$('lock-joins').disabled;$('copy').disabled=role!=='host'||!$('invite').value;
 $('report').disabled=!lastReport&&!session;$('host-controls').hidden=role!=='host';$('viewer-controls').hidden=role!=='viewer';$('focus-view').hidden=role!=='viewer';if(role!=='viewer')focusView(false);viewerControls();
}
function hideQr(){const c=$('invite-qr');c.width=c.height=0;c.hidden=true;$('qr-status').textContent='';}
async function showQr(){const link=$('invite').value,current=run;hideQr();if(!link||role!=='host')return;try{const m=await import('../vendor/qrcode.mjs');const matrix=qrMatrix(m.default,link,location.origin);if(current!==run||link!==$('invite').value||role!=='host')return;drawQr($('invite-qr'),matrix);$('invite-qr').hidden=false;$('qr-status').textContent=['127.0.0.1','localhost'].includes(location.hostname)?'로컬 시험용 QR · 다른 기기에서는 접속할 수 없습니다.':'승인된 기관망 참여자에게만 보여 주세요.';}catch{if(current===run&&link===$('invite').value)$('qr-status').textContent='QR 준비 불가 · 참여 링크 복사를 사용하세요.';}}
function recovery(v){$('recovery-status').textContent=v?'신호 서버 응답 지연 · 제한된 재확인 중. 직접 영상이 유지될 수 있습니다.':' ';}
function reset(){recovery(false);hideQr();busy=false;session=null;role=null;hostState=null;controlBusy=false;$('video').srcObject=null;$('invite').value=$('key').value=$('code').value='';$('count').textContent='0명';$('stop').disabled=true;$('slots').replaceChildren();$('admission').textContent='대기';$('expires').textContent='대기';$('viewer-stats').textContent='측정 대기';clearFreeze();zoom();refresh();}
function lock(r){busy=true;role=r;lastReport=null;$('stop').disabled=false;refresh();}
const api=makeLanApi();
function renderHost(v){hostState=v;$('count').textContent=v.slots.filter(x=>x.state==='connected').length+'명 / '+v.count+'개 슬롯';$('admission').textContent=v.locked?'잠금 · 기존 연결 유지':'신규 참여 허용';$('lock-joins').textContent=v.locked?'참여 허용':'참여 잠금';$('expires').textContent=v.deadline?new Date(v.deadline).toLocaleTimeString('ko-KR')+'까지':'대기';
 const rows=v.slots.map(x=>{const li=make('li');li.className='lan-slot';li.append(make('strong','수신자 '+x.id+' · '+(stateLabels[x.state]??'연결 확인 중')));const m=x.metrics;li.append(make('p','영상 상한 '+(x.cap===null?'?':x.cap/1000)+'kbps · '+(m?'실측 '+(m.video?.kbps??'?')+'kbps · RTT '+(m.rttMs??'?')+'ms · 코덱 '+(m.codec??'미확인')+' · 조정 '+x.adjustments+'회':'품질 측정 대기')));const b=make('button','개별 종료');b.className='secondary kick';b.dataset.id=String(x.id);b.disabled=controlBusy;b.onclick=()=>void command(async s=>{await s.kick(x.id);say('수신자 '+x.id+' 연결 종료');});li.append(b);return li;});$('slots').replaceChildren(...rows);refresh();}
async function command(fn){if(controlBusy||role!=='host'||!session)return;const s=session,current=run;controlBusy=true;refresh();for(const b of $('slots').querySelectorAll('button'))b.disabled=true;try{await fn(s);}catch(e){if(current===run)say(e.message);}finally{if(current===run){controlBusy=false;if(hostState)renderHost(hostState);else refresh();}}}
async function stop(){if($('stop').disabled)return;const current=++run;$('stop').disabled=true;const s=session;session=null;await s?.stop();if(current===run){lastReport=s?.report()??lastReport;reset();say('종료');}}
const invite=readLocalInvite(location.href,location.origin);reset();if(invite){$('code').value=invite;try{history.replaceState(null,'',location.pathname);}catch{}}
$('host').onclick=async()=>{if(busy)return;const key=$('key').value,quality=$('quality').value,adaptive=$('adaptive').checked;if(!/^[a-f0-9]{64}$/.test(key)){say('발표자 전용 키를 확인하세요.');return;}const current=++run;lock('host');$('key').value='';let stream;
 try{stream=await navigator.mediaDevices.getDisplayMedia(captureOptions(quality));if(current!==run){stream.getTracks().forEach(t=>t.stop());return;}const t=stream.getVideoTracks()[0];if(t)t.contentHint='detail';$('video').srcObject=stream;const s=createLanHost({api,stream,quality,adaptive,onRecovery:v=>{if(current===run)recovery(v);},onState:v=>{if(current===run)renderHost(v);},onEnd:(r,report)=>{if(current===run){lastReport=report;reset();say(r);}}});session=s;const d=await s.start(key);if(current!==run)return;$('invite').value=localInvite(location.origin,d.code);void showQr();refresh();say('참여 링크를 수신자에게 전달하세요.');}catch(e){stream?.getTracks().forEach(t=>t.stop());if(current===run){reset();say('공유 준비 실패: '+e.message);}}};
$('join').onclick=async()=>{if(busy)return;const code=readLocalInvite($('code').value.trim(),location.origin);if(!code){say('참여 링크를 확인하세요.');return;}const current=++run;lock('viewer');$('code').value='';const s=createLanViewer({api,onRecovery:v=>{if(current===run)recovery(v);},onTrack:t=>{if(current===run)$('video').srcObject=new MediaStream([t]);},onState:v=>{if(current===run)say('연결 상태: '+(stateLabels[v]??v));},onMetrics:v=>{if(current===run)$('viewer-stats').textContent='영상 '+(v.video?.width??'?')+'×'+(v.video?.height??'?')+' · '+(v.video?.kbps??'?')+'kbps · RTT '+(v.route?.rttMs??'?')+'ms';},onEnd:(r,report)=>{if(current===run){lastReport=report;reset();say(r);}}});session=s;try{await s.join(code);if(current===run){refresh();say('발표자 연결 대기');}}catch(e){if(current===run){reset();say('참여 실패: '+e.message);}}};
$('quality').onchange=refresh;
$('lock-joins').onclick=()=>void command(async s=>{const locked=await s.setAdmission(!hostState.locked);say(locked?'신규 참여 잠금':'신규 참여 허용');});
$('rotate').onclick=()=>void command(async s=>{const code=await s.rotateInvite();$('invite').value=localInvite(location.origin,code);void showQr();say('새 참여 링크 발급 · 이전 링크로 신규 참여 불가');});
$('copy').onclick=async()=>{try{await navigator.clipboard.writeText($('invite').value);say('참여 링크 복사 완료');}catch{$('invite').select();say('선택된 링크를 직접 복사하세요.');}};
$('focus-view').onclick=()=>focusView(!document.body.classList.contains('lan-focus'));
$('stop').onclick=()=>void stop();$('full').onclick=async()=>{try{if(document.fullscreenElement)await document.exitFullscreen();else await $('screen').requestFullscreen();}catch{if(role==='viewer'){focusView(true);say('전체 화면 미지원 · 영상 집중 모드');}else say('전체 화면 미지원');}};
$('video').onloadeddata=()=>{if(role==='viewer'&&$('video').videoWidth>0){session?.markVideo?.();viewerControls();}};
$('zoom').onchange=()=>zoom($('zoom').value);
$('freeze').onclick=()=>{const v=$('video'),c=$('frozen');if(role!=='viewer'||!v.videoWidth||!v.srcObject)return;try{c.width=v.videoWidth;c.height=v.videoHeight;c.getContext('2d').drawImage(v,0,0);v.hidden=true;c.hidden=false;viewerControls();}catch{clearFreeze();say('정지 화면 생성 실패');}};
$('resume').onclick=()=>{clearFreeze();viewerControls();};
$('report').onclick=()=>{const r=session?.report()??lastReport;if(!r)return;const url=URL.createObjectURL(new Blob([JSON.stringify(r,null,2)],{type:'application/json'}));const a=make('a');a.href=url;a.download='SHARE-lan-trial.json';a.click();setTimeout(()=>URL.revokeObjectURL(url),1000);};
window.addEventListener('pagehide',()=>{run++;void session?.stop();clearFreeze();});

$('capacity-link').hidden=!(location.protocol==='http:'&&['127.0.0.1','localhost'].includes(location.hostname));

let readinessResult=null;
$('check-ready').onclick=async()=>{const b=$('check-ready');b.disabled=true;$('ready-output').textContent='점검 중';try{const r=await checkReadiness();readinessResult=r;const yn=x=>x?'지원':'미확인';$('ready-output').textContent='서버 '+(r.server==='ok'?'응답 정상 · V'+r.version:'응답 미확인')+' | '+(r.mode==='loopback'?'한 PC 전용':r.mode==='https'?'HTTPS 접속':'운영환경 미확인')+' | 보안 컨텍스트 '+yn(r.secure)+' | WebRTC '+yn(r.webRTC)+' | 화면 선택 '+yn(r.screenCapture)+' | QR '+yn(r.qr)+'\n'+(r.mode==='loopback'?'다른 PC/휴대전화 참여 불가: 기관 승인 HTTPS 필요.':r.mode==='https'?'HTTPS 응답 확인: 실제 장치 간 영상·망 정책은 별도 시험 필요.':'서버 실행 및 접속 주소를 확인하세요.');$('save-ready').disabled=false;}finally{b.disabled=false;}};
$('save-ready').onclick=()=>{if(!readinessResult)return;const url=URL.createObjectURL(new Blob([JSON.stringify(readinessResult,null,2)],{type:'application/json'}));const a=make('a');a.href=url;a.download='SHARE-readiness.json';a.click();setTimeout(()=>URL.revokeObjectURL(url),1000);};
