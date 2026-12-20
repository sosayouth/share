import {readFile} from 'node:fs/promises';
import {createWebSignal,memoryWebStore} from '../server/web-signal.js';
import {chromium} from 'playwright';
const store=memoryWebStore({verifyPresenter:async(org,pin)=>org==='sosa'&&pin==='111111'});
const handler=createWebSignal({enabled:true,origin:'https://sosayouth.github.io',hostKey:'a'.repeat(64),store,requirePresenterPin:true});
const b=await chromium.launch({...(process.env.CHROME_BIN?{executablePath:process.env.CHROME_BIN}:{}),headless:true,args:['--no-sandbox','--disable-dev-shm-usage','--disable-background-timer-throttling','--disable-renderer-backgrounding']});
const context=await b.newContext({viewport:{width:1100,height:800}});
let errors=[];
await context.addInitScript(()=>{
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
async function page(url='https://sosayouth.github.io/share/'){const p=await context.newPage();p.on('pageerror',e=>{errors.push(e.message);console.log('PAGE ERROR',e.message);});p.on('console',m=>{if(m.type()==='error')console.log('BROWSER ERROR',m.text());});await p.goto(url);await p.locator('#host').waitFor();try{await until(()=>p.locator('#host').isEnabled(),15000);}catch(e){console.log('READINESS',await p.locator('#ready-output').textContent(),await p.locator('#network-mode-banner').textContent());throw e;}return p;}
try{
 const mobile=await context.newPage();await mobile.setViewportSize({width:390,height:844});await mobile.goto('https://sosayouth.github.io/share/?receiver-only-test=1');await until(()=>mobile.locator('#join').isEnabled());if(!await mobile.locator('#key').isDisabled()||!await mobile.locator('#host').isDisabled()||!await mobile.locator('#host-capability-notice').isVisible()||!await mobile.locator('#network-mode-banner').textContent().then(t=>t.includes('수신만 가능'))||!await mobile.locator('#viewer-name').isEnabled())throw Error('Receiver-only browser capability notice regression');await mobile.close();console.log('PASS receiver-only browser: visible guidance, presenter blocked, viewer enabled');
 const hosts=[];
 for(let i=1;i<=3;i++){
 const p=await page();hosts.push(p);await p.selectOption('#organization','sosa');await p.fill('#presenter-name','테스트 발표자 '+i);await p.fill('#room-title','테스트 공유방 '+i);await p.selectOption('#host-channel',String(i));await p.fill('#key','111111');await p.fill('#participation-code',String(123450+i));await p.click('#host');await until(async()=>!!await p.locator('#invite').inputValue());console.log('host',i,'started');
 }
 const viewers=[];
 for(let i=1;i<=3;i++){
 const invite=await hosts[i-1].locator('#invite').inputValue();
 const v=await page(i===3?invite:undefined);viewers.push(v);if(i===3)await v.setViewportSize({width:390,height:844});
 if(i!==3)await v.fill('#code',String(123450+i));
 await v.click('#lookup-room');await until(async()=>(await v.locator('#room-info').textContent()).includes('테스트 공유방 '+i));await v.fill('#viewer-name','수신자 시험 '+i);await v.click('#join');await until(()=>v.locator('#video').evaluate(el=>el.videoWidth>0),25000);
 console.log('actual local synthetic WebRTC video channel',i,await v.locator('#video').evaluate(x=>x.videoWidth));
 }
 const soakMinutes=Number(process.env.SHARE_SOAK_MINUTES??0);
 if(!Number.isInteger(soakMinutes)||soakMinutes<0||soakMinutes>120)throw Error('Invalid soak duration');
 if(soakMinutes){
  const frames=async v=>v.locator('#video').evaluate(el=>({frames:el.getVideoPlaybackQuality().totalVideoFrames,time:el.currentTime,width:el.videoWidth}));
  let last=await Promise.all(viewers.map(frames));const began=Date.now();
  while(Date.now()-began<soakMinutes*60000){
   await new Promise(r=>setTimeout(r,30000));
   const current=await Promise.all(viewers.map(frames));
   for(let i=0;i<3;i++)if(current[i].width<=0||current[i].frames<=last[i].frames||current[i].time<=last[i].time)throw Error('Video stalled in channel '+(i+1));
   last=current;
   if(Math.floor((Date.now()-began)/30000)%10===0)console.log('SOAK sample',Math.floor((Date.now()-began)/60000),'minutes; three streams advanced');
  }
  console.log('PASS real elapsed synthetic three-channel video soak',Math.round((Date.now()-began)/1000),'seconds');
 }
 await hosts[0].click('#stop');await until(async()=>(await hosts[0].locator('#status').textContent()).includes('종료'));
 const state=store.inspect();if(!state.channels[2].room||!state.channels[3].room||state.channels[1].room)throw Error('stop leaks channels');
 for(const v of viewers.slice(1))if(!await v.locator('#video').evaluate(x=>x.videoWidth>0))throw Error('other channel video unavailable');
 if(errors.length)throw Error(errors.join(';'));
 console.log('PASS: three host and three viewer browser setup; code and link, mobile viewport, frame and independent termination');
}finally{await b.close();}
