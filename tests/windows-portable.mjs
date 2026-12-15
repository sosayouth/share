import assert from 'node:assert/strict';
import {spawn,spawnSync} from 'node:child_process';
import {fileURLToPath} from 'node:url';
import {join} from 'node:path';
import {readFile,writeFile,appendFile,stat,truncate} from 'node:fs/promises';
import {createServer} from 'node:net';
import {once} from 'node:events';
assert.equal(process.platform,'win32');
const cwd=fileURLToPath(new URL('../dist/windows-portable/',import.meta.url));
const system=join(process.env.SystemRoot,'System32'),cmd=join(system,'cmd.exe');
const env=Object.fromEntries(Object.entries(process.env).filter(([k])=>!['path','node_options','node_path','psmodulepath'].includes(k.toLowerCase())));
Object.assign(env,{PATH:system,NODE_OPTIONS:'',NODE_PATH:'',PSModulePath:'',SHARE_LAN:'1'});
assert.equal(spawnSync(join(system,'where.exe'),['node'],{cwd,env,encoding:'utf8'}).status,1,'System Node must not be on PATH');
const run=arg=>spawnSync(cmd,['/d','/c','SHARE.cmd '+arg],{cwd,env,encoding:'utf8',timeout:30000});
const check=run('--check');assert.equal(check.status,0,check.stdout+'\n'+check.stderr);assert.match(check.stdout,/SHARE package verified/);
assert.equal(run('--ready').status,0);assert.equal(run('--unknown').status,2);
const p=join(cwd,'app','style.css'),original=await readFile(p);
try{await writeFile(p,Buffer.concat([original,Buffer.from('/* integrity test */')]));assert.equal(run('--check').status,1);}finally{await writeFile(p,original);}
const occupied=createServer();occupied.listen({host:'127.0.0.1',port:8788,exclusive:true});await once(occupied,'listening');
try{assert.equal(run('--ready').status,1);assert.equal(run('--no-browser').status,1);}finally{await new Promise(r=>occupied.close(r));}
const node=join(cwd,'runtime','node.exe');
const size=(await stat(node)).size;
try{await appendFile(node,Buffer.from('CI tamper test'));const bad=run('--check');assert.equal(bad.status,1);assert.match(bad.stdout,/runtime missing or integrity check failed/);}finally{await truncate(node,size);}
assert.equal(run('--check').status,0);
const child=spawn(node,['app/portable-start.mjs','--no-browser'],{cwd,env,stdio:['ignore','pipe','pipe']});
let output='';child.stdout.on('data',b=>output+=b);child.stderr.on('data',b=>output+=b);
try{
 const deadline=Date.now()+15000;while(!output.includes('SHARE_PORTABLE_READY')&&Date.now()<deadline&&child.exitCode===null)await new Promise(r=>setTimeout(r,100));
 assert.match(output,/SHARE_PORTABLE_READY http:\/\/127\.0\.0\.1:8788/);
 assert.match(output,/Presenter key \(do not share\): [a-f0-9]{64}/);
 const response=await fetch('http://127.0.0.1:8788/lan.html');assert.equal(response.status,200);assert.match(await response.text(),/SHARE/);
 const duplicate=run('--no-browser');assert.equal(duplicate.status,1);assert.match(duplicate.stderr,/Local port 8788 is in use/);
}finally{if(child.exitCode===null){child.kill();await once(child,'exit');}}
assert.equal(run('--ready').status,0);
console.log('SHARE_PORTABLE_NO_PATH_NODE_PASS');
