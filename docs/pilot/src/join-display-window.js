import {validateQrInvite,qrInviteV2,qrMatrix,drawQr} from './invite-qr.js?v=36';
const $=id=>document.getElementById(id),openerRef=window.opener;
let lease=0,deadline=0,rev=0,qrLink=null,qrFailed=false;
function clear(){rev++;qrLink=null;qrFailed=false;$('projector-url').textContent='';const c=$('projector-qr');c.width=c.height=0;c.hidden=true;$('projector-content').hidden=true;}
function invalidate(){clear();lease=deadline=0;$('projector-state').textContent='참여 안내 종료 또는 연결 미확인';$('projector-count').textContent='';$('projector-code').textContent='';$('projector-note').textContent='발표자에게 최신 안내를 요청하세요.';}
function active(){return Date.now()<lease&&Date.now()<deadline&&!openerRef?.closed;}
window.addEventListener('message',e=>{
 if(e.origin!==location.origin||!openerRef||e.source!==openerRef||e.data?.type!=='SHARE_JOIN_DISPLAY_V1')return;
 const d=e.data;
 if(d.closed){invalidate();window.close();return;}
 if(!Number.isFinite(d.deadline)||d.deadline<=Date.now()){invalidate();return;}
 lease=Date.now()+6000;deadline=d.deadline;
 $('projector-state').textContent=typeof d.status==='string'?d.status:'참여 안내 확인 중';
 $('projector-note').textContent=['127.0.0.1','localhost'].includes(location.hostname)?'한 PC 전용 시험 · 다른 기기는 접속할 수 없습니다.':'승인된 기관 네트워크에서만 참여하세요.';
 const max=[3,30].includes(d.maxViewers)?d.maxViewers:3;
 $('projector-count').textContent=Number.isInteger(d.count)&&d.count>=0&&d.count<=max?d.count+'명 연결 · 최대 '+max+'명':'연결 인원 확인 중';$('projector-code').textContent=d.link&&/^\d{6}$/.test(d.participationCode??'')?d.participationCode:'';
 if(!d.link||!['url','qr','both'].includes(d.mode)){clear();return;}
 let link;try{link=validateQrInvite(d.link,location.origin);}catch{clear();return;}
 const wantQr=d.mode!=='url',wantUrl=d.mode!=='qr';
 $('projector-content').hidden=false;$('projector-url-wrap').hidden=!wantUrl;$('projector-url').textContent=wantUrl?link:'';$('projector-qr-wrap').hidden=!wantQr;
 const c=$('projector-qr');
 if(!wantQr){rev++;qrLink=null;qrFailed=false;c.width=c.height=0;c.hidden=true;return;}
 if(qrLink===link){if(qrFailed)$('projector-state').textContent='QR 준비 불가 · 발표자에게 주소 표시를 요청하세요.';return;}
 qrLink=link;qrFailed=false;const current=++rev;c.width=c.height=0;c.hidden=true;
 void import('../vendor/qrcode.mjs').then(m=>{if(current!==rev||!active())return;drawQr(c,qrMatrix(m.default,qrInviteV2(link,location.origin,d.participationCode),location.origin));c.hidden=false;}).catch(()=>{if(current===rev){qrFailed=true;$('projector-state').textContent='QR 준비 불가 · 발표자에게 주소 표시를 요청하세요.';}});
});
setInterval(()=>{if(!active())invalidate();},1000);
document.addEventListener('visibilitychange',()=>{if(!active())invalidate();});
window.addEventListener('pagehide',invalidate);
$('projector-close').onclick=()=>{invalidate();window.close();};
$('projector-full').onclick=async()=>{try{if(document.fullscreenElement)await document.exitFullscreen();else await document.documentElement.requestFullscreen();}catch{$('projector-note').textContent='전체 화면 미지원 · 창 최대화 기능을 사용하세요.';}};
document.addEventListener('fullscreenchange',()=>{$('projector-full').textContent=document.fullscreenElement?'전체 화면 해제':'전체 화면';});
