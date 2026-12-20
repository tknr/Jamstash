/* Node 18+. Run the worker source in an isolated context with simulated media I/O. */
'use strict';
const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');
const path = require('node:path');
const source = name => fs.readFileSync(path.join(__dirname, '../app/player', name), 'utf8');
const events = [];
class Worker {
    constructor(url) {
        assert.match(url, /^player\/dj-worker\.js/);
        this.self = { postMessage: data => this.onmessage({data}) };
        const context = vm.createContext({self:this.self});
        context.importScripts = url => {
            assert.match(url, /^dj-beatgrid\.js\?v=/);
            vm.runInContext(source(url.split('?')[0]), context);
        };
        vm.runInContext(source('dj-worker.js'), context);
    }
    postMessage(data) {
        events.push('worker');
        this.self.onmessage({data});
    }
    terminate() { events.push('end'); }
}
class OfflineAudioContext {
    async decodeAudioData(bytes) {
        assert.equal(bytes.byteLength, 2);
        const pcm = new Float32Array(12000 * 20);
        for (let i = 0; i < pcm.length; i += 6000) pcm[i] = 1;
        return {numberOfChannels:1, duration:20, sampleRate:12000, getChannelData:()=>pcm};
    }
}
async function fetch(url, options) {
    assert.equal(options.cache, 'no-store');
    events.push(url);
    if (url === 'error') throw Error('secret-url');
    const headers = url === 'big' ? {'Content-Length':'50000000'} : {};
    return new Response('ok', {headers});
}
const window = {};
vm.runInNewContext(source('dj-analysis.js'), {
    window, fetch, Worker, OfflineAudioContext, AbortController, setTimeout, clearTimeout
});
function scan(url, duration = 20) {
    return new Promise((resolve, reject) =>
        window.JamstashAnalyse(url, duration, ()=>{}, resolve, msg=>reject(Error(msg))));
}
(async function () {
    const a = scan('A');
    const cancel = window.JamstashAnalyse('cancelled',20,()=>{},assert.fail,assert.fail);
    cancel();
    const b = scan('B');
    const out = await Promise.all([a,b]);
    assert.deepEqual(events,['A','worker','end','B','worker','end']);
    assert.equal(out[0].bpm,120);
    assert.equal(out[1].peaks.length,1600);
    await assert.rejects(scan('big'), /40 MiB/);
    await assert.rejects(scan('long',721), /12 min/);
    await assert.rejects(scan('error'), /^Error: Cannot analyse audio$/);
    await assert.rejects(scan('short',60), /Incomplete/);
    assert.equal((await scan('after')).bpm,120);
    for (const sampleRate of [24000,44100]) {
        const pcm = new Float32Array(sampleRate*20);
        for(let i=0;i<pcm.length;i+=sampleRate/2) pcm.fill(1,i,i+80);
        const input = {sampleRate,length:pcm.length,numberOfChannels:2,
            copyFromChannel(out,ch,start){out.set(pcm.subarray(start,start+out.length));}};
        const count=events.length;
        const result=await scan(input);
        assert.equal(result.bpm,120);
        assert(Math.abs(result.seconds-20)<0.001);
        assert.deepEqual(events.slice(count),['worker','end']);
        assert.equal(pcm[0],1);
    }
    console.log('Playback PCM reuse, serial queue, cancellation, worker, limits and recovery passed');
}()).catch(e=>{console.error(e); process.exitCode=1;});
