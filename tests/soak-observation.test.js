import test from 'node:test';
import assert from 'node:assert/strict';
import {needsSoakSample} from './signal-soak.js';
test('one-hour regression: 3601432ms with 1199 observations cannot finish',()=>{assert.equal(needsSoakSample(3601432,1199,3600000),true);assert.equal(needsSoakSample(3604435,1200,3600000),false);});
test('duration and minimum count are independent mandatory gates',()=>{for(const hold of [60000,120000,300000,600000,1800000,3600000,7200000,14400000]){const n=Math.ceil(hold/3000);assert.equal(needsSoakSample(hold-1,n,hold),true);assert.equal(needsSoakSample(hold,n-1,hold),true);assert.equal(needsSoakSample(hold,n,hold),false);}});
test('sequential measurement overhead does not reduce sample count',()=>{let elapsed=0,n=0;const hold=3600000;while(needsSoakSample(elapsed,n,hold)){elapsed+=3004;n++;assert.ok(n<=1200);}assert.equal(n,1200);assert.equal(elapsed,3604800);assert.ok(elapsed<3900000);});

test('two and four hour sample counts remain mandatory despite cumulative overhead',()=>{for(const hold of [7200000,14400000]){let elapsed=0,n=0;while(needsSoakSample(elapsed,n,hold)){elapsed+=3004;n++;assert.ok(n<=hold/3000);}assert.equal(n,hold/3000);assert.ok(elapsed<hold+300000);}});
