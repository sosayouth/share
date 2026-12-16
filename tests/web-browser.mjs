// Cross-origin, two independent Chromium sessions, local test endpoints only.
import assert from 'node:assert/strict';
import http from 'node:http';
import {readFile} from 'node:fs/promises';
import {once} from 'node:events';
import {spawn} from 'node:child_process';
import {createWebSignal,memoryWebStore} from '../server/web-signal.js';
import {createWebStateStore} from '../server/web-state-adapter.js';
const approved='https://sosayouth.github.io',productionApi='https://yopweozdrvhfiiqohkwe.supabase.co',key='a'.repeat(64);
const port=Number(process.env.SHARE_CI_PG_PORT);
let sql=null,admin=null,store=memoryWebStore();
let inspect=async()=>store.inspect();
if(process.env.SHARE_CI_PG_PORT){
 if(process.env.CI!=='true'||!Number.isInteger(port)||port<1||port>65535)throw Error('Isolated CI database required');
 const {default:postgres}=await import('postgres');
 const config={host:'127.0.0.1',port,database:'postgres',max:2,prepare:false,connect_timeout:5,idle_timeout:5};
 sql=postgres({...config,username:'share_web_executor',password:'ci-web-executor-only'});
 admin=postgres({...config,username:'postgres',password:'ci-only-password'});
 await admin`update share_web_private.state set payload='{}'::jsonb where id=1`;
 store=createWebStateStore(sql);
 inspect=async()=>{const [r]=await admin`select payload from share_web_private.state where id=1`;return r.payload;};
}
const handler=createWebSignal({enabled:true,origin:approved,hostKey:key,store});
let webOrigin='',apiOrigin='',enabled=false,serverReady=true,calls=0,stage='startup';
const api=http.createServer(async(req,res)=>{
 try{
  if(req.headers.origin!==webOrigin||req.url!=='/functions/v1/share-web-signal'){res.writeHead(403);return res.end();}
  calls++;const chunks=[];for await(const c of req)chunks.push(c);
  const headers=new Headers();for(const [k,v] of Object.entries(req.headers))if(typeof v==='string')headers.set(k,v);
  headers.set('origin',approved);
  const activeHandler=serverReady?handler:createWebSignal();
  const response=await activeHandler(new Request(productionApi+req.url,{method:req.method,headers,...(req.method==='POST'?{body:Buffer.concat(chunks)}:{})}));
  const out=Object.fromEntries(response.headers);out['access-control-allow-origin']=webOrigin;
  res.writeHead(response.status,out);res.end(Buffer.from(await response.arrayBuffer()));
 }catch{res.writeHead(500);res.end();}
});
api.listen(0,'127.0.0.1');await once(api,'listening');apiOrigin='http://127.0.0.1:'+api.address().port;
const web=http.createServer(async(req,res)=>{
 try{
  if(req.method!=='GET'||!/^\/share\/(?:[a-zA-Z0-9_.-]+\/)*[a-zA-Z0-9_.-]+$/.test(req.url)||req.url.includes('..')){res.writeHead(404);return res.end();}
  const p=req.url.slice(7);let data=await readFile(new URL('../dist/web/'+p,import.meta.url),'utf8');
  // Test fixture only: substitute loopback origins, never modify or publish build files.
  if(p==='src/web-config.js'&&enabled)data='export const WEB_CONFIG={enabled:true,endpoint:'+JSON.stringify(apiOrigin+'/functions/v1/share-web-signal')+',publishableKey:"sb_publishable_test"};';
  if(p==='src/lan.js'||p==='src/connection-check.js')data=data.replaceAll(approved,webOrigin);
  if(p==='src/web-transport.js'||p.endsWith('.html'))data=data.replaceAll(productionApi,apiOrigin);
  res.writeHead(200,{'Content-Type':p.endsWith('.html')?'text/html; charset=utf-8':p.endsWith('.css')?'text/css; charset=utf-8':'text/javascript; charset=utf-8','Cache-Control':'no-store'});res.end(data);
 }catch{res.writeHead(404);res.end();}
});
web.listen(0,'127.0.0.1');await once(web,'listening');webOrigin='http://127.0.0.1:'+web.address().port;
const driver=spawn('chromedriver',['--port=9516','--allowed-ips=127.0.0.1'],{stdio:'ignore'}),sessions=[];
const sleep=ms=>new Promise(r=>setTimeout(r,ms));
async function wd(method,path,body){const r=await fetch('http://127.0.0.1:9516'+path,{method,headers:{'Content-Type':'application/json'},...(body===undefined?{}:{body:JSON.stringify(body)}),signal:AbortSignal.timeout(20000)});const j=await r.json();if(!r.ok||j.value?.error)throw Error('WebDriver '+JSON.stringify(j.value).slice(0,500));return j.value;}
async function wait(fn,ms=25000){const start=Date.now();while(Date.now()-start<ms){const v=await fn();if(v)return v;await sleep(200);}throw Error('Web rebuild browser timeout: '+stage);}
async function browser(){const s=await wd('POST','/session',{capabilities:{alwaysMatch:{browserName:'chrome','goog:chromeOptions':{args:['--headless=new','--disable-dev-shm-usage','--mute-audio']}}}});sessions.push(s.sessionId);const base='/session/'+s.sessionId;return {nav:url=>wd('POST',base+'/url',{url}),exec:script=>wd('POST',base+'/execute/sync',{script,args:[]}),click:async id=>{const el=await wd('POST',base+'/element',{using:'css selector',value:'#'+id});const idValue=el?.['element-6066-11e4-a52e-4f735466cecf']??el?.ELEMENT;if(typeof idValue!=='string'||!idValue)throw Error('WebDriver returned no valid element reference: '+id);return wd('POST',base+'/element/'+encodeURIComponent(idValue)+'/click',{});}};}
try{
 await wait(async()=>{try{return (await wd('GET','/status')).ready;}catch{return false;}},10000);
 const host=await browser();await host.nav(webOrigin+'/share/lan.html');await wait(()=>host.exec("return document.getElementById('network-mode-banner').textContent.includes('아직 활성화되지')"));
 assert.equal(await host.exec("return document.getElementById('host').disabled&&document.getElementById('join').disabled"),true);assert.equal(calls,0);
 stage='preflight disabled';await host.nav(webOrigin+'/share/connection-check.html');
 await wait(()=>host.exec("return document.getElementById('connection-result').textContent.includes('비활성')"));assert.equal(calls,0);
 stage='preflight enabled';enabled=true;await host.nav(webOrigin+'/share/connection-check.html');
 await wait(()=>host.exec("return document.getElementById('connection-result').textContent.includes('사전점검 통과')"));
 assert.equal((await inspect())?.room??null,null);console.log('SHARE_WEB_PREFLIGHT_PASS');
 stage='host preflight unavailable';serverReady=false;await host.nav(webOrigin+'/share/lan.html');
 await wait(()=>host.exec("return document.getElementById('ready-output').textContent.includes('응답 미확인')"));
 assert.equal(await host.exec("return document.getElementById('host').disabled&&document.getElementById('join').disabled"),true);
 assert.equal((await inspect())?.room??null,null);
 stage='host preflight recovery';serverReady=true;await host.exec("document.getElementById('check-ready').click();return true");
 await wait(()=>host.exec("return !document.getElementById('host').disabled&&!document.getElementById('join').disabled"));
 console.log('SHARE_WEB_CAPTURE_GATE_PASS');
 stage='host startup';
 await host.exec("const c=document.createElement('canvas');c.width=640;c.height=360;const x=c.getContext('2d');let n=0;const draw=()=>{x.fillStyle='#124563';x.fillRect(0,0,640,360);x.fillStyle='#fff';x.fillRect((n++*13)%500,20,80,80);};draw();window.__fixture=setInterval(draw,100);Object.defineProperty(navigator.mediaDevices,'getDisplayMedia',{configurable:true,value:async()=>c.captureStream(10)});document.getElementById('key').value="+JSON.stringify(key)+";return true");
 await host.click('host');
 const link=await wait(()=>host.exec("return document.getElementById('invite').value||null"));
 assert.ok(link.startsWith(webOrigin+'/share/lan.html#room='));
 await wait(()=>host.exec("const c=document.getElementById('invite-qr');return !c.hidden&&c.width>0"));
 stage='viewer join';const viewer=await browser();await viewer.nav(link);
 await wait(()=>viewer.exec("return !document.getElementById('join').disabled&&document.getElementById('code').value.length===32"));await viewer.click('join');
 await wait(()=>viewer.exec("return document.getElementById('video').videoWidth>0&&document.getElementById('video').readyState>=2"),40000);
 if(await viewer.exec("return document.getElementById('video').paused"))await viewer.click('viewer-play');
 const initial=await viewer.exec("return document.getElementById('video').currentTime");
 await wait(()=>viewer.exec("return document.getElementById('video').currentTime>"+JSON.stringify(initial+0.4)));
 await wait(()=>host.exec("return document.getElementById('count').textContent.startsWith('1명')"));
 stage='lock';await host.click('lock-joins');await wait(()=>host.exec("return document.getElementById('admission').textContent.startsWith('잠금')"));
 stage='pause';await host.click('host-pause');
 await wait(()=>viewer.exec("return document.body.dataset.senderPaused==='true'&&getComputedStyle(document.getElementById('video')).opacity==='0'"));
 const pixels="const v=document.getElementById('video');if(!v.videoWidth||v.readyState<2)return false;const c=document.createElement('canvas');c.width=c.height=8;const x=c.getContext('2d');x.drawImage(v,0,0,8,8);const p=x.getImageData(0,0,8,8).data;return Array.from(p).every((n,i)=>i%4===3||n<=16)";
 await wait(()=>viewer.exec(pixels));
 stage='resume';await host.click('host-pause');
 await wait(()=>viewer.exec("return document.body.dataset.senderPaused==='false'"));
 await wait(()=>viewer.exec(pixels.replace("return Array.from(p).every","return !Array.from(p).every")));
 stage='stop';await host.click('stop');await wait(()=>viewer.exec("return document.getElementById('video').srcObject===null"),40000);await wait(async()=> (await inspect())?.room===null);
 console.log('SHARE_WEB_CROSS_ORIGIN_MEDIA_PASS '+JSON.stringify({browserSessions:2,requests:calls,realMedia:true,localFixture:true,persistentPostgres:!!sql,productionConnected:false}));
}catch(e){console.log('SHARE_WEB_BROWSER_FAILURE '+JSON.stringify({stage,calls,roomActive:!!(await inspect().catch(()=>null))?.room}));throw e;}finally{for(const id of sessions)await wd('DELETE','/session/'+id).catch(()=>{});driver.kill();web.close();api.close();await Promise.allSettled([sql?.end({timeout:2}),admin?.end({timeout:2})]);}
