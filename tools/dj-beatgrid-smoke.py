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


def assert_icon(locator, name):
    svg = locator.locator(f'svg[data-dj-icon="{name}"]')
    assert svg.count() == 1 and svg.is_visible(), name
    assert svg.evaluate("""e=>e.namespaceURI==='http://www.w3.org/2000/svg' &&
        e.getAttribute('aria-hidden')==='true' && e.getAttribute('focusable')==='false' &&
        e.querySelector('path').getAttribute('d').length>10 &&
        getComputedStyle(e).fill===getComputedStyle(e).color &&
        getComputedStyle(e).pointerEvents==='none' &&
        e.getBoundingClientRect().width>0"""), name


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
    assert '0.2.18-r3' in page.locator('#jam-dj header b').text_content()
    assert_icon(page.locator('.mx-mode'), 'gear')
    assert_icon(page.locator('.mx-mixer'), 'sliders')
    assert_icon(page.locator('.mx-exit'), 'xmark')
    assert page.locator('.mx-mode').get_attribute('aria-label') == 'Switch to Controls'
    assert all(page.locator(f'.mx-tools-{side} .lock').is_disabled() for side in ['a','b'])
    page.locator('.mx-mode').click()
    assert_icon(page.locator('.mx-mode'), 'record-vinyl')
    assert_icon(page.locator('.mx-mixer'), 'sliders')
    assert page.locator('.mx-mode').get_attribute('aria-label') == 'Switch to Mix'


def control(page, deck, selector):
    return page.locator('#jam-dj section').nth(deck).locator(selector)


