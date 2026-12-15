import assert from 'node:assert/strict';
import http from 'node:http';
import {readFile} from 'node:fs/promises';
import {spawn} from 'node:child_process';
import {once} from 'node:events';
const root=new URL('../',import.meta.url);
const allowed=new Set(['group.html','direct.html','auto.html','index.html','style.css','src/direct-protocol.js','src/direct-group.js','src/browser-selftest.js','src/group.js','src/field-diagnostics.js','src/direct.js','src/auto.js','src/auto-config.js','src/auto-session.js','src/signal-client.js','dist/portable/group.html','dist/portable/direct.html','dist/portable/index.html']);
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
 const s=await wd('POST','/session',{capabilities:{alwaysMatch:{browserName:'chrome','goog:chromeOptions':{args:['--headless=new','--disable-dev-shm-usage','--mute-audio']}}}});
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
 await navigate('auto.html');assert.equal(await exec("return document.getElementById('host').disabled&&document.getElementById('join').disabled"),true);
 console.log('SHARE_AUTO_DISABLED_PASS');
}finally{
 if(session)try{await wd('DELETE','/session/'+session);}catch{}
 driver.kill();server.closeAllConnections();server.close();
}
