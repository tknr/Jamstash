/* Deterministic audio-engine regression. No real browser or media files. */
'use strict';
const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');
const source = fs.readFileSync(require.resolve('../app/player/dj.js'), 'utf8');
const audios = [], nodes = [], urls = new Set();
let serial = 0, decodeGate;
class Audio {
    constructor() { this.paused = true; this.ended = false; this.readyState = 0; this.currentTime = 0;
        this.duration = 20; this.error = null; this.r = 1; this.k = true; this.rw = this.kw = 0;
        this.buffered = {length: 0}; audios.push(this); }
    get playbackRate() { return this.r; }
    set playbackRate(x) { this.rw++; this.r = x; }
    get preservesPitch() { return this.k; }
    set preservesPitch(x) { this.kw++; this.k = x; }
    load() { this.readyState = this.src ? 4 : 0; if (this.src) queueMicrotask(() => this.onloadedmetadata()); }
    pause() { this.paused = true; }
    play() { this.paused = false; return Promise.resolve(); }
    removeAttribute() { this.src = ''; }
}
let duration = 20;
class OfflineAudioContext {
    constructor(channels, length, rate) { this.rate = rate; }
    async decodeAudioData() {
        if (decodeGate) { await decodeGate; }
        return {duration, sampleRate:this.rate, numberOfChannels:2, length:Math.ceil(duration*this.rate)};
    }
}
const ctx = {currentTime:0, createMediaElementSource:()=>({connect(){},disconnect(){}}),
    createBufferSource() {
        const node = {starts:[], stops:0, values:[], connect(){}, disconnect(){},
            start(...a){this.starts.push(a);}, stop(){this.stops++;}};
        node.playbackRate = {setValueAtTime:(...a)=>node.values.push(a)};
        nodes.push(node); return node;
    }};
const env = {Audio, OfflineAudioContext, Blob, AbortController, setTimeout, clearTimeout,
    setInterval:()=>1, clearInterval(){}, URL:{createObjectURL(){const url='blob:'+ ++serial; urls.add(url); return url;},
        revokeObjectURL(url){assert(urls.delete(url));}},
    fetch:async url=> {
        if (url === 'bad') throw Error('private-url');
        if (url === 'partial') return new Response('partial', {status:206});
        return new Response('audio', {headers:url === 'big' ? {'Content-Length':'50000000'} : {'Content-Type':'audio/mpeg'}});
    }};