def load(page, deck, touch, engine='stream'):
    if engine is not None:
        control(page, deck, '.dj-engine').select_option(engine)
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

    errors, failures, dialogs = [], [], []
    def unexpected_dialog(dialog):
        dialogs.append(dialog.type)
        dialog.accept()
    page.on('dialog', unexpected_dialog)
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
    # Check the actual untouched default through Load, not just option order.
    for i in range(2):
        selector = control(page, i, '.dj-engine')
        assert selector.input_value() == 'pcm'
        assert selector.locator('option').evaluate_all('options=>options.map(o=>o.value)') == ['pcm','pcm-hq','stream','local']
        assert control(page, i, '.lock').is_disabled()
    load(page, 0, touch, engine=None)
    assert 'PCM 24 kHz' in control(page, 0, '.dj-engine-now').inner_text()
    press(page.locator('.mx-mode'))
    assert page.locator('.mx-tools-b .lock').is_disabled()
    pcm_lock=page.locator('.mx-tools-a .lock')
    # PCM lock can only be enabled if the optional worklet is ready.
    if pcm_lock.is_enabled():
        assert not pcm_lock.is_checked()
        press(pcm_lock)
        assert pcm_lock.is_checked()
        press(pcm_lock)
    press(page.locator('.mx-mode'))
    # The existing stream clock regression is independent of PCM audio-clock
    # support in headless test environments.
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
    # Quantize is deck-local. The exact saved positions are source-time
    # beat coordinates, even if the other deck's tag BPM is different.
    def set_position(deck, t):
        deck.locator('.seek').evaluate("(el,t)=>{el.value=t;el.oninput();el.onchange()}", str(t))
        page.wait_for_function("([i,t])=>Math.abs(+document.querySelectorAll('#jam-dj section .dj-wave')[i].getAttribute('aria-valuenow')-t)<.03",
                               arg=[0 if deck==a else 1,t])
    assert a.locator('.dj-jump-size option').evaluate_all('o=>o.map(x=>+x.value)') == [1,2,4,8,16,32,64]
    assert a.locator('.dj-quantize').get_attribute('aria-pressed') == 'false'
    set_position(a,5.43)
    press(a.locator('.dj-quantize'))
    assert control(page,1,'.dj-quantize').get_attribute('aria-pressed') == 'false'
    press(a.locator('.set'))
    press(a.locator('.pad').nth(1))
    snapped = state(page,0,'m.hot[1]!=null')
    near(snapped['cue'], phase(snapped['grid'],5.43), .001)
    near(snapped['hot'][1], snapped['cue'], .001)
    a.locator('.dj-jump-size').select_option('4')
    press(a.locator('.dj-jump-forward'))
    target=snapped['cue']+4*60/snapped['grid']['bpm']
    page.wait_for_function("t=>Math.abs(+document.querySelector('#jam-dj section .dj-wave').getAttribute('aria-valuenow')-t)<.03", arg=target)
    press(a.locator('.dj-jump-back'))
    page.wait_for_function("t=>Math.abs(+document.querySelector('#jam-dj section .dj-wave').getAttribute('aria-valuenow')-t)<.03", arg=snapped['cue'])
    press(a.locator('.dj-quantize'))
    set_position(a,5.43)
    press(a.locator('.dj-jump-forward'))
    page.wait_for_function("Math.abs(+document.querySelector('#jam-dj section .dj-wave').getAttribute('aria-valuenow')-7.43)<.03")
    # Exact same per-deck controls and per-deck jump selection in Mix.
    a.locator('.dj-quantize').evaluate("el=>el.dataset.shared='quantize'")
    press(page.locator('.mx-mode'))
    assert page.locator('.mx-A .dj-quantize').get_attribute('data-shared') == 'quantize'
    assert page.locator('.mx-A .dj-jump-size').input_value()=='4'
    page.locator('.mx-panel').select_option('hot')
    assert page.locator('.mx-A .pad').count()==4 and page.locator('.mx-A .pad').first.is_visible()
    assert not page.locator('.mx-A .dj-jump-forward').is_visible()
    page.locator('.mx-panel').select_option('jump')
    press(page.locator('.mx-mode'))
    print('Deck Quantize, CUE/Hot Cue, Beat Jump 1–64 and switchable Mix panel PASS',flush=True)
    # Native Stream loops use bounded seeking (PCM is sample-clocked in
    # the engine test). Manual endpoints follow Quantize, not wall time.
    set_position(a,5.43)
    press(a.locator('.dj-quantize'))
    press(a.locator('.dj-loop-in'))
    set_position(a,7.43)
    press(a.locator('.dj-loop-out'))
    assert a.locator('.dj-loop-range').is_visible()
    assert a.locator('.dj-loop-auto').get_attribute('aria-pressed')=='true'
    actual_duration=float(a.locator('.dj-loop-range').evaluate("el=>parseFloat(el.style.width)"))*tracks[0]['duration']/100
    near(actual_duration,2,.004)
    press(a.locator('.dj-loop-half'))
    new_duration=float(a.locator('.dj-loop-range').evaluate("el=>parseFloat(el.style.width)"))*tracks[0]['duration']/100
    near(new_duration,1,.004)
    press(a.locator('.dj-loop-double'))
    press(a.locator('.dj-loop-exit'))
    assert a.locator('.dj-loop-auto').get_attribute('aria-pressed')=='false'
    press(a.locator('.dj-loop-re'))
    assert a.locator('.dj-loop-auto').get_attribute('aria-pressed')=='true'
    press(a.locator('.dj-loop-exit'))
    set_position(a,5.43)
    assert a.locator('.dj-loop-size option[value="1"]').is_disabled()
    a.locator('.dj-loop-size').select_option('4')
    press(a.locator('.dj-loop-auto'))
    start=phase(snapped['grid'],5.43)
    assert a.locator('.dj-loop-range').evaluate("el=>el.classList.contains('active')")
    loop_start=float(a.locator('.dj-loop-range').evaluate("el=>parseFloat(el.style.left)"))*tracks[0]['duration']/100
    near(loop_start,start,.003)
    before_time=float(a.locator('.dj-wave').get_attribute('aria-valuenow'))
    assert start-.03<=before_time<=start+2+.03
    page.evaluate("""()=>{
        const p=Object.getOwnPropertyDescriptor(HTMLMediaElement.prototype,'currentTime');
        window.djLoopSeeks=[];
        Object.defineProperty(HTMLMediaElement.prototype,'currentTime',{configurable:true,get:p.get,
            set(v){window.djLoopAudio=this;window.djLoopSeeks.push({target:v,old:p.get.call(this),paused:this.paused,seeking:this.seeking,t:performance.now()});return p.set.call(this,v)}});
    }""")
    press(a.locator('.play'))
    # Each write must have come from OUT, not a failed seek retry.
    # Verify actual landed position before pausing, not just setter calls.
    page.wait_for_function("t=>djLoopSeeks.filter(s=>s.old>=t+1.99 && Math.abs(s.target-t)<.005).length>=2 && !djLoopAudio.seeking && djLoopAudio.currentTime>=t-.04 && djLoopAudio.currentTime<t+1.8",arg=start,timeout=18000)
    press(a.locator('.play'))
    try:
        page.wait_for_function("t=>djLoopAudio.paused&&!djLoopAudio.seeking&&djLoopAudio.currentTime>=t-.04&&djLoopAudio.currentTime<=t+2.04",arg=start,timeout=12000)
    except Exception:
        print('Native loop diagnostics:',page.evaluate("()=>({seeks:djLoopSeeks,state:[djLoopAudio.paused,djLoopAudio.seeking,djLoopAudio.currentTime],button:document.querySelector('#jam-dj section .play').textContent,status:document.querySelector('#jam-dj section .dj-deck-status').textContent})"),flush=True)
        raise
    page.wait_for_function("t=>{const p=+document.querySelector('#jam-dj section .dj-wave').getAttribute('aria-valuenow');return p>=t-.04&&p<=t+2.04}",arg=start,timeout=12000)
    assert a.locator('.dj-loop-auto').get_attribute('aria-pressed')=='true'
    press(a.locator('.dj-loop-exit'))
    assert not a.locator('.dj-loop-re').is_disabled()
    press(a.locator('.dj-quantize'))
    press(page.locator('.mx-mode'))
    # Real clicks/taps on the shared controls. Visibility alone misses
    # a canvas painted over the transport row (the 0.2.14 regression).
    page.locator('.mx-panel').select_option('loop')
    ma=page.locator('.mx-A')
    mb=page.locator('.mx-B')
    for m in (ma,mb):
        press(m.locator('.dj-loop-auto'))
        assert m.locator('.dj-loop-auto').get_attribute('aria-pressed')=='true'
        press(m.locator('.dj-loop-exit'))
        assert m.locator('.dj-loop-auto').get_attribute('aria-pressed')=='false'
        press(m.locator('.dj-loop-re'))
        assert m.locator('.dj-loop-auto').get_attribute('aria-pressed')=='true'
        press(m.locator('.dj-loop-exit'))
    page.locator('.mx-panel').select_option('loop-edit')
    def mix_seek(t):
        wave=ma.locator('.dj-wave')
        box=wave.bounding_box()
        point={'x':box['width']*t/tracks[0]['duration'],'y':box['height']/2}
        wave.tap(position=point) if touch else wave.click(position=point)
        page.wait_for_function("t=>Math.abs(+document.querySelector('.mx-A .dj-wave').getAttribute('aria-valuenow')-t)<.15",arg=t)
    press(ma.locator('.dj-quantize'))
    mix_seek(5.43)
    press(ma.locator('.dj-loop-in'))
    assert ma.locator('.dj-loop-in-marker').is_visible()
    mix_seek(7.43)
    press(ma.locator('.dj-loop-out'))
    assert ma.locator('.dj-loop-auto').get_attribute('aria-pressed')=='true'
    press(ma.locator('.dj-loop-half'))
    near(float(ma.locator('.dj-loop-range').evaluate("el=>parseFloat(el.style.width)"))*tracks[0]['duration']/100,1,.005)
    press(ma.locator('.dj-loop-double'))
    near(float(ma.locator('.dj-loop-range').evaluate("el=>parseFloat(el.style.width)"))*tracks[0]['duration']/100,2,.005)
    press(ma.locator('.dj-quantize'))
    page.locator('.mx-panel').select_option('loop')
    press(ma.locator('.dj-loop-exit'))
    page.locator('.mx-panel').select_option('jump')
    press(page.locator('.mx-mode'))
    print('Auto/Manual IN/OUT, Q, ×2/÷2, EXIT/RELOOP, native playback wraps and actual Mix clicks/taps PASS',flush=True)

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
    if not source:
        assert page.evaluate('window.onbeforeunload === null')
        assert page.evaluate("angular.element(document.documentElement).injector().get('player').queue.length > 0")
    page.reload()
    assert not dialogs, dialogs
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
    if screenshot:
        page.screenshot(path=str(screenshot / 'controls.png'))
    # Verify actual controls are moved rather than duplicated.
    for i in range(2):
        control(page, i, '.lock').evaluate("el=>el.dataset.shared='lock'")
        control(page, i, '.level').evaluate("el=>el.dataset.shared='level'")
    page.locator('.mx-stats').evaluate("el=>el.dataset.shared='monitor'")
    press(page.locator('.mx-mode'))
    mixer=page.locator('.mx-mixer')
    press(mixer)
    assert page.locator('.mx-console').is_visible()
    assert not page.locator('.mx-panel').is_visible()
    for side in ('A','B'):
        row=page.locator(f'.mx-{side} .dj-eq')
        for name in ['High','Mid','Low','Filter','Gain']:
            slider=row.locator('.dj-eq-'+name.lower())
            slider.fill('5' if side=='A' else '-4')
            assert slider.get_attribute('aria-label')==f'Deck {side} {name}'
    kills=page.locator('.dj-kills button')
    assert kills.count()==6
    for i in [0,2,4]:
        press(kills.nth(i))
    assert 'dj-kill-active' in mixer.get_attribute('class')
    press(page.locator('.mx-mode'))
    assert page.locator('section .dj-eq').count()==0
    press(mixer)
    for i,side in enumerate('AB'):
        bank=page.locator(f'.mx-{side} .dj-eq')
        sliders=bank.locator('.dj-knob input')
        assert sliders.evaluate_all('(els)=>els.map(e=>Number(e.value))') == [5 if i==0 else -4]*5
        for j,button in enumerate(bank.locator('.dj-kills button').all()):
            assert button.get_attribute('aria-pressed')==str((3*i+j)%2==0).lower()
            if (3*i+j)%2==0:
                press(button)
        for button in bank.locator('.dj-eq-row button').all():
            press(button)
        assert sliders.evaluate_all('(els)=>els.every(e=>e.value==="0")')
    assert 'dj-kill-active' not in mixer.get_attribute('class')
    knob=page.locator('.mx-A .band-mid .dj-knob')
    knob.hover()
    page.mouse.down()
    page.mouse.move(10,0,steps=4)
    page.mouse.up()
    assert float(knob.locator('input').input_value())>0
    press(page.locator('.mx-A .band-mid button'))
    press(mixer)
    page.locator('.mx-panel').select_option('jump')
    monitor = page.locator('.mx-monitor .mx-stats')
    assert monitor.get_attribute('data-shared') == 'monitor'
    assert_icon(page.locator('.mx-monitor .dj-monitor-label'), 'chart-line')
    assert monitor.get_attribute('aria-label') == 'Performance monitor'
    press(monitor)
    assert page.locator('.mx-diagnostics').is_visible()
    press(monitor)
    assert page.locator('.mx-diagnostics').is_hidden()
    page.evaluate("""()=>{
        const original=AudioParam.prototype.setTargetAtTime;
        window.testGainTargets=[];
        AudioParam.prototype.setTargetAtTime=function(value,...args){
            window.testGainTargets.push(value);
            return original.call(this,value,...args);
        };
    }""")
    for i, side in enumerate(['a','b']):
        lock=page.locator(f'.mx-tools-{side} .lock')
        level=page.locator(f'.mx-tools-{side} .level')
        assert lock.get_attribute('data-shared') == 'lock'
        assert level.get_attribute('data-shared') == 'level'
        assert lock.is_enabled()
        initial_lock=lock.is_checked()
        label=page.locator(f'.mx-tools-{side} .dj-lock-label')
        assert_icon(label, 'lock' if initial_lock else 'lock-open')
        assert_icon(page.locator(f'.mx-tools-{side} .dj-level-label'), 'volume-high')
        press(lock)
        assert lock.is_checked() != initial_lock
        assert_icon(label, 'lock-open' if initial_lock else 'lock')
        assert label.locator(f'svg[data-dj-icon="{"lock" if initial_lock else "lock-open"}"]').is_hidden()
        level.fill(str(37 + 21*i))
        assert int(level.input_value()) == 37 + 21*i
        # Center crossfader = equal-power weight sqrt(0.5) on each deck.
        assert page.evaluate("v=>testGainTargets.some(x=>Math.abs(x-v)<.00001)",
                             (37 + 21*i) / 100 * math.sqrt(.5))
    press(page.locator('.mx-mode'))
    for i in range(2):
        assert control(page,i,'.lock').get_attribute('data-shared') == 'lock'
        assert not control(page,i,'.lock').is_checked()
        assert int(control(page,i,'.level').input_value()) == 37 + 21*i
    assert not page.locator('.mx-options .mx-stats').is_checked()
    press(page.locator('.mx-options .mx-stats'))
    press(page.locator('.mx-mode'))
    assert monitor.is_checked() and page.locator('.mx-diagnostics').is_visible()
    press(monitor)
    print('Default PCM Eco / shared Monitor, Lock and Level controls PASS',flush=True)
    # Mix waveform and transport remain visible on compact displays.
    assert page.locator('.mx-sync-mode').inner_text() == 'Tempo'
    press(page.locator('.mx-sync-mode'))
    assert page.locator('.mx-phase').inner_text() == '—'
    page.locator('.mx-sync-master').select_option('B')
    press(page.locator('.mx-mode'))
    assert page.locator('.mx-sync-master').input_value() == 'B'
    press(page.locator('.mx-mode'))
    page.locator('.mx-sync-master').select_option('auto')
    original = page.viewport_size
    for width,height in [(375,667),(375,540),(667,375),(667,300),(1366,768)]:
        page.set_viewport_size(dict(width=width,height=height))
        page.wait_for_function("""()=>{let d=document.querySelector('#jam-dj.mx-open');
            return d && d.querySelector('.mx-A .mx-scope').clientWidth>0;}""")
        assert page.locator('#jam-dj.mx-open').evaluate("""d=>{
            return [...d.querySelectorAll('.mx-load .load,.mx-play .play,.mx-scope,.mx-bend button,.mx-cue button,.mx-cross .cross,.mx-tools input,.mx-tools label,.mx-beat-tools .dj-quantize,.mx-beat-tools .dj-jump-tools button,.mx-beat-tools .dj-jump-size')].every(n=>{
                const r=n.getBoundingClientRect();return r.width>0&&r.height>0&&r.left>=-1&&r.top>=-1&&r.right<=innerWidth+1&&r.bottom<=innerHeight+1;
            });
        }"""), (width,height)
        for side in ('A','B'):
            for selector,name in [('.load','folder-open'),('.play','play'),('.minus','minus'),('.plus','plus')]:
                button=page.locator(f'.mx-{side} {selector}')
                assert_icon(button,name)
                assert button.get_attribute('aria-label') and button.get_attribute('title')
        assert page.locator('#jam-dj').evaluate("""d=>[...d.querySelectorAll('.mx-sync-mode,.mx-sync-master,.mx-phase,.mx-zoom,.mx-panel,.mx-stage .sync,.mx-mixer,.mx-mode,.mx-exit,.mx-load .load,.mx-play .play,.mx-bend button')].every(n=>{
            const r=n.getBoundingClientRect(),hit=document.elementFromPoint(r.x+r.width/2,r.y+r.height/2);
            return r.width>0&&r.height>0&&hit&&(n===hit||n.contains(hit));
        })"""),(width,height)
        assert page.locator('.mx-cross').evaluate("""row=>{
            const [a,b]=row.querySelectorAll('span:not(.dj-vu)');
            const slider=row.querySelector('.cross').getBoundingClientRect();
            return a.getBoundingClientRect().right<=slider.left && b.getBoundingClientRect().left>=slider.right;
        }"""),(width,height)
        assert page.locator('.mx-stage .dj-vu:visible').count()==3
        for panel_value,selector,count in [
            ('jump','.dj-jump-tools button,.dj-jump-size',3),
            ('hot','.dj-hot-tools .pad',4),
            ('sync','.dj-follow,.dj-start',2),
            ('loop','.dj-loop-tools button,.dj-loop-size',4),
            ('loop-edit','.dj-loop-edit button',4)
        ]:
            page.locator('.mx-panel').select_option(panel_value)
            # Test each deck's center hit target (including disabled
            # controls) and ensure its full rectangle avoids the scopes.
            for side in ('A','B'):
                blocked=page.locator(f'.mx-{side} .mx-beat-tools').evaluate("""(panel,[selector,count])=>{
                    const controls=[...panel.querySelectorAll(selector)];
                    if(controls.length!==count) return ['wrong count',controls.length];
                    controls.unshift(panel.querySelector('.dj-quantize'));
                    const scopes=Array.from(document.querySelectorAll('.mx-scope'),el=>el.getBoundingClientRect());
                    return controls.flatMap(n=>{
                        const r=n.getBoundingClientRect(), hit=document.elementFromPoint(r.x+r.width/2,r.y+r.height/2);
                        const overlapping=scopes.some(w=>r.left<w.right&&r.right>w.left&&r.top<w.bottom&&r.bottom>w.top);
                        const ok=r.width>0&&r.height>0&&r.left>=-1&&r.top>=-1&&r.right<=innerWidth+1&&r.bottom<=innerHeight+1&&hit&&(hit===n||n.contains(hit))&&!overlapping;
                        return ok?[]:[{control:n.className,hit:hit?.className,overlapping,rect:[r.x,r.y,r.width,r.height]}];
                    });
                }""",[selector,count])
                assert not blocked,(width,height,panel_value,side,blocked)
            if panel_value=='jump':
                for side in ('A','B'):
                    assert_icon(page.locator(f'.mx-{side} .dj-jump-back'),'chevron-left')
                    assert_icon(page.locator(f'.mx-{side} .dj-jump-forward'),'chevron-right')
            if screenshot and panel_value in ('loop','loop-edit') and (width,height) in [(375,667),(1366,768)]:
                page.screenshot(path=str(screenshot / f'{width}x{height}-{panel_value}.png'))
        page.locator('.mx-panel').select_option('jump')
        press(mixer)
        assert_icon(mixer, 'record-vinyl')
        assert mixer.get_attribute('aria-label')=='Switch to Mix'
        assert_icon(page.locator('.mx-mode'), 'gear')
        assert page.locator('.mx-console .dj-knob:visible').count()==10
        assert page.locator('.mx-console .dj-vu:visible').count()==3
        assert page.locator(".dj-kills button").evaluate_all("(bs)=>bs.length===6 && bs.every(b=>b.offsetHeight>=30)")
        blocked=page.locator('.mx-console').evaluate("""stage=>{
            return [...stage.querySelectorAll('.dj-knob,.dj-eq button,.level,.play,.sync,.set,.hold,.cross')].filter(el=>{
                const r=el.getBoundingClientRect(), hit=document.elementFromPoint(r.x+r.width/2,r.y+r.height/2);
                return !r.width || !r.height || r.top<0 || r.bottom>innerHeight+1 || r.left<0 ||
                    r.right>innerWidth+1 || !hit || !el.contains(hit);
            }).map(el=>el.outerHTML.slice(0,90))
        }""")
        assert not blocked,(width,height,blocked)
        if screenshot:
            page.screenshot(path=str(screenshot / f'{width}x{height}-mixer.png'))
        press(mixer)
        assert_icon(mixer, 'sliders')
        assert mixer.get_attribute('aria-label')=='Switch to Mixer'
        if screenshot:
            page.screenshot(path=str(screenshot / f'{width}x{height}.png'))
    page.set_viewport_size(original)
    print('Mixer plus both Mix decks: 5 panels, hit targets and non-overlapping waveforms at 5 viewport sizes PASS',flush=True)
    # Playback and drag/tap seeking still advance the same source-time clock.
    play=page.locator('.mx-A .play')
    play.tap() if touch else play.click()
    page.wait_for_function("document.querySelector('.mx-A .play').getAttribute('aria-label')==='Pause A'")
    assert_icon(play,'pause')
    play.locator('svg').evaluate("e=>window.playPauseIcon=e")
    value=float(page.locator('.mx-A .dj-wave').get_attribute('aria-valuenow'))
    page.wait_for_function("t=>+document.querySelector('.mx-A .dj-wave').getAttribute('aria-valuenow')>t+.15", arg=value)
    assert play.locator('svg').evaluate("e=>e===window.playPauseIcon")
    play.tap() if touch else play.click()
    page.wait_for_function("document.querySelector('.mx-A .play').getAttribute('aria-label')==='Play A'")
    assert_icon(play,'play')
    print('Font Awesome SVG state, accessible names, native hit targets and stable DOM PASS',flush=True)
    assert not errors, errors
    assert not failures, failures
    press(page.locator('.mx-exit'))
    if not source:
        # A user-activated navigation with a populated queue must not prompt.
        page.evaluate("""()=>{const link=document.createElement('a');
            link.id='leave-test';link.href='index.html?leave-test=1';
            link.textContent='Leave';document.body.prepend(link);}""")
        page.locator('#leave-test').click()
        page.wait_for_function("location.search === '?leave-test=1'")
        assert not dialogs, dialogs
        # WebKit's automated Page.close(run_before_unload=True) does not
        # emit close even on a blank page. A script-opened tab can instead
        # be closed by a user-activated window.close().
        closing=page
        if touch:
            page.evaluate("""()=>{const button=document.createElement('button');
                button.id='open-close-test';button.textContent='Open close test';
                button.onclick=()=>window.open('index.html?close-test=1','_blank');
                document.body.prepend(button);}""")
            with page.expect_popup() as event:
                page.locator('#open-close-test').click()
            closing=event.value
            closing.on('dialog', unexpected_dialog)
        closing.wait_for_function("window.angular && angular.element(document.documentElement).injector()")
        closing.evaluate("""tracks=>{
            angular.element(document.documentElement).injector().get('player').queue=tracks;
            const button=document.createElement('button');
            button.id='close-test';button.textContent='Close test';document.body.prepend(button);
        }""", tracks)
        assert closing.evaluate('window.onbeforeunload === null')
        if touch:
            closing.locator('#close-test').evaluate("el=>el.onclick=()=>window.close()")
            with closing.expect_event('close'):
                closing.locator('#close-test').click()
        else:
            closing.locator('#close-test').click()
            with closing.expect_event('close'):
                closing.close(run_before_unload=True)
        assert not dialogs, dialogs
        print('Populated queue: reload, navigation and tab close without beforeunload PASS',flush=True)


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
