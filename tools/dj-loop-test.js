'use strict';
const assert = require('assert');
const grid = require('../app/player/dj-beatgrid.js');
const g = {bpm:120,anchorSec:.237};
const near=(a,b)=>assert(Math.abs(a-b)<1e-7,[a,b]);
let loop = grid.autoLoop(g, 2.6, 4, 20, true);
near(loop.start, 2.737);
near(loop.end, 4.737);
let raw=grid.autoLoop(g, 2.6, 4, 20, false);
near(raw.start,2.6); near(raw.end,4.6);
assert.strictEqual(grid.autoLoop(g, 19.8, 4, 20, true),null);
assert.strictEqual(grid.autoLoop(null, 1, 4, 20, true),null);
assert.strictEqual(grid.loopRange(5,4,20),null);
assert.strictEqual(grid.loopRange(-1,4,20),null);
assert.strictEqual(grid.loopRange(1,1.001,20),null);
assert.strictEqual(grid.loopRange(1,1.1,20,.25),null);
for (let n=1;n<=1000;n++) {
    near(grid.wrapLoop(loop,loop.start+n*(loop.end-loop.start)+.03),loop.start+.03);
}
near(grid.wrapLoop(loop,loop.end),loop.start);
near(grid.wrapLoop(loop,loop.start+.1),loop.start+.1);
console.log('Auto/Manual bounds, source-time Quantize and 1000 mathematical wraps PASS');
