import test from 'node:test';import assert from 'node:assert/strict';import {estimate} from '../src/quota.js';
test('표준 20명 40시간 648GB',()=>{const r=estimate(20,40,1.5);assert.ok(Math.abs(r.gb-648)<1e-8);assert.equal(r.within,true);});
test('문서형 20명 최대 약 74.07시간',()=>assert.ok(Math.abs(estimate(20,40,1).maxHours-74.074074)<.0001));
test('대규모 사용량 차단 판단',()=>{const r=estimate(50,40,3);assert.equal(r.within,false);assert.ok(r.overageUSD>0);});
test('비정상 입력 거부',()=>{for(const a of [[0,1,1],[51,1,1],[1,-1,1],[1,1,NaN],[1.1,1,1]])assert.throws(()=>estimate(...a));});
test('0시간은 0GB',()=>assert.equal(estimate(20,0,1).gb,0));
