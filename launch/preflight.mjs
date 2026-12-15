// Local package integrity check; optional loopback bind probe. No outbound network or credential output.
import {readFile,readdir,lstat} from 'node:fs/promises';import {createHash} from 'node:crypto';import {pathToFileURL} from 'node:url';import {createServer} from 'node:net';
export async function verifyRelease(root){
 const manifest=JSON.parse(await readFile(new URL('MANIFEST.json',root),'utf8'));
 if(!/^\d+\.\d+\.\d+$/.test(manifest.version)||!Array.isArray(manifest.files)||manifest.files.length<18||manifest.files.length>100)throw Error('Invalid manifest');
 const paths=new Set(),folded=new Set();
 for(const f of manifest.files){
  if(typeof f.path!=='string'||!/^[A-Za-z0-9_.-]+(?:\/[A-Za-z0-9_.-]+)*$/.test(f.path)||f.path.split('/').some(s=>s==='.'||s==='..')||f.path==='MANIFEST.json'||paths.has(f.path)||!Number.isSafeInteger(f.bytes)||f.bytes<0||! /^[a-f0-9]{64}$/.test(f.sha256))throw Error('Invalid manifest entry');
  const lower=f.path.toLowerCase();if(folded.has(lower))throw Error('Case-insensitive duplicate manifest path');folded.add(lower);
  paths.add(f.path);
  const parts=f.path.split('/');let location=root;
  for(let i=0;i<parts.length;i++){location=new URL(parts[i]+(i<parts.length-1?'/':''),location);const st=await lstat(location);if(st.isSymbolicLink()||(i<parts.length-1?!st.isDirectory():!st.isFile()))throw Error('Unexpected file type');}
  const b=await readFile(location);if(b.length!==f.bytes||createHash('sha256').update(b).digest('hex')!==f.sha256)throw Error('Release integrity mismatch: '+f.path);
 }
 for(const p of ['lan.html','server/lan.js','server/lan-signal.js','src/lan.js','src/lan-client.js','package.json','START_WINDOWS.cmd','START_HERE.txt','preflight.mjs'])if(!paths.has(p))throw Error('Required file missing: '+p);
 async function walk(dir,prefix=''){for(const e of await readdir(dir,{withFileTypes:true})){const p=prefix+e.name;if(e.isSymbolicLink())throw Error('Unexpected symbolic link');if(e.isDirectory())await walk(new URL(e.name+'/',dir),p+'/');else if(!e.isFile()||p!=='MANIFEST.json'&&!paths.has(p))throw Error('Unexpected file: '+p);}}
 await walk(root);
 const pkg=JSON.parse(await readFile(new URL('package.json',root),'utf8'));if(pkg.version!==manifest.version)throw Error('Package version mismatch');
 return {version:manifest.version,files:paths.size};
}
// Bind loopback briefly; never connect to another service or open a public port.
export async function checkLocalPort(){
 const server=createServer();
 await new Promise((resolve,reject)=>{server.once('error',e=>reject(Error(e.code==='EADDRINUSE'?'Local port 8788 is already in use. Close the previous SHARE server or contact IT.':'Cannot bind local port 8788. Contact IT.')));server.listen({host:'127.0.0.1',port:8788,exclusive:true},()=>server.close(e=>e?reject(Error('Local port check failed')):resolve()));});
}
if(process.argv[1]&&pathToFileURL(process.argv[1]).href===import.meta.url){
 try{if(Number(process.versions.node.split('.')[0])<22)throw Error('Node.js 22 or later required');const v=await verifyRelease(new URL('./',import.meta.url));console.log('SHARE package verified: V'+v.version+' / '+v.files+' files');if(process.argv[2]==='--ready'){await checkLocalPort();console.log('SHARE local port 8788 available (loopback only).');}}
 catch(e){console.error('SHARE preflight failed: '+e.message);process.exitCode=1;}
}
