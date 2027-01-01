// Node 18+. Exercise the real language resources, Settings controller and save/reset paths.
'use strict';
const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');
const exporter = require('../app/subsonic/playlist-export.js');
const globals = {}, page = {}, root = {}, scope = {};
let saved, watch, controller;
const moduleStub = {
    service(key, args) { args.at(-1).call(globals, exporter); return this; },
    factory() { return this; },
    run(args) { args.at(-1)(root, globals, [{documentElement: page}]); },
    controller(key, args) { controller = args.at(-1); }
};
const env = {angular:{module:()=>moduleStub}, window:{matchMedia:()=>({matches:false})}};
function read(file) { return fs.readFileSync(__dirname + '/../app/' + file, 'utf8'); }
root.$watch = (name, callback) => { assert.equal(name, 'settings.Language'); watch = callback; };
for (const file of ['settings/settings-service.js','common/language.js','settings/settings.js']) {
    vm.runInNewContext(read(file), env);
}
assert.equal(globals.settings.Language, 'en');
assert.equal(root.tr('Download audio'), 'Download audio');
const noop = () => {};
root.hideQueue = root.showQueue = scope.$watch = noop;
scope.loadSettings = () => Object.assign(globals.settings, saved);
controller(root, scope, {search:()=>({})}, {switchTheme:noop}, globals,
    {isSupported:()=>false, updateMessage:noop},
    {saveQueue:noop, deleteTrackPosition:noop, deleteQueue:noop, saveSettings:s=>{saved=JSON.parse(JSON.stringify(s));}, deleteSettings:()=>{saved=null;}},
    {}, exporter);
// Settings links directly to the maintained repository without the old log UI.
const settingsTemplate = read('settings/settings.html');
assert.match(settingsTemplate, /<a href="https:\/\/github\.com\/tknr\/Jamstash" target="_blank" rel="noopener noreferrer">/);
assert.doesNotMatch(settingsTemplate, /id="ChangeLog"|changeLogShowMore|ng-repeat="o in changeLog"/);
assert.equal(scope.changeLogShowMore, undefined);
scope.settings.Language = 'ja';
scope.save();
scope.settings.Language = 'en';
scope.loadSettings();
watch(scope.settings.Language);
assert.equal(page.lang, 'ja');
assert.equal(root.tr('Download audio'), '音声をダウンロード');
assert.equal(root.tr('Save ZIP'), 'ZIP を保存');
assert.equal(root.tr('Settings'), '設定');
assert.equal(root.tr('Untranslated'), 'Untranslated');
assert.equal(root.tr('2 tracks · 1.0 MiB'), '2 曲 · 1.0 MiB');
for (const file of ['index.html','settings/settings.html','subsonic/subsonic.html','queue/queue.html',
    'common/songs.html','archive/archive.html','player/player.html','podcasts/podcasts.html']) {
    for (const match of read(file).matchAll(/\$root\.tr\('([^']+)'\)/g)) {
        assert.notEqual(root.tr(match[1]), match[1], match[1]);
    }
}
scope.reset();
watch(scope.settings.Language);
assert.equal(page.lang,'en');
assert.equal(root.tr('Settings'), 'Settings');
console.log('Language defaults, Japanese resources, save/reload and reset passed');
