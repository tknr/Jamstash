/* Jamstash DJ 0.2.12 beat grid: source-time coordinates, independent of pitch. */
(function (root, factory) {
    'use strict';
    if (typeof module === 'object' && module.exports) { module.exports = factory(); }
    else { root.JamstashBeatGrid = factory(); }
}(typeof self !== 'undefined' ? self : this, function () {
    'use strict';
    function finite(n) { return typeof n === 'number' && isFinite(n); }
    function positiveBpm(n) { return finite(n) && n >= 1 && n <= 999; }
    function normalized(grid) {
        if (!grid || !positiveBpm(grid.bpm) || !finite(grid.anchorSec)) { return null; }
        return {version: 1, bpm: grid.bpm, anchorSec: grid.anchorSec,
            beatsPerBar: grid.beatsPerBar === 3 ? 3 : 4,
            confidence: finite(grid.confidence) ? Math.min(1, Math.max(0, grid.confidence)) : 0,
            manual: !!grid.manual};
    }
    function beatAt(grid, ordinal) { return grid.anchorSec + ordinal * 60 / grid.bpm; }
    function nearest(grid, seconds) {
        grid = normalized(grid);
        if (!grid || !finite(seconds)) { return null; }
        var ordinal = Math.round((seconds - grid.anchorSec) * grid.bpm / 60);
        return {time: beatAt(grid, ordinal), ordinal: ordinal};
    }
    // Musical positions are always in source seconds, not wall-clock
    // seconds. A bounded snap cannot manufacture a beat at the track edge.
    function snap(grid, seconds, duration, step) {
        grid = normalized(grid);
        step = step == null ? 1 : step;
        if (!grid || !finite(seconds) || !finite(duration) || duration <= 0 ||
            !finite(step) || step <= 0) { return null; }
        var interval = step * 60 / grid.bpm;
        var first = Math.ceil((-grid.anchorSec) / interval - 1e-9);
        var last = Math.floor((duration - grid.anchorSec) / interval + 1e-9);
        if (last < first) { return null; }
        var ordinal = Math.max(first, Math.min(last, Math.round((seconds - grid.anchorSec) / interval)));
        return Math.max(0, Math.min(duration, grid.anchorSec + ordinal * interval));
    }
    function jumpTarget(grid, seconds, beats, duration, quantize) {
        grid = normalized(grid);
        if (!grid || !finite(seconds) || !finite(beats) || !finite(duration) || duration <= 0) { return null; }
        var target = seconds + beats * 60 / grid.bpm;
        return quantize ? snap(grid, target, duration) : Math.max(0, Math.min(duration, target));
    }
    // Positive = follower ahead. Express the shortest difference in beats
    // and in real milliseconds at the master's current playback speed.
    function phase(master, follower, bar) {
        var a = normalized(master.grid), b = normalized(follower.grid);
        if (!a || !b || !finite(master.time) || !finite(follower.time) ||
            !finite(master.rate) || master.rate <= 0) { return null; }
        var beats = (follower.time - b.anchorSec) * b.bpm / 60 -
            (master.time - a.anchorSec) * a.bpm / 60;
        if (bar && a.beatsPerBar !== b.beatsPerBar) { return null; }
        var unit = bar ? a.beatsPerBar : 1;
        beats -= unit * Math.floor(beats / unit + 0.5);
        return {beats: beats, ms: beats * 60000 / (a.bpm * master.rate)};
    }
    function syncPlan(master, follower, bar) {
        var diff = phase(master, follower, bar);
        if (!diff || !finite(follower.seconds) || follower.seconds <= 0) { return null; }
        var period = 60 / follower.grid.bpm;
        var target = follower.time - diff.beats * period;
        if (bar) { period *= normalized(master.grid).beatsPerBar; }
        var bounds = follower.loop || {start: 0, end: follower.seconds};
        // OUT and the end of the track are exclusive. Try the adjacent
        // equivalent beat, never clamp to an off-phase boundary or exit a loop.
        if (target < bounds.start) { target += period; }
        else if (target >= bounds.end) { target -= period; }
        if (!(target >= bounds.start && target < bounds.end && target < follower.seconds)) { return null; }
        return {time: target, pitch: (master.grid.bpm * master.rate / follower.grid.bpm - 1) * 100};
    }
    // Return the next master boundary in AudioContext seconds. Never
    // extrapolate past a discontinuity (loop wrap or end of track).
    function startDelay(master, bars) {
        var g = normalized(master.grid);
        if (!g || !finite(master.time) || !(master.rate > 0) || [0,1,2,4].indexOf(bars) < 0) { return null; }
        var period = (bars ? bars * g.beatsPerBar : 1) * 60 / g.bpm;
        var n = Math.floor((master.time - g.anchorSec + 0.015 * master.rate) / period) + 1;
        var target = g.anchorSec + n * period;
        if (target >= master.seconds || (master.loop && target > master.loop.end + 1e-7)) { return null; }
        return (target - master.time) / master.rate;
    }
    function correction(ms) {
        if (Math.abs(ms) <= 10 || Math.abs(ms) > 80) { return 0; }
        return -Math.sign(ms) * Math.min(Math.abs(ms) / 2000, Math.abs(ms) <= 30 ? 0.006 : 0.02);
    }
    function loopRange(start, end, duration, minimum) {
        minimum = minimum == null ? 0.015 : minimum;
        if (!finite(start) || !finite(end) || !finite(duration) || !finite(minimum) ||
            minimum <= 0 || start < 0 || end > duration + 1e-9 || end - start < minimum - 1e-9) { return null; }
        return {start: start, end: Math.min(end, duration)};
    }
    function autoLoop(grid, time, beats, duration, quantize) {
        grid = normalized(grid);
        if (!grid || !finite(time) || !finite(beats) || beats <= 0) { return null; }
        var start = quantize ? snap(grid, time, duration) : time;
        return start == null ? null : loopRange(start, start + beats * 60 / grid.bpm, duration);
    }
    function wrapLoop(range, time) {
        if (!range || time < range.end) { return time; }
        var length = range.end - range.start;
        return range.start + ((time - range.start) % length + length) % length;
    }
    function each(grid, from, to, callback, maxCount) {
        grid = normalized(grid);
        if (!grid || !finite(from) || !finite(to) || to < from) { return 0; }
        var period = 60 / grid.bpm;
        var start = Math.ceil((from - grid.anchorSec) / period - 1e-8);
        var end = Math.floor((to - grid.anchorSec) / period + 1e-8);
        var total = Math.max(0, end - start + 1), max = Math.max(1, maxCount || 800);
        // Render bounded line counts on zoomed-out 12 minute tracks.
        var step = Math.max(1, Math.ceil(total / max));
        if (step > 1) { step = Math.ceil(step / grid.beatsPerBar) * grid.beatsPerBar; }
        var count = 0;
        for (var i = Math.ceil(start / step) * step; i <= end && count < max; i += step) {
            callback(beatAt(grid, i), i, i % grid.beatsPerBar === 0);
            count++;
        }
        return count;
    }
    function shift(grid, delta) {
        grid = normalized(grid);
        if (!grid || !finite(delta)) { return null; }
        grid.anchorSec = Math.round((grid.anchorSec + delta) * 10000) / 10000;
        grid.manual = true;
        return grid;
    }
    function withBpm(grid, bpm) {
        grid = normalized(grid);
        if (!grid || !positiveBpm(bpm)) { return null; }
        grid.bpm = bpm;
        grid.manual = true;
        return grid;
    }
    // Choose a bar-aligned interval in CSS pixels, not backing-store pixels.
    // The overview only draws bars; fine scope draws beats when there is room.
    // Anchor thinning to ordinal zero so ticks do not flicker while scrolling.
    function visible(grid, from, to, pixelWidth, minPx, barsOnly, callback) {
        grid = normalized(grid);
        if (!grid || !finite(from) || !finite(to) || to <= from ||
            !finite(pixelWidth) || pixelWidth <= 0 || !finite(minPx) || minPx <= 0) { return 0; }
        var period = 60 / grid.bpm, beatPx = period * pixelWidth / (to - from);
        if (!finite(beatPx) || beatPx <= 0) { return 0; }
        var step = barsOnly || beatPx < minPx ? grid.beatsPerBar : 1;
        while (step * beatPx < minPx) { step *= 2; }
        // Bounded even for very wide canvases or malformed input.
        var first = Math.ceil((from - grid.anchorSec) / period / step - 1e-8) * step;
        var last = Math.floor((to - grid.anchorSec) / period + 1e-8);
        var count = 0;
        for (var i = first; i <= last && count < 800; i += step) {
            callback(beatAt(grid, i), i, i % grid.beatsPerBar === 0);
            count++;
        }
        return count;
    }

    // Periodic onset-comb phase detector. Compare multiple phases, then
    // regress actual local peaks against beat ordinals to reduce late drift.
    // A successful retry passes only its steady section and absolute offset.
    function detect(envelope, fps, bpm, windowStartSec) {
        if (!envelope || !envelope.length || !finite(fps) || fps <= 0 || !positiveBpm(bpm)) { return null; }
        var period = 60 * fps / bpm, length = envelope.length;
        if (period < 2 || length < period * 4) { return null; }
        var phases = Math.min(256, Math.max(16, Math.ceil(period * 2)));
        var windowFrames = Math.min(length, Math.round(30 * fps));
        var segments = length > windowFrames ? [0, Math.round((length - windowFrames) / 2),
            length - windowFrames] : [0];
        var bestPhase = 0, best = -1, scores = [];
        function strength(offset) {
            return envelope[offset] + 0.45 * (envelope[offset - 1] + envelope[offset + 1]);
        }
        for (var p = 0; p < phases; p++) {
            var phase = p * period / phases, score = 0, votes = 0, previous = -1;
            for (var k = 0; k < segments.length; k++) {
                var start = segments[k];
                var first = Math.ceil((start - phase) / period);
                var last = Math.floor((start + windowFrames - 1 - phase) / period);
                for (var b = first; b <= last; b++) {
                    if (b <= previous) { continue; }
                    previous = b;
                    var offset = Math.round(phase + b * period);
                    if (offset < 2 || offset + 2 >= length) { continue; }
                    score += strength(offset);
                    votes++;
                }
            }
            score = votes ? score / votes : 0;
            scores[p] = score;
            if (score > best) { best = score; bestPhase = phase; }
        }
        if (best < 0.025) { return null; }
        // Competing phases must be genuinely distinct, not neighboring
        // samples of the same peak; equal off-beats reduce confidence.
        var second = 0;
        for (p = 0; p < phases; p++) {
            var distance = Math.abs(p * period / phases - bestPhase);
            if (Math.min(distance, period - distance) > Math.min(period / 5, fps * 0.04)) {
                second = Math.max(second, scores[p]);
            }
        }
        var confidence = Math.max(0, (best - second) / best);
        var points = [], tolerance = Math.max(2, Math.floor(Math.min(period * 0.18, fps * 0.06)));
        // Fit only prominent peaks close to the provisional beat. Quiet
        // passages are skipped, and the fit is rejected if tempo varies.
        for (b = 0; bestPhase + b * period < length; b++) {
            var expected = bestPhase + b * period, center = Math.round(expected);
            var peak = -1, value = Math.max(0.025, best * 0.12);
            for (var j = Math.max(1, center - tolerance); j <= Math.min(length - 2, center + tolerance); j++) {
                if (envelope[j] > value) { value = envelope[j]; peak = j; }
            }
            if (peak < 0) { continue; }
            var left = envelope[peak - 1], right = envelope[peak + 1];
            var curve = 2 * value - left - right;
            var fraction = curve > 0 ? Math.max(-0.5, Math.min(0.5, (right - left) / (2 * curve))) : 0;
            points.push({beat: b, frame: peak + fraction});
        }
        if (points.length >= 12) {
            var n = points.length, meanBeat = 0, meanFrame = 0, covariance = 0, variance = 0;
            points.forEach(function (pt) { meanBeat += pt.beat / n; meanFrame += pt.frame / n; });
            points.forEach(function (pt) {
                covariance += (pt.beat - meanBeat) * (pt.frame - meanFrame);
                variance += (pt.beat - meanBeat) * (pt.beat - meanBeat);
            });
            var slope = covariance / variance;
            var fittedBpm = Math.round(6000 * fps / slope) / 100;
            var fittedPeriod = 60 * fps / fittedBpm;
            var intercept = meanFrame - meanBeat * fittedPeriod, squared = 0;
            points.forEach(function (pt) {
                squared += Math.pow(pt.frame - intercept - pt.beat * fittedPeriod, 2) / n;
            });
            if (finite(fittedPeriod) && Math.abs(fittedBpm / bpm - 1) <= 0.0015 &&
                Math.sqrt(squared) <= fps * 0.015) {
                bestPhase = intercept;
                bpm = fittedBpm;
            }
        }
        var offsetSeconds = finite(windowStartSec) ? windowStartSec : 0;
        var phaseSec = bestPhase / fps + offsetSeconds, periodSec = 60 / bpm;
        phaseSec -= Math.floor(phaseSec / periodSec) * periodSec;
        return normalized({bpm: bpm, anchorSec: Math.round(phaseSec * 10000) / 10000,
            beatsPerBar: 4, confidence: confidence, manual: false});
    }
    return {startDelay: startDelay, correction: correction, phase: phase, syncPlan: syncPlan, normalize: normalized, each: each, visible: visible, nearest: nearest, beatAt: beatAt,
        shift: shift, withBpm: withBpm, detect: detect, snap: snap, jumpTarget: jumpTarget, loopRange: loopRange, autoLoop: autoLoop, wrapLoop: wrapLoop};
}));
