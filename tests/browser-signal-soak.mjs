import assert from 'node:assert/strict';import {spawn} from 'node:child_process';import {once} from 'node:events';import {mkdir,writeFile} from 'node:fs/promises';import {randomBytes} from 'node:crypto';import {makeSyntheticLanServer} from '../server/lan.js';
const count=Number(process.env.SHARE_TEST_COUNT??10);assert.ok([10,20].includes(count));const profile=process.env.SHARE_SOAK_PROFILE??'standard';assert.ok(['standard','detail'].includes(profile));assert.ok(profile==='standard'||count===20);const holdMs=profile==='detail'?300000:count===20?120000:60000;
const origin='http://127.0.0.1:18792',key=randomBytes(32).toString('hex'),s=makeSyntheticLanServer({origin,hostKey:key,limit:count});s.listen(18792,'127.0.0.1');await once(s,'listening');
const driver=spawn('chromedriver',['--port=9515','--allowed-ips=127.0.0.1'],{stdio:'ignore'});let session,stage='driver-readiness',result={result:'error',reason:'No result'};const sleep=ms=>new Promise(r=>setTimeout(r,ms));
async function wd(method,path,data,timeoutMs=20000){const r=await fetch('http://127.0.0.1:9515'+path,{method,headers:{'Content-Type':'application/json'},...(data===undefined?{}:{body:JSON.stringify(data)}),signal:AbortSignal.timeout(timeoutMs)});const j=await r.json();if(!r.ok||j.value?.error)throw Error('WebDriver '+(j.value?.error??r.status));return j.value;}
try{
 let ready=false;const readyDeadline=Date.now()+10000;while(Date.now()<readyDeadline){try{const status=await wd('GET','/status',undefined,1000);if(status?.ready===true){ready=true;break;}}catch{}await sleep(250);}assert.ok(ready,'ChromeDriver readiness timeout');
 stage='browser-session';const x=await wd('POST','/session',{capabilities:{alwaysMatch:{browserName:'chrome','goog:chromeOptions':{args:['--headless=new','--disable-dev-shm-usage','--mute-audio']}}}},60000);session=x.sessionId;assert.ok(session,'Missing browser session');
 const exec=script=>wd('POST','/session/'+session+'/execute/sync',{script,args:[]});
 stage='navigate';await wd('POST','/session/'+session+'/url',{url:origin+'/tests/signal-soak.html'});
 const until=async(fn,ms)=>{const t=Date.now();while(Date.now()-t<ms){const v=await fn();if(v)return v;await sleep(250);}throw Error('Soak check timeout');};
 await until(()=>exec("return typeof window.runSignalSoak==='function'"),5000);
 stage='measurement';await exec("void window.runSignalSoak("+JSON.stringify({key,count,holdMs,profile})+");return true");
 const raw=await until(()=>exec("const t=document.getElementById('result').textContent;return t.startsWith('{')?t:null"),profile==='detail'?450000:count===20?250000:180000);
 result=JSON.parse(raw);stage='quality-gate';console.log('SHARE_SIGNAL_SOAK_RESULT '+JSON.stringify(result));assert.equal(result.count,count);assert.equal(result.profile,profile);assert.equal(result.evidenceMatched,true);if(count===10&&profile==='standard'){assert.equal(result.recovery?.exercised,true);assert.equal(result.recovery?.passed,true);}assert.ok(result.holdMs>=holdMs&&result.rejoin&&result.allEnded);
 if(profile==='detail'&&Array.isArray(result.receivers)&&Number.isFinite(result.holdMs)){
  const misses=result.receivers.filter(r=>r.fullResolutionSamples<Math.ceil(r.samples*.9)||r.frames/(result.holdMs/1000)<8).map(r=>({slot:r.slot,fps:Number((r.frames/(result.holdMs/1000)).toFixed(2)),fullResolutionSamples:r.fullResolutionSamples,samples:r.samples}));
  console.log('SHARE_DETAIL_QUALITY '+JSON.stringify({targetFps:8,minFps:Number((Math.min(...result.receivers.map(r=>r.frames))/(result.holdMs/1000)).toFixed(2)),failedSlots:misses}));
  console.log('SHARE_MEDIA_DIAGNOSTICS '+JSON.stringify(result.mediaDiagnostics??null));
  assert.ok(result.codecPreferences?.length===count&&result.codecPreferences.every(x=>x.preference==='h264-requested'),'H264 preference missing');
  assert.ok(result.receivers.length===count&&result.receivers.every(r=>r.codec==='H264'&&r.h264Samples===r.samples),'Negotiated H264 evidence missing');
  assert.equal(result.qualityTarget,true,'1080p sustained quality target not met: '+JSON.stringify(misses));
  assert.equal(misses.length,0,'Per-receiver evidence does not meet the detail quality target');
 }
 assert.equal(result.result,'passed','Transport or recovery gate failed');
}catch(e){if(result.result==='error')result={result:'error',stage,reason:e?.name==='TimeoutError'?'timeout':'test-failed'};console.error('SHARE_SOAK_FAILURE_STAGE '+JSON.stringify({stage,errorType:e?.name==='TimeoutError'?'timeout':'test-failed'}));throw e;
}finally{
 await mkdir(new URL('../dist/',import.meta.url),{recursive:true});await writeFile(new URL('../dist/SHARE-signal-soak-'+count+(profile==='detail'?'-detail':'')+'.json',import.meta.url),JSON.stringify(result,null,2)+'\n');
 if(session)try{await wd('DELETE','/session/'+session);}catch{}
 driver.kill();s.closeAllConnections();s.close();
}
