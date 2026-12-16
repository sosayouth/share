import assert from 'node:assert/strict';import https from 'node:https';import {execFileSync} from 'node:child_process';import {mkdtemp,readFile,writeFile,rm} from 'node:fs/promises';import {tmpdir} from 'node:os';import {join} from 'node:path';import {once} from 'node:events';import {randomBytes} from 'node:crypto';import {makeLanServer} from '../server/lan.js';
import {candidates,prepareLan} from '../launch/network-setup.mjs';
import {localInvite,readLocalInvite} from '../src/lan-client.js';
const dir=await mkdtemp(join(tmpdir(),'share-tls-ci-')),key=randomBytes(32).toString('hex'),origin='https://127.0.0.1:18793';let server;
const openssl=args=>execFileSync('openssl',args,{cwd:dir,stdio:'ignore'});
try{
 // Ephemeral CI trust chain, never installed on the host or used for production.
 openssl(['req','-x509','-newkey','rsa:2048','-nodes','-keyout','ca.key','-out','ca.pem','-days','1','-subj','/CN=SHARE CI Root','-addext','basicConstraints=critical,CA:TRUE','-addext','keyUsage=critical,keyCertSign,cRLSign']);
 openssl(['req','-new','-newkey','rsa:2048','-nodes','-keyout','server.key','-out','server.csr','-subj','/CN=SHARE CI Server']);
 await writeFile(join(dir,'leaf.cnf'),'basicConstraints=critical,CA:FALSE\nkeyUsage=critical,digitalSignature,keyEncipherment\nextendedKeyUsage=serverAuth\nsubjectAltName=IP:127.0.0.1\n');
 openssl(['x509','-req','-in','server.csr','-CA','ca.pem','-CAkey','ca.key','-CAcreateserial','-out','server.pem','-days','1','-sha256','-extfile','leaf.cnf']);
 const ca=await readFile(join(dir,'ca.pem')),cert=await readFile(join(dir,'server.pem')),privateKey=await readFile(join(dir,'server.key'));
 server=makeLanServer({origin,hostKey:key,tls:{cert,key:privateKey,minVersion:'TLSv1.2'}});server.listen(18793,'127.0.0.1');await once(server,'listening');
 function request(path,{trust=true,wrongHost=false,method='GET',body,headers={}}={}){
  return new Promise((resolve,reject)=>{const data=body===undefined?undefined:JSON.stringify(body);const req=https.request(origin+path,{method,...(trust?{ca}:{}),...(wrongHost?{servername:'wrong.invalid'}:{}),headers:{...headers,...(data?{'Content-Type':'application/json','Content-Length':Buffer.byteLength(data)}:{})},timeout:5000},res=>{const chunks=[];res.on('data',c=>chunks.push(c));res.on('end',()=>resolve({status:res.statusCode,body:Buffer.concat(chunks).toString(),authorized:res.socket?.authorized??true}));});req.on('error',reject);req.on('timeout',()=>req.destroy(Error('TLS request timeout')));req.end(data);});
 }
 await assert.rejects(request('/api/health',{trust:false}));await assert.rejects(request('/api/health',{wrongHost:true}),e=>e.code==='ERR_TLS_CERT_ALTNAME_INVALID');
 const r=await request('/api/health');assert.equal(r.status,200);assert.deepEqual(JSON.parse(r.body),{format:'SHARE_HEALTH_V1',version:'0.4.0',mode:'https',maxViewers:3,maxMinutes:15,relay:false});
 assert.equal((await request('/capacity.html')).status,404);assert.equal((await request('/tests/signal-soak.html')).status,404);assert.equal((await request('/server/lan.js')).status,404);
 assert.equal((await request('/api/signal',{method:'POST',headers:{Origin:'https://other.invalid'},body:{op:'start',key}})).status,403);
 const h=await request('/api/signal',{method:'POST',headers:{Origin:origin},body:{op:'start',key}});assert.equal(h.status,200);const d=JSON.parse(h.body);assert.equal(d.limit,3);
 assert.equal((await request('/api/signal',{method:'POST',headers:{Origin:origin},body:{op:'stop',token:d.token}})).status,200);
 console.log('SHARE_TLS_CHAIN_PASS trusted chain, hostname mismatch/untrusted CA rejected, origin check, default limit 3, synthetic routes denied');
}finally{if(server){server.closeAllConnections();await new Promise(r=>server.close(r));}await rm(dir,{recursive:true,force:true});}

