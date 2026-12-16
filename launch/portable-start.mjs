import {randomBytes} from 'node:crypto';
import {spawn} from 'node:child_process';
import {verifyRelease} from './preflight.mjs';
import {makeLanServer} from './server/lan.js';
import {join} from 'node:path';
import {fileURLToPath} from 'node:url';
import {lstat} from 'node:fs/promises';
import {promptLan,candidates,loadLanProfile} from './network-setup.mjs';
let origin='http://127.0.0.1:8788',bind='127.0.0.1',tls;
let server,closing=false;
try{
 if(process.platform!=='win32'||process.arch!=='x64'||process.version!=='v22.24.0')throw Error('Windows x64 bundled runtime required');
 await verifyRelease(new URL('./',import.meta.url));
 if(process.argv.includes('--lan-check')){console.log('SHARE_LAN_CANDIDATES '+JSON.stringify(candidates()));process.exit(0);}
 const lan=process.argv.includes('--lan');
 if(lan){const profile=fileURLToPath(new URL('../LAN_PROFILE.json',import.meta.url));let exists=false;try{const st=await lstat(profile);if(!st.isFile()||st.isSymbolicLink())throw Error('LAN profile must be a regular file');exists=true;}catch(e){if(e.code!=='ENOENT')throw e;}if(exists){console.log('Validating institution-managed LAN profile...');({origin,bind,tls}=await loadLanProfile(profile));}else{({origin,bind,tls}=await promptLan());}}
 const hostKey=randomBytes(32).toString('hex');
 const launchToken=(lan||process.argv.includes('--no-browser'))?undefined:randomBytes(32).toString('hex');
 server=makeLanServer({origin,hostKey,launchToken,tls});
 await new Promise((resolve,reject)=>{server.once('error',reject);server.listen({host:bind,port:8788,exclusive:true},resolve);});
 console.log('SHARE_PORTABLE_READY '+origin);
 console.log(lan?'Approved LAN mode: receivers must trust the institution TLS certificate and reach this address.':'Local-only test: other devices cannot connect.');
 console.log('Presenter key (do not share): '+hostKey);
 console.log('Keep this window open. Ctrl+C stops SHARE.');
 const stop=()=>{if(closing)return;closing=true;server.closeAllConnections();server.close(()=>{process.exitCode=0;});};
 process.on('SIGINT',stop);process.on('SIGTERM',stop);
 if(!process.argv.includes('--no-browser')){
  const child=spawn(join(process.env.SystemRoot??'C:\\Windows','System32','cmd.exe'),['/d','/c','start','',origin+'/lan.html'+(launchToken?'#launch='+launchToken:'')],{stdio:'ignore',windowsHide:true});
  child.on('error',()=>console.log('Open '+origin+'/lan.html manually.'));
  child.on('exit',code=>{if(code!==0)console.log('Open '+origin+'/lan.html manually.');});
 }
}catch(e){console.error('SHARE portable start failed: '+(e.code==='EADDRINUSE'?'Local port 8788 is in use. Close previous SHARE or contact IT.':e.message));server?.close();process.exitCode=1;}
