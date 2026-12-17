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

    function process(buffer, job) {
        return new Promise(function (resolve, reject) {
            if (job.cancelled) { reject(Error('Cancelled')); return; }
            job.progress('Finding beats…');
            var worker = new Worker('player/dj-worker.js?v=022');
            job.worker = worker;
            job.reject = reject;
            worker.onmessage = function (event) { resolve(event.data); };
            worker.onerror = function () { reject(Error('Worker unavailable')); };
            var channels = [];
            for (var i = 0; i < Math.min(2, buffer.numberOfChannels); i++) {
                channels.push(buffer.getChannelData(i).slice());
            }
            worker.postMessage({channels: channels, rate: buffer.sampleRate},
                channels.map(function (c) { return c.buffer; }));
        });
    }

    window.JamstashAnalyse = function (url, seconds, progress, success, failure) {
        var job = {progress: progress}, timer, controller;
        function dispose() {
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
            progress('Reading stream…');
            return fetch(url, {signal: controller.signal, cache: 'no-store', referrerPolicy: 'no-referrer'})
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
