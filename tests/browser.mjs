import assert from 'node:assert/strict';
import http from 'node:http';import {readFile,readdir} from 'node:fs/promises';import {spawn} from 'node:child_process';import {once} from 'node:events';
const root=new URL('../docs/',import.meta.url),paths=['index.html','technical.html','trial.html','review.html','src/trial-review.js','src/review-ui.js','style.css','src/remote-trial.js','src/trial-gate.js','src/pilot-ui.js','src/pilot-core.js','src/capacity-plan.js','src/browser-selftest.js','src/direct-group.js','src/direct-protocol.js','src/quality.js','src/peer-monitor.js','src/field-diagnostics.js','.nojekyll','favicon.ico','favicon-32.png','favicon.svg'];
async function list(dir,prefix=''){const all=[];for(const e of await readdir(dir,{withFileTypes:true})){if(e.isDirectory())all.push(...await list(new URL(e.name+'/',dir),prefix+e.name+'/'));else all.push(prefix+e.name);}return all;}
// Preserve the exact root allowlist, including approved favicon assets, and verify the isolated preview separately.
const all=(await list(root)).sort();
assert.deepEqual(all.filter(p=>!p.startsWith('preview/')&&!p.startsWith('pilot/')),[...paths].sort());
// All active SHARE pages must use only local approved browser icons.
for(const p of ['index.html','technical.html','trial.html','review.html','pilot/index.html','pilot/lan.html','pilot/join-display.html','pilot/connection-check.html','pilot/field-review.html']){
 const html=await readFile(new URL(p,root),'utf8'),prefix=p.startsWith('pilot/')?'../':'./';
 for(const icon of ['favicon.ico','favicon-32.png','favicon.svg'])assert.ok(html.includes('href="'+prefix+icon+'"'),p+' missing '+icon);
}
const ico=await readFile(new URL('favicon.ico',root)),png=await readFile(new URL('favicon-32.png',root)),svg=await readFile(new URL('favicon.svg',root),'utf8');
assert.equal(ico.readUInt16LE(2),1);assert.equal(ico.readUInt16LE(4),3);
assert.equal(png.subarray(0,8).toString('hex'),'89504e470d0a1a0a');assert.equal(png.readUInt32BE(16),32);assert.equal(png.readUInt32BE(20),32);
assert.match(svg,/<svg[\s>]/);assert.match(svg,/#C2410C/);assert.match(svg,/data:image\/png;base64,/);
console.log('SHARE_FAVICON_ASSETS_PASS');
const previewRoot=new URL('preview/',root);
const previewPaths=['index.html','connection-check.html','field-review.html','join-display.html','lan.html','style.css','src/connection-check.js','src/direct-group.js','src/direct-protocol.js','src/field-diagnostics.js','src/field-review-ui.js','src/field-review.js','src/invite-qr.js','src/join-display-window.js','src/lan-client.js','src/lan.js','src/peer-monitor.js','src/poll-recovery.js','src/quality.js','src/readiness.js','src/web-config.js','src/web-transport.js','vendor/QRCODE-LICENSE.txt','vendor/qrcode.mjs'];
const manifest=JSON.parse(await readFile(new URL('manifest.json',previewRoot),'utf8'));
assert.equal(manifest.format,'SHARE_DISABLED_PREVIEW_V1');assert.equal(manifest.sourceRun,107);
assert.equal(manifest.enabled,false);assert.equal(manifest.networkAllowed,false);
assert.deepEqual(manifest.files.map(e=>e.path).sort(),[...previewPaths].sort());
assert.deepEqual((await list(previewRoot)).sort(),[...previewPaths,'manifest.json','.nojekyll'].sort());
const {createHash}=await import('node:crypto');
for(const entry of manifest.files){
 const bytes=await readFile(new URL(entry.path,previewRoot));
 assert.equal(bytes.length,entry.bytes);assert.equal(createHash('sha256').update(bytes).digest('hex'),entry.sha256);
 if(entry.path.endsWith('.html'))assert.match(bytes.toString('utf8'),/connect-src 'none'/);
}
assert.equal(await readFile(new URL('src/web-config.js',previewRoot),'utf8'),"export const WEB_CONFIG=Object.freeze({enabled:false,endpoint:'',publishableKey:'',anonJwt:''});\n");
paths.push(...previewPaths.map(p=>'preview/'+p),'preview/manifest.json','preview/.nojekyll');
console.log('SHARE_PREVIEW_INTEGRITY_PASS');
const pilotRoot=new URL('pilot/',root),pilotPaths=[...previewPaths,'src/attendance.js','style-r11.css','src/attendance-r11.js','src/lan-client-r11.js','src/lan-r11.js','src/web-config-r11.js','src/web-transport-r11.js'];
const pilotManifest=JSON.parse(await readFile(new URL('manifest.json',pilotRoot),'utf8'));
assert.equal(pilotManifest.format,'SHARE_PILOT_READY_V1');assert.equal(pilotManifest.sourceRun,110);
assert.equal(pilotManifest.serverActivationRequired,true);assert.equal(pilotManifest.release,'R15.1');assert.equal(pilotManifest.maxChannels,3);assert.equal(pilotManifest.maxViewers,30);assert.equal(pilotManifest.maxMinutes,240);
assert.deepEqual(pilotManifest.files.map(e=>e.path).sort(),[...pilotPaths].sort());
assert.deepEqual((await list(pilotRoot)).sort(),[...pilotPaths,'manifest.json'].sort());
for(const entry of pilotManifest.files){
 const bytes=await readFile(new URL(entry.path,pilotRoot));
 assert.equal(bytes.length,entry.bytes);assert.equal(createHash('sha256').update(bytes).digest('hex'),entry.sha256);
 if(entry.path.endsWith('.html'))assert.match(bytes.toString('utf8'),/connect-src https:\/\/yopweozdrvhfiiqohkwe\.supabase\.co/);
}
const {WEB_CONFIG}=await import(new URL('src/web-config.js',pilotRoot));
assert.equal(WEB_CONFIG.enabled,true);assert.equal(JSON.parse(Buffer.from(WEB_CONFIG.anonJwt.split('.')[1],'base64url').toString()).role,'anon');
const {localInvite,readLocalInvite}=await import(new URL('src/lan-client.js',pilotRoot));
const {validateQrInvite}=await import(new URL('src/invite-qr.js',pilotRoot));
const pilotOrigin='https://sosayouth.github.io',code='a'.repeat(32),pilotLink=localInvite(pilotOrigin,code);
assert.equal(pilotLink,pilotOrigin+'/share/#room='+code);assert.equal(readLocalInvite(pilotLink,pilotOrigin),code);assert.equal(validateQrInvite(pilotLink,pilotOrigin),pilotLink);
assert.equal(readLocalInvite(pilotOrigin+'/share/preview/lan.html#room='+code,pilotOrigin),null);
paths.push(...pilotPaths.map(p=>'pilot/'+p),'pilot/manifest.json');
console.log('SHARE_PILOT_INTEGRITY_PASS');
for(const area of ['pilot','preview']){
 const {hostActionHint}=await import(new URL(area+'/src/lan-client.js',root));
 const marker='DO_NOT_DISPLAY_PRIVATE_RESPONSE';
 for(const action of ['start','switch','control']){
  for(const e of [{message:marker},{name:'NotAllowedError',message:marker},{status:403,message:marker},{status:429,message:marker},{status:500,message:marker}]){
   assert.ok(hostActionHint(e,action).length>10);assert.ok(!hostActionHint(e,action).includes(marker));
  }
 }
 assert.match(hostActionHint({name:'NotAllowedError'},'start'),/권한/);
 assert.match(hostActionHint({status:403}),/운영시간/);
 assert.match(hostActionHint({status:429}),/반복 요청/);
 const source=await readFile(new URL(area+'/src/lan.js',root),'utf8');assert.doesNotMatch(source,/say\(e\.message\)|\+e\.message/);
}
console.log('SHARE_R8_SAFE_ERROR_PASS');


const liveHtml=await readFile(new URL('index.html',root),'utf8');assert.match(liveHtml,/id="participation-code"/);assert.match(liveHtml,/발표자 이용 절차/);assert.match(liveHtml,/수신자 이용 절차/);assert.equal(readLocalInvite('012345',pilotOrigin),'012345');assert.equal(readLocalInvite(pilotOrigin+'/share/pilot/lan.html#room='+code,pilotOrigin),code);
const html=await readFile(new URL('technical.html',root),'utf8');assert.match(html,/connect-src 'none'/);assert.doesNotMatch(html,/https?:\/\//);assert.doesNotMatch(html,/id="(host|join|secret)"/);
const server=http.createServer(async(req,res)=>{const pathname=new URL(req.url,'http://127.0.0.1').pathname;const p=pathname==='/'?'index.html':pathname.slice(1);if(req.method!=='GET'||!paths.includes(p)){res.writeHead(404);res.end();return;}const b=await readFile(new URL(p,root));res.writeHead(200,{'Content-Type':p.endsWith('.html')?'text/html; charset=utf-8':p.endsWith('.css')?'text/css; charset=utf-8':p.endsWith('.svg')?'image/svg+xml':p.endsWith('.png')?'image/png':p.endsWith('.ico')?'image/x-icon':'text/javascript; charset=utf-8','Cache-Control':'no-store'});res.end(b);});
server.listen(0,'127.0.0.1');await once(server,'listening');const origin='http://127.0.0.1:'+server.address().port;
const driver=spawn('chromedriver',['--port=9515','--allowed-ips=127.0.0.1'],{stdio:'ignore'});let session;
const sleep=ms=>new Promise(r=>setTimeout(r,ms));
async function wd(method,path,data){const r=await fetch('http://127.0.0.1:9515'+path,{method,headers:{'Content-Type':'application/json'},...(data===undefined?{}:{body:JSON.stringify(data)}),signal:AbortSignal.timeout(60000)});const j=await r.json();if(!r.ok||j.value?.error)throw Error('WebDriver '+(j.value?.error??r.status));return j.value;}
try{
 let ready=false;for(let i=0;i<40;i++){try{await wd('GET','/status');ready=true;break;}catch{await sleep(250);}}assert.ok(ready);
 const s=await wd('POST','/session',{capabilities:{alwaysMatch:{browserName:'chrome','goog:chromeOptions':{args:['--headless=new','--no-sandbox','--disable-dev-shm-usage','--disable-background-networking','--mute-audio','--window-size=390,844']}}}});session=s.sessionId;console.log('SHARE_REGRESSION_CHROME_READY');
 const exec=script=>wd('POST','/session/'+session+'/execute/sync',{script,args:[]});
 const until=async(fn,ms=5000)=>{const t=Date.now();while(Date.now()-t<ms){const v=await fn();if(v)return v;await sleep(200);}throw Error('UI test timeout');};
 await wd('POST','/session/'+session+'/url',{url:origin+'/preview/lan.html'});
 await until(()=>exec("return document.getElementById('network-mode-banner').textContent.includes('아직 활성화되지')"));
 assert.equal(await exec("return document.getElementById('host').disabled&&document.getElementById('join').disabled"),true);
 assert.equal(await exec("return performance.getEntriesByType('resource').filter(x=>new URL(x.name).origin!==location.origin).length"),0);
 console.log('SHARE_PREVIEW_DISABLED_BROWSER_PASS');
 await wd('POST','/session/'+session+'/url',{url:origin+'/pilot/lan.html'});
 await until(()=>exec("return document.getElementById('network-mode-banner').textContent.includes('아직 활성화되지')"));
 assert.equal(await exec("return document.getElementById('host').disabled&&document.getElementById('join').disabled"),true);
 assert.equal(await exec("return performance.getEntriesByType('resource').filter(x=>new URL(x.name).origin!==location.origin).length"),0);
 assert.equal(await exec("return document.getElementById('quality').value==='detail'&&!!document.getElementById('viewer-name')&&document.getElementById('viewer-name').disabled&&document.getElementById('sharing-indicator').hidden"),true);
 assert.equal(await exec("document.body.dataset.role='host';document.getElementById('screen').hidden=false;return getComputedStyle(document.getElementById('screen')).borderTopWidth==='6px'"),true);
 assert.equal(await exec("return !!document.getElementById('attendance-download')&&document.getElementById('attendance-download').disabled"),true);
 console.log('SHARE_PILOT_UNAPPROVED_ORIGIN_PASS');
 for(const area of ['pilot','preview']){
  await wd('POST','/session/'+session+'/url',{url:origin+'/'+area+'/lan.html'});
  await until(()=>exec("return document.getElementById('network-mode-banner').textContent.includes('아직 활성화되지')"));
  assert.equal(await exec("return ['key','code'].every(id=>{const i=document.getElementById(id);return i.getAttribute('aria-describedby').split(' ').every(x=>!!document.getElementById(x))&&document.getElementById(id+'-feedback').hidden})"),true);
  assert.equal(await exec("return document.getElementById('host').disabled&&document.getElementById('join').disabled&&document.documentElement.scrollWidth<=innerWidth"),true);
  await wd('POST','/session/'+session+'/url',{url:origin+'/'+area+'/connection-check.html'});
  await until(()=>exec("return !document.getElementById('connection-retry').disabled&&document.getElementById('connection-items').children.length===4"));
  assert.equal(await exec("return document.getElementById('connection-items').textContent.includes('발표 화면 선택')&&performance.getEntriesByType('resource').every(x=>new URL(x.name).origin===location.origin)"),true);
  if(area==='preview')assert.match(await exec("return document.getElementById('connection-result').textContent"),/미리보기 전용/);
 }
 console.log('SHARE_R7_R8_BROWSER_PASS');

 await wd('POST','/session/'+session+'/url',{url:origin+'/technical.html'});
 await until(()=>exec("return !document.getElementById('start').disabled"));

 assert.equal(await exec("return Array.from(document.querySelectorAll('.launch-option')).map(a=>a.getAttribute('href')).join(',')==='./pilot/,./preview/'&&document.querySelectorAll('.launch-option').length===2&&!!document.getElementById('technical')&&!!document.getElementById('development')"),true);
 assert.equal(await exec("return document.documentElement.scrollWidth<=innerWidth"),true);
 assert.match(await exec("return document.body.innerText"),/7208[.]347초/);assert.match(await exec("return document.body.innerText"),/14420[.]375초/);
 console.log('SHARE_LANDING_LAYOUT_PASS');
 assert.match(await exec("return document.body.innerText"),/600[.]938[/]600[.]711[/]600[.]971[/]600[.]732초/);assert.match(await exec("return document.body.innerText"),/8회 통과/);assert.match(await exec("return document.body.innerText"),/4회 연속 통과/);assert.match(await exec("return document.body.innerText"),/1802[.]052초 통과/);assert.match(await exec("return document.body.innerText"),/120[.]146초 통과/);assert.match(await exec("return document.body.innerText"),/현장 소규모/);assert.match(await exec("return document.body.innerText"),/정규 운영: 30명·4시간 및 기관 승인/);
 await exec("const p=document.getElementById('content-profile');p.value='motion';p.dispatchEvent(new Event('change'));return true");assert.equal(await exec("return document.getElementById('capacity-rate').value"),'750');assert.match(await exec("return document.getElementById('capacity-result').textContent"),/27 Mbps/);await exec("const p=document.getElementById('capacity-rate');p.value='1500';p.dispatchEvent(new Event('change'));return true");assert.equal(await exec("return document.getElementById('content-profile').value"),'custom');
 const cap=await exec("return document.getElementById('capacity-result').textContent");assert.match(cap,/31명/);assert.match(cap,/7,440분/);assert.match(cap,/81 GB/);assert.match(cap,/45 Mbps/);assert.match(cap,/무료 한도 초과/);assert.match(cap,/미검증/);assert.match(cap,/54 Mbps/);assert.match(cap,/미측정/);await exec("const i=document.getElementById('capacity-uplink');i.value='50';i.dispatchEvent(new Event('input'));return true");assert.match(await exec("return document.getElementById('capacity-result').textContent"),/계획 수치 미달/);await exec("const i=document.getElementById('capacity-uplink');i.value='100';i.dispatchEvent(new Event('input'));return true");assert.match(await exec("return document.getElementById('capacity-result').textContent"),/계획 수치 충족/);
 await exec("document.getElementById('capacity-minutes').value='15';document.getElementById('capacity-minutes').dispatchEvent(new Event('change'));return true");assert.match(await exec("return document.getElementById('capacity-result').textContent"),/465분/);
 assert.match(await exec("return document.getElementById('field-status').textContent"),/0[/]4/);
 await exec("for(const k of ['approved','devices','safe','stop'])document.getElementById('field-'+k).click();return true");assert.match(await exec("return document.getElementById('field-status').textContent"),/4[/]4/);assert.match(await exec("return document.getElementById('field-status').textContent"),/운영 승인: 미검증/);
 await exec("document.getElementById('field-reset').click();return true");assert.match(await exec("return document.getElementById('field-status').textContent"),/0[/]4/);console.log('SHARE_FIELD_PREPARATION_PASS');
 const before=await exec("return JSON.parse(document.getElementById('report').value)");assert.equal(before.externalMediaEnabled,false);assert.equal(before.otherDeviceMediaVerified,false);assert.equal(before.webPage,false);assert.equal(before.viewerCapability,true);
 await exec("document.getElementById('device').value='office-pc';document.getElementById('device').dispatchEvent(new Event('change'));document.getElementById('start').click();return true");
 await until(()=>exec("return document.getElementById('cancel').disabled&&JSON.parse(document.getElementById('report').value).selfTest.result!=='not-run'"),55000);
 const r=await exec("return JSON.parse(document.getElementById('report').value)");assert.equal(r.device,'office-pc');assert.equal(r.selfTest.result,'passed');assert.ok(r.selfTest.framesDecoded>=3);assert.equal(r.otherDeviceMediaVerified,false);assert.equal(r.externalMediaEnabled,false);
 const external=await exec("return performance.getEntriesByType('resource').filter(x=>new URL(x.name).origin!==location.origin).length");assert.equal(external,0);
 await wd('POST','/session/'+session+'/url',{url:origin+'/trial.html'});
 await until(()=>exec("return document.getElementById('sender').disabled&&document.getElementById('receiver').disabled"));
 await exec("document.getElementById('trial-quality').value='slides';document.getElementById('approved').click();document.getElementById('sender').click();return true");
 assert.equal(await exec("return document.getElementById('trial-quality').disabled"),true);
 const offer=await until(()=>exec("return document.getElementById('outgoing').value||null"),15000);assert.match(await exec("return document.getElementById('remaining-time').textContent"),/^[0-5]:[0-5][0-9]$/);assert.match(await exec("return document.getElementById('live-monitor').textContent"),/연결문 교환/);
 assert.equal(await exec("return document.documentElement.scrollWidth<=innerWidth"),true);assert.equal(await exec("return document.getElementById('fullscreen').disabled"),false);
 await exec("const oldURL=URL.createObjectURL,oldClick=HTMLAnchorElement.prototype.click;URL.createObjectURL=b=>{window.__savedSignal=null;b.text().then(t=>window.__savedSignal=t);return oldURL.call(URL,b)};HTMLAnchorElement.prototype.click=function(){window.__savedSignalName=this.download};try{document.getElementById('save-signal').click()}finally{URL.createObjectURL=oldURL;HTMLAnchorElement.prototype.click=oldClick}return true");const exportedSignal=await until(()=>exec("return window.__savedSignal?{name:window.__savedSignalName,raw:window.__savedSignal}:null"));assert.equal(exportedSignal.name,'SHARE-private-offer.json');assert.equal(exportedSignal.raw,offer);
 const host=await wd('GET','/session/'+session+'/window');
 const viewer=(await wd('POST','/session/'+session+'/window/new',{type:'tab'})).handle;
 await wd('POST','/session/'+session+'/window',{handle:viewer});
 await wd('POST','/session/'+session+'/url',{url:origin+'/trial.html'});
 await until(()=>exec("return !!document.getElementById('approved')"));
 await exec("document.getElementById('approved').click();document.getElementById('receiver').click();document.getElementById('incoming').value='invalid input';document.getElementById('apply').click();return true");assert.match(await exec("return document.getElementById('signal-status').textContent"),/형식 오류/);assert.equal(await exec("return document.getElementById('apply').disabled"),false);await exec("document.getElementById('clear-signal').click();return true");assert.equal(await exec("return document.getElementById('incoming').value"),'');await exec("const d=new DataTransfer();d.items.add(new File(["+JSON.stringify(offer)+"],'offer.json',{type:'application/json'}));const i=document.getElementById('signal-file');i.files=d.files;i.dispatchEvent(new Event('change'));return true");await until(()=>exec("return document.getElementById('signal-status').textContent.includes('파일 확인 완료')"));assert.equal(await exec("return document.getElementById('outgoing').value"),'');assert.equal(await exec("return document.getElementById('incoming').value"),offer);await exec("document.getElementById('apply').click();return true");console.log('SHARE_PRIVATE_SIGNAL_FILE_PASS');
 const answer=await until(()=>exec("return document.getElementById('outgoing').value||null"),15000);assert.match(await exec("return document.getElementById('signal-status').textContent"),/적용 완료/);assert.equal(await exec("return document.getElementById('clear-signal').disabled"),true);console.log('SHARE_SIGNAL_ERROR_RECOVERY_PASS');
 await wd('POST','/session/'+session+'/window',{handle:host});
 await exec("document.getElementById('incoming').value="+JSON.stringify(answer)+";document.getElementById('apply').click();return true");
 await wd('POST','/session/'+session+'/window',{handle:viewer});
 const evidence=await until(()=>exec("const v=document.getElementById('report').value;if(!v)return null;const j=JSON.parse(v);return j.gate.videoObserved?j:null"),30000);
 assert.equal(evidence.gate.separateDevicesVerified,false);assert.equal(evidence.gate.continuous60s,false);assert.ok(evidence.evidence.video.framesDecoded>=3);
 assert.ok(!/candidate:|v=0|a=ice-/.test(JSON.stringify(evidence)));assert.equal(await exec("return document.getElementById('fullscreen').disabled"),false);assert.ok(Number.isFinite(evidence.evidence.lastStatsMs));
 const full=await until(()=>exec("const v=document.getElementById('report').value;if(!v)return null;const j=JSON.parse(v);return j.gate.continuous60s?j:null"),85000);
 await until(()=>exec("return document.getElementById('live-monitor').dataset.state==='viewer-continuous'"));assert.match(await exec("return document.getElementById('remaining-time').textContent"),/^[0-9]{1,2}:[0-5][0-9]$/);assert.equal(await exec("return !document.getElementById('report-save').disabled"),true);assert.ok(full.evidence.continuity.currentRunMs>=60000);assert.equal(full.gate.separateDevicesVerified,false);assert.match(full.trialRef,/^[0-9a-f]{32}$/);assert.notEqual(full.trialRef,JSON.parse(offer).session);
 await wd('POST','/session/'+session+'/window',{handle:host});
 const hostReport=await until(()=>exec("const v=document.getElementById('report').value;if(!v)return null;const j=JSON.parse(v);return j.evidence.firstConnectedMs!==null&&j.evidence.durationMs-j.evidence.firstConnectedMs>=60000&&j.evidence.route?j:null"),10000);
 assert.equal(hostReport.trialRef,full.trialRef);assert.deepEqual(hostReport.requestedQuality,{id:'slides',width:1280,height:720,fps:10,kbps:750});assert.equal(full.evidence.video.width,1280);assert.equal(full.evidence.video.height,720);console.log('SHARE_HD_PROFILE_PASS');
 await wd('POST','/session/'+session+'/window',{handle:viewer});
 await exec("document.getElementById('end').click();return true");assert.equal(await exec("return document.getElementById('outgoing').value"),'');assert.equal(await exec("return document.getElementById('signal-file').disabled&&document.getElementById('save-signal').disabled"),true);
 assert.equal(await exec("return document.getElementById('live-monitor').dataset.state"),'ended');assert.equal(await exec("return document.getElementById('remaining-time').textContent"),'—');console.log('SHARE_LIVE_MONITOR_PASS');
 assert.equal(await exec("return document.getElementById('fullscreen').disabled"),true);assert.equal(await exec("return document.documentElement.scrollWidth<=innerWidth"),true);console.log('SHARE_VIEWER_LAYOUT_PASS');
 const finalViewer=await exec("return JSON.parse(document.getElementById('report').value)");assert.equal(finalViewer.evidence.reason,'user-stop');assert.equal(finalViewer.gate.continuous60s,true);assert.equal(finalViewer.trialRef,full.trialRef);
 await exec("const oldURL=URL.createObjectURL,oldClick=HTMLAnchorElement.prototype.click;URL.createObjectURL=b=>{window.__savedTrial=null;b.text().then(t=>window.__savedTrial=t);return oldURL.call(URL,b)};HTMLAnchorElement.prototype.click=function(){window.__savedTrialName=this.download};try{document.getElementById('report-save').click()}finally{URL.createObjectURL=oldURL;HTMLAnchorElement.prototype.click=oldClick}return true");
 const savedViewer=await until(()=>exec("return window.__savedTrial?{name:window.__savedTrialName,data:JSON.parse(window.__savedTrial)}:null"));assert.equal(savedViewer.name,'SHARE-viewer-trial.json');assert.deepEqual(savedViewer.data,finalViewer);console.log('SHARE_STOPPED_VIEWER_EXPORT_PASS');
 await wd('POST','/session/'+session+'/window',{handle:host});await exec("document.getElementById('end').click();return true");
 await exec("document.getElementById('sender').click();return true");const nextOffer=await until(()=>exec("return document.getElementById('outgoing').value||null"),15000);assert.notEqual(JSON.parse(nextOffer).session,JSON.parse(offer).session);await exec("document.getElementById('end').click();return true");assert.equal(await exec("return document.getElementById('outgoing').value"),'');console.log('SHARE_NEW_TRIAL_SESSION_PASS');
 await wd('POST','/session/'+session+'/url',{url:origin+'/review.html'});
 await exec("document.getElementById('host-report').value="+JSON.stringify(JSON.stringify(hostReport))+";document.getElementById('viewer-report').value="+JSON.stringify(JSON.stringify(finalViewer))+";document.getElementById('review').click();return true");
 const reviewed=await until(()=>exec("const t=document.getElementById('review-result').textContent;return t.includes('operator-confirmation-needed')?t:null"));
 assert.match(reviewed,/independentVerification": false/);
 await exec("document.getElementById('operator').click();const i=document.getElementById('host-file'),d=new DataTransfer();d.items.add(new File(["+JSON.stringify(JSON.stringify(hostReport))+"],'host.json',{type:'application/json'}));i.files=d.files;i.dispatchEvent(new Event('change'));return true");
 await until(()=>exec("return document.getElementById('host-report').value.length>0&&!document.getElementById('operator').checked"));
 await exec("const i=document.getElementById('viewer-file'),d=new DataTransfer();d.items.add(new File(["+JSON.stringify(JSON.stringify(hostReport))+"],'wrong.json',{type:'application/json'}));i.files=d.files;i.dispatchEvent(new Event('change'));return true");
 await until(()=>exec("return document.getElementById('review-result').textContent.includes('역할·형식')&&!document.getElementById('viewer-report').value"));
 await exec("const i=document.getElementById('viewer-file'),d=new DataTransfer();d.items.add(new File(["+JSON.stringify(JSON.stringify(finalViewer))+"],'viewer.json',{type:'application/json'}));i.files=d.files;i.dispatchEvent(new Event('change'));return true");
 await until(()=>exec("return document.getElementById('viewer-report').value.length>0"));
 await exec("document.getElementById('review').click();return true");assert.match(await exec("return document.getElementById('review-result').textContent"),/operator-confirmation-needed/);console.log('SHARE_LOCAL_REPORT_IMPORT_PASS');
 assert.equal(await exec("return document.getElementById('review-save').disabled"),false);
 await exec("document.getElementById('operator').click();return true");assert.equal(await exec("return document.getElementById('review-save').disabled"),true);
 await exec("document.getElementById('review').click();return true");assert.match(await exec("return document.getElementById('review-result').textContent"),/operator-confirmed-evidence/);
 await exec("const oldURL=URL.createObjectURL,oldClick=HTMLAnchorElement.prototype.click;URL.createObjectURL=b=>{window.__savedReview=null;b.text().then(t=>window.__savedReview=t);return oldURL.call(URL,b)};HTMLAnchorElement.prototype.click=function(){window.__savedName=this.download};try{document.getElementById('review-save').click()}finally{URL.createObjectURL=oldURL;HTMLAnchorElement.prototype.click=oldClick}return true");
 const saved=await until(()=>exec("return window.__savedReview?{name:window.__savedName,data:JSON.parse(window.__savedReview)}:null"));assert.equal(saved.name,'SHARE-trial-review.json');assert.deepEqual(saved.data,{format:'SHARE_TRIAL_REVIEW_V1',scope:'local-manual-evidence-review',status:'operator-confirmed-evidence',matched:true,continuous60s:true,operatorConfirmed:true,independentVerification:false,fieldApproved:false});
 await exec("document.getElementById('host-report').dispatchEvent(new Event('input'));return true");assert.equal(await exec("return document.getElementById('review-save').disabled"),true);
 await exec("document.getElementById('reset').click();return true");assert.equal(await exec("return document.getElementById('review-save').disabled"),true);console.log('SHARE_REVIEW_EXPORT_PASS');
 await exec("const d=new DataTransfer();for(const [raw,name] of [["+JSON.stringify(JSON.stringify(hostReport))+",'host.json'],["+JSON.stringify(JSON.stringify(finalViewer))+",'viewer.json'],['not-json','bad.json']])d.items.add(new File([raw],name,{type:'application/json'}));const i=document.getElementById('batch-files');i.files=d.files;i.dispatchEvent(new Event('change'));return true");await until(()=>exec("return !document.getElementById('batch-save').disabled"));assert.match(await exec("return document.getElementById('batch-status').textContent"),/60초 일치 1건/);assert.match(await exec("return document.getElementById('batch-status').textContent"),/형식 오류 1개/);assert.match(await exec("return document.getElementById('batch-status').textContent"),/동시 수신 및 기관 운영 승인: 미검증/);await exec("const oldURL=URL.createObjectURL,oldClick=HTMLAnchorElement.prototype.click;URL.createObjectURL=b=>{window.__batch=null;b.text().then(t=>window.__batch=t);return oldURL.call(URL,b)};HTMLAnchorElement.prototype.click=function(){window.__batchName=this.download};try{document.getElementById('batch-save').click()}finally{URL.createObjectURL=oldURL;HTMLAnchorElement.prototype.click=oldClick}return true");const batch=await until(()=>exec("return window.__batch?{name:window.__batchName,data:JSON.parse(window.__batch)}:null"));assert.equal(batch.name,'SHARE-batch-review.json');assert.equal(batch.data.matchedContinuous,1);assert.equal(batch.data.concurrentViewersVerified,false);assert.equal(batch.data.fieldApproved,false);assert.ok(!JSON.stringify(batch.data).includes(hostReport.trialRef));await exec("document.getElementById('batch-reset').click();return true");assert.equal(await exec("return document.getElementById('batch-save').disabled"),true);console.log('SHARE_BATCH_REVIEW_PASS');
 console.log('SHARE_SYNTHETIC_CONTINUITY_PASS '+JSON.stringify({scope:'same-browser-two-tabs',currentRunMs:full.evidence.continuity.currentRunMs,frames:full.evidence.video.framesDecoded,matched:true,separateDevicesVerified:false}));
 console.log('SHARE_SYNTHETIC_CROSS_TAB_PASS '+JSON.stringify({scope:'same-browser-two-tabs',frames:evidence.evidence.video.framesDecoded,separateDevicesVerified:false}));
 console.log('SHARE_WEB_PILOT_PASS '+JSON.stringify({scope:'local-synthetic-only',selfTest:r.selfTest,externalMediaEnabled:r.externalMediaEnabled,externalResources:external}));
}finally{if(session)try{await wd('DELETE','/session/'+session);}catch{}driver.kill();server.closeAllConnections();server.close();}
