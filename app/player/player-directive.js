/* One persistent HTMLAudioElement. Keep the existing player/queue service as the
 * source of commands and do not defer user-gesture playback through a digest. */
angular.module('jamstash.player.directive', ['jamstash.player.service', 'jamstash.settings.service', 'jamstash.subsonic.service', 'jamstash.notifications', 'jamstash.persistence', 'jamstash.page'])
.directive('nativeAudio', ['$interval', '$window', 'player', 'globals', 'subsonic', 'notifications', 'persistence', 'Page',
    function ($interval, $window, player, globals, subsonic, notifications, persistence, Page) {
    'use strict';
    return {
        restrict: 'A',
        template: '<audio preload="metadata" playsinline></audio>',
        link: function (scope, element) {
            var audio = element[0].querySelector('audio');
            var state = scope.audioState;
            var doc = $window.document;
            var seek = doc.getElementById('seek-track'), volume = doc.getElementById('audio-volume');
            var elapsed = doc.getElementById('played'), duration = doc.getElementById('duration');
            var song, scrobbled = false, fallback = false, pendingPosition = 0, playRequest = 0, destroyed = false;
            var media = $window.navigator.mediaSession;
            var listeners = [], actions = [];
            function listen(target, name, handler) {
                if (!target) { return; }
                target.addEventListener(name, handler); listeners.push([target, name, handler]);
            }
            function refresh() { if (!destroyed) { scope.$evalAsync(angular.noop); } }
            function fmt(seconds) {
                var n = isFinite(seconds) && seconds >= 0 ? Math.floor(seconds) : 0;
                var h = Math.floor(n / 3600), m = Math.floor(n / 60) % 60, s = n % 60;
                return (h ? h + ':' + ('0' + m).slice(-2) : ('0' + m).slice(-2)) + ':' + ('0' + s).slice(-2);
            }
            function updatePosition() {
                var total = audio.duration, pos = audio.currentTime || 0;
                var known = isFinite(total) && total > 0;
                if (seek) { seek.disabled = !known || globals.settings.Jukebox; seek.value = known ? Math.round(pos / total * 1000) : 0; }
                if (elapsed) { elapsed.textContent = fmt(pos); }
                if (duration) { duration.textContent = fmt(known ? total : song && song.duration); }
                if (media && media.setPositionState && known) {
                    try { media.setPositionState({duration: total, position: Math.max(0, Math.min(total, pos)), playbackRate: audio.playbackRate || 1}); } catch (_) { /* unsupported state */ }
                }
            }
            function syncPaused(paused) {
                state.paused = !!paused; player.pauseSong = state.paused;
                if (media) { try { media.playbackState = song ? (paused ? 'paused' : 'playing') : 'none'; } catch (_) {} }
                refresh();
            }
            function setError(message) { state.error = message; refresh(); }
            function isSubsonic(item) {
                if (!item || !item.url || !globals.settings.Server) { return false; }
                try {
                    var base = new URL(globals.BaseURL() + '/stream.view', $window.location.href);
                    var source = new URL(item.url, $window.location.href);
                    return source.origin === base.origin && source.pathname === base.pathname;
                } catch (_) { return false; }
            }
            function metadata(item) {
                if (!media || !$window.MediaMetadata || !item) { return; }
                function clean(v) { return String(v || '').replace(/&nbsp;/g, ' '); }
                var data = {title: clean(item.name), artist: clean(item.artist), album: clean(item.album)};
                if (item.coverartfull) { data.artwork = [{src: item.coverartfull}]; }
                try { media.metadata = new $window.MediaMetadata(data); } catch (_) {
                    delete data.artwork; try { media.metadata = new $window.MediaMetadata(data); } catch (ignored) {}
                }
            }
            function seekTo(position) {
                if (isFinite(position) && isFinite(audio.duration) && audio.duration > 0) {
                    try { audio.currentTime = Math.min(audio.duration, Math.max(0, position)); } catch (_) {}
                    updatePosition();
                }
            }
            function play() {
                if (player.djActive) { syncPaused(true); return; }
                if (!song || destroyed) { syncPaused(true); return; }
                setError('');
                if (globals.settings.Jukebox) {
                    subsonic.sendToJukebox('start').then(function () { syncPaused(false); }, function () { syncPaused(true); setError('Jukebox could not start.'); });
                    return;
                }
                if ($window.navigator.audioSession) { try { $window.navigator.audioSession.type = 'playback'; } catch (_) {} }
                var request = ++playRequest;
                if (audio.error) { audio.load(); }
                var result;
                try { result = audio.play(); } catch (err) { syncPaused(true); setError('Playback failed. Tap Play to retry.'); return; }
                if (result && result.catch) {
                    result.catch(function (err) {
                        if (request !== playRequest || destroyed) { return; }
                        syncPaused(true);
                        if (err.name === 'NotAllowedError') { setError('Tap Play to start playback.'); }
                        else if (err.name !== 'AbortError' && !audio.error) { setError('Playback failed. Check the stream and tap Play to retry.'); }
                    });
                }
            }
            function pause() {
                ++playRequest;
                if (globals.settings.Jukebox) { subsonic.sendToJukebox('stop'); }
                audio.pause(); syncPaused(true);
            }
            function loadSong(item, onlyLoad) {
                ++playRequest; audio.pause(); song = item; scrobbled = false; fallback = false;
                pendingPosition = onlyLoad ? Number(item.position) || 0 : 0;
                state.error = ''; syncPaused(true); metadata(item); Page.setTitleSong(item);
                if ($.fancybox.isOpen) { scope.fancyboxOpenImage(item.coverartfull); }
                if (!item.url) { setError('This track has no stream URL.'); return; }
                audio.src = item.url; audio.load(); updatePosition();
                if (globals.settings.Jukebox && !onlyLoad) {
                    subsonic.addToJukebox(item).then(function () { syncPaused(false); }, function () { setError('Jukebox could not start.'); });
                } else if (!onlyLoad) {
                    play();
                    if (globals.settings.NotificationSong && notifications.isSupported()) {
                        try { notifications.showNotification(item); } catch (_) { /* optional feature */ }
                    }
                }
            }
            function command(name, item) {
                if (player.djActive && name !== "pause") { return; }
                if (name === 'song') {
                    var load = player.loadSong; player.loadSong = false; loadSong(item, load);
                } else if (name === 'play') { play(); }
                else if (name === 'pause') { pause(); }
                else if (name === 'restart') {
                    player.restartSong = false; scrobbled = false;
                    if (player.loadSong) { player.loadSong = false; loadSong(player.getPlayingSong(), true); }
                    else { seekTo(0); play(); }
                }
            }
            player.onPlaybackCommand = command;
            listen(audio, 'loadedmetadata', function () { if (pendingPosition > 0) { seekTo(pendingPosition); pendingPosition = 0; } updatePosition(); });
            listen(audio, 'durationchange', updatePosition);
            listen(audio, 'play', function () { if (!audio.paused) { setError(''); syncPaused(false); } });
            listen(audio, 'pause', function () { if (audio.paused && !globals.settings.Jukebox) { syncPaused(true); } });
            listen(audio, 'timeupdate', function () {
                updatePosition();
                if (isSubsonic(song) && !audio.paused && !scrobbled && isFinite(audio.duration) && audio.duration > 0 && audio.currentTime / audio.duration > 0.3) {
                    scrobbled = true; subsonic.scrobble(song).catch(angular.noop);
                }
            });
            listen(audio, 'ended', function () {
                if (player.djActive) { return; }
                syncPaused(true);
                if (player.settings.repeat === 'none' && player.isLastSongPlaying() && globals.settings.AutoPlay && isSubsonic(song)) {
                    var finished = song;
                    subsonic.getRandomSongs().then(function (songs) {
                        if (!player.djActive && !destroyed && song === finished && audio.ended && songs.length) {
                            player.addSongs(songs).songEnded(); notifications.updateMessage('Auto Play Activated...', true);
                        }
                    }, function () { setError('Could not load more tracks.'); });
                } else { player.songEnded(); refresh(); }
            });
            listen(audio, 'error', function () {
                // At most one MP3 fallback, only for a known Subsonic stream.
                if (!fallback && isSubsonic(song) && audio.error && (audio.error.code === 3 || audio.error.code === 4)) {
                    fallback = true;
                    var url = new URL(song.url, $window.location.href);
                    url.searchParams.set('format', 'mp3'); audio.src = url.href; audio.load(); play();
                    return;
                }
                syncPaused(true); setError('Unable to play this stream. Check the server or tap Play to retry.');
            });
            listen(seek, 'input', function () { seekTo(Number(seek.value) / 1000 * audio.duration); });
            listen(volume, 'input', function () { scope.$evalAsync(function () { player.setVolume(Number(volume.value)); persistence.saveVolume(player.getVolume()); }); });
            scope.$watch(function () { return player.getVolume(); }, function (value) { try { audio.volume = value; } catch (_) {} if (volume) { volume.value = value; } });
            scope.toggleMute = function () { audio.muted = !audio.muted; state.muted = audio.muted; };
            function action(name, fn) {
                if (!media || !media.setActionHandler) { return; }
                try { media.setActionHandler(name, function (event) { if (!player.djActive) { fn(event); } }); actions.push(name); } catch (_) { /* browser action not supported */ }
            }
            action('play', play); action('pause', pause);
            action('previoustrack', function () { player.previousTrack(); refresh(); });
            action('nexttrack', function () { player.nextTrack(); refresh(); });
            action('seekto', function (e) { seekTo(e.seekTime); });
            action('seekbackward', function (e) { seekTo(audio.currentTime - (e.seekOffset || 10)); });
            action('seekforward', function (e) { seekTo(audio.currentTime + (e.seekOffset || 10)); });
            function savePosition() {
                if (globals.settings.SaveTrackPosition && song && audio.currentTime > 0 && !globals.settings.Jukebox) {
                    song.position = audio.currentTime; persistence.saveTrackPosition(song); persistence.saveQueue();
                }
            }
            var timer = $interval(savePosition, 30000);
            listen($window, 'pagehide', savePosition);
            listen(doc, 'visibilitychange', function () { if (doc.hidden) { savePosition(); } });
            var initial = player.getPlayingSong();
            if (initial) { player.loadSong = false; loadSong(initial, true); } else { syncPaused(true); }
            scope.$on('$destroy', function () {
                destroyed = true; ++playRequest; $interval.cancel(timer);
                if (player.onPlaybackCommand === command) { player.onPlaybackCommand = null; }
                listeners.forEach(function (entry) { entry[0].removeEventListener(entry[1], entry[2]); });
                actions.forEach(function (name) { try { media.setActionHandler(name, null); } catch (_) {} });
                audio.pause(); audio.removeAttribute('src'); audio.load();
            });
        }
    };
}]);
