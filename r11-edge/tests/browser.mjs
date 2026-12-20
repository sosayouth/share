import {readFile} from 'node:fs/promises';
import {createWebSignal,memoryWebStore} from '../server/web-signal.js';
import {chromium} from 'playwright';
const store=memoryWebStore({verifyPresenter:async(org,pin)=>org==='sosa'&&pin==='111111'});
const handler=createWebSignal({enabled:true,origin:'https://sosayouth.github.io',hostKey:'a'.repeat(64),store,requirePresenterPin:true});
const b=await chromium.launch({...(process.env.CHROME_BIN?{executablePath:process.env.CHROME_BIN}:{}),headless:true,args:['--no-sandbox','--disable-dev-shm-usage','--disable-background-timer-throttling','--disable-renderer-backgrounding']});
const context=await b.newContext({viewport:{width:1100,height:800}});
let errors=[];
await context.addInitScript(()=>{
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
async function page(){const p=await context.newPage();p.on('pageerror',e=>{errors.push(e.message);console.log('PAGE ERROR',e.message);});p.on('console',m=>{if(m.type()==='error')console.log('BROWSER ERROR',m.text());});await p.goto('https://sosayouth.github.io/share/');await p.locator('#host').waitFor();try{await until(()=>p.locator('#host').isEnabled(),15000);}catch(e){console.log('READINESS',await p.locator('#ready-output').textContent(),await p.locator('#network-mode-banner').textContent());throw e;}return p;}
try{
 const hosts=[];
 for(let i=1;i<=3;i++){
 const p=await page();hosts.push(p);await p.selectOption('#organization','sosa');await p.fill('#presenter-name','테스트 발표자 '+i);await p.fill('#room-title','테스트 공유방 '+i);await p.selectOption('#host-channel',String(i));await p.fill('#key','111111');await p.fill('#participation-code',String(123450+i));await p.click('#host');await until(async()=>!!await p.locator('#invite').inputValue());console.log('host',i,'started');
 }
 const v=await page();await v.fill('#code','123452');await v.click('#lookup-room');await until(async()=>(await v.locator('#room-info').textContent()).includes('테스트 공유방 2'));await v.fill('#viewer-name','수신자 시험');await v.click('#join');await until(()=>v.locator('#video').evaluate(el=>el.videoWidth>0),25000);
 console.log('actual local synthetic WebRTC video channel 2',await v.locator('#video').evaluate(x=>x.videoWidth));
 await hosts[0].click('#stop');await until(async()=>(await hosts[0].locator('#status').textContent()).includes('종료'));
 const state=store.inspect();if(!state.channels[2].room||!state.channels[3].room||state.channels[1].room)throw Error('stop leaks channels');
 if(errors.length)throw Error(errors.join(';'));
 console.log('PASS: three host browser setup; viewer lookup, frame and independent termination');
}finally{await b.close();}
