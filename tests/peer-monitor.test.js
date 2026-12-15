import test from 'node:test';import assert from 'node:assert/strict';
import {peerMetrics,createRatePolicy,applyRateCap} from '../src/peer-monitor.js';
test('metrics retain only allowlisted fields; missing path stats are null',()=>{const a=peerMetrics(new Map());assert.equal(a.metrics.rttMs,null);assert.equal(a.metrics.availableKbps,null);assert.equal(a.metrics.local,'unknown');const s=new Map([['t',{type:'transport',selectedCandidatePairId:'p'}],['p',{currentRoundTripTime:.36,availableOutgoingBitrate:300000,localCandidateId:'l',remoteCandidateId:'r'}],['l',{candidateType:'host',address:'private'}],['r',{candidateType:'host',address:'private'}]]);const v=peerMetrics(s);assert.equal(v.metrics.rttMs,360);assert.equal(v.metrics.availableKbps,300);assert.ok(!JSON.stringify(v.metrics).includes('private'));});
test('static content or absent measurements never reduce cap',()=>{const p=createRatePolicy();for(let i=0;i<20;i++)assert.equal(p.observe({rttMs:null,availableKbps:null,video:{kbps:1}}),null);assert.equal(p.cap,750000);});
test('three bad observations reduce one step, cooldown prevents oscillation, recovery is bounded',()=>{let t=0;const p=createRatePolicy('standard',{now:()=>t});const bad={rttMs:400,availableKbps:300};assert.equal(p.observe(bad),null);assert.equal(p.observe(bad),null);assert.equal(p.observe(bad),500000);p.commit(500000);assert.equal(p.cap,500000);for(let i=0;i<10;i++)assert.equal(p.observe(bad),null);t=16000;const good={rttMs:25,availableKbps:2000};for(let i=0;i<4;i++)assert.equal(p.observe(good),null);assert.equal(p.observe(good),750000);p.commit(750000);t=32000;for(let i=0;i<10;i++)assert.equal(p.observe(good),null);});
test('disabled policy never changes and floor is bounded',()=>{const disabled=createRatePolicy('low',{enabled:false});for(let i=0;i<20;i++)assert.equal(disabled.observe({rttMs:500,availableKbps:10}),null);let t=0;const p=createRatePolicy('low',{now:()=>t});for(const cap of [250000,175000]){t+=16000;for(let i=0;i<3;i++){const result=p.observe({rttMs:500});if(i===2)assert.equal(result,cap);}p.commit(cap);}t+=16000;for(let i=0;i<10;i++)assert.equal(p.observe({rttMs:500}),null);});
test('sender cap update preserves existing encoding fields and fails safely',async()=>{let seen;const s={getParameters:()=>({encodings:[{maxBitrate:750000,maxFramerate:10}]}),setParameters:async p=>{seen=p;}};assert.equal(await applyRateCap(s,500000),true);assert.deepEqual(seen.encodings[0],{maxBitrate:500000,maxFramerate:10});assert.equal(await applyRateCap(null,500000),false);assert.equal(await applyRateCap({...s,setParameters:async()=>{throw Error();}},500000),false);});

test('outbound codec observed without raw SDP or codec parameters',()=>{const s=new Map([['v',{type:'outbound-rtp',kind:'video',codecId:'c'}],['c',{mimeType:'video/H264',sdpFmtpLine:'private'}]]);const r=peerMetrics(s);assert.equal(r.metrics.codec,'H264');assert.ok(!JSON.stringify(r.metrics).includes('private'));});

import {summarizeHostSlots,freshHostMetrics} from '../src/peer-monitor.js';
test('presenter summary excludes pending and missing measurements; zero is measured',()=>{const r=summarizeHostSlots([{state:'connected',metricsAt:1000,cap:750000,metrics:{video:{kbps:600},rttMs:45}},{state:'connected',metricsAt:1000,cap:500000,metrics:{video:{kbps:0},rttMs:0}},{state:'connected',cap:null,metrics:null},{state:'waiting',cap:750000,metrics:{video:{kbps:999},rttMs:999}},{state:'disconnected'}],1000);assert.deepEqual(r,{slots:5,connected:3,pending:1,other:1,measured:2,sendKbps:600,capMeasured:2,capKbps:1250,rttMeasured:2,maxRttMs:45,remoteRenderingVerified:false});assert.equal(summarizeHostSlots([]).sendKbps,null);assert.equal(summarizeHostSlots([{state:'connected',metrics:{video:{kbps:NaN},rttMs:-1}}]).maxRttMs,null);});

