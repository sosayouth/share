import {SIGNAL_CONFIG} from './auto-config.js';
import {makeSignalClient} from './signal-client.js';
import {createAutoSession,inviteLink,parseInvite} from './auto-session.js';
const $=id=>document.getElementById(id),say=s=>$('status').textContent=s;
const initial=parseInvite(location.href,location.href);if(initial){$('code').value=initial;try{history.replaceState(null,'',location.pathname);}catch{}}
if(SIGNAL_CONFIG.enabled&&window.isSecureContext&&window.RTCPeerConnection){
 let session=null,working=false,generation=0;
 const reset=()=>{$('host').disabled=!navigator.mediaDevices?.getDisplayMedia;$('join').disabled=false;$('secret').disabled=$('code').disabled=false;$('stop').disabled=$('copy').disabled=true;$('invite').value='';$('video').srcObject=null;};
 try{const api=makeSignalClient(SIGNAL_CONFIG);session=createAutoSession({api,onState:say,onTrack:t=>{$('video').srcObject=new MediaStream([t]);},onEnd:s=>{say(s);$('video').srcObject=null;$('invite').value='';$('copy').disabled=true;}});
 const lock=()=>{working=true;$('host').disabled=$('join').disabled=$('secret').disabled=$('code').disabled=true;$('stop').disabled=false;};
 const stop=async()=>{generation++;working=true;await session.end();working=false;reset();};
 $('host').onclick=async()=>{if(working)return;const secret=$('secret').value;if(secret.length<32){say('시험용 발표자 키 확인');return;}const run=++generation;lock();$('secret').value='';try{const stream=await navigator.mediaDevices.getDisplayMedia({video:{width:{ideal:1280},height:{ideal:720},frameRate:{ideal:10,max:10}},audio:false});if(run!==generation){stream.getTracks().forEach(t=>t.stop());return;}$('video').srcObject=stream;const d=await session.host(secret,stream);if(run!==generation)return;$('invite').value=inviteLink(location.href,d.code);$('copy').disabled=false;}catch(e){if(run===generation){say(e.message);await stop();}}};
 $('join').onclick=async()=>{if(working)return;const code=parseInvite($('code').value,location.href);if(!code){say('참여코드 오류');return;}const run=++generation;lock();try{await session.viewer(code);}catch(e){if(run===generation){say(e.message);await stop();}}};
 $('copy').onclick=async()=>{try{await navigator.clipboard.writeText($('invite').value);say('참여 링크 복사');}catch{$('invite').select();}};
 $('stop').onclick=()=>void stop();window.addEventListener('pagehide',()=>void session.end());reset();
 $('notice').textContent='1:1 직접 연결 시험 · 비민감 시험용 화면만 사용하세요.';say('역할 선택');
 }catch{say('서버 설정 오류 · 자동 연결 비활성');}
}
