import {WEB_CONFIG} from './web-config-r11.js?v=30';
import {createWebTransport} from './web-transport-r11.js?v=30';
import {makeLanApi,localInvite,readLocalInvite,createLanHost,createLanViewer,viewerJoinHint,hostActionHint,normalizeViewerName} from './lan-client-r11.js?v=40';
import {attendanceWorkbook,attendanceTime} from './attendance-r11.js?v=30';
import {captureOptions,qualityText} from './quality.js?v=25r1';
import {qrInviteV2,qrMatrix,drawQr} from './invite-qr.js?v=36';
import {checkReadiness} from './readiness.js?v=26';
import {retainEndedReport} from './field-review.js?v=25r1';
import {summarizeHostSlots,freshHostMetrics,viewerFrameStatus,remainingTrialSeconds,viewerDiagnostic,hostDiagnostic} from './peer-monitor.js?v=25r1';
const $=id=>document.getElementById(id),say=v=>{const e=$('status');e.textContent=v;e.dataset.message='true';};
function viewerNotice(message=''){const e=$('viewer-notice');e.textContent=message;e.hidden=!message;}
$('code').addEventListener('input',()=>viewerNotice());
function fieldFeedback(id,message='',focus=false){
 const input=$(id),out=$(id+'-feedback');
 out.textContent=message;out.hidden=!message;
 if(message){input.setAttribute('aria-invalid','true');if(focus&&!input.disabled)input.focus();}
 else input.removeAttribute('aria-invalid');
}
for(const id of ['key','code','participation-code','viewer-name'])$(id).addEventListener('input',()=>fieldFeedback(id));

