import assert from 'node:assert/strict';
import http from 'node:http';import {readFile,readdir} from 'node:fs/promises';import {spawn} from 'node:child_process';import {once} from 'node:events';
const root=new URL('../docs/',import.meta.url),paths=['index.html','trial.html','style.css','src/remote-trial.js','src/trial-gate.js','src/pilot-ui.js','src/pilot-core.js','src/capacity-plan.js','src/browser-selftest.js','src/direct-group.js','src/direct-protocol.js','src/quality.js','src/peer-monitor.js','src/field-diagnostics.js','.nojekyll'];
async function list(dir,prefix=''){const all=[];for(const e of await readdir(dir,{withFileTypes:true})){if(e.isDirectory())all.push(...await list(new URL(e.name+'/',dir),prefix+e.name+'/'));else all.push(prefix+e.name);}return all;}
assert.deepEqual((await list(root)).sort(),[...paths].sort());
const html=await readFile(new URL('index.html',root),'utf8');assert.match(html,/connect-src 'none'/);assert.doesNotMatch(html,/https?:\/\//);assert.doesNotMatch(html,/id="(host|join|secret)"/);
const server=http.createServer(async(req,res)=>{const p=req.url==='/'?'index.html':req.url.slice(1);if(req.method!=='GET'||!paths.includes(p)){res.writeHead(404);res.end();return;}const b=await readFile(new URL(p,root));res.writeHead(200,{'Content-Type':p.endsWith('.html')?'text/html; charset=utf-8':p.endsWith('.css')?'text/css; charset=utf-8':'text/javascript; charset=utf-8','Cache-Control':'no-store'});res.end(b);});
server.listen(0,'127.0.0.1');await once(server,'listening');const origin='http://127.0.0.1:'+server.address().port;
const driver=spawn('chromedriver',['--port=9515','--allowed-ips=127.0.0.1'],{stdio:'ignore'});let session;
const sleep=ms=>new Promise(r=>setTimeout(r,ms));
async function wd(method,path,data){const r=await fetch('http://127.0.0.1:9515'+path,{method,headers:{'Content-Type':'application/json'},...(data===undefined?{}:{body:JSON.stringify(data)}),signal:AbortSignal.timeout(20000)});const j=await r.json();if(!r.ok||j.value?.error)throw Error('WebDriver '+(j.value?.error??r.status));return j.value;}
try{
 let ready=false;for(let i=0;i<40;i++){try{await wd('GET','/status');ready=true;break;}catch{await sleep(250);}}assert.ok(ready);
 const s=await wd('POST','/session',{capabilities:{alwaysMatch:{browserName:'chrome','goog:chromeOptions':{args:['--headless=new','--disable-dev-shm-usage','--mute-audio','--window-size=390,844']}}}});session=s.sessionId;
 const exec=script=>wd('POST','/session/'+session+'/execute/sync',{script,args:[]});
 const until=async(fn,ms=5000)=>{const t=Date.now();while(Date.now()-t<ms){const v=await fn();if(v)return v;await sleep(200);}throw Error('UI test timeout');};
 await wd('POST','/session/'+session+'/url',{url:origin+'/'});
 await until(()=>exec("return !document.getElementById('start').disabled"));
 const cap=await exec("return document.getElementById('capacity-result').textContent");assert.match(cap,/31명/);assert.match(cap,/7,440분/);assert.match(cap,/81 GB/);assert.match(cap,/45 Mbps/);assert.match(cap,/무료 한도 초과/);assert.match(cap,/미검증/);
 await exec("document.getElementById('capacity-minutes').value='15';document.getElementById('capacity-minutes').dispatchEvent(new Event('change'));return true");assert.match(await exec("return document.getElementById('capacity-result').textContent"),/465분/);
 const before=await exec("return JSON.parse(document.getElementById('report').value)");assert.equal(before.externalMediaEnabled,false);assert.equal(before.otherDeviceMediaVerified,false);assert.equal(before.webPage,false);assert.equal(before.viewerCapability,true);
 await exec("document.getElementById('device').value='office-pc';document.getElementById('device').dispatchEvent(new Event('change'));document.getElementById('start').click();return true");
 await until(()=>exec("return document.getElementById('cancel').disabled&&JSON.parse(document.getElementById('report').value).selfTest.result!=='not-run'"),55000);
 const r=await exec("return JSON.parse(document.getElementById('report').value)");assert.equal(r.device,'office-pc');assert.equal(r.selfTest.result,'passed');assert.ok(r.selfTest.framesDecoded>=3);assert.equal(r.otherDeviceMediaVerified,false);assert.equal(r.externalMediaEnabled,false);
 const external=await exec("return performance.getEntriesByType('resource').filter(x=>new URL(x.name).origin!==location.origin).length");assert.equal(external,0);
 await wd('POST','/session/'+session+'/url',{url:origin+'/trial.html'});
 await until(()=>exec("return document.getElementById('sender').disabled&&document.getElementById('receiver').disabled"));
 await exec("document.getElementById('approved').click();document.getElementById('sender').click();return true");
 const offer=await until(()=>exec("return document.getElementById('outgoing').value||null"),15000);
 const host=await wd('GET','/session/'+session+'/window');
 const viewer=(await wd('POST','/session/'+session+'/window/new',{type:'tab'})).handle;
 await wd('POST','/session/'+session+'/window',{handle:viewer});
 await wd('POST','/session/'+session+'/url',{url:origin+'/trial.html'});
 await until(()=>exec("return !!document.getElementById('approved')"));
 await exec("document.getElementById('approved').click();document.getElementById('receiver').click();document.getElementById('incoming').value="+JSON.stringify(offer)+";document.getElementById('apply').click();return true");
 const answer=await until(()=>exec("return document.getElementById('outgoing').value||null"),15000);
 await wd('POST','/session/'+session+'/window',{handle:host});
 await exec("document.getElementById('incoming').value="+JSON.stringify(answer)+";document.getElementById('apply').click();return true");
 await wd('POST','/session/'+session+'/window',{handle:viewer});
 const evidence=await until(()=>exec("const v=document.getElementById('report').value;if(!v)return null;const j=JSON.parse(v);return j.gate.videoObserved?j:null"),30000);
 assert.equal(evidence.gate.separateDevicesVerified,false);assert.equal(evidence.gate.continuous60s,false);assert.ok(evidence.evidence.video.framesDecoded>=3);
 assert.ok(!/candidate:|v=0|a=ice-/.test(JSON.stringify(evidence)));
 await exec("document.getElementById('end').click();return true");assert.equal(await exec("return document.getElementById('outgoing').value"),'');
 await wd('POST','/session/'+session+'/window',{handle:host});await exec("document.getElementById('end').click();return true");
 console.log('SHARE_SYNTHETIC_CROSS_TAB_PASS '+JSON.stringify({scope:'same-browser-two-tabs',frames:evidence.evidence.video.framesDecoded,separateDevicesVerified:false}));
 console.log('SHARE_WEB_PILOT_PASS '+JSON.stringify({scope:'local-synthetic-only',selfTest:r.selfTest,externalMediaEnabled:r.externalMediaEnabled,externalResources:external}));
}finally{if(session)try{await wd('DELETE','/session/'+session);}catch{}driver.kill();server.closeAllConnections();server.close();}
