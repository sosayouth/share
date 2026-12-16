import {checkReadiness} from './readiness.js';
const $=id=>document.getElementById(id);
async function run(){
 const button=$('connection-retry');button.disabled=true;$('connection-result').textContent='점검 중';$('connection-items').replaceChildren();
 try{
  const r=await checkReadiness();
  const add=(name,ok)=>{const li=document.createElement('li');li.textContent=name+' : '+(ok?'확인':'미확인');$('connection-items').append(li);};
  add('SHARE 서버 응답',r.server==='ok');add('보안 연결',r.secure);add('영상 연결 기능(WebRTC)',r.webRTC);
  $('connection-result').textContent=r.mode==='loopback'?'한 PC 시험 모드 · 다른 기기는 접속할 수 없습니다.':r.mode==='https'&&r.viewerReady?'기관망 접속 사전점검 통과 · 실제 영상은 별도 확인':'접속 환경 미확인 · 전산 담당자에게 문의하세요.';
 }catch{$('connection-result').textContent='접속 점검 실패 · 다시 점검하세요.';}finally{button.disabled=false;}
}
$('connection-retry').onclick=run;void run();
