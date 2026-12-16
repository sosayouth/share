import {mkdir,copyFile,writeFile,readFile,rm} from 'node:fs/promises';import {createHash} from 'node:crypto';
const root=new URL('../',import.meta.url),out=new URL('dist/lan/',root);
const paths=['lan.html','connection-check.html','src/connection-check.js','join-display.html','src/join-display-window.js','capacity.html','field-review.html','style.css','server/lan.js','server/lan-signal.js','src/lan.js','src/invite-qr.js','src/readiness.js','src/field-review.js','src/field-review-ui.js','vendor/qrcode.mjs','vendor/QRCODE-LICENSE.txt','src/lan-client.js','src/poll-recovery.js','src/direct-group.js','src/direct-protocol.js','src/quality.js','src/field-diagnostics.js','src/peer-monitor.js','src/capacity-trial.js','src/capacity-ui.js','docs/LAN_TRIAL.md','docs/LAN_OPERATIONS.md','docs/CAPACITY_GATE.md','docs/FIELD_READINESS.md','docs/QR_CAPACITY_GATE.md','docs/FIELD_TRIAL_GATE.md','docs/RELEASE_READINESS.md','docs/FIELD_HANDOFF.md','docs/FIELD_VALIDATION.md','docs/RELEASE_CANDIDATE.md'];
await rm(out,{recursive:true,force:true});await mkdir(out,{recursive:true});
for(const p of paths){const at=new URL(p,out);await mkdir(new URL('.',at),{recursive:true});await copyFile(new URL(p,root),at);}
for(const p of ['START_WINDOWS.cmd','START_HERE.txt','preflight.mjs']){await copyFile(new URL('launch/'+p,root),new URL(p,out));paths.push(p);}
const version=JSON.parse(await readFile(new URL('package.json',root),'utf8')).version;
await writeFile(new URL('package.json',out),JSON.stringify({name:'share-lan-trial',version,private:true,type:'module',engines:{node:'>=22'},scripts:{lan:'node server/lan.js'}},null,2)+'\n');paths.push('package.json');
const manifest={version,files:[]};
for(const p of paths.sort()){const b=await readFile(new URL(p,out));manifest.files.push({path:p,bytes:b.length,sha256:createHash('sha256').update(b).digest('hex')});}
await writeFile(new URL('MANIFEST.json',out),JSON.stringify(manifest,null,2)+'\n');
console.log('SHARE_LAN_PACKAGE_BUILT '+JSON.stringify({version,files:manifest.files.length}));
