import {newSession,directConfig,encodeSignal,decodeSignal,gatherIce,selectedRoute} from './direct-protocol.js';
const $=id=>document.getElementById(id),say=(id,v)=>$(id).textContent=v;
let current=null,epoch=0;
function resetFrame(){$('video').hidden=false;$('frozen').hidden=true;$('frozen').width=0;$('frozen').height=0;$('freeze').disabled=true;$('resume').disabled=true;}
function end(reason='시험 종료'){
 epoch++;const r=current;current=null;
 if(r){clearTimeout(r.timer);clearInterval(r.stats);r.abort.abort();r.pc?.close();r.stream?.getTracks().forEach(t=>t.stop());}
 $('video').srcObject=null;resetFrame();$('incoming').value=$('outgoing').value='';$('exchange').hidden=true;
 $('host').disabled=!supported()||!navigator.mediaDevices?.getDisplayMedia;$('viewer').disabled=!supported();$('stop').disabled=$('apply').disabled=$('copy').disabled=$('full').disabled=true;$('incoming').disabled=true;say('status',reason);say('route','연결 경로 미확인');say('stats','실측 정보 없음');
}
const supported=()=>!!(window.isSecureContext&&window.RTCPeerConnection&&crypto?.getRandomValues);
function prepare(role){
 end();const r={role,run:++epoch,session:role==='host'?newSession():null,pc:new RTCPeerConnection(directConfig()),abort:new AbortController(),stream:null,timer:null,stats:null,busy:false,applied:false};current=r;
 $('host').disabled=$('viewer').disabled=true;$('stop').disabled=false;$('exchange').hidden=false;
 r.timer=setTimeout(()=>{if(current===r)end('연결문 교환 유효시간 종료');},300000);
 r.pc.onconnectionstatechange=()=>{
 if(current!==r)return;const state=r.pc.connectionState;
 if(state==='connected'){say('status','직접 연결 정상 · '+(role==='host'?'발표 중':'수신 중'));clearTimeout(r.timer);r.timer=setTimeout(()=>{if(current===r)end('15분 시험시간 종료');},900000);}
 else if(['failed','closed'].includes(state))end('직접 연결 실패 또는 종료 · 보안정책 확인');
 else if(state==='disconnected')say('status','연결 중단 감지 · 재연결 확인 중');
 else say('status','연결 상태: '+state);
 };
 r.pc.ontrack=e=>{if(current===r&&role==='viewer'&&e.track.kind==='video'){$('video').srcObject=new MediaStream([e.track]);e.track.onended=()=>{if(current===r)end('영상 종료');};}};
 r.stats=setInterval(async()=>{if(current!==r||r.pc.connectionState!=='connected')return;try{const route=await selectedRoute(r.pc);if(current!==r)return;if(route)say('route','직접 경로: '+route.local+' ↔ '+route.remote+' · '+route.protocol+(route.rttMs!==null?' · RTT '+route.rttMs+'ms':''));const reports=await r.pc.getStats();if(current!==r)return;for(const x of reports.values())if((x.type==='inbound-rtp'||x.type==='outbound-rtp')&&(x.kind==='video'||x.mediaType==='video'))say('stats','영상 '+(x.frameWidth??'?')+' × '+(x.frameHeight??'?')+' · '+(x.framesPerSecond??'?')+'fps');}catch{}},2500);
 return r;
}
function output(r,type){if(current!==r)return;$('outgoing').value=encodeSignal({session:r.session,type,sdp:r.pc.localDescription.sdp});$('copy').disabled=false;}
function enableInput(flag){$('incoming').disabled=!flag;$('apply').disabled=!flag;}
$('host').onclick=async()=>{
 if(!supported()||current)return;let r,stream;
 try{r=prepare('host');say('inlabel','수신자에게 받은 응답문');say('outlabel','수신자에게 전달할 제안문');say('status','시험용 화면을 선택하세요.');
 stream=await navigator.mediaDevices.getDisplayMedia({video:{width:{ideal:1280},height:{ideal:720},frameRate:{ideal:10,max:10}},audio:false});
 if(current!==r){stream.getTracks().forEach(t=>t.stop());return;}
 r.stream=stream;const track=stream.getVideoTracks()[0];if(!track)throw Error('화면 없음');track.contentHint='detail';track.onended=()=>{if(current===r)end('발표자가 화면 공유를 종료했습니다.');};
 $('video').srcObject=stream;r.pc.addTransceiver(track,{direction:'sendonly',sendEncodings:[{maxBitrate:750000}]});
 await r.pc.setLocalDescription(await r.pc.createOffer());await gatherIce(r.pc,{signal:r.abort.signal});if(current!==r)return;
 output(r,'offer');enableInput(true);say('status','제안문을 수신자에게 전달하고 응답문을 입력하세요.');
 }catch(e){if(current===r||!r)end('공유 준비 실패: '+e.message);}
};
$('viewer').onclick=()=>{if(!supported()||current)return;try{prepare('viewer');say('inlabel','발표자에게 받은 제안문');say('outlabel','발표자에게 전달할 응답문');enableInput(true);say('status','발표자의 제안문을 붙여넣고 적용하세요.');}catch(e){end('준비 실패: '+e.message);}};
$('apply').onclick=async()=>{
 const r=current;if(!r||r.busy||r.applied)return;let m;try{m=decodeSignal($('incoming').value,{type:r.role==='host'?'answer':'offer',session:r.session});}catch(e){say('status',e.message);return;}
 r.busy=true;enableInput(false);
 try{if(r.role==='viewer')r.session=m.session;await r.pc.setRemoteDescription({type:m.type,sdp:m.sdp});if(current!==r)return;r.applied=true;$('incoming').value='';
 if(r.role==='viewer'){await r.pc.setLocalDescription(await r.pc.createAnswer());await gatherIce(r.pc,{signal:r.abort.signal});if(current!==r)return;output(r,'answer');say('status','응답문을 발표자에게 전달하세요.');}
 else{if(r.pc.connectionState!=='connected')say('status','응답 적용 완료 · 직접 연결 확인 중');$('outgoing').value='';$('copy').disabled=true;}
 }catch(e){if(current===r)end('연결 협상 실패: '+e.message);}finally{r.busy=false;}
};
$('copy').onclick=async()=>{try{await navigator.clipboard.writeText($('outgoing').value);say('status','연결문 복사 완료 · 신뢰할 수 있는 상대에게만 전달하세요.');}catch{$('outgoing').select();say('status','선택된 연결문을 직접 복사하세요.');}};
$('stop').onclick=()=>end();$('video').onloadeddata=()=>{if(current){$('full').disabled=false;$('freeze').disabled=current.role!=='viewer';}};
$('freeze').onclick=()=>{const v=$('video'),c=$('frozen');if(current?.role!=='viewer'||!v.videoWidth)return;c.width=v.videoWidth;c.height=v.videoHeight;c.getContext('2d').drawImage(v,0,0);v.hidden=true;c.hidden=false;$('freeze').disabled=true;$('resume').disabled=false;};
$('resume').onclick=()=>{resetFrame();$('freeze').disabled=current?.role!=='viewer'||!$('video').videoWidth;};
$('full').onclick=async()=>{try{if(document.fullscreenElement)await document.exitFullscreen();else await $('screen').requestFullscreen();}catch{say('status','전체 화면 미지원');}};
window.addEventListener('pagehide',()=>end());end(supported()?'역할을 선택하세요.':'HTTPS 또는 localhost와 WebRTC 지원 브라우저가 필요합니다.');
