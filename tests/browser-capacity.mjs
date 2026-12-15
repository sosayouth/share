import assert from 'node:assert/strict';import {spawn} from 'node:child_process';import {once} from 'node:events';import {mkdir,writeFile} from 'node:fs/promises';import {makeLanServer} from '../server/lan.js';
const detail=process.env.SHARE_DETAIL_TEST==='1',profile=detail?'detail':'standard';
const origin='http://127.0.0.1:18791',s=makeLanServer({origin,hostKey:'a'.repeat(64)});s.listen(18791,'127.0.0.1');await once(s,'listening');
const driver=spawn('chromedriver',['--port=9515','--allowed-ips=127.0.0.1'],{stdio:'ignore'});let session;const results=[];
const sleep=ms=>new Promise(r=>setTimeout(r,ms));
async function wd(method,path,data){const r=await fetch('http://127.0.0.1:9515'+path,{method,headers:{'Content-Type':'application/json'},...(data===undefined?{}:{body:JSON.stringify(data)}),signal:AbortSignal.timeout(method==='POST'&&path==='/session'?45000:20000)});const j=await r.json();if(!r.ok||j.value?.error)throw Error('WebDriver '+(j.value?.error??r.status));return j.value;}
try{
 let ready=false;for(let i=0;i<40;i++){try{await wd('GET','/status');ready=true;break;}catch{await sleep(250);}}assert.ok(ready);
 const x=await wd('POST','/session',{capabilities:{alwaysMatch:{browserName:'chrome','goog:chromeOptions':{args:['--headless=new','--disable-dev-shm-usage','--mute-audio']}}}});session=x.sessionId;console.log('SHARE_CAPACITY_BROWSER_READY');
 const exec=script=>wd('POST','/session/'+session+'/execute/sync',{script,args:[]});
 await wd('POST','/session/'+session+'/url',{url:origin+'/capacity.html'});
 const wait=async(fn,ms)=>{const t=Date.now();while(Date.now()-t<ms){const v=await fn();if(v)return v;await sleep(250);}throw Error('capacity check timed out');};
 for(const count of detail?[5,10]:[5,10,20]){
  const button='run-'+(detail?'detail-':'')+count;
  await wait(()=>exec("return !document.getElementById('"+button+"').disabled"),5000);
  await exec("document.getElementById("+JSON.stringify(button)+").click();return true");
  const r=await wait(()=>exec("return document.getElementById('cancel').disabled?{progress:document.getElementById('progress').textContent,result:document.getElementById('result').textContent}:null"),count===20?165000:105000);
  let row;try{row=JSON.parse(r.result).find(v=>v.count===count&&v.profile===profile);}catch{}
  if(!row)row={count,profile,result:'error',progress:r.progress};results.push(row);
  console.log('SHARE_CAPACITY_RESULT '+JSON.stringify(row));
 }
 assert.equal(results.length,detail?2:3);assert.ok(results.every(x=>x.profile===profile),'Incorrect test profile');assert.ok(results.every(x=>x.result==='passed'),'One or more synthetic capacity gates not met');if(detail)assert.ok(results.every(x=>x.qualityTarget===true&&x.receivers?.length===x.count&&x.receivers.every(r=>r.codec==='H264'&&r.h264Samples===r.samples)&&x.encoder?.codecPreferences?.length===x.count&&x.encoder.codecPreferences.every(p=>p==='h264-requested')),'Detail quality or negotiated H264 evidence missing');
}finally{
 await mkdir(new URL('../dist/',import.meta.url),{recursive:true});await writeFile(new URL(detail?'../dist/SHARE-detail-result.json':'../dist/SHARE-capacity-result.json',import.meta.url),JSON.stringify(results,null,2)+'\n');
 if(session)try{await wd('DELETE','/session/'+session);}catch{}
 driver.kill();s.closeAllConnections();s.close();
}
