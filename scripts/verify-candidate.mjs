import assert from 'node:assert/strict';import {readFile,writeFile,copyFile,mkdir} from 'node:fs/promises';import {createHash} from 'node:crypto';
const root=new URL('../',import.meta.url),input=new URL('verified-input/',root),out=new URL('dist/verified/',root);
const load=async(name,file)=>JSON.parse(await readFile(new URL(name+'/'+file,input),'utf8'));
const version=JSON.parse(await readFile(new URL('package.json',root),'utf8')).version;
const capacity=await load('SHARE-capacity-result','SHARE-capacity-result.json'),detail=await load('SHARE-detail-result','SHARE-detail-result.json');
assert.equal(capacity.length,3);assert.equal(detail.length,2);
for(const count of [5,10,20])assert.ok(capacity.some(r=>r.count===count&&r.result==='passed'&&r.profile==='standard'));
for(const count of [5,10])assert.ok(detail.some(r=>r.count===count&&r.result==='passed'&&r.profile==='detail'&&r.qualityTarget===true&&r.receivers?.length===count&&r.receivers.every(v=>v.codec==='H264'&&v.h264Samples===v.samples&&v.samples>=10&&v.activeSamples===v.samples&&v.direct===true&&v.fullResolutionSamples>=Math.ceil(v.samples*.9)&&v.framesDuringHold/(r.holdMs/1000)>=8)&&r.encoder?.codecPreferences?.length===count&&r.encoder.codecPreferences.every(p=>p==='h264-requested')));
const standard10=await load('SHARE-signal-soak-10-result','SHARE-signal-soak-10.json'),standard20=await load('SHARE-signal-soak-20-result','SHARE-signal-soak-20.json'),detail20=await load('SHARE-signal-soak-20-detail-result','SHARE-signal-soak-20-detail.json');
for(const [r,count,hold,profile] of [[standard10,10,60000,'standard'],[standard20,20,120000,'standard'],[detail20,20,300000,'detail']]){assert.equal(r.result,'passed');assert.equal(r.count,count);assert.equal(r.profile,profile);assert.ok(r.holdMs>=hold&&r.allEnded&&r.rejoin&&r.evidenceMatched);assert.equal(r.receivers.length,count);}
assert.equal(standard10.recovery?.exercised,true,'10-viewer recovery exercise missing');
assert.equal(standard10.recovery?.passed,true,'10-viewer recovery exercise failed');
const detailMisses=detail20.receivers.filter(r=>!Number.isFinite(r.frames)||!Number.isInteger(r.samples)||r.samples<=0||!Number.isInteger(r.fullResolutionSamples)||r.fullResolutionSamples<Math.ceil(r.samples*.9)||r.frames/(detail20.holdMs/1000)<8).map(r=>({slot:r.slot,fps:Number((r.frames/(detail20.holdMs/1000)).toFixed(2)),fullResolutionSamples:r.fullResolutionSamples,samples:r.samples}));
assert.equal(detail20.qualityTarget,true,'20-viewer 1080p sustained quality gate failed: '+JSON.stringify(detailMisses));
assert.equal(detailMisses.length,0,'20-viewer quality evidence inconsistent with pass flag');
assert.ok(detail20.codecPreferences?.length===20&&new Set(detail20.codecPreferences.map(x=>x.admissionSlot)).size===20&&detail20.codecPreferences.every(x=>x.preference==='h264-requested'),'H264 preferences missing');
assert.ok(detail20.receivers.every(r=>r.codec==='H264'&&r.h264Samples===r.samples&&r.samples>=100&&r.progressSamples===r.samples&&r.direct===true),'20-viewer negotiated codec/continuity evidence missing');
await mkdir(out,{recursive:true});
const copies=[['SHARE-field-lab','SHARE-lan-trial.zip'],['SHARE-field-lab','SHARE-field-lab.zip'],['SHARE-capacity-result','SHARE-capacity-result.json'],['SHARE-detail-result','SHARE-detail-result.json'],['SHARE-signal-soak-10-result','SHARE-signal-soak-10.json'],['SHARE-signal-soak-20-result','SHARE-signal-soak-20.json'],['SHARE-signal-soak-20-detail-result','SHARE-signal-soak-20-detail.json']];
const files=[];for(const [dir,name] of copies){const source=new URL(dir+'/'+name,input),b=await readFile(source);assert.ok(b.length>0);await copyFile(source,new URL(name,out));files.push({name,bytes:b.length,sha256:createHash('sha256').update(b).digest('hex')});}
const manifest={format:'SHARE_VERIFIED_CANDIDATE_V1',version,commit:process.env.GITHUB_SHA,run:process.env.GITHUB_RUN_ID,scope:'automated-synthetic-and-package-tests-only',fieldApproved:false,normalLimit:3,normalMinutes:15,files};
await writeFile(new URL('VERIFIED_CANDIDATE.json',out),JSON.stringify(manifest,null,2)+'\n');console.log('SHARE_RELEASE_GATE_PASS '+JSON.stringify({version,files:files.length,fieldApproved:false}));