let session=null,run=0,busy=false,role=null,hostState=null,controlBusy=false,lastReport=null,previousReport=null,qrVisible=true,qrRevision=0,viewerStatsAt=null,viewerAdvancedAt=null,viewerFrames=null,viewerConnected=false,closingUi=false;
let lastAttendance=null;
let diagnosticMetrics=null,signalRecovering=false;
let launchKey=null,launchPending=false,launchFailed=false;
let mobileFocusPending=false,pauseBusy=false,senderPaused=false,sourceBusy=false;
let joinMode='both',joinDisplayRevision=0,joinQrLink=null,joinQrFailed=false,projector=null;
const secure=()=>isSecureContext&&!!window.RTCPeerConnection;
const canPresent=()=>typeof navigator.mediaDevices?.getDisplayMedia==='function';
let webTransport=null,webReady=false,webMaxViewers=3,webMaxMinutes=15,webPresenterAuth='key64',customCodeReady=false,activeParticipationCode='',webCheckState="idle";try{webTransport=createWebTransport(WEB_CONFIG);}catch{}
const local=()=>location.origin==='https://sosayouth.github.io'&&['/share/','/share/index.html','/share/pilot/lan.html'].includes(location.pathname)&&!!webTransport;
const loopbackMode=location.protocol==='http:'&&['127.0.0.1','localhost'].includes(location.hostname);
$('network-mode-banner').dataset.mode=loopbackMode?'local':'lan';$('network-mode-banner').textContent=loopbackMode?'한 PC 시험 모드 · 다른 PC·스마트폰 접속 불가. 교육·회의용은 SHARE 종료 후 START_LAN.cmd를 실행하세요.':'기관망 HTTPS 모드 · 승인된 네트워크에 연결된 다른 기기에서 참여할 수 있습니다. 실제 접속 및 영상 연결은 별도 확인하세요.';
$('network-mode-banner').textContent=local()?'HTTPS 웹 연결 시험 · 승인된 기기와 네트워크에서 비민감 자료만 공유하세요.':'웹 연결 시험 준비판 · 승인된 신호 서버가 아직 활성화되지 않았습니다.';
const stateLabels={waiting:'대기',preparing:'준비 중','waiting-answer':'응답 대기',new:'협상 준비',connecting:'연결 중',connected:'연결됨',disconnected:'중단'};
const make=(tag,t)=>{const e=document.createElement(tag);if(t!==undefined)e.textContent=t;return e;};
// Keep verified presenter credentials only in this live tab; never store or put them in an address.
const forgetAuth=make('button','발표자 인증 해제');forgetAuth.type='button';forgetAuth.className='secondary';forgetAuth.id='forget-presenter';forgetAuth.hidden=true;$('launch-auth-status').after(forgetAuth);
const hostCapabilityNotice=make('p','현재 브라우저는 화면 송출을 지원하지 않습니다. 발표자는 PC에서 Chrome 또는 Edge로 SHARE를 직접 열어 주세요. 이 기기는 수신자로 참여할 수 있습니다.');hostCapabilityNotice.id='host-capability-notice';hostCapabilityNotice.className='notice';hostCapabilityNotice.setAttribute('role','status');hostCapabilityNotice.hidden=true;$('launch-auth-status').before(hostCapabilityNotice);$('host').setAttribute('aria-describedby','host-capability-notice');
forgetAuth.onclick=()=>{if(busy||role)return;launchKey=null;launchFailed=false;$('key').value='';refresh();if(!$('key').disabled)$('key').focus();};
function zoom(v='fit'){const z=['fit','125','150','200'].includes(v)?v:'fit';$('zoom').value=z;$('screen').classList.remove('zoom-125','zoom-150','zoom-200');if(z!=='fit')$('screen').classList.add('zoom-'+z);else{$('screen').scrollLeft=0;$('screen').scrollTop=0;}}
function clearFreeze(){const c=$('frozen');c.hidden=true;c.width=0;c.height=0;$('video').hidden=false;$('resume').disabled=true;renderViewerHealth();}
function focusView(active){const on=!!active&&role==='viewer';document.body.classList.toggle('lan-focus',on);const b=$('focus-view');b.setAttribute('aria-pressed',String(on));b.textContent=on?'집중 모드 해제':'영상 집중 모드';if(on)$('lan-view-panel').scrollIntoView({block:'start'});}
const diagnosticLabels={frozen:'사용자가 화면을 정지했습니다. 실시간 복귀를 선택하세요.', 'browser-offline':'브라우저가 오프라인으로 표시합니다. 승인된 기관망 연결을 확인하세요.', 'signal-retry':'신호 서버 응답 재확인 중입니다. 반복 참여 대신 잠시 상태를 확인하세요.', disconnected:'연결 대기 또는 중단 상태입니다. 발표자 공유 여부와 최신 참여 링크를 확인하세요.',unconfirmed:'최근 통계가 없습니다. 브라우저를 전면에 두고 발표자에게 확인하세요.', 'no-progress':'최근 프레임 증가가 확인되지 않습니다. 발표자 화면 공유 상태를 확인하세요.', 'relay-observed':'중계 경로 관측: 시험 종료 및 전산 담당자 확인이 필요합니다.', 'route-unconfirmed':'연결 경로 미확인: 기관망 접속 상태와 시험 기록을 확인하세요.', 'rtt-high':'왕복 지연 350ms 이상 관측: 유·무선 연결 상태와 발표자 송출 부하를 확인하세요.', 'below-hd':'HD 미만 해상도 관측: 선택 품질과 화면 크기, 송출 환경을 확인하세요.', 'fps-low':'8fps 미만 관측: 기기 부하와 발표자 화면 상태를 확인하세요.', 'partial-metrics':'일부 측정값 미확인: 현재 통계만으로 원인을 판단할 수 없습니다.', progressing:'최근 수신 프레임 진행 및 영상 품질 관측. 전체 시험 합격을 의미하지 않습니다.', 'slot-interrupted':'중단 슬롯이 있습니다. 해당 수신자에게 연결 상태를 확인하세요.', waiting:'수신자 연결 준비 중: 참여 링크와 수신자 상태를 확인하세요.', 'no-receivers':'아직 연결된 수신자가 없습니다. 참여 링크 또는 QR을 전달하세요.', 'host-observed':'최근 송출 통계 관측. 실제 수신 화면은 각 수신자에게 확인하세요.'};
function showDiagnostic(id,state){const e=$(id);if(e.dataset.state!==state){e.dataset.state=state;e.textContent=diagnosticLabels[state]??'진단 대기';}}
function renderDiagnostics(){const online=navigator.onLine!==false;if(role==='viewer')showDiagnostic('viewer-diagnostic',viewerDiagnostic({connected:viewerConnected,observedAt:viewerStatsAt,advancedAt:viewerAdvancedAt,frozen:!$('frozen').hidden,recovering:signalRecovering,online,metrics:diagnosticMetrics}));else showDiagnostic('viewer-diagnostic','idle');if(role==='host')showDiagnostic('host-diagnostic',hostDiagnostic(hostState?.slots??[],{recovering:signalRecovering,online}));else showDiagnostic('host-diagnostic','idle');}
function renderViewerHealth(){const state=senderPaused?'sender-paused':viewerFrameStatus({connected:viewerConnected,observedAt:viewerStatsAt,advancedAt:viewerAdvancedAt,frozen:role==='viewer'&&!$('frozen').hidden});const labels={'sender-paused':'발표자 송출 일시정지',frozen:'정지 화면 표시 중 · 실시간 복귀를 누르세요',disconnected:'영상 연결 대기 또는 중단',unconfirmed:'최근 영상 통계 미확인',progressing:'최근 수신 프레임 증가 관측','no-progress':'최근 프레임 증가 미확인'};const e=$('viewer-health');if(e.dataset.state!==state){e.dataset.state=state;e.textContent=labels[state];}renderDiagnostics();}
function viewerControls(){const video=$('video'),needsPlay=role==='viewer'&&!!video.srcObject&&video.paused;$('viewer-play').hidden=$('viewer-play-note').hidden=!needsPlay;$('viewer-play').disabled=!needsPlay;const ready=!senderPaused&&role==='viewer'&&!!$('video').videoWidth&&!!$('video').srcObject;$('zoom').disabled=!ready;$('freeze').disabled=!ready||video.paused||!$('frozen').hidden;$('resume').disabled=!ready||$('frozen').hidden;}
let playbackAttempt=null;
function tryViewerPlayback(){
 const v=$('video'),current=run,source=v.srcObject;
 if(role!=='viewer'||!source||document.visibilityState==='hidden'||!v.paused)return;
 if(playbackAttempt?.source===source)return;
 const attempt={source};playbackAttempt=attempt;
 v.muted=true;v.playsInline=true;
 try{Promise.resolve(v.play()).catch(()=>{}).finally(()=>{if(playbackAttempt===attempt)playbackAttempt=null;if(current===run&&v.srcObject===source)viewerControls();});}
 catch{if(playbackAttempt===attempt)playbackAttempt=null;viewerControls();}
}
function renderSessionGuide(){
 const host=role==='host',viewer=role==='viewer',hasVideo=!!$('video').srcObject;
 document.body.dataset.role=role??'idle';$('sharing-indicator').hidden=!(host&&hasVideo&&$('invite').value);document.body.dataset.hostPaused=String(host&&hostState?.paused===true);$('sharing-indicator').textContent=hostState?.paused===true?'● 송출 일시정지':'● 화면 공유 중';$('host-invitation').hidden=!(host&&$('invite').value);$('screen').hidden=!hasVideo;$('screen-placeholder').hidden=hasVideo;$('screen-placeholder').textContent=viewer?'발표자의 공유 화면을 기다리고 있습니다.':host?'공유할 화면을 선택하세요.':'공유를 시작하거나 참여하면 여기에 영상이 표시됩니다.';$('view-heading').textContent=host?'내 공유 화면 미리보기':viewer?'공유 화면':'연결 상태';
 $('host-setup').hidden=viewer;$('viewer-setup').hidden=host;$('role-grid').classList.toggle('single-role',host||viewer);
 $('manual-key').hidden=!!launchKey||launchPending;$('launch-auth-status').hidden=!(launchKey||launchPending||launchFailed);$('launch-auth-status').textContent=launchPending?'발표자 인증 준비 중':launchKey?'이 탭에서 발표자 인증 유지 · 공유 시작을 누르세요.':launchFailed?'발표자 인증이 만료되었거나 거부되었습니다. 유효한 키로 다시 인증하세요.':'';
 forgetAuth.hidden=!launchKey||busy||!!role;forgetAuth.disabled=forgetAuth.hidden;
 const usable=local()&&webReady&&secure()&&!busy&&!launchPending;const unsupported=webReady&&!canPresent();hostCapabilityNotice.hidden=!unsupported;$('key-help').textContent=unsupported?'현재 브라우저에서는 화면 송출이 지원되지 않아 비밀번호 입력이 잠겨 있습니다. PC의 Chrome 또는 Edge에서 접속하세요.':'발표자만 입력합니다. 동일 탭에서 인증이 유지됩니다.';$('key').disabled=!usable||!canPresent();$('participation-code').disabled=!usable||!customCodeReady||!canPresent();$('participation-code-wrap').hidden=!customCodeReady;$('code').disabled=!usable;$('viewer-name').disabled=!usable;$('stop').textContent=host?'공유 종료':viewer?'참여 종료':'종료';$('full').disabled=!role||!$('video').srcObject;
 $('session-role').textContent=closingUi?'종료 처리 중':host?'발표자 · 화면 공유':viewer?'수신자 · 화면 보기':lastReport?'공유 종료':'시작 전';
 $('session-next').textContent=closingUi?'공유 연결을 종료하고 있습니다.':host?($('invite').value?'참여 링크 또는 QR을 전달하고 수신 상태를 확인하세요.':'공유할 화면을 선택하고 연결을 준비하세요.'):viewer?(viewerConnected?'영상을 확인하세요. 정지 화면과 실시간 영상 상태를 구분하세요.':'발표자 연결 및 영상 수신을 기다리세요.'):lastReport?'새로운 화면을 공유하거나 참여할 수 있습니다.':'발표자 또는 수신자를 선택하세요.';
 $('ended-guide').hidden=!(lastReport&&!role&&!closingUi);
}
function updateConnectionStatus(){
 const e=$('network-mode-banner'),available=local();
 const state=!available?'disabled':webCheckState;
 e.dataset.state=state;
 const text={disabled:'이 화면에서는 실제 공유가 아직 활성화되지 않았습니다.',idle:'서버 접속 확인 중',checking:'서버 접속 확인 중',ready:canPresent()?'접속 점검 완료 · 화면 공유 또는 참여 가능':'접속 점검 완료 · 이 브라우저는 수신만 가능 (발표는 PC에서)',unavailable:'접속이 불안정합니다. 다시 점검하거나 하단 관리자 점검을 이용하세요.'};
 if(e.textContent!==text[state])e.textContent=text[state];
 $('check-ready').hidden=state!=='unavailable';$('check-ready').disabled=busy||state==='checking';$('admin-recheck').disabled=$('check-ready').disabled;

}
function refresh(){
 $('host-technical').hidden=role!=='host';$('viewer-technical').hidden=role!=='viewer';
 renderSessionGuide();
 updateConnectionStatus();
 const hostActive=role==='host'&&!!session&&!!$('invite').value,paused=hostActive&&hostState?.paused===true;
 $('host-switch').hidden=!hostActive;$('host-switch').disabled=!hostActive||closingUi||pauseBusy||sourceBusy||!navigator.mediaDevices?.getDisplayMedia;$('host-switch').textContent=sourceBusy?'화면 선택 중…':'공유 화면 변경';
 $('host-pause').hidden=!hostActive;$('host-pause').disabled=!hostActive||closingUi||pauseBusy||sourceBusy;$('host-pause').textContent=pauseBusy?'송출 변경 중…':paused?'송출 재개':'송출 일시정지';$('host-pause').setAttribute('aria-pressed',String(paused));$('host-pause-note').hidden=!paused;
 $('quality-info').textContent=qualityText($('quality').value,webMaxViewers)+($('quality').value==='detail'?' · H.264 지원 시 요청, 연결 불가 시 표준 품질로 새 시험':'');
 for(const id of ['organization','presenter-name','room-title','host-channel'])$(id).disabled=!webReady||busy||!canPresent();$('viewer-channel').disabled=!webReady||busy||confirmedRoomCode!==null;$('lookup-room').disabled=!webReady||busy;
 const pendingOrganization=pendingOrganizations.has($('organization').value);$('organization-note').hidden=!pendingOrganization;
 $('host').disabled=pendingOrganization||busy||launchPending||!webReady||!secure()||!local()||!canPresent();$('host').textContent=webReady&&!canPresent()?'PC에서 공유 시작':'공유 시작';$('join').disabled=busy||launchPending||!webReady||!secure()||!local();
 $('quality').disabled=$('adaptive').disabled=busy;$('lock-joins').disabled=controlBusy||role!=='host'||!hostState;$('rotate').disabled=$('lock-joins').disabled;$('copy').disabled=role!=='host'||!$('invite').value;$('qr-toggle').disabled=$('copy').disabled;$('qr-toggle').textContent=qrVisible?'QR 숨기기':'QR 표시';$('qr-toggle').setAttribute('aria-pressed',String(qrVisible));
 $('viewer-browser-help').hidden=!!role||!document.body.dataset.invited;$('report').disabled=!lastReport&&!session;$('previous-report').disabled=!previousReport;$('viewer-failure-save').hidden=!!role||!lastReport?.failure;$('host-controls').hidden=!(role==='host'||(!role&&lastAttendance));$('host-live-controls').hidden=role!=='host';renderAttendance();$('viewer-controls').hidden=role!=='viewer';$('focus-view').hidden=role!=='viewer';if(role!=='viewer')focusView(false);viewerControls();renderDiagnostics();renderJoinDisplay();
}
function clearJoinDisplay(){joinDisplayRevision++;joinQrLink=null;joinQrFailed=false;$('join-display-url').textContent='';const c=$('join-display-qr');c.width=c.height=0;c.hidden=true;$('join-display-content').hidden=true;$('join-display-state').textContent='';$('join-display-note').textContent='';$('join-display-count').textContent='';$('join-display-code').textContent='';}
function closeJoinDisplay(){const d=$('join-display');clearJoinDisplay();if(document.fullscreenElement===d)document.exitFullscreen?.().catch(()=>{});if(d.open)d.close();}
function closeProjector(){if(!projector)return;try{projector.postMessage({type:'SHARE_JOIN_DISPLAY_V1',closed:true},location.origin);projector.close();}catch{}projector=null;}
function renderProjector(){
 if(!projector)return;
 if(projector.closed){projector=null;return;}
 if(role!=='host'||!$('invite').value){closeProjector();return;}
 const deadline=hostState?.deadline??0,expired=!Number.isFinite(deadline)||deadline<=Date.now(),full=hostState?.count>=webMaxViewers;
 const blocked=controlBusy||expired||hostState?.locked!==false||signalRecovering||full;
 const status=controlBusy?'참여 정보 갱신 중':expired?'참여 시간 만료 또는 확인 중':signalRecovering?'서버 상태 재확인 중':hostState?.locked!==false?'신규 참여가 잠겨 있습니다.':full?'현재 참여 정원이 찼습니다.':'참여 주소 또는 QR을 사용하세요.';
 try{projector.postMessage({type:'SHARE_JOIN_DISPLAY_V1',deadline,mode:joinMode,link:blocked?'':$('invite').value,status,maxViewers:webMaxViewers,participationCode:blocked?'':activeParticipationCode,count:hostState?.slots?.filter(x=>x.state==='connected').length??0},location.origin);}catch{closeProjector();}
}
$('join-display-window').onclick=()=>{if(role!=='host'||!$('invite').value)return;if(!projector||projector.closed)projector=window.open(new URL('/share/pilot/join-display.html?v=36',location.origin).href,'_blank','popup,width=1024,height=768');if(!projector){$('join-display-note').textContent='별도 창이 차단되었습니다. 현재 안내 화면을 이용하세요.';return;}renderProjector();try{projector.focus();}catch{}};
function renderJoinDisplay(){renderProjector();
 const d=$('join-display'),link=$('invite').value;
 $('join-display-open').disabled=role!=='host'||!link||controlBusy;
 if(!d.open)return;
 if(role!=='host'||!link){closeJoinDisplay();return;}
 const loopback=['127.0.0.1','localhost'].includes(location.hostname);
 const expired=!Number.isFinite(hostState?.deadline)||hostState.deadline<=Date.now();
 const blocked=controlBusy||expired||hostState?.locked!==false||signalRecovering||hostState?.count>=webMaxViewers;
 $('join-display-count').textContent=(hostState?.slots?.filter(x=>x.state==='connected').length??0)+'명 연결 · 최대 '+webMaxViewers+'명';$('join-display-code').textContent=blocked?'':activeParticipationCode;
 $('join-display-note').textContent=loopback?'한 PC 전용 시험입니다. 다른 기기 접속에는 기관 승인 HTTPS가 필요합니다.':'승인된 기관 네트워크 안에서만 참여하세요. 주소와 QR을 외부에 공유하지 마세요.';
 $('join-display-state').textContent=controlBusy?'참여 정보 갱신 중':expired?'참여 가능 시간 확인 중 또는 만료':signalRecovering?'서버 상태 재확인 중':hostState?.locked!==false?'신규 참여가 잠겨 있습니다.':hostState.count>=webMaxViewers?'현재 참여 정원이 찼습니다.':'참여 주소 또는 QR을 사용하세요.';
 if(blocked){joinDisplayRevision++;joinQrLink=null;joinQrFailed=false;$('join-display-url').textContent='';const c=$('join-display-qr');c.width=c.height=0;c.hidden=true;$('join-display-content').hidden=true;return;}
 $('join-display-content').hidden=false;
 const wantsQr=joinMode!=='url',wantsUrl=joinMode!=='qr';
 $('join-display-url-wrap').hidden=!wantsUrl;$('join-display-url').textContent=wantsUrl?link:'';
 $('join-display-qr-wrap').hidden=!wantsQr;
 if(!wantsQr){joinDisplayRevision++;joinQrLink=null;joinQrFailed=false;const c=$('join-display-qr');c.width=c.height=0;c.hidden=true;return;}
 if(joinQrLink===link){if(joinQrFailed)$('join-display-state').textContent='QR 준비 불가 · 주소만 표시를 선택하세요.';return;}
 joinQrLink=link;joinQrFailed=false;const rev=++joinDisplayRevision,c=$('join-display-qr');c.width=c.height=0;c.hidden=true;
 void import('../vendor/qrcode.mjs?v=25r1').then(m=>{if(rev!==joinDisplayRevision||!d.open||role!=='host'||$('invite').value!==link||joinMode==='url')return;drawQr(c,qrMatrix(m.default,qrInviteV2(link,location.origin,activeParticipationCode),location.origin));c.hidden=false;}).catch(()=>{if(rev===joinDisplayRevision&&d.open){joinQrFailed=true;$('join-display-state').textContent='QR 준비 불가 · 주소만 표시를 선택하세요.';}});
}
function setJoinMode(mode){joinMode=mode;for(const x of ['both','url','qr'])$('join-mode-'+x).setAttribute('aria-pressed',String(x===mode));renderJoinDisplay();}
$('join-display-open').onclick=()=>{if($('join-display-open').disabled)return;const d=$('join-display');if(!d.open){d.showModal();setJoinMode('both');}};
for(const x of ['both','url','qr'])$('join-mode-'+x).onclick=()=>setJoinMode(x);
$('join-display-close').onclick=closeJoinDisplay;
$('join-display').addEventListener('cancel',e=>{e.preventDefault();closeJoinDisplay();});
$('join-display').addEventListener('close',()=>{if(!$('join-display').open)clearJoinDisplay();});
$('join-display-full').onclick=async()=>{const d=$('join-display');try{if(document.fullscreenElement===d)await document.exitFullscreen();else await d.requestFullscreen();}catch{$('join-display-note').textContent='전체 화면 기능이 지원되지 않습니다. 현재 큰 안내 화면을 사용하세요.';}};
document.addEventListener('fullscreenchange',()=>{$('join-display-full').textContent=document.fullscreenElement===$('join-display')?'전체 화면 해제':'전체 화면';});
function hideQr(){qrRevision++;const c=$('invite-qr');c.width=c.height=0;c.hidden=true;$('qr-status').textContent='';}
async function showQr(){const link=$('invite').value,current=run;hideQr();const rev=qrRevision;if(!link||role!=='host'||!qrVisible)return;try{const m=await import('../vendor/qrcode.mjs?v=25r1');const matrix=qrMatrix(m.default,qrInviteV2(link,location.origin,activeParticipationCode),location.origin);if(current!==run||rev!==qrRevision||link!==$('invite').value||role!=='host'||!qrVisible)return;drawQr($('invite-qr'),matrix);$('invite-qr').hidden=false;$('qr-status').textContent=['127.0.0.1','localhost'].includes(location.hostname)?'로컬 시험용 QR · 다른 기기에서는 접속할 수 없습니다.':'승인된 기관망 참여자에게만 보여 주세요.';}catch{if(current===run&&rev===qrRevision&&qrVisible&&link===$('invite').value)$('qr-status').textContent='QR 준비 불가 · 참여 링크 복사를 사용하세요.';}}
function recovery(v){signalRecovering=!!v;$('recovery-status').textContent=v?'신호 서버 응답 지연 · 제한된 재확인 중. 직접 영상이 유지될 수 있습니다.':' ';renderDiagnostics();renderJoinDisplay();}
function renderSenderPause(value){if(senderPaused===value)return;senderPaused=value;document.body.dataset.senderPaused=String(value);$('sharing-indicator').textContent=value?'● 송출 일시정지':'● 화면 공유 중';$('sender-paused-note').hidden=!value;if(value)clearFreeze();renderViewerHealth();viewerControls();}
function reset(){roomLookupRevision++;confirmedRoomCode=null;$('viewer-channel').value='';$('room-info').textContent='';fieldFeedback('viewer-name');$('viewer-name').value='';fieldFeedback('key');fieldFeedback('code');fieldFeedback('participation-code');activeParticipationCode='';$('active-participation-code').textContent='';$('active-code-wrap').hidden=true;playbackAttempt=null;renderSenderPause(false);sourceBusy=false;pauseBusy=false;mobileFocusPending=false;delete document.body.dataset.invited;closeProjector();closeJoinDisplay();for(const id of ['quality-details','environment-details','viewer-technical','host-technical','report-details'])$(id).open=false;diagnosticMetrics=null;closingUi=false;recovery(false);hideQr();qrVisible=true;viewerStatsAt=viewerAdvancedAt=viewerFrames=null;viewerConnected=false;renderSummary([]);$('host-remaining').textContent='—';busy=false;session=null;role=null;hostState=null;controlBusy=false;$('video').srcObject=null;$('invite').value=$('key').value=$('code').value='';$('count').textContent='0명';$('stop').disabled=true;$('slots').replaceChildren();$('admission').textContent='대기';$('expires').textContent='대기';$('viewer-stats').textContent='측정 대기';clearFreeze();zoom();refresh();}
function lock(r){fieldFeedback('key');fieldFeedback('code');for(const id of ['quality-details','environment-details','report-details'])$(id).open=false;diagnosticMetrics=null;busy=true;role=r;previousReport=retainEndedReport(previousReport,lastReport);lastReport=null;$('report-status').textContent='';$('rejoin-guide').hidden=true;$('stop').disabled=false;refresh();}
const orgNames=Object.freeze({foundation:'전략경영실',women:'부천여성청소년센터',bucheon:'부천시청소년센터',sanullim:'산울림청소년센터',sosa:'소사청소년센터',goriul:'고리울청소년센터',counseling:'부천시청소년상담복지센터',womenhall:'부천시여성회관'});
const pendingOrganizations=new Set(['counseling','womenhall']);
const api=makeLanApi({transport:(...args)=>{if(!local())throw Error('웹 연결 시험 비활성화');return webTransport(...args);}});
let channelPollBusy=false,channelState=[],roomLookupRevision=0,confirmedRoomCode=null;
async function refreshChannels(){
 if(!webReady||channelPollBusy||role)return;
 channelPollBusy=true;
 try{
  const result=await api('channels');
  if(!Array.isArray(result.channels)||result.channels.length!==3)throw Error('채널 확인 실패');
  channelState=result.channels;
  const items=channelState.map(ch=>{const box=make('div');box.className='channel-card';box.dataset.active=String(ch.active);box.append(make('strong','채널 '+ch.id),make('span',ch.active?'사용 중 · '+(orgNames[ch.organization]??'기관 확인 중'):'사용 가능'));return box;});
  $('channels-list').replaceChildren(...items);
  for(const option of $('host-channel').options){const ch=channelState.find(c=>c.id===Number(option.value));option.disabled=ch?.active===true;option.textContent='채널 '+option.value+(ch?.active?' · 사용 중':' · 사용 가능');}
  if($('host-channel').selectedOptions[0]?.disabled){const available=[...$('host-channel').options].find(o=>!o.disabled);if(available)$('host-channel').value=available.value;}
 }catch{$('channels-list').replaceChildren(make('p','채널 상태 확인 실패 · 다시 점검하세요.'));}
 finally{channelPollBusy=false;}
}
$('organization').addEventListener('change',()=>{launchKey=null;launchFailed=false;$('key').value='';refresh();});
function invalidateRoom(){roomLookupRevision++;confirmedRoomCode=null;$('room-info').textContent='';$('viewer-channel').disabled=!webReady||busy;}
$('code').addEventListener('input',()=>{invalidateRoom();$('viewer-channel').value='';$('code-help').textContent='발표자의 최신 참여 링크 또는 숫자 6자리 코드를 입력하세요.';});
$('code').addEventListener('change',()=>{const code=readLocalInvite($('code').value.trim(),location.origin);if(code&&webReady&&!busy)void lookupRoom({automatic:true});});
$('viewer-channel').addEventListener('input',invalidateRoom);
async function lookupRoom({automatic=false}={}){
 if(!webReady||role||busy)return;
 const code=readLocalInvite($('code').value.trim(),location.origin);
 if(!code){if(!automatic)$('room-info').textContent='참여 코드 또는 링크를 먼저 입력하세요.';return;}
 const revision=++roomLookupRevision;
 const channel=automatic?undefined:Number($('viewer-channel').value)||undefined;
 const current=()=>revision===roomLookupRevision&&!role&&!busy&&code===readLocalInvite($('code').value.trim(),location.origin);
 $('room-info').textContent='공유방 확인 중…';
 try{
  const info=await api('lookup',{code,...(channel?{channel}:{})});
  if(!current())return;
  if(![1,2,3].includes(info.channel))throw Error('채널 확인 실패');
  confirmedRoomCode=code;$('viewer-channel').value=String(info.channel);$('viewer-channel').disabled=true;
  $('room-info').textContent='채널 '+info.channel+' · '+(orgNames[info.organization]??'')+' · '+info.presenter+' · '+info.title;
  $('code-help').textContent='공유 채널 자동 확인 완료 · 이름을 입력하고 참여하세요.';
 }catch{
  if(!current())return;confirmedRoomCode=null;$('viewer-channel').disabled=false;
  if(automatic)$('viewer-channel').value='';
  $('room-info').textContent='공유방 자동 확인 실패 · 최신 코드인지 확인하거나 다시 확인하세요.';
 }
}
$('lookup-room').onclick=()=>void lookupRoom();
setInterval(()=>void refreshChannels(),15000);

