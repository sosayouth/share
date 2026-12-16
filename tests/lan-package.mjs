import assert from 'node:assert/strict';import {readFile,readdir} from 'node:fs/promises';import {createHash} from 'node:crypto';import {once} from 'node:events';import {makeLanServer} from '../dist/lan/server/lan.js';
const root=new URL('../dist/lan/',import.meta.url);
const {verifyRelease}=await import('../dist/lan/preflight.mjs');const verified=await verifyRelease(root);assert.ok(verified.files>=21);
const m=JSON.parse(await readFile(new URL('MANIFEST.json',root),'utf8'));assert.ok(m.files.length>=18);
const actual=(await readdir(root,{recursive:true,withFileTypes:true})).filter(x=>x.isFile()).map(x=>x.parentPath.replace(/\\/g,'/').split('/dist/lan')[1]?.replace(/^\//,'')??'').length;
// Compare complete file count and each declared digest; no extra files except manifest.
assert.equal(actual,m.files.length+1);
for(const f of m.files){const b=await readFile(new URL(f.path,root));assert.equal(b.length,f.bytes);assert.equal(createHash('sha256').update(b).digest('hex'),f.sha256);}
const origin='http://127.0.0.1:18790',s=makeLanServer({origin,hostKey:'a'.repeat(64)});s.listen(18790,'127.0.0.1');await once(s,'listening');
try{for(const p of ['lan.html','connection-check.html','src/connection-check.js','join-display.html','src/join-display-window.js','capacity.html','src/capacity-ui.js','src/capacity-trial.js','src/lan.js','src/poll-recovery.js','src/direct-group.js','src/invite-qr.js','src/readiness.js','field-review.html','src/field-review.js','src/field-review-ui.js','vendor/qrcode.mjs','style.css'])assert.equal((await fetch(origin+'/'+p)).status,200);assert.match((await fetch(origin+'/vendor/qrcode.mjs')).headers.get('content-type'),/javascript/);assert.equal((await fetch(origin+'/MANIFEST.json')).status,404);assert.equal((await fetch(origin+'/server/lan.js')).status,404);
const health=await (await fetch(origin+'/api/health')).json();assert.deepEqual(health,{format:'SHARE_HEALTH_V1',version:m.version,mode:'loopback',maxViewers:3,maxMinutes:15,relay:false});assert.equal((await fetch(origin+'/tests/signal-soak.html')).status,404);
const r=await fetch(origin+'/api/signal',{method:'POST',headers:{Origin:origin,'Content-Type':'application/json'},body:JSON.stringify({op:'start',key:'a'.repeat(64)})});assert.equal(r.status,200);const d=await r.json();assert.equal(d.limit,3);assert.ok(d.code);console.log('SHARE_PACKAGED_SERVER_PASS '+JSON.stringify({version:m.version,files:m.files.length,defaultLimit:d.limit}));}
finally{s.closeAllConnections();await new Promise(r=>s.close(r));}
