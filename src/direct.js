import {newSession,directConfig,encodeSignal,decodeSignal,gatherIce,selectedRoute} from './direct-protocol.js';
import {createTrial,videoSample,trialText} from './field-diagnostics.js';
import {captureOptions,sendOptions,qualityText,setCaptureHint,preferDetailResolution} from './quality.js';
const $=id=>document.getElementById(id),say=(id,v)=>$(id).textContent=v;
let current=null,epoch=0,lastReport=null;
function setZoom(value='fit'){const allowed=['fit','125','150','200'];const z=allowed.includes(value)?value:'fit';$('zoom').value=z;$('screen').classList.remove('zoom-125','zoom-150','zoom-200');if(z!=='fit')$('screen').classList.add('zoom-'+z);if(z==='fit'){$('screen').scrollLeft=0;$('screen').scrollTop=0;}}
function resetFrame(){$('video').hidden=false;$('frozen').hidden=true;$('frozen').width=0;$('frozen').height=0;$('freeze').disabled=true;$('resume').disabled=true;}
function end(reason='시험 종료',code='user-stop'){
 epoch++;const r=current;current=null;
 if(r){lastReport=r.trial.finish(code);$('report').disabled=false;clearTimeout(r.timer);clearInterval(r.stats);r.abort.abort();r.pc?.close();r.stream?.getTracks().forEach(t=>t.stop());}
 $('video').srcObject=null;resetFrame();setZoom();$('zoom').disabled=true;$('quality').disabled=false;$('incoming').value=$('outgoing').value='';$('exchange').hidden=true;
 $('host').disabled=!supported()||!navigator.mediaDevices?.getDisplayMedia;$('viewer').disabled=!supported();$('stop').disabled=$('apply').disabled=$('copy').disabled=$('full').disabled=true;$('incoming').disabled=true;say('status',reason);say('route','연결 경로 미확인');say('stats','실측 정보 없음');
}
const supported=()=>!!(window.isSecureContext&&window.RTCPeerConnection&&crypto?.getRandomValues);
function prepare(role){
 end();const r={role,run:++epoch,session:role==='host'?newSession():null,pc:new RTCPeerConnection(directConfig()),abort:new AbortController(),stream:null,timer:null,stats:null,busy:false,applied:false,trial:createTrial(role),sampleBusy:false,previousSample:null,connectedOnce:false};current=r;lastReport=null;$('quality').disabled=true;$('report').disabled=false;
 $('host').disabled=$('viewer').disabled=true;$('stop').disabled=false;$('exchange').hidden=false;
 r.timer=setTimeout(()=>{if(current===r)end('연결문 교환 유효시간 종료','negotiation-timeout');},300000);
 r.pc.onconnectionstatechange=()=>{
 if(current!==r)return;const state=r.pc.connectionState;r.trial.state(state);
 if(state==='connected'){say('status','직접 연결 정상 · '+(role==='host'?'발표 중':'수신 중'));if(!r.connectedOnce){r.connectedOnce=true;clearTimeout(r.timer);r.timer=setTimeout(()=>{if(current===r)end('15분 시험시간 종료','test-timeout');},900000);}}
 else if(['failed','closed'].includes(state))end('직접 연결 실패 또는 종료 · 보안정책 확인','connection-failed');
 else if(state==='disconnected')say('status','연결 중단 감지 · 재연결 확인 중');
 else say('status','연결 상태: '+state);
 };
 r.pc.ontrack=e=>{if(current===r&&role==='viewer'&&e.track.kind==='video'){$('video').srcObject=new MediaStream([e.track]);e.track.onended=()=>{if(current===r)end('영상 종료','video-ended');};}};
 r.stats=setInterval(async()=>{if(current!==r||r.pc.connectionState!=='connected'||r.sampleBusy)return;r.sampleBusy=true;try{const route=await selectedRoute(r.pc);if(current!==r)return;if(route?.local==='relay'||route?.remote==='relay'){end('직접 연결 시험에서 중계 경로 차단','relay-blocked');return;}const reports=await r.pc.getStats();if(current!==r)return;const {sample,next}=videoSample(reports,r.role,r.previousSample);r.previousSample=next;r.trial.sample(route,sample);if(r.role==='viewer'&&sample?.framesDecoded>0)r.trial.markVideo();if(route)say('route','직접 경로: '+route.local+' ↔ '+route.remote+' · '+route.protocol+(route.rttMs!==null?' · RTT '+route.rttMs+'ms':''));if(sample)say('stats','영상 '+(sample.width??'?')+' × '+(sample.height??'?')+' · '+(sample.fps??'?')+'fps · '+(sample.kbps??'?')+'kbps');}catch{}finally{r.sampleBusy=false;}},2500);
 return r;
}
function output(r,type){if(current!==r)return;$('outgoing').value=encodeSignal({session:r.session,type,sdp:r.pc.localDescription.sdp});$('copy').disabled=false;}
function enableInput(flag){$('incoming').disabled=!flag;$('apply').disabled=!flag;}
$('host').onclick=async()=>{
 if(!supported()||current)return;let r,stream;
 try{const quality=$('quality').value;r=prepare('host');say('inlabel','수신자에게 받은 응답문');say('outlabel','수신자에게 전달할 제안문');say('status','시험용 화면을 선택하세요.');
 stream=await navigator.mediaDevices.getDisplayMedia(captureOptions(quality));
 if(current!==r){stream.getTracks().forEach(t=>t.stop());return;}
 r.stream=stream;const track=stream.getVideoTracks()[0];if(!track)throw Error('화면 없음');setCaptureHint(track,quality);track.onended=()=>{if(current===r)end('발표자가 화면 공유를 종료했습니다.','screen-ended');};
 $('video').srcObject=stream;r.sender=r.pc.addTransceiver(track,sendOptions(quality)).sender;r.quality=quality;
 await r.pc.setLocalDescription(await r.pc.createOffer());await gatherIce(r.pc,{signal:r.abort.signal});if(current!==r)return;
 output(r,'offer');enableInput(true);say('status','제안문을 수신자에게 전달하고 응답문을 입력하세요.');
 }catch(e){if(current===r||!r)end('공유 준비 실패: '+e.message,'setup-failed');}
};
$('viewer').onclick=()=>{if(!supported()||current)return;try{prepare('viewer');say('inlabel','발표자에게 받은 제안문');say('outlabel','발표자에게 전달할 응답문');enableInput(true);say('status','발표자의 제안문을 붙여넣고 적용하세요.');}catch(e){end('준비 실패: '+e.message,'setup-failed');}};
$('apply').onclick=async()=>{
 const r=current;if(!r||r.busy||r.applied)return;let m;try{m=decodeSignal($('incoming').value,{type:r.role==='host'?'answer':'offer',session:r.session});}catch(e){say('status',e.message);return;}
 r.busy=true;enableInput(false);
 try{if(r.role==='viewer')r.session=m.session;await r.pc.setRemoteDescription({type:m.type,sdp:m.sdp});if(current!==r)return;if(r.role==='host'){await preferDetailResolution(r.sender,r.quality);if(current!==r)return;}r.applied=true;$('incoming').value='';
 if(r.role==='viewer'){await r.pc.setLocalDescription(await r.pc.createAnswer());await gatherIce(r.pc,{signal:r.abort.signal});if(current!==r)return;output(r,'answer');say('status','응답문을 발표자에게 전달하세요.');}
 else{if(r.pc.connectionState!=='connected')say('status','응답 적용 완료 · 직접 연결 확인 중');$('outgoing').value='';$('copy').disabled=true;}
 }catch(e){if(current===r)end('연결 협상 실패: '+e.message,'negotiation-failed');}finally{r.busy=false;}
};
$('copy').onclick=async()=>{try{await navigator.clipboard.writeText($('outgoing').value);say('status','연결문 복사 완료 · 신뢰할 수 있는 상대에게만 전달하세요.');}catch{$('outgoing').select();say('status','선택된 연결문을 직접 복사하세요.');}};
$('stop').onclick=()=>end();$('video').onloadeddata=()=>{if(current){if(current.role==='viewer'&&$('video').videoWidth>0)current.trial.markVideo();$('full').disabled=false;$('freeze').disabled=current.role!=='viewer';$('zoom').disabled=current.role!=='viewer';}};
$('freeze').onclick=()=>{const v=$('video'),c=$('frozen');if(current?.role!=='viewer'||!v.videoWidth)return;c.width=v.videoWidth;c.height=v.videoHeight;c.getContext('2d').drawImage(v,0,0);v.hidden=true;c.hidden=false;$('freeze').disabled=true;$('resume').disabled=false;};
$('resume').onclick=()=>{resetFrame();$('freeze').disabled=current?.role!=='viewer'||!$('video').videoWidth;};
$('full').onclick=async()=>{try{if(document.fullscreenElement)await document.exitFullscreen();else await $('screen').requestFullscreen();}catch{say('status','전체 화면 미지원');}};
$('quality').onchange=()=>{$('quality-info').textContent=qualityText($('quality').value);};$('quality').onchange();$('zoom').onchange=()=>setZoom($('zoom').value);
$('report').onclick=()=>{const record=current?.trial.snapshot()??lastReport;if(!record)return;const url=URL.createObjectURL(new Blob([trialText(record)],{type:'application/json'}));const a=document.createElement('a');a.href=url;a.download='SHARE-field-test.json';a.click();setTimeout(()=>URL.revokeObjectURL(url),1000);};
window.addEventListener('pagehide',()=>end('페이지 종료','page-exit'));end(supported()?'역할을 선택하세요.':'HTTPS 또는 localhost와 WebRTC 지원 브라우저가 필요합니다.');
