// Node 18+. Deterministic rAF and Canvas command tests, no browser dependency.
'use strict';
const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');
const source = fs.readFileSync(require.resolve('../app/player/dj.js'), 'utf8');
let pending, cost = 0, time = 0, paints = 0, copies = 0, allocated = 0;
const window = {
    requestAnimationFrame(fn) { assert(!pending); pending = fn; return 1; },
    cancelAnimationFrame() { pending = null; }
};
const pen = {
    clearRect() {}, fillRect() { paints++; },
    createLinearGradient() { return {addColorStop() {}}; },
    drawImage(image, x, y, w, h) {
        assert(w > 0 && h > 0 && Number.isFinite(x));
        copies++;
    }
};
const document = {createElement() { allocated++; return {getContext: () => pen}; }};
const env = {window, document, performance: {now: () => time}};
vm.runInNewContext(source.slice(source.indexOf('function scopePainter('),
    source.indexOf('function mixer(')), env);
let frames = 0, reports = [];
const loop = env.frameClock(() => { frames++; time += cost; return true; },
    (...args) => reports.push(args));
function run(hz, seconds) {
    for (let i = 0; i < hz * seconds; i++) {
        const fn = pending;
        pending = null;
        const stamp = time; fn(stamp);
        time = stamp + 1000 / hz;
    }
}
loop.wake(); loop.wake();
run(60, 2);
assert.equal(frames, 120);
loop.select('30'); frames = 0; run(60, 2); assert.equal(frames, 60);
loop.select('60'); frames = 0; run(120, 2); assert.equal(frames, 120);
loop.select('auto'); cost = 12; run(60, 4);
assert.equal(reports.at(-1)[3], 30);
cost = 0; run(60, 8); assert.equal(reports.at(-1)[3], 60);
time += 90; run(60, 2);
assert(reports.some(r => r[2] > 0));
loop.stop(); assert(!pending);
document.hidden = true; loop.wake(); assert(!pending);
document.hidden = false; loop.select('auto'); run(30, 4);
assert.equal(reports.at(-1)[3], 30);
loop.stop();
const canvas = {width: 750, height: 140, getContext: () => pen};
const host = {querySelector: s => s === 'canvas' ? canvas : {}};
const audio = {currentTime: 10, playbackRate: 1};
const paint = env.scopePainter(host, 0, audio);
const marks = {analysis: {seconds: 360, detail: new Uint8Array(36000)}, hot: []};
paint(marks, 8, true);
const before = paints;
for (let i = 0; i < 60; i++) { audio.currentTime += 1/60; paint(marks, 8); }
assert.equal(paints, before);
assert(copies >= 120 && copies <= 183);
const count = copies;
paint(marks, 8); assert.equal(copies, count);
audio.playbackRate = 1.18;
for (const t of [0, 46, 350, 359, 30, 240]) { audio.currentTime = t; paint(marks, 16); }
assert(allocated <= 6);
const old = paints;
marks.analysis.detail = new Uint8Array(36000);
paint(marks, 16);
assert(paints > old);
console.log('Frame caps, Auto recovery, long gaps, hidden state, wave tiles and invalidation passed');
