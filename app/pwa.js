/* A PWA shell is optional; no cache of API data or media. */
(function () {
    'use strict';
    if ('serviceWorker' in navigator && window.isSecureContext) {
        window.addEventListener('load', function () {
            navigator.serviceWorker.register('sw.js').catch(function () { /* ordinary web mode remains available */ });
        });
    }
}());
