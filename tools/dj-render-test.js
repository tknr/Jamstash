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

// A long JS gap should not repaint or restart a correctly advancing layer.
canvas.style = {};
let active, starts = 0;
canvas.animate = (keys, timing) => {
    assert.equal(timing.duration, 4000);
    assert(!active);
    starts++;
    return active = {currentTime: 0, cancel() { active = null; }};
};
const smooth = {checked:true};
const scroll = env.scopePainter(host, 0, audio, smooth);
scroll.size(750, 140);
assert.equal(canvas.width, 1125);
audio.readyState = 4;
audio.currentTime = 100;
scroll(marks, 8, true);
const initial = copies;
active.currentTime = 400;
audio.currentTime += 0.4 * audio.playbackRate;
scroll(marks, 8);
assert.equal(copies, initial);
assert.equal(starts, 1);
audio.currentTime += 0.2;
scroll(marks, 8);
assert.equal(starts, 2);
active.currentTime = 3000;
audio.currentTime += 3 * audio.playbackRate;
scroll(marks, 8);
assert.equal(starts, 3);
scroll.waiting = true; scroll(marks, 8); assert(!active);
scroll.waiting = false; scroll(marks, 8); assert(active);
audio.paused = true; scroll(marks, 8); assert(!active);
audio.paused = false; scroll(marks, 8); assert(active);
audio.seeking = true; scroll(marks, 8); assert(!active);
audio.seeking = false;
smooth.checked = false; scroll.size(750, 140); scroll(marks, 8, true);
assert.equal(canvas.width, 750); assert(!active);
console.log('Smooth scroll, 400 ms gap, drift, refill, waiting, pause, seek and fallback passed');
// Drag preview paints a hypothetical coordinate, without touching audio
// or running the predictive motion. Release resumes real-clock motion.
smooth.checked=true; scroll.size(750,140); scroll(marks,8,true); assert(active);
const realTime=audio.currentTime;
scroll(marks,8,false,220); assert(!active); assert.equal(audio.currentTime,realTime);
const previewCopies=copies;
scroll(marks,8,false,220); assert.equal(copies,previewCopies);
scroll(marks,8,false,221); assert(copies>previewCopies);
scroll(marks,8,false); assert(active); assert.equal(audio.currentTime,realTime);
scroll.cancel();
console.log('Waveform seek preview holds visual position without altering the audio clock');


// Model Safari reporting running while its shared audio clock is frozen.
let timeout, retry = false, resumes = 0, cycles = 0, primes = 0, pendingSuspend;
env.setTimeout = fn => { timeout = fn; return 1; };
env.clearTimeout = () => { timeout = null; };
const ctx = {
    state:'running', currentTime:10, sampleRate:48000,
    resume(){ resumes++; return Promise.resolve(); },
    suspend(){ cycles++; return {then(fn){pendingSuspend=fn;}}; },
    createBuffer(){return {};},
    createBufferSource(){return {start(){primes++;},connect(){},disconnect(){}};}
};
const guard = env.pcmClock(ctx, show => { retry=show; });
audio.mode='pcm'; smooth.checked=true;
const guarded=env.scopePainter(host,1,audio,smooth,guard);
guarded.size(750,140);
guard.warmUp(); assert(!guard.held()); assert.equal(primes,1);
guard.start(0); guard.start(20);
assert.equal(primes,1);
guarded(marks,8,true); assert(!active);
for(const t of [200,400,600]) guard.sample(t);
assert.equal(cycles,0);
guard.sample(800); assert.equal(cycles,1);
guard.sample(1000); assert(!retry);
pendingSuspend(); assert.equal(resumes,4);
guard.sample(1200); assert(retry);
guard.sample(2000); assert.equal(cycles,1);
guard.recover(2100); assert.equal(cycles,2);
timeout(); assert.equal(resumes,5);
const late=pendingSuspend;
guard.sample(2200); guard.recover(2201); late();
assert.equal(resumes,5); // a late completion must not finish the newer cycle
pendingSuspend(); assert.equal(resumes,6);
ctx.currentTime+=0.3; guard.sample(2300);
guarded(marks,8); assert(active); assert(!retry);
ctx.currentTime+=3; guard.sample(5300); assert.equal(cycles,3);
guard.sample(5500); guarded(marks,8); assert(!active);
guard.reset(); guard.start(10000); guard.sample(12000);
assert.equal(cycles,3); // a single long JS gap cannot trigger recovery
ctx.state='interrupted';
for(const t of [12200,12400,12600]) guard.sample(t);
assert.equal(cycles,3); assert.equal(resumes,8);
guard.close(); guard.sample(15000); assert(!retry);
console.log('PCM clock warm-up, frozen motion, bounded retry, progress and interruptions passed');

// The grid and sample tile share source coordinates even when pitch changes.
// Test actual draw commands rather than inferring phase from the UI label.
window.JamstashBeatGrid = require('../app/player/dj-beatgrid');
let gridRects = [];
const oldRect = pen.fillRect;
pen.fillRect = function (x,y,w,h) {
    if (typeof this.fillStyle === 'string' && this.fillStyle.startsWith('rgba(')) {
        gridRects.push({x,y,w,h,style:this.fillStyle});
    }
    oldRect.call(this,x,y,w,h);
};
host.clientWidth = 375;
const beatPaint = env.scopePainter(host,0,audio,{checked:false});
beatPaint.size(750,140);
audio.currentTime = 10.25;
audio.paused = true;
marks.grid = {bpm:120,anchorSec:.25,beatsPerBar:4};
for (const rate of [1,1.15,.85]) {
    audio.playbackRate = rate;
    gridRects = [];
    beatPaint(marks,8,true);
    const center = gridRects.find(r=>r.x===375 && r.style.includes('255,117,103'));
    assert(center,'Expected a bar marker under the playhead');
    const next = Math.round(375 + .5 * 750/(8*rate));
    assert(gridRects.some(r=>r.x===next && r.style.includes('224,240,250')), 'Beat alignment drifted with pitch');
}
marks.gridVisible = false;
gridRects=[];
beatPaint(marks,8,true);
assert.equal(gridRects.length,0);
console.log('Beat Grid source coordinates, pitch, DPR and visibility passed');
