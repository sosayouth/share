import {WEB_CONFIG} from './web-config.js?v=25r1';
import {createWebTransport} from './web-transport.js?v=25r1';
import {checkReadiness} from './readiness.js?v=25r1';
const $=id=>document.getElementById(id);
async function run(){
 const button=$('connection-retry');button.disabled=true;$('connection-result').textContent='점검 중';$('connection-items').replaceChildren();
 try{
  let transport=null;try{if(location.origin==='https://sosayouth.github.io'&&location.pathname==='/share/pilot/connection-check.html')transport=createWebTransport(WEB_CONFIG);}catch{}const r=await checkReadiness({transport:(...args)=>{if(!transport)throw Error('웹 시험 비활성');return transport(...args);}});
  const add=(name,ok)=>{const li=document.createElement('li');li.textContent=name+' : '+(ok?'확인':'미확인');$('connection-items').append(li);};
  add('SHARE 서버 응답',r.server==='ok');add('보안 연결',r.secure);add('영상 연결 기능(WebRTC)',r.webRTC);add('발표 화면 선택(발표자 전용)',r.screenCapture);
  $('connection-result').textContent=r.mode==='loopback'?'한 PC 시험 모드 · 다른 기기는 접속할 수 없습니다.':r.mode==='https'&&r.viewerReady?'HTTPS 신호 서버 사전점검 통과 · 실제 영상은 별도 확인':!WEB_CONFIG.enabled?'미리보기 전용 · 실제 송출·참여 비활성':!r.secure?'보안 연결 미확인 · 인증서 경고를 무시하지 마세요.':!r.webRTC?'영상 연결 기능 미확인 · 지원되는 브라우저에서 다시 점검하세요.':'웹 신호 서버 미확인 또는 비활성 · 운영시간 및 기관 네트워크를 담당자에게 확인하세요.';
 }catch{$('connection-result').textContent='접속 점검 실패 · 다시 점검하세요.';}finally{button.disabled=false;}
}
$('connection-retry').onclick=run;void run();
