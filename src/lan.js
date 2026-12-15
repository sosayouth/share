import {makeLanApi,localInvite,readLocalInvite,createLanHost,createLanViewer} from './lan-client.js';
import {captureOptions} from './quality.js';
const $=id=>document.getElementById(id),say=v=>$('status').textContent=v;
let session=null,run=0,busy=false;
const secure=()=>isSecureContext&&!!window.RTCPeerConnection;
const local=()=>location.protocol==='https:'||['127.0.0.1','localhost'].includes(location.hostname);
function reset(){busy=false;session=null;$('video').srcObject=null;$('invite').value='';$('key').value='';$('code').value='';$('count').textContent='0명';$('host').disabled=!secure()||!local()||!navigator.mediaDevices?.getDisplayMedia;$('join').disabled=!secure()||!local();$('stop').disabled=$('copy').disabled=true;$('quality').disabled=false;}
function lock(){busy=true;$('host').disabled=$('join').disabled=$('quality').disabled=true;$('stop').disabled=false;}
const api=makeLanApi();
async function stop(){if($('stop').disabled)return;const current=++run;$('stop').disabled=true;const s=session;session=null;await s?.stop();if(current===run){reset();say('종료');}}
const invite=readLocalInvite(location.href,location.origin);reset();if(invite){$('code').value=invite;try{history.replaceState(null,'',location.pathname);}catch{}}
$('host').onclick=async()=>{if(busy)return;const key=$('key').value,quality=$('quality').value;if(!/^[a-f0-9]{64}$/.test(key)){say('발표자 전용 키를 확인하세요.');return;}const current=++run;lock();$('key').value='';let stream;
 try{stream=await navigator.mediaDevices.getDisplayMedia(captureOptions(quality));if(current!==run){stream.getTracks().forEach(t=>t.stop());return;}const t=stream.getVideoTracks()[0];if(t)t.contentHint='detail';$('video').srcObject=stream;const s=createLanHost({api,stream,quality,onState:v=>{if(current===run)$('count').textContent=v.slots.filter(x=>x.state==='connected').length+'명 / '+v.count+'개 슬롯';},onEnd:r=>{if(current===run){reset();say(r);}}});session=s;const d=await s.start(key);if(current!==run)return;$('invite').value=localInvite(location.origin,d.code);$('copy').disabled=false;say('참여 링크를 수신자에게 전달하세요.');}catch(e){stream?.getTracks().forEach(t=>t.stop());if(current===run){reset();say('공유 준비 실패: '+e.message);}}};
$('join').onclick=async()=>{if(busy)return;const code=readLocalInvite($('code').value.trim(),location.origin);if(!code){say('참여 링크를 확인하세요.');return;}const current=++run;lock();$('code').value='';const s=createLanViewer({api,onTrack:t=>{if(current===run)$('video').srcObject=new MediaStream([t]);},onState:v=>{if(current===run)say('연결 상태: '+v);},onEnd:r=>{if(current===run){reset();say(r);}}});session=s;try{await s.join(code);if(current===run)say('발표자 연결 대기');}catch(e){if(current===run){reset();say('참여 실패: '+e.message);}}};
$('copy').onclick=async()=>{try{await navigator.clipboard.writeText($('invite').value);say('참여 링크 복사 완료');}catch{$('invite').select();say('선택된 링크를 직접 복사하세요.');}};
$('stop').onclick=()=>void stop();$('full').onclick=async()=>{try{if(document.fullscreenElement)await document.exitFullscreen();else await $('screen').requestFullscreen();}catch{say('전체 화면 미지원');}};
window.addEventListener('pagehide',()=>{run++;void session?.stop();});