function renderSummary(slots){const s=summarizeHostSlots(slots);$('host-connected').textContent=s.connected+'명';$('host-pending').textContent=s.pending+'명';$('host-other').textContent=s.other+'명';$('host-bandwidth').textContent=s.sendKbps===null?'미측정':(s.sendKbps/1000).toFixed(2)+' Mbps';$('host-measured').textContent=s.measured+'/'+s.connected+'명';$('host-rtt').textContent=s.maxRttMs===null?'미측정':s.maxRttMs+' ms ('+s.rttMeasured+'/'+s.connected+'명)';$('host-cap').textContent=s.capKbps===null?'미측정':(s.capKbps/1000).toFixed(2)+' Mbps ('+s.capMeasured+'/'+s.connected+'명)';}
function slotText(x){const m=freshHostMetrics(x);return '영상 상한 '+(x.cap===null?'?':x.cap/1000)+'kbps · '+(m?'실측 '+(m.video?.kbps??'?')+'kbps · RTT '+(m.rttMs??'?')+'ms · '+(m.video?.width??'?')+'×'+(m.video?.height??'?')+' · '+(m.video?.fps??'?')+'fps · 코덱 '+(m.codec??'미확인')+' · 조정 '+x.adjustments+'회':'최근 통계 미확인');}
function renderRemaining(){const n=remainingTrialSeconds(hostState?.deadline);$('host-remaining').textContent=n===null?'—':Math.floor(n/3600)+':'+String(Math.floor(n/60)%60).padStart(2,'0')+':'+String(n%60).padStart(2,'0');}
function renderHost(v){hostState=v;renderDiagnostics();renderSummary(v.slots);renderRemaining();$('count').textContent=v.slots.filter(x=>x.state==='connected').length+'명 / '+v.count+'개 슬롯';$('admission').textContent=v.locked?'잠금 · 기존 연결 유지':'신규 참여 허용';$('lock-joins').textContent=v.locked?'참여 허용':'참여 잠금';$('expires').textContent=v.deadline?new Date(v.deadline).toLocaleTimeString('ko-KR')+'까지':'대기';
 const list=$('slots'),existing=new Map([...list.children].map(li=>[li.dataset.slotId,li]));for(const x of v.slots){const id=String(x.id);let li=existing.get(id);if(!li){li=make('li');li.className='lan-slot';li.dataset.slotId=id;const title=make('strong'),p=make('p'),button=make('button','개별 종료');p.dataset.metricId=id;button.className='secondary kick';button.dataset.id=id;button.onclick=()=>void command(async s=>{const current=run;await s.kick(x.id);if(current===run&&session===s)say('선택한 수신자 연결 종료');});li.append(title,p,button);list.append(li);}existing.delete(id);li.children[0].textContent=(x.name?(v.slots.filter(y=>y.name===x.name).length>1?x.name+' (#'+id+')':x.name):'수신자 '+id)+' · '+(stateLabels[x.state]??'연결 확인 중');li.children[1].textContent=slotText(x);li.children[2].disabled=controlBusy;}for(const li of existing.values())li.remove();refresh();}
