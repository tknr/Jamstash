/* Whole-track overview and steady-tempo estimator. No network access here. */
'use strict';

var beatGrid = typeof module !== 'undefined' && module.exports ?
    require('./dj-beatgrid.js') : (importScripts('dj-beatgrid.js?v=0212r1'), self.JamstashBeatGrid);

function analyse(channels, sampleRate) {
    var n = channels[0].length, bins = 1600;
    var peaks = new Uint8Array(bins), levels = new Float64Array(bins);
    // 5 ms RMS frames, with a separate low band to favour kicks over hats.
    var hop = Math.round(sampleRate / 200), fps = sampleRate / hop;
    var frames = Math.floor(n / hop), energy = new Float32Array(frames);
    var alpha = 1 - Math.exp(-2 * Math.PI * 170 / sampleRate);
    var low = 0, full = 0, bass = 0, right = channels[1] || channels[0];
    var i;
    for (i = 0; i < n; i++) {
        var l = channels[0][i], r = right[i];
        var bin = Math.floor(i * bins / n);
        var peak = Math.max(Math.abs(l), Math.abs(r));
        if (peak * 255 > peaks[bin]) { peaks[bin] = Math.min(255, Math.round(peak * 255)); }
        low += alpha * ((l + r) * 0.5 - low);
        levels[bin] += (l * l + r * r) * 0.5;
        full += l * l + r * r;
        bass += low * low;
        if ((i + 1) % hop === 0) {
            energy[Math.floor(i / hop)] = Math.log1p(30 * Math.sqrt((full * 0.5 + bass * 5) / hop));
            full = bass = 0;
        }
    }
    // Peak-only overviews become a rectangle on heavily limited dance masters.
    // Blend in RMS relative to the loudest overview bin to retain breakdowns.
    var loudest = 0;
    for (i = 0; i < bins; i++) { loudest = Math.max(loudest, levels[i]); }
    if (loudest > 0) {
        for (i = 0; i < bins; i++) {
            peaks[i] = Math.round(0.32 * peaks[i] + 0.68 * 255 * Math.sqrt(levels[i] / loudest));
        }
    }
    // 100 RMS samples per second for the scrolling lanes (max 72 KB per track).
    var detail = new Uint8Array(Math.ceil(frames / 2)), maximum = 0;
    for (i = 0; i < frames; i++) { maximum = Math.max(maximum, energy[i]); }
    if (maximum) {
        for (i = 0; i < frames; i += 2) {
            var level = Math.max(energy[i], energy[i + 1] || 0) / maximum;
            detail[i / 2] = Math.round(255 * level * level);
        }
    }
    var result = {detail: detail, peaks: peaks, bpm: null, scanVersion: 4, grid: null, seconds: n / sampleRate};
    if (frames < 8 * fps) { return result; }

    // Positive rises above a trailing local noise floor. Smooth over 15 ms.
    var env = new Float32Array(frames), floor = 0;
    for (i = 3; i < frames; i++) {
        var rise = Math.max(0, energy[i] - energy[i - 3]);
        floor += (rise - floor) * 0.035;
        var onset = Math.min(2, Math.max(0, rise - floor * 1.8 - 0.035));
        env[i - 2] += onset;
        env[i - 1] += 2 * onset;
        env[i] += onset;
    }
    var match = estimate(env, fps);
    if (match) {
        result.bpm = match.bpm;
        result.grid = beatGrid.detect(env, fps, match.bpm);
        if (result.grid) { result.bpm = result.grid.bpm; }
        return result;
    }

    // Keep the full waveform. Reuse the already decoded onset envelope.
    var size = Math.min(Math.round(40 * fps), Math.floor(frames / 3));
    if (size < 8 * fps) { return result; }
    var best = null;
    [0.50, 0.30, 0.70].forEach(function (fraction) {
        var start = Math.min(frames - size, Math.round(fraction * frames));
        var local = estimate(env.subarray(start, start + size), fps);
        if (local && (!best || local.score > best.score)) {
            best = local;
            result.bpm = local.bpm;
            result.windowStart = start / fps;
            result.grid = beatGrid.detect(env.subarray(start, start + size), fps, local.bpm, start / fps);
            if (result.grid) { result.bpm = result.grid.bpm; }
        }
    });
    return result;
}

function estimate(env, fps) {
    var i, j, k, frames = env.length, power = 0;
    for (i = 0; i < frames; i++) { power += env[i] * env[i]; }
    if (power < frames * 0.0005) { return null; }

    // Measure periodicity at one, two, three and four beats. A small prior
    // resolves ambiguous half/double candidates in favour of dance tempos.
    var ac = new Float32Array(Math.ceil(4 * fps * 60 / 70) + 3);
    for (j = 1; j < ac.length; j++) {
        var sum = 0;
        for (i = j; i < frames; i++) { sum += env[i] * env[i - j]; }
        ac[j] = sum / power;
    }
    function at(lag) {
        var a = Math.floor(lag);
        return ac[a] + (ac[a + 1] - ac[a]) * (lag - a);
    }
    var best = 0, period = 0;
    for (k = 700; k <= 1800; k++) {
        var lag = fps * 600 / k;
        var score = (at(lag) + 0.65 * at(2 * lag) + 0.4 * at(3 * lag) + 0.3 * at(4 * lag)) / 2.35;
        score *= 1 - 0.08 * Math.abs(Math.log(k / 1240));
        if (score > best) { best = score; period = lag; }
    }
    if (best < 0.18 || at(period) < 0.16) { return null; }
    // Parabolic interpolation of harmonic peaks reduces frame rounding error.
    var weighted = 0, weights = 0;
    for (k = 1; k <= 4; k++) {
        j = Math.round(period * k);
        var curvature = 2 * ac[j] - ac[j - 1] - ac[j + 1];
        if (curvature <= 0 || ac[j] < 0.1) { continue; }
        var delta = (ac[j + 1] - ac[j - 1]) / (2 * curvature);
        if (Math.abs(delta) > 1) { continue; }
        weighted += (j + delta) * ac[j];
        weights += k * ac[j];
    }
    if (weights) { period = weighted / weights; }
    var bpm = 60 * fps / period;
    if (Math.abs(bpm - Math.round(bpm)) < 0.045) { bpm = Math.round(bpm); }
    return {bpm: Math.round(bpm * 100) / 100, score: best};
}

if (typeof module !== 'undefined') {
    module.exports = analyse;
} else {
    self.onmessage = function (event) {
        var result = analyse(event.data.channels, event.data.rate);
        self.postMessage(result, [result.peaks.buffer, result.detail.buffer]);
    };
}
