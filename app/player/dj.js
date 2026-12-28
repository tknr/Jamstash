/* DJ 0.2.18-r3 — Keep the real-time controls outside Angular's digest cycle. */
(function () {
    'use strict';

    // Font Awesome Free 6.7.2, Copyright 2024 Fonticons, Inc.
    // https://github.com/FortAwesome/Font-Awesome/tree/6.7.2/svgs/solid
    // Icons: CC BY 4.0; original viewBoxes and path data retained.
    // See FONT-AWESOME-LICENSE.txt. No font, network or JS runtime required.
    var djIcons = {
        "play": ["0 0 384 512","M73 39c-14.8-9.1-33.4-9.4-48.5-.9S0 62.6 0 80L0 432c0 17.4 9.4 33.4 24.5 41.9s33.7 8.1 48.5-.9L361 297c14.3-8.7 23-24.2 23-41s-8.7-32.2-23-41L73 39z"],
        "pause": ["0 0 320 512","M48 64C21.5 64 0 85.5 0 112L0 400c0 26.5 21.5 48 48 48l32 0c26.5 0 48-21.5 48-48l0-288c0-26.5-21.5-48-48-48L48 64zm192 0c-26.5 0-48 21.5-48 48l0 288c0 26.5 21.5 48 48 48l32 0c26.5 0 48-21.5 48-48l0-288c0-26.5-21.5-48-48-48l-32 0z"],
        "folder-open": ["0 0 576 512","M88.7 223.8L0 375.8 0 96C0 60.7 28.7 32 64 32l117.5 0c17 0 33.3 6.7 45.3 18.7l26.5 26.5c12 12 28.3 18.7 45.3 18.7L416 96c35.3 0 64 28.7 64 64l0 32-336 0c-22.8 0-43.8 12.1-55.3 31.8zm27.6 16.1C122.1 230 132.6 224 144 224l400 0c11.5 0 22 6.1 27.7 16.1s5.7 22.2-.1 32.1l-112 192C453.9 474 443.4 480 432 480L32 480c-11.5 0-22-6.1-27.7-16.1s-5.7-22.2 .1-32.1l112-192z"],
        "arrows-rotate": ["0 0 512 512","M105.1 202.6c7.7-21.8 20.2-42.3 37.8-59.8c62.5-62.5 163.8-62.5 226.3 0L386.3 160 352 160c-17.7 0-32 14.3-32 32s14.3 32 32 32l111.5 0c0 0 0 0 0 0l.4 0c17.7 0 32-14.3 32-32l0-112c0-17.7-14.3-32-32-32s-32 14.3-32 32l0 35.2L414.4 97.6c-87.5-87.5-229.3-87.5-316.8 0C73.2 122 55.6 150.7 44.8 181.4c-5.9 16.7 2.9 34.9 19.5 40.8s34.9-2.9 40.8-19.5zM39 289.3c-5 1.5-9.8 4.2-13.7 8.2c-4 4-6.7 8.8-8.1 14c-.3 1.2-.6 2.5-.8 3.8c-.3 1.7-.4 3.4-.4 5.1L16 432c0 17.7 14.3 32 32 32s32-14.3 32-32l0-35.1 17.6 17.5c0 0 0 0 0 0c87.5 87.4 229.3 87.4 316.7 0c24.4-24.4 42.1-53.1 52.9-83.8c5.9-16.7-2.9-34.9-19.5-40.8s-34.9 2.9-40.8 19.5c-7.7 21.8-20.2 42.3-37.8 59.8c-62.5 62.5-163.8 62.5-226.3 0l-.1-.1L125.6 352l34.4 0c17.7 0 32-14.3 32-32s-14.3-32-32-32L48.4 288c-1.6 0-3.2 .1-4.8 .3s-3.1 .5-4.6 1z"],
        "arrow-rotate-left": ["0 0 512 512","M125.7 160l50.3 0c17.7 0 32 14.3 32 32s-14.3 32-32 32L48 224c-17.7 0-32-14.3-32-32L16 64c0-17.7 14.3-32 32-32s32 14.3 32 32l0 51.2L97.6 97.6c87.5-87.5 229.3-87.5 316.8 0s87.5 229.3 0 316.8s-229.3 87.5-316.8 0c-12.5-12.5-12.5-32.8 0-45.3s32.8-12.5 45.3 0c62.5 62.5 163.8 62.5 226.3 0s62.5-163.8 0-226.3s-163.8-62.5-226.3 0L125.7 160z"],
        "lock": ["0 0 448 512","M144 144l0 48 160 0 0-48c0-44.2-35.8-80-80-80s-80 35.8-80 80zM80 192l0-48C80 64.5 144.5 0 224 0s144 64.5 144 144l0 48 16 0c35.3 0 64 28.7 64 64l0 192c0 35.3-28.7 64-64 64L64 512c-35.3 0-64-28.7-64-64L0 256c0-35.3 28.7-64 64-64l16 0z"],
        "lock-open": ["0 0 576 512","M352 144c0-44.2 35.8-80 80-80s80 35.8 80 80l0 48c0 17.7 14.3 32 32 32s32-14.3 32-32l0-48C576 64.5 511.5 0 432 0S288 64.5 288 144l0 48L64 192c-35.3 0-64 28.7-64 64L0 448c0 35.3 28.7 64 64 64l320 0c35.3 0 64-28.7 64-64l0-192c0-35.3-28.7-64-64-64l-32 0 0-48z"],
        "volume-high": ["0 0 640 512","M533.6 32.5C598.5 85.2 640 165.8 640 256s-41.5 170.7-106.4 223.5c-10.3 8.4-25.4 6.8-33.8-3.5s-6.8-25.4 3.5-33.8C557.5 398.2 592 331.2 592 256s-34.5-142.2-88.7-186.3c-10.3-8.4-11.8-23.5-3.5-33.8s23.5-11.8 33.8-3.5zM473.1 107c43.2 35.2 70.9 88.9 70.9 149s-27.7 113.8-70.9 149c-10.3 8.4-25.4 6.8-33.8-3.5s-6.8-25.4 3.5-33.8C475.3 341.3 496 301.1 496 256s-20.7-85.3-53.2-111.8c-10.3-8.4-11.8-23.5-3.5-33.8s23.5-11.8 33.8-3.5zm-60.5 74.5C434.1 199.1 448 225.9 448 256s-13.9 56.9-35.4 74.5c-10.3 8.4-25.4 6.8-33.8-3.5s-6.8-25.4 3.5-33.8C393.1 284.4 400 271 400 256s-6.9-28.4-17.7-37.3c-10.3-8.4-11.8-23.5-3.5-33.8s23.5-11.8 33.8-3.5zM301.1 34.8C312.6 40 320 51.4 320 64l0 384c0 12.6-7.4 24-18.9 29.2s-25 3.1-34.4-5.3L131.8 352 64 352c-35.3 0-64-28.7-64-64l0-64c0-35.3 28.7-64 64-64l67.8 0L266.7 40.1c9.4-8.4 22.9-10.4 34.4-5.3z"],
        "chart-line": ["0 0 512 512","M64 64c0-17.7-14.3-32-32-32S0 46.3 0 64L0 400c0 44.2 35.8 80 80 80l400 0c17.7 0 32-14.3 32-32s-14.3-32-32-32L80 416c-8.8 0-16-7.2-16-16L64 64zm406.6 86.6c12.5-12.5 12.5-32.8 0-45.3s-32.8-12.5-45.3 0L320 210.7l-57.4-57.4c-12.5-12.5-32.8-12.5-45.3 0l-112 112c-12.5 12.5-12.5 32.8 0 45.3s32.8 12.5 45.3 0L240 221.3l57.4 57.4c12.5 12.5 32.8 12.5 45.3 0l128-128z"],
        "xmark": ["0 0 384 512","M342.6 150.6c12.5-12.5 12.5-32.8 0-45.3s-32.8-12.5-45.3 0L192 210.7 86.6 105.4c-12.5-12.5-32.8-12.5-45.3 0s-12.5 32.8 0 45.3L146.7 256 41.4 361.4c-12.5 12.5-12.5 32.8 0 45.3s32.8 12.5 45.3 0L192 301.3 297.4 406.6c12.5 12.5 32.8 12.5 45.3 0s12.5-32.8 0-45.3L237.3 256 342.6 150.6z"],
        "chevron-left": ["0 0 320 512","M9.4 233.4c-12.5 12.5-12.5 32.8 0 45.3l192 192c12.5 12.5 32.8 12.5 45.3 0s12.5-32.8 0-45.3L77.3 256 246.6 86.6c12.5-12.5 12.5-32.8 0-45.3s-32.8-12.5-45.3 0l-192 192z"],
        "chevron-right": ["0 0 320 512","M310.6 233.4c12.5 12.5 12.5 32.8 0 45.3l-192 192c-12.5 12.5-32.8 12.5-45.3 0s-12.5-32.8 0-45.3L242.7 256 73.4 86.6c-12.5-12.5-12.5-32.8 0-45.3s32.8-12.5 45.3 0l192 192z"],
        "sliders": ["0 0 512 512","M0 416c0 17.7 14.3 32 32 32l54.7 0c12.3 28.3 40.5 48 73.3 48s61-19.7 73.3-48L480 448c17.7 0 32-14.3 32-32s-14.3-32-32-32l-246.7 0c-12.3-28.3-40.5-48-73.3-48s-61 19.7-73.3 48L32 384c-17.7 0-32 14.3-32 32zm128 0a32 32 0 1 1 64 0 32 32 0 1 1 -64 0zM320 256a32 32 0 1 1 64 0 32 32 0 1 1 -64 0zm32-80c-32.8 0-61 19.7-73.3 48L32 224c-17.7 0-32 14.3-32 32s14.3 32 32 32l246.7 0c12.3 28.3 40.5 48 73.3 48s61-19.7 73.3-48l54.7 0c17.7 0 32-14.3 32-32s-14.3-32-32-32l-54.7 0c-12.3-28.3-40.5-48-73.3-48zM192 128a32 32 0 1 1 0-64 32 32 0 1 1 0 64zm73.3-64C253 35.7 224.8 16 192 16s-61 19.7-73.3 48L32 64C14.3 64 0 78.3 0 96s14.3 32 32 32l86.7 0c12.3 28.3 40.5 48 73.3 48s61-19.7 73.3-48L480 128c17.7 0 32-14.3 32-32s-14.3-32-32-32L265.3 64z"],
        "record-vinyl": ["0 0 512 512","M0 256a256 256 0 1 1 512 0A256 256 0 1 1 0 256zm256-96a96 96 0 1 1 0 192 96 96 0 1 1 0-192zm0 224a128 128 0 1 0 0-256 128 128 0 1 0 0 256zm0-96a32 32 0 1 0 0-64 32 32 0 1 0 0 64z"],
        "gear": ["0 0 512 512","M495.9 166.6c3.2 8.7 .5 18.4-6.4 24.6l-43.3 39.4c1.1 8.3 1.7 16.8 1.7 25.4s-.6 17.1-1.7 25.4l43.3 39.4c6.9 6.2 9.6 15.9 6.4 24.6c-4.4 11.9-9.7 23.3-15.8 34.3l-4.7 8.1c-6.6 11-14 21.4-22.1 31.2c-5.9 7.2-15.7 9.6-24.5 6.8l-55.7-17.7c-13.4 10.3-28.2 18.9-44 25.4l-12.5 57.1c-2 9.1-9 16.3-18.2 17.8c-13.8 2.3-28 3.5-42.5 3.5s-28.7-1.2-42.5-3.5c-9.2-1.5-16.2-8.7-18.2-17.8l-12.5-57.1c-15.8-6.5-30.6-15.1-44-25.4L83.1 425.9c-8.8 2.8-18.6 .3-24.5-6.8c-8.1-9.8-15.5-20.2-22.1-31.2l-4.7-8.1c-6.1-11-11.4-22.4-15.8-34.3c-3.2-8.7-.5-18.4 6.4-24.6l43.3-39.4C64.6 273.1 64 264.6 64 256s.6-17.1 1.7-25.4L22.4 191.2c-6.9-6.2-9.6-15.9-6.4-24.6c4.4-11.9 9.7-23.3 15.8-34.3l4.7-8.1c6.6-11 14-21.4 22.1-31.2c5.9-7.2 15.7-9.6 24.5-6.8l55.7 17.7c13.4-10.3 28.2-18.9 44-25.4l12.5-57.1c2-9.1 9-16.3 18.2-17.8C227.3 1.2 241.5 0 256 0s28.7 1.2 42.5 3.5c9.2 1.5 16.2 8.7 18.2 17.8l12.5 57.1c15.8 6.5 30.6 15.1 44 25.4l55.7-17.7c8.8-2.8 18.6-.3 24.5 6.8c8.1 9.8 15.5 20.2 22.1 31.2l4.7 8.1c6.1 11 11.4 22.4 15.8 34.3zM256 336a80 80 0 1 0 0-160 80 80 0 1 0 0 160z"],
        "repeat": ["0 0 512 512","M0 224c0 17.7 14.3 32 32 32s32-14.3 32-32c0-53 43-96 96-96l160 0 0 32c0 12.9 7.8 24.6 19.8 29.6s25.7 2.2 34.9-6.9l64-64c12.5-12.5 12.5-32.8 0-45.3l-64-64c-9.2-9.2-22.9-11.9-34.9-6.9S320 19.1 320 32l0 32L160 64C71.6 64 0 135.6 0 224zm512 64c0-17.7-14.3-32-32-32s-32 14.3-32 32c0 53-43 96-96 96l-160 0 0-32c0-12.9-7.8-24.6-19.8-29.6s-25.7-2.2-34.9 6.9l-64 64c-12.5 12.5-12.5 32.8 0 45.3l64 64c9.2 9.2 22.9 11.9 34.9 6.9s19.8-16.6 19.8-29.6l0-32 160 0c88.4 0 160-71.6 160-160z"],
        "arrow-right-from-bracket": ["0 0 512 512","M502.6 278.6c12.5-12.5 12.5-32.8 0-45.3l-128-128c-12.5-12.5-32.8-12.5-45.3 0s-12.5 32.8 0 45.3L402.7 224 192 224c-17.7 0-32 14.3-32 32s14.3 32 32 32l210.7 0-73.4 73.4c-12.5 12.5-12.5 32.8 0 45.3s32.8 12.5 45.3 0l128-128zM160 96c17.7 0 32-14.3 32-32s-14.3-32-32-32L96 32C43 32 0 75 0 128L0 384c0 53 43 96 96 96l64 0c17.7 0 32-14.3 32-32s-14.3-32-32-32l-64 0c-17.7 0-32-14.3-32-32l0-256c0-17.7 14.3-32 32-32l64 0z"],
        "rotate-left": ["0 0 512 512","M48.5 224L40 224c-13.3 0-24-10.7-24-24L16 72c0-9.7 5.8-18.5 14.8-22.2s19.3-1.7 26.2 5.2L98.6 96.6c87.6-86.5 228.7-86.2 315.8 1c87.5 87.5 87.5 229.3 0 316.8s-229.3 87.5-316.8 0c-12.5-12.5-12.5-32.8 0-45.3s32.8-12.5 45.3 0c62.5 62.5 163.8 62.5 226.3 0s62.5-163.8 0-226.3c-62.2-62.2-162.7-62.5-225.3-1L185 183c6.9 6.9 8.9 17.2 5.2 26.2s-12.5 14.8-22.2 14.8L48.5 224z"],
        "minus": ["0 0 448 512","M432 256c0 17.7-14.3 32-32 32L48 288c-17.7 0-32-14.3-32-32s14.3-32 32-32l352 0c17.7 0 32 14.3 32 32z"],
        "plus": ["0 0 448 512","M256 80c0-17.7-14.3-32-32-32s-32 14.3-32 32l0 144L48 224c-17.7 0-32 14.3-32 32s14.3 32 32 32l144 0 0 144c0 17.7 14.3 32 32 32s32-14.3 32-32l0-144 144 0c17.7 0 32-14.3 32-32s-14.3-32-32-32l-144 0 0-144z"],
        "trash-can": ["0 0 448 512","M135.2 17.7C140.6 6.8 151.7 0 163.8 0L284.2 0c12.1 0 23.2 6.8 28.6 17.7L320 32l96 0c17.7 0 32 14.3 32 32s-14.3 32-32 32L32 96C14.3 96 0 81.7 0 64S14.3 32 32 32l96 0 7.2-14.3zM32 128l384 0 0 320c0 35.3-28.7 64-64 64L96 512c-35.3 0-64-28.7-64-64l0-320zm96 64c-8.8 0-16 7.2-16 16l0 224c0 8.8 7.2 16 16 16s16-7.2 16-16l0-224c0-8.8-7.2-16-16-16zm96 0c-8.8 0-16 7.2-16 16l0 224c0 8.8 7.2 16 16 16s16-7.2 16-16l0-224c0-8.8-7.2-16-16-16zm96 0c-8.8 0-16 7.2-16 16l0 224c0 8.8 7.2 16 16 16s16-7.2 16-16l0-224c0-8.8-7.2-16-16-16z"]
    };
    function iconSvg(name) {
        var icon = djIcons[name];
        return '<svg class="dj-icon" data-dj-icon="' + name + '" viewBox="' + icon[0] +
            '" aria-hidden="true" focusable="false" xmlns="http://www.w3.org/2000/svg"><path d="' +
            icon[1] + '"/></svg>';
    }
    function iconContent(name, caption) {
        return iconSvg(name) + (caption ? '<span class="dj-icon-text">' + caption + '</span>' : '');
    }
    // All strings are fixed control names, never track metadata. Keep the
    // button and its existing pointer/keyboard handlers; only update changed
    // children (no per-frame DOM churn).
    function iconButton(cls, name, label, caption, extra) {
        return '<button class="' + cls + ' dj-icon-button" aria-label="' + label + '" title="' + label +
            '" data-dj-button-icon="' + name + '"' + (extra || '') + '>' + iconContent(name, caption) + '</button>';
    }
    function iconState(button, name, label, caption) {
        if (button.getAttribute('data-dj-button-icon') === name && button.getAttribute('aria-label') === label &&
            button.textContent === (caption || '')) { return; }
        button.setAttribute('data-dj-button-icon', name);
        button.setAttribute('aria-label', label);
        button.title = label;
        button.innerHTML = iconContent(name, caption);
    }

    function clock(t) {
        if (!isFinite(t)) { return '--:--'; }
        return Math.floor(t / 60) + ':' + ('0' + Math.floor(t % 60)).slice(-2) +
            '.' + Math.floor(t * 10 % 10);
    }

    function seekClock(t) {
        var ticks = Math.round(Math.max(0, t) * 100);
        return Math.floor(ticks / 6000) + ':' + ('0' + Math.floor(ticks / 100) % 60).slice(-2) +
            '.' + ('0' + ticks % 100).slice(-2);
    }

    function inputTime(event) {
        var now = typeof performance === 'undefined' ? Date.now() : performance.now();
        var stamp = event && event.timeStamp;
        return typeof stamp === 'number' && stamp > 0 && stamp <= now && now - stamp < 10000 ? stamp : now;
    }

    // Mix Play reacts to contact when the PCM context already runs. Keep
    // native click for keyboards, assistive technology, scrolling Controls
    // and suspended contexts (touch activation may require pointerup/click).
    function fastPress(button, canFast, action, unlock) {
        var pending = [], owner = null;
        function remember(id) {
            var i = pending.indexOf(id);
            if (i >= 0) { pending.splice(i, 1); }
            pending.push(id);
            if (pending.length > 8) { pending.shift(); } // cancelled pointers are bounded
        }
        button.onpointerdown = function (e) {
            if (e.button || button.disabled) { return; }
            if (owner !== null) { remember(e.pointerId); return; }
            if (canFast()) {
                owner = e.pointerId; remember(owner);
                try { button.setPointerCapture(e.pointerId); } catch (_) { /* synthetic event */ }
                action(inputTime(e));
            } else { pending = []; }
        };
        button.onpointerup = button.onpointercancel = button.onlostpointercapture = function (e) {
            if (owner === e.pointerId) { owner = null; }
        };
        button.onclick = function (e) {
            // A physical click after our pointerdown must not toggle twice.
            // Safari may deliver a MouseEvent with no matching pointer ID.
            var i = e ? pending.indexOf(e.pointerId) : -1;
            if (i < 0 && e && e.detail > 0 && pending.length) { i = pending.length - 1; }
            if (i >= 0) {
                var id = pending.splice(i, 1)[0];
                if (owner === id) { owner = null; }
                if (unlock) { unlock(); } // iOS may activate on touch release.
                return;
            }
            if (!button.disabled) { action(inputTime(e)); }
        };
        return function () { owner = null; };
    }

    // Pointer capture keeps momentary controls safe on touch screens.
    function hold(button, down, up) {
        var owner = null;
        function start(id, event) {
            if (owner !== null || button.disabled) { return; }
            owner = id;
            button.classList.add('mx-held');
            down(inputTime(event));
        }
        function release() {
            if (owner === null) { return; }
            owner = null;
            button.classList.remove('mx-held');
            up();
        }
        button.onpointerdown = function (e) {
            if (e.button || owner !== null || button.disabled) { return; }
            button.setPointerCapture(e.pointerId);
            start(e.pointerId, e);
        };
        button.onpointerup = button.onpointercancel = button.onlostpointercapture = function (e) {
            if (owner === e.pointerId) { release(); }
        };
        button.oncontextmenu = function (e) { e.preventDefault(); };
        button.onkeydown = function (e) {
            if (e.key === ' ' || e.key === 'Enter') { e.preventDefault(); start('key', e); }
        };
        button.onkeyup = function (e) {
            if (owner === 'key' && (e.key === ' ' || e.key === 'Enter')) { release(); }
        };
        button.onblur = function () { if (owner === 'key') { release(); } };
        return release;
    }

    // Preview on pointer movement, commit once on release. The expanded
    // scope uses source seconds (visible wall time * current playback rate).
    function seekGesture(surface, relative, state, preview, commit, clear) {
        var gesture = null;
        function clamp(value, seconds) { return Math.max(0, Math.min(seconds, value)); }
        function cancel() {
            if (!gesture) { return; }
            var id = gesture.id;
            gesture = null;
            if (surface.hasPointerCapture && surface.hasPointerCapture(id)) {
                try { surface.releasePointerCapture(id); } catch (_) { /* already released */ }
            }
            clear();
        }
        function target(g, x, tap) {
            var f = relative ?
                (tap ? (x - g.left) / g.width - 0.5 : (g.x - x) / g.width) :
                (x - g.left) / g.width;
            return clamp(relative ? g.time + f * g.span * g.rate : f * g.seconds, g.seconds);
        }
        surface.onpointerdown = function (e) {
            var st = state(), rect = surface.getBoundingClientRect();
            if (!st || gesture || e.button || !rect.width) { return; }
            try { surface.setPointerCapture(e.pointerId); } catch (_) { return; }
            gesture = {id: e.pointerId, x: e.clientX, y: e.clientY, left: rect.left,
                width: rect.width, time: st.time, seconds: st.seconds, span: st.span, rate: st.rate,
                moved: false};
            preview(relative ? st.time : target(gesture, e.clientX, false));
        };
        surface.onpointermove = function (e) {
            var g = gesture;
            if (!g || g.id !== e.pointerId) { return; }
            var dx = Math.abs(e.clientX - g.x), dy = Math.abs(e.clientY - g.y);
            // A vertical scroll in Controls must not accidentally seek.
            if (!g.moved && dy > 8 && dy > dx) { cancel(); return; }
            if (dx >= 4) { g.moved = true; }
            if (g.moved) { preview(target(g, e.clientX, false)); }
        };
        surface.onpointerup = function (e) {
            var g = gesture;
            if (!g || g.id !== e.pointerId) { return; }
            var dx = Math.abs(e.clientX - g.x), dy = Math.abs(e.clientY - g.y);
            if (!g.moved && dy > 8 && dy > dx) { cancel(); return; }
            var value = target(g, e.clientX, !(g.moved || dx >= 4));
            cancel();
            if (state()) { commit(value); }
        };
        surface.onpointercancel = surface.onlostpointercapture = function (e) {
            if (gesture && gesture.id === e.pointerId) { cancel(); }
        };
        surface.onkeydown = function (e) {
            var st = state();
            if (!st) { return; }
            var value = st.time, step = e.shiftKey ? 1 : 0.1;
            if (e.key === 'ArrowRight' || e.key === 'ArrowUp') { value += step; }
            else if (e.key === 'ArrowLeft' || e.key === 'ArrowDown') { value -= step; }
            else if (e.key === 'Home') { value = 0; }
            else if (e.key === 'End') { value = st.seconds; }
            else if (e.key === 'Escape') { cancel(); return; }
            else { return; }
            e.preventDefault(); cancel(); commit(clamp(value, st.seconds));
        };
        surface.oncontextmenu = function (e) { e.preventDefault(); };
        surface.onblur = cancel;
        return cancel;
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
            iconButton('load', 'folder-open', 'Load ' + side, 'Load ' + side) + '</div>' +
            '<p class="titleLine">No track</p><p class="dj-deck-status" role="status"></p>' +
            '<div class="dj-engine-row"><label>Engine (next Load) <select class="dj-engine">' +
            '<option value="pcm" selected>PCM 24 kHz (Eco)</option>' +
            '<option value="pcm-hq">PCM 44.1 kHz</option>' +
            '<option value="stream">Stream</option><option value="local">Preload (native)</option></select></label><small class="dj-engine-now">Stream</small></div>' +
            '<fieldset disabled><div><output class="time"></output><strong class="tempo"></strong></div>' +
            '<div class="dj-wave" role="slider" tabindex="-1" aria-label="Track position" title="Tap or drag to seek; release to apply">' +
            '<canvas class="dj-peaks" width="1600" height="160" aria-label="Track overview"></canvas>' +
            '<span class="dj-loop-range" hidden></span><span class="dj-loop-in-marker" hidden></span>' +
            '<i class="dj-flag" hidden>C</i><i class="dj-flag" hidden>1</i><i class="dj-flag" hidden>2</i>' +
            '<i class="dj-flag" hidden>3</i><i class="dj-flag" hidden>4</i><i class="dj-needle"></i><span class="dj-seek-target" hidden></span></div>' +
            '<div class="dj-analysis"><span class="dj-info">Load a track</span>' +
            '<button class="dj-use" hidden>Use BPM</button>' +
            iconButton('dj-scan', 'arrows-rotate', 'Scan', 'Scan') + '</div>' +
            '<div class="dj-grid-tools" role="group" aria-label="Beat Grid editing">' +
            '<button class="grid-toggle" aria-pressed="true">GRID ON</button>' +
            '<select class="grid-meter" aria-label="Beats per bar for SET 1"><option>4</option><option>3</option></select>' +
            '<button class="grid-set" title="Set current position as confirmed bar beat 1">SET 1</button>' +
            '<button class="grid-left" title="Move grid 10 ms earlier">◀ 10ms</button>' +
            '<button class="grid-right" title="Move grid 10 ms later">10ms ▶</button>' +
            '<button class="grid-slower" title="Decrease grid BPM by 0.01">BPM −</button>' +
            '<button class="grid-faster" title="Increase grid BPM by 0.01">BPM +</button>' +
            '<button class="grid-auto" title="Restore analysed BPM and beat phase">AUTO</button>' +
            '<output class="grid-info" aria-live="polite">No grid</output></div>' +
            '<div class="dj-beat-tools" role="group" aria-label="Deck ' + side + ' beat tools">' +
            '<button class="dj-quantize" aria-label="Deck ' + side + ' Quantize" aria-pressed="false" title="Snap cue positions and beat jumps">Q</button>' +
            '<div class="dj-sync-tools"><button class="dj-follow" aria-pressed="false" title="Lock to master">LOCK</button>' +
            '<select class="dj-start" aria-label="Deck ' + side + ' quantized start" title="Quantized start">' +
            '<option value="off">OFF</option><option value="0">Beat</option><option value="1">1 bar</option>' +
            '<option value="2">2 bars</option><option value="4">4 bars</option></select>' +
            '<output class="dj-follow-state" aria-live="polite">–</output></div>' +
            '<div class="dj-jump-tools">' + iconButton('dj-jump-back', 'chevron-left', 'Deck ' + side + ' jump backward', '') +
            '<select class="dj-jump-size" aria-label="Deck ' + side + ' beat jump size">' +
            '<option value="1">1</option><option value="2">2</option><option value="4" selected>4</option>' +
            '<option value="8">8</option><option value="16">16</option><option value="32">32</option><option value="64">64</option></select>' +
            iconButton('dj-jump-forward', 'chevron-right', 'Deck ' + side + ' jump forward', '') + '</div>' +
            '<div class="dj-hot-tools"><button class="pad">1</button><button class="pad">2</button>' +
            '<button class="pad">3</button><button class="pad">4</button>' +
            iconButton('clearPad', 'trash-can', 'Clear Hot Cue', 'Clear') + '</div>' +
            '<div class="dj-loop-tools" role="group" aria-label="Auto Loop">' +
            '<select class="dj-loop-size" aria-label="Deck ' + side + ' loop beats">' +
            '<option value="0.25">¼</option><option value="0.5">½</option><option value="1">1</option>' +
            '<option value="2">2</option><option value="4" selected>4</option><option value="8">8</option>' +
            '<option value="16">16</option><option value="32">32</option><option value="64">64</option></select>' +
            iconButton('dj-loop-auto', 'repeat', 'Auto Loop', 'Auto', ' aria-pressed="false"') +
            iconButton('dj-loop-exit', 'arrow-right-from-bracket', 'Exit Loop', 'Exit') +
            iconButton('dj-loop-re', 'rotate-left', 'Reloop', 'RE') + '</div>' +
            '<div class="dj-loop-edit" role="group" aria-label="Manual Loop and length">' +
            '<button class="dj-loop-in">IN</button><button class="dj-loop-out">OUT</button>' +
            '<button class="dj-loop-half" aria-label="Halve loop length">÷2</button><button class="dj-loop-double" aria-label="Double loop length">×2</button></div>' +
            '<output class="dj-loop-info" aria-live="polite">No loop</output></div>' +
            '<input aria-label="Seek" class="seek" type="range" min="0" max="1" step="0.01" value="0">' +
            '<div>' + iconButton('play', 'play', 'Play ' + side, 'Play') + '<button class="set">Set CUE</button>' +
            '<button class="hold">CUE</button><span class="mark"></span></div>' +
            '<div><label>Original BPM <input class="bpm" type="number" min="1" max="999" step="0.01" inputmode="decimal"></label>' +
            '<button class="dj-half" aria-label="Halve original BPM">÷2</button>' +
            '<button class="dj-double" aria-label="Double original BPM">×2</button>' +
            '<button class="tap">Tap</button><button class="sync">Sync</button></div>' +
            '<div><output class="percent"></output><select class="span" aria-label="Pitch range">' +
            '<option value="6">±6%</option><option value="8" selected>±8%</option>' +
            '<option value="10">±10%</option><option value="16">±16%</option></select>' +
            '<label class="dj-lock-label" title="Key Lock"><input type="checkbox" checked class="lock" aria-label="Deck ' + side + ' Key lock">' +
                iconSvg('lock') + iconSvg('lock-open') + '<span class="dj-label-text">Key lock</span></label></div>' +
            '<input type="range" aria-label="Pitch" class="pitch" min="-8" max="8" step="0.01" value="0">' +
            '<div>' + iconButton('minus', 'minus', 'Pitch bend down', 'Bend') +
            iconButton('reset', 'arrow-rotate-left', 'Reset pitch', 'Reset') +
            iconButton('plus', 'plus', 'Pitch bend up', 'Bend') + '</div>' +
            '</fieldset><label class="dj-level-label" title="Deck ' + side + ' Level">' + iconSvg('volume-high') +
            '<span class="dj-label-text">Level</span><input type="range" class="level" value="85" aria-label="Deck ' + side + ' Level"></label></section>';
    }

    function performanceDeck(side) {
        return '<article class="mx-' + side + '" aria-label="Deck ' + side + '">' +
            '<div class="mx-top"><div class="mx-load"></div>' +
            '<div class="mx-track"><span class="mx-left"></span></div>' +
            '<div class="mx-overview"></div><div class="mx-alert"></div></div>' +
            '<div class="mx-side"><div class="mx-dial"><span class="mx-clock"></span></div>' +
            '<div class="mx-fader"></div></div>' +
            '<div class="mx-sync"></div><div class="mx-beat-tools"></div><div class="mx-bend"></div>' +
            '<div class="mx-cue"></div><div class="mx-play"></div>' +
            '<div class="mx-scope" role="slider" tabindex="-1" aria-label="Fine seek" title="Drag the waveform to adjust position; release to apply"><canvas width="1200" height="164"></canvas>' +
            '<span class="mx-badge">' + side + '</span><span class="mx-note"></span><span class="dj-seek-target" hidden></span></div>' +
            '</article>';
    }

    // One set of physical controls. Placeholders retain the original order,
    // values, event handlers and pointer bindings in the detailed view.
    function slot(node, destination) {
        var home = node.parentNode, marker = document.createElement('span');
        marker.hidden = true;
        home.insertBefore(marker, node);
        return function (active) {
            if (active) { destination.appendChild(node); }
            else { home.insertBefore(node, marker); }
        };
    }

    // Alternative engines are selected before Load; never swap a playing deck.
    // Serial jobs reserve stereo bytes, then charge the actual decoded size until unload.
    var localTail = Promise.resolve(), pcmUsed = 0;
    var compressedLimit = 40 * 1048576, pcmLimit = 192 * 1048576;
    function localBytes(response, job) {
        if (!response.ok || response.status === 206) { throw Error('Full stream unavailable'); }
        if (Number(response.headers.get('content-length')) > compressedLimit) { throw Error('File exceeds 40 MiB'); }
        if (!response.body || !response.body.getReader) { throw Error('Streaming fetch unavailable'); }
        var reader = response.body.getReader(), chunks = [], bytes = 0;
        function next() {
            return reader.read().then(function (item) {
                if (job.cancelled) { throw Error('Cancelled'); }
                if (item.done) {
                    var original = response.headers.get('content-type') || '';
                    var type = original.split(';')[0].trim().toLowerCase();
                    // Canonical media types for native Blob playback. Keep
                    // all other types unchanged; never guess a codec.
                    if (type === 'audio/x-wav' || type === 'audio/wave' || type === 'audio/vnd.wave') { original = 'audio/wav'; }
                    if (type === 'audio/mp3' || type === 'audio/x-mp3' || type === 'audio/x-mpeg') { original = 'audio/mpeg'; }
                    return new Blob(chunks, {type: original});
                }
                bytes += item.value.byteLength;
                if (bytes > compressedLimit) { job.controller.abort(); throw Error('File exceeds 40 MiB'); }
                chunks.push(item.value);
                job.progress('Preloading ' + (bytes / 1048576).toFixed(1) + ' MiB');
                return next();
            });
        }
        return next();
    }

    // Key Lock is optional. Initialization must never replace the shared
    // AudioContext or touch a deck's source/buffer. All retries start idle.
    var keyLockName = 'jamstash-keylock-0211';
    function keyLockSupport(ctx, changed, canInit) {
        var closed = false, busy = false, controller;
        var maxAttempts = 4;
        var support = {ready: false, state: 'Not checked', attempts: 0, secure: false,
            api: '', route: '', path: '', http: '', resume: '', error: '', runtime: ''};
        function describe(err) {
            return (err && (err.name || 'Error') + ': ' + (err.message || '') || 'Unknown error')
                .replace(/https?:\/\/[^\s]+/g, '[URL]').replace(/[\r\n]/g, ' ').slice(0, 220);
        }
        function signal() { if (!closed) { changed(); } }
        function bounded(promise, ms, label, abort) {
            return new Promise(function (resolve, reject) {
                var timer = setTimeout(function () {
                    if (abort) { abort(); }
                    var err = Error(label + ' timed out'); err.name = 'TimeoutError'; reject(err);
                }, ms);
                Promise.resolve(promise).then(function (value) {
                    clearTimeout(timer); resolve(value);
                }, function (err) { clearTimeout(timer); reject(err); });
            });
        }
        function capabilities() {
            support.secure = window.isSecureContext === true;
            try {
                support.api = !ctx.audioWorklet ? 'audioWorklet missing' :
                    typeof window.AudioWorkletNode !== 'function' ? 'AudioWorkletNode missing' :
                    typeof ctx.audioWorklet.addModule !== 'function' ? 'addModule missing' : 'Available';
            } catch (err) { support.api = describe(err); }
            return support.secure && support.api === 'Available';
        }
        function probe() {
            // No audio graph connection or PCM allocation. Verify the versioned
            // processor is registered and the speed parameter is exposed.
            var node;
            try {
                node = new window.AudioWorkletNode(ctx, keyLockName, {
                    outputChannelCount: [2], processorOptions: {probe: true}
                });
                if (!node.parameters.get('speed') || !node.parameters.get('armed')) { throw Error('Worklet parameters missing'); }
            } finally {
                if (node) { node.disconnect(); node.port.close(); }
            }
        }
        function load(url, label) {
            if (closed || !canInit()) { return Promise.reject(Error('Pause both decks before loading Key Lock')); }
            support.route = label; support.path = url.pathname + url.search; signal();
            try {
                // The canonical fallback also uses the standard default
                // credentials mode (same-origin), without the options object.
                var request = label === 'Canonical URL' ? ctx.audioWorklet.addModule(url.href) :
                    ctx.audioWorklet.addModule(url.href, {credentials: 'same-origin'});
                return bounded(request,
                    6000, 'addModule').then(function () {
                        if (!closed) {
                            try { probe(); }
                            catch (err) { throw Error('Worklet node: ' + describe(err)); }
                        }
                    });
            } catch (err) { return Promise.reject(err); }
        }
        function checkHTTP(url) {
            // GET, not HEAD: distinguish a missing script, redirect/login page
            // and unexpected MIME from an opaque Worklet rejection.
            if (closed) { return Promise.resolve(false); }
            controller = new AbortController();
            var local = controller;
            return bounded(Promise.resolve().then(function () {
                return fetch(url.href, {credentials: 'same-origin', cache: 'no-store',
                    redirect: 'error', signal: local.signal});
            }), 4000, 'Module GET', function () { local.abort(); }).then(function (response) {
                var mime = (response.headers.get('content-type') || '').split(';')[0].trim().toLowerCase();
                support.http = 'HTTP ' + response.status + ' · ' + (mime || 'no MIME');
                if (response.body) { response.body.cancel().catch(function () {}); }
                return response.ok && !response.redirected &&
                    /^(application|text)\/(x-)?(java|ecma)script$/.test(mime);
            }, function (err) { support.http = describe(err); return false; }).then(function (ok) {
                if (controller === local) { controller = null; }
                signal(); return ok;
            });
        }
        support.canRetry = function () {
            return !closed && !busy && (!support.ready || !!support.runtime) &&
                support.attempts < maxAttempts && canInit();
        };
        support.initialize = function () {
            if (!support.canRetry()) { return Promise.resolve(false); }
            busy = true; support.attempts++; support.ready = false;
            support.state = 'Initializing';
            support.error = support.http = support.resume = support.route = support.path = '';
            var available = capabilities(); signal();
            function finish(ok, err) {
                if (closed) { return false; }
                busy = false; support.ready = ok;
                support.state = ok ? 'Ready' : 'Failed';
                support.error = ok ? '' : describe(err);
                if (ok) { support.runtime = ''; }
                signal(); return ok;
            }
            if (!available) {
                return Promise.resolve(finish(false, Error(support.secure ? support.api : 'Secure Context required')));
            }
            var plain, versioned;
            try {
                plain = new URL('player/dj-keylock.js', document.baseURI);
                if (plain.origin !== location.origin) { throw Error('Worklet must be same-origin'); }
                versioned = new URL(plain.href);
                versioned.searchParams.set('v', '0211');
                if (support.attempts > 1) {
                    versioned.searchParams.set('retry', String(support.attempts) + '-' + Date.now());
                }
            } catch (err) { return Promise.resolve(finish(false, err)); }
            // Called synchronously from opening DJ or the Retry button. Safari
            // may keep a new context suspended until a user gesture. Never
            // suspend/close an existing context and never wait indefinitely.
            var resumed = Promise.resolve();
            if (ctx.state !== 'running') {
                try {
                    resumed = bounded(ctx.resume(), 800, 'AudioContext.resume').then(function () {
                        support.resume = 'resume resolved';
                    }, function (err) { support.resume = describe(err); });
                } catch (err) { support.resume = describe(err); }
            } else { support.resume = 'already running'; }
            return resumed.then(function () {
                if (closed) { throw Error('DJ closed'); }
                if (!canInit()) { throw Error('Pause both decks before loading Key Lock'); }
                // A previous timed-out load could have registered its processor
                // after the timeout. Probe first rather than registering twice.
                if (support.attempts > 1) {
                    try { probe(); support.route = 'Already registered'; return; }
                    catch (_) { /* not registered yet */ }
                }
                return load(versioned, 'Versioned URL').catch(function (first) {
                    support.error = describe(first); signal();
                    if (closed) { throw first; }
                    return checkHTTP(versioned).then(function (valid) {
                        // Try the canonical URL if query-string loading failed.
                        // Do not overlap a timed-out load automatically; manual
                        // retry uses a fresh URL and the module is idempotent.
                        if (!valid || closed || !canInit() || first.name === 'TimeoutError') { throw first; }
                        try { probe(); support.route = 'Already registered'; return; }
                        catch (_) { /* try canonical path */ }
                        return load(plain, 'Canonical URL').catch(function (second) {
                            throw Error(describe(first) + ' / retry: ' + describe(second));
                        });
                    });
                });
            }).then(function () { return finish(true); }, function (err) { return finish(false, err); });
        };
        support.reportError = function (err) { support.runtime = describe(err); signal(); };
        support.details = function () {
            return 'Secure Context: ' + (support.secure ? 'Yes' : 'No') + ' · API: ' + (support.api || 'Checking') +
                ' · Module: ' + support.state + ' · AudioContext: ' + ctx.state + ' / ' + ctx.sampleRate + ' Hz' +
                ' · Attempts: ' + support.attempts + '/' + maxAttempts +
                (support.route ? ' · ' + support.route : '') + (support.path ? ' · ' + support.path : '') +
                (support.resume ? ' · ' + support.resume : '') +
                (support.http ? ' · ' + support.http : '') + (support.error ? ' · ' + support.error : '') +
                (support.runtime ? ' · Processor: ' + support.runtime : '') +
                (support.attempts >= maxAttempts && (!support.ready || support.runtime) ? ' · Exit DJ and reopen to retry' : '');
        };
        support.close = function () { closed = true; if (controller) { controller.abort(); } };
        return support;
    }

    function deckAudio(ctx, gain, support) {
        var processor, envelope, retired, standby, preparing = false, useLock = false;
        var latency, latencyTimer;
        function disposeLock(node) {
            if (!node) { return; }
            node.onprocessorerror = null;
            try { node.port.onmessage = null; node.port.postMessage(null); node.port.close(); } catch (_) { /* already failed */ }
            try { node.disconnect(); } catch (_) { /* already disconnected */ }
        }
        function disconnectLock() {
            disposeLock(processor); processor = null;
        }
        function clearRetired() {
            if (retired) { retired(true); }
        }
        var native, media, lockProp;
        function createNative() {
            var next = new Audio();
            next.crossOrigin = 'anonymous'; next.preload = 'metadata';
            var nextMedia = ctx.createMediaElementSource(next);
            nextMedia.connect(gain);
            native = next; media = nextMedia;
            lockProp = ['preservesPitch', 'webkitPreservesPitch', 'mozPreservesPitch'].filter(function (name) {
                return name in native;
            })[0];
            listenNative();
        }
        createNative();
        var api = {}, mode = 'stream', url = '', objectUrl, job, problem, loading = false;
        var localBlob = null, nativeExpected = 0, nativeRetried = false, nativePlayed = false;
        var buffer, source, offset = 0, anchor = 0, speed = 1, ended = false, timer;
        var rateWrites = 0, lockWrites = 0, loopRange = null, nativeLoopTimer = null, loopMisses = 0;
        function loopTime(position) {
            if (!loopRange || position < loopRange.end) { return position; }
            var length = loopRange.end - loopRange.start;
            return loopRange.start + ((position - loopRange.start) % length + length) % length;
        }
        function stopNativeLoop() { clearInterval(nativeLoopTimer); nativeLoopTimer = null; }
        function nativeLoopTick(force) {
            if (!loopRange || mode === 'pcm' || (!force && native.paused) || native.seeking) { return; }
            if (native.currentTime >= loopRange.start - 0.001 && native.currentTime < loopRange.end) { loopMisses = 0; return; }
            try {
                // A native media seek is asynchronous. Always return to IN,
                // rather than seeking close to OUT after a delayed callback.
                if (++loopMisses > 4) { throw Error('Native seek did not land in loop'); }
                native.currentTime = loopRange.start;
            } catch (_) { loopRange = null; stopNativeLoop(); emit('looperror'); }
        }
        function startNativeLoop() {
            stopNativeLoop();
            if (mode !== 'pcm' && loopRange && !native.paused) { nativeLoopTimer = setInterval(nativeLoopTick, 16); }
        }
        function configureLoop(node) {
            if (loopRange) { node.loopStart = loopRange.start; node.loopEnd = loopRange.end; }
            node.loop = !!loopRange;
        }
        function emit(name) { if (api['on' + name]) { api['on' + name](); } }
        function retryNativeBlob(badDuration) {
            // Only recover an initial resource selection failure. Never
            // replace or restart a playing deck, nor retry indefinitely.
            if (mode !== 'local' || !localBlob || nativeRetried || nativePlayed ||
                (!badDuration && (!native.error || native.error.code === 1))) { return false; }
            nativeRetried = true; loading = true; emit('retrying');
            var old = objectUrl, retryJob = job, blob = localBlob;
            function valid() { return job === retryJob && retryJob && !retryJob.cancelled && mode === 'local' && !!url; }
            function failed() {
                if (!valid()) { return; }
                loading = false; problem = 'Native preload retry failed. Try PCM or Load again.'; emit('error');
            }
            try {
                native.pause(); native.removeAttribute('src'); native.load();
            } catch (_) { failed(); return true; }
            // A segmented Blob from streaming fetch can confuse the native
            // decoder. Repack once to a contiguous buffer (bounded by the
            // existing 40 MiB preload cap); do not re-download the track.
            Promise.resolve().then(function () { return blob.arrayBuffer(); }).then(function (bytes) {
                if (!valid()) { return; }
                localBlob = new Blob([bytes], {type: blob.type});
                // WebKit may keep a failed decoder pipeline on an existing
                // HTMLMediaElement even after load(). Replace only the idle
                // failed deck's element/source, never the shared context,
                // the mixer gain, or the other deck.
                var previousMedia = media;
                createNative(); previousMedia.disconnect();
                objectUrl = URL.createObjectURL(localBlob);
                if (old) { URL.revokeObjectURL(old); }
                native.crossOrigin = null; native.preload = 'metadata';
                native.src = objectUrl; native.load();
                loading = false; emit('ready');
            }).catch(failed);
            return true;
        }
        function nativeFailure(badDuration) {
            if (retryNativeBlob(badDuration)) { return true; }
            if (!problem) {
                var code = native.error && Number(native.error.code) || 0;
                problem = badDuration ? 'Native preload duration mismatch. Try PCM or Load again.' :
                    (mode === 'local' ? 'Native preload' : 'Stream') + ' error (media code ' + code +
                    '). ' + (mode === 'local' ? 'Try PCM or Load again.' : 'Check format, login and CORS.');
            }
            return false;
        }
        function invalidNativeDuration() {
            // Known tag durations can differ on transcoded/VBR media. Only
            // reject clearly impossible initial metadata, not small drift.
            return mode === 'local' && !nativePlayed && nativeExpected > 0 && native.readyState >= 1 &&
                isFinite(native.duration) && Math.abs(native.duration - nativeExpected) > Math.max(10, nativeExpected * 0.5);
        }
        function listenNative() {
            var target = native;
            ['loadedmetadata','error','timeupdate','pause','ended','durationchange','play','seeking',
                'waiting','playing','seeked'].forEach(function (name) {
                target['on' + name] = function () {
                    if (target !== native || mode === 'pcm' || loading || !url || (name === 'error' && !native.error)) { return; }
                    if (name === 'play') { startNativeLoop(); }
                    if (name === 'pause' || name === 'error') { stopNativeLoop(); }
                    if (name === 'playing') { nativePlayed = true; }
                    if (name === 'error' && nativeFailure(false)) { return; }
                    if ((name === 'loadedmetadata' || name === 'durationchange') && invalidNativeDuration()) {
                        if (!nativeFailure(true)) { native.pause(); emit('error'); }
                        return;
                    }
                    if (name === 'timeupdate') { nativeLoopTick(); }
                    if (name === 'seeked' || name === 'pause') { nativeLoopTick(true); }
                    if (name === 'ended' && loopRange) {
                        // An OUT at file end may reach ended before the timer.
                        try {
                            native.currentTime = loopRange.start;
                            native.play().catch(function () { loopRange = null; stopNativeLoop(); emit('looperror'); emit('ended'); });
                        } catch (_) { loopRange = null; stopNativeLoop(); emit('looperror'); emit('ended'); }
                        return;
                    }
                    if (name === 'pause' && native.ended && loopRange) { return; }
                    emit(name);
                };
            });
        }
        // A startup measurement is scoped to one request/source. JS clock
        // observation and Worklet acknowledgement are not speaker latency.
        function stopLatency(reason) {
            clearInterval(latencyTimer); latencyTimer = null;
            if (latency && latency.clock == null) { latency.clock = reason; }
            if (latency && latency.dsp === 'pending') { latency.dsp = reason; }
        }
        function measureStart(requestAt, warm, locked, initialized, node, at) {
            stopLatency('cancelled');
            var record = latency = {warm: warm, initialized: initialized, scheduled: Math.max(0, inputTime() - requestAt),
                clock: null, dsp: locked ? 'pending' : 'n/a', request: requestAt};
            var until = inputTime() + 2000;
            latencyTimer = setInterval(function () {
                if (latency !== record || source !== node) { return; }
                var now = inputTime();
                if (record.clock == null && ctx.currentTime > at) { record.clock = Math.max(0, now - requestAt); }
                if (record.clock != null && record.dsp !== 'pending') {
                    clearInterval(latencyTimer); latencyTimer = null;
                } else if (now >= until) { stopLatency('timeout'); }
            }, 16);
        }
        function latencyText(value) { return typeof value === 'number' ? Math.round(value) + 'ms' : value == null ? 'pending' : value; }
        api.latencySummary = function () {
            var ready = standby ? (standby.processor ? 'standby lock' + (standby.initialized ? '' : ' init') : 'standby PCM') : '';
            if (!latency) { return ready || '—'; }
            return (ready ? ready + ' · ' : '') + (latency.warm ? (latency.initialized ? 'warm' : 'warm/init') : 'cold') +
                ' · start ' + latencyText(latency.scheduled) + ' · clock ' + latencyText(latency.clock) +
                ' · DSP ' + latencyText(latency.dsp);
        };
        function pcmTime(at) {
            var now = at == null ? ctx.currentTime : at;
            var position = offset + (source ? Math.max(0, now - anchor) * speed : 0);
            return buffer ? Math.min(buffer.duration, Math.max(0, source ? loopTime(position) : position)) : 0;
        }
        function detach(soft) {
            clearInterval(timer); timer = null;
            stopLatency('cancelled');
            clearRetired();
            if (!source) { return; }
            var node = source, oldProcessor = processor, oldEnvelope = envelope;
            source = processor = envelope = null; node.onended = null;
            if (oldProcessor) { oldProcessor.onprocessorerror = null; }
            function dispose() {
                node.onended = null; node.disconnect();
                disposeLock(oldProcessor);
                if (oldEnvelope) { oldEnvelope.disconnect(); }
            }
            // At most one retiring voice per deck; no second decoded buffer.
            if (soft && oldEnvelope && ctx.state === 'running') {
                // Key Lock buffers about 24 ms of input before output. Hold
                // the outgoing voice until the incoming processor is audible.
                var now = ctx.currentTime, delay = oldProcessor ? 0.024 : 0, end = now + delay + 0.008, timeout;
                try {
                    oldEnvelope.gain.cancelScheduledValues(now);
                    oldEnvelope.gain.setValueAtTime(oldEnvelope.gain.value, now);
                    if (delay) { oldEnvelope.gain.setValueAtTime(oldEnvelope.gain.value, now + delay); }
                    oldEnvelope.gain.linearRampToValueAtTime(0, end);
                    var finish = function (force) {
                        if (retired !== finish) { return; }
                        retired = null; clearTimeout(timeout);
                        if (force) { try { node.stop(); } catch (_) { /* ended */ } }
                        dispose();
                    };
                    retired = finish;
                    node.onended = function () { finish(false); };
                    node.stop(end);
                    // A suspended/interrupted context must not retain a voice.
                    timeout = setTimeout(function () { finish(true); }, 80);
                    return;
                } catch (_) { retired = null; clearTimeout(timeout); node.onended = null; }
            }
            try { node.stop(); } catch (_) { /* already ended */ }
            dispose();
        }
        function disposeVoice(voice) {
            if (!voice) { return; }
            voice.node.onended = null;
            voice.node.disconnect();
            disposeLock(voice.processor);
            voice.envelope.disconnect();
        }
        function clearStandby() {
            var old = standby; standby = null;
            // An unused AudioBufferSourceNode has never been started.
            // Disconnect it without stop(), and let the graph release it.
            disposeVoice(old);
        }
        function buildVoice() {
            var node = ctx.createBufferSource(), voice;
            node.buffer = buffer;
            // One shared AudioBuffer reference; the standby is never started.
            // Each voice has its own envelope so the peer and mixer are untouched.
            var env;
            try { env = new window.GainNode(ctx); }
            catch (_) { env = ctx.createGain(); }
            voice = {node: node, envelope: env, processor: null, initialized: false};
            try {
                env.connect(gain);
                if (useLock && api.lockSupported) {
                    try {
                        var lock = new window.AudioWorkletNode(ctx, keyLockName, {
                            outputChannelCount: [2], parameterData: {speed: speed, armed: 0}
                        });
                        voice.processor = lock;
                        lock.onprocessorerror = function () {
                            if (standby !== voice && source !== node) { return; }
                            node.disconnect(); disposeLock(voice.processor); voice.processor = null;
                            if (source === node) { processor = null; }
                            node.connect(env); useLock = false;
                            if (source === node && latency && latency.dsp === 'pending') { latency.dsp = 'failed'; }
                            if (support.reportError) { support.reportError(Error('AudioWorklet processorerror')); }
                            emit('lockerror');
                        };
                        lock.port.onmessage = function (event) {
                            if (event.data === 'ready') { voice.initialized = true; return; }
                            if (source === node && latency && latency.dsp === 'pending' &&
                                event.data === 'rendered') { latency.dsp = Math.max(0, inputTime() - latency.request); }
                        };
                        lock.connect(env);
                    } catch (err) {
                        disposeLock(voice.processor); voice.processor = null; useLock = false;
                        if (support.reportError) { support.reportError(err); }
                        emit('lockerror');
                    }
                }
                node.connect(voice.processor || env);
                return voice;
            } catch (err) { disposeVoice(voice); throw err; }
        }
        api.prepare = function () {
            if (preparing || mode !== 'pcm' || loading || problem || !buffer || source) { return false; }
            var locked = useLock && api.lockSupported;
            if (standby && !!standby.processor === !!locked) { return true; }
            clearStandby();
            // Preparation failure is non-fatal: the normal gesture path can retry.
            preparing = true;
            try { standby = buildVoice(); return true; }
            catch (_) { return false; }
            finally { preparing = false; }
        };
        function launch(soft, requestAt, syncAt, when) {
            if (!buffer || offset >= buffer.duration) { return; }
            var locked = useLock && api.lockSupported;
            if (standby && !!standby.processor !== !!locked) { clearStandby(); }
            var warm = !!standby, voice = standby || buildVoice();
            standby = null;
            var node = voice.node;
            processor = voice.processor; envelope = voice.envelope;
            anchor = Math.max(ctx.currentTime, when || 0);
            // Account for voice preparation time on the same clock used
            // to snapshot both decks. Never start a voice past the end.
            if (syncAt != null) {
                var advanced = offset + (anchor - syncAt) * speed;
                if (advanced < buffer.duration || loopRange) { offset = loopTime(advanced); }
            }
            try {
                if (soft) {
                    var fadeDelay = processor ? 0.024 : 0;
                    envelope.gain.setValueAtTime(0, anchor);
                    if (fadeDelay) { envelope.gain.setValueAtTime(0, anchor + fadeDelay); }
                    envelope.gain.linearRampToValueAtTime(1, anchor + fadeDelay + 0.008);
                }
                node.playbackRate.setValueAtTime(speed, anchor);
                if (processor) {
                    processor.parameters.get('speed').setValueAtTime(speed, anchor);
                    // The standby processor has not consumed any input. Arm
                    // it before scheduling the source at the same audio time.
                    processor.parameters.get('armed').setValueAtTime(1, anchor);
                }
                node.onended = function () {
                    if (source !== node) { return; }
                    offset = buffer.duration; ended = true; detach(); emit('timeupdate'); emit('ended');
                };
                configureLoop(node);
                node.start(anchor, offset);
                source = node;
            } catch (err) {
                disposeVoice(voice); processor = envelope = null; clearRetired(); throw err;
            }
            if (requestAt != null) { measureStart(requestAt, warm, !!processor, !processor || voice.initialized, node, anchor); }
            timer = setInterval(function () { emit('timeupdate'); }, 200);
        }
        api.play = function (requestAt, cueAt, when) {
            if (loading || problem) { return Promise.reject(Error('Audio not ready')); }
            if (mode !== 'pcm') { return native.play(); }
            if (!buffer) { return Promise.reject(Error('PCM not ready')); }
            if (source) { return Promise.resolve(); }
            // Paused PCM CUE can set its source offset and schedule Play
            // in one command. No intermediate synchronous UI seek redraw.
            if (cueAt != null && isFinite(cueAt)) {
                offset = Math.max(0, Math.min(cueAt, buffer.duration));
                ended = offset >= buffer.duration;
            }
            if (loopRange && (offset < loopRange.start || offset >= loopRange.end)) { offset = loopRange.start; ended = false; }
            if (ended || offset >= buffer.duration) { offset = 0; ended = false; }
            try { launch(false, when ? null : (requestAt == null ? inputTime() : requestAt), null, when); emit('play'); emit('playing'); return Promise.resolve(); }
            catch (err) { return Promise.reject(err); }
        };
        api.pause = function () {
            if (mode !== 'pcm') { stopNativeLoop(); native.pause(); nativeLoopTick(true); return; }
            if (!source) { clearRetired(); return; }
            offset = pcmTime(); detach(); emit('timeupdate'); emit('pause');
        };
        api.setRate = function (value, lock) {
            if (!isFinite(value) || value <= 0) { return; }
            if (mode === 'pcm') {
                if (!source) {
                    useLock = !!lock && api.lockSupported;
                    if (standby && !!standby.processor !== !!useLock) { clearStandby(); }
                }
                if (Math.abs(speed - value) < 1e-7) { return; }
                // Re-anchor before changing the AudioParam. No stop, start, seek,
                // HTMLMediaElement rate change or pitch-correction reconfiguration.
                var now = source ? Math.max(anchor, ctx.currentTime) : ctx.currentTime, position = pcmTime(now);
                if (source) { source.playbackRate.setValueAtTime(value, now); }
                if (processor) { processor.parameters.get('speed').setValueAtTime(value, now); }
                offset = position; anchor = now; speed = value; rateWrites++;
                return;
            }
            // A Bend must not reconfigure the native pitch correction. BPM edits,
            // layout changes and unchanged faders must not write playbackRate either.
            if (lockProp && native[lockProp] !== !!lock) { native[lockProp] = !!lock; lockWrites++; }
            if (Math.abs(native.playbackRate - value) >= 1e-7) { native.playbackRate = value; rateWrites++; }
        };
        function releaseJob(old) {
            pcmUsed -= old.bytes || 0;
            old.bytes = 0;
        }
        function reserve(local, bytes) {
            var next = pcmUsed - (local.bytes || 0) + bytes;
            if (!(bytes > 0) || next > pcmLimit) {
                throw Error('PCM total exceeds 192 MiB. Try Eco or Stream.');
            }
            pcmUsed = next;
            local.bytes = bytes;
        }
        function clear() {
            var old = job; job = null;
            if (old) {
                old.cancelled = true; old.controller.abort();
                if (old.done) { releaseJob(old); }
            }
            loading = true; url = ''; useLock = false; loopRange = null; stopNativeLoop(); detach(); clearStandby(); latency = null; buffer = null;
            native.pause(); native.removeAttribute('src'); native.load();
            if (objectUrl) { URL.revokeObjectURL(objectUrl); objectUrl = null; }
            localBlob = null; nativeExpected = 0; nativeRetried = nativePlayed = false;
            offset = anchor = 0; speed = 1; ended = false; problem = null;
        }
        api.loadTrack = function (href, selected, seconds, progress) {
            clear(); url = href;
            var pcmRateHz = selected === 'pcm-hq' ? 44100 : 24000;
            if (selected === 'pcm-hq') { selected = 'pcm'; }
            mode = selected = selected === 'pcm' || selected === 'local' ? selected : 'stream';
            rateWrites = lockWrites = 0;
            if (mode === 'stream') {
                native.crossOrigin = 'anonymous'; native.preload = 'metadata'; loading = false; native.src = url; native.load(); return;
            }
            var local = job = {controller: new AbortController(), progress: progress, cancelled: false, done: false};
            function valid() { return !local.cancelled && job === local; }
            function fail(err) {
                if (!valid()) { return; }
                local.controller.abort();
                loading = false;
                var known = ['Full stream unavailable','File exceeds 40 MiB','Streaming fetch unavailable',
                    'PCM requires known duration','PCM total exceeds 192 MiB. Try Eco or Stream.','Incomplete stream',
                    'PCM exceeds stereo / 192 MiB limit','Preload timed out'];
                problem = known.indexOf(err && err.message) >= 0 ? err.message : 'Preload / decode failed';
                if (objectUrl) { URL.revokeObjectURL(objectUrl); objectUrl = null; }
                emit('error');
            }
            progress('Preload queued…');
            function run() {
                if (!valid()) { return; }
                if (selected === 'pcm') {
                    if (!(seconds > 0) || !isFinite(seconds)) { throw Error('PCM requires known duration'); }
                    reserve(local, Math.ceil(seconds * pcmRateHz) * 8);
                }
                var timedOut = false, timeout = setTimeout(function () { timedOut = true; local.controller.abort(); }, 120000);
                progress('Preloading full track…');
                return fetch(href, {signal: local.controller.signal, cache: 'no-store', referrerPolicy: 'no-referrer'})
                    .then(function (r) { return localBytes(r, local); })
                    .then(function (blob) {
                        clearTimeout(timeout);
                        if (!valid()) { return; }
                        if (timedOut) { throw Error('Preload timed out'); }
                        if (selected === 'local') {
                            localBlob = blob; nativeExpected = Number(seconds) || 0;
                            objectUrl = URL.createObjectURL(localBlob);
                            // Fetch already enforced CORS. The locally owned
                            // blob URL does not need a cross-origin request.
                            native.crossOrigin = null;
                            loading = false; native.preload = 'auto'; native.src = objectUrl; native.load();
                            // The complete Blob is ready even if the browser
                            // defers media metadata until a Play gesture.
                            // Enable Play; seekState still requires metadata.
                            emit('ready'); return;
                        }
                        progress('Decoding PCM…');
                        return blob.arrayBuffer().then(function (bytes) {
                            if (!valid()) { return; }
                            var offline = new OfflineAudioContext(2, 1, pcmRateHz);
                            return offline.decodeAudioData(bytes);
                        }).then(function (decoded) {
                            if (!valid()) { return; }
                            if (!decoded || decoded.numberOfChannels > 2 || decoded.length * decoded.numberOfChannels * 4 > pcmLimit) {
                                throw Error('PCM exceeds stereo / 192 MiB limit');
                            }
                            if (Math.abs(seconds - decoded.duration) > Math.max(2, seconds * 0.02)) { throw Error('Incomplete stream'); }
                            reserve(local, decoded.length * decoded.numberOfChannels * 4);
                            buffer = decoded; loading = false; emit('loadedmetadata'); emit('durationchange');
                        });
                    }, function (err) {
                        clearTimeout(timeout); throw timedOut ? Error('Preload timed out') : err;
                    });
            }
            // Serialise the extra downloads / decodes; an aborted decode may
            // still finish in the browser, so do not overlap it with the next job.
            localTail = localTail.then(run).catch(fail).then(function () {
                local.done = true;
                if (!valid() || !buffer || selected !== 'pcm') { releaseJob(local); }
            }, function () { local.done = true; releaseJob(local); });
        };
        api.destroy = function () { clear(); media.disconnect(); };
        function property(name, get, set) { Object.defineProperty(api, name, {get: get, set: set}); }
        property('src', function () { return url; });
        property('analysisSrc', function () { return buffer || objectUrl || url; });
        property('pcmInfo', function () {
            return buffer ? (buffer.sampleRate / 1000) + ' kHz · ' + Math.ceil(job.bytes / 1048576) + ' MiB' : '';
        });
        property('mode', function () { return mode; });
        property('loading', function () { return loading; });
        property('problem', function () { return problem; });
        property('lockSupported', function () { return mode === 'pcm' ? !!(support && support.ready) : !!lockProp; });
        property('rateWrites', function () { return rateWrites; });
        property('lockWrites', function () { return lockWrites; });
        property('error', function () { return problem || (mode !== 'pcm' && !loading && native.error); });
        property('duration', function () { return loading ? NaN : mode === 'pcm' ? (buffer ? buffer.duration : NaN) : native.duration; });
        property('readyState', function () { return loading ? 0 : mode === 'pcm' ? (buffer ? 4 : 0) : native.readyState; });
        property('paused', function () { return loading || (mode === 'pcm' ? !source : native.paused); });
        property('ended', function () { return !loading && (mode === 'pcm' ? ended : native.ended); });
        property('seeking', function () { return mode !== 'pcm' && native.seeking; });
        property('playbackRate', function () { return mode === 'pcm' ? speed : native.playbackRate; });
        property('buffered', function () {
            return mode === 'pcm' ? {length: buffer ? 1 : 0, start: function () { return 0; },
                end: function () { return buffer.duration; }} : native.buffered;
        });
        // PCM loops are native AudioBufferSourceNode loops: no per-cycle JS
        // timer, seek, allocation, restart or Worklet reset. The deck clock
        // wraps using the same sample-aligned IN/OUT boundaries.
        api.setLoop = function (range) {
            var now = ctx.currentTime, position = mode === 'pcm' ? pcmTime(now) : native.currentTime;
            if (!range) {
                loopRange = null; stopNativeLoop();
                if (mode === 'pcm') { offset = position; anchor = now; if (source) { configureLoop(source); } }
                return true;
            }
            var end = api.duration, start = range.start, out = range.end;
            if (loading || !isFinite(end) || !isFinite(start) || !isFinite(out) ||
                start < 0 || out > end + 1e-9 || out - start < (mode === 'pcm' ? 0.015 : 1) - 1e-9) { return false; }
            if (mode === 'pcm') {
                start = Math.round(start * buffer.sampleRate) / buffer.sampleRate;
                out = Math.min(end, Math.round(out * buffer.sampleRate) / buffer.sampleRate);
            }
            loopRange = {start: start, end: out}; loopMisses = 0;
            if (position < start || position >= out) { api.seekTo(start, true); }
            else if (mode === 'pcm') {
                offset = position; anchor = now;
                if (source) { configureLoop(source); }
            }
            if (mode !== 'pcm') { startNativeLoop(); }
            return true;
        };
        property('loopRange', function () { return loopRange && {start: loopRange.start, end: loopRange.end}; });
        property('progressTime', function () { return mode === 'pcm' && loopRange && source ? ctx.currentTime : api.currentTime; });
        api.timeAt = function (at) { return mode === 'pcm' ? pcmTime(at) : native.currentTime; };
        api.seekTo = function (value, gentle, syncAt) {
            if (!isFinite(value) || loading) { return; }
            if (mode !== 'pcm') { native.currentTime = value; return; }
            if (!buffer) { return; }
            var wasPlaying = !!source;
            var target = Math.max(0, Math.min(value, buffer.duration));
            var soft = !!(gentle && wasPlaying && target < buffer.duration && ctx.state === 'running');
            detach(soft); offset = target; ended = offset >= buffer.duration;
            emit('seeking');
            if (wasPlaying && !ended) { launch(soft, null, syncAt); }
            emit('seeked'); emit('timeupdate');
            if (wasPlaying && ended) { emit('ended'); }
        };
        property('currentTime', function () { return mode === 'pcm' ? pcmTime() : native.currentTime; }, function (value) {
            api.seekTo(value, false);
        });
        return api;
    }

    // Use a separate wall clock, even in Controls. A long JS callback gap is
    // not proof of an audio stall; count only observed lack of media progress.
    function playbackProbe() {
        var last, since, count = 0, max = 0, counted = false;
        function resetSample() { last = since = null; counted = false; }
        return {reset: function () { count = max = 0; resetSample(); }, interrupt: resetSample,
            sample: function (t, mediaTime, running) {
                if (!running || !isFinite(mediaTime)) { resetSample(); return; }
                if (last == null || Math.abs(mediaTime - last) >= 0.005) {
                    last = mediaTime; since = t; counted = false; return;
                }
                var gap = t - since;
                if (gap >= 350) {
                    if (!counted) { count++; counted = true; }
                    max = Math.max(max, gap);
                }
            }, summary: function () { return 'stall ' + count + '/' + Math.round(max) + 'ms'; }};
    }

    // Cache in source-time coordinates. Changes to pitch and zoom only
    // change the destination rectangle, never the envelope or audio clock.
    function scopePainter(host, index, audio, smooth, clock) {
        var canvas = host.querySelector('canvas'), pen = canvas.getContext('2d');
        var note = host.querySelector('.mx-note'), samples, last, rate, zoom;
        var size = 512, tiles = [], height = 164;
        function tile(number) {
            var slot = number % 6, item = tiles[slot];
            if (!item) {
                var image = document.createElement('canvas');
                image.width = size; image.height = height;
                item = tiles[slot] = {image: image, ctx: image.getContext('2d')};
                var gradient = item.ctx.createLinearGradient(0, 0, 0, height);
                gradient.addColorStop(0, index ? '#ff914d' : '#16b4ca');
                gradient.addColorStop(0.5, index ? '#ffe5b7' : '#aafaff');
                gradient.addColorStop(1, index ? '#ff914d' : '#16b4ca');
                item.ctx.fillStyle = gradient;
            }
            if (item.number !== number) {
                item.number = number;
                item.ctx.clearRect(0, 0, size, height);
                var offset = number * size;
                for (var x = 0; x < size && offset + x < samples.length; x++) {
                    var h = Math.max(1, Math.round(samples[offset + x] * (height - 8) / 255));
                    item.ctx.fillRect(x, Math.floor((height - h) / 2), 1, h);
                }
            }
            return item.image;
        }
        var motion, baseWidth, wide = false;
        function cancel() {
            if (motion) { motion.cancel(); motion = null; }
        }
        function paint(marks, span, forced, target) {
            var now = target == null ? audio.currentTime || 0 : target, data = marks && marks.analysis;
            var source = data && (data.detail || data.peaks);
            if (source !== samples) {
                samples = source;
                tiles.forEach(function (t) { t.number = -1; });
                forced = true;
            }
            // Prepaint another half-window. Let the browser move the layer
            // between audio-clock checks, including short main-thread gaps.
            var moving = !!(target == null && wide && samples && !audio.paused && !audio.ended &&
                !paint.loopActive && !audio.seeking && audio.readyState >= 3 && !document.hidden && !paint.waiting &&
                !(clock && audio.mode === 'pcm' && clock.held()));
            if (!forced && zoom === span && rate === audio.playbackRate) {
                if (moving && motion) {
                    var elapsed = (now - last) / rate;
                    if (elapsed >= 0 && elapsed < span * 0.35 &&
                        Math.abs(elapsed - motion.currentTime / 1000) < 0.055) { return; }
                } else if (!moving && !motion && now === last) { return; }
            }
            cancel();
            last = now; zoom = span; rate = audio.playbackRate;
            var message = !data ? (marks ? 'Analysis · Controls' : 'Load a track') :
                data.detail ? '' : 'Rescan for detail';
            if (note.textContent !== message) { note.textContent = message; }
            var w = canvas.width, h = canvas.height;
            pen.clearRect(0, 0, w, h);
            if (!samples || !samples.length || !data.seconds) { return; }
            var start = now - span * rate / 2, hz = samples.length / data.seconds;
            var scale = (baseWidth || w) / (span * rate), px = scale / hz;
            var first = Math.max(0, Math.floor(start * hz / size));
            var end = Math.min(samples.length, (start + w / scale) * hz);
            // Adjacent tiles share rounded edges, avoiding translucent seams.
            for (var n = first; n * size < end; n++) {
                var left = Math.round((n * size - start * hz) * px);
                var right = Math.round(((n + 1) * size - start * hz) * px);
                pen.drawImage(tile(n), left, 0, right - left, h);
            }
            if (paint.loopRange) {
                var from = (paint.loopRange.start - start) * scale, to = (paint.loopRange.end - start) * scale;
                pen.fillStyle = paint.loopActive ? 'rgba(48,220,148,.25)' : 'rgba(48,220,148,.10)';
                pen.fillRect(from, 0, to - from, h);
                pen.fillStyle = '#45e19b'; pen.fillRect(from, 0, 2, h); pen.fillRect(to, 0, 2, h);
            }
            // Stable, source-time grid; use CSS-pixel spacing across DPR
            // and zoom changes. Bar lines and beats have distinct weights.
            if (marks && marks.grid && marks.gridVisible !== false && window.JamstashBeatGrid) {
                var deviceScale = (baseWidth || w) / (host.clientWidth || baseWidth || w);
                window.JamstashBeatGrid.visible(marks.grid, Math.max(0, start),
                    Math.min(data.seconds, start + w / scale),
                    (Math.min(data.seconds, start + w / scale) - Math.max(0, start)) * scale / deviceScale,
                    7, false, function (time, ordinal, first) {
                        var x = Math.round((time - start) * scale);
                        pen.fillStyle = first ? 'rgba(255,117,103,.9)' : 'rgba(224,240,250,.48)';
                        pen.fillRect(x, first ? 0 : h * 0.12, Math.max(1, Math.round(deviceScale)),
                            first ? h : h * 0.76);
                        if (first) { pen.fillRect(x, 0, Math.max(2, Math.round(3 * deviceScale)), h * 0.17); }
                    });
            }
            pen.fillStyle = '#ffe179';
            function line(time) {
                if (time != null) { pen.fillRect((time - start) * scale, 0, 2, h); }
            }
            line(marks.cue);
            marks.hot.forEach(line);
            if (moving) {
                motion = canvas.animate([
                    {transform: 'translate3d(0,0,0)'},
                    {transform: 'translate3d(-33.333333%,0,0)'}
                ], {duration: span * 500, easing: 'linear', fill: 'forwards'});
            }
        }
        paint.cancel = cancel;
        paint.size = function (width, heightPx) {
            cancel();
            wide = !!(smooth && smooth.checked && canvas.animate);
            baseWidth = width;
            var actual = wide ? Math.round(width * 1.5) : width;
            canvas.style.width = wide ? '150%' : '100%';
            if (canvas.width !== actual) { canvas.width = actual; }
            if (canvas.height !== heightPx) { canvas.height = heightPx; }
            last = null;
        };
        return paint;
    }

    // One wall-clock scheduler for both decks. Sample even skipped rAF
    // callbacks so Auto can recover when the display cadence improves.
    function frameClock(draw, report) {
        var id = null, mode = 'auto', target = 60, slow = 0, fast = 0;
        var start, next, previous, callbacks, count, cost, gaps, longest = 0;
        function reset(t) {
            start = t; previous = t; next = t;
            callbacks = count = cost = gaps = 0;
        }
        function tick(t) {
            id = null;
            if (document.hidden) { start = null; return; }
            if (start == null) { reset(t); }
            if (t - previous > 50) { gaps++; }
            longest = Math.max(longest, t - previous);
            previous = t; callbacks++;
            if (t >= next - 1) {
                var before = performance.now();
                if (!draw()) { start = null; return; }
                cost += performance.now() - before;
                count++;
                var interval = 1000 / target;
                next += interval;
                if (next <= t) { next = t + interval; }
            }
            var elapsed = t - start;
            if (elapsed >= 1000 && count) {
                var mean = cost / count, fps = callbacks * 1000 / elapsed;
                report(count * 1000 / elapsed, mean, gaps, target, longest);
                if (mode === 'auto') {
                    slow = fps < 48 || mean > 10 ? slow + 1 : 0;
                    fast = fps >= 55 && mean < 6 ? fast + 1 : 0;
                    if (slow >= 2) { target = 30; }
                    if (fast >= 5) { target = 60; }
                }
                var due = next;
                reset(t); next = due;
            }
            wake();
        }
        function wake() {
            if (id == null && !document.hidden && window.requestAnimationFrame) {
                id = window.requestAnimationFrame(tick);
            }
        }
        function stop() {
            if (id != null) { window.cancelAnimationFrame(id); }
            id = start = null;
            slow = fast = 0;
        }
        return {wake: wake, stop: stop, select: function (value) {
            stop(); longest = 0; mode = value; target = value === '30' ? 30 : 60; wake();
        }};
    }

    // One clock per mixer. A source can be scheduled and state can read
    // "running" even while the audio hardware clock is stationary.
    function pcmClock(ctx, notify) {
        var last, since, samples, tried, busy = false, held = false, attempts = 0;
        var closed = false, timer, primed = false, warm;
        function silence() {
            if (warm) { warm.disconnect(); warm = null; }
        }
        function resume() {
            if (closed || ctx.state === 'closed') { return; }
            // iOS may leave resume pending until the next gesture. Verify
            // progress independently, never treat promise resolution as audio.
            try { ctx.resume().catch(function () {}); } catch (_) { /* retry on tap */ }
        }
        function prime() {
            if (primed) { return; }
            primed = true;
            try {
                warm = ctx.createBufferSource();
                warm.buffer = ctx.createBuffer(1, 128, ctx.sampleRate);
                warm.connect(ctx.destination);
                warm.onended = silence;
                warm.start();
            } catch (_) { silence(); }
        }
        function reset() {
            last = null; held = false; tried = false; samples = 0;
            notify(false);
        }
        function check(t) {
            last = ctx.currentTime; since = t; samples = 0; held = true;
        }
        function recover(t) {
            if (closed || busy || last == null || ctx.state === 'closed') { return; }
            if (ctx.currentTime !== last) { sample(t); return; }
            var cycle = ++attempts;
            tried = true; busy = true;
            notify(false);
            function restart() {
                if (!busy || closed || cycle !== attempts) { return; }
                clearTimeout(timer); busy = false;
                resume();
            }
            if (ctx.state !== 'running') { restart(); return; }
            // Bound even a hung suspend. Do not replace the context, buffers
            // or scheduled sources. Both decks keep their existing anchors.
            timer = setTimeout(restart, 700);
            try { ctx.suspend().then(restart, restart); } catch (_) { restart(); }
        }
        function sample(t) {
            if (closed) { return; }
            if (last == null) { check(t); return; }
            if (ctx.currentTime !== last) {
                if (held) { notify(false); }
                check(t); held = false; tried = false;
                return;
            }
            samples++;
            if (t - since >= 150) { held = true; }
            if (samples < 4 || t - since < 800 || busy) { return; }
            if (!tried) { recover(t); }
            else { notify(true); }
        }
        return {
            warmUp: function () { resume(); prime(); },
            start: function (t) {
                if (last == null) { check(t); }
                resume(); prime();
            },
            sample: sample, reset: reset, recover: recover,
            held: function () { return held; },
            summary: function () {
                return ctx.currentTime.toFixed(2) + 's' + (held ? ' held' : '') + ' · retries ' + attempts;
            },
            close: function () { closed = true; clearTimeout(timer); silence(); }
        };
    }

    // Keep the same graph for PCM, native playback, seeks and source changes.
    // The neutral filter runs through a unity dry path. The two wet paths
    // never change filter type while audible.
    function channelStrip(ctx, output) {
        var nodes = [];
        function gain(value) {
            var node = ctx.createGain();
            node.gain.value = value; nodes.push(node);
            return node;
        }
        function filter(type, hz) {
            var node = ctx.createBiquadFilter();
            node.type = type; node.frequency.value = hz;
            if (type === 'peaking') { node.Q.value = 0.8; }
            if (type === 'lowpass' || type === 'highpass') { node.Q.value = -3; }
            nodes.push(node);
            return node;
        }
        var input = gain(1), sum = gain(1);
        var low = filter('lowshelf', 250), mid = filter('peaking', 1000), high = filter('highshelf', 4000);
        var top = Math.min(20000, ctx.sampleRate * 0.47);
        var lp = filter('lowpass', top), hp = filter('highpass', 20);
        var dry = gain(1), left = gain(0), right = gain(0);
        input.connect(low); low.connect(mid); mid.connect(high);
        high.connect(dry); dry.connect(sum);
        high.connect(lp); lp.connect(left); left.connect(sum);
        high.connect(hp); hp.connect(right); right.connect(sum);
        // Keep the neutral path phase-transparent. Build the isolator on first use.
        var bypass = gain(1), post = gain(1), gates, killed = {Low:false, Mid:false, High:false};
        sum.connect(bypass); bypass.connect(post); post.connect(output);
        function isolator() {
            // Linkwitz-Riley 4th order. Web Audio LP/HP Q is in dB.
            function split(source, type, hz) {
                for (var i = 0; i < 2; i++) {
                    var stage = filter(type, hz);
                    stage.Q.value = -10 * Math.log10(2);
                    source.connect(stage); source = stage;
                }
                return source;
            }
            var upper = split(sum, 'highpass', 250);
            // Match the phase of the second crossover on the low branch.
            var align = filter('allpass', 4000);
            align.Q.value = Math.SQRT1_2;
            split(sum, 'lowpass', 250).connect(align);
            gates = {Low: gain(0), Mid: gain(0), High: gain(0)};
            align.connect(gates.Low);
            split(upper, 'lowpass', 4000).connect(gates.Mid);
            split(upper, 'highpass', 4000).connect(gates.High);
            Object.keys(gates).forEach(function (key) { gates[key].connect(post); });
        }
        function kill(name, on) {
            if (!gates) { isolator(); }
            killed[name] = on;
            var active = killed.Low || killed.Mid || killed.High;
            var at = ctx.currentTime;
            function fade(node, audible) {
                node.gain.setTargetAtTime(audible ? 1 : 0, at, 0.005);
            }
            fade(bypass, !active);
            Object.keys(gates).forEach(function (key) { fade(gates[key], active && !killed[key]); });
        }
        var bands = {Low: low, Mid: mid, High: high};
        function set(name, value) {
            var at = ctx.currentTime;
            function smooth(param, target) {
                param.cancelScheduledValues(at);
                param.setTargetAtTime(target, at, 0.008);
            }
            if (name === 'Gain') { smooth(input.gain, Math.pow(10, value / 20)); }
            else if (name === 'Filter') {
                var amount = Math.abs(value) / 100, wet = Math.min(1, amount * 10);
                smooth(lp.frequency, top * Math.pow(80 / top, Math.max(0, -value / 100)));
                smooth(hp.frequency, 20 * Math.pow(Math.min(8000, top) / 20, Math.max(0, value / 100)));
                smooth(dry.gain, 1 - wet);
                smooth(left.gain, value < 0 ? wet : 0);
                smooth(right.gain, value > 0 ? wet : 0);
            } else { smooth(bands[name].gain, value); }
        }
        return {input: input, preFader: post, kill: kill, set: set, destroy: function () {
            nodes.forEach(function (node) { node.disconnect(); });
        }};
    }

    // Sample both channels independently so out-of-phase stereo cannot
    // disappear from the meter. These taps never feed the audio output.
    function levelMeter(ctx, source, label) {
        var bar = document.createElement('span'), split = ctx.createChannelSplitter(2);
        bar.className = 'dj-vu';
        bar.setAttribute('role', 'meter');
        bar.setAttribute('aria-label', label + ' RMS in dBFS');
        bar.setAttribute('aria-valuemin', '-48'); bar.setAttribute('aria-valuemax', '0');
        bar.setAttribute('aria-valuenow', '-48');
        var samples = new Float32Array(2048), rms = 0, clipUntil = 0, previous = -49;
        source.connect(split);
        var channels = [0,1].map(function (index) {
            var tap = ctx.createAnalyser();
            tap.fftSize = samples.length; split.connect(tap, index);
            return tap;
        });
        function update(now, audible) {
            var energy = 0, peak = 0;
            if (audible) {
                for (var c = 0; c < channels.length; c++) {
                    channels[c].getFloatTimeDomainData(samples);
                    var sum = 0;
                    for (var i = 0; i < samples.length; i++) {
                        var v = samples[i];
                        sum += v * v;
                        peak = Math.max(peak, Math.abs(v));
                    }
                    energy = Math.max(energy, sum / samples.length);
                }
            }
            rms = audible ? Math.max(Math.sqrt(energy), rms * 0.85) : 0;
            if (peak >= 1) { clipUntil = now + 700; }
            bar.classList.toggle('dj-over', audible && now < clipUntil);
            var db = Math.max(-48, Math.min(0, Math.round(20 * Math.log10(rms || 1e-6))));
            if (db !== previous) {
                bar.style.setProperty('--silent', -db * 100 / 48 + '%');
                bar.setAttribute('aria-valuenow', db);
                bar.title = label + ' · ' + (db === -48 ? '≤ ' : '') + db + ' dBFS';
                previous = db;
            }
        }
        return {bar: bar, update: update, destroy: function () {
            source.disconnect(split); split.disconnect();
        }};
    }

    // Native range inputs retain keyboard and assistive technology support.
    // Pointer motion is relative, so touching a knob never jumps to a value.
    function equalizer(host, side, strip, releases, mixerButton) {
        var group = document.createElement('div');
        group.className = 'dj-eq';
        group.setAttribute('role', 'group');
        group.setAttribute('aria-label', 'Deck ' + side + ' mixer');
        ['Filter','Gain','High','Mid','Low'].forEach(function (name) {
            var row = document.createElement('div'), dial = document.createElement('div');
            var slider = document.createElement('input'), reset = document.createElement('button');
            var filter = name === 'Filter', label = 'Deck ' + side + ' ' + name;
            row.className = 'dj-eq-row band-' + name.toLowerCase();
            dial.className = 'dj-knob';
            slider.type = 'range'; slider.className = 'dj-eq-' + name.toLowerCase();
            slider.min = filter ? -100 : name === 'Gain' ? -18 : -24;
            slider.max = filter ? 100 : 12; slider.step = filter ? 1 : 0.5; slider.value = 0;
            slider.setAttribute('aria-label', label);
            slider.setAttribute('aria-orientation', 'vertical');
            reset.type = 'button'; reset.title = 'Reset ' + label;
            reset.setAttribute('aria-label', reset.title);
            function refresh() {
                var n = Number(slider.value);
                var text = filter ? (n ? (n < 0 ? 'L' : 'H') + Math.abs(n) : 'Off') : (n > 0 ? '+' : '') + n;
                reset.textContent = name + ' ' + text;
                row.classList.toggle('dj-adjusted', n !== 0);
                dial.style.setProperty('--angle', (n * 135 / Math.abs(n < 0 ? slider.min : slider.max)) + 'deg');
                slider.setAttribute('aria-valuetext', filter ? (n ? (n < 0 ? 'Low-pass ' : 'High-pass ') +
                    Math.abs(n) + '%' : 'Off') : text + ' dB');
            }
            var pointer = null, startY, initial;
            function end(e) {
                if (!e || e.pointerId === pointer) { pointer = null; }
            }
            dial.onpointerdown = function (e) {
                if (pointer !== null || e.button !== 0) { return; }
                e.preventDefault();
                dial.setPointerCapture(e.pointerId);
                pointer = e.pointerId; startY = e.clientY; initial = Number(slider.value);
                slider.focus({preventScroll: true});
            };
            dial.onpointermove = function (e) {
                if (pointer !== e.pointerId) { return; }
                var before = slider.value;
                slider.value = initial + (startY - e.clientY) * (filter ? 1 : 0.25);
                if (slider.value !== before) { slider.oninput(); }
            };
            dial.onpointerup = dial.onpointercancel = dial.onlostpointercapture = end;
            releases.push(function () { end(); });
            slider.oninput = function () { strip.set(name, Number(slider.value)); refresh(); };
            reset.onclick = function () { end(); slider.value = 0; slider.oninput(); };
            refresh();
            dial.appendChild(slider); row.appendChild(dial); row.appendChild(reset);
            group.appendChild(row);
        });
        var switches = document.createElement('div');
        switches.className = 'dj-kills';
        switches.setAttribute('role', 'group');
        switches.setAttribute('aria-label', 'Deck ' + side + ' isolator');
        ['Low','Mid','High'].forEach(function (name, i) {
            var button = document.createElement('button');
            button.type = 'button';
            button.textContent = ['LO','MID','HI'][i];
            button.title = 'Kill Deck ' + side + ' ' + name;
            button.setAttribute('aria-label', button.title);
            button.setAttribute('aria-pressed', 'false');
            button.onclick = function () {
                var on = button.getAttribute('aria-pressed') !== 'true';
                strip.kill(name, on);
                button.setAttribute('aria-pressed', String(on));
                mixerButton.classList.toggle('dj-kill-active',
                    !!host.closest('.mx-stage').querySelector('.dj-kills [aria-pressed="true"]'));
            };
            switches.appendChild(button);
        });
        group.appendChild(switches);
        host.appendChild(group);
        return group;
    }

    function mixer(dialog, player, settings, ctx, tr) {
        function translatedIcon(button, name, label, caption) {
            iconState(button, name, tr(label), tr(caption));
        }
        var master = ctx.createGain(), decks = [], releases = [], closed = false;
        var faders = [ctx.createGain(), ctx.createGain()];
        master.connect(ctx.destination);
        dialog.innerHTML = '<header><b>Jamstash / DJ 0.2.18-r3</b>' +
            '<button class="mx-sync-mode" aria-label="Beat Sync" aria-pressed="false" title="Cycle Tempo / Beat / Bar Sync">Tempo</button>' +
            '<select class="mx-sync-master" aria-label="Beat Sync master deck"><option value="auto">Auto</option>' +
            '<option value="A">M A</option><option value="B">M B</option></select>' +
            '<span class="mx-phase" role="meter" aria-label="Follower phase in beats" aria-valuemin="-0.5" aria-valuemax="0.5" hidden></span>' +
            '<button class="mx-recover" hidden>Retry audio</button><button class="mx-zoom" title="Change waveform time span">8 s</button>' +
            '<select class="mx-panel" aria-label="Mix operation panel"><option value="jump">Jump</option><option value="hot">Pads</option><option value="loop">Loop</option><option value="loop-edit">Loop edit</option><option value="sync">Sync</option></select>' +
            iconButton('mx-mixer', 'sliders', 'Switch to Mixer', 'Mixer') +
            iconButton('mx-mode', 'record-vinyl', 'Switch to Mix', 'Mix') +
            iconButton('mx-exit', 'xmark', 'Exit DJ', 'Exit DJ') + '</header>' +
            '<div class="mx-stage" hidden>' + performanceDeck('A') + performanceDeck('B') +
            '<div class="mx-cross"><span>A</span><span>B</span></div>' +
            '<div class="mx-tools"><div class="mx-tools-a" role="group" aria-label="Deck A mixer"><strong>A</strong></div>' +
            '<div class="mx-monitor"></div><div class="mx-tools-b" role="group" aria-label="Deck B mixer"><strong>B</strong></div></div></div>' +
            '<aside role="status"></aside>' +
            '<div class="mx-options"><label>Wave FPS <select class="mx-limit">' +
            '<option value="auto">Auto</option><option>60</option><option>30</option></select></label>' +
            '<label><input type="checkbox" class="mx-smooth" checked> Smooth scroll</label>' +
            '<label class="dj-monitor-label" title="Performance monitor"><input type="checkbox" class="mx-stats" aria-label="Performance monitor">' +
            iconSvg('chart-line') + '<span class="dj-label-text">Monitor</span></label>' +
            '<label><input type="checkbox" class="mx-defer"> Defer new scans during playback</label></div>' +
            '<div class="mx-keylock-panel"><span class="mx-keylock-state" role="status">Key Lock: Checking</span>' +
            '<button class="mx-keylock-retry" disabled>Retry Key Lock</button>' +
            '<small class="mx-keylock-details"></small></div>' +
            '<div class="mx-diagnostics" hidden><span class="mx-summary"></span>' +
            '<span class="mx-stat-lock"></span>' +
            '<span class="mx-stat-a"></span><span class="mx-stat-b"></span></div><main>' + deckHTML('A') + deckHTML('B') +
            '</main><footer><label>A <input aria-label="Crossfader" class="cross" type="range" value="50"> B</label>' +
            '<label>Master <input type="range" class="master" value="70"></label></footer>';
        // Only the fixed controls exist here. Queue metadata is populated later.
        if (settings.Language === 'ja') {
            var walker = document.createTreeWalker(dialog, 4), node;
            while ((node = walker.nextNode())) {
                var key = node.nodeValue.trim();
                if (key && tr(key) !== key) { node.nodeValue = node.nodeValue.replace(key, tr(key)); }
            }
            dialog.querySelectorAll('[title], [aria-label]').forEach(function (control) {
                ['title', 'aria-label'].forEach(function (attr) {
                    if (control.hasAttribute(attr)) { control.setAttribute(attr, tr(control.getAttribute(attr))); }
                });
            });
        }
        var cross = dialog.querySelector('.cross'), volume = dialog.querySelector('.master');
        var stage = dialog.querySelector('.mx-stage'), mode = dialog.querySelector('.mx-mode'), panel = dialog.querySelector('.mx-panel');
        var mixerButton = dialog.querySelector('.mx-mixer'), mixing = false;
        stage.dataset.panel = panel.value;
        panel.onchange = function () { stage.dataset.panel = panel.value; };
        var zoom = dialog.querySelector('.mx-zoom'), span = 8, active = false;
        var syncMode = dialog.querySelector('.mx-sync-mode'), masterSelect = dialog.querySelector('.mx-sync-master');
        var meter = dialog.querySelector('.mx-phase'), beatMode = false, barMode = false, autoMaster = -1, followerIndex = -1;
        function unlock() {
            var old = followerIndex;
            followerIndex = -1;
            if (old >= 0) { decks[old].releaseLock(); }
        }
        function cancelStarts() {
            decks.forEach(function (d) { d.cancelStart(); });
        }
        function follow() {
            if (followerIndex < 0 || closed) { return; }
            var m = masterIndex();
            if (m < 0 || !decks[m].running() || !decks[1-m].running()) { unlock(); return; }
            if (m === followerIndex) {
                unlock();
                followerIndex = 1-m;
            }
            decks[followerIndex].follow(decks[m], ctx.currentTime);
        }
        function masterIndex() {
            if (autoMaster < 0 || !decks[autoMaster].running()) {
                autoMaster = decks[0].running() ? 0 : decks[1].running() ? 1 : -1;
            }
            return masterSelect.value === 'auto' ? autoMaster : Number(masterSelect.value === 'B');
        }
        function syncDisplay() {
            if (closed || decks.length !== 2) { return; }
            var m = masterIndex(), side = m < 0 ? '–' : 'AB'[m];
            var label = 'Auto ' + (autoMaster < 0 ? '–' : 'AB'[autoMaster]);
            if (masterSelect.options[0].text !== label) { masterSelect.options[0].text = label; }
            if (!beatMode) { return; }
            var at = ctx.currentTime;
            var a = m < 0 ? null : decks[m].snapshot(at), b = m < 0 ? null : decks[1 - m].snapshot(at);
            var diff = a && b && window.JamstashBeatGrid.phase(a, b, barMode);
            var ms = diff ? Math.round(diff.ms) : 0;
            var value = diff ? 'BA'[m] + ' ' + (ms > 0 ? '+' : '') + ms + 'ms' : '—';
            if (meter.textContent === value && meter.dataset.master === side) { return; }
            meter.dataset.master = side;
            meter.textContent = value;
            meter.title = 'Master ' + side + (diff ? ' · ' + value + ' (+ ahead / − behind)' : ' · Play both decks with grids');
            meter.setAttribute('aria-valuetext', meter.title);
            meter.setAttribute('aria-valuenow', diff ? diff.beats.toFixed(4) : '0');
            meter.setAttribute('aria-disabled', String(!diff));
            var unit = barMode && a ? a.grid.beatsPerBar : 1;
            meter.setAttribute('aria-valuemin', -unit / 2);
            meter.setAttribute('aria-valuemax', unit / 2);
            meter.style.setProperty('--phase', ((diff ? diff.beats / unit : 0) + 0.5) * 100 + '%');
        }
        syncMode.onclick = function () {
            unlock(); cancelStarts();
            var nextBar = beatMode && !barMode;
            beatMode = !barMode;
            barMode = nextBar;
            meter.dataset.master = '';
            syncMode.setAttribute('aria-pressed', String(beatMode));
            syncMode.textContent = barMode ? 'Bar' : beatMode ? 'Beat' : 'Tempo';
            meter.hidden = !beatMode;
            syncDisplay();
        };
        masterSelect.onchange = function () { cancelStarts(); follow(); syncDisplay(); };
        var masterMeter = levelMeter(ctx, master, 'Master');
        volume.parentNode.appendChild(masterMeter.bar);
        var meterSlot = slot(masterMeter.bar, stage.querySelector('.mx-cross'));
        var crossSlot = slot(cross, stage.querySelector('.mx-cross'));
        var store = cueStore(function () { dialog.querySelector('aside').textContent = 'Cue storage unavailable. Changes may be temporary.'; });
        var smooth = dialog.querySelector('.mx-smooth');
        smooth.disabled = !stage.querySelector('canvas').animate;
        smooth.checked = !smooth.disabled;
        smooth.onchange = resize;
        var monitorSlot = slot(dialog.querySelector('.dj-monitor-label'), stage.querySelector('.mx-monitor'));
        var stats = dialog.querySelector('.mx-stats'), limit = dialog.querySelector('.mx-limit');
        var defer = dialog.querySelector('.mx-defer'), summary = dialog.querySelector('.mx-summary');
        var diagnostics = dialog.querySelector('.mx-diagnostics'), observer;
        var retry = dialog.querySelector('.mx-recover'), title = dialog.querySelector('header b');
        var klRetry = dialog.querySelector('.mx-keylock-retry'), klState = dialog.querySelector('.mx-keylock-state');
        var klDetails = dialog.querySelector('.mx-keylock-details'), klMonitor = dialog.querySelector('.mx-stat-lock');
        var supportWasReady = false;
        var support = keyLockSupport(ctx, function () {
            var changed = supportWasReady !== support.ready; supportWasReady = support.ready;
            decks.forEach(function (d) { d.engineStatus(); if (changed) { d.preparePaused(); } });
            lockStatus();
        }, function () { return !decks.some(function (d) { return d.running(); }); });
        function lockStatus() {
            if (closed) { return; }
            var playing = decks.some(function (d) { return d.running(); });
            var label = 'Key Lock: ' + support.state + (support.runtime ? ' · processor error' : '');
            var detail = support.details();
            if ((!support.ready || support.runtime) && playing) { detail += ' · Pause both decks to retry'; }
            if (klState.textContent !== label) { klState.textContent = label; }
            if (klDetails.textContent !== detail) { klDetails.textContent = detail; }
            if (klMonitor.textContent !== label) { klMonitor.textContent = label; }
            klRetry.disabled = !support.canRetry();
        }
        klRetry.onclick = function () { support.initialize(); };
        var clockGuard = pcmClock(ctx, function (show) {
            if (retry.hidden === show) { retry.hidden = !show; title.hidden = show; }
        });
        function pcmActive() { return decks.some(function (d) { return d.pcmRunning(); }); }
        retry.onclick = function () {
            if (pcmActive() && !document.hidden) { clockGuard.recover(performance.now()); }
        };
        var clockLoop = frameClock(function () {
            if (!active) { return false; }
            var playing = false;
            decks.forEach(function (d) {
                if (d.running()) { d.position(); playing = true; }
            });
            return playing;
        }, function (fps, mean, gaps, target, longest) {
            if (!stats.checked || !active) { return; }
            summary.textContent = fps.toFixed(1) + '/' + target + ' fps · JS ' +
                mean.toFixed(2) + ' ms · >50 ms: ' + gaps + ' · max ' + Math.round(longest) + ' ms' + ' / ctx ' + ctx.state + ' ' + clockGuard.summary();
            decks.forEach(function (d) { d.report(); });
        });
        function monitor() {
            diagnostics.hidden = !stats.checked;
            if (!summary.textContent || !stats.checked) { summary.textContent = 'Mix · — fps'; }
            decks.forEach(function (d) { d.report(); });
            lockStatus();
        }
        stats.onchange = monitor;
        limit.onchange = function () { clockLoop.select(limit.value); monitor(); };
        function resumeScans() {
            if (!closed && !(defer.checked && decks.some(function (d) { return d.running(); }))) {
                decks.forEach(function (d) { d.resumeScan(); });
            }
        }
        defer.onchange = resumeScans;
        function resize() {
            if (closed) { return; }
            decks.forEach(function (d) { if (active) { d.resize(); } else { d.measure(); } });
        }
        function visibility() {
            clockGuard.reset();
            if (!document.hidden && !closed && pcmActive()) { clockGuard.start(performance.now()); }
            clockLoop.stop();
            decks.forEach(function (d) { d.cancelMotion(); d.resetProbe(); });
            if (document.hidden) { releaseAll(); }
            if (!document.hidden && !closed) { resize(); clockLoop.wake(); }
        }
        function mix() {
            var theta = cross.value * Math.PI / 200;
            master.gain.setTargetAtTime(volume.value / 100, ctx.currentTime, 0.01);
            decks.forEach(function (d, i) {
                var weight = i ? Math.sin(theta) : Math.cos(theta);
                d.gain.gain.setTargetAtTime(weight * d.level.value / 100, ctx.currentTime, 0.01);
            });
        }
        function deck(el, index) {
            var refs = Object.create(null);
            function get(name) { return refs[name] || (refs[name] = el.querySelector('.' + name)); }
            var gain = faders[index], strip = channelStrip(ctx, gain);
            var meter = levelMeter(ctx, strip.preFader, 'Deck ' + 'AB'[index] + ' pre-fader');
            get('dj-level-label').appendChild(meter.bar);
            var audio = deckAudio(ctx, strip.input, support), list = get('tracks');
            var pitch = get('pitch'), bpm = get('bpm'), seek = get('seek'), lock = get('lock');
            var play = get('play'), pads = el.querySelectorAll('.pad'), status = get('dj-deck-status');
            var key, marks, preview, bend = 0, taps = [], serial = 0, attempt = 0, clearing = false;
            var followButton = get('dj-follow'), startMode = get('dj-start'), stateText = get('dj-follow-state');
            var queued = null, exactRate = null;
            var field = el.querySelector('fieldset');
            var host = stage.querySelector(index ? '.mx-B' : '.mx-A');
            var bank = equalizer(host, 'AB'[index], strip, releases, mixerButton);
            var painter = scopePainter(host.querySelector('.mx-scope'), index, audio, smooth, clockGuard);
            var remaining = host.querySelector('.mx-left'), elapsed = host.querySelector('.mx-clock');
            var transfers = [slot(meter.bar, host.querySelector('.mx-load'))];
            function moveTo(destination, names) {
                var target = host.querySelector('.mx-' + destination);
                names.split(' ').forEach(function (name) {
                    transfers.push(slot(get(name), target));
                });
            }
            moveTo('load', 'tracks load');
            moveTo('track', 'titleLine');
            moveTo('alert', 'dj-deck-status');
            moveTo('overview', 'dj-wave');
            moveTo('dial', 'percent tempo');
            moveTo('fader', 'pitch');
            moveTo('sync', 'sync');
            moveTo('beat-tools', 'dj-beat-tools');
            moveTo('bend', 'minus plus');
            moveTo('cue', 'set hold');
            moveTo('play', 'play');
            var tools = stage.querySelector(index ? '.mx-tools-b' : '.mx-tools-a');
            transfers.push(slot(get('dj-lock-label'), tools));
            transfers.push(slot(get('dj-level-label'), tools));
            function disable(disabled) {
                field.disabled = disabled;
                ['play','hold','set','sync','dj-follow','dj-start','pitch','minus','plus'].forEach(function (name) {
                    get(name).disabled = disabled;
                });
                Array.prototype.forEach.call(pads, function (pad) { pad.disabled = disabled; });
                get('clearPad').disabled = disabled;
                if (disabled) {
                    ['dj-quantize','dj-jump-back','dj-jump-size','dj-jump-forward','dj-loop-size','dj-loop-auto','dj-loop-in','dj-loop-out','dj-loop-exit','dj-loop-re','dj-loop-half','dj-loop-double'].forEach(function (name) { get(name).disabled = true; });
                }
                // Key Lock moves out of the fieldset in Mix; preserve its disabled state.
                lock.disabled = disabled || !audio.lockSupported || (audio.mode === 'pcm' && (running() || !!queued));
            }
            disable(true);
            var tracks = player.queue.slice();
            gain.connect(master);
            tracks.forEach(function (song, n) {
                list.add(new Option((n + 1) + ' · ' + song.artist + ' — ' + song.name, n));
            });
            list.selectedIndex = Math.min(index, list.length - 1);
            get('load').disabled = !list.length;
            if (!list.length) { status.textContent = tr('Add songs to Queue first.'); }

            var nativeLock = true, pcmLock = false, engineSelect = get('dj-engine');
            function engineStatus() {
                var pcm = audio.mode === 'pcm';
                lock.disabled = field.disabled || !audio.lockSupported || (pcm && (running() || !!queued));
                lock.title = pcm && running() ? 'Pause to change Key lock' :
                    (!audio.lockSupported ? 'Key lock unavailable' : '');
                lock.checked = audio.lockSupported && (pcm ? pcmLock : nativeLock);
                var lockHint = lock.title || 'Key Lock ' + (lock.checked ? 'ON' : 'OFF');
                if (lock.parentNode.title !== lockHint) { lock.parentNode.title = lockHint; }
                var hint = !audio.lockSupported ? (support.state === 'Initializing' ? 'Key lock initializing' :
                    'Key lock unavailable') :
                    (running() ? 'Pause to change Key lock' : 'Key lock ' + (pcmLock ? 'ON' : 'OFF'));
                get('dj-engine-now').textContent = pcm ? 'PCM ' + audio.pcmInfo + ' · ' + hint :
                    audio.mode === 'local' ? 'Preloaded' : 'Stream';
            }
            audio.onlockerror = function () {
                pcmLock = false; engineStatus();
                status.textContent = tr('Key lock failed. Playing unlocked.');
            };
            engineStatus();
            var wave = get('dj-wave'), canvas = get('dj-peaks'), needle = get('dj-needle');
            var info = get('dj-info'), use = get('dj-use'), scan = get('dj-scan');
            var cancelScan, requested = false, edited = false, sourceSeconds;
            var markers = el.querySelectorAll('.dj-flag');
            var lane = host.querySelector('.mx-scope');
            var targets = [wave.querySelector('.dj-seek-target'), lane.querySelector('.dj-seek-target')];
            var seekTarget = null, seekFrame = null, seekOwner = null, rangePointer = null, cancelGestures = [];
            function seekState() {
                if (closed || !marks || audio.loading || audio.error || !audio.readyState ||
                    !isFinite(audio.duration) || !(audio.duration > 0)) { return null; }
                return {time: audio.currentTime, seconds: audio.duration, span: span, rate: audio.playbackRate};
            }
            function syncSeekAccess(now) {
                var st = seekState();
                [wave, lane].forEach(function (surface) {
                    var max = st ? st.seconds.toFixed(2) : '0';
                    var value = st ? Math.min(st.seconds, Math.max(0, now)).toFixed(2) : '0';
                    if (surface.tabIndex !== (st ? 0 : -1)) { surface.tabIndex = st ? 0 : -1; }
                    if (surface.getAttribute('aria-disabled') !== String(!st)) {
                        surface.setAttribute('aria-disabled', String(!st));
                    }
                    if (!surface.hasAttribute('aria-valuemin')) { surface.setAttribute('aria-valuemin', '0'); }
                    if (surface.getAttribute('aria-valuemax') !== max) { surface.setAttribute('aria-valuemax', max); }
                    if (surface.getAttribute('aria-valuenow') !== value) {
                        surface.setAttribute('aria-valuenow', value);
                        surface.setAttribute('aria-valuetext', clock(Number(value)));
                    }
                });
            }
            function paintSeek() {
                seekFrame = null;
                position();
                if (seekTarget != null) {
                    targets.forEach(function (target) {
                        target.hidden = false; target.textContent = 'Seek ' + seekClock(seekTarget);
                    });
                    if (active) {
                        elapsed.textContent = clock(seekTarget);
                        remaining.textContent = '−' + clock(Math.max(0, audio.duration - seekTarget));
                    }
                    else { get('time').textContent = clock(seekTarget) + ' / ' + clock(audio.duration); }
                }
            }
            function setSeek(value, owner) {
                if (!isFinite(value) || !seekState()) { return; }
                if (seekOwner && seekOwner !== owner) { cancelSeek(); }
                seekOwner = owner; seekTarget = value;
                if (seekFrame == null) { seekFrame = window.requestAnimationFrame(paintSeek); }
            }
            function clearSeek() {
                if (seekFrame != null) { window.cancelAnimationFrame(seekFrame); seekFrame = null; }
                var hadPreview = seekTarget != null;
                seekTarget = seekOwner = null;
                targets.forEach(function (target) { target.hidden = true; });
                if (hadPreview && !closed) { position(); updateTime(); }
            }
            function cancelSeek() {
                cancelBeatJump();
                rangePointer = null;
                cancelGestures.forEach(function (cancel) { cancel(); });
                clearSeek();
            }
            function commitSeek(value) {
                cancelSeek();
                if (seekState()) { jump(value, true); updateTime(); }
            }
            [wave, lane].forEach(function (surface, i) {
                cancelGestures.push(seekGesture(surface, !!i,
                    function () { return !seekOwner || seekOwner === surface ? seekState() : null; },
                    function (t) { setSeek(t, surface); }, commitSeek, clearSeek));
            });

            function duration() {
                return isFinite(audio.duration) && audio.duration > 0 ? audio.duration : sourceSeconds;
            }
            var waits = 0, waiting = false, deferred = false, needleWidth = 0, lastPixel = -1;
            var line = dialog.querySelector(index ? '.mx-stat-b' : '.mx-stat-a');
            var probe = playbackProbe(), wanted = false, unexpected = 0;
            function samplePlayback() {
                probe.sample(performance.now(), audio.progressTime, !document.hidden && wanted &&
                    running() && !audio.seeking);
            }
            function running() { return !queued && !audio.paused && !audio.ended; }
            function report() {
                if (!stats.checked) { return; }
                var ahead = 0, ranges = audio.buffered, now = audio.currentTime;
                for (var i = 0; ranges && i < ranges.length; i++) {
                    if (ranges.start(i) <= now && now <= ranges.end(i)) {
                        ahead = (ranges.end(i) - now) / audio.playbackRate;
                        break;
                    }
                }
                line.textContent = (index ? 'B ' : 'A ') + ahead.toFixed(1) +
                    's · wait ' + waits + (waiting ? '…' : '') + ' · ' + audio.mode +
                    ' · ' + probe.summary() + ' · pause ' + unexpected +
                    ' · rate ' + audio.rateWrites + '/' + audio.lockWrites +
                    (cancelScan ? ' · scan' : deferred ? ' · queued' : '') +
                    (audio.mode === 'pcm' ? ' / ' + audio.latencySummary() : '');
            }
            function resizeLane() {
                var lane = host.querySelector('.mx-scope');
                var ratio = Math.min(2, window.devicePixelRatio || 1);
                needleWidth = wave.clientWidth || 0;
                if (marks && marks.analysis && needleWidth !== overviewWidth) { plot(marks.analysis); }
                if (lane.clientWidth && lane.clientHeight) {
                    var w = Math.min(1600, Math.round(lane.clientWidth * ratio));
                    var h = Math.min(360, Math.round(lane.clientHeight * ratio));
                    painter.size(w, h);
                }
                painter(marks, span, true, seekTarget);
                position();
            }
            function position() {
                var now = seekTarget == null ? audio.currentTime : seekTarget;
                var fraction = now / duration() || 0;
                if (active) { painter(marks, span, false, seekTarget); }
                var pixel = Math.round(Math.min(1, fraction) * Math.max(0, needleWidth - 2));
                if (pixel !== lastPixel) {
                    needle.style.transform = 'translateX(' + pixel + 'px)';
                    lastPixel = pixel;
                }
            }
            function flags() {
                var times = marks ? [marks.cue].concat(marks.hot) : [];
                Array.prototype.forEach.call(markers, function (marker, i) {
                    var t = times[i];
                    marker.hidden = t == null || !duration() || t > duration();
                    if (!marker.hidden) {
                        marker.style.left = Math.min(98, t * 100 / duration()) + '%';
                        marker.title = clock(t);
                    }
                });
            }
            var overviewWidth;
            function plot(data) {
                var pen = canvas.getContext('2d'), w = canvas.width, h = canvas.height;
                var visibleWidth = wave.clientWidth || 0;
                overviewWidth = visibleWidth;
                pen.clearRect(0, 0, w, h);
                if (!data || !data.peaks) { return; }
                var peaks = data.peaks;
                var gradient = pen.createLinearGradient(0, 0, 0, h);
                gradient.addColorStop(0, index ? '#ff942e' : '#23bacb');
                gradient.addColorStop(0.5, index ? '#ffe1be' : '#aefaff');
                gradient.addColorStop(1, index ? '#ff942e' : '#23bacb');
                pen.fillStyle = gradient;
                for (var x = 0; x < w; x += 2) {
                    var bin = Math.floor(x * peaks.length / w);
                    var amplitude = Math.max(peaks[bin], peaks[bin + 1] || 0) / 255;
                    var height = Math.max(1, Math.round(amplitude * (h - 10)));
                    pen.fillRect(x, (h - height) / 2, 1.65, height);
                }
                // Overview is navigation, not a fine beat ruler. Display
                // only sparse, bar-aligned ticks along the top edge.
                if (marks && marks.grid && marks.gridVisible !== false && window.JamstashBeatGrid) {
                    window.JamstashBeatGrid.visible(marks.grid, 0, data.seconds, visibleWidth,
                        12, true, function (time) {
                            var pos = time / data.seconds * w;
                            pen.fillStyle = 'rgba(255,117,103,.95)';
                            pen.fillRect(Math.round(pos), 0, Math.max(1, Math.round(w / visibleWidth)), h * 0.28);
                        });
                }
            }
            function showEstimate() {
                var estimate = marks.analysis.bpm;
                info.textContent = estimate ? 'Detected ' + estimate.toFixed(2) + ' BPM' : 'No steady beat · use Tap';
                if (estimate && marks.analysis.windowStart != null) {
                    info.textContent += ' · from ' + clock(marks.analysis.windowStart);
                }
                use.hidden = !estimate || Number(bpm.value) === estimate;
            }
            var gridApi = window.JamstashBeatGrid;
            var meterGrid, gridToggle = get('grid-toggle'), gridSet = get('grid-set');
            var gridInfo = get('grid-info');
            var quantize = false, quantizeButton = get('dj-quantize'), jumpSize = get('dj-jump-size');
            function beatToolsState() {
                var available = !field.disabled && !!seekState() && !!gridApi.normalize(marks && marks.grid);
                quantizeButton.disabled = !available;
                quantizeButton.setAttribute('aria-pressed', String(quantize));
                quantizeButton.classList.toggle('lit', quantize && available);
                quantizeButton.title = available ? 'Quantize ' + (quantize ? 'ON' : 'OFF') : 'Set or analyse a Beat Grid first';
                jumpSize.disabled = !available;
                get('dj-jump-back').disabled = get('dj-jump-forward').disabled = !available;
                loopToolsState();
            }
            var loopRange = null, loopIn = null, loopActive = false;
            var loopSize = get('dj-loop-size'), loopInfo = get('dj-loop-info');
            var loopOverlay = get('dj-loop-range'), loopMarker = get('dj-loop-in-marker');
            function minimumLoop() { return audio.mode === 'pcm' ? 0.015 : 1; }
            function loopToolsState() {
                var ready = !field.disabled && !!seekState();
                var grid = gridApi.normalize(marks && marks.grid);
                var auto = ready && !!grid;
                // Short seeks can outrun the media pipeline, especially on
                // WebKit. Leave sub-second loops to the PCM engine.
                Array.prototype.forEach.call(loopSize.options, function (option) {
                    option.disabled = !!grid && Number(option.value) * 60 / grid.bpm < minimumLoop() - 1e-9;
                });
                if (loopSize.selectedIndex < 0 || loopSize.options[loopSize.selectedIndex].disabled) {
                    var allowed = Array.prototype.filter.call(loopSize.options, function (option) { return !option.disabled; })[0];
                    if (allowed) { loopSize.value = allowed.value; }
                }
                get('dj-loop-auto').disabled = loopSize.disabled = !auto;
                get('dj-loop-auto').setAttribute('aria-pressed', String(loopActive));
                get('dj-loop-auto').classList.toggle('lit', loopActive);
                get('dj-loop-in').disabled = !ready;
                get('dj-loop-in').classList.toggle('lit', loopIn != null);
                get('dj-loop-out').disabled = !ready || loopIn == null;
                get('dj-loop-exit').disabled = !loopActive;
                get('dj-loop-re').disabled = !ready || !loopRange || loopActive;
                get('dj-loop-half').disabled = !ready || !loopRange || (loopRange.end - loopRange.start) / 2 < minimumLoop() - 1e-9;
                get('dj-loop-double').disabled = !ready || !loopRange || loopRange.start + 2 * (loopRange.end - loopRange.start) > audio.duration + 1e-9;
                loopInfo.textContent = loopIn != null ? 'IN ' + seekClock(loopIn) + ' · set OUT' : loopRange ?
                    (loopActive ? 'Loop ' : 'Saved ') + seekClock(loopRange.start) + ' – ' + seekClock(loopRange.end) : 'No loop';
                var seconds = duration();
                loopOverlay.hidden = !loopRange || !seconds;
                loopMarker.hidden = loopIn == null || !seconds;
                if (!loopOverlay.hidden) {
                    loopOverlay.style.left = loopRange.start * 100 / seconds + '%';
                    loopOverlay.style.width = (loopRange.end - loopRange.start) * 100 / seconds + '%';
                    loopOverlay.classList.toggle('active', loopActive);
                }
                if (!loopMarker.hidden) { loopMarker.style.left = loopIn * 100 / seconds + '%'; }
                painter.loopRange = loopRange;
                painter.loopActive = loopActive;
            }
            function redrawLoop() {
                loopToolsState();
                if (active) { painter(marks, span, true, seekTarget); }
            }
            function exitLoop() {
                cancelStarts();
                if (loopActive) { audio.setLoop(null); loopActive = false; redrawLoop(); }
            }
            function resetLoop() {
                if (loopActive) { audio.setLoop(null); }
                loopRange = loopIn = null; loopActive = false; redrawLoop();
            }
            function applyLoop(range, enable) {
                cancelStarts();
                if (!range || range.end - range.start < minimumLoop() - 1e-9) {
                    status.textContent = audio.mode === 'pcm' ? 'Loop too short or outside track.' : 'Native loop needs at least 1 s (use PCM for shorter loops).'; return false;
                }
                cancelSeek();
                if (enable) {
                    try {
                        if (!audio.setLoop(range)) { throw Error('Loop unavailable'); }
                    } catch (_) { status.textContent = tr('Loop unavailable.'); return false; }
                    loopRange = audio.loopRange; loopActive = true;
                } else { loopRange = range; }
                loopIn = null; status.textContent = ''; redrawLoop(); updateTime(); return true;
            }
            function maybeExitLoop(t) {
                if (loopActive && (t < loopRange.start || t >= loopRange.end)) { exitLoop(); }
            }
            get('dj-loop-auto').onclick = function () {
                var st = seekState();
                if (!st || !marks.grid) { return; }
                applyLoop(gridApi.autoLoop(marks.grid, st.time, Number(loopSize.value), st.seconds, quantize), true);
            };
            get('dj-loop-in').onclick = function () {
                var st = seekState(); if (!st) { return; }
                cancelSeek(); exitLoop(); loopIn = cuePosition(st.time); redrawLoop();
            };
            get('dj-loop-out').onclick = function () {
                var st = seekState(); if (!st || loopIn == null) { return; }
                applyLoop(gridApi.loopRange(loopIn, cuePosition(st.time), st.seconds, minimumLoop()), true);
            };
            get('dj-loop-exit').onclick = function () { cancelSeek(); exitLoop(); };
            get('dj-loop-re').onclick = function () {
                if (seekState() && loopRange && applyLoop(loopRange, true)) { jump(loopRange.start, true); updateTime(); }
            };
            [['dj-loop-half',0.5],['dj-loop-double',2]].forEach(function (item) {
                get(item[0]).onclick = function () {
                    if (seekState() && loopRange) {
                        applyLoop(gridApi.loopRange(loopRange.start, loopRange.start + (loopRange.end - loopRange.start) * item[1],
                            audio.duration, minimumLoop()), loopActive);
                    }
                };
            });
            audio.onlooperror = function () { loopActive = false; redrawLoop(); status.textContent = tr('Native loop unavailable.'); };
            function cuePosition(time) {
                var t = quantize && marks && gridApi.snap(marks.grid, time, audio.duration);
                return typeof t === 'number' ? t : time;
            }
            quantizeButton.onclick = function () {
                if (!quantizeButton.disabled) { quantize = !quantize; beatToolsState(); }
            };
            // Keep at most one pending jump while a locked PCM crossfade
            // warms up. Accumulate all requested beats, not just the last click.
            var pendingJump = null, jumpTimer = null, lastJump = -Infinity;
            function cancelBeatJump() {
                clearTimeout(jumpTimer); jumpTimer = pendingJump = null;
            }
            function applyBeatJump(target) {
                cancelBeatJump();
                if (jump(target, true)) { updateTime(); }
                // Count from the completed operation, not its start: a slow
                // waveform redraw must not bypass the audio crossfade gate.
                lastJump = performance.now();
            }
            function beatJump(direction) {
                var state = seekState();
                if (!state || field.disabled || !marks.grid) { return; }
                var target = gridApi.jumpTarget(marks.grid, pendingJump == null ? state.time : pendingJump,
                    direction * Number(jumpSize.value), state.seconds, quantize);
                if (target == null) { return; }
                var wait = 40 - (performance.now() - lastJump);
                if (audio.mode === 'pcm' && running() && lock.checked && (jumpTimer != null || wait > 0)) {
                    pendingJump = target;
                    if (jumpTimer == null) {
                        jumpTimer = setTimeout(function () {
                            if (pendingJump != null && !closed && seekState()) { applyBeatJump(pendingJump); }
                            else { cancelBeatJump(); }
                        }, wait);
                    }
                } else { applyBeatJump(target); }
            }
            get('dj-jump-back').onclick = function () { beatJump(-1); };
            get('dj-jump-forward').onclick = function () { beatJump(1); };
            function gridState() {
                beatToolsState();
                if (!marks) { return; }
                var g = gridApi.normalize(marks.grid);
                var shown = marks.gridVisible !== false;
                gridToggle.textContent = shown ? 'GRID ON' : 'GRID OFF';
                gridToggle.setAttribute('aria-pressed', String(shown));
                gridToggle.disabled = !g;
                if (g && meterGrid !== marks.grid) {
                    get('grid-meter').value = String(g.beatsPerBar);
                    meterGrid = marks.grid;
                }
                ['grid-left', 'grid-right', 'grid-slower', 'grid-faster'].forEach(function (name) {
                    get(name).disabled = !g;
                });
                gridSet.disabled = !seekState() || !(Number(bpm.value) > 0);
                get('grid-auto').disabled = !(marks.analysis && marks.analysis.grid);
                gridInfo.textContent = g ? g.bpm.toFixed(2) + ' BPM · ' +
                    (g.manual ? 'manual' : 'auto') + (g.manual ? ' · 1 @ ' : ' · 1? @ ') +
                    (g.anchorSec < 0 ? '−' : '') + seekClock(Math.abs(g.anchorSec)) +
                    (Math.abs(g.bpm - Number(bpm.value)) > 0.005 && Number(bpm.value) > 0 ?
                        ' · deck ' + Number(bpm.value).toFixed(2) : '') : 'No grid';
            }
            function gridEdit(next) {
                cancelStarts();
                if (!marks || !next) { return; }
                cancelBeatJump();
                marks.grid = next;
                save();
            }
            gridToggle.onclick = function () {
                if (!marks || !marks.grid) { return; }
                marks.gridVisible = marks.gridVisible === false;
                save();
            };
            gridSet.onclick = function () {
                var bpmNow = Number(bpm.value), state = seekState();
                if (!state || !(bpmNow > 0)) { return; }
                var next = gridApi.normalize({version: 1, bpm: bpmNow, anchorSec: state.time,
                    beatsPerBar: Number(get('grid-meter').value), manual: true, confidence: 1});
                if (!next || !bpm.validity.valid) { return; }
                marks.bpm = bpmNow;
                edited = true;
                gridEdit(next);
            };
            [['grid-left', -0.01], ['grid-right', 0.01]].forEach(function (choice) {
                get(choice[0]).onclick = function () { gridEdit(gridApi.shift(marks.grid, choice[1])); };
            });
            [['grid-slower', -0.01], ['grid-faster', 0.01]].forEach(function (choice) {
                get(choice[0]).onclick = function () {
                    var g = gridApi.normalize(marks.grid);
                    if (!g) { return; }
                    var next = Math.round((g.bpm + choice[1]) * 100) / 100;
                    if (!(next >= 1 && next <= 999)) { return; }
                    bpm.value = next;
                    bpm.onchange();
                };
            });
            get('grid-auto').onclick = function () {
                if (!marks || !marks.analysis || !marks.analysis.grid) { return; }
                cancelBeatJump();
                marks.grid = gridApi.normalize(marks.analysis.grid);
                if (marks.analysis.bpm) {
                    bpm.value = marks.analysis.bpm;
                    marks.bpm = marks.analysis.bpm;
                    edited = false;
                }
                rate(); save(); showEstimate();
            };
            function finishScan() {
                cancelScan = null;
                translatedIcon(scan, 'arrows-rotate', 'Rescan', 'Rescan');
            }
            function abortScan() {
                if (cancelScan) { cancelScan(); }
                finishScan();
            }
            function analyse(force) {
                if (closed || !marks || audio.loading || audio.error || (!force && requested)) { return; }
                var seconds = duration(), token = serial;
                if (!seconds) { info.textContent = 'Waiting for duration'; return; }
                requested = true;
                if (!force && marks.analysis && Math.abs(marks.analysis.seconds - seconds) <= Math.max(2, seconds * 0.02)) {
                    plot(marks.analysis);
                    // A 0.2 miss gets one new scan. Preserve successful scans and manual BPM.
                    if (marks.analysis.scanVersion >= 4) {
                        showEstimate(); finishScan(); return;
                    }
                }
                if (!force && defer.checked && decks.some(function (d) { return d.running(); })) {
                    deferred = true;
                    info.textContent = 'Deferred until pause';
                    translatedIcon(scan, 'arrows-rotate', 'Scan now', 'Scan now');
                    return;
                }
                deferred = false;
                translatedIcon(scan, 'xmark', 'Cancel scan', 'Cancel');
                info.textContent = 'Queued…';
                cancelScan = window.JamstashAnalyse(audio.analysisSrc, seconds, function (message) {
                    if (token === serial && info.textContent !== message) { info.textContent = message; }
                }, function (data) {
                    if (closed || token !== serial) { return; }
                    finishScan();
                    marks.analysis = data;
                    if (!marks.grid || !marks.grid.manual) {
                        marks.grid = gridApi.normalize(data.grid);
                        // Do not stretch a detected beat phase to a different
                        // stored/tag BPM. Use BPM or SET 1 applies a change explicitly.
                    }
                    if (data.bpm && !edited && !bpm.value && !marks.bpm) {
                        bpm.value = data.bpm;
                        marks.bpm = data.bpm;
                        rate();
                    }
                    showEstimate(); save();
                }, function (reason) {
                    if (closed || token !== serial) { return; }
                    finishScan(); info.textContent = reason;
                });
            }
            scan.onclick = function () {
                if (cancelScan) { abortScan(); info.textContent = 'Cancelled'; }
                else { analyse(true); }
            };
            use.onclick = function () {
                if (!marks || !marks.analysis || !marks.analysis.bpm) { return; }
                bpm.value = marks.analysis.bpm;
                if (!marks.grid || !marks.grid.manual) {
                    marks.bpm = marks.analysis.bpm;
                    marks.grid = gridApi.normalize(marks.analysis.grid);
                    edited = false;
                    rate(); save(); showEstimate();
                } else { bpm.onchange(); }
            };
            function scaleBpm(multiplier) {
                var value = Math.round(Number(bpm.value) * 100) * multiplier;
                return value >= 100 && value <= 99900 ? Math.round(value) / 100 : 0;
            }
            function correctBpm(multiplier) {
                var value = scaleBpm(multiplier);
                if (!value) { return; }
                bpm.value = value;
                bpm.onchange();
            }
            get('dj-half').onclick = function () { correctBpm(0.5); };
            get('dj-double').onclick = function () { correctBpm(2); };
            function tempo() { return Number(bpm.value) * audio.playbackRate; }
            function setAudioRate(prepare) {
                audio.setRate((exactRate == null ? 1 + Number(pitch.value) / 100 : exactRate) + bend / 100, lock.checked);
                if (!closed && prepare && audio.paused) { audio.prepare(); }
            }
            function rate() {
                get('dj-half').disabled = !scaleBpm(0.5);
                get('dj-double').disabled = !scaleBpm(2);
                var value = Number(pitch.value);
                try { setAudioRate(true); }
                catch (_) { status.textContent = tr('Speed change unavailable'); }
                get('percent').textContent = (value + bend > 0 ? '+' : '') + (value + bend).toFixed(2) + '%';
                get('tempo').textContent = (active ? '' : 'Now ') + (tempo() > 0 ? tempo().toFixed(2) : '—') + (active ? '' : ' BPM');
            }
            function updateTime() {
                var seconds = duration(), now = seekTarget == null ? audio.currentTime : seekTarget;
                syncSeekAccess(now);
                if (active) {
                    elapsed.textContent = clock(now);
                    remaining.textContent = seconds ? '−' + clock(Math.max(0, seconds - now)) : '−:−−';
                } else {
                    get('time').textContent = clock(now) + ' / ' + clock(audio.duration);
                    seek.disabled = !isFinite(audio.duration) || audio.duration <= 0;
                    if (!seek.disabled) { seek.max = audio.duration; seek.value = now; }
                }
                if (!active || !running()) { position(); }
            }
            function render() {
                engineStatus();
                beatToolsState();
                get('load').disabled = !list.length || running();
                updateTime();
                var label = queued ? 'Cancel start' : preview || audio.paused ? 'Play' : 'Pause';
                translatedIcon(play, label === 'Play' ? 'play' : 'pause', label + (index ? ' B' : ' A'), label);
            }
            function drawMarks() {
                flags();
                gridState();
                if (active) { painter(marks, span, true, seekTarget); }
                if (marks.analysis) { plot(marks.analysis); }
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
            function stop() { cancelStart(); cancelSeek(); ++attempt; wanted = false; probe.interrupt(); preview = false; audio.pause(); render(); }
            function finishQueue() {
                if (!queued) { return; }
                clearTimeout(queued.timer);
                queued = null;
                play.classList.remove('dj-queued');
                stateText.textContent = '–';
            }
            function cancelStart() {
                if (!queued) { return; }
                finishQueue();
                ++attempt; wanted = preview = false;
                audio.pause(); render();
            }
            function checkStart() {
                if (!queued || closed) { return; }
                var left = queued.at - ctx.currentTime;
                if (left > 0) {
                    queued.timer = setTimeout(checkStart, Math.max(1, left * 1000));
                    return;
                }
                var nativeStart = audio.mode !== 'pcm';
                finishQueue();
                if (nativeStart) { audio.play().catch(function () { stop(); status.textContent = tr('Playback failed.'); }); }
                render(); clockLoop.wake(); syncDisplay();
            }
            startMode.onchange = cancelStart;
            function start(requestAt, cueAt) {
                cancelStart();
                if (cueAt != null) { maybeExitLoop(cueAt); }
                if (audio.paused && startMode.value !== 'off') {
                    var m = masterIndex();
                    if (m >= 0 && m !== index && decks[m].running()) {
                        var now = ctx.currentTime, ref = decks[m].snapshot(now);
                        var delay = ref && !ref.busy ? gridApi.startDelay(ref, Number(startMode.value)) : null;
                        if (delay == null) { preview = false; status.textContent = tr('No master boundary available.'); return; }
                        queued = {at: now + delay};
                        play.classList.add('dj-queued');
                        stateText.textContent = 'WAIT';
                        checkStart();
                        if (audio.mode !== 'pcm') { render(); return; }
                    }
                }
                requestAt = typeof requestAt === 'number' ? requestAt : inputTime();
                cancelSeek();
                var request = ++attempt;
                wanted = true; probe.interrupt();
                function fail() {
                    if (request !== attempt || closed) { return; }
                    stop();
                    status.textContent = tr('Playback failed. Check stream / CORS and tap Play.');
                }
                try {
                    if (audio.mode === 'pcm') {
                        // Initialization may have finished after a paused pitch
                        // edit. Reconcile the selected lock before launch.
                        if (audio.paused) { setAudioRate(false); }
                        // Schedule on the gesture, but gate visual prediction on real clock movement.
                        clockGuard.start(performance.now());
                        audio.play(requestAt, cueAt, queued && queued.at).catch(fail);
                    } else { Promise.all([ctx.resume(), audio.play()]).catch(fail); }
                } catch (_) { fail(); }
            }
            function jump(t, gentle, syncAt) {
                cancelStarts();
                try {
                    cancelSeek();
                    if (!seekState() || !isFinite(t)) { throw new Error(); }
                    t = Math.max(0, Math.min(t, audio.duration));
                    maybeExitLoop(t);
                    if (Math.abs(t - audio.currentTime) < 0.001) { return true; }
                    probe.interrupt();
                    if (gentle) { audio.seekTo(t, true, syncAt); }
                    else { audio.currentTime = t; }
                    return true;
                } catch (_) {
                    if (audio.paused) { wanted = false; render(); }
                    status.textContent = tr('Seek unavailable. Check stream range support.'); return false;
                }
            }
            get('load').onclick = function () {
                var song = tracks[list.selectedIndex];
                if (!song || !song.url) { status.textContent = tr('No stream URL.'); return; }
                if (!audio.paused) { status.textContent = tr('Pause before loading.'); return; }
                // Only replace this paused deck. Its old PCM reservation is
                // released on clear; the other source stays connected.
                var url;
                try { url = new URL(song.url, document.baseURI); }
                catch (_) { status.textContent = tr('Invalid stream URL.'); return; }
                if (!/^https?:$/.test(url.protocol)) { status.textContent = tr('HTTP(S) stream required.'); return; }
                if (location.protocol === 'https:' && url.protocol === 'http:') {
                    status.textContent = tr('HTTPS stream required.'); return;
                }
                cancelSeek();
                cancelStarts(); unlock();
                var token = ++serial;
                resetLoop();
                abortScan();
                waits = unexpected = 0; probe.reset(); painter.waiting = waiting = deferred = false;
                requested = edited = false;
                sourceSeconds = Number(song.duration) || 0;
                use.hidden = true;
                info.textContent = 'Loading…';
                plot(null);
                if (active) { painter(null, span, true); }
                stop();
                disable(true);
                key = JSON.stringify([url.origin, url.pathname, settings.Username, song.id]);
                get('titleLine').textContent = list.options[list.selectedIndex].text;
                status.textContent = tr('Loading…');
                taps = []; clearing = false; pitch.value = 0; bend = 0;
                marks = null; flags(); syncSeekAccess(0);
                if (/^pcm/.test(engineSelect.value) && !decks.some(function (d) { return d.running(); })) {
                    // Bring up the shared clock while the user gesture is live,
                    // rather than waiting for Play after asynchronous decoding.
                    clockGuard.warmUp();
                }
                audio.loadTrack(url.href, engineSelect.value, sourceSeconds, function (message) {
                    if (!closed && token === serial) { status.textContent = message; }
                });
                engineStatus();
                store.read(key, function (saved) {
                    if (closed || serial !== token) { return; }
                    marks = saved || {cue: 0, hot: [], bpm: Number(song.bpm) || null};
                    marks.grid = gridApi.normalize(marks.grid === undefined ? (marks.analysis && marks.analysis.grid) : marks.grid);
                    if (marks.grid && !marks.grid.manual && marks.analysis && marks.analysis.grid) {
                        marks.grid = gridApi.normalize(marks.analysis.grid);
                    }
                    bpm.value = marks.bpm || '';
                    drawMarks(); rate(); ready();
                });
            };
            function ready() {
                if (marks && !audio.loading && !audio.error) {
                    engineStatus();
                    status.textContent = audio.readyState ? '' : 'Tap Play to load audio.';
                    rate(); disable(false); render(); flags(); gridState(); analyse(false);
                }
            }
            audio.onready = audio.onloadedmetadata = ready;
            audio.onretrying = function () {
                cancelSeek(); abortScan(); requested = false; disable(true);
                status.textContent = tr('Retrying native preload…');
            };
            audio.onerror = function () {
                if (closed || !audio.error) { return; }
                cancelStarts(); unlock(); cancelSeek(); resetLoop(); disable(true); syncSeekAccess(0);
                status.textContent = audio.problem || 'Stream error. Check format, login and CORS.';
            };
            audio.ontimeupdate = updateTime;
            audio.onpause = audio.onended = function () {
                if (closed) { return; }
                if (!audio.paused && !audio.ended) { return; }
                if (wanted && !audio.ended && audio.paused) { unexpected++; }
                cancelStarts(); unlock(); cancelSeek(); wanted = false; probe.interrupt(); syncDisplay();
                painter.waiting = waiting = false;
                if (!pcmActive()) { clockGuard.reset(); }
                render(); rate(); lockStatus(); resumeScans();
                if (!decks.some(function (d) { return d.running(); })) {
                    clockLoop.stop(); monitor();
                }
            };
            audio.ondurationchange = function () { render(); flags(); analyse(false); };
            audio.onplay = function () {
                if (!closed) { wanted = true; probe.interrupt(); render(); lockStatus(); clockLoop.wake(); syncDisplay(); }
            };
            audio.onseeking = function () { probe.interrupt(); position(); };
            audio.onwaiting = function () {
                if (!waiting && running() && !audio.seeking && audio.currentTime > 0) { waits++; }
                painter.waiting = waiting = true; position(); status.textContent = tr('Buffering…');
            };
            audio.onplaying = audio.onseeked = function () {
                painter.waiting = waiting = false; status.textContent = ''; updateTime(); position();
            };
            seek.onpointerdown = function (e) {
                if (e.button || !seekState()) { return; }
                cancelSeek(); rangePointer = e.pointerId;
            };
            seek.oninput = function () { setSeek(Number(seek.value), seek); };
            function finishRange() {
                if (seekOwner === seek && seekTarget != null) { commitSeek(seekTarget); }
            }
            seek.onchange = function () { if (rangePointer == null) { finishRange(); } };
            function rangeUp(e) {
                if (rangePointer !== e.pointerId) { return; }
                rangePointer = null; finishRange();
            }
            function rangeCancel(e) { if (rangePointer === e.pointerId) { cancelSeek(); } }
            // A native range may release outside its own hit box.
            window.addEventListener('pointerup', rangeUp);
            window.addEventListener('pointercancel', rangeCancel);
            seek.onblur = function () { if (seekOwner === seek || rangePointer != null) { cancelSeek(); } };
            releases.push(fastPress(play, function () {
                return active && audio.mode === 'pcm' && ctx.state === 'running';
            }, function (stamp) {
                if (queued) { cancelStart(); }
                else if (preview) { preview = false; render(); }
                else if (audio.paused) { start(stamp); } else { stop(); }
            }, function () { if (!closed && wanted && running()) { clockGuard.warmUp(); } }));
            get('set').onclick = function () { cancelSeek(); if (!seekState()) { return; } marks.cue = cuePosition(audio.currentTime); save(); };
            releases.push(hold(get('hold'), function (stamp) {
                cancelStart();
                var paused = audio.paused;
                if (paused && audio.mode === 'pcm' && seekState() && isFinite(marks.cue)) {
                    preview = true; start(stamp, marks.cue);
                } else {
                    stop();
                    if (marks && jump(marks.cue) && paused) { preview = true; start(stamp); }
                }
            }, function () { if (preview) { stop(); jump(marks.cue); } }));
            get('clearPad').onclick = function () { clearing = !clearing; drawMarks(); };
            Array.prototype.forEach.call(pads, function (pad, i) {
                pad.onclick = function (event) {
                    var stamp = inputTime(event);
                    cancelStart(); cancelSeek(); if (!seekState()) { return; }
                    if (clearing) { marks.hot[i] = null; clearing = false; save(); }
                    else if (marks.hot[i] == null) { marks.hot[i] = cuePosition(audio.currentTime); save(); }
                    else if (audio.mode === 'pcm' && audio.paused && isFinite(marks.hot[i])) {
                        preview = false; start(stamp, marks.hot[i]);
                    } else if (jump(marks.hot[i])) { preview = false; start(stamp); }
                };
            });
            bpm.oninput = function () { edited = true; rate(); };
            bpm.onchange = function () {
                cancelBeatJump();
                if (!bpm.validity.valid) { bpm.value = ''; }
                edited = true;
                marks.bpm = Number(bpm.value) || null;
                if (marks.grid) { marks.grid = marks.bpm ? gridApi.withBpm(marks.grid, marks.bpm) : null; }
                save(); rate();
                if (marks.analysis && !cancelScan) { showEstimate(); }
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
            function snapshot(at) {
                if (field.disabled || !running() || preview || waiting || audio.seeking || audio.error ||
                    audio.readyState < 2 || ctx.state !== 'running' || !marks || !marks.grid) { return null; }
                var time = audio.timeAt(at);
                if (!(time >= 0 && time < audio.duration)) { return null; }
                return {grid: marks.grid, time: time, seconds: audio.duration, rate: audio.playbackRate,
                    loop: audio.loopRange, busy: bend !== 0 || seekTarget != null || jumpTimer != null};
            }
            function beatSync() {
                var m = masterIndex(), at = ctx.currentTime;
                if (m === index) { status.textContent = tr('Master deck. Sync the other deck.'); return; }
                var ref = m < 0 ? null : decks[m].snapshot(at), follower = snapshot(at);
                if (!ref || !follower) { status.textContent = tr('Play both decks with Beat Grids.'); return; }
                if (ref.busy || follower.busy) { status.textContent = tr('Finish Bend or seek first.'); return; }
                if (barMode && ref.grid.beatsPerBar !== follower.grid.beatsPerBar) {
                    status.textContent = tr('Bar meters differ.'); return;
                }
                var plan = gridApi.syncPlan(ref, follower, barMode);
                if (!plan) { status.textContent = tr('No matching beat in range.'); return; }
                if (Math.abs(plan.pitch) > Number(pitch.max) + 0.00001) { status.textContent = tr('Outside pitch range.'); return; }
                var previous = pitch.value;
                pitch.value = plan.pitch.toFixed(2);
                try { setAudioRate(false); }
                catch (_) { pitch.value = previous; status.textContent = tr('Speed change unavailable'); return; }
                status.textContent = '';
                if (Math.abs(plan.time - follower.time) >= 0.001 && !jump(plan.time, true, at)) {
                    pitch.value = previous; rate(); return;
                }
                rate();
                syncDisplay();
                return true;
            }
            function releaseLock() {
                followButton.setAttribute('aria-pressed', 'false');
                stateText.textContent = '–';
                exactRate = null;
                rate();
            }
            function trackMaster(masterDeck, at) {
                followButton.setAttribute('aria-pressed', 'true');
                var ref = masterDeck.snapshot(at), mine = snapshot(at);
                if (bend || masterDeck.bending() || (beatMode && (!ref || !mine || ref.busy || mine.busy))) {
                    stateText.textContent = 'HOLD'; return;
                }
                var diff = beatMode && gridApi.phase(ref, mine, barMode);
                var base = beatMode ? ref.grid.bpm * ref.rate / mine.grid.bpm : masterDeck.tempo() / Number(bpm.value);
                var range = Number(pitch.max) / 100;
                if ((beatMode && !diff) || !(base > 0) || Math.abs(base - 1) > range + 1e-7) {
                    unlock(); status.textContent = tr('Check BPM, meter or pitch range.'); return;
                }
                var delta = diff ? gridApi.correction(diff.ms) : 0;
                var speed = Math.min(1 + range, Math.max(1 - range, base * (1 + delta)));
                if (exactRate !== speed) {
                    exactRate = speed;
                    pitch.value = ((speed - 1) * 100).toFixed(2);
                    rate();
                }
                var state = diff && Math.abs(diff.ms) > 80 ? 'SYNC!' : delta ? 'ADJ' : 'ON';
                if (stateText.textContent !== state) { stateText.textContent = state; }
            }
            followButton.onclick = function () {
                if (followerIndex === index) { unlock(); return; }
                if (masterIndex() !== 1-index || !running() || !decks[1-index].running()) {
                    status.textContent = tr('Lock the playing follower.'); return;
                }
                status.textContent = '';
                if (beatMode && !beatSync()) { return; }
                followerIndex = index;
                follow();
            };
            function manualRate() {
                cancelStarts();
                if (followerIndex === index) { unlock(); }
                rate(); follow();
            }
            get('sync').onclick = function () {
                if (queued) { cancelStart(); }
                if (followerIndex === index) { exactRate = null; }
                if (beatMode) { beatSync(); follow(); return; }
                var other = decks[1 - index].tempo();
                if (!(other > 0 && Number(bpm.value) > 0)) { status.textContent = tr('Set BPM on both decks.'); return; }
                var target = (other / Number(bpm.value) - 1) * 100;
                if (Math.abs(target) > Number(pitch.max) + 0.00001) { status.textContent = tr('Outside pitch range.'); return; }
                status.textContent = '';
                pitch.value = target.toFixed(2); rate();
            };
            get('span').onchange = function () { pitch.min = -this.value; pitch.max = this.value; manualRate(); };
            pitch.oninput = manualRate;
            lock.onchange = function () {
                if (lock.disabled) { return; }
                if (audio.mode === 'pcm') { pcmLock = lock.checked; }
                else { nativeLock = lock.checked; }
                engineStatus(); rate();
            };
            get('reset').onclick = function () { pitch.value = 0; manualRate(); };
            var bends = [false, false];
            function bendTo(i, down) {
                cancelStarts(); bends[i] = down;
                bend = (Number(bends[1]) - Number(bends[0])) * 2;
                rate();
            }
            ['minus', 'plus'].forEach(function (name, i) {
                releases.push(hold(get(name), function () { bendTo(i, true); },
                    function () { bendTo(i, false); }));
            });
            get('level').oninput = mix;
            function layout() {
                cancelSeek(); painter.cancel();
                transfers.forEach(function (transfer) { transfer(active); });
                if (mixing) {
                    bank.appendChild(get('dj-level-label'));
                    bank.appendChild(meter.bar);
                }
                rate();
                get('set').textContent = active ? 'SET' : 'Set CUE';
                render();
            }
            render(); rate();
            return {meter: meter, follow: trackMaster, releaseLock: releaseLock, cancelStart: cancelStart,
                bending: function () { return bend !== 0; }, snapshot: snapshot, layout: layout, cancelSeek: cancelSeek, cancelMotion: painter.cancel, running: running, report: report, position: position,
                pcmRunning: function () { return audio.mode === 'pcm' && running(); },
                samplePlayback: samplePlayback, resetProbe: probe.interrupt,
                engineStatus: engineStatus, preparePaused: function () { if (audio.paused) { rate(); } },
                resize: resizeLane, overview: wave, lane: host.querySelector('.mx-scope'),
                measure: function () {
                    needleWidth = wave.clientWidth || 0;
                    if (marks && marks.analysis && needleWidth !== overviewWidth) { plot(marks.analysis); }
                    position();
                },
                resumeScan: function () {
                    if (deferred) { deferred = requested = false; analyse(false); }
                },
                redraw: function () { cancelSeek(); painter(marks, span, true); },
                gain: gain, level: get('level'), tempo: function () { return field.disabled ? 0 : tempo(); },
                update: function (id, data) {
                    if (key !== id || !marks) { return; }
                    cancelBeatJump();
                    marks = data;
                    if (document.activeElement !== bpm) { bpm.value = marks.bpm || ''; }
                    if (marks.analysis && !cancelScan) { plot(marks.analysis); showEstimate(); }
                    drawMarks(); rate();
                },
                destroy: function () {
                    window.removeEventListener('pointerup', rangeUp);
                    window.removeEventListener('pointercancel', rangeCancel);
                    cancelSeek(); painter.cancel(); ++serial; abortScan();
                    stop(); resetLoop(); audio.destroy(); meter.destroy(); strip.destroy(); gain.disconnect(); }};
        }
        decks = Array.prototype.map.call(dialog.querySelectorAll('section'), deck);
        // Opening DJ is a user gesture. Start the optional module here; if
        // initialization fails, unlocked PCM remains available immediately.
        support.initialize();
        var idleMeters = false;
        var meterTimer = setInterval(function () {
            if (closed || document.hidden) { return; }
            var a = decks[0].running(), b = decks[1].running();
            if (!a && !b && idleMeters) { return; }
            var now = performance.now();
            decks[0].meter.update(now, a);
            decks[1].meter.update(now, b);
            masterMeter.update(now, a || b);
            idleMeters = !a && !b;
        }, 40);
        var probeTick = 0, probeTimer = setInterval(function () {
            if (closed || document.hidden) { return; }
            if (pcmActive()) { clockGuard.sample(performance.now()); }
            decks.forEach(function (d) { d.samplePlayback(); });
            follow(); if (beatMode) { syncDisplay(); }
            if (++probeTick % 5 === 0) {
                lockStatus();
                if (stats.checked) { decks.forEach(function (d) { d.report(); }); }
            }
        }, 200);
        cross.oninput = volume.oninput = mix;
        mix();
        function releaseAll() { decks.forEach(function (d) { d.cancelSeek(); }); releases.forEach(function (release) { release(); }); }
        function showMix(enabled, mixerView) {
            releaseAll();
            active = enabled;
            mixing = active && !!mixerView;
            stage.classList.toggle('mx-console', mixing);
            translatedIcon(mixerButton, mixing ? 'record-vinyl' : 'sliders', mixing ? 'Switch to Mix' : 'Switch to Mixer',
                mixing ? 'Mix' : 'Mixer');
            clockLoop.stop();
            dialog.classList.toggle('mx-open', active);
            stage.hidden = !active;
            panel.hidden = !active || mixing;
            zoom.hidden = !active;
            translatedIcon(mode, active ? 'gear' : 'record-vinyl', active ? 'Switch to Controls' : 'Switch to Mix',
                active ? 'Controls' : 'Mix');
            crossSlot(active); meterSlot(active);
            monitorSlot(active);
            decks.forEach(function (d) { d.layout(); });
            dialog.scrollTop = 0;
            monitor();
            if (active) { resize(); clockLoop.wake(); }
            else { decks.forEach(function (d) { d.measure(); }); }
        }
        mode.onclick = function () { showMix(!active); };
        mixerButton.onclick = function () { showMix(true, !mixing); };
        zoom.onclick = function () {
            span = span === 8 ? 4 : span === 4 ? 16 : 8;
            zoom.textContent = span + ' s';
            decks.forEach(function (d) { d.redraw(); });
        };
        showMix(true);
        if (window.ResizeObserver) {
            observer = new window.ResizeObserver(function () {
                if (closed) { return; }
                resize();
            });
            decks.forEach(function (d) { observer.observe(d.lane); observer.observe(d.overview); });
        }
        function windowResize() { decks.forEach(function (d) { d.cancelSeek(); }); resize(); }
        window.addEventListener('resize', windowResize);
        document.addEventListener('visibilitychange', visibility);
        window.addEventListener('blur', releaseAll);
        function cleanup() {
            cancelStarts(); unlock(); closed = true; support.close();
            clearInterval(meterTimer); masterMeter.destroy();
            clearInterval(probeTimer); clockGuard.close();
            clockLoop.stop();
            if (observer) { observer.disconnect(); }
            window.removeEventListener('resize', windowResize);
            document.removeEventListener('visibilitychange', visibility);
            window.removeEventListener('blur', releaseAll);
            releaseAll();
            decks.forEach(function (d) { d.destroy(); });
            store.close();
        }
        cleanup.measure = resize;
        return cleanup;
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
                // The standalone DJ directive also runs without the JamStash language module.
                var tr = (scope.$root && scope.$root.tr) || function (key) { return key; };
                dialog.setAttribute('aria-label', tr('DJ Mode'));
                if (globals.settings.Jukebox) { window.alert(tr('Disable Jukebox Mode before opening DJ.')); return; }
                if (!dialog.showModal || !window.AudioContext) { window.alert(tr('DJ requires a modern Web Audio browser.')); return; }
                try {
                    try { ctx = new AudioContext({latencyHint: 'interactive'}); }
                    catch (_) { ctx = new AudioContext(); }
                    if (player.onPlaybackCommand) { player.onPlaybackCommand('pause'); }
                    player.djActive = true;
                    destroy = mixer(dialog, player, globals.settings, ctx, tr);
                    dialog.querySelector('.mx-exit').onclick = function () { dialog.close(); };
                    dialog.showModal();
                    // Measure after opening, including engines without ResizeObserver.
                    destroy.measure();
                } catch (_) { close(); window.alert(tr('Could not start DJ audio.')); }
            }
            dialog.onclose = close;
            element.on('click', open);
            scope.$on('$destroy', function () { element.off('click', open); close(); dialog.remove(); });
        }};
    }]);
}());