async function command(fn){if(controlBusy||role!=='host'||!session)return;const s=session,current=run;controlBusy=true;refresh();for(const b of $('slots').querySelectorAll('button'))b.disabled=true;try{await fn(s);}catch(e){if(current===run)say(hostActionHint(e,'control'));}finally{if(current===run){controlBusy=false;if(hostState)renderHost(hostState);else refresh();}}}
function concealSession(){renderSenderPause(false);closeProjector();closeJoinDisplay();diagnosticMetrics=null;hideQr();$('invite').value=$('key').value=$('code').value='';$('video').srcObject=null;viewerConnected=false;viewerStatsAt=viewerAdvancedAt=viewerFrames=null;clearFreeze();zoom();if(document.fullscreenElement)document.exitFullscreen?.().catch(()=>{});}
async function stop(){if($('stop').disabled||closingUi)return;const current=++run,wasViewer=role==='viewer',s=session;if(wasViewer)forgetInvite();closingUi=true;session=null;role=null;hostState=null;controlBusy=true;concealSession();$('slots').replaceChildren();renderSummary([]);$('count').textContent='0명';$('host-remaining').textContent='—';$('stop').disabled=true;refresh();say('영상 및 초대 화면 종료 · 서버 정리 확인 중');let failed=false;try{await s?.stop();}catch{failed=true;}finally{if(current===run){lastReport=s?.report()??lastReport;if(s?.attendance?.())lastAttendance=s.attendance();reset();say(failed?'화면 종료 · 서버 정리 결과 미확인':'종료 · 서버 정리 요청 처리 완료');$('rejoin-guide').hidden=!wasViewer;}}}
let invite=readLocalInvite(location.href,location.origin),launchMatch=null;
// Preserve the fragment until actual video is received, so scanner-to-browser handoff keeps the invitation.
function restoreInvite(code){if(!code||role||busy)return;invite=code;$('code').value=code;$('viewer-channel').value='';document.body.dataset.invited='true';$('code-help').textContent='참여 주소 확인 완료 · 이름을 입력하고 참여하세요.';$('viewer-browser-help').hidden=false;invalidateRoom();if(webReady)void lookupRoom({automatic:true});}
function clearInviteAddress(){if(location.hash||location.search){try{history.replaceState(null,'',location.pathname);}catch{}}}
function forgetInvite(){invite=null;viewerNotice();clearInviteAddress();}
// Link or QR pre-fills the invitation; no connection until the viewer supplies a name.
reset();if(invite){restoreInvite(invite);$('code-help').textContent='초대 정보 확인 · 이름을 입력한 후 참여하기를 누르세요.';}else{const u=new URL(location.href);if(u.searchParams.has('join')||u.hash.startsWith('#room='))viewerNotice('초대 주소가 올바르지 않습니다. 발표자의 최신 링크 또는 6자리 코드를 입력하세요.');clearInviteAddress();}
window.addEventListener('hashchange',()=>{if(busy||role)return;const code=readLocalInvite(location.href,location.origin);if(!code)return;restoreInvite(code);});
if(launchMatch){const token=launchMatch[1],generation=run;launchMatch=null;launchPending=true;refresh();
 void (async()=>{try{const res=await fetch('/api/launch-auth',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({token}),cache:'no-store',credentials:'same-origin',signal:AbortSignal.timeout(5000)});if(!res.ok)throw Error('auth denied');const v=await res.json();if(v.format!=='SHARE_LAUNCH_AUTH_V1'||typeof v.key!=='string'||! /^[a-f0-9]{64}$/.test(v.key))throw Error('invalid response');if(run===generation&&!role)launchKey=v.key;}catch{if(run===generation)launchFailed=true;}finally{if(run===generation){launchPending=false;refresh();}}})();
}
$('host').onclick=async()=>{if(busy||!webReady||!canPresent()||pendingOrganizations.has($('organization').value))return;const key=launchKey??$('key').value.trim(),quality=$('quality').value,adaptive=$('adaptive').checked;if(!(webPresenterAuth==='pin6'?/^\d{6}$/:/^[a-f0-9]{64}$/).test(key)){fieldFeedback('key',webPresenterAuth==='pin6'?'6자리 비밀번호를 입력하세요.':'발표자 인증정보를 확인하세요.',true);say('발표자 비밀번호를 확인하세요.');return;}const participationCode=customCodeReady?$('participation-code').value.trim():undefined;if(customCodeReady&&!/^\d{6}$/.test(participationCode)){fieldFeedback('participation-code','참여 코드는 숫자 6자리로 입력하세요.',true);return;}const metadata={organization:$('organization').value,presenter:$('presenter-name').value.trim(),title:$('room-title').value.trim(),channel:Number($('host-channel').value)};if(!orgNames[metadata.organization]||!metadata.presenter||!metadata.title||channelState.find(c=>c.id===metadata.channel)?.active){say('기관, 발표자, 공유방 이름 및 사용 가능한 채널을 확인하세요.');return;}const current=++run;lock('host');$('key').value='';let stream;
 try{stream=await navigator.mediaDevices.getDisplayMedia(captureOptions(quality));if(current!==run){stream.getTracks().forEach(t=>t.stop());return;}const t=stream.getVideoTracks()[0];if(t)t.contentHint='detail';$('video').srcObject=stream;const s=createLanHost({api,stream,quality,adaptive,maxViewers:webMaxViewers,maxMinutes:webMaxMinutes,interval:2500,steadyInterval:10000,onRecovery:v=>{if(current===run)recovery(v);},onState:v=>{if(current===run)renderHost(v);},onEnd:(r,report)=>{if(current===run){lastReport=report;if(s.attendance())lastAttendance=s.attendance();reset();say(r);}}});session=s;const d=await s.start(key,participationCode,metadata);if(current!==run)return;launchKey=key;launchFailed=false;activeParticipationCode=participationCode??'';$('active-participation-code').textContent=activeParticipationCode;$('active-code-wrap').hidden=!activeParticipationCode;$('invite').value=localInvite(location.origin,d.code);void showQr();refresh();say('참여 코드 또는 링크를 수신자에게 안내하세요.');}catch(e){stream?.getTracks().forEach(t=>t.stop());if(current===run){if(e?.status===403||e?.status===401||e?.status===429){launchKey=null;launchFailed=true;}reset();say(hostActionHint(e,'start'));}}};
