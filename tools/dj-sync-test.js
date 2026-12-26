'use strict';
const assert = require('assert');
const {phase, syncPlan} = require('../app/player/dj-beatgrid.js');
const a = {grid:{bpm:120, anchorSec:.2}, time:1.25, rate:1, seconds:80};
const b = {grid:{bpm:125, anchorSec:.1}, time:1.3, rate:1, seconds:80};
const near = (x, y) => assert(Math.abs(x-y)<1e-7, x+' != '+y);
near(phase(a,b).ms,200);
near(phase(a,{...a,time:1.20}).ms,-50);
near(phase(a,{...a,time:1.70}).ms,-50);
near(phase({...a,rate:1.25},b).ms,160);
near(syncPlan(a,b).pitch,-4);
near(syncPlan(a,b).time,1.108);
near(syncPlan(a,{...b,time:.01}).time,.148);
near(syncPlan(a,{...b,time:1.56,seconds:1.57}).time,1.108);
near(syncPlan(a,{...b,loop:{start:1.2,end:1.6}}).time,1.588);
assert.strictEqual(syncPlan(a,{...b,loop:{start:1.2,end:1.5}}),null);
assert.strictEqual(syncPlan(a,{...b,seconds:.1,time:.01}),null);
assert.strictEqual(phase(a,{...b,grid:null}),null);
assert.strictEqual(syncPlan({...a,rate:0},b),null);
assert.strictEqual(syncPlan(a,{...b,time:NaN}),null);
for(const bpm of [112,119.99,120,123.45,128,130]) {
    const f = {...b,grid:{bpm,anchorSec:-.147}};
    const plan = syncPlan(a,f);
    const rate = 1 + Number(plan.pitch.toFixed(2))/100;
    for(let t=0;t<=65;t+=.25) {
        const d = phase({...a,time:a.time+t},{...f,time:plan.time+t*rate});
        assert(Math.abs(d.ms)<4);
    }
}
console.log('Beat Sync phase, boundaries, loops and 65 s pitch rounding simulation PASS');
