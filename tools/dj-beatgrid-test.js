'use strict';
const assert = require('assert');
const grid = require('../app/player/dj-beatgrid.js');
function approx(actual, expected, tolerance = 0.025) {
    assert(Math.abs(actual - expected) < tolerance, `${actual} differs from ${expected}`);
}
for (const bpm of [80, 100, 120, 128, 140, 174, 180]) {
    const fps = 200, length = 46 * fps, onsets = new Float32Array(length), period = 60 / bpm;
    for (let n = 0; n < Math.floor(46 / period); n++) {
        let frame = Math.round((0.19 + n * period) * fps);
        if (frame < length - 3) {
            onsets[frame] = 1;
            onsets[frame + 1] = 0.5;
        }
    }
    let detected = grid.detect(onsets, fps, bpm);
    assert(detected, `No grid for ${bpm}`);
    approx(grid.nearest(detected, 20.19).time, 0.19 + Math.round(20 / period) * period, 0.03);
    let lines = [];
    grid.each(detected, 0, 44, (time, ordinal, downbeat) => lines.push({time, ordinal, downbeat}));
    assert(lines.length > 20);
    assert(lines.every(line => line.downbeat === (line.ordinal % 4 === 0)));
    let shifted = grid.shift(detected, 0.01);
    assert(shifted.manual);
    approx(shifted.anchorSec, detected.anchorSec + 0.01, 1e-4);
    let faster = grid.withBpm(detected, bpm * 2);
    assert(faster.manual && faster.bpm === bpm * 2);
    approx(faster.anchorSec, detected.anchorSec, 1e-5);
}
let many = 0;
grid.each({bpm: 180, anchorSec: 0, beatsPerBar: 4}, 0, 720, () => many++);
assert(many <= 800, 'Unbounded render iteration');
assert.equal(grid.normalize({bpm: 0, anchorSec: 0}), null);
assert.equal(grid.detect(new Float32Array(10000), 200, 128), null);
assert.equal(grid.nearest(null, 1), null);
console.log('Jamstash Beat Grid 0.2.12: all tests passed');
// Detect the same beat phase after a quiet 8-second intro.
{
    const fps = 200, envelope = new Float32Array(55 * fps), bpm = 128;
    for (let time = 8.23; time < 55; time += 60 / bpm) {
        envelope[Math.round(time * fps)] = 1;
    }
    const result = grid.detect(envelope, fps, bpm);
    assert(result, 'Grid should survive a silent intro');
    approx(grid.nearest(result, 8.23).time, 8.23, 0.03);
}

// A crop from the middle of a track must retain the absolute time origin.
{
    const fps = 200, bpm = 173.32, start = 91.137, phase = 0.237, period = 60 / bpm;
    const env = new Float32Array(fps * 40);
    for (let beat = Math.ceil((start - phase) / period); phase + beat * period < start + 40; beat++) {
        const frame = Math.round((phase + beat * period - start) * fps);
        if (frame >= 0 && frame < env.length) env[frame] = 1;
    }
    const result = grid.detect(env, fps, bpm, start);
    assert(result);
    for (const beat of [0, 300, 1000]) {
        const t = phase + beat * period;
        approx(grid.nearest(result, t).time, t, 0.018);
    }
}
// On a long steady track, a slight tempo estimation error must not accumulate.
{
    const fps = 200, bpm = 164.72, period = 60 / bpm, phase = 0.297;
    const env = new Float32Array(fps * 360);
    for (let t = phase; t < 360; t += period) {
        const i = Math.round(t * fps);
        if (i < env.length) env[i] = 1;
    }
    const result = grid.detect(env, fps, 164.71);
    assert(result);
    approx(result.bpm, bpm, 0.005);
    for (const n of [0, 500, 950]) approx(grid.nearest(result, phase + n * period).time, phase + n * period, 0.02);
}
// Sparse overview bars are stable with viewport resizing and high DPR.
for (const width of [300, 375, 750, 1600]) {
    const lines = [], g = {anchorSec: 12.345, bpm: 174, beatsPerBar: 4};
    grid.visible(g, 0, 720, width, 12, true, (time, ordinal, bar) => {
        assert(bar && ordinal % 4 === 0);
        lines.push(time * width / 720);
    });
    assert(lines.length > 1 && lines.length <= width / 12 + 1);
    assert(lines.every((x, i) => !i || x - lines[i - 1] >= 12 - 1e-6));
    const detail = [];
    grid.visible(g, 12, 20, width, 7, false, (time, ordinal, bar) => detail.push({time, bar}));
    assert(detail.some(x => !x.bar) && detail.some(x => x.bar));
    assert(detail.every((x, i) => !i || x.time > detail[i - 1].time));
}
console.log('Absolute retry origins, long-track drift and CSS-pixel overview spacing passed');
