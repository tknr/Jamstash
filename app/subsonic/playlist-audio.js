/* GPL-2.0. Original audio via Subsonic REST. No Airsonic UI session required. */
(function () {
    'use strict';

    // ZIP32, STORE method. Keep audio as Blob parts; compute CRC in small slices.
    var target = 128 * 1024 * 1024;
    var crcTable = new Uint32Array(256);
    for (var i = 0; i < 256; i++) {
        var value = i;
        for (var k = 0; k < 8; k++) {
            value = (value >>> 1) ^ ((value & 1) ? 0xedb88320 : 0);
        }
        crcTable[i] = value;
    }

    function checksum(blob, signal) {
        var crc = -1, pos = 0;
        function step() {
            if (signal.aborted) { throw Error('Cancelled'); }
            if (pos >= blob.size) { return (crc ^ -1) >>> 0; }
            return blob.slice(pos, pos + 1048576).arrayBuffer().then(function (data) {
                var bytes = new Uint8Array(data);
                for (var j = 0; j < bytes.length; j++) {
                    crc = (crc >>> 8) ^ crcTable[(crc ^ bytes[j]) & 255];
                }
                pos += bytes.length;
                return step();
            });
        }
        return step();
    }

    function header(name, size, crc, offset) {
        var central = offset != null, base = central ? 46 : 30, p = central ? 6 : 4;
        var bytes = new Uint8Array(base + name.length), view = new DataView(bytes.buffer);
        view.setUint32(0, central ? 0x02014b50 : 0x04034b50, true);
        if (central) {
            view.setUint16(4, 20, true);
            view.setUint32(42, offset, true);
        }
        view.setUint16(p, 20, true);
        view.setUint16(p + 2, 0x800, true); // UTF-8
        view.setUint16(p + 8, 33, true); // 1980-01-01
        view.setUint32(p + 10, crc, true);
        view.setUint32(p + 14, size, true);
        view.setUint32(p + 18, size, true);
        view.setUint16(p + 22, name.length, true);
        bytes.set(name, base);
        return bytes;
    }

    function finish(parts, directory, offset) {
        var end = new DataView(new ArrayBuffer(22));
        end.setUint32(0, 0x06054b50, true);
        end.setUint16(8, directory.length, true);
        end.setUint16(10, directory.length, true);
        end.setUint32(12, directory.reduce(function (n, part) { return n + part.length; }, 0), true);
        end.setUint32(16, offset, true);
        return new Blob(parts.concat(directory, [end.buffer]), {type: 'application/zip'});
    }

    function safe(text) {
        return Array.from(String(text || '').replace(/[<>:"/\\|?*\x00-\x1f\x7f]/g, '_'))
            .slice(0, 58).join('').replace(/[. ]+$/, '').trim();
    }

    function trackName(track, n) {
        var file = String(track.path || '').split(/[\\/]/).pop();
        var ext = track.suffix || (file.match(/\.([a-z0-9]{1,10})$/i) || [])[1];
        var title = safe(file.replace(/\.[a-z0-9]{1,10}$/i, '') || track.title) || 'track';
        return String(n).padStart(3, '0') + ' - ' + title + (/^[a-z0-9]{1,10}$/i.test(ext || '') ? '.' + ext : '');
    }

    function download(base, params, id, update) {
        var aborter = new AbortController(), signal = aborter.signal;
        var tracks, stem, start = 0, state = {busy: true, message: 'Reading playlist…'};
        function request(method, key) {
            return fetch(base + '/' + method + '.view?' + params + '&id=' + encodeURIComponent(key), {
                signal: signal, redirect: 'error', cache: 'no-store', referrerPolicy: 'no-referrer'
            }).then(function (r) {
                if (r.status === 401 || r.status === 403) { problem('Access denied. Check download permission.'); }
                if (r.status !== 200) { problem('REST request failed (HTTP ' + r.status + ').'); }
                return r;
            }).catch(function (err) {
                if (err && err.name === 'TypeError') { problem('REST request failed. Check server, login and CORS.'); }
                throw err;
            });
        }
        function failed(err) {
            if (signal.aborted) { return; }
            state.busy = false;
            state.canRetry = !!(tracks && tracks.length);
            state.error = err.safeMessage || 'Download failed. Check connection and download permission.';
            update();
        }
        function problem(message) {
            var err = Error(message);
            err.safeMessage = message;
            throw err;
        }
        function audio(track) {
            if (!track || track.id == null || track.id === '' || track.isDir === true) {
                problem('Missing or invalid audio ID.');
            }
            return request('download', track.id).then(function (r) {
                var type = r.headers.get('content-type') || '';
                if (/text\/|json|xml|html|javascript|zip/i.test(type)) {
                    problem('Expected audio. Check your login and download permission.');
                }
                return r.blob().then(function (blob) {
                    if (!blob.size || blob.size >= 0xffffffff - target - 33554432) { problem('Empty or oversized track.'); }
                    return blob.slice(0, 256).text().then(function (head) {
                        if (/^\s*(?:<(?:!doctype|html|\?xml|subsonic-response)|\{\s*"subsonic-response")/i.test(head)) { problem('Server returned an error instead of audio.'); }
                        return blob;
                    });
                });
            });
        }
        function pack() {
            var parts = [], directory = [], offset = 0, index = start;
            state.busy = true; state.canRetry = false; state.error = ''; state.zip = null;
            function next() {
                if (signal.aborted) { return; }
                var track = tracks[index];
                if (index === tracks.length || directory.length >= 65534 ||
                    (directory.length && (offset >= target || offset + Number(track && track.size) > target))) {
                    state.zip = finish(parts, directory, offset);
                    state.more = index < tracks.length;
                    var range = (start + 1) + '-' + index;
                    state.filename = stem + (start || state.more ? ' (' + range + ')' : '') + '.zip';
                    state.message = 'Tracks ' + range + ' of ' + tracks.length + ' · ' +
                        (state.zip.size / 1048576).toFixed(1) + ' MiB';
                    start = index; state.busy = false;
                    update(); return;
                }
                state.message = 'Track ' + (index + 1) + ' / ' + tracks.length + ' · ' + (track && track.title || '');
                update();
                return audio(track).then(function (blob) {
                    return checksum(blob, signal).then(function (crc) {
                        var name = new TextEncoder().encode(trackName(track, index + 1));
                        var local = header(name, blob.size, crc);
                        directory.push(header(name, blob.size, crc, offset));
                        parts.push(local, blob);
                        offset += local.length + blob.size;
                        index++;
                        return next();
                    });
                });
            }
            Promise.resolve().then(next).catch(failed);
        }
        state.close = function () { aborter.abort(); state.zip = null; };
        state.save = function () {
            if (!state.zip) { return; }
            var a = document.createElement('a'), url = URL.createObjectURL(state.zip);
            a.href = url; a.download = state.filename;
            document.body.appendChild(a);
            try { a.click(); state.saved = true; }
            finally { a.remove(); setTimeout(function () { URL.revokeObjectURL(url); }, 30000); }
        };
        state.retry = function () {
            if (state.canRetry && !signal.aborted) { pack(); }
        };
        state.next = function () {
            if (!state.busy && state.more && state.saved) { state.saved = false; pack(); }
        };
        request('getPlaylist', id).then(function (r) { return r.json(); }).then(function (data) {
            if (signal.aborted) { return; }
            var response = data && data['subsonic-response'];
            if (!response || response.status !== 'ok' || !response.playlist) { problem('Cannot read playlist.'); }
            var list = response.playlist;
            tracks = list.entry == null ? [] : [].concat(list.entry);
            if (!tracks.length) { problem('Playlist is empty.'); }
            stem = safe(list.name) || 'playlist';
            if (/^(con|prn|aux|nul|com[1-9]|lpt[1-9])(?:\.|$)/i.test(stem)) { stem = 'playlist-' + stem; }
            pack();
        }).catch(failed);
        return state;
    }

    angular.module('jamstash.playlist.export').factory('playlistAudio', function () { return download; });
}());
