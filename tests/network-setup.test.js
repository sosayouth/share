import test from 'node:test';
import assert from 'node:assert/strict';
import {privateIPv4,candidates,prepareLan,promptLan} from '../launch/network-setup.mjs';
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
