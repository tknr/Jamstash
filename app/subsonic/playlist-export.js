/* GPL-2.0. Generate Extended M3U from raw Subsonic REST metadata. */
(function (root, factory) {
    'use strict';
    var exporter = factory();
    if (typeof module === 'object' && module.exports) { module.exports = exporter; }
    else { root.angular.module('jamstash.playlist.export', []).factory('playlistExporter', function () { return exporter; }); }
}(this, function () {
    'use strict';
    function entries(playlist) {
        return playlist && playlist.entry != null ? [].concat(playlist.entry) : [];
    }
    function clean(value) { return String(value == null ? '' : value).replace(/[\r\n\x00]/g, ' '); }
    function validPath(value) {
        return typeof value === 'string' && value.trim() !== '' && !/[\r\n\x00]/.test(value) && !/^\s*#/.test(value) && !/^[a-z][a-z0-9+.-]*:\/\//i.test(value);
    }
    function mapPath(path, options) {
        if (!validPath(path)) { throw new Error('Missing or invalid file path.'); }
        if (!options || options.mode === 'original' || !options.mode) { return path; }
        var root = String(options.root || '').trim();
        if (!root || /[\r\n\x00]/.test(root)) { throw new Error('Enter a valid music library root.'); }
        if (/^(?:[\\/]|[A-Za-z]:)/.test(path)) { throw new Error('API returned an absolute path. Use API path unchanged.'); }
        if (options.mode === 'windows') {
            root = root.replace(/\//g, '\\');
            if (!/^(?:[A-Za-z]:\\|\\\\[^\\]+\\[^\\]+)/.test(root)) { throw new Error('Enter a Windows drive or UNC path.'); }
            return root.replace(/\\+$/, '') + '\\' + path.replace(/\//g, '\\');
        }
        if (root.charAt(0) !== '/') { throw new Error('Enter an absolute Linux/macOS path.'); }
        return root.replace(/\/+$/, '') + '/' + path;
    }
    // Return a fresh copy, including safe defaults for installations saved before this feature.
    function preferences(saved) {
        saved = saved || {};
        return {
            extension: saved.extension === 'm3u' ? 'm3u' : 'm3u8',
            mode: saved.mode === 'posix' || saved.mode === 'windows' ? saved.mode : 'original',
            root: typeof saved.root === 'string' ? saved.root : '',
            extended: saved.extended !== false
        };
    }
    function validatePreferences(saved) {
        var options = preferences(saved);
        options.root = options.root.trim();
        // Validate only the selected path mode. No filesystem or server access is needed.
        mapPath('track.mp3', options);
        return options;
    }
    function generate(playlist, options) {
        if (!playlist) { throw new Error('Playlist data not available.'); }
        options = options || {};
        var tracks = entries(playlist), lines = ['#EXTM3U'];
        if (playlist.songCount != null && Number(playlist.songCount) !== tracks.length) {
            throw new Error('Incomplete playlist response. Refresh and try again.');
        }
        tracks.forEach(function (track, index) {
            var path;
            try { path = mapPath(track && track.path, options); }
            catch (error) { throw new Error('Track ' + (index + 1) + ': ' + error.message); }
            if (options.extended !== false) {
                var duration = Number(track.duration);
                if (track.duration == null || track.duration === '' || !isFinite(duration) || duration < 0) { duration = -1; }
                lines.push('#EXTINF:' + Math.floor(duration) + ',' + [clean(track.artist), clean(track.title)].filter(Boolean).join(' - '));
            }
            lines.push(path);
        });
        return lines.join('\n') + '\n';
    }
    function filename(name, extension) {
        var base = String(name || 'playlist').replace(/[<>:"/\\|?*\x00-\x1f]/g, '_').replace(/[. ]+$/, '').trim().slice(0, 150);
        if (!base || /^(con|prn|aux|nul|com[1-9]|lpt[1-9])(?:\.|$)/i.test(base)) { base = 'playlist-' + base; }
        return base + (extension === 'm3u' ? '.m3u' : '.m3u8');
    }
    function download(name, content) {
        // text/plain avoids iOS treating local-path M3U8 as an HLS stream.
        var blob = new Blob([content], {type: 'text/plain;charset=utf-8'});
        var url = URL.createObjectURL(blob), a = document.createElement('a');
        a.href = url; a.download = name;
        document.body.appendChild(a);
        try { a.click(); } finally {
            a.remove(); setTimeout(function () { URL.revokeObjectURL(url); }, 60000);
        }
    }
    return {entries: entries, validPath: validPath, mapPath: mapPath, generate: generate, filename: filename, download: download, preferences: preferences, validatePreferences: validatePreferences};
}));
