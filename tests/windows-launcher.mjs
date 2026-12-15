import assert from 'node:assert/strict';import {spawnSync} from 'node:child_process';import {readFile,writeFile} from 'node:fs/promises';import {fileURLToPath} from 'node:url';
assert.equal(process.platform,'win32');
const root=new URL('../dist/lan/',import.meta.url),cwd=fileURLToPath(root);
const run=()=>spawnSync('cmd.exe',['/d','/c','START_WINDOWS.cmd --check'],{cwd,encoding:'utf8',timeout:15000});
const good=run();assert.equal(good.status,0,good.stdout+'\n'+good.stderr);assert.match(good.stdout,/SHARE package verified/);
const path=new URL('style.css',root),original=await readFile(path);
try{await writeFile(path,Buffer.concat([original,Buffer.from('\n/* CI integrity test */')]));const bad=run();assert.equal(bad.status,1);assert.match(bad.stdout,/Package integrity check failed/);}finally{await writeFile(path,original);}
assert.equal(run().status,0);
console.log('SHARE_WINDOWS_LAUNCHER_PASS');
