#!/usr/bin/env python3
"""Real Worker, media decode, canvas and IndexedDB regression, no Airsonic account.

Default: test a fresh Grunt dist at /app/jamstash/. --source is a preliminary
directive-only fixture and is not sufficient for release. Local HTTPS.
"""
import argparse
import json
import math
import os
import runpy
import shutil
import ssl
import subprocess
import threading
import wave
from array import array
from functools import partial
from http.server import ThreadingHTTPServer
from pathlib import Path
from tempfile import TemporaryDirectory
from playwright.sync_api import sync_playwright

ROOT = Path(__file__).resolve().parents[1]
ENGINE = runpy.run_path(str(ROOT / 'tools/dj-engine-smoke.py'))
from browser_targets import browser_options, launch, verify_version


def make_tracks(root):
    tracks = []
    for i, (tempo, phase, tag) in enumerate([(120, .237, 120), (173.32, .193, 86.66)]):
        rate, seconds = 24000, 28
        name = f'beat-{i}.wav'
        period = 60 / tempo
        pcm = array('h')
        for n in range(rate * seconds):
            t = n / rate - phase
            p = t % period
            x = math.sin(2 * math.pi * (58 * p + 1 - math.exp(-p * 50))) * math.exp(-p * 24)
            pcm.append(round(20000 * x) if t >= 0 else 0)
        if os.sys.byteorder != 'little':
            pcm.byteswap()
        with wave.open(str(root / name), 'wb') as f:
            f.setparams((1, 2, rate, 0, 'NONE', 'raw'))
            f.writeframes(pcm.tobytes())
        tracks.append(dict(name=f'Beat {i}', artist='Fixture', url=name,
                           id=i, duration=seconds, bpm=tag))
    return tracks


READ = """async id => {
    const db = await new Promise((resolve,reject)=>{
        const r=indexedDB.open('jamstash-dj',1);
        r.onupgradeneeded=()=>r.result.createObjectStore('tracks');
        r.onsuccess=()=>resolve(r.result); r.onerror=reject;
    });
    try {
        const records = await new Promise((resolve,reject)=>{
            const tx=db.transaction('tracks'), store=tx.objectStore('tracks');
            const r=store.openCursor(), out=[];
            r.onsuccess=()=>{const c=r.result;if(c){
                if(JSON.parse(c.key)[3]===id) out.push(c.value); c.continue();
            }else resolve(out);};r.onerror=reject;
        });
        return records.length ? records[0] : null;
    } finally { db.close(); }
}"""


def state(page, track, predicate):
    page.wait_for_function(f'async id => {{const m=await ({READ})(id);return m&&({predicate});}}',
                           arg=track, timeout=120000)
    return page.evaluate(READ, track)


def near(actual, expected, error=.025):
    assert abs(actual - expected) <= error, (actual, expected, error)


def phase(grid, time):
    return grid['anchorSec'] + round((time - grid['anchorSec']) * grid['bpm'] / 60) * 60 / grid['bpm']


def open_dj(page, tracks, source):
    if not source:
        page.wait_for_function("window.angular && angular.element(document.documentElement).injector()")
        page.evaluate("""tracks=>{
            const inj=angular.element(document.documentElement).injector();
            inj.get('player').queue=tracks;
        }""", tracks)
        if not page.locator('[dj-mode]').is_visible():
            page.locator('#menu-toggle').click()
        page.locator('[dj-mode]').click()
    else:
        page.locator('#open').click()
    page.locator('#jam-dj.mx-open').wait_for()
    assert '0.2.12-r1' in page.locator('#jam-dj header b').inner_text()
    page.locator('.mx-mode').click()


def control(page, deck, selector):
    return page.locator('#jam-dj section').nth(deck).locator(selector)


def load(page, deck, touch):
    button = control(page, deck, '.load')
    button.tap() if touch else button.click()
    page.wait_for_function("""i=>{
        const el=document.querySelectorAll('#jam-dj section')[i];
        return !el.querySelector('.play').disabled &&
            el.querySelector('.dj-scan').textContent==='Rescan' &&
            el.querySelector('.dj-info').textContent.startsWith('Detected');
    }""", arg=deck, timeout=120000)


