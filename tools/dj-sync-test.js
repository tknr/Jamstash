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

const {startDelay, correction} = require('../app/player/dj-beatgrid.js');
for (const meter of [3, 4]) {
    const ref = {...a, grid:{...a.grid,beatsPerBar:meter}};
    const other = {...ref,time:ref.time+.5};
    near(phase(ref,other,true).beats,1);
    near(syncPlan(ref,other,true).time,ref.time);
    near(phase(ref,other).beats,0);
    near(startDelay(ref,0),.45);
    for (const bars of [1,2,4]) near(startDelay(ref,bars),bars*meter*.5-1.05);
    assert.strictEqual(startDelay({...ref,loop:{start:.5,end:1.3}},1),null);
    assert.strictEqual(syncPlan(ref,{...other,grid:{...ref.grid,beatsPerBar:7-meter}},true),null);
}
near(startDelay({...a,rate:1.25},0),.36);
near(startDelay({...a,time:1.699},0),.501);
for (const ms of [-90,-10,0,10,90]) near(correction(ms),0);
for (const ms of [-80,-30,-11,11,30,80]) {
    let error = ms;
    for (let i=0;i<50;i++) error += correction(error)*200;
    assert(Math.abs(error)<=10);
}
console.log('Bar Sync, 3/4 and 4/4 boundaries, lock convergence and dead band PASS');
