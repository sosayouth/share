import {makeControlClient,controlInvite,readControlInvite} from './control-client.js';
const $=id=>document.getElementById(id),say=(id,msg)=>{$(id).textContent=msg;};
let api=null,host='',viewer='',busy=false,online=false;
const initial=readControlInvite(location.href,location.origin);
if(initial){$('code').value=initial;try{history.replaceState(null,'',location.pathname);}catch{}}
function update(){
 const disable=(ids,flag)=>ids.forEach(id=>$(id).disabled=flag);
 disable(['secret','viewers','minutes','create'],busy||!online||!!host);
 disable(['code','join'],busy||!online||!!viewer);
 disable(['hstart','hstop','close'],busy||!online||!host);
 disable(['vstart','vstop','leave'],busy||!online||!viewer);
 $('copy').disabled=!host||busy;$('open').hidden=!host;
}
function clearHost(){host='';$('invite').value='';$('open').removeAttribute('href');}
function clearViewer(){viewer='';}
function display(d){
 for(const [id,k] of [['capacity','viewers'],['connected','connected'],['active','active'],['pending','pending'],['manual','manual']])say(id,Number.isFinite(d[k])?String(d[k]):'—');
 say('reserved',Number.isFinite(d.reservedBytes)?(d.reservedBytes/1e9).toFixed(2)+' GB':'—');
 say('hold',d.hold?'신규 영상 작업 차단 · 종료 확인 필요':'모의 운영상태 정상 · 실제 영상 비활성');
}
function resetDisplay(){for(const k of ['capacity','connected','active','pending','manual','reserved'])say(k,'—');say('hold','공유방 생성 후 확인 가능');}
async function refresh(){const token=host||viewer;if(!token){resetDisplay();return;}try{const d=await api.request('media-status',{},token);display(d);}catch(e){if([403,410].includes(e.status)){if(token===host)clearHost();if(token===viewer)clearViewer();}say('hold','상태 확인 실패: '+e.message);}}
async function run(id,fn){if(busy||!online)return;busy=true;update();try{await fn();await refresh();}catch(e){say(id,'요청 실패: '+e.message);}finally{busy=false;update();}}
async function check(){if(busy)return;busy=true;update();try{api=makeControlClient({base:location.origin+'/'});const d=await api.health();online=true;say('health','연결 정상 · '+d.version+' · 실제 영상 비활성');}catch(e){online=false;say('health','로컬 통합시험 서버가 필요합니다. 공개 홈페이지에서는 실행할 수 없습니다.');}finally{busy=false;update();}}
$('check').onclick=check;
$('create').onclick=()=>run('host',async()=>{const secret=$('secret').value;$('secret').value='';const d=await api.request('create',{secret,viewers:$('viewers').valueAsNumber,minutes:$('minutes').valueAsNumber,mbps:1});host=d.token;const link=controlInvite(location.origin,d.code);$('invite').value=link;$('open').href=link;say('host','시험 공유방 생성 · 모의 송출 시작 가능');});
$('join').onclick=()=>run('viewer',async()=>{const code=readControlInvite($('code').value,location.origin);if(!code)throw Error('시험 참여 코드를 확인하세요.');const d=await api.request('join',{code});viewer=d.token;say('viewer','시험 공유방 참여 · 모의 수신 대기');});
for(const [id,role,op,msg] of [['hstart','host','media-start','모의 송출 시작'],['hstop','host','media-stop','모의 송출 종료 요청'],['vstart','viewer','media-start','모의 수신 시작'],['vstop','viewer','media-stop','모의 수신 종료 요청']])$(id).onclick=()=>run(role,async()=>{await api.request(op,{},role==='host'?host:viewer);say(role,msg+' · 실제 영상 없음');});
$('close').onclick=()=>run('host',async()=>{await api.request('close',{},host);clearHost();clearViewer();say('host','공유방 종료 · 모의 자원 정리 대기');say('viewer','공유방 종료');});
$('leave').onclick=()=>run('viewer',async()=>{await api.request('leave',{},viewer);clearViewer();say('viewer','나가기 완료');});
$('copy').onclick=async()=>{try{await navigator.clipboard.writeText($('invite').value);say('host','시험 참여 링크 복사 완료');}catch{$('invite').select();say('host','선택된 링크를 직접 복사하세요.');}};
let lastHeartbeat=0;
setInterval(async()=>{if(busy||!online||(!host&&!viewer))return;busy=true;update();try{if(Date.now()-lastHeartbeat>=30000){for(const [role,token] of [['host',host],['viewer',viewer]])if(token)try{await api.request('heartbeat',{},token);}catch(e){say(role,'활동 확인 실패: '+e.message);if([403,410].includes(e.status)){if(role==='host')clearHost();else clearViewer();}}lastHeartbeat=Date.now();}await refresh();}finally{busy=false;update();}},5000);
update();check();
