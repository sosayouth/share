import test from 'node:test';
import assert from 'node:assert/strict';
import {privateIPv4,candidates,prepareLan,promptLan,loadLanProfile} from '../launch/network-setup.mjs';
import {Readable,Writable} from 'node:stream';
const interfaces={Ethernet:[{family:'IPv4',internal:false,address:'192.168.1.20'},{family:4,internal:false,address:'192.168.1.20'}],WiFi:[{family:'IPv4',internal:false,address:'10.0.0.9'}],Loopback:[{family:'IPv4',internal:true,address:'127.0.0.1'}],Public:[{family:'IPv4',internal:false,address:'8.8.8.8'}]};
test('discover only unique active private IPv4 interfaces',()=>{
 assert.deepEqual(candidates(interfaces),[{name:'Ethernet',address:'192.168.1.20'},{name:'WiFi',address:'10.0.0.9'}]);
 for(const a of ['10.0.0.1','172.16.0.1','172.31.255.254','192.168.1.1'])assert.equal(privateIPv4(a),true);
 for(const a of ['127.0.0.1','172.32.0.1','169.254.1.1','0.0.0.0','192.168.1.999','::1'])assert.equal(privateIPv4(a),false);
});
test('reject missing approval, nonlocal IP, mismatched certificate address, absent cert, DNS pointing elsewhere',async()=>{
 const base={approved:true,bind:'192.168.1.20',interfaces};
 await assert.rejects(prepareLan({...base,approved:false}),/approval/);
 await assert.rejects(prepareLan({...base,bind:'192.168.1.21'}),/active private/);
 await assert.rejects(prepareLan({...base,host:'10.0.0.9'}),/equal/);
 await assert.rejects(prepareLan({...base}),/certificate chain/);
 await assert.rejects(prepareLan({...base,host:'test.example',resolve:async()=>[{address:'192.168.1.21'}]}),/resolve only/);
});
test('interactive LAN setup refuses unapproved selection',async()=>{
 let out='';const output=new Writable({write(chunk,enc,cb){out+=chunk;cb();}});
 await assert.rejects(promptLan({interfaces,input:Readable.from(['1\nNO\n']),output}),/approval/);
 assert.match(out,/192.168.1.20/);
});

test('saved LAN profile must be approved, uses local paths and passes through full validation',async()=>{
 const {mkdtemp,writeFile,rm}=await import('node:fs/promises');
 const {tmpdir}=await import('node:os');
 const {join}=await import('node:path');
 const dir=await mkdtemp(join(tmpdir(),'share-profile-'));
 const file=join(dir,'LAN_PROFILE.json');
 const valid={format:'SHARE_LAN_PROFILE_V1',approved:true,bind:'192.168.1.20',host:'',certPath:'cert.pem',keyPath:'key.pem'};
 const prepare=async x=>x;
 try{
  await writeFile(file,JSON.stringify(valid));
  const result=await loadLanProfile(file,{prepare});assert.deepEqual(result,{approved:true,bind:valid.bind,host:'',certPath:join(dir,'cert.pem'),keyPath:join(dir,'key.pem')});
  for(const invalid of [{...valid,approved:false},{...valid,password:'secret'},{...valid,keyPath:'//remote/share/key.pem'}]){
   await writeFile(file,JSON.stringify(invalid));await assert.rejects(loadLanProfile(file,{prepare}));
  }
 }finally{await rm(dir,{recursive:true,force:true});}
});
