/* GPL-2.0. Stereo pitch compensation after AudioBufferSourceNode.
 * Source rate controls tempo. Two overlapping read heads run at the inverse
 * rate and periodically realign near the nominal delay using waveform similarity.
 * No whole-track copy or per-block allocation. One startup render acknowledgement. */
'use strict';
class JamstashKeyLock extends AudioWorkletProcessor {
    static get parameterDescriptors() {
        return [{name: 'speed', defaultValue: 1, minValue: 0.8, maxValue: 1.2, automationRate: 'k-rate'},
            {name: 'armed', defaultValue: 1, minValue: 0, maxValue: 1, automationRate: 'k-rate'}];
    }
    constructor(options) {
        super();
        this.live = !(options && options.processorOptions && options.processorOptions.probe);
        if (!this.live) return;
        this.port.onmessage = () => { this.live = false; };
        this.hop = Math.round(sampleRate * 0.012);
        this.delay = this.hop * 2;
        const length = 1 << Math.ceil(Math.log2(8 * this.hop));
        this.mask = length - 1;
        this.left = new Float32Array(length);
        this.right = new Float32Array(length);
        this.mix = new Float32Array(this.hop);
        for (let i = 0; i < this.hop; i++) this.mix[i] = 0.5 - 0.5 * Math.cos(Math.PI * i / this.hop);
        this.write = this.phase = 0;
        this.reported = false;
        this.a = this.b = -this.delay;
        this.port.postMessage('ready');
    }
    align(position, target) {
        const span = Math.floor(this.hop * 0.62);
        if (Math.abs(position - target) < 1) return position;
        const mask = this.mask, l = this.left, r = this.right;
        const base = Math.floor(position), stride = Math.max(1, Math.floor(this.hop / 56));
        let best = -2, offset = 0;
        // Compare buffered samples only. Use one lag for both stereo channels.
        for (let step = 4; step >= 1; step -= 3) {
            const radius = step === 4 ? span : 3;
            const end = offset + radius;
            for (let lag = offset - radius; lag <= end; lag += step) {
                let cross = 0, energy = 1e-10;
                for (let j = 0; j < this.hop / 2; j += stride) {
                    const x = (base + j) & mask, y = (target + lag + j) & mask;
                    cross += l[x] * l[y] + r[x] * r[y];
                    energy += l[y] * l[y] + r[y] * r[y] + l[x] * l[x] + r[x] * r[x];
                }
                const score = 2 * cross / energy - 0.015 * Math.abs(lag) / span;
                if (score > best) { best = score; offset = lag; }
            }
        }
        return target + offset;
    }
    process(inputs, outputs, parameters) {
        const input = inputs[0], output = outputs[0];
        if (!this.live) return false;
        // Unstarted standby: output is silent; no correlation search, ring
        // writes or transport advancement before the source is scheduled.
        if (!input.length || parameters.armed && parameters.armed[0] < 0.5) return true;
        const left = input[0], right = input[1] || left;
        const step = 1 / parameters.speed[0], mask = this.mask;
        for (let i = 0; i < left.length; i++) {
            const w = this.write & mask;
            this.left[w] = left[i]; this.right[w] = right[i];
            if (this.phase === this.hop) {
                this.phase = 0;
                this.a = this.b;
                this.b = this.align(this.a, this.write - this.delay);
            }
            const a = Math.floor(this.a), b = Math.floor(this.b);
            const fa = this.a - a, fb = this.b - b, blend = this.mix[this.phase++];
            for (let ch = 0; ch < 2; ch++) {
                const buf = ch ? this.right : this.left;
                const x = buf[a & mask] * (1 - fa) + buf[(a + 1) & mask] * fa;
                const y = buf[b & mask] * (1 - fb) + buf[(b + 1) & mask] * fb;
                output[ch][i] = x + blend * (y - x);
            }
            this.write++; this.a += step; this.b += step;
        }
        if (!this.reported && this.write >= this.delay) {
            this.reported = true;
            // Render-side progress, not proof of audible hardware output.
            this.port.postMessage('rendered');
        }
        return true;
    }
}
// A timed-out worklet load may finish after a later Retry. Registration
// is idempotent even when the same module is evaluated under another URL.
if (!globalThis.jamstashKeyLock0211Registered) {
    registerProcessor('jamstash-keylock-0211', JamstashKeyLock);
    globalThis.jamstashKeyLock0211Registered = true;
}