$('join').onclick=async()=>{if(busy||!webReady)return;viewerNotice();const code=readLocalInvite($('code').value.trim(),location.origin);if(!code){fieldFeedback('code','참여 링크 또는 숫자 6자리 코드를 확인하세요.',true);say('참여 링크를 확인하세요.');return;}const name=normalizeViewerName($('viewer-name').value);if(!name){fieldFeedback('viewer-name','이름을 1~30자로 입력하세요.',true);return;}const selectedChannel=Number($('viewer-channel').value)||undefined;roomLookupRevision++;invite=code;launchKey=null;launchFailed=false;const current=++run;lock('viewer');mobileFocusPending=matchMedia('(max-width:600px)').matches;$('code').value='';const s=createLanViewer({api,interval:2500,steadyInterval:5000,onPaused:v=>{if(current===run)renderSenderPause(v);},onRecovery:v=>{if(current===run)recovery(v);},onTrack:t=>{if(current===run){$('video').srcObject=new MediaStream([t]);renderSessionGuide();viewerControls();tryViewerPlayback();}},onState:v=>{if(current===run){viewerConnected=v==='connected';if(!viewerConnected){diagnosticMetrics=null;viewerStatsAt=viewerAdvancedAt=viewerFrames=null;$('viewer-stats').textContent='최근 영상 통계 미확인';}renderViewerHealth();renderSessionGuide();say('연결 상태: '+(stateLabels[v]??v));}},onMetrics:v=>{if(current===run){diagnosticMetrics=v;const now=Date.now(),frames=v.video?.framesDecoded;viewerStatsAt=v.video&&v.route?now:null;if(Number.isFinite(frames)&&frames>=0){if(viewerFrames!==null&&frames>viewerFrames)viewerAdvancedAt=now;else if(viewerFrames!==null&&frames<viewerFrames)viewerAdvancedAt=null;viewerFrames=frames;}else{viewerFrames=viewerAdvancedAt=null;}renderViewerHealth();$('viewer-stats').textContent='영상 '+(v.video?.width??'?')+'×'+(v.video?.height??'?')+' · '+(v.video?.kbps??'?')+'kbps · RTT '+(v.route?.rttMs??'?')+'ms · '+(v.video?.fps??'?')+'fps';}},onEnd:(r,report)=>{if(current===run){lastReport=report;reset();restoreInvite(invite);$('viewer-name').value=name;say(r);viewerNotice(r+' · 아래 오류 기록을 저장하거나 이 문구를 운영 담당자에게 전달하세요.');$('rejoin-guide').hidden=false;}}});session=s;try{const joined=await s.join(code,name,selectedChannel);if(joined?.channel&&current===run){$('room-info').textContent='채널 '+joined.channel+' · '+(orgNames[joined.organization]??'')+' · '+joined.title; }if(current===run){refresh();if(!viewerConnected)say('발표자 연결 대기');}}catch(e){if(current===run){reset();restoreInvite(code);$('viewer-name').value=name;say(viewerJoinHint(e?.status));viewerNotice(viewerJoinHint(e?.status)+' · 오류 기록을 운영 담당자에게 전달하세요.');$('rejoin-guide').hidden=false;}}};
$('quality').onchange=refresh;
for(const [id,button] of [['key','host'],['code','join'],['viewer-name','join']])$(id).addEventListener('keydown',e=>{if(e.key==='Enter'&&!e.isComposing&&!e.repeat&&!$(button).disabled){e.preventDefault();$(button).click();}});
function syncFullscreen(){const full=document.fullscreenElement===$('screen');$('full').textContent=full?'전체 화면 해제':'전체 화면';$('full').setAttribute('aria-pressed',String(full));}
document.addEventListener('fullscreenchange',syncFullscreen);syncFullscreen();
$('lock-joins').onclick=()=>void command(async s=>{const locked=await s.setAdmission(!hostState.locked);say(locked?'신규 참여 잠금':'신규 참여 허용');});
$('rotate').onclick=()=>void command(async s=>{const current=run,code=await s.rotateInvite();if(current!==run||session!==s||role!=='host')return;$('invite').value=localInvite(location.origin,code);void showQr();say('새 참여 링크 발급 · 숫자 참여 코드는 유지됩니다.');});
$('qr-toggle').onclick=()=>{if(role!=='host'||!$('invite').value)return;qrVisible=!qrVisible;if(qrVisible)void showQr();else hideQr();refresh();};
$('viewer-copy-invite').onclick=async()=>{const code=readLocalInvite($('code').value.trim(),location.origin);if(!code)return;const link=/^\d{6}$/.test(code)?new URL('/share/?join='+code,location.origin).href:localInvite(location.origin,code);try{await navigator.clipboard.writeText(link);viewerNotice('참여 주소 복사 완료 · Chrome 또는 Safari 주소창에 붙여넣으세요.');}catch{$('code').value=link;$('code').focus();$('code').select();viewerNotice('선택된 참여 주소를 복사하여 Chrome 또는 Safari에서 열어 주세요.');}};
$('copy').onclick=async()=>{const current=run,link=$('invite').value;if(role!=='host'||!link)return;try{await navigator.clipboard.writeText(link);if(current===run&&role==='host')say('참여 링크 복사 완료');}catch{if(current===run&&role==='host'){$('invite').select();say('선택된 링크를 직접 복사하세요.');}}};
$('focus-view').onclick=()=>{mobileFocusPending=false;focusView(!document.body.classList.contains('lan-focus'));};
$('host-switch').onclick=async()=>{
 if($('host-switch').disabled||role!=='host'||!session)return;
 const current=run,s=session,quality=$('quality').value;let next;sourceBusy=true;refresh();
 try{
  next=await navigator.mediaDevices.getDisplayMedia(captureOptions(quality));
  if(current!==run||session!==s){next.getTracks().forEach(t=>t.stop());return;}
  await s.replaceSource(next);
  if(current===run&&session===s){$('video').srcObject=next;say(hostState?.paused?'공유 화면 변경 완료 · 송출 재개 시 표시':'공유 화면 변경 완료 · 기존 수신자 연결 확인');}
 }catch(e){next?.getTracks().forEach(t=>t.stop());if(current===run&&session===s)say(hostActionHint(e,'switch'));}
 finally{if(current===run&&session===s){sourceBusy=false;refresh();}}
};
$('host-pause').onclick=async()=>{if($('host-pause').disabled||role!=='host'||!session)return;const current=run,s=session;pauseBusy=true;refresh();try{const paused=await s.setPaused(hostState?.paused!==true);if(current===run&&session===s)say(paused?'송출 일시정지 · 기존 연결 유지':'송출 재개 · 수신 상태 확인');}catch(e){if(current===run&&session===s)say(hostActionHint(e,'control'));}finally{if(current===run&&session===s){pauseBusy=false;refresh();}}};
$('stop').onclick=()=>void stop();$('full').onclick=async()=>{try{if(document.fullscreenElement)await document.exitFullscreen();else await $('screen').requestFullscreen();}catch{if(role==='viewer'){focusView(true);say('전체 화면 미지원 · 영상 집중 모드');}else say('전체 화면 미지원');}};
$('viewer-play').onclick=()=>tryViewerPlayback();
$('video').onpause=$('video').onplaying=()=>viewerControls();
document.addEventListener('visibilitychange',()=>{if(document.visibilityState==='visible')tryViewerPlayback();});
window.addEventListener('focus',tryViewerPlayback);window.addEventListener('pageshow',tryViewerPlayback);
$('video').onloadeddata=()=>{renderSessionGuide();if(role==='viewer'&&$('video').videoWidth>0){viewerNotice();session?.markVideo?.();clearInviteAddress();viewerControls();tryViewerPlayback();if(mobileFocusPending){mobileFocusPending=false;focusView(true);}}};
$('zoom').onchange=()=>zoom($('zoom').value);
$('freeze').onclick=()=>{const v=$('video'),c=$('frozen');if(role!=='viewer'||senderPaused||!v.videoWidth||!v.srcObject)return;try{c.width=v.videoWidth;c.height=v.videoHeight;c.getContext('2d').drawImage(v,0,0);v.hidden=true;c.hidden=false;viewerControls();renderViewerHealth();}catch{clearFreeze();say('정지 화면 생성 실패');}};
$('resume').onclick=()=>{clearFreeze();viewerControls();tryViewerPlayback();};
function currentAttendance(){return role==='host'?session?.attendance?.()??null:null;}
function renderAttendance(){const active=currentAttendance(),a=active??lastAttendance;
 $('attendance-download').disabled=!a;$('attendance-previous').hidden=!(active&&lastAttendance);$('attendance-previous').disabled=!(active&&lastAttendance);
 $('attendance-summary').textContent=a?(a.endedAt===null?'공유 중':'공유 종료')+' · '+attendanceTime(a.startedAt)+' 시작 · 참여 '+a.participants.length+'개 슬롯'+(a.endedAt===null?'':' · '+attendanceTime(a.endedAt)+' 종료'):'공유 시작 후 기록합니다.';
}
function saveAttendance(a){if(!a)return;try{const url=URL.createObjectURL(new Blob([attendanceWorkbook({...a,organizationLabel:orgNames[a.organization]})],{type:'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'}));const link=make('a');link.href=url;link.download='SHARE-채널'+(a.channel??'')+'-참여기록-'+attendanceTime(a.startedAt).replace(/[^0-9]/g,'')+'.xlsx';link.click();setTimeout(()=>URL.revokeObjectURL(url),1000);$('attendance-status').textContent='엑셀 저장 요청 · 다운로드 목록을 확인하세요.';}catch{$('attendance-status').textContent='엑셀 저장 실패 · 다시 시도하세요.';}}
$('attendance-download').onclick=()=>saveAttendance(currentAttendance()??lastAttendance);
$('attendance-previous').onclick=()=>saveAttendance(lastAttendance);
function saveReport(r,previous=false){if(!r){$('report-status').textContent='저장할 결과가 없습니다.';return;}try{const url=URL.createObjectURL(new Blob([JSON.stringify(r,null,2)],{type:'application/json'}));const a=make('a');a.href=url;const kind=r.format==='SHARE_GROUP_V1'?'host':'viewer';a.download='SHARE-lan-'+kind+(previous?'-previous':'')+'.json';a.click();setTimeout(()=>URL.revokeObjectURL(url),1000);$('report-status').textContent='저장 요청 · 다운로드 목록을 확인하세요.';}catch{$('report-status').textContent='저장 실패 · 다시 시도하세요.';}}
$('viewer-failure-save').onclick=()=>saveReport(lastReport);$('report').onclick=()=>saveReport(session?.report()??lastReport);$('previous-report').onclick=()=>saveReport(previousReport,true);
let freshnessTimer=null;function startFreshness(){if(freshnessTimer!==null)return;freshnessTimer=setInterval(()=>{renderDiagnostics();renderJoinDisplay();if(role==='host'&&hostState){renderSummary(hostState.slots);renderRemaining();for(const p of $('slots').querySelectorAll('[data-metric-id]')){const x=hostState.slots.find(s=>String(s.id)===p.dataset.metricId);if(x)p.textContent=slotText(x);}}if(role==='viewer'){renderViewerHealth();if(viewerStatsAt===null||Date.now()-viewerStatsAt>6000||Date.now()<viewerStatsAt)$('viewer-stats').textContent='최근 영상 통계 미확인';}},1000);}
startFreshness();
window.addEventListener('online',renderDiagnostics);window.addEventListener('offline',renderDiagnostics);
window.addEventListener('pagehide',()=>{launchKey=null;launchPending=false;launchFailed=false;clearInterval(freshnessTimer);freshnessTimer=null;run++;void session?.stop().catch(()=>{});previousReport=lastReport=null;lastAttendance=null;reset();$('report-status').textContent='';});
window.addEventListener('pageshow',e=>{if(e.persisted){startFreshness();reset();const code=readLocalInvite(location.href,location.origin);if(code){restoreInvite(code);if(local())$('check-ready').click();}else say('페이지 복귀 · 새 공유부터 시작하세요.');}});

