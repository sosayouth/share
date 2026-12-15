import {reviewPair} from './trial-review.js';
const $=id=>document.getElementById(id);
const labels={'invalid-reports':'보고서 형식 또는 역할 확인 필요','different-trials':'서로 다른 시험 기록','insufficient-evidence':'연속 60초 수신 증빙 부족','operator-confirmation-needed':'기록 일치 · 실제 별도 기기 확인 필요','operator-confirmed-evidence':'담당자 확인 및 기록 일치 · 독립 검증 또는 운영 승인 아님'};
const revisions={host:0,viewer:0};
function changed(){ $('operator').checked=false;$('review-result').textContent='입력 변경 · 담당자 확인 후 다시 대조하세요.';}
async function load(role){const input=$(role+'-file'),file=input.files?.[0],rev=++revisions[role];if(!file)return;$(role+'-report').value='';changed();try{if(file.size>16000)throw Error('size');const raw=await file.text();if(rev!==revisions[role])return;const r=JSON.parse(raw);if(raw.length>16000||r?.format!=='SHARE_SYNTHETIC_TRIAL_V2'||r.evidence?.role!==role)throw Error('format');$(role+'-report').value=raw;changed();}catch{if(rev===revisions[role])$('review-result').textContent='파일 크기 또는 보고서 역할·형식을 확인하세요.';}finally{if(rev===revisions[role])input.value='';}}
for(const role of ['host','viewer'])$(role+'-file').onchange=()=>void load(role);
function parse(id){const raw=$(id).value;if(raw.length>16000)throw Error('size');return JSON.parse(raw);}
$('review').onclick=()=>{try{const r=reviewPair(parse('host-report'),parse('viewer-report'),$('operator').checked);$('review-result').textContent=labels[r.status]+'\n'+JSON.stringify(r,null,2);}catch{$('review-result').textContent='보고서 JSON을 확인하세요.';}};
$('reset').onclick=()=>{for(const role of ['host','viewer']){revisions[role]++;$(role+'-file').value='';} $('host-report').value=$('viewer-report').value='';$('operator').checked=false;$('review-result').textContent='대조 전';};
for(const role of ['host','viewer'])$(role+'-report').addEventListener('input',()=>{revisions[role]++;$(role+'-file').value='';changed();});
$('operator').addEventListener('input',()=>{$('review-result').textContent='담당자 확인 변경 · 다시 대조하세요.';});
window.addEventListener('pagehide',()=>$('reset').click());
