import assert from 'node:assert/strict';
import http from 'node:http';
import {readFile} from 'node:fs/promises';
import {spawn} from 'node:child_process';
import {once} from 'node:events';
import {createHostedBroker} from '../web-capacity/server/lan-signal.js';
import {localInvite,readLocalInvite} from '../docs/pilot/src/lan-client.js';
import {qrInvite,validateQrInvite,qrMatrix} from '../docs/pilot/src/invite-qr.js';
import qrFactory from '../docs/pilot/vendor/qrcode.mjs';
const publicOrigin='https://sosayouth.github.io', key='a'.repeat(64), code='012345';
const copied=localInvite(publicOrigin,'b'.repeat(32)), qr=qrInvite(copied,publicOrigin,code);
assert.equal(qr,publicOrigin+'/share/?join=012345');assert.equal(validateQrInvite(qr,publicOrigin),qr);
assert.equal(readLocalInvite(qr,publicOrigin),code);assert.equal(readLocalInvite(copied,publicOrigin),'b'.repeat(32));
assert.equal(readLocalInvite(publicOrigin+'/share/?join=012345&x=1',publicOrigin),null);
assert.equal(readLocalInvite('https://example.org/share/?join=012345',publicOrigin),null);
assert.equal(qrInvite(copied,publicOrigin,''),copied);
const matrix=qrMatrix(qrFactory,qr,publicOrigin);assert.ok(matrix.length>=21&&matrix.flat().some(Boolean));
const broker=createHostedBroker({hostKey:key}), docs=new URL('../docs/',import.meta.url);
const server=http.createServer(async(req,res)=>{
 try{
  const p=new URL(req.url,'http://localhost').pathname;
  if(req.method==='POST'&&p==='/signal'){let body='';for await(const c of req)body+=c;if(body.length>100000)throw Error('body');try{const out=broker.handle(JSON.parse(body));res.writeHead(200,{'Content-Type':'application/json'});res.end(JSON.stringify(out));}catch(e){res.writeHead(e.status||500,{'Content-Type':'application/json'});res.end('{}');}return;}
  if(p==='/integration'){res.writeHead(200,{'Content-Type':'text/html'});res.end('<!doctype html><meta charset="utf-8"><body><h1>Isolated synthetic video test</h1></body>');return;}
  if(!/^\/share\/(?:pilot\/(?:src\/|vendor\/)?[A-Za-z0-9_.-]+)?$/.test(p)){res.writeHead(404);res.end();return;}
  const path=p==='/share/'?'index.html':p.slice(7), b=await readFile(new URL(path,docs));
  res.writeHead(200,{'Content-Type':path.endsWith('.html')?'text/html; charset=utf-8':path.endsWith('.css')?'text/css':'text/javascript; charset=utf-8','Cache-Control':'no-store'});res.end(b);
 }catch{res.writeHead(500);res.end();}
});
server.listen(0,'127.0.0.1');await once(server,'listening');const origin='http://127.0.0.1:'+server.address().port;
const driver=spawn('chromedriver',['--port=9515','--allowed-ips=127.0.0.1'],{stdio:'ignore'});let session;
const sleep=ms=>new Promise(r=>setTimeout(r,ms));
async function wd(method,path,data){const r=await fetch('http://127.0.0.1:9515'+path,{method,headers:{'Content-Type':'application/json'},...(data===undefined?{}:{body:JSON.stringify(data)}),signal:AbortSignal.timeout(30000)});const j=await r.json();if(!r.ok||j.value?.error)throw Error('WebDriver '+(j.value?.error??r.status));return j.value;}
try{
 for(let i=0;i<40;i++){try{await wd('GET','/status');break}catch{await sleep(250)}}
 const s=await wd('POST','/session',{capabilities:{alwaysMatch:{browserName:'chrome','goog:chromeOptions':{args:['--headless=new','--no-sandbox','--disable-dev-shm-usage','--window-size=390,844']}}}});session=s.sessionId;
 const exec=script=>wd('POST','/session/'+session+'/execute/sync',{script,args:[]});
 await wd('POST','/session/'+session+'/url',{url:origin+'/share/'});
 await sleep(1500);
 const mobile=await exec("return {width:innerWidth,scroll:document.documentElement.scrollWidth,viewer:document.getElementById('viewer-setup').getBoundingClientRect().top,host:document.getElementById('host-setup').getBoundingClientRect().top,role:document.body.dataset.role,notice:!!document.getElementById('viewer-notice')}");
 assert.ok(mobile.scroll<=mobile.width);assert.ok(mobile.viewer<mobile.host);assert.equal(mobile.role,'idle');assert.ok(mobile.notice);console.log('R8_MOBILE_LAYOUT_PASS',JSON.stringify(mobile));
 await wd('POST','/session/'+session+'/url',{url:origin+'/integration'});
 await exec(`window.result=null;(async()=>{let host,paint,viewers=[];try{
 const {createLanHost,createLanViewer,localInvite,readLocalInvite}=await import('/share/pilot/src/lan-client.js?v=27');
 const {qrInvite}=await import('/share/pilot/src/invite-qr.js?v=27');
 const api=async(op,fields={})=>{const r=await fetch('/signal',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({op,...fields})});if(!r.ok)throw Error('HTTP '+r.status);return r.json();};
 const canvas=document.createElement('canvas');canvas.width=640;canvas.height=360;document.body.append(canvas);const ctx=canvas.getContext('2d');let n=0;function draw(){ctx.fillStyle=n++%2?'#2255aa':'#229977';ctx.fillRect(0,0,640,360);ctx.fillStyle='white';ctx.fillRect((n*10)%600,80,40,40)}draw();paint=setInterval(draw,80);
 host=createLanHost({api,stream:canvas.captureStream(12),maxViewers:30,maxMinutes:240,interval:200,steadyInterval:400});
 const h=await host.start('a'.repeat(64),'012345'),o='https://sosayouth.github.io',link=localInvite(o,h.code);
 const inputs=[link,'012345',qrInvite(link,o,'012345')],videos=[];
 for(const input of inputs){const v=document.createElement('video');v.muted=true;v.autoplay=true;v.playsInline=true;v.width=160;document.body.append(v);videos.push(v);const viewer=createLanViewer({api,interval:200,steadyInterval:400,onTrack:t=>{v.srcObject=new MediaStream([t]);v.play().catch(()=>{})}});viewers.push(viewer);await viewer.join(readLocalInvite(input,o));}
 const deadline=Date.now()+45000;while(Date.now()<deadline&&!videos.every(v=>v.videoWidth>0&&v.getVideoPlaybackQuality().totalVideoFrames>=10))await new Promise(r=>setTimeout(r,300));
 const frames=videos.map(v=>({width:v.videoWidth,frames:v.getVideoPlaybackQuality().totalVideoFrames}));if(!frames.every(x=>x.width>0&&x.frames>=10))throw Error('Video frames not received: '+JSON.stringify(frames));window.result={ok:true,paths:['link','code','qr-address'],frames};
 }catch(e){window.result={ok:false,error:String(e.message).slice(0,300)}}finally{clearInterval(paint);await Promise.all(viewers.map(v=>v.stop().catch(()=>{})));await host?.stop().catch(()=>{});}})();return true`);
 let result;for(let i=0;i<130;i++){result=await exec("return window.result");if(result)break;await sleep(500);}assert.ok(result?.ok,JSON.stringify(result));console.log('R8_THREE_ENTRY_VIDEO_PASS',JSON.stringify(result));
}finally{if(session)await wd('DELETE','/session/'+session).catch(()=>{});driver.kill();server.closeAllConnections();server.close();}
