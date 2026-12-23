/* Validate the static-list builder independently of the live service worker. */
'use strict';
const assert = require('node:assert/strict');
const fs = require('fs');
const os = require('os');
const path = require('path');
const vm = require('vm');
const build = require('./pwa-build');
const app = path.join(__dirname, '../app');
const root = fs.mkdtempSync(path.join(os.tmpdir(),'jamstash-pwa-'));
function write(name, value) {
    const target = path.join(root,name);
    fs.mkdirSync(path.dirname(target),{recursive:true});
    fs.writeFileSync(target,value);
}
function read(name) {return fs.readFileSync(path.join(root,name),'utf8');}
function manifest() {
    const context = vm.createContext({URL, self:{registration:{scope:'https://fixture.invalid/app/jamstash/'},addEventListener(){}}});
    vm.runInContext(read('sw.js'),context);
    return vm.runInContext('({assets:STATIC,version})',context);
}
try {
    for (const name of ['manifest.webmanifest','images/pwa-180.png','images/pwa-192.png','images/pwa-512.png','FONT-AWESOME-LICENSE.txt']) {
        write(name,fs.readFileSync(path.join(app,name)));
    }
    write('index.html','<link rel="apple-touch-icon" href="images/pwa-180.png">');
    write('scripts/scripts.min.abc.js','fixture');
    write('styles/concat.min.def.css','a{}');
    for (const name of ['dj-worker','dj-beatgrid','dj-keylock']) write('player/'+name+'.js','fixture');
    write('player/player.html','fixture');
    for (const name of ['rest/probe.json','audio/track.wav','credentials.json','styles/leak.txt','scripts/test.js.map','private.html']) write(name,'not static shell');
    const sw = path.join(app,'sw.js');
    const count=build(root,sw);
    const first=manifest();
    assert.equal(count,first.assets.length);
    assert(first.assets.includes('./images/pwa-512.png') && first.assets.includes('./player/dj-beatgrid.js'));
    assert(first.assets.includes('./FONT-AWESOME-LICENSE.txt'));
    assert(!first.assets.some(name=>/rest|audio|credentials|leak|\.map|private/.test(name)));
    build(root,sw);
    assert.equal(manifest().version,first.version);
    write('scripts/scripts.min.abc.js','new content');
    build(root,sw);
    assert.notEqual(manifest().version,first.version);
    fs.unlinkSync(path.join(root,'images/pwa-512.png'));
    assert.throws(()=>build(root,sw), /pwa-512/);
    write('images/pwa-512.png',fs.readFileSync(path.join(app,'images/pwa-192.png')));
    assert.throws(()=>build(root,sw), /Invalid PWA icon size/);
    console.log('PWA build: stable icons, exact allowlist, deterministic cache revision, missing/invalid icon guards PASS');
} finally {fs.rmSync(root,{recursive:true,force:true});}
