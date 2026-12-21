/* Deterministic audio-engine regression. No real browser or media files. */
'use strict';
const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');
const source = fs.readFileSync(require.resolve('../app/player/dj.js'), 'utf8');
const audios = [], deckGains = [], nodes = [], urls = new Set();
let serial = 0, decodeGate;
class Audio {
    constructor() { this.paused = true; this.ended = false; this.readyState = 0; this.currentTime = 0;
        this.duration = 20; this.error = null; this.deferMetadata = false; this.failBlobs = 0; this.badDurations = 0; this.r = 1; this.k = true; this.rw = this.kw = 0;
        this.buffered = {length: 0}; }
    get playbackRate() { return this.r; }
    set playbackRate(x) { this.rw++; this.r = x; }
    get preservesPitch() { return this.k; }
    set preservesPitch(x) { this.kw++; this.k = x; }
    load() {
        this.error = null;
        if (this.src && this.src.startsWith('blob:') && this.failBlobs > 0) {
            this.failBlobs--; this.readyState = 0; this.error = {code: 3};
            queueMicrotask(() => this.onerror()); return;
        }
        this.readyState = this.src && !this.deferMetadata ? 4 : 0;
        if (this.src && this.src.startsWith('blob:') && this.badDurations>0) {
            this.badDurations--; this.duration=7056;
        } else { this.duration=20; }
        if (this.readyState) queueMicrotask(() => this.onloadedmetadata());
    }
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
const ctx = {currentTime:0, createMediaElementSource:audio=>({connect(gain){
    let i=deckGains.indexOf(gain);
    if(i<0){i=deckGains.length;deckGains.push(gain);}
    const previous=audios[i];
    if(previous){audio.failBlobs=previous.failBlobs;audio.badDurations=previous.badDurations;}
    audios[i]=audio;
},disconnect(){}}),
    createBufferSource() {
        const node = {starts:[], stops:0, values:[], targets:[], connect(target){this.targets.push(target);}, disconnect(){this.disconnected=true;},
            start(...a){this.starts.push(a);}, stop(){this.stops++;}};
        node.playbackRate = {setValueAtTime:(...a)=>node.values.push(a)};
        nodes.push(node); return node;
    }};
class GainNode {
    constructor() {
        this.events = []; this.gain = {value:1,
            cancelScheduledValues: t => this.events.push(['cancel',t]),
            setValueAtTime: (v,t) => this.events.push(['set',v,t]),
            linearRampToValueAtTime: (v,t) => this.events.push(['ramp',v,t])};
    }
    connect(target){this.target=target;} disconnect(){this.disconnected=true;}
}
ctx.state='running';
const env = {inputTime:()=>Date.now(),window:{GainNode},Audio, OfflineAudioContext, Blob, AbortController, setTimeout, clearTimeout,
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
    // Complete native preload must allow a user Play gesture even if the
    // media engine withholds loadedmetadata until playback.
    audios[0].deferMetadata=true;
    await new Promise((resolve,reject)=>{
        const timer=setTimeout(()=>reject(Error('Missing native ready signal')),1500);
        a.onready=()=>{clearTimeout(timer);resolve();};
        a.loadTrack('track-a','local',20,()=>{});
    });
    assert(a.analysisSrc.startsWith('blob:')); assert(!a.loading); assert.equal(a.readyState,0);
    await a.play(); assert(!a.paused); a.pause(); audios[0].deferMetadata=false; a.onready=null;
    assert(a.lockSupported);
    // One initial native media failure: retain the complete downloaded
    // Blob, use a new URL once, and release the old URL.
    let retries=0;
    a.onretrying=()=>retries++;
    audios[0].failBlobs=1;
    const failedNative=audios[0], peerNative=audios[1];
    await load(a,'track-a','local');
    assert.notEqual(audios[0],failedNative); assert.equal(audios[1],peerNative);
    assert.equal(retries,1); assert.equal(urls.size,1); assert.equal(audios[0].crossOrigin,null);
    assert(!a.error); assert.equal(a.readyState,4);
    audios[0].badDurations=1;
    await load(a,'track-a','local');
    assert.equal(a.duration,20); assert.equal(retries,2); assert.equal(urls.size,1);
    // Never silently restart a deck after it has sounded.
    await a.play(); audios[0].onplaying();
    audios[0].error={code:3}; audios[0].onerror();
    assert.equal(retries,2); assert(a.error); a.pause();
    // Two failures: expose a bounded error, never silently fall back.
    audios[0].failBlobs=2;
    await assert.rejects(load(a,'track-a','local'),/Native preload error \(media code 3\)/);
    assert.equal(retries,3); assert.equal(urls.size,1); assert(a.error);
    await load(a,'track-a','stream');
    assert.equal(audios[0].crossOrigin,'anonymous'); assert.equal(urls.size,0); assert(!a.error);
    await load(a,'track-a','local');
    assert.equal(audios[0].crossOrigin,null); assert.equal(urls.size,1); a.onretrying=null;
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
    // Worklet construction / runtime failure must bypass only the failed deck
    // without losing PCM, replacing the other source, or changing shared clock.
    const keyErrors=[], processors=[], gainA={}, gainB={};
    let failCreate=true;
    env.window.AudioWorkletNode= class {
        constructor(ctx,name) {
            assert.equal(name,'jamstash-keylock-0211');
            if(failCreate) throw Error('Worklet constructor failed');
            this.port={postMessage(){}, close(){this.closed=true;}};
            this.armed=[]; this.pitch=[];
            this.parameters=new Map([['speed',{setValueAtTime:(...args)=>this.pitch.push(args)}], ['armed',{setValueAtTime:(...args)=>this.armed.push(args)}]]);
            processors.push(this);
        }
        connect(target){this.target=target;} disconnect(){this.disconnected=true;}
    };
    const support={ready:true,reportError(err){keyErrors.push(err.message);}};
    const unlocked=env.deckAudio(ctx,gainA,support), locked=env.deckAudio(ctx,gainB,support);
    await load(unlocked,'track-a','pcm'); await load(locked,'track-b','pcm');
    await unlocked.play(); const peer=nodes.at(-1);
    locked.setRate(1.02,true); await locked.play(); const badNode=nodes.at(-1);
    assert.equal(badNode.targets.at(-1).target,gainB);
    assert.equal(keyErrors.length,1); assert.equal(peer.stops,0);
    locked.pause(); failCreate=false;
    locked.setRate(1.02,true); await locked.play(); const liveNode=nodes.at(-1);
    assert.equal(liveNode.targets.at(-1),processors[0]);
    // A committed playing seek crossfades only its own PCM voice.
    const peerPosition=unlocked.currentTime;
    const oldStop=liveNode.stops;
    locked.seekTo(10,true);
    const next=nodes.at(-1);
    assert.equal(liveNode.stops,oldStop+1);
    assert.equal(next.starts[0][1],10);
    assert.equal(next.targets.at(-1),processors[1]);
    assert.equal(processors[0].target.events.at(-1)[0],'ramp');
    assert.equal(processors[0].target.events.at(-1)[1],0);
    assert.equal(processors[1].target.events.at(-1)[1],1);
    assert.equal(locked.currentTime,10);
    assert.equal(peer.stops,0); assert.equal(unlocked.currentTime,peerPosition);
    // Rapid successive seeks retire at most one outgoing node.
    locked.seekTo(12,true);
    assert.equal(next.stops,1); assert(processors[0].disconnected);
    const current=nodes.at(-1);
    assert.equal(current.starts[0][1],12);
    // The bounded retirement fallback releases the old processor even
    // when the test clock is frozen and no onended event is delivered.
    await new Promise(resolve=>setTimeout(resolve,100));
    assert(processors[1].disconnected); assert.equal(peer.stops,0);
    processors[2].onprocessorerror();
    assert.equal(current.targets.at(-1).target,gainB); assert.equal(current.stops,0);
    assert.equal(peer.stops,0); assert.equal(keyErrors.length,2);
    ctx.currentTime+=1; assert(unlocked.currentTime>0 && locked.currentTime>12);
    unlocked.destroy(); locked.destroy(); assert.equal(env.pcmUsed,0);
    console.log('Key Lock construction, seek crossfade and runtime fallback preserve peer source');
    // 100+ audio-clock wraps on both real engine state machines. Rate
    // changes preserve loop phase and disabling a loop resumes linear time.
    const la=env.deckAudio(ctx,{}), lb=env.deckAudio(ctx,{});
    await load(la,'loop-a','pcm'); await load(lb,'loop-b','pcm');
    assert(la.setLoop({start:2,end:2.5})); assert(lb.setLoop({start:4,end:4.75}));
    await la.play(); await lb.play();
    const loopNodes=nodes.slice(-2), startClock=ctx.currentTime;
    assert(loopNodes.every(n=>n.loop && n.starts.length===1 && n.stops===0));
    for(let n=0;n<1200;n++){
        ctx.currentTime=startClock+n*.1;
        const ta=la.currentTime,tb=lb.currentTime;
        assert(ta>=2-1e-7 && ta<2.5+1e-7 && tb>=4-1e-7 && tb<4.75+1e-7);
        const delta=Math.abs(ta-(2+(n*.1)%0.5)); assert(Math.min(delta,Math.abs(delta-.5))<1e-6);
    }
    const point=la.currentTime;la.setRate(1.06,false);
    assert(Math.abs(la.currentTime-point)<1e-8);
    ctx.currentTime+=.1;
    assert(la.currentTime>=2 && la.currentTime<2.5);
    const exit=la.currentTime;assert(la.setLoop(null));
    ctx.currentTime+=1;
    assert(Math.abs(la.currentTime-(exit+1.06))<1e-6);
    assert(!loopNodes[0].loop && loopNodes[1].loop && loopNodes.every(n=>n.stops===0));
    lb.pause(); const paused=lb.currentTime; ctx.currentTime+=1; assert.equal(lb.currentTime,paused);
    await lb.play(); assert(nodes.at(-1).loop); assert(lb.currentTime>=4&&lb.currentTime<4.75);
    la.destroy(); lb.destroy(); assert.equal(env.pcmUsed,0);
    console.log('PCM engine 100+ wraps, dual decks, pitch, EXIT, pause/resume and no restart PASS');

    // Low latency: no allocation on prepared Play, no PCM copies, one
    // standby per stopped deck, and no disturbance of the running peer.
    let wall=1000, handles=0;
    const timers=new Map();
    env.inputTime=()=>wall;
    env.setInterval=(fn,ms)=>{timers.set(++handles,{fn,ms});return handles;};
    env.clearInterval=id=>timers.delete(id);
    function sample(ms=16) {
        wall+=ms;
        for(const {fn,ms:delay} of Array.from(timers.values())) if(delay===16) fn();
    }
    const fast=env.deckAudio(ctx,{},support), other=env.deckAudio(ctx,{},support);
    await load(fast,'fast','pcm'); await load(other,'other','pcm');
    fast.setRate(1.05,true); other.setRate(1,false);
    const baseNodes=nodes.length, baseLocks=processors.length;
    assert(fast.prepare()); assert(fast.prepare()); assert(other.prepare());
    assert.equal(nodes.length,baseNodes+2); assert.equal(processors.length,baseLocks+1);
    const warm=nodes[baseNodes], warmLock=processors.at(-1), peerWarm=nodes.at(-1);
    assert.equal(warm.buffer,fast.analysisSrc); assert.equal(peerWarm.buffer,other.analysisSrc);
    assert.equal(warm.starts.length,0); assert.equal(warmLock.armed.length,0);
    assert(fast.latencySummary().includes('standby lock init'));
    warmLock.port.onmessage({data:'ready'});
    assert.equal(fast.latencySummary(),'standby lock');
    assert.equal(env.pcmUsed,40*24000*8);
    fast.currentTime=5; fast.setRate(.98,true); assert(fast.prepare());
    assert.equal(nodes.length,baseNodes+2);
    await other.play(wall); const otherStart=peerWarm.starts.length;
    const atClick=wall-4;
    await fast.play(atClick);
    assert.equal(nodes.length,baseNodes+2); assert.equal(processors.length,baseLocks+1);
    assert.equal(warm.starts[0][1],5); assert.equal(warm.values.at(-1)[0],.98);
    assert.equal(warmLock.armed[0][0],1); assert.equal(warmLock.pitch[0][0],.98);
    assert.equal(fast.latencySummary(),'warm · start 4ms · clock pending · DSP pending');
    ctx.currentTime+=.02; sample(20); wall+=15; warmLock.port.onmessage({data:'rendered'}); sample();
    assert.equal(fast.latencySummary(),'warm · start 4ms · clock 24ms · DSP 39ms');
    assert.equal(peerWarm.starts.length,otherStart); assert.equal(peerWarm.stops,0);
    fast.pause(); assert(fast.prepare()); const nextWarm=nodes.at(-1), nextLock=processors.at(-1);
    assert.equal(nextWarm.buffer,warm.buffer); assert.equal(warm.stops,1);
    fast.currentTime=8; fast.setRate(1.03,true);
    assert(fast.prepare()); assert.equal(nodes.at(-1),nextWarm);
    // Lock toggle discards only the unstarted standby; no stop() on it.
    fast.setRate(1.03,false); assert(nextWarm.disconnected); assert.equal(nextWarm.stops,0);
    assert(nextLock.disconnected); assert(nextLock.port.closed);
    assert(fast.prepare()); const noLock=nodes.at(-1);
    await fast.play(wall,9); assert.equal(nodes.at(-1),noLock); assert.equal(noLock.starts[0][1],9);
    assert(fast.latencySummary().includes('DSP n/a'));
    fast.pause(); fast.setRate(1,true); assert(fast.prepare());
    const idleLock=processors.at(-1), idleNode=nodes.at(-1);
    // A failed standby processor falls back to the same unlocked source.
    idleLock.onprocessorerror(); assert(idleLock.disconnected);
    assert.equal(idleNode.starts.length,0);
    await fast.play(wall); assert.equal(nodes.at(-1),idleNode);
    assert.equal(idleNode.starts.length,1); assert.equal(peerWarm.stops,0);
    // Fixed clock produces timeout, not a false latency measurement.
    sample(2100); assert(fast.latencySummary().includes('clock timeout'));
    fast.pause(); fast.setRate(1,true); assert(fast.prepare());
    const obsolete=nodes.at(-1), obsoleteLock=processors.at(-1);
    await load(fast,'replacement-fast','pcm'); assert(obsolete.disconnected);
    assert.equal(obsolete.starts.length,0); assert(obsoleteLock.disconnected);
    assert(fast.prepare()); const replacement=nodes.at(-1);
    fast.destroy(); other.destroy(); await tick(); assert(replacement.disconnected);
    const cold=env.deckAudio(ctx,{},support);
    await load(cold,'cold','pcm');
    const create=ctx.createBufferSource;
    ctx.createBufferSource=()=>{throw Error('standby unavailable')};
    assert.equal(cold.prepare(),false);
    ctx.createBufferSource=create;
    await cold.play(wall); assert(cold.latencySummary().includes('cold · start'));
    cold.destroy(); await tick();
    assert.equal(env.pcmUsed,0); assert.equal(timers.size,0);
    console.log('Low latency: prepared Play/Pause/CUE, rate, lock, timeout, replacement, peer and cleanup passed');
    const probe=env.playbackProbe();
    probe.sample(0,10,true); probe.sample(200,10,true); probe.sample(400,10,true); probe.sample(600,10,true);
    assert.equal(probe.summary(),'stall 1/600ms');
    probe.sample(800,10.2,true); probe.sample(1000,10.4,true); probe.interrupt();
    probe.sample(3000,10.4,true); assert.equal(probe.summary(),'stall 1/600ms');
    probe.sample(3500,10.4,false); probe.sample(4000,10.4,true); probe.sample(4400,10.4,true);
    assert.equal(probe.summary(),'stall 2/600ms'); probe.reset(); assert.equal(probe.summary(),'stall 0/0ms');
    console.log('Guarded native rate/lock, dual PCM 24/44.1 kHz, shared budget, continuous rate, seek/pause/end, preload limits, reservation, cancellation, URL cleanup and stall probe passed');
})().catch(e=>{console.error(e);process.exitCode=1;});