const network=candidates()[0];
assert.ok(network,'Private IPv4 runner interface required for LAN integration check');
const privateDir=await mkdtemp(join(tmpdir(),'share-private-lan-ci-'));let lanServer;
try{
 const run=args=>execFileSync('openssl',args,{cwd:privateDir,stdio:'ignore'});
 run(['req','-x509','-newkey','rsa:2048','-nodes','-keyout','ca.key','-out','ca.pem','-days','1','-subj','/CN=SHARE CI Private Root','-addext','basicConstraints=critical,CA:TRUE','-addext','keyUsage=critical,keyCertSign,cRLSign']);
 run(['req','-new','-newkey','rsa:2048','-nodes','-keyout','server.key','-out','server.csr','-subj','/CN=SHARE CI Private Server']);
 await writeFile(join(privateDir,'leaf.cnf'),'basicConstraints=critical,CA:FALSE\nkeyUsage=critical,digitalSignature,keyEncipherment\nextendedKeyUsage=serverAuth\nsubjectAltName=IP:'+network.address+'\n');
 run(['x509','-req','-in','server.csr','-CA','ca.pem','-CAkey','ca.key','-CAcreateserial','-out','server.pem','-days','1','-sha256','-extfile','leaf.cnf']);
 const config={approved:true,bind:network.address,certPath:join(privateDir,'server.pem'),keyPath:join(privateDir,'server.key')};
 const ready=await prepareLan(config);
 assert.equal(ready.origin,'https://'+network.address+':8788');
 await assert.rejects(prepareLan({...config,keyPath:join(privateDir,'ca.key')}),/do not match/);
 await assert.rejects(prepareLan({...config,certPath:join(privateDir,'ca.pem')}),/subject alternative name/);
 const ca=await readFile(join(privateDir,'ca.pem'));
 const launchToken=randomBytes(32).toString('hex');
 assert.throws(()=>makeLanServer({origin:ready.origin,hostKey:key,tls:ready.tls,launchToken}),/explicitly configured/);
 lanServer=makeLanServer({origin:ready.origin,hostKey:key,tls:ready.tls,launchToken,launchAddress:ready.bind});
 lanServer.listen({port:8788,host:ready.bind,exclusive:true});await once(lanServer,'listening');
 assert.equal(lanServer.address().address,network.address);
 async function request(path,body,trust=true,source=ready.bind){return new Promise((resolve,reject)=>{
  const data=body===undefined?null:JSON.stringify(body);
  const r=https.request(ready.origin+path,{agent:false,localAddress:source,method:data?'POST':'GET',...(trust?{ca}:{}),headers:data?{Origin:ready.origin,'Content-Type':'application/json','Content-Length':Buffer.byteLength(data)}:{},timeout:5000},res=>{const chunks=[];res.on('data',b=>chunks.push(b));res.on('end',()=>resolve({status:res.statusCode,body:Buffer.concat(chunks).toString()}));});r.on('error',reject);r.on('timeout',()=>r.destroy(Error('LAN TLS timeout')));r.end(data);
 });}
 await assert.rejects(request('/api/health',undefined,false));
 assert.equal((await request('/api/health')).status,200);
 assert.equal((await request('/lan.html')).status,200);
 assert.equal((await request('/api/launch-auth',{token:'a'.repeat(64)})).status,403);
 assert.equal((await request('/api/launch-auth',{token:launchToken},true,'127.0.0.1')).status,403);
 const auth=await request('/api/launch-auth',{token:launchToken});assert.equal(auth.status,200);assert.deepEqual(JSON.parse(auth.body),{format:'SHARE_LAUNCH_AUTH_V1',key});
 assert.equal((await request('/api/launch-auth',{token:launchToken})).status,403);
 console.log('SHARE_PRIVATE_LAN_LAUNCH_AUTH_PASS explicit source address, wrong secret and replay denied');
 const start=await request('/api/signal',{op:'start',key});assert.equal(start.status,200);const room=JSON.parse(start.body);
 const link=localInvite(ready.origin,room.code);assert.ok(link.startsWith(ready.origin+'/lan.html#room='));assert.equal(readLocalInvite(link,ready.origin),room.code);
 for(let i=0;i<3;i++)assert.equal((await request('/api/signal',{op:'join',code:readLocalInvite(link,ready.origin)})).status,200);
 assert.equal((await request('/api/signal',{op:'join',code:room.code})).status,409);
 assert.equal((await request('/api/signal',{op:'stop',token:room.token})).status,200);
 console.log('SHARE_PRIVATE_LAN_TLS_PASS address-specific binding, trusted TLS, invite, 3 admissions and fourth denied');
}finally{if(lanServer){lanServer.closeAllConnections();await new Promise(r=>lanServer.close(r));}await rm(privateDir,{recursive:true,force:true});}
