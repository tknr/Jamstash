/* Separate from the playback graph. Serialise downloads and full-file decodes
 * across both decks, including when a previous dialog is still closing. */
(function () {
    'use strict';
    var tail = Promise.resolve();
    var maxBytes = 40 * 1024 * 1024;

    function read(response, job) {
        if (!response.ok || response.status === 206) { throw Error('Stream unavailable'); }
        if (Number(response.headers.get('content-length')) > maxBytes) { throw Error('File exceeds 40 MiB'); }
        if (!response.body || !response.body.getReader) { throw Error('Streaming fetch unavailable'); }
        var reader = response.body.getReader(), chunks = [], bytes = 0;
        function next() {
            return reader.read().then(function (item) {
                if (item.done) {
                    var data = new Uint8Array(bytes), offset = 0;
                    chunks.forEach(function (chunk) { data.set(chunk, offset); offset += chunk.length; });
                    chunks = [];
                    return data.buffer;
                }
                bytes += item.value.length;
                if (bytes > maxBytes) { throw Error('File exceeds 40 MiB'); }
                chunks.push(item.value);
                job.progress('Reading ' + (bytes / 1048576).toFixed(1) + ' MiB');
                return next();
            });
        }
        return next();
    }

    // Read small blocks without exposing playback's backing store to transfer or
    // getChannelData(). Average groups of 2/4 frames into ~12 kHz stereo.
    function compact(buffer, job) {
        var stride = Math.max(1, Math.round(buffer.sampleRate / 12000));
        var count = Math.floor(buffer.length / stride), channels = [];
        var scratch = new Float32Array(stride * 8192), offset = 0;
        for (var c = 0; c < buffer.numberOfChannels; c++) { channels.push(new Float32Array(count)); }
        return new Promise(function (resolve, reject) {
            job.reject = reject;
            function step() {
                if (job.cancelled) { reject(Error('Cancelled')); return; }
                try {
                    var end = Math.min(count, offset + 8192 * 8);
                    for (; offset < end; offset += 8192) {
                        for (var ch = 0; ch < channels.length; ch++) {
                            buffer.copyFromChannel(scratch, ch, offset * stride);
                            for (var i = offset, k = 0; i < Math.min(offset + 8192, end); i++) {
                                var sum = 0;
                                for (var j = 0; j < stride; j++) { sum += scratch[k++]; }
                                channels[ch][i] = sum / stride;
                            }
                        }
                    }
                    if (offset < count) { setTimeout(step, 0); }
                    else { resolve({channels: channels, sampleRate: buffer.sampleRate / stride}); }
                } catch (err) { reject(err); }
            }
            step();
        });
    }

    function process(buffer, job) {
        return new Promise(function (resolve, reject) {
            if (job.cancelled) { reject(Error('Cancelled')); return; }
            job.progress('Finding beats…');
            var worker = new Worker('player/dj-worker.js?v=0212r1');
            job.worker = worker;
            job.reject = reject;
            worker.onmessage = function (event) { resolve(event.data); };
            worker.onerror = function () { reject(Error('Worker unavailable')); };
            var channels = buffer.channels || [];
            if (!buffer.channels) {
                for (var i = 0; i < Math.min(2, buffer.numberOfChannels); i++) {
                    channels.push(buffer.getChannelData(i).slice());
                }
            }
            worker.postMessage({channels: channels, rate: buffer.sampleRate},
                channels.map(function (c) { return c.buffer; }));
        });
    }

    window.JamstashAnalyse = function (source, seconds, progress, success, failure) {
        var job = {progress: progress}, timer, controller;
        function dispose() {
            source = null;
            clearTimeout(timer);
            if (controller) { controller.abort(); }
            if (job.worker) { job.worker.terminate(); job.worker = null; }
            if (job.reject) { job.reject(Error('Cancelled')); job.reject = null; }
        }
        function cancel() { job.cancelled = true; dispose(); }
        function run() {
            if (job.cancelled) { return; }
            if (!isFinite(seconds) || seconds <= 0 || seconds > 720) { throw Error('Requires a track up to 12 min'); }
            controller = new AbortController();
            timer = setTimeout(function () {
                if (!job.cancelled) { cancel(); failure('Analysis timed out'); }
            }, 120000);
            if (typeof source !== 'string') {
                progress('Reading playback PCM…');
                return compact(source, job).then(function (data) { return process(data, job); });
            }
            progress('Reading stream…');
            return fetch(source, {signal: controller.signal, cache: 'no-store', referrerPolicy: 'no-referrer'})
                .then(function (response) { return read(response, job); })
                .then(function (data) {
                    if (job.cancelled) { throw Error('Cancelled'); }
                    progress('Decoding…');
                    // Resample independently of the real-time AudioContext.
                    var offline = new OfflineAudioContext(1, 1, 12000);
                    return offline.decodeAudioData(data);
                }).then(function (buffer) {
                    if (Math.abs(seconds - buffer.duration) > Math.max(2, seconds * 0.02)) {
                        throw Error('Incomplete stream');
                    }
                    return process(buffer, job);
                });
        }
        tail = tail.then(run).then(function (result) {
            dispose();
            if (!job.cancelled) { success(result); }
        }, function (err) {
            dispose();
            if (job.cancelled) { return; }
            var reason = err && err.message;
            // Native network errors can include credential-bearing URLs.
            var known = ['File exceeds 40 MiB', 'Stream unavailable', 'Streaming fetch unavailable',
                'Worker unavailable', 'Incomplete stream', 'Requires a track up to 12 min'];
            failure(known.indexOf(reason) >= 0 ? reason : 'Cannot analyse audio');
        }).catch(function () { dispose(); });
        return cancel;
    };
}());
