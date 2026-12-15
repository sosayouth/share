import assert from 'node:assert/strict';import {spawn} from 'node:child_process';import {once} from 'node:events';import {mkdir,writeFile} from 'node:fs/promises';import {randomBytes} from 'node:crypto';import {makeSyntheticLanServer} from '../server/lan.js';
const count=Number(process.env.SHARE_TEST_COUNT??10);assert.ok([10,20,30].includes(count));const profile=process.env.SHARE_SOAK_PROFILE??'standard';assert.ok(['standard','detail'].includes(profile));assert.ok(profile==='standard'||count===20);const baseHoldMs=profile==='detail'?300000:count>=20?120000:60000;
const resolution=Number(process.env.SHARE_SOAK_RESOLUTION??360);assert.ok([360,720].includes(resolution));assert.ok(resolution===360||count===30&&profile==='standard');
const codec=process.env.SHARE_SOAK_CODEC??'default';assert.ok(['default','VP8','H264'].includes(codec));assert.ok(codec==='default'||count===30&&resolution===720&&profile==='standard'||codec==='H264'&&count===20&&profile==='detail');
const holdMs=Number(process.env.SHARE_SOAK_HOLD_MS??baseHoldMs);assert.ok(holdMs===baseHoldMs||count===30&&resolution===720&&profile==='standard'&&codec==='H264'&&holdMs===300000);
const origin='http://127.0.0.1:18792',key=randomBytes(32).toString('hex'),s=makeSyntheticLanServer({origin,hostKey:key,limit:count});s.listen(18792,'127.0.0.1');await once(s,'listening');
const driver=spawn('chromedriver',['--port=9515','--allowed-ips=127.0.0.1'],{stdio:'ignore'});let session,result={result:'error',reason:'No result'};const sleep=ms=>new Promise(r=>setTimeout(r,ms));
async function wd(method,path,data){const r=await fetch('http://127.0.0.1:9515'+path,{method,headers:{'Content-Type':'application/json'},...(data===undefined?{}:{body:JSON.stringify(data)}),signal:AbortSignal.timeout(20000)});const j=await r.json();if(!r.ok||j.value?.error)throw Error('WebDriver '+(j.value?.error??r.status));return j.value;}
try{
 let ready=false;for(let i=0;i<40;i++){try{await wd('GET','/status');ready=true;break;}catch{await sleep(250);}}assert.ok(ready);
 const x=await wd('POST','/session',{capabilities:{alwaysMatch:{browserName:'chrome','goog:chromeOptions':{args:['--headless=new','--disable-dev-shm-usage','--mute-audio']}}}});session=x.sessionId;
 const exec=script=>wd('POST','/session/'+session+'/execute/sync',{script,args:[]});
 await wd('POST','/session/'+session+'/url',{url:origin+'/tests/signal-soak.html'});
 const until=async(fn,ms)=>{const t=Date.now();while(Date.now()-t<ms){const v=await fn();if(v)return v;await sleep(250);}throw Error('Soak check timeout');};
 await until(()=>exec("return typeof window.runSignalSoak==='function'"),5000);
 await exec("void window.runSignalSoak("+JSON.stringify({key,count,holdMs,profile,resolution,codec})+");return true");
 const raw=await until(()=>exec("const t=document.getElementById('result').textContent;return t.startsWith('{')?t:null"),holdMs===300000?510000:count===30?360000:count===20?250000:180000);
 result=JSON.parse(raw);console.log('SHARE_SIGNAL_SOAK_RESULT '+JSON.stringify(result));assert.equal(result.count,count);assert.equal(result.profile,profile);assert.equal(result.requestedHoldMs,holdMs);assert.equal(result.requestedCodec,codec);assert.equal(result.evidenceMatched,true);if(codec!=='default')assert.ok(Array.isArray(result.receivers)&&result.receivers.length===count&&result.receivers.every(r=>r.codecSamples===r.samples&&r.codec?.toUpperCase()==='VIDEO/'+codec),'Negotiated codec mismatch');if(count===10&&profile==='standard'){assert.equal(result.recovery?.exercised,true);assert.equal(result.recovery?.passed,true);}assert.ok(result.holdMs>=holdMs&&result.allEnded);assert.equal(result.rejoin,count!==30);
 if(count===30){if(resolution===720){console.log('SHARE_720_PREFERENCE '+JSON.stringify(result.resolutionPreference));assert.equal(result.resolutionPreference?.length,30);assert.ok(result.resolutionPreference.every(x=>x.status==='applied'),'Experimental resolution preference not confirmed for all peers');}assert.equal(result.sourceWidth,resolution===720?1280:640);assert.equal(result.sourceHeight,resolution);const misses=result.receivers.filter(r=>r.standardResolutionSamples<Math.ceil(r.samples*.9)||r.frames/(result.holdMs/1000)<8||r.width!==result.sourceWidth||r.height!==result.sourceHeight).map(r=>({slot:r.slot,fps:Number((r.frames/(result.holdMs/1000)).toFixed(2)),resolutionSamples:r.standardResolutionSamples,samples:r.samples,width:r.width,height:r.height}));console.log('SHARE_30_QUALITY '+JSON.stringify({resolution,misses}));assert.equal(result.standardTarget,true,'30-viewer resolution / 8fps target not met: '+JSON.stringify(misses));assert.equal(misses.length,0);assert.ok(result.lock&&result.oldInviteRejected&&result.fullRoomRejected);assert.equal(result.receivers.length,30);}
 if(profile==='detail'){
  const misses=result.receivers.filter(r=>r.fullResolutionSamples<Math.ceil(r.samples*.9)||r.frames/(result.holdMs/1000)<8).map(r=>({slot:r.slot,fps:Number((r.frames/(result.holdMs/1000)).toFixed(2)),fullResolutionSamples:r.fullResolutionSamples,samples:r.samples}));
  console.log('SHARE_DETAIL_QUALITY '+JSON.stringify({targetFps:8,minFps:Number((Math.min(...result.receivers.map(r=>r.frames))/(result.holdMs/1000)).toFixed(2)),failedSlots:misses}));
  assert.equal(result.qualityTarget,true,'1080p sustained quality target not met: '+JSON.stringify(misses));
  assert.equal(misses.length,0,'Per-receiver evidence does not meet the detail quality target');
 }
 assert.equal(result.result,'passed','Transport or recovery gate failed');
}finally{
 await mkdir(new URL('../dist/',import.meta.url),{recursive:true});await writeFile(new URL('../dist/SHARE-signal-soak-'+count+(profile==='detail'?'-detail':resolution===720?'-720p':'')+(codec==='default'?'':'-'+codec.toLowerCase())+(holdMs!==baseHoldMs?'-'+holdMs/1000+'s':'')+'.json',import.meta.url),JSON.stringify(result,null,2)+'\n');
 if(session)try{await wd('DELETE','/session/'+session);}catch{}
 driver.kill();s.closeAllConnections();s.close();
}
