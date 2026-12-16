import assert from 'node:assert/strict';
import http from 'node:http';
import {readFile} from 'node:fs/promises';
import {spawn} from 'node:child_process';
import {once} from 'node:events';
import {makeLanServer} from '../server/lan.js';
const lanOrigin='http://127.0.0.1:18789',lanKey='a'.repeat(64),launchToken='b'.repeat(64),lanServer=makeLanServer({origin:lanOrigin,hostKey:lanKey,launchToken});lanServer.listen(18789,'127.0.0.1');await once(lanServer,'listening');
const root=new URL('../',import.meta.url);
const allowed=new Set(['group.html','direct.html','auto.html','index.html','style.css','src/direct-protocol.js','src/quality.js','src/peer-monitor.js','src/direct-group.js','src/browser-selftest.js','src/group.js','src/field-diagnostics.js','src/direct.js','src/auto.js','src/auto-config.js','src/auto-session.js','src/signal-client.js','dist/portable/group.html','dist/portable/direct.html','dist/portable/index.html']);
const server=http.createServer(async(req,res)=>{const p=new URL(req.url,'http://127.0.0.1').pathname.slice(1);if(req.method!=='GET'||!allowed.has(p)){res.writeHead(404);res.end();return;}try{const body=await readFile(new URL(p,root));res.writeHead(200,{'Content-Type':p.endsWith('.html')?'text/html; charset=utf-8':p.endsWith('.css')?'text/css; charset=utf-8':'text/javascript; charset=utf-8','Cache-Control':'no-store'});res.end(body);}catch{res.writeHead(404);res.end();}});
server.listen(0,'127.0.0.1');await once(server,'listening');
const base='http://127.0.0.1:'+server.address().port;
const driver=spawn('chromedriver',['--port=9515','--allowed-ips=127.0.0.1'],{stdio:'ignore'});let session;
const sleep=ms=>new Promise(r=>setTimeout(r,ms));
async function wd(method,path,data){const r=await fetch('http://127.0.0.1:9515'+path,{method,headers:{'Content-Type':'application/json'},...(data===undefined?{}:{body:JSON.stringify(data)}),signal:AbortSignal.timeout(20000)});const j=await r.json();if(!r.ok||j.value?.error)throw Error('WebDriver '+(j.value?.error??r.status)+': '+String(j.value?.message??'').slice(0,500));return j.value;}
try{
 let ready=false;
 for(let i=0;i<40;i++){try{await wd('GET','/status');ready=true;break;}catch{await sleep(250);}}
 assert.ok(ready,'ChromeDriver not ready');
 const s=await wd('POST','/session',{capabilities:{alwaysMatch:{browserName:'chrome','goog:chromeOptions':{args:['--headless=new','--disable-dev-shm-usage','--mute-audio','--disable-background-timer-throttling','--disable-renderer-backgrounding','--disable-backgrounding-occluded-windows']}}}});
 session=s.sessionId;assert.ok(session);
 const exec=script=>wd('POST','/session/'+session+'/execute/sync',{script,args:[]});
 const navigate=async path=>wd('POST','/session/'+session+'/url',{url:base+'/'+path});
 const wait=async(fn,ms=5000)=>{const t=Date.now();while(Date.now()-t<ms){const v=await fn();if(v)return v;await sleep(200);}throw Error('Browser check timed out');};
 for(const p of ['group.html','dist/portable/group.html']){
  await navigate(p);
  await wait(()=>exec("return !document.getElementById('selftest').disabled"));
  await exec("document.getElementById('selftest').click();return true");
  const result=await wait(()=>exec("const v=document.getElementById('result').textContent;return document.getElementById('cancel-test').disabled?v:null"),55000);
  let parsed;try{parsed=JSON.parse(result);}catch{throw Error('Self-test failed: '+result.slice(0,250));}
  assert.equal(parsed.result,'passed');assert.equal(parsed.receivers.length,3);assert.ok(parsed.receivers.every(v=>v.framesDecoded>=3&&v.route.local!=='relay'&&v.route.remote!=='relay'));
  console.log('SHARE_BROWSER_PASS '+JSON.stringify({page:p,viewers:parsed.viewers,durationMs:parsed.durationMs,receivers:parsed.receivers.map(v=>({slot:v.slot,framesDecoded:v.framesDecoded,width:v.width,height:v.height,route:v.route}))}));
 }

 // UI regression: two tabs, synthetic video capture in the test harness only.
 // No real user desktop, no external server, no authentication.
 await navigate('group.html');
 const hostHandle=await wd('GET','/session/'+session+'/window');
 await exec("const c=document.createElement('canvas');c.width=640;c.height=360;const ctx=c.getContext('2d');let i=0;const draw=()=>{ctx.fillStyle='#124563';ctx.fillRect(0,0,640,360);ctx.fillStyle='#ffffff';ctx.fillRect((i++*13)%500,20,100,100);};draw();window.__shareTestTimer=setInterval(draw,100);Object.defineProperty(navigator.mediaDevices,'getDisplayMedia',{configurable:true,value:async()=>c.captureStream(10)});document.getElementById('quality').value='detail';document.getElementById('quality').dispatchEvent(new Event('change'));document.getElementById('start').click();return true");
 await wait(()=>exec("return !document.getElementById('add').disabled"));
 assert.equal(await exec("return document.getElementById('quality').disabled"),true);
 await exec("document.getElementById('add').click();return true");
 const offer=await wait(()=>exec("return document.querySelector('#slots textarea[readonly]')?.value||null"),15000);
 const newTab=await wd('POST','/session/'+session+'/window/new',{type:'tab'});
 const viewerHandle=newTab.handle;
 const switchTo=handle=>wd('POST','/session/'+session+'/window',{handle});
 await switchTo(viewerHandle);await navigate('direct.html');
 await wait(()=>exec("return !document.getElementById('viewer').disabled"));
 await exec("document.getElementById('viewer').click();document.getElementById('incoming').value="+JSON.stringify(offer)+";document.getElementById('apply').click();return true");
 const answer=await wait(()=>exec("return document.getElementById('outgoing').value||null"),15000);
 await switchTo(hostHandle);
 await exec("document.querySelector('#slots textarea:not([readonly])').value="+JSON.stringify(answer)+";document.querySelector('#slots .actions button').click();return true");
 await switchTo(viewerHandle);
 await wait(()=>exec("const v=document.getElementById('video');return v.videoWidth>0&&v.readyState>=2&&!document.getElementById('zoom').disabled"),20000);
 await switchTo(hostHandle);await wait(()=>exec("return document.querySelector('.slot-stats')?.textContent.includes('RTT')"),15000);assert.equal(await exec("return !document.getElementById('save-report').disabled"),true);await switchTo(viewerHandle);
 const dimensions=await exec("const v=document.getElementById('video');return {width:v.videoWidth,height:v.videoHeight}");
 assert.equal(await exec("const z=document.getElementById('zoom');z.value='200';z.dispatchEvent(new Event('change'));return document.getElementById('screen').classList.contains('zoom-200')"),true);
 assert.equal(await exec("document.getElementById('freeze').click();return !document.getElementById('frozen').hidden&&document.getElementById('video').hidden"),true);
 assert.equal(await exec("document.getElementById('resume').click();return document.getElementById('frozen').hidden&&!document.getElementById('video').hidden"),true);
 await exec("document.getElementById('stop').click();return true");
 assert.equal(await exec("return document.getElementById('video').srcObject===null&&document.getElementById('zoom').value==='fit'&&document.getElementById('zoom').disabled&&document.getElementById('frozen').width===0"),true);
 await wd('DELETE','/session/'+session+'/window');await switchTo(hostHandle);
 await exec("document.getElementById('stop').click();clearInterval(window.__shareTestTimer);return true");
 assert.equal(await exec("return document.getElementById('preview').srcObject===null&&document.getElementById('quality').disabled===false&&document.getElementById('slots').children.length===0"),true);
 console.log('SHARE_CROSS_TAB_UI_PASS '+JSON.stringify(dimensions));

 // Separate LAN server, automatic offer/answer exchange in actual Chrome tabs.
 await wd('POST','/session/'+session+'/url',{url:lanOrigin+'/connection-check.html'});
 await wait(()=>exec("return document.getElementById('connection-result')?.textContent.includes('한 PC 시험 모드')"),10000);
 assert.equal(await exec("return document.getElementById('connection-items').children.length===3&&!document.querySelector('input')&&!location.hash"),true);
 console.log('SHARE_RECEIVER_PREFLIGHT_UI_PASS');
 await wd('POST','/session/'+session+'/url',{url:lanOrigin+'/lan.html#launch='+launchToken});
 await wait(()=>exec("return document.getElementById('launch-auth-status')?.textContent.includes('준비 완료')"),10000);
 assert.equal(await exec("return !location.hash&&document.getElementById('manual-key').hidden&&document.getElementById('key').value===''"),true);console.log('SHARE_LAUNCH_AUTH_UI_PASS');
 await wait(()=>exec("return !document.getElementById('host').disabled"));
 await exec("document.getElementById('check-ready').click();return true");
 await wait(()=>exec("return !document.getElementById('save-ready').disabled&&document.getElementById('ready-output').textContent.includes('한 PC 전용')&&document.getElementById('ready-output').textContent.includes('QR 지원')"),10000);
 console.log('SHARE_READINESS_UI_PASS');
 assert.equal(await exec("return !document.getElementById('host-setup').hidden&&!document.getElementById('viewer-setup').hidden&&document.getElementById('full').disabled&&document.getElementById('session-role').textContent==='시작 전'"),true);
 assert.equal(await exec("return document.getElementById('screen').hidden&&!document.getElementById('screen-placeholder').hidden&&document.getElementById('host-invitation').hidden&&!document.getElementById('quality-details').open&&!document.getElementById('report-details').open"),true);
 await exec("const c=document.createElement('canvas');c.width=640;c.height=360;const ctx=c.getContext('2d');let i=0;const draw=()=>{ctx.fillStyle='#124563';ctx.fillRect(0,0,640,360);ctx.fillStyle='#fff';ctx.fillRect((i++*13)%500,20,100,100);};draw();window.__shareLanTimer=setInterval(draw,100);Object.defineProperty(navigator.mediaDevices,'getDisplayMedia',{configurable:true,value:async()=>c.captureStream(10)});document.getElementById('host').click();return true");
 const link=await wait(()=>exec("return document.getElementById('invite').value||null"),15000);
 assert.equal(await exec("return document.getElementById('viewer-setup').hidden&&!document.getElementById('host-setup').hidden&&document.getElementById('key').disabled&&document.getElementById('stop').textContent==='공유 종료'&&document.getElementById('session-role').textContent.includes('발표자')"),true);
 assert.equal(await exec("return !document.getElementById('host-invitation').hidden&&!document.getElementById('screen').hidden&&document.getElementById('screen-placeholder').hidden&&document.getElementById('view-heading').textContent==='내 공유 화면 미리보기'&&!document.getElementById('host-technical').open"),true);
 await wait(()=>exec("const c=document.getElementById('invite-qr');return !c.hidden&&c.width>0"),10000);
 await wait(()=>exec("return document.getElementById('admission').textContent==='신규 참여 허용'&&!document.getElementById('join-display-open').disabled"),10000);
 await exec("document.getElementById('join-display-open').click();return true");
 await wait(()=>exec("const d=document.getElementById('join-display'),c=document.getElementById('join-display-qr');return d.open&&!c.hidden&&c.width>0"),10000);
 assert.equal(await exec("return document.getElementById('join-display-url').textContent===document.getElementById('invite').value&&document.getElementById('join-display-note').textContent.includes('한 PC 전용')&&!document.getElementById('join-display').querySelector('input')"),true);
 await exec("document.getElementById('join-mode-url').click();return true");assert.equal(await exec("return document.getElementById('join-display-qr').width===0&&document.getElementById('join-display-qr-wrap').hidden&&!document.getElementById('join-display-url-wrap').hidden"),true);
 await exec("document.getElementById('join-mode-qr').click();return true");await wait(()=>exec("return document.getElementById('join-display-qr').width>0&&document.getElementById('join-display-url').textContent===''"),10000);
 await exec("document.getElementById('join-display-close').click();return true");assert.equal(await exec("return !document.getElementById('join-display').open&&document.getElementById('join-display-qr').width===0&&document.getElementById('join-display-url').textContent===''"),true);
 console.log('SHARE_JOIN_DISPLAY_MODES_PASS');
 const handles=()=>wd('GET','/session/'+session+'/window/handles');
 const beforeProjector=await handles();
 await exec("document.getElementById('join-display-open').click();return true");
 const popupButton=await wd('POST','/session/'+session+'/element',{using:'css selector',value:'#join-display-window'});
 await wd('POST','/session/'+session+'/element/'+popupButton['element-6066-11e4-a52e-4f735466cecf']+'/click',{});
 const projectorHandle=await wait(async()=> (await handles()).find(x=>!beforeProjector.includes(x)),10000);
 await switchTo(projectorHandle);
 await wait(()=>exec("return document.getElementById('projector-url')?.textContent&&document.getElementById('projector-qr')?.width>0"),10000);
 assert.equal(await exec("return document.getElementById('projector-url').textContent"),link);
 assert.equal(await exec("return !document.querySelector('input')&&!location.hash&&!location.search"),true);
 await switchTo(hostHandle);await exec("document.getElementById('join-mode-url').click();return true");
 await switchTo(projectorHandle);await wait(()=>exec("return document.getElementById('projector-qr').width===0&&document.getElementById('projector-qr-wrap').hidden"),10000);
 await switchTo(hostHandle);await exec("document.getElementById('join-mode-both').click();document.getElementById('join-display-close').click();return true");
 console.log('SHARE_PROJECTOR_WINDOW_PASS');

 await exec("document.getElementById('qr-toggle').click();return true");assert.equal(await exec("return document.getElementById('invite-qr').hidden&&document.getElementById('invite-qr').width===0"),true);await exec("document.getElementById('qr-toggle').click();return true");await wait(()=>exec("return !document.getElementById('invite-qr').hidden"),10000);

 const lanTabs=[],lanSizes=[];
 for(let i=0;i<3;i++){
  const tab=await wd('POST','/session/'+session+'/window/new',{type:'tab'});lanTabs.push(tab.handle);
  await switchTo(tab.handle);const initialRect=i===0?await wd('GET','/session/'+session+'/window/rect'):null;if(initialRect)await wd('POST','/session/'+session+'/window/rect',{width:390,height:844});await wd('POST','/session/'+session+'/url',{url:link});
  await wait(()=>exec("return !document.getElementById('join').disabled&&document.getElementById('code').value.length===32"));
  if(initialRect)assert.equal(await exec("return document.body.dataset.invited==='true'&&getComputedStyle(document.getElementById('viewer-setup')).order==='-1'"),true);
  await exec("document.getElementById('code').dispatchEvent(new KeyboardEvent('keydown',{key:'Enter',bubbles:true,cancelable:true}));return true");
  await wait(()=>exec("const v=document.getElementById('video');return v.videoWidth>0&&v.readyState>=2"),25000);
  assert.equal(await exec("return document.getElementById('host-setup').hidden&&!document.getElementById('viewer-setup').hidden&&document.getElementById('code').disabled&&document.getElementById('stop').textContent==='참여 종료'&&!document.getElementById('full').disabled&&document.getElementById('session-role').textContent.includes('수신자')"),true);
  if(initialRect){await wait(()=>exec("return document.body.classList.contains('lan-focus')"));assert.equal(await exec("return !document.getElementById('stop').disabled&&document.documentElement.scrollWidth<=window.innerWidth"),true);await exec("document.getElementById('focus-view').click();return true");await wd('POST','/session/'+session+'/window/rect',{width:initialRect.width,height:initialRect.height});console.log('SHARE_MOBILE_INVITE_AUTO_FOCUS_PASS');}
  lanSizes.push(await exec("const v=document.getElementById('video');return {width:v.videoWidth,height:v.videoHeight}"));
 }
 await switchTo(hostHandle);await wait(()=>exec("return document.getElementById('count').textContent.startsWith('3명')"),15000);
 await wait(()=>exec("return document.querySelectorAll('#slots .kick').length===3&&document.querySelector('#slots p')?.textContent.includes('RTT')"),15000);assert.equal(await exec("return document.getElementById('host-connected').textContent"),'3명');await wait(()=>exec("return document.getElementById('host-measured').textContent==='3/3명'"),15000);assert.match(await exec("return document.getElementById('host-bandwidth').textContent"),/Mbps/);assert.match(await exec("return document.getElementById('host-controls').textContent"),/6초 이내/);assert.match(await exec("return document.getElementById('host-remaining').textContent"),/^[0-9]{1,2}:[0-5][0-9]$/);await exec("window.__keptKick=document.querySelector('#slots .kick');return true");await sleep(3500);assert.equal(await exec("return window.__keptKick===document.querySelector('#slots .kick')"),true);console.log('SHARE_STABLE_HOST_CONTROLS_PASS');
 // Sender mute must reach the actual decoded video, not just hide the presenter preview.
 // Validate the normal visible user playback control, then require continuous decoded video.
 await switchTo(lanTabs[0]);await exec("document.getElementById('video').pause();return true");
 await wait(()=>exec("return !document.getElementById('viewer-play').hidden&&!document.getElementById('viewer-play').disabled"),5000);
 const playButton=await wd('POST','/session/'+session+'/element',{using:'css selector',value:'#viewer-play'});
 await wd('POST','/session/'+session+'/element/'+playButton['element-6066-11e4-a52e-4f735466cecf']+'/click',{});
 await wait(()=>exec("return !document.getElementById('video').paused&&document.getElementById('viewer-play').hidden"),10000);
 console.log('SHARE_VIEWER_PLAYBACK_RECOVERY_PASS');
 async function ensureViewerPlaying(){
  if(await exec("return document.getElementById('video').paused")){
   await wait(()=>exec("return !document.getElementById('video').paused||!document.getElementById('viewer-play').disabled"),5000);
   if(await exec("return document.getElementById('video').paused")){
    const el=await wd('POST','/session/'+session+'/element',{using:'css selector',value:'#viewer-play'});
    await wd('POST','/session/'+session+'/element/'+el['element-6066-11e4-a52e-4f735466cecf']+'/click',{});
   }
  }
  await wait(()=>exec("return !document.getElementById('video').paused"),10000);
 }
 // Verify the synthetic source actually advances before testing a pause.
 for(const [i,handle] of lanTabs.entries()){
  await switchTo(handle);
  await ensureViewerPlaying();const first=await exec("return document.getElementById('video').currentTime");
  try{await wait(()=>exec("return document.getElementById('video').currentTime>"+JSON.stringify(first+0.4)),15000);}catch(e){console.log('SHARE_BASELINE_MEDIA_STALL '+JSON.stringify({receiver:i+1,first,...await exec("const v=document.getElementById('video');return {time:v.currentTime,frames:v.getVideoPlaybackQuality?.().totalVideoFrames,paused:v.paused,visibility:document.visibilityState}")}));throw e;}
 }
 await switchTo(hostHandle);
 const pixelDark="const v=document.getElementById('video');if(!v.videoWidth||v.readyState<2)return false;const c=document.createElement('canvas');c.width=c.height=8;const x=c.getContext('2d');x.drawImage(v,0,0,8,8);const p=x.getImageData(0,0,8,8).data;return Array.from(p).every((n,i)=>i%4===3||n<=16)";
 await exec("document.getElementById('host-pause').click();return true");
 await wait(()=>exec("return !document.getElementById('video').srcObject.getVideoTracks()[0].enabled&&!document.getElementById('host-pause-note').hidden&&document.getElementById('host-pause').getAttribute('aria-pressed')==='true'&&!document.getElementById('host-pause').disabled"),15000);
 for(const [i,handle] of lanTabs.entries()){
  await switchTo(handle);
  await ensureViewerPlaying();await wait(()=>exec("return document.body.dataset.senderPaused==='true'&&!document.getElementById('sender-paused-note').hidden&&document.getElementById('freeze').disabled&&getComputedStyle(document.getElementById('video')).opacity==='0'"),12000);
  try{await wait(()=>exec(pixelDark),15000);}catch(e){
   console.log('SHARE_PAUSE_DECODE_DIAGNOSTIC '+JSON.stringify({receiver:i+1,...await exec("const v=document.getElementById('video');const c=document.createElement('canvas');c.width=c.height=8;const x=c.getContext('2d');x.drawImage(v,0,0,8,8);const p=x.getImageData(0,0,8,8).data;return {width:v.videoWidth,height:v.videoHeight,ready:v.readyState,mediaTime:v.currentTime,visibility:document.visibilityState,maxRgb:Math.max(...Array.from(p).filter((n,i)=>i%4!==3)),decodedFrames:v.getVideoPlaybackQuality?.().totalVideoFrames??null}")}));throw e;
  }
 }
 console.log('SHARE_PAUSE_RECEIVER_CONCEAL_PASS');
 await switchTo(hostHandle);
 assert.equal(await exec("return document.getElementById('count').textContent.startsWith('3명')"),true);
 await exec("document.getElementById('host-pause').click();return true");
 await wait(()=>exec("return document.getElementById('video').srcObject.getVideoTracks()[0].enabled&&document.getElementById('host-pause-note').hidden&&!document.getElementById('host-pause').disabled"),15000);
 for(const handle of lanTabs){await switchTo(handle);await ensureViewerPlaying();await wait(()=>exec("return document.body.dataset.senderPaused==='false'&&document.getElementById('sender-paused-note').hidden&&getComputedStyle(document.getElementById('video')).opacity==='1'"),12000);await wait(()=>exec(pixelDark.replace("if(!v.videoWidth)return false","if(!v.videoWidth||v.readyState<2)return false").replace("return Array.from(p).every","return !Array.from(p).every")),12000);}
 await switchTo(hostHandle);
 console.log('SHARE_PRESENTER_PAUSE_RESUME_MEDIA_PASS');
 // A cancelled native picker must not interrupt existing media. A successful picker must change actual received content.
 await exec("Object.defineProperty(navigator.mediaDevices,'getDisplayMedia',{configurable:true,value:async()=>{throw new DOMException('cancel','NotAllowedError')}});window.__oldShareTrack=document.getElementById('video').srcObject.getVideoTracks()[0];document.getElementById('host-switch').click();return true");
 await wait(()=>exec("return document.getElementById('status').textContent.includes('화면 변경 취소')&&!document.getElementById('host-switch').disabled"));
 assert.equal(await exec("return document.getElementById('video').srcObject.getVideoTracks()[0]===window.__oldShareTrack&&window.__oldShareTrack.readyState==='live'"),true);
 await exec("Object.defineProperty(navigator.mediaDevices,'getDisplayMedia',{configurable:true,value:async()=>{const c=document.createElement('canvas');c.width=640;c.height=360;const x=c.getContext('2d');let n=0;const draw=()=>{x.fillStyle='#b22714';x.fillRect(0,0,640,360);x.fillStyle='#fff';x.fillRect((n++*13)%500,20,40,40);};draw();const st=c.captureStream(10);clearInterval(window.__shareLanTimer);window.__shareLanTimer=setInterval(draw,100);return st;}});document.getElementById('host-switch').click();return true");
 await wait(()=>exec("return document.getElementById('status').textContent.includes('공유 화면 변경 완료')&&window.__oldShareTrack.readyState==='ended'&&!document.getElementById('host-switch').disabled"),15000);
 assert.equal(await exec("return document.getElementById('count').textContent.startsWith('3명')&&document.getElementById('invite').value==="+JSON.stringify(link)),true);
 const pixelRed="const v=document.getElementById('video');if(!v.videoWidth||v.readyState<2)return false;const c=document.createElement('canvas');c.width=c.height=8;const x=c.getContext('2d');x.drawImage(v,0,0,8,8);const p=x.getImageData(4,6,1,1).data;return p[0]>100&&p[0]>p[1]*2&&p[0]>p[2]*2";
 for(const handle of lanTabs){await switchTo(handle);await ensureViewerPlaying();await wait(()=>exec(pixelRed),15000);}
 await switchTo(hostHandle);console.log('SHARE_SOURCE_SWITCH_MEDIA_PASS');

 await exec("document.getElementById('lock-joins').click();return true");
 await wait(()=>exec("return document.getElementById('admission').textContent.startsWith('잠금')"));
 await exec("document.getElementById('rotate').click();return true");
 const rotated=await wait(()=>exec("const v=document.getElementById('invite').value;return v!=="+JSON.stringify(link)+"?v:null"));
 assert.notEqual(rotated,link);
 await exec("document.getElementById('join-display-open').click();return true");assert.equal(await exec("return document.getElementById('join-display').open&&document.getElementById('join-display-content').hidden&&document.getElementById('join-display-url').textContent===''&&document.getElementById('join-display-qr').width===0"),true);
 await exec("document.getElementById('join-display-close').click();return true");console.log('SHARE_JOIN_DISPLAY_LOCKED_PASS');
 await switchTo(projectorHandle);await wait(()=>exec("return document.getElementById('projector-content').hidden&&document.getElementById('projector-url').textContent===''&&document.getElementById('projector-qr').width===0"),10000);await switchTo(hostHandle);console.log('SHARE_PROJECTOR_CONCEAL_PASS');

 await wait(()=>exec("return !document.getElementById('invite-qr').hidden"),10000);
 // Every receiver is still active before the host stops the room.
 for(const handle of lanTabs){await switchTo(handle);assert.equal(await exec("return document.getElementById('video').srcObject!==null&&document.getElementById('video').videoWidth>0"),true);}
 await switchTo(lanTabs[0]);await wait(()=>exec("return !document.getElementById('zoom').disabled"));
 const oldRect=await wd('GET','/session/'+session+'/window/rect');
 await wd('POST','/session/'+session+'/window/rect',{width:390,height:844});
 assert.equal(await exec("document.getElementById('focus-view').click();return document.body.classList.contains('lan-focus')&&getComputedStyle(document.querySelector('.lan-setup')).display==='none'&&!document.getElementById('stop').disabled&&document.getElementById('focus-view').getAttribute('aria-pressed')==='true'&&document.documentElement.scrollWidth<=window.innerWidth"),true);
 assert.equal(await exec("document.getElementById('focus-view').click();return !document.body.classList.contains('lan-focus')&&document.getElementById('focus-view').getAttribute('aria-pressed')==='false'"),true);
 await wd('POST','/session/'+session+'/window/rect',{width:oldRect.width,height:oldRect.height});
 console.log('SHARE_NARROW_VIEW_FOCUS_PASS');
 assert.equal(await exec("const z=document.getElementById('zoom');z.value='150';z.dispatchEvent(new Event('change'));document.getElementById('freeze').click();return document.getElementById('screen').classList.contains('zoom-150')&&!document.getElementById('frozen').hidden"),true);
 assert.equal(await exec("return document.getElementById('viewer-health').dataset.state"),'frozen');
 assert.equal(await exec("return document.getElementById('viewer-diagnostic').dataset.state"),'frozen');assert.match(await exec("return document.getElementById('viewer-diagnostic').textContent"),/실시간 복귀/);assert.equal(await exec("document.getElementById('resume').click();return document.getElementById('frozen').hidden"),true);assert.notEqual(await exec("return document.getElementById('viewer-health').dataset.state"),'frozen');console.log('SHARE_VIEWER_FREEZE_LABEL_PASS');
 await switchTo(hostHandle);await exec("document.querySelector('#slots .kick').click();return true");
 await switchTo(lanTabs[0]);await wait(()=>exec("return document.getElementById('video').srcObject===null"),15000);
 assert.equal(await exec("return !document.body.classList.contains('lan-focus')&&document.getElementById('focus-view').hidden&&!document.getElementById('host-setup').hidden&&!document.getElementById('viewer-setup').hidden&&document.getElementById('full').disabled&&!document.getElementById('ended-guide').hidden"),true);
 assert.equal(await exec("return document.getElementById('viewer-diagnostic').dataset.state==='idle'&&document.getElementById('host-diagnostic').dataset.state==='idle'"),true);console.log('SHARE_DIAGNOSTIC_UI_PASS');
 assert.equal(await exec("return document.body.dataset.role==='idle'&&document.getElementById('screen').hidden&&document.getElementById('report-details').open&&document.getElementById('host-invitation').hidden"),true);console.log('SHARE_SIMPLIFIED_LAYOUT_PASS');console.log('SHARE_ROLE_GUIDANCE_PASS');
 await switchTo(hostHandle);await wait(()=>exec("return document.getElementById('count').textContent.startsWith('2명')"),15000);assert.equal(await exec("return document.getElementById('host-connected').textContent"),'2명');console.log('SHARE_HOST_SUMMARY_PASS');
 // Manual rejoin must honor both rotated invite and admission lock, then create a fresh slot.
 await switchTo(lanTabs[0]);assert.equal(await exec("return !document.getElementById('rejoin-guide').hidden&&document.getElementById('code').value===''"),true);
 await exec("document.getElementById('code').value="+JSON.stringify(link)+";document.getElementById('join').click();return true");await wait(()=>exec("return !document.getElementById('join').disabled&&document.getElementById('status').textContent.includes('최신 링크')"),15000);
 await exec("document.getElementById('code').value="+JSON.stringify(rotated)+";document.getElementById('join').click();return true");await wait(()=>exec("return !document.getElementById('join').disabled&&document.getElementById('status').textContent.includes('잠겨')"),15000);assert.equal(await exec("return !document.getElementById('previous-report').disabled"),true);await exec("const oldURL=URL.createObjectURL,oldClick=HTMLAnchorElement.prototype.click;URL.createObjectURL=b=>{window.__prev=null;b.text().then(t=>window.__prev=t);return oldURL.call(URL,b)};HTMLAnchorElement.prototype.click=function(){window.__prevName=this.download};try{document.getElementById('previous-report').click()}finally{URL.createObjectURL=oldURL;HTMLAnchorElement.prototype.click=oldClick}return true");const previous=await wait(()=>exec("return window.__prev?{name:window.__prevName,data:JSON.parse(window.__prev)}:null"));assert.equal(previous.name,'SHARE-lan-viewer-previous.json');assert.equal(previous.data.result,'video-observed');assert.equal(previous.data.admissionSlot,1);console.log('SHARE_PREVIOUS_REPORT_PASS');
 await switchTo(hostHandle);assert.equal(await exec("return document.getElementById('host-connected').textContent"),'2명');await exec("document.getElementById('lock-joins').click();return true");await wait(()=>exec("return document.getElementById('admission').textContent==='신규 참여 허용'"),15000);
 await switchTo(lanTabs[0]);await exec("document.getElementById('code').value="+JSON.stringify(rotated)+";document.getElementById('join').click();return true");await wait(()=>exec("const v=document.getElementById('video');return v.srcObject!==null&&v.videoWidth>0"),25000);assert.equal(await exec("return document.getElementById('rejoin-guide').hidden"),true);
 await switchTo(hostHandle);await wait(()=>exec("return document.getElementById('host-connected').textContent==='3명'&&!!document.querySelector('#slots .kick[data-id=\"4\"]')"),15000);console.log('SHARE_MANUAL_REJOIN_POLICY_PASS');
 await exec("document.getElementById('join-display-open').click();return true");await wait(()=>exec("return document.getElementById('join-display').open"),10000);
 assert.equal(await exec("document.getElementById('stop').click();clearInterval(window.__shareLanTimer);return document.getElementById('video').srcObject===null&&document.getElementById('invite').value===''&&document.getElementById('invite-qr').hidden&&document.getElementById('invite-qr').width===0&&!document.getElementById('join-display').open&&document.getElementById('join-display-url').textContent===''&&document.getElementById('join-display-qr').width===0&&document.getElementById('host').disabled&&document.getElementById('stop').disabled"),true);await wait(()=>exec("return document.getElementById('host').disabled===false&&!document.getElementById('report').disabled"));console.log('SHARE_IMMEDIATE_CONCEAL_PASS');await wait(async()=>!(await handles()).includes(projectorHandle),10000);console.log('SHARE_PROJECTOR_CLOSE_PASS');
 console.log('SHARE_LAN_OPERATIONS_PASS');
 for(const handle of lanTabs){await switchTo(handle);await wait(()=>exec("return document.getElementById('video').srcObject===null"),15000);await wd('DELETE','/session/'+session+'/window');}
 await switchTo(hostHandle);
 await wd('POST','/session/'+session+'/url',{url:lanOrigin+'/field-review.html'});await wait(()=>exec("return !!document.getElementById('review')"));await exec("const put=(id)=>{const d=new DataTransfer();d.items.add(new File(['{}'],'test.json',{type:'application/json'}));document.getElementById(id).files=d.files;};put('host-file');put('viewer-files');document.getElementById('confirmed').click();const old=File.prototype.text;File.prototype.text=function(){return new Promise(r=>setTimeout(()=>old.call(this).then(r),350));};document.getElementById('review').click();document.getElementById('expected').value='3';document.getElementById('expected').dispatchEvent(new Event('change'));return true");await sleep(800);assert.equal(await exec("return document.getElementById('save').disabled&&!document.getElementById('confirmed').checked&&document.getElementById('output').textContent.includes('다시 점검')"),true);await exec("document.getElementById('reset').click();return true");assert.equal(await exec("return document.getElementById('save').disabled&&document.getElementById('host-file').files.length===0&&document.getElementById('viewer-files').files.length===0"),true);assert.equal(await exec("return document.getElementById('review-summary').hidden&&document.getElementById('review-receivers').children.length===0"),true);
 await exec("const put=(id)=>{const d=new DataTransfer();d.items.add(new File(['{}'],'test.json',{type:'application/json'}));document.getElementById(id).files=d.files;};put('host-file');put('viewer-files');document.getElementById('review').click();return true");await wait(()=>exec("return !document.getElementById('review-summary').hidden&&!document.getElementById('save').disabled"),10000);
 assert.equal(await exec("return document.getElementById('review-decision').textContent.includes('추가 증빙')&&document.getElementById('review-missing').textContent==='0 / 1명'&&document.getElementById('review-actions').children.length>0"),true);
 await exec("document.getElementById('reset').click();return true");assert.equal(await exec("return document.getElementById('review-summary').hidden&&document.getElementById('review-actions').children.length===0&&document.getElementById('save').disabled"),true);
 console.log('SHARE_FIELD_REVIEW_SUMMARY_PASS');console.log('SHARE_FIELD_REVIEW_REVISION_PASS');
 console.log('SHARE_LAN_AUTO_JOIN_PASS '+JSON.stringify({viewers:3,dimensions:lanSizes}));
 await navigate('auto.html');assert.equal(await exec("return document.getElementById('host').disabled&&document.getElementById('join').disabled"),true);
 console.log('SHARE_AUTO_DISABLED_PASS');
}finally{
 if(session)try{await wd('DELETE','/session/'+session);}catch{}
 driver.kill();server.closeAllConnections();server.close();lanServer.closeAllConnections();lanServer.close();
}
