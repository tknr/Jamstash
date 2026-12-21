'use strict';
const assert = require('assert');
const grid = require('../app/player/dj-beatgrid.js');
const g = {bpm: 120, anchorSec: .237};
function near(actual, expected) {
    assert(actual !== null && Math.abs(actual - expected) < 1e-9, [actual, expected]);
}
near(grid.snap(g, 1.12, 10), 1.237);
near(grid.snap(g, -10, 10), .237);
near(grid.snap(g, 10, 10), 9.737);
near(grid.snap(g, .39, 10, .5), .487);
near(grid.jumpTarget(g, 1.12, 4, 10, false), 3.12);
near(grid.jumpTarget(g, 1.12, 4, 10, true), 3.237);
near(grid.jumpTarget(g, 1.12, -8, 10, false), 0);
near(grid.jumpTarget(g, 1.12, -8, 10, true), .237);
near(grid.jumpTarget(g, 9.9, 16, 10, false), 10);
assert.strictEqual(grid.snap(g, .1, .1), null);
assert.strictEqual(grid.snap(null, 1, 10), null);
assert.strictEqual(grid.jumpTarget(g, 1, NaN, 10, true), null);
for (const bpm of [80, 123.45, 128, 174]) {
    const g = {bpm, anchorSec: -.213};
    const t = 20.789;
    const j = grid.jumpTarget(g, t, 16, 120, false);
    near(grid.jumpTarget(g, j, -16, 120, false), t);
    const snapped = grid.snap(g, t, 120);
    near(grid.jumpTarget(g, snapped, 16, 120, true), snapped + 960 / bpm);
}
console.log('Bounded source-time quantization and beat jump PASS');