test('missing, stale, future or disconnected observations do not count as fresh',()=>{const s={state:'connected',metricsAt:1000,metrics:{video:{kbps:750},rttMs:25}};assert.equal(freshHostMetrics(s,7000),s.metrics);assert.equal(freshHostMetrics(s,7001),null);assert.equal(freshHostMetrics(s,999),null);assert.equal(freshHostMetrics({...s,metricsAt:null},2000),null);assert.equal(freshHostMetrics({...s,state:'disconnected'},2000),null);assert.equal(summarizeHostSlots([s],7001).sendKbps,null);assert.equal(summarizeHostSlots([s],7001).measured,0);});

import {viewerFrameStatus,remainingTrialSeconds} from '../src/peer-monitor.js';
test('viewer display distinguishes freeze, no frame progress, stale data and disconnect',()=>{const c={connected:true,observedAt:10000,advancedAt:8000,now:12000};assert.equal(viewerFrameStatus(c),'progressing');assert.equal(viewerFrameStatus({...c,frozen:true}),'frozen');assert.equal(viewerFrameStatus({...c,connected:false}),'disconnected');assert.equal(viewerFrameStatus({...c,advancedAt:null}),'no-progress');assert.equal(viewerFrameStatus({...c,now:15000}),'no-progress');assert.equal(viewerFrameStatus({...c,now:16001}),'unconfirmed');assert.equal(remainingTrialSeconds(15001,10000),6);assert.equal(remainingTrialSeconds(10000,15000),0);assert.equal(remainingTrialSeconds(null,15000),null);});

import {viewerDiagnostic,hostDiagnostic} from '../src/peer-monitor.js';
const goodDiagnostic={connected:true,observedAt:10000,advancedAt:10000,now:12000,metrics:{route:{local:'host',remote:'host',protocol:'udp',rttMs:25},video:{width:1280,height:720,fps:10,kbps:1}}};
test('viewer advice separates intentional freeze, browser offline, signaling recovery and stale observations',()=>{
 const d=goodDiagnostic;
 for(const [patch,expected] of [[{frozen:true},'frozen'],[{online:false},'browser-offline'],[{recovering:true},'signal-retry'],[{connected:false},'disconnected'],[{now:16001},'unconfirmed'],[{advancedAt:null},'no-progress'],[{},'progressing']])assert.equal(viewerDiagnostic({...d,...patch}),expected);
});
test('viewer advice separates path, RTT, resolution, fps and missing observations',()=>{
 const d=goodDiagnostic,m=d.metrics;
 for(const [route,video,expected] of [[{local:'relay'}, {},'relay-observed'],[{protocol:'unknown'}, {},'route-unconfirmed'],[{rttMs:350},{},'rtt-high'],[{}, {width:640},'below-hd'],[{}, {fps:7},'fps-low'],[{}, {fps:null},'partial-metrics'],[{rttMs:null},{},'partial-metrics'],[{}, {kbps:0},'progressing']])assert.equal(viewerDiagnostic({...d,metrics:{route:{...m.route,...route},video:{...m.video,...video}}}),expected);
 assert.equal(viewerDiagnostic({...d,metrics:null}),'unconfirmed');
});
test('host diagnostic excludes stale measurements and never equates sender stats with remote rendering',()=>{
 const s={state:'connected',metricsAt:10000,metrics:{rttMs:25,video:{kbps:0}}};
 assert.equal(hostDiagnostic([],{now:12000}),'no-receivers');assert.equal(hostDiagnostic([{state:'waiting'}],{now:12000}),'waiting');
 assert.equal(hostDiagnostic([s],{now:12000}),'host-observed');assert.equal(hostDiagnostic([s],{now:16001}),'partial-metrics');
 assert.equal(hostDiagnostic([s,{state:'disconnected'}],{now:12000}),'slot-interrupted');assert.equal(hostDiagnostic([s],{now:12000,recovering:true}),'signal-retry');
 assert.equal(hostDiagnostic([{...s,metrics:{rttMs:350,video:{kbps:1}}}],{now:12000}),'rtt-high');
});
