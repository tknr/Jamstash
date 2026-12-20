/* node tools/dj-analysis-test.js — no dependencies or external audio. */
'use strict';
const assert = require('node:assert/strict');
const analyse = require('../app/player/dj-worker');
const rate = 12000;
function rhythm(bpm, seconds, hats) {
    const pcm = new Float32Array(rate * seconds);
    const beat = 60 / bpm;
    let seed = 123;
    for (let i = 0; i < pcm.length; i++) {
        const t = i / rate - 1.217;
        if (t < 0) continue;
        const p = t % beat;
        seed = (1664525 * seed + 1013904223) >>> 0;
        const noise = seed / 2147483648 - 1;
        const kick = Math.sin(2 * Math.PI * (58 * p + 1 - Math.exp(-p * 50))) * Math.exp(-p * 24);
        const hat = noise * Math.exp(-((t + beat / 2) % beat) * 75);
        pcm[i] = kick * 0.8 + (hats ? 0.28 * hat + 0.03 * noise + 0.09 * Math.sin(t * 980) : 0);
    }
    return pcm;
}
for (const bpm of [80, 90, 100, 112, 120, 123.45, 126, 128, 132, 140, 150, 165, 174]) {
    const pcm = rhythm(bpm, 32, true);
    const result = analyse([pcm,pcm], rate);
    console.log(bpm, result.bpm);
    assert.ok(Math.abs(result.bpm - bpm) < 0.15);
    assert.ok(result.grid, `Missing grid at ${bpm} BPM`);
    const nearest = require("../app/player/dj-beatgrid").nearest(result.grid, 1.217);
    assert.ok(Math.abs(nearest.time - 1.217) < 0.025);
    assert.equal(result.peaks.length,1600);
    assert.equal(result.detail.length,3200);
    assert.ok(Math.max(...result.detail)>200);
    assert.equal(result.peaks[0],0);
    assert.ok(Math.max(...result.peaks) > 120);
}
const silent = new Float32Array(rate * 25);
assert.equal(analyse([silent], rate).bpm, null);
assert.equal(analyse([rhythm(126, 5, false)], rate).bpm, null);
const sine = silent.map((_, i) => Math.sin(2 * Math.PI * 440 * i / rate));
assert.equal(analyse([sine], rate).bpm, null);
const mono = rhythm(126, 30, false);
assert.equal(analyse([mono], rate).bpm, 126);
assert.equal(analyse([silent.slice(0, rate * 20), mono.slice(0, rate * 20)], rate).bpm, 126);
// Irregular transients obscure a shorter steady drum section in the full track.
const longIntro = new Float32Array(rate * 180);
let seed = 11;
for (let n = 0; n < longIntro.length - 500; ) {
    seed = (1664525 * seed + 1013904223) >>> 0;
    for (let i = 0; i < 500; i++) longIntro[n+i] = Math.sin(i*0.045)*Math.exp(-i/170);
    n += 800 + (seed % 3000);
}
assert.equal(analyse([longIntro],rate).bpm, null);
longIntro.set(rhythm(174,40,true), 90*rate);
const retry = analyse([longIntro], rate);
console.log('Mid-track retry', retry.windowStart, retry.bpm);
assert.equal(retry.bpm,174);
assert.equal(retry.windowStart,90);
assert.equal(retry.peaks.length,1600);
assert.equal(retry.seconds,180);
assert.equal(retry.scanVersion,4);
assert.ok(retry.grid, "Mid-track BPM should also have beat grid");
const gridApi = require('../app/player/dj-beatgrid');
for (let beat of [0, 30, 80]) {
    const time = 90 + 1.217 + beat * 60 / 174;
    assert.ok(Math.abs(gridApi.nearest(retry.grid,time).time - time) < 0.025);
}
console.log('Analysis tests passed');