vm.runInNewContext(source.slice(source.indexOf('var localTail ='), source.indexOf('    // Cache in source-time')),env);
function load(engine, url, mode, seconds=20) {
    return new Promise((resolve,reject)=>{
        const timer=setTimeout(()=>reject(Error('Test timeout')),1500);
        engine.onloadedmetadata=()=>{clearTimeout(timer);resolve();};
        engine.onerror=()=>{clearTimeout(timer);reject(Error(engine.problem));};
        engine.loadTrack(url,mode,seconds,()=>{});
    });
}
const tick=()=>new Promise(resolve=>setImmediate(resolve));
(async()=>{
    const a=env.deckAudio(ctx,{}), b=env.deckAudio(ctx,{});
    await load(a,'track-a','stream');
    a.setRate(1,true); a.setRate(1,true); assert.equal(audios[0].rw,0); assert.equal(audios[0].kw,0);
    await a.play(); a.setRate(1.02,true); a.setRate(1.02,true); a.setRate(1,true);
    assert.equal(audios[0].rw,2); assert.equal(audios[0].kw,0); assert.equal(a.paused,false);
    a.setRate(1,false); assert.equal(audios[0].kw,1); assert.equal(audios[0].rw,2); a.pause();
    await load(a,'track-a','local'); assert(a.analysisSrc.startsWith('blob:')); assert(a.lockSupported);
    await load(b,'track-b','pcm'); assert(!b.lockSupported); assert.equal(b.readyState,4);
    assert.equal(b.buffered.end(0),20); assert.equal(b.duration,20);
    await b.play(); const first=nodes.at(-1); assert.deepEqual(first.starts,[[0,0]]);
    ctx.currentTime=1; b.setRate(1.02,false); assert.equal(b.currentTime,1);
    ctx.currentTime=2; assert(Math.abs(b.currentTime-2.02)<1e-6);
    b.setRate(0.98,false); ctx.currentTime=3; assert(Math.abs(b.currentTime-3)<1e-6);
    b.setRate(1,false); b.setRate(1,false); assert.equal(first.starts.length,1); assert.equal(first.stops,0);
    assert.equal(first.values.length,4); assert.equal(b.rateWrites,3); assert.equal(b.lockWrites,0);
    b.currentTime=10; assert.equal(first.stops,1); assert.equal(nodes.length,2); assert.equal(b.currentTime,10);
    ctx.currentTime=4; b.pause(); assert.equal(b.currentTime,11); assert(b.paused);
    await b.play(); assert.equal(nodes.at(-1).starts[0][1],11);
    b.pause();
    assert.equal(urls.size,1); // only Native owns a Blob URL
    duration=330; await load(a,'track-a','pcm',330);
    duration=486; await load(b,'track-b','pcm',486);
    assert.equal(env.pcmUsed,816*24000*8);
    assert.equal(urls.size,0);
    await a.play(); await b.play();
    const pair=nodes.slice(-2);
    for(let i=0;i<40;i++) {
        ctx.currentTime+=0.1;
        a.setRate(i%2?1.02:0.98,false); b.setRate(i%2?0.98:1.02,false);
    }
    assert(pair.every(n=>n.starts.length===1 && !n.stops));
    assert(a.currentTime>3.9 && b.currentTime>3.9);
    a.pause(); const at=b.currentTime;
    await assert.rejects(load(a,'track-a','pcm-hq',330),/PCM total/); await tick();
    assert.equal(env.pcmUsed,486*24000*8);
    // A slightly longer decode than promised crosses the shared budget.
    duration=563; await assert.rejects(load(a,'track-a','pcm',562),/PCM total/); await tick();
    assert.equal(env.pcmUsed,486*24000*8);
    await assert.rejects(load(a,'bad','pcm',20),/Preload/); await tick();
    duration=20; await load(a,'replacement','pcm'); await tick();
    ctx.currentTime+=1;
    assert.equal(b.readyState,4);
    assert(!b.paused && b.currentTime>at+0.9 && pair[1].stops===0);
    assert.equal(env.pcmUsed,(486+20)*24000*8);
    await load(a,'empty','stream'); await tick();
    assert.equal(env.pcmUsed,486*24000*8);
    b.destroy(); await tick(); assert.equal(env.pcmUsed,0);
    duration=20;
    await load(a,'track-a','pcm-hq'); assert.equal(a.analysisSrc.sampleRate,44100);
    await assert.rejects(load(a,'track-a','pcm',0),/known duration/); await tick();
    await assert.rejects(load(a,'track-a','pcm',1100),/PCM total/); await tick();
    await assert.rejects(load(a,'partial','local'),/Full stream unavailable/); await tick();
    await assert.rejects(load(a,'big','local'),/40 MiB/); await tick();
    await assert.rejects(load(a,'bad','local'),/^Error: Preload \/ decode failed$/); await tick();
    await load(a,'track-a','pcm'); await a.play();
    nodes.at(-1).onended(); assert(a.ended); assert(a.paused); assert.equal(a.currentTime,20);
    a.destroy(); await tick(); assert.equal(urls.size,0);
    // Cancel a decode without publishing a stale buffer or leaking its reservation.
    let unlock; decodeGate = new Promise(resolve=>{unlock=resolve;});
    const c=env.deckAudio(ctx,{}), d=env.deckAudio(ctx,{});
    c.onloadedmetadata=assert.fail; c.onerror=assert.fail;
    c.loadTrack('track-c','pcm',20,()=>{}); await tick(); await tick();
    c.destroy(); unlock(); decodeGate=null; await tick();
    await load(d,'track-d','pcm'); d.destroy(); await tick(); assert.equal(urls.size,0);
    assert.equal(env.pcmUsed,0);
    const probe=env.playbackProbe();
    probe.sample(0,10,true); probe.sample(200,10,true); probe.sample(400,10,true); probe.sample(600,10,true);
    assert.equal(probe.summary(),'stall 1/600ms');
    probe.sample(800,10.2,true); probe.sample(1000,10.4,true); probe.interrupt();
    probe.sample(3000,10.4,true); assert.equal(probe.summary(),'stall 1/600ms');
    probe.sample(3500,10.4,false); probe.sample(4000,10.4,true); probe.sample(4400,10.4,true);
    assert.equal(probe.summary(),'stall 2/600ms'); probe.reset(); assert.equal(probe.summary(),'stall 0/0ms');
    console.log('Guarded native rate/lock, dual PCM 24/44.1 kHz, shared budget, continuous rate, seek/pause/end, preload limits, reservation, cancellation, URL cleanup and stall probe passed');
})().catch(e=>{console.error(e);process.exitCode=1;});
