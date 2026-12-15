import {runCapacityTrial} from './capacity-trial.js';
const $=id=>document.getElementById(id);let active=null,results=[];
function controls(){for(const n of [5,10,20])$('run-'+n).disabled=!!active||!isSecureContext||!window.RTCPeerConnection;$('cancel').disabled=!active;$('save').disabled=!results.length;}
async function run(n){if(active)return;const a=new AbortController();active=a;controls();$('progress').textContent='합성 영상 시험 준비';try{const r=await runCapacityTrial({count:n,signal:a.signal,onProgress:v=>$('progress').textContent=v});results=results.filter(x=>x.count!==n);results.push(r);$('result').textContent=JSON.stringify(results,null,2);$('progress').textContent=r.result==='passed'?'합성 시험 통과':'합성 시험 기준 미충족';}catch(e){$('progress').textContent='시험 중단: '+e.message;}finally{if(active===a)active=null;controls();}}
for(const n of [5,10,20])$('run-'+n).onclick=()=>void run(n);
$('cancel').onclick=()=>active?.abort();
$('save').onclick=()=>{const u=URL.createObjectURL(new Blob([JSON.stringify(results,null,2)],{type:'application/json'}));const a=document.createElement('a');a.href=u;a.download='SHARE-capacity-test.json';a.click();setTimeout(()=>URL.revokeObjectURL(u),1000);};
window.addEventListener('pagehide',()=>active?.abort());controls();
