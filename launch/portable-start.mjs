import {randomBytes} from 'node:crypto';
import {spawn} from 'node:child_process';
import {verifyRelease} from './preflight.mjs';
import {makeLanServer} from './server/lan.js';
import {join} from 'node:path';
const origin='http://127.0.0.1:8788';
let server,closing=false;
try{
 if(process.platform!=='win32'||process.arch!=='x64'||process.version!=='v22.24.0')throw Error('Windows x64 bundled runtime required');
 await verifyRelease(new URL('./',import.meta.url));
 const hostKey=randomBytes(32).toString('hex');
 const launchToken=process.argv.includes('--no-browser')?undefined:randomBytes(32).toString('hex');
 server=makeLanServer({origin,hostKey,launchToken});
 await new Promise((resolve,reject)=>{server.once('error',reject);server.listen({host:'127.0.0.1',port:8788,exclusive:true},resolve);});
 console.log('SHARE_PORTABLE_READY '+origin);
 console.log('Presenter key (do not share): '+hostKey);
 console.log('Keep this window open. Ctrl+C stops SHARE.');
 const stop=()=>{if(closing)return;closing=true;server.closeAllConnections();server.close(()=>{process.exitCode=0;});};
 process.on('SIGINT',stop);process.on('SIGTERM',stop);
 if(!process.argv.includes('--no-browser')){
  const child=spawn(join(process.env.SystemRoot??'C:\\Windows','System32','cmd.exe'),['/d','/c','start','',origin+'/lan.html#launch='+launchToken],{stdio:'ignore',windowsHide:true});
  child.on('error',()=>console.log('Open '+origin+'/lan.html manually.'));
  child.on('exit',code=>{if(code!==0)console.log('Open '+origin+'/lan.html manually.');});
 }
}catch(e){console.error('SHARE portable start failed: '+(e.code==='EADDRINUSE'?'Local port 8788 is in use. Close previous SHARE or contact IT.':e.message));server?.close();process.exitCode=1;}
