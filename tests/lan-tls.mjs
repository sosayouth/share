import assert from 'node:assert/strict';import https from 'node:https';import {execFileSync} from 'node:child_process';import {mkdtemp,readFile,writeFile,rm} from 'node:fs/promises';import {tmpdir} from 'node:os';import {join} from 'node:path';import {once} from 'node:events';import {randomBytes} from 'node:crypto';import {makeLanServer} from '../server/lan.js';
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
 const r=await request('/api/health');assert.equal(r.status,200);assert.deepEqual(JSON.parse(r.body),{format:'SHARE_HEALTH_V1',version:'0.3.6',mode:'https',maxViewers:3,maxMinutes:15,relay:false});
 assert.equal((await request('/capacity.html')).status,404);assert.equal((await request('/tests/signal-soak.html')).status,404);assert.equal((await request('/server/lan.js')).status,404);
 assert.equal((await request('/api/signal',{method:'POST',headers:{Origin:'https://other.invalid'},body:{op:'start',key}})).status,403);
 const h=await request('/api/signal',{method:'POST',headers:{Origin:origin},body:{op:'start',key}});assert.equal(h.status,200);const d=JSON.parse(h.body);assert.equal(d.limit,3);
 assert.equal((await request('/api/signal',{method:'POST',headers:{Origin:origin},body:{op:'stop',token:d.token}})).status,200);
 console.log('SHARE_TLS_CHAIN_PASS trusted chain, hostname mismatch/untrusted CA rejected, origin check, default limit 3, synthetic routes denied');
}finally{if(server){server.closeAllConnections();await new Promise(r=>server.close(r));}await rm(dir,{recursive:true,force:true});}
