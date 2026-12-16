// Build a separate pilot candidate; no deployment, secrets, or server-side release switch.
import assert from 'node:assert/strict';
import {cp,readFile,writeFile,readdir,rm} from 'node:fs/promises';
import {createHash} from 'node:crypto';
import {PUBLIC_WEB_CLIENT} from './public-web-client.mjs';
import {createWebTransport} from '../src/web-transport.js';
const base=new URL('../dist/web/',import.meta.url),out=new URL('../dist/web-pilot/',import.meta.url);
const original=await readFile(new URL('src/web-config.js',base),'utf8');
assert.match(original,/enabled:false,endpoint:'',publishableKey:'',anonJwt:''/);
const cfg=Object.freeze({enabled:true,...PUBLIC_WEB_CLIENT});
const jwt=JSON.parse(Buffer.from(cfg.anonJwt.split('.')[1],'base64url').toString('utf8'));
assert.equal(jwt.role,'anon');assert.equal(jwt.ref,'yopweozdrvhfiiqohkwe');
assert.match(cfg.publishableKey,/^sb_publishable_[A-Za-z0-9_-]+$/);
let sent=0;
const transport=createWebTransport({...cfg,transport:async(url,options)=>{
 assert.equal(url,cfg.endpoint);assert.equal(options.headers.apikey,cfg.publishableKey);
 assert.equal(options.headers.Authorization,'Bearer '+cfg.anonJwt);
 assert.equal(options.body,'{"op":"health"}');assert.equal(options.credentials,'omit');sent++;
 return Response.json({ok:true});
}});
assert.equal((await transport('/api/health',{method:'GET'})).status,200);assert.equal(sent,1);
await rm(out,{recursive:true,force:true});await cp(base,out,{recursive:true});
await writeFile(new URL('src/web-config.js',out),'// Pilot client candidate. Actual server remains independently release-gated.\nexport const WEB_CONFIG=Object.freeze('+JSON.stringify(cfg)+');\n');
await writeFile(new URL('index.html',out),'<!doctype html><html lang="ko"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="referrer" content="no-referrer"><title>SHARE 제한 시험</title><link rel="stylesheet" href="./style.css"></head><body><main><h1>SHARE 제한 시험</h1><p>발표자 1명, 수신자 최대 3명, 최대 15분. 승인된 환경에서 비민감 시험 자료만 공유합니다.</p><p>접속 점검이 통과하지 않으면 화면 공유를 시작하지 마세요.</p><p><a href="./connection-check.html">1. 접속 환경 점검</a></p><p><a href="./lan.html">2. 화면 공유</a></p></main></body></html>\n');
const forbidden=/(^|\/)(server|supabase|runtime|\.git|\.env)(\/|$)/;
const files=[];
async function scan(dir,prefix=''){
 for(const entry of await readdir(dir,{withFileTypes:true})){
  const path=prefix+entry.name;assert.ok(!forbidden.test(path),'Forbidden pilot path: '+path);
  const url=new URL(entry.name+(entry.isDirectory()?'/':''),dir);
  if(entry.isDirectory()){await scan(url,path+'/');continue;}
  assert.ok(entry.isFile());
  const bytes=await readFile(url);const body=bytes.toString('utf8');
  assert.doesNotMatch(body,/postgres(?:ql)?:\/\/[^\s"']+@|sb_secret_[A-Za-z0-9_-]{16,}|SCRAM-SHA-256\$4096:/);
  files.push({path,bytes:bytes.length,sha256:createHash('sha256').update(bytes).digest('hex')});
 }
}
await scan(out);files.sort((a,b)=>a.path.localeCompare(b.path));
assert.equal(await readFile(new URL('src/web-config.js',base),'utf8'),original);
const manifest={format:'SHARE_WEB_PILOT_CANDIDATE_V1',deploymentApproved:false,published:false,serverActivationRequired:true,maxViewers:3,maxMinutes:15,relay:false,files};
await writeFile(new URL('manifest.json',out),JSON.stringify(manifest,null,2)+'\n');
console.log('SHARE_WEB_PILOT_CANDIDATE_PASS '+JSON.stringify({files:files.length,maxViewers:3,maxMinutes:15,productionDeployed:false}));
