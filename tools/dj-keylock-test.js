/* Run the actual worklet on a rate-shifted 440 Hz sine wave. */
'use strict';
const fs = require('node:fs'), vm = require('node:vm'), assert = require('node:assert/strict');
const code = fs.readFileSync(require.resolve('../app/player/dj-keylock.js'), 'utf8');
for (const sampleRate of [44100,48000]) {
    let Lock, registrations = 0;
    const context = vm.createContext({sampleRate,Math,AudioWorkletProcessor:class {constructor(){this.messages=[];this.port={postMessage:m=>this.messages.push(m)};}},
        registerProcessor(name, cls){assert.equal(name,'jamstash-keylock-0211');Lock=cls;registrations++;}});
    // Wrapping in blocks simulates independent module lexical scopes in one
    // WorkletGlobalScope, including a late completion after Retry.
    vm.runInContext('{' + code + '}', context);
    vm.runInContext('{' + code + '}', context);
    assert.equal(registrations,1);
    const probe = new Lock({processorOptions:{probe:true}});
    assert.equal(probe.live,false);
    assert.equal(probe.left,undefined);
    assert.equal(probe.process([],[],{}),false);
    // Standby stays silent and does not advance its DSP clock even if the
    // engine supplies an input channel of zeros or signal before start.
    const standby=new Lock(), input=new Float32Array(128).fill(.5);
    const idleOut=[new Float32Array(128),new Float32Array(128)];
    for(let i=0;i<100;i++) standby.process([[input,input]],[idleOut],{speed:[1],armed:[0]});
    assert.equal(standby.write,0); assert.deepEqual(standby.messages,['ready']);
    assert(idleOut.every(ch=>ch.every(x=>x===0)));
    for(let i=0;i<30;i++) standby.process([[input,input]],[idleOut],{speed:[1],armed:[1]});
    assert.equal(standby.write,30*128); assert.deepEqual(standby.messages,['ready','rendered']);
    assert(idleOut[0].some(x=>x>.45));
    for (const speed of [0.82,0.92,0.98,1,1.02,1.0525,1.16,1.18]) {
        const processor=new Lock(), x=new Float32Array(128), y=new Float32Array(128);
        const out=[new Float32Array(128),new Float32Array(128)];
        let last=0, first, end, count=0, energy=0;
        for(let n=0;n<sampleRate*1.2;n+=128) {
            for(let i=0;i<128;i++) {
                x[i]=Math.sin(2*Math.PI*(i+n)*440*speed/sampleRate);
                y[i]=-x[i];
            }
            processor.process([[x,y]],[out],{speed:[speed]});
            if(n<sampleRate*0.1) continue;
            for(let i=0;i<128;i++) {
                const v=out[0][i];assert(Math.abs(v+out[1][i])<1e-6);
                if(last<=0 && v>0){ if(!count)first=n+i;end=n+i;count++; }
                last=v;energy+=v*v;
            }
        }
        const hz=(count-1)*sampleRate/(end-first);
        assert(Math.abs(hz-440)<1,'speed '+speed+' Hz '+hz);
        assert(energy>sampleRate*0.35);
        console.log(sampleRate,speed,hz.toFixed(2)+' Hz');
    }
}
