/* Deterministic AudioWorklet registration, recovery and diagnostic regression. */
'use strict';
const assert = require('node:assert/strict'), fs = require('node:fs'), vm = require('node:vm');
const source = fs.readFileSync(require.resolve('../app/player/dj.js'), 'utf8');
const helper = source.slice(source.indexOf('    var keyLockName ='), source.indexOf('    function deckAudio('));
const origin = 'https://192.168.11.2', baseURI = origin + '/app/jamstash/#/queue';
function scenario(options = {}) {
    let registered = false, playing = false, nodeCount = 0, resumeCalls = 0, changes = 0;
    const calls = [], gets = [];
    const context = {state: options.state || 'running', sampleRate: 48000,
        resume() {
            resumeCalls++;
            if (options.resumeHang) return new Promise(() => {});
            this.state = 'running';
            return Promise.resolve();
        },
        audioWorklet: options.missing ? undefined : {
            addModule(url, config) {
                const u = new URL(url);
                if (u.search) assert.equal(config.credentials, 'same-origin');
                else assert.equal(config, undefined);
                assert.equal(u.origin, origin);
                assert.equal(u.pathname, '/app/jamstash/player/dj-keylock.js');
                calls.push(u);
                const p = options.load ? options.load(u, calls.length) : Promise.resolve();
                return p.then(() => { registered = true; });
            }
        }
    };
    class Node {
        constructor(ctx, name, config) {
            assert.equal(ctx, context); assert.equal(name, 'jamstash-keylock-0211');
            assert.equal(config.processorOptions.probe, true);
            if (!registered || options.nodeError) throw Error('Unknown processor');
            nodeCount++;
            this.parameters = new Map([['speed', {}], ['armed', {}]]);
            this.port = {close(){}};
        }
        disconnect() {}
    }
    const env = {window:{isSecureContext:options.secure !== false, AudioWorkletNode:Node},
        document:{baseURI:options.baseURI || baseURI}, location:{origin}, URL, Date, AbortController,
        fetch:async (url, config)=>{
            gets.push(url); assert.equal(config.credentials, 'same-origin'); assert.equal(config.redirect,'error');
            if (options.fetchReject) throw Error('Network unavailable');
            return new Response('module', {status:options.http || 200,
                headers:{'Content-Type':options.mime || 'application/javascript'}});
        },
        // Shorten all deadlines in this hermetic test. Promise microtasks run first.
        setTimeout:(fn)=>setTimeout(fn, 20), clearTimeout};
    vm.runInNewContext(helper, env);
    const support = env.keyLockSupport(context, ()=>changes++, ()=>!playing);
    return {support, calls, gets, context, playing:v=>{playing=v;},
        registered:v=>{registered=v;}, nodeCount:()=>nodeCount, resumeCalls:()=>resumeCalls, changes:()=>changes};
}
(async()=>{
    let t = scenario({state:'suspended'});
    assert(await t.support.initialize());
    assert.equal(t.resumeCalls(),1); assert.equal(t.nodeCount(),1);
    assert.equal(t.calls[0].searchParams.get('v'),'0211');
    assert.equal(t.support.state,'Ready'); assert(t.support.details().includes('48000 Hz'));
    assert(!t.support.canRetry()); assert(!(await t.support.initialize()));
    // Runtime processor failure permits an idle re-probe, not re-registration.
    t.support.reportError(Error('processorerror'));
    t.playing(true); assert(!t.support.canRetry()); assert(!(await t.support.initialize()));
    t.playing(false); assert(await t.support.initialize());
    assert.equal(t.calls.length,1); assert.equal(t.nodeCount(),2);
    assert.equal(t.support.runtime,'');

    t=scenario({secure:false, state:'suspended'});
    assert(!(await t.support.initialize())); assert.equal(t.calls.length,0); assert.equal(t.resumeCalls(),0);
    assert.match(t.support.details(),/Secure Context: No.*Secure Context required/);
    t=scenario({missing:true}); assert(!(await t.support.initialize()));
    assert.match(t.support.details(),/audioWorklet missing/);
    t=scenario({baseURI:'https://other.test/'});
    assert(!(await t.support.initialize())); assert.match(t.support.error,/same-origin/);

    // Direct URL fails, but an ordinary GET is correct; canonical path succeeds.
    t=scenario({load:(_,n)=>n===1?Promise.reject(Error('opaque Worklet rejection')):Promise.resolve()});
    assert(await t.support.initialize()); assert.equal(t.calls.length,2);assert.equal(t.gets.length,1);
    assert.equal(t.calls[1].search,''); assert.equal(t.support.route,'Canonical URL');
    assert.match(t.support.http,/HTTP 200.*javascript/);
    // A wrong MIME or absent file should not try to execute a second load.
    for (const options of [{mime:'text/html'}, {http:404}, {fetchReject:true}]) {
        t=scenario({...options,load:()=>Promise.reject(Error('addModule failed'))});
        assert(!(await t.support.initialize())); assert.equal(t.calls.length,1);
        assert.match(t.support.details(),/text\/html|HTTP 404|Network unavailable/);
    }
    // Module registered but expected processor could not be constructed.
    t=scenario({nodeError:true}); assert(!(await t.support.initialize()));
    assert.match(t.support.error,/Worklet node:.*Unknown processor/);
    // Hung resume must not hold module initialization forever.
    t=scenario({state:'suspended',resumeHang:true});
    assert(await t.support.initialize()); assert.match(t.support.resume,/timed out/);

    let release;
    t=scenario({load:()=>new Promise(resolve=>{release=resolve;})});
    const first=t.support.initialize();
    assert(!t.support.canRetry()); assert(!(await t.support.initialize()));
    assert(!(await first)); assert.match(t.support.error,/timed out/);
    assert.equal(t.calls.length,1);
    // Late registration: subsequent user retry checks the registered node first.
    release(); await Promise.resolve(); await Promise.resolve();
    assert(await t.support.initialize()); assert.equal(t.calls.length,1);
    assert.equal(t.support.route,'Already registered');

    t=scenario({http:503,load:(_,n)=>n===1?Promise.reject(Error('unavailable')):Promise.resolve()});
    assert(!(await t.support.initialize()));
    t.playing(true);
    assert(!(await t.support.initialize())); assert.equal(t.calls.length,1);
    t.playing(false); assert(await t.support.initialize()); assert.equal(t.calls.length,2);
    assert(t.calls[1].searchParams.has('retry'));
    t=scenario({http:404,load:()=>Promise.reject(Error('missing'))});
    for(let i=0;i<4;i++) assert(!(await t.support.initialize()));
    assert(!t.support.canRetry()); assert(!(await t.support.initialize()));
    assert.equal(t.calls.length,4); assert.match(t.support.details(),/Exit DJ and reopen/);

    // If someone presses Play during the first pending request, no secondary
    // addModule/AudioContext action is started while that deck is playing.
    let fail;
    t=scenario({load:()=>new Promise((_,reject)=>{fail=reject;})});
    const pending=t.support.initialize(); await Promise.resolve();
    t.playing(true); fail(Error('failed'));
    assert(!(await pending)); assert.equal(t.calls.length,1);
    // Closing DJ while awaiting registration must not publish stale success.
    t=scenario({load:()=>new Promise(resolve=>{release=resolve;})});
    const closing=t.support.initialize(); await Promise.resolve();
    t.support.close(); const count=t.changes();release();
    assert(!(await closing));assert.equal(t.changes(),count);assert(!t.support.ready);
    assert(!t.support.canRetry());
    console.log('Secure Context, API, idle resume, canonical fallback, HTTP/MIME diagnostics, node probe, timeout, late registration, retry limit, playback guard and close passed');
})().catch(err=>{console.error(err);process.exitCode=1;});
