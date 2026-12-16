/* DJ 0.1. Keep the real-time controls outside Angular's digest cycle. */
(function () {
    'use strict';

    function clock(t) {
        if (!isFinite(t)) { return '--:--'; }
        return Math.floor(t / 60) + ':' + ('0' + Math.floor(t % 60)).slice(-2) +
            '.' + Math.floor(t * 10 % 10);
    }

    // Pointer capture keeps momentary controls safe on touch screens.
    function hold(button, down, up) {
        var owner = null;
        function start(id) {
            if (owner !== null) { return; }
            owner = id;
            down();
        }
        function release() {
            if (owner === null) { return; }
            owner = null;
            up();
        }
        button.onpointerdown = function (e) {
            if (e.button || owner !== null) { return; }
            button.setPointerCapture(e.pointerId);
            start(e.pointerId);
        };
        button.onpointerup = button.onpointercancel = button.onlostpointercapture = function (e) {
            if (owner === e.pointerId) { release(); }
        };
        button.oncontextmenu = function (e) { e.preventDefault(); };
        button.onkeydown = function (e) {
            if (e.key === ' ' || e.key === 'Enter') { e.preventDefault(); start('key'); }
        };
        button.onkeyup = function (e) {
            if (owner === 'key' && (e.key === ' ' || e.key === 'Enter')) { release(); }
        };
        button.onblur = function () { if (owner === 'key') { release(); } };
        return release;
    }

    function cueStore(warn) {
        var db, cache = Object.create(null), closed = false;
        function open() {
            return new Promise(function (resolve, reject) {
                var req = indexedDB.open('jamstash-dj', 1);
                req.onupgradeneeded = function () { req.result.createObjectStore('tracks'); };
                req.onerror = req.onblocked = reject;
                req.onsuccess = function () {
                    db = req.result;
                    if (closed) { db.close(); }
                    resolve();
                };
            });
        }
        var ready = open().catch(warn);
        return {
            read: function (key, done) {
                ready.then(function () {
                    if (closed) { return; }
                    if (!db || cache[key]) { done(cache[key]); return; }
                    var req = db.transaction('tracks').objectStore('tracks').get(key);
                    req.onsuccess = function () { done(cache[key] || req.result); };
                    req.onerror = function () { warn(); done(); };
                }).catch(function () { warn(); done(); });
            },
            write: function (key, marks) {
                cache[key] = marks;
                if (!db) { return; }
                try {
                    var tx = db.transaction('tracks', 'readwrite');
                    tx.onabort = warn;
                    tx.objectStore('tracks').put(marks, key);
                } catch (_) { warn(); }
            },
            close: function () { closed = true; if (db) { db.close(); } }
        };
    }

    function deckHTML(side) {
        return '<section aria-label="Deck ' + side + '">' +
            '<div><strong>DECK ' + side + '</strong><select class="tracks" aria-label="Queue"></select>' +
            '<button class="load">Load ' + side + '</button></div>' +
            '<p class="titleLine">No track</p><p class="dj-deck-status" role="status"></p>' +
            '<fieldset disabled><div><output class="time"></output><strong class="tempo"></strong></div>' +
            '<input aria-label="Seek" class="seek" type="range" min="0" max="1" step="0.01" value="0">' +
            '<div><button class="play">Play</button><button class="set">Set CUE</button>' +
            '<button class="hold">CUE</button><span class="mark"></span></div>' +
            '<div><button class="pad">1</button><button class="pad">2</button>' +
            '<button class="pad">3</button><button class="pad">4</button><button class="clearPad">Clear</button></div>' +
            '<div><label>BPM <input class="bpm" type="number" min="1" max="999" step="0.01" inputmode="decimal"></label>' +
            '<button class="tap">Tap</button><button class="sync">Sync</button></div>' +
            '<div><output class="percent"></output><select class="span" aria-label="Pitch range">' +
            '<option value="6">±6%</option><option value="8" selected>±8%</option>' +
            '<option value="10">±10%</option><option value="16">±16%</option></select>' +
            '<label><input type="checkbox" checked class="lock"> Key lock</label></div>' +
            '<input type="range" aria-label="Pitch" class="pitch" min="-8" max="8" step="0.01" value="0">' +
            '<div><button class="minus">Bend −</button><button class="reset">Reset</button><button class="plus">Bend +</button></div>' +
            '</fieldset><label>Level <input type="range" class="level" value="85"></label></section>';
    }

    function mixer(dialog, player, settings, ctx) {
        var master = ctx.createGain(), decks = [], releases = [], closed = false;
        master.connect(ctx.destination);
        dialog.innerHTML = '<header><b>Jamstash / DJ 0.1</b><button>Exit DJ</button></header>' +
            '<aside role="status"></aside><main>' + deckHTML('A') + deckHTML('B') +
            '</main><footer><label>A <input aria-label="Crossfader" class="cross" type="range" value="50"> B</label>' +
            '<label>Master <input type="range" class="master" value="70"></label></footer>';
        var cross = dialog.querySelector('.cross'), volume = dialog.querySelector('.master');
        var store = cueStore(function () { dialog.querySelector('aside').textContent = 'Cue storage unavailable. Changes may be temporary.'; });
        function mix() {
            var theta = cross.value * Math.PI / 200;
            master.gain.setTargetAtTime(volume.value / 100, ctx.currentTime, 0.01);
            decks.forEach(function (d, i) {
                var weight = i ? Math.sin(theta) : Math.cos(theta);
                d.gain.gain.setTargetAtTime(weight * d.level.value / 100, ctx.currentTime, 0.01);
            });
        }
        function deck(el, index) {
            function get(name) { return el.querySelector('.' + name); }
            var audio = new Audio(), gain = ctx.createGain(), list = get('tracks');
            var pitch = get('pitch'), bpm = get('bpm'), seek = get('seek'), lock = get('lock');
            var play = get('play'), pads = el.querySelectorAll('.pad'), status = get('dj-deck-status');
            var key, marks, preview, bend = 0, taps = [], serial = 0, attempt = 0, clearing = false;
            var field = el.querySelector('fieldset');
            var tracks = player.queue.slice();
            audio.crossOrigin = 'anonymous';
            audio.preload = 'metadata';
            ctx.createMediaElementSource(audio).connect(gain);
            gain.connect(master);
            tracks.forEach(function (song, n) {
                list.add(new Option((n + 1) + ' · ' + song.artist + ' — ' + song.name, n));
            });
            list.selectedIndex = Math.min(index, list.length - 1);
            get('load').disabled = !list.length;
            if (!list.length) { status.textContent = 'Add songs to Queue first.'; }

            var lockProp = 'preservesPitch' in audio ? 'preservesPitch' : 'mozPreservesPitch';
            lock.disabled = !(lockProp in audio);
            lock.checked = !lock.disabled;
            function tempo() { return Number(bpm.value) * audio.playbackRate; }
            function rate() {
                var value = Number(pitch.value);
                audio.playbackRate = 1 + (value + bend) / 100;
                if (!lock.disabled) { audio[lockProp] = lock.checked; }
                get('percent').textContent = (value + bend).toFixed(2) + '%';
                get('tempo').textContent = tempo() > 0 ? tempo().toFixed(2) + ' BPM' : '— BPM';
            }
            function render() {
                get('time').textContent = clock(audio.currentTime) + ' / ' + clock(audio.duration);
                seek.disabled = !isFinite(audio.duration) || audio.duration <= 0;
                if (!seek.disabled) { seek.max = audio.duration; seek.value = audio.currentTime; }
                play.textContent = preview || audio.paused ? 'Play' : 'Pause';
            }
            function drawMarks() {
                get('mark').textContent = clock(marks.cue);
                get('clearPad').classList.toggle('lit', clearing);
                Array.prototype.forEach.call(pads, function (pad, i) {
                    var t = marks.hot[i];
                    pad.classList.toggle('lit', t != null);
                    pad.title = t == null ? 'Set Hot Cue' : clock(t);
                });
            }
            function save() {
                store.write(key, marks);
                decks.forEach(function (other, n) {
                    if (index !== n) { other.update(key, marks); }
                });
                drawMarks();
            }
            function stop() { ++attempt; preview = false; audio.pause(); render(); }
            function start() {
                var request = ++attempt;
                function fail() {
                    if (request !== attempt || closed) { return; }
                    stop();
                    status.textContent = 'Playback failed. Check stream / CORS and tap Play.';
                }
                try { Promise.all([ctx.resume(), audio.play()]).catch(fail); } catch (_) { fail(); }
            }
            function jump(t) {
                try {
                    if (!audio.readyState || t > audio.duration) { throw new Error(); }
                    audio.currentTime = t;
                    return true;
                } catch (_) { status.textContent = 'Seek unavailable. Check stream range support.'; return false; }
            }
            get('load').onclick = function () {
                var song = tracks[list.selectedIndex];
                if (!song || !song.url) { status.textContent = 'No stream URL.'; return; }
                if (!audio.paused) { status.textContent = 'Pause before loading.'; return; }
                var url;
                try { url = new URL(song.url, document.baseURI); }
                catch (_) { status.textContent = 'Invalid stream URL.'; return; }
                if (!/^https?:$/.test(url.protocol)) { status.textContent = 'HTTP(S) stream required.'; return; }
                if (location.protocol === 'https:' && url.protocol === 'http:') {
                    status.textContent = 'HTTPS stream required.'; return;
                }
                var token = ++serial;
                stop();
                field.disabled = true;
                key = JSON.stringify([url.origin, url.pathname, settings.Username, song.id]);
                get('titleLine').textContent = list.options[list.selectedIndex].text;
                status.textContent = 'Loading…';
                taps = []; clearing = false; pitch.value = 0; bend = 0;
                audio.src = url.href;
                audio.load();
                marks = null;
                store.read(key, function (saved) {
                    if (closed || serial !== token) { return; }
                    marks = saved || {cue: 0, hot: [], bpm: Number(song.bpm) || null};
                    bpm.value = marks.bpm || '';
                    drawMarks(); rate(); ready();
                });
            };
            function ready() {
                if (marks && !audio.error) {
                    field.disabled = false;
                    status.textContent = audio.readyState ? '' : 'Tap Play to load audio.';
                    rate(); render();
                }
            }
            audio.onloadedmetadata = ready;
            audio.onerror = function () {
                if (closed || !audio.error) { return; }
                field.disabled = true;
                status.textContent = 'Stream error. Check format, login and CORS.';
            };
            audio.ontimeupdate = audio.ondurationchange = audio.onplay = audio.onpause = render;
            audio.onwaiting = function () { status.textContent = 'Buffering…'; };
            audio.onplaying = audio.onseeked = function () { status.textContent = ''; };
            seek.oninput = function () { jump(Number(seek.value)); };
            play.onclick = function () {
                if (preview) { preview = false; render(); }
                else if (audio.paused) { start(); } else { stop(); }
            };
            get('set').onclick = function () { if (!audio.readyState) { return; } marks.cue = audio.currentTime; save(); };
            releases.push(hold(get('hold'), function () {
                var paused = audio.paused;
                stop();
                if (jump(marks.cue) && paused) { preview = true; start(); }
            }, function () { if (preview) { stop(); jump(marks.cue); } }));
            get('clearPad').onclick = function () { clearing = !clearing; drawMarks(); };
            Array.prototype.forEach.call(pads, function (pad, i) {
                pad.onclick = function () {
                    if (!audio.readyState) { return; }
                    if (clearing) { marks.hot[i] = null; clearing = false; save(); }
                    else if (marks.hot[i] == null) { marks.hot[i] = audio.currentTime; save(); }
                    else if (jump(marks.hot[i])) { preview = false; start(); }
                };
            });
            bpm.oninput = rate;
            bpm.onchange = function () {
                if (!bpm.validity.valid) { bpm.value = ''; }
                marks.bpm = Number(bpm.value) || null; save(); rate();
            };
            get('tap').onclick = function () {
                var now = performance.now();
                if (now - taps[taps.length - 1] > 2200) { taps = []; }
                taps.push(now);
                if (taps.length > 9) { taps.shift(); }
                if (taps.length > 1) {
                    bpm.value = (60000 * (taps.length - 1) / (now - taps[0]) / audio.playbackRate).toFixed(2);
                    bpm.onchange();
                }
            };
            get('sync').onclick = function () {
                var other = decks[1 - index].tempo();
                if (!(other > 0 && Number(bpm.value) > 0)) { status.textContent = 'Set BPM on both decks.'; return; }
                var target = (other / Number(bpm.value) - 1) * 100;
                if (Math.abs(target) > Number(pitch.max) + 0.00001) { status.textContent = 'Outside pitch range.'; return; }
                status.textContent = '';
                pitch.value = target.toFixed(2); rate();
            };
            get('span').onchange = function () { pitch.min = -this.value; pitch.max = this.value; rate(); };
            pitch.oninput = lock.onchange = rate;
            get('reset').onclick = function () { pitch.value = 0; rate(); };
            ['minus', 'plus'].forEach(function (name, i) {
                releases.push(hold(get(name), function () { bend = i ? 2 : -2; rate(); },
                    function () { bend = 0; rate(); }));
            });
            get('level').oninput = mix;
            render(); rate();
            return {gain: gain, level: get('level'), tempo: function () { return field.disabled ? 0 : tempo(); },
                update: function (id, data) {
                    if (key !== id || !marks) { return; }
                    marks = data;
                    bpm.value = marks.bpm || '';
                    drawMarks(); rate();
                },
                destroy: function () { stop(); audio.removeAttribute('src'); audio.load(); gain.disconnect(); }};
        }
        decks = Array.prototype.map.call(dialog.querySelectorAll('section'), deck);
        cross.oninput = volume.oninput = mix;
        mix();
        function releaseAll() { releases.forEach(function (release) { release(); }); }
        window.addEventListener('blur', releaseAll);
        return function () {
            closed = true;
            window.removeEventListener('blur', releaseAll);
            releaseAll();
            decks.forEach(function (d) { d.destroy(); });
            store.close();
        };
    }

    angular.module('jamstash.player.directive').directive('djMode', ['player', 'globals', function (player, globals) {
        return {restrict: 'A', link: function (scope, element) {
            var dialog = document.createElement('dialog'), ctx, destroy;
            dialog.id = 'jam-dj';
            dialog.setAttribute('aria-label', 'DJ Mode');
            document.body.appendChild(dialog);
            function close() {
                if (destroy) { destroy(); destroy = null; }
                if (ctx) { ctx.close(); ctx = null; }
                dialog.innerHTML = '';
                player.djActive = false;
                scope.$evalAsync();
            }
            function open() {
                if (globals.settings.Jukebox) { window.alert('Disable Jukebox Mode before opening DJ.'); return; }
                if (!dialog.showModal || !window.AudioContext) { window.alert('DJ requires a modern Web Audio browser.'); return; }
                try {
                    ctx = new AudioContext();
                    if (player.onPlaybackCommand) { player.onPlaybackCommand('pause'); }
                    player.djActive = true;
                    destroy = mixer(dialog, player, globals.settings, ctx);
                    dialog.querySelector('header').querySelector('button').onclick = function () { dialog.close(); };
                    dialog.showModal();
                } catch (_) { close(); window.alert('Could not start DJ audio.'); }
            }
            dialog.onclose = close;
            element.on('click', open);
            scope.$on('$destroy', function () { element.off('click', open); close(); dialog.remove(); });
        }};
    }]);
}());
