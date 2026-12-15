import test from 'node:test';
import assert from 'node:assert/strict';
import {createTrial} from '../src/field-diagnostics.js';
import {reviewFieldEvidence} from '../src/field-review.js';
const id='d'.repeat(32);
const host={format:'SHARE_GROUP_V1',ended:true,durationMs:71000,peakConnected:1,trialId:id,receivers:[{admissionSlot:1,connected:true}]};
function trial({low=0,fps=10,relayAt=-1,missingAt=-1,stop='user-stop'}={}){
 let t=0;const r=createTrial('viewer',{now:()=>t});
 r.state('connected');r.markVideo();
 for(let i=0;i<=24;i++){t=i*2500;const hd=i>=low;
  r.sample({local:i===relayAt?'relay':'host',remote:'host',protocol:'udp',address:'private-address'},{width:i===missingAt?null:hd?1280:640,height:hd?720:360,framesDecoded:1+i*fps*2.5,sdp:'private-sdp'});
 }
 t=61000;
 return {...r.finish(stop),trialId:id,admissionSlot:1};
}
function review(v){return reviewFieldEvidence({host,viewers:[v],expected:1,operatorConfirmed:true});}
test('HD quality observations calculate elapsed-time average from decoded-frame deltas',()=>{
 const v=trial();assert.deepEqual(v.quality,{format:'SHARE_HD_OBSERVATION_V1',samples:25,hdSamples:25,directSamples:25,intervalMs:60000,decodedDelta:600});
 const r=review(v);assert.equal(r.hdQuality,'met');assert.equal(r.receivers[0].avgFps,10);assert.equal(r.receivers[0].hdRatio,1);assert.ok(!/private-address|private-sdp/.test(JSON.stringify(v)));
});
test('HD misses, low frame rate, transient relay and failed termination cannot pass',()=>{
 for(const args of [{low:3},{fps:6},{relayAt:5},{low:2,missingAt:8},{stop:'connection-failed'}])assert.equal(review(trial(args)).hdQuality,'not-met',JSON.stringify(args));
 assert.equal(review(trial({low:2,fps:8})).hdQuality,'met');
});
test('legacy and inconsistent reports cannot pass HD quality',()=>{
 const v=trial();const {quality,...legacy}=v;assert.equal(review(legacy).hdQuality,'review-required');
 for(const patch of [{samples:0},{hdSamples:26},{directSamples:26},{decodedDelta:999999},{intervalMs:61001}])assert.notEqual(review({...v,quality:{...quality,...patch}}).hdQuality,'met');
 assert.equal(reviewFieldEvidence({host,viewers:[v],expected:1}).hdQuality,'review-required');
});

test('summary separates complete records, actual quality failure and missing measurements',()=>{
 const v=trial();const ok=review(v);assert.equal(ok.decision,'ready-for-human-review');assert.equal(ok.summary.met,1);assert.deepEqual(ok.summary.actions,['submit-for-human-review']);assert.equal(ok.receivers[0].admissionSlot,1);
 const bad=review(trial({low:3,fps:6,relayAt:5}));assert.equal(bad.decision,'retest-required');assert.equal(bad.summary.notMet,1);assert.ok(bad.receivers[0].issues.includes('hd'));assert.ok(bad.receivers[0].issues.includes('fps'));assert.ok(bad.receivers[0].issues.includes('route-observations'));assert.ok(bad.summary.actions.includes('retest-before-approval'));
 const {quality,...old}=v;const unknown=review(old);assert.equal(unknown.decision,'additional-evidence-required');assert.equal(unknown.summary.unmeasured,1);assert.ok(unknown.summary.actions.includes('collect-measurements'));
 const failed=review(trial({stop:'connection-failed'}));assert.equal(failed.result,'review-required');assert.ok(failed.receivers[0].issues.includes('termination'));
 const noHuman=reviewFieldEvidence({host,viewers:[v],expected:1});assert.equal(noHuman.decision,'additional-evidence-required');assert.ok(noHuman.summary.actions.includes('verify-evidence'));
});
test('duplicate slots and mismatched trial prevent a review-ready decision',()=>{
 const v=trial();const h={...host,peakConnected:3,receivers:[1,2,3].map(admissionSlot=>({admissionSlot,connected:true}))};
 const result=reviewFieldEvidence({host:h,viewers:[v,v,{...v,admissionSlot:3,trialId:'e'.repeat(32)}],expected:3,operatorConfirmed:true});assert.notEqual(result.decision,'ready-for-human-review');assert.ok(result.summary.failedChecks.length>=2);
});