def test(page, url, tracks, source, touch, screenshot):
    def press(locator):
        locator.tap() if touch else locator.click()

    errors, failures = [], []
    page.on('pageerror', lambda err: errors.append(str(err)))
    page.on('response', lambda r: failures.append((r.url, r.status))
            if '/player/dj-' in r.url and r.status >= 400 else None)
    page.goto(url)
    assert page.evaluate('isSecureContext')
    await_seed = """async song=>{
        const db=await new Promise((resolve,reject)=>{
            const r=indexedDB.open('jamstash-dj',1);
            r.onupgradeneeded=()=>r.result.createObjectStore('tracks');
            r.onsuccess=()=>resolve(r.result);r.onerror=reject;
        });
        const username=window.angular.element ?
            angular.element(document.documentElement).injector().get('globals').settings.Username : 'fixture';
        const u=new URL(song.url,document.baseURI);
        await new Promise((resolve,reject)=>{
            const tx=db.transaction('tracks','readwrite');
            tx.objectStore('tracks').put({cue:2.5,hot:[3.5],bpm:song.bpm,
                grid:{version:1,bpm:song.bpm,anchorSec:.01,beatsPerBar:4,manual:false},
                analysis:{scanVersion:3,bpm:173.32,seconds:song.duration,
                    grid:{version:1,bpm:173.32,anchorSec:.01,beatsPerBar:4,manual:false},
                    peaks:new Uint8Array(1600),detail:new Uint8Array(2800)}},
                JSON.stringify([u.origin,u.pathname,username,song.id]));
            tx.oncomplete=resolve;tx.onerror=reject;
        });
        db.close();
    }"""
    if not source:
        page.wait_for_function("window.angular && angular.element(document.documentElement).injector()")
    page.evaluate(await_seed, tracks[1])
    open_dj(page, tracks, source)
    load(page, 0, touch)
    load(page, 1, touch)
    for i, (bpm, offset) in enumerate([(120, .237), (173.32, .193)]):
        m = state(page, i, 'm.analysis && m.analysis.scanVersion===4 && m.grid')
        near(m['grid']['bpm'], bpm,.025)
        for n in [0, 40]:
            t = offset + n*60/bpm
            near(phase(m['grid'], t), t)
    b = state(page, 1, 'm.grid')
    assert b['bpm'] == 86.66
    assert b['cue'] == 2.5 and b['hot'][0] == 3.5
    assert 'deck 86.66' in control(page, 1, '.grid-info').inner_text()
    press(control(page, 1, '.dj-use'))
    b = state(page, 1, 'm.bpm===m.grid.bpm')
    assert not b['grid']['manual']
    a = page.locator('#jam-dj section').nth(0)
    # Compare real raster output to verify the toggle, not only label changes.
    a.locator('.dj-wave').scroll_into_view_if_needed()
    before = a.locator('canvas.dj-peaks').evaluate('c=>c.toDataURL()')
    press(a.locator('.grid-toggle'))
    after = a.locator('canvas.dj-peaks').evaluate('c=>c.toDataURL()')
    assert before != after, 'Overview did not change with GRID OFF'
    press(a.locator('.grid-toggle'))
    assert before == a.locator('canvas.dj-peaks').evaluate('c=>c.toDataURL()')
    # Commit a seek using the same range handlers as the UI.
    a.locator('.seek').evaluate("""el=>{
        el.value='5.43';el.dispatchEvent(new Event('input',{bubbles:true}));
        el.dispatchEvent(new Event('change',{bubbles:true}));
    }""")
    page.wait_for_function("Math.abs(+document.querySelector('#jam-dj section .dj-wave').getAttribute('aria-valuenow')-5.43)<.03")
    press(a.locator('.set'))
    press(a.locator('.pad').nth(0))
    press(a.locator('.grid-set'))
    initial = state(page, 0, 'm.grid.manual')
    near(initial['grid']['anchorSec'], 5.43)
    press(a.locator('.grid-right'))
    shifted = state(page, 0, f'm.grid.anchorSec>{initial["grid"]["anchorSec"]}')
    near(shifted['grid']['anchorSec'], initial['grid']['anchorSec']+.01, .001)
    press(a.locator('.grid-left'))
    state(page, 0, f'Math.abs(m.grid.anchorSec-{initial["grid"]["anchorSec"]})<.001')
    press(a.locator('.grid-faster'))
    state(page, 0, 'm.grid.bpm===120.01 && m.bpm===120.01')
    press(a.locator('.grid-toggle'))
    edited = state(page, 0, 'm.gridVisible===false && m.grid.manual')
    assert edited['hot'][0] is not None
    press(a.locator('.dj-scan'))
    page.wait_for_function("""()=>{const a=document.querySelector('#jam-dj section');
        return a.querySelector('.dj-scan').textContent==='Rescan' &&
               a.querySelector('.dj-info').textContent.startsWith('Detected');}""", timeout=120000)
    rescanned = state(page, 0, 'm.grid && m.grid.manual')
    for key in ['grid', 'gridVisible', 'bpm', 'cue', 'hot']:
        assert rescanned[key] == edited[key], key
    press(page.locator('.mx-exit'))
    page.reload()
    open_dj(page, tracks, source)
    load(page, 0, touch)
    restored = state(page, 0, 'm.grid && m.grid.manual')
    for key in ['grid', 'gridVisible', 'bpm', 'cue', 'hot']:
        assert restored[key] == edited[key], key
    assert a.locator('.grid-toggle').inner_text() == 'GRID OFF'
    press(a.locator('.grid-auto'))
    restored = state(page, 0, 'm.grid && !m.grid.manual')
    near(restored['grid']['bpm'],120)
    assert restored['grid'] == restored['analysis']['grid']
    press(a.locator('.grid-toggle'))
    state(page, 0, 'm.gridVisible===true')
    load(page, 1, touch)
    # Mix waveform and overview must remain available after the editor.
    press(page.locator('.mx-mode'))
    original = page.viewport_size
    for width,height in [(375,667),(667,375),(1366,768)]:
        page.set_viewport_size(dict(width=width,height=height))
        page.wait_for_function("""()=>{let d=document.querySelector('#jam-dj.mx-open');
            return d && d.querySelector('.mx-A .mx-scope').clientWidth>0;}""")
        assert page.locator('#jam-dj.mx-open').evaluate("""d=>{
            return [...d.querySelectorAll('.mx-play .play,.mx-scope,.mx-bend button,.mx-cue button,.mx-cross .cross')].every(n=>{
                const r=n.getBoundingClientRect();return r.width>0&&r.height>0&&r.left>=-1&&r.top>=-1&&r.right<=innerWidth+1&&r.bottom<=innerHeight+1;
            });
        }"""), (width,height)
        if screenshot:
            page.screenshot(path=str(screenshot / f'{width}x{height}.png'))
    page.set_viewport_size(original)
    # Playback and drag/tap seeking still advance the same source-time clock.
    play=page.locator('.mx-A .play')
    play.tap() if touch else play.click()
    page.wait_for_function("document.querySelector('.mx-A .play').getAttribute('aria-label')==='Pause A'")
    value=float(page.locator('.mx-A .dj-wave').get_attribute('aria-valuenow'))
    page.wait_for_function("t=>+document.querySelector('.mx-A .dj-wave').getAttribute('aria-valuenow')>t+.15", arg=value)
    play.tap() if touch else play.click()
    assert not errors, errors
    assert not failures, failures
    press(page.locator('.mx-exit'))


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    browser_options(parser)
    parser.add_argument('--source', action='store_true')
    parser.add_argument('--screenshots', type=Path)
    args = parser.parse_args()
    with TemporaryDirectory() as folder, sync_playwright() as pw:
        root = Path(folder) / 'app/jamstash'
        root.mkdir(parents=True)
        if args.source:
            (root / 'player').mkdir()
            for name in ('dj.js','dj.css','dj-analysis.js','dj-beatgrid.js'):
                shutil.copyfile(ROOT/'app/player'/name,root/name)
            for name in ('dj-worker.js','dj-beatgrid.js','dj-keylock.js'):
                shutil.copyfile(ROOT/'app/player'/name,root/'player'/name)
        else:
            shutil.copytree(ROOT/'dist',root,dirs_exist_ok=True)
            for name in ('dj-worker.js','dj-beatgrid.js','dj-keylock.js'):
                assert (root/'player'/name).read_bytes() == (ROOT/'app/player'/name).read_bytes(), f'Stale dist/player/{name}'
        tracks = make_tracks(root)
        if args.source:
            (root/'index.html').write_text(ENGINE['HTML'].replace('__TRACKS__',json.dumps(tracks)),encoding='utf-8')
        cert=Path(folder)/'cert.pem'; key=Path(folder)/'key.pem'
        subprocess.run(['openssl','req','-x509','-newkey','rsa:2048','-nodes','-days','1',
            '-subj','/CN=localhost','-addext','subjectAltName=IP:127.0.0.1',
            '-keyout',str(key),'-out',str(cert)],check=True,stdout=subprocess.DEVNULL,stderr=subprocess.DEVNULL)
        server=ThreadingHTTPServer(('127.0.0.1',0),partial(ENGINE['Handler'],directory=folder))
        tls=ssl.SSLContext(ssl.PROTOCOL_TLS_SERVER);tls.load_cert_chain(cert,key)
        server.socket=tls.wrap_socket(server.socket,server_side=True)
        threading.Thread(target=server.serve_forever,daemon=True).start()
        try:
            browser=launch(pw,args)
            with browser:
                print(f'{args.browser} {browser.version}; {"SOURCE ONLY" if args.source else "DIST"}',flush=True)
                if args.browser != 'msedge':
                    verify_version(browser,args)
                touch=args.browser=='webkit'
                context=browser.new_context(viewport={'width':375 if touch else 1366,'height':667 if touch else 768},
                    device_scale_factor=2 if touch else 1,has_touch=touch,is_mobile=touch,ignore_https_errors=True)
                page=context.new_page();page.set_default_timeout(20000)
                url=f'https://127.0.0.1:{server.server_port}/app/jamstash/'
                if args.browser == 'msedge':
                    page.goto(url)
                    verify_version(browser,args,page)
                if args.screenshots: args.screenshots.mkdir(parents=True,exist_ok=True)
                try:
                    test(page,url,tracks,args.source,touch,args.screenshots)
                except Exception:
                    print('Analysis:',page.locator('.dj-info').all_text_contents(),flush=True)
                    print('Grid:',page.locator('.grid-info').all_text_contents(),flush=True)
                    raise
                print('Beat Grid regression PASS',flush=True)
        finally:
            server.shutdown();server.server_close()


if __name__=='__main__':
    main()
