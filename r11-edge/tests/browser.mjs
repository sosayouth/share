import {readFile} from 'node:fs/promises';
import {createWebSignal,memoryWebStore} from '../server/web-signal.js';
import {chromium} from 'playwright';
import assert from 'node:assert/strict';
import jsQR from 'jsqr';
import pngjs from 'pngjs';
const {PNG}=pngjs;
const store=memoryWebStore({verifyPresenter:async(org,pin)=>org==='sosa'&&pin==='111111'});
const handler=createWebSignal({enabled:true,origin:'https://sosayouth.github.io',hostKey:'a'.repeat(64),store,requirePresenterPin:true});
const b=await chromium.launch({...(process.env.CHROME_BIN?{executablePath:process.env.CHROME_BIN}:{}),headless:true,args:['--no-sandbox','--disable-dev-shm-usage','--disable-background-timer-throttling','--disable-renderer-backgrounding']});
const context=await b.newContext({viewport:{width:1100,height:800}});
let errors=[];
await context.addInitScript(()=>{
 const Native=window.RTCPeerConnection;window.RTCPeerConnection=class extends Native{constructor(config){super(config);(window.__iceConfigAudit??=[]).push(config);}};
 if(location.search.includes('receiver-only-test')){Object.defineProperty(navigator.mediaDevices,'getDisplayMedia',{value:undefined});return;}
 Object.defineProperty(navigator.mediaDevices,'getDisplayMedia',{value:async()=>{
 const canvas=document.createElement('canvas');canvas.width=640;canvas.height=360;const ctx=canvas.getContext('2d');let n=0;setInterval(()=>{ctx.fillStyle=['red','blue','green'][Math.floor(n++/10)%3];ctx.fillRect(0,0,640,360);ctx.fillStyle='white';ctx.font='30px sans-serif';ctx.fillText(String(n),20,50);},100);return canvas.captureStream(10);
 }});
});
await context.route('https://sosayouth.github.io/share/**',async route=>{
 const pathname=new URL(route.request().url()).pathname.replace('/share/','')||'index.html';
 try{const data=await readFile(new URL('../../docs/'+pathname,import.meta.url));await route.fulfill({status:200,contentType:pathname.endsWith('.html')?'text/html':pathname.endsWith('.css')?'text/css':'text/javascript',body:data});}catch{await route.fulfill({status:404,body:''});}
});
await context.route('https://yopweozdrvhfiiqohkwe.supabase.co/functions/v1/share-web-signal-r11',async route=>{
 const req=route.request(),headers=new Headers(req.headers());headers.set('origin','https://sosayouth.github.io');headers.set('content-type','application/json');const result=await handler(new Request(req.url(),{method:req.method(),headers,...(req.method()==='POST'?{body:req.postData()}: {})}));await route.fulfill({status:result.status,headers:Object.fromEntries(result.headers),body:await result.text()});
});
async function until(fn,timeout=20000){const end=Date.now()+timeout;while(Date.now()<end){if(await fn())return;await new Promise(r=>setTimeout(r,200));}throw Error('Timed out waiting for browser state: '+fn.toString());}
async function decodeQr(page,id){const canvas=page.locator('#'+id);await until(()=>canvas.isVisible());const png=PNG.sync.read(await canvas.screenshot());const value=jsQR(new Uint8ClampedArray(png.data),png.width,png.height,{inversionAttempts:'dontInvert'});assert.ok(value?.data,'QR screenshot could not be decoded: '+id);return new URL(value.data);}
async function page(url='https://sosayouth.github.io/share/'){const p=await context.newPage();p.on('pageerror',e=>{errors.push(e.message);console.log('PAGE ERROR',e.message);});p.on('console',m=>{if(m.type()==='error')console.log('BROWSER ERROR',m.text());});await p.goto(url);await p.locator('#host').waitFor();try{await until(()=>p.locator('#host').isEnabled(),15000);}catch(e){console.log('READINESS',await p.locator('#ready-output').textContent(),await p.locator('#network-mode-banner').textContent());throw e;}return p;}
try{
 const mobile=await context.newPage();await mobile.setViewportSize({width:390,height:844});await mobile.goto('https://sosayouth.github.io/share/?receiver-only-test=1');await until(()=>mobile.locator('#join').isEnabled());if(!await mobile.locator('#key').isDisabled()||!await mobile.locator('#host').isDisabled()||!await mobile.locator('#host-capability-notice').isVisible()||!await mobile.locator('#network-mode-banner').textContent().then(t=>t.includes('수신만 가능'))||!await mobile.locator('#viewer-name').isEnabled())throw Error('Receiver-only browser capability notice regression');if(await mobile.locator('#admin-panel').isVisible()||await mobile.locator('#lan-view-panel').isVisible()||await mobile.locator('#check-ready').isVisible())throw Error('Technical content exposed on normal entry');await mobile.click('#admin-open');if(!await mobile.locator('#admin-panel').isVisible())throw Error('Admin dialog not opened');await mobile.locator('#environment-details summary').click();if(!await mobile.locator('#ready-output').isVisible())throw Error('Readiness details unavailable');await mobile.click('#admin-close');if(await mobile.locator('#admin-panel').isVisible())throw Error('Admin dialog not closed');await until(async()=>mobile.locator('.channel-card').count().then(n=>n===3));const palette=await mobile.locator('.channel-card').evaluateAll(els=>els.map(e=>getComputedStyle(e).getPropertyValue('--ch').trim()));if(new Set(palette).size!==3||!await mobile.evaluate(()=>document.documentElement.scrollWidth<=innerWidth))throw Error('Youth palette or mobile layout regression');await mobile.close();console.log('PASS youth palette and mobile layout');console.log('PASS receiver-only browser: visible guidance, presenter blocked, viewer enabled');
 const hosts=[];
 for(let i=1;i<=3;i++){
 const p=await page();hosts.push(p);await p.selectOption('#organization','sosa');await p.fill('#presenter-name','테스트 발표자 '+i);await p.fill('#room-title','테스트 공유방 '+i);await p.selectOption('#host-channel',String(i));await p.fill('#key','111111');await p.fill('#participation-code',String(123450+i));await p.click('#host');await until(async()=>!!await p.locator('#invite').inputValue());console.log('host',i,'started');
 }
 const decoded=await decodeQr(hosts[1],'invite-qr');const copy=new URL(await hosts[1].locator('#invite').inputValue());assert.equal(decoded.hash,copy.hash);assert.equal(decoded.searchParams.get('join'),'123452');
 await hosts[1].click('#join-display-open');const large=await decodeQr(hosts[1],'join-display-qr');assert.equal(large.href,decoded.href);
 const [popup]=await Promise.all([context.waitForEvent('page'),hosts[1].click('#join-display-window')]);const projected=await decodeQr(popup,'projector-qr');assert.equal(projected.href,decoded.href);await popup.close();await hosts[1].click('#join-display-close');console.log('PASS independently decoded actual three QR surfaces; same copied fragment and short alias');
 const viewers=[];
 for(let i=1;i<=3;i++){
 const invite=await hosts[i-1].locator('#invite').inputValue();
 const v=await page(i===3?invite:i===2?decoded.href:undefined);viewers.push(v);if(i>=2)await v.setViewportSize({width:390,height:844});
 if(i===1)await v.fill('#code',String(123450+i));if(i===2)assert.equal(await v.locator('#code').inputValue(),copy.hash.slice(6));
 if(i===1)await v.locator('#code').press('Tab');await until(async()=>(await v.locator('#room-info').textContent()).includes('테스트 공유방 '+i));assert.equal(await v.locator('#viewer-channel').inputValue(),String(i));assert.ok(await v.locator('#viewer-channel').isDisabled());console.log('PASS automatic channel resolution before join',i);await v.fill('#viewer-name','수신자 시험 '+i);await v.click('#join');await until(()=>v.locator('#video').evaluate(el=>el.videoWidth>0),25000);
 assert.ok(await v.evaluate(()=>window.__iceConfigAudit?.some(c=>c.iceServers?.some(s=>s.urls.includes('stun:stun.cloudflare.com:3478')))));assert.ok(await hosts[i-1].evaluate(()=>window.__iceConfigAudit?.some(c=>c.iceServers?.some(s=>s.urls.includes('stun:stun.cloudflare.com:3478')))));console.log('actual local synthetic WebRTC video channel',i,await v.locator('#video').evaluate(x=>x.videoWidth));
 }
 const fallback=new URL(decoded);fallback.hash='';fallback.searchParams.set('utm_source','scanner');fallback.searchParams.set('receiver-only-test','1');const fv=await context.newPage();await fv.setViewportSize({width:390,height:844});await fv.goto(fallback.href);await until(()=>fv.locator('#join').isEnabled());assert.equal(await fv.locator('#code').inputValue(),'123452');await until(async()=>await fv.locator('#viewer-channel').inputValue()==='2');assert.ok(await fv.locator('#viewer-channel').isDisabled());assert.ok(await fv.locator('#viewer-copy-invite').isVisible());await fv.fill('#viewer-name','QR 대체 경로');await fv.click('#join');await until(()=>fv.locator('#video').evaluate(el=>el.videoWidth>0&&el.getVideoPlaybackQuality().totalVideoFrames>0),25000);console.log('PASS QR fragment removed plus scanner query parameters; actual synthetic video frame received');await fv.click('#stop');await fv.close();
 await hosts[0].click('#stop');await until(async()=>(await hosts[0].locator('#status').textContent()).includes('종료'));
 if(!await hosts[0].locator('#attendance-download').isVisible()||!await hosts[0].locator('#attendance-download').isEnabled()||await hosts[0].locator('#admin-panel').isVisible())throw Error('Attendance or technical visibility regression after stop');await hosts[0].click('#admin-open');await hosts[0].locator('#report-details summary').click();if(!await hosts[0].locator('#report').isEnabled())throw Error('Technical report unavailable after stop');await hosts[0].click('#admin-close');
 const state=store.inspect();if(!state.channels[2].room||!state.channels[3].room||state.channels[1].room)throw Error('stop leaks channels');
 for(const v of viewers.slice(1))if(!await v.locator('#video').evaluate(x=>x.videoWidth>0))throw Error('other channel video unavailable');
 if(errors.length)throw Error(errors.join(';'));
 console.log('PASS: three host and three viewer browser setup; code and link, mobile viewport, frame and independent termination');
}finally{await b.close();}