$('capacity-link').hidden=!(location.protocol==='http:'&&['127.0.0.1','localhost'].includes(location.hostname));

const adminPanel=$('admin-panel');$('admin-open').onclick=()=>{if(!adminPanel.open){adminPanel.showModal();}};$('admin-close').onclick=()=>adminPanel.close();$('admin-recheck').onclick=()=>{ $('environment-details').open=true;$('check-ready').click(); };
let readinessResult=null;
$('check-ready').onclick=async()=>{if(busy||webCheckState==='checking')return;const b=$('check-ready');webReady=false;webCheckState='checking';refresh();$('ready-output').textContent='점검 중';try{const r=await checkReadiness({transport:(...args)=>{if(!local())throw Error('웹 연결 시험 비활성화');return webTransport(...args);}});webReady=r.server==='ok'&&r.mode==='https'&&r.viewerReady&&r.version==='0.5.0';if(webReady){webMaxViewers=r.maxViewers;webMaxMinutes=r.maxMinutes;webPresenterAuth=r.presenterAuth;customCodeReady=r.customParticipationCode===true;if(webPresenterAuth==='pin6'){$('key').inputMode='numeric';$('key').maxLength=6;$('key').placeholder='6자리 비밀번호';$('key-help').textContent='발표자만 입력합니다. 동일 탭에서 인증이 유지됩니다.';}else{$('key').inputMode='text';$('key').maxLength=64;$('key').placeholder='발표자 인증정보';}document.querySelector('.workspace-meta').textContent='최대 '+webMaxViewers+'명 · '+(webMaxMinutes===240?'4시간':'15분')+' 공유';}webCheckState=webReady?'ready':'unavailable';refresh();void refreshChannels();readinessResult=r;const yn=x=>x?'지원':'미확인';$('ready-output').textContent='서버 '+(r.server==='ok'?'응답 정상 · V'+r.version:'응답 미확인')+' | '+(r.mode==='loopback'?'한 PC 전용':r.mode==='https'?'HTTPS 접속':'운영환경 미확인')+' | 보안 컨텍스트 '+yn(r.secure)+' | WebRTC '+yn(r.webRTC)+' | 화면 선택 '+yn(r.screenCapture)+' | QR '+yn(r.qr)+'\n'+(r.mode==='loopback'?'다른 PC/휴대전화 참여 불가: 기관 승인 HTTPS 필요.':r.mode==='https'?'HTTPS 응답 확인: 실제 장치 간 영상·망 정책은 별도 시험 필요.':'서버 실행 및 접속 주소를 확인하세요.');$('save-ready').disabled=false;}catch{webReady=false;webCheckState='unavailable';$('ready-output').textContent='접속 점검 실패 · 다시 점검하세요.';}finally{refresh();if(invite&&webReady&&!role&&!busy)void lookupRoom({automatic:true});if(invite&&!webReady){$('code-help').textContent='연결 준비가 되지 않았습니다.';viewerNotice('다시 점검하거나 카메라 앱 메뉴에서 Chrome 또는 Safari로 열어 주세요.');}}};
$('save-ready').onclick=()=>{if(!readinessResult)return;const url=URL.createObjectURL(new Blob([JSON.stringify(readinessResult,null,2)],{type:'application/json'}));const a=make('a');a.href=url;a.download='SHARE-readiness.json';a.click();setTimeout(()=>URL.revokeObjectURL(url),1000);};

if(local())$('check-ready').click();

