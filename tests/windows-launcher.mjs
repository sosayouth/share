import {createServer} from 'node:net';import {once} from 'node:events';import assert from 'node:assert/strict';import {spawnSync} from 'node:child_process';import {readFile,writeFile} from 'node:fs/promises';import {fileURLToPath} from 'node:url';
assert.equal(process.platform,'win32');
const root=new URL('../dist/lan/',import.meta.url),cwd=fileURLToPath(root);
const run=(mode='--check')=>spawnSync('cmd.exe',['/d','/c','START_WINDOWS.cmd '+mode],{cwd,encoding:'utf8',timeout:15000});
const good=run();assert.equal(good.status,0,good.stdout+'\n'+good.stderr);assert.match(good.stdout,/SHARE package verified/);
const path=new URL('style.css',root),original=await readFile(path);
try{await writeFile(path,Buffer.concat([original,Buffer.from('\n/* CI integrity test */')]));const bad=run();assert.equal(bad.status,1);assert.match(bad.stdout,/Package integrity check failed/);}finally{await writeFile(path,original);}
assert.equal(run().status,0);
const ready=run('--ready');assert.equal(ready.status,0,ready.stdout+'\n'+ready.stderr);assert.match(ready.stdout,/local port 8788 available/);
const busy=createServer();busy.listen({host:'127.0.0.1',port:8788,exclusive:true});await once(busy,'listening');
try{const blocked=run('--ready');assert.equal(blocked.status,1,blocked.stdout+'\n'+blocked.stderr);assert.match(blocked.stderr,/Local port 8788 is already in use/);assert.equal(run().status,0,'Integrity-only check remains independent of occupied port');}finally{await new Promise(r=>busy.close(r));}
assert.equal(run('--ready').status,0);assert.equal(run('--unknown').status,2);
console.log('SHARE_WINDOWS_LAUNCHER_PASS');
