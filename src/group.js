import {createDirectGroup,GROUP_LIMIT} from './direct-group.js';
import {runBrowserSelfTest} from './browser-selftest.js';
import {captureOptions,qualityText} from './quality.js';
const $=id=>document.getElementById(id),say=v=>$('status').textContent=v;
const supported=()=>!!(isSecureContext&&window.RTCPeerConnection&&globalThis.crypto?.getRandomValues);
let group=null,generation=0,capturing=false,testing=null,lastGroupReport=null;const cards=new Map();
function refreshButtons(){const busy=!!testing||capturing;$('adaptive').disabled=busy||!!group;$('save-report').disabled=!group&&!lastGroupReport;$('quality').disabled=busy||!!group;$('quality-info').textContent=qualityText(group?.snapshot().quality??$('quality').value,3)+((group?.snapshot().quality??$('quality').value)==='detail'?' · H.264 지원 시 요청, 연결 불가 시 표준 품질로 새 시험':'');$('start').disabled=busy||!!group||!supported()||!navigator.mediaDevices?.getDisplayMedia;$('add').disabled=busy||!group||group.snapshot().count>=GROUP_LIMIT;$('stop').disabled=!group&&!capturing;$('selftest').disabled=busy||!!group||!supported();$('cancel-test').disabled=!testing;}
function make(tag,text){const el=document.createElement(tag);if(text!==undefined)el.textContent=text;return el;}
function card(s){
 const panel=make('section');panel.className='panel';const h=make('h3','수신자 슬롯 '+s.id),state=make('p','준비 중');
 const stats=make('p','품질 측정 대기');stats.className='fine slot-stats';
 const offer=make('textarea');offer.rows=3;offer.readOnly=true;offer.setAttribute('aria-label','수신자 '+s.id+'에게 전달할 제안문');
 const copy=make('button','제안문 복사');copy.className='secondary';
 const answer=make('textarea');answer.rows=3;answer.autocomplete='off';answer.spellcheck=false;answer.setAttribute('aria-label','수신자 '+s.id+' 응답문');answer.placeholder='수신자가 생성한 응답문 붙여넣기';
 const apply=make('button','응답 적용'),remove=make('button','개별 종료');remove.className='secondary';
 const actions=make('div');actions.className='actions';actions.append(apply,remove);
 panel.append(h,state,stats,offer,copy,answer,actions);$('slots').append(panel);
 const c={panel,state,stats,offer,copy,answer,apply,remove,busy:false};
 copy.onclick=async()=>{try{await navigator.clipboard.writeText(offer.value);say('제안문 복사 완료 · 승인된 내부 수단으로 전달하세요.');}catch{offer.select();say('선택된 제안문을 직접 복사하세요.');}};
 apply.onclick=async()=>{const g=group;if(!g||c.busy)return;c.busy=true;apply.disabled=true;try{await g.answer(s.id,answer.value);answer.value='';say('수신자 '+s.id+' 응답 적용 완료');}catch(e){if(g===group)say('응답 확인 필요: '+e.message);}finally{c.busy=false;if(g===group)render(g.snapshot());}};
 remove.onclick=()=>group?.remove(s.id);cards.set(s.id,c);return c;
}
const labels={'preparing':'제안문 준비 중','waiting-answer':'응답문 대기','new':'연결 준비','connecting':'연결 협상 중','connected':'연결됨','disconnected':'연결 중단'};
function render(s){
 for(const [id,c] of cards)if(!s.slots.some(x=>x.id===id)){c.offer.value=c.answer.value='';c.panel.remove();cards.delete(id);}
 for(const x of s.slots){const c=cards.get(x.id)??card(x);c.state.textContent=labels[x.state]??'연결 상태 확인 중';const m=x.metrics;c.stats.textContent='영상 상한 '+x.cap/1000+'kbps · '+(m?'실측 '+(m.video?.kbps??'?')+'kbps · RTT '+(m.rttMs??'?')+'ms · '+(m.video?.width??'?')+'×'+(m.video?.height??'?')+' · 코덱 '+(m.codec??'미확인')+' · 조정 '+x.adjustments+'회':'품질 측정 대기');if(c.offer.value!==x.offer)c.offer.value=x.offer;c.copy.disabled=!x.offer;c.answer.disabled=!x.offer||c.busy;c.apply.disabled=c.answer.disabled;if(!x.offer)c.answer.value='';}
 $('count').textContent=s.slots.filter(x=>x.state==='connected').length+'명 연결 / '+s.count+'개 슬롯 (최대 3명)';
 $('deadline').textContent=s.closed?'종료':new Date(s.deadline).toLocaleTimeString('ko-KR')+'까지';
 refreshButtons();
}
function stop(){generation++;capturing=false;const g=group;group=null;if(g){g.end();lastGroupReport=g.report();}$('preview').srcObject=null;refreshButtons();}
$('start').onclick=async()=>{if(group||capturing||testing)return;const run=++generation,quality=$('quality').value,adaptive=$('adaptive').checked;capturing=true;refreshButtons();say('비민감 시험 화면을 선택하세요.');let stream;
 try{stream=await navigator.mediaDevices.getDisplayMedia(captureOptions(quality));if(run!==generation){stream.getTracks().forEach(t=>t.stop());return;}const t=stream.getVideoTracks()[0];if(!t)throw Error('영상 없음');t.contentHint='detail';lastGroupReport=null;group=createDirectGroup({stream,quality,adaptive,onChange:render,onEnd:reason=>{if(run===generation){lastGroupReport=group?.report()??lastGroupReport;group=null;$('preview').srcObject=null;say(reason);refreshButtons();}}});$('preview').srcObject=stream;render(group.snapshot());say('수신자 슬롯을 추가하세요.');}catch(e){stream?.getTracks().forEach(t=>t.stop());if(run===generation)say('공유 준비 실패: '+e.message);}finally{if(run===generation){capturing=false;refreshButtons();}}};
$('quality').onchange=refreshButtons;
$('add').onclick=async()=>{const g=group;if(!g)return;try{await g.add();if(g===group)say('제안문을 해당 수신자에게 전달하세요.');}catch(e){if(g===group)say(e.message);}};
$('stop').onclick=()=>{stop();say('전체 공유 종료');};
$('selftest').onclick=async()=>{if(group||capturing||testing)return;const a=new AbortController();testing=a;refreshButtons();$('result').textContent='시험 시작';try{const result=await runBrowserSelfTest({count:3,signal:a.signal,onProgress:v=>$('result').textContent=v});$('result').textContent=JSON.stringify(result,null,2);}catch(e){$('result').textContent='자체시험 미통과: '+e.message;}finally{if(testing===a){testing=null;refreshButtons();}}};
$('cancel-test').onclick=()=>testing?.abort();
$('save-report').onclick=()=>{const r=group?.report()??lastGroupReport;if(!r)return;const u=URL.createObjectURL(new Blob([JSON.stringify(r,null,2)],{type:'application/json'}));const a=document.createElement('a');a.href=u;a.download='SHARE-group-test.json';a.click();setTimeout(()=>URL.revokeObjectURL(u),1000);};
const monitorTimer=setInterval(()=>{if(group)void group.sample();},3000);
window.addEventListener('pagehide',()=>{clearInterval(monitorTimer);testing?.abort();stop();});refreshButtons();
