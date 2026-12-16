import {networkInterfaces} from 'node:os';
import {readFile,stat} from 'node:fs/promises';
import {resolve as resolvePath,isAbsolute,dirname} from 'node:path';
import {createSecureContext} from 'node:tls';
import {X509Certificate,createPrivateKey} from 'node:crypto';
import {lookup} from 'node:dns/promises';
import {createInterface} from 'node:readline';
import {isIP} from 'node:net';

export function privateIPv4(s){
 if(isIP(s)!==4)return false;
 const [a,b]=s.split('.').map(Number);
 return a===10||a===172&&b>=16&&b<=31||a===192&&b===168;
}
export function candidates(interfaces=networkInterfaces()){
 const out=[];
 for(const [name,entries] of Object.entries(interfaces))for(const e of entries??[]){
  if(!e.internal&&(e.family==='IPv4'||e.family===4)&&privateIPv4(e.address)&&!out.some(x=>x.address===e.address))out.push({name,address:e.address});
 }
 return out;
}
export async function prepareLan({approved,bind,host,certPath,keyPath,interfaces=networkInterfaces(),resolve=lookup,read=readFile,now=Date.now}){
 if(approved!==true)throw Error('Institutional network approval required.');
 if(!candidates(interfaces).some(x=>x.address===bind))throw Error('Select an active private IPv4 address on this PC.');
 host=(host||bind).trim().toLowerCase();
 if(!privateIPv4(host)&&(!/^(?=.{1,253}$)[a-z0-9](?:[a-z0-9.-]*[a-z0-9])?$/.test(host)||isIP(host)||!host.includes('.')||host.split('.').some(x=>!/^[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?$/.test(x))))throw Error('Use the approved private IP or certificate DNS name only.');
 if(isIP(host)){if(host!==bind)throw Error('Certificate IP must equal the selected interface IP.');}
 else {const addresses=await resolve(host,{all:true,family:4});if(!addresses.length||addresses.some(x=>x.address!==bind))throw Error('DNS name must resolve only to the selected IPv4 address.');}
 if(!certPath||!keyPath)throw Error('Institution-managed certificate chain and private key are required.');
 const [cert,key]=await Promise.all([read(certPath),read(keyPath)]);
 const leaf=new X509Certificate(cert),when=now();
 if(!(when>=Date.parse(leaf.validFrom)&&when<Date.parse(leaf.validTo)))throw Error('TLS certificate expired or not yet valid.');
 if(leaf.ca||!(isIP(host)?leaf.checkIP(host):leaf.checkHost(host,{subject:'never'})))throw Error('TLS certificate subject alternative name does not match the selected address.');
 if(!leaf.checkPrivateKey(createPrivateKey(key)))throw Error('TLS certificate and private key do not match.');
 const tls={cert,key,minVersion:'TLSv1.2'};createSecureContext(tls);
 return {origin:'https://'+host+':8788',bind,tls};
}
// Profiles contain paths and network settings only, not private-key contents or passwords.
export async function validateProfile(raw,{base,prepare=prepareLan}={}){
 const allowed=['format','approved','bind','host','certPath','keyPath'];
 if(!raw||typeof raw!=='object'||Array.isArray(raw)||Object.keys(raw).some(k=>!allowed.includes(k))||raw.format!=='SHARE_LAN_PROFILE_V1'||raw.approved!==true||typeof raw.bind!=='string'||typeof raw.host!=='string'||typeof raw.certPath!=='string'||typeof raw.keyPath!=='string'||!raw.certPath||!raw.keyPath)throw Error('Invalid or unapproved LAN profile.');
 const path=p=>{if(p.startsWith('\\\\')||p.startsWith('//')||p.includes('\u0000'))throw Error('Use local certificate files only.');return isAbsolute(p)?p:resolvePath(base,p);};
 return prepare({approved:true,bind:raw.bind,host:raw.host,certPath:path(raw.certPath),keyPath:path(raw.keyPath)});
}
export async function loadLanProfile(file,{read=readFile,prepare=prepareLan}={}){
 const meta=await stat(file);if(!meta.isFile()||meta.size>8192)throw Error('Invalid LAN profile file.');
 const raw=JSON.parse((await read(file,'utf8')).replace(/^\uFEFF/,''));
 return validateProfile(raw,{base:dirname(resolvePath(file)),prepare});
}
export async function promptLan({input=process.stdin,output=process.stdout,interfaces=networkInterfaces()}={}){
 const list=candidates(interfaces);if(!list.length)throw Error('No active private IPv4 network found. Contact IT.');
 output.write('\nSHARE - Approved LAN / education and meeting mode\n');
 list.forEach((x,i)=>output.write((i+1)+'. '+x.name+' : '+x.address+'\n'));
 const rl=createInterface({input,output,terminal:!!output.isTTY&&!!input.isTTY});
 const lines=rl[Symbol.asyncIterator]();
 const ask=async prompt=>{output.write(prompt);const x=await lines.next();if(x.done)throw Error('LAN setup cancelled.');return x.value.trim();};
 const unquote=s=>s.replace(/^"([^"]*)"$/,'$1');
 try{
  const choice=await ask('Select approved network number (Enter cancels): ');
  if(!/^[1-9][0-9]*$/.test(choice)||!list[Number(choice)-1])throw Error('LAN setup cancelled or invalid network.');
  const bind=list[Number(choice)-1].address;
  const approved=await ask('IT approved this network and port 8788? Type YES: ');
  if(approved!=='YES')throw Error('Institutional network approval required.');
  const host=await ask('Certificate DNS name or press Enter for '+bind+': ');
  const certPath=unquote(await ask('Approved TLS certificate chain PEM path: '));
  const keyPath=unquote(await ask('Matching TLS private key PEM path: '));
  return await prepareLan({approved:true,bind,host,certPath,keyPath,interfaces});
 }finally{rl.close();}
}
