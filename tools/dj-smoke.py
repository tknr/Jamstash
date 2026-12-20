"""From repo root after bower install. Requires Python Playwright and a Playwright browser."""
import math
import os
import shutil
import threading
import wave
from array import array
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from tempfile import TemporaryDirectory
from playwright.sync_api import sync_playwright

html = """
<!DOCTYPE html><meta name=viewport content="width=device-width, initial-scale=1">
<link rel=stylesheet href="Style.css"><link rel=stylesheet href="dj.css">
<link rel=stylesheet href="Mobile.css"><link rel=stylesheet href="Dark.css">
<button dj-mode>DJ</button>
<script src="angular.js"></script><script>
var player={queue:[{name:'One', artist:'Test', url:'tone.wav', id:1,bpm:126},
                  {name:'Two', artist:'Test', url:'tone.wav', id:2}],
            onPlaybackCommand:function(cmd){window.command=cmd}};
angular.module('jamstash.player.directive',[]).value('player',player).value('globals',{settings:{}});
var audios=[], gains=[], RealAudio=Audio, realGain=AudioContext.prototype.createGain;
window.Audio=function(){var a=new RealAudio(); audios.push(a);return a};
AudioContext.prototype.createGain=function(){
  var g=realGain.call(this), meter=this.createAnalyser();
  g.connect(meter);gains.push(g);
  g.peak=function(){var a=new Float32Array(meter.fftSize);meter.getFloatTimeDomainData(a);return Math.max.apply(null,a)};
  return g;
};
</script><script src="dj-analysis.js"></script><script src="dj-beatgrid.js"></script><script src="dj.js"></script>
<script>angular.bootstrap(document,['jamstash.player.directive'])</script>
"""


class Handler(SimpleHTTPRequestHandler):
    def log_message(self, *args):
        pass


with TemporaryDirectory() as tmp, sync_playwright() as pw:
    for src in ['app/player/dj-analysis.js', 'app/player/dj-beatgrid.js', 'app/player/dj.js', 'app/player/dj.css', 'app/styles/Style.css',
                'app/styles/Dark.css', 'app/styles/Mobile.css', 'bower_components/angular/angular.js']:
        shutil.copy(src, tmp)
    Path(tmp, 'player').mkdir()
    shutil.copy('app/player/dj-worker.js', Path(tmp,'player'))
    shutil.copy('app/player/dj-beatgrid.js', Path(tmp,'player'))
    Path(tmp, 'index.html').write_text(html)
    with wave.open(str(Path(tmp, 'tone.wav')), 'wb') as f:
        f.setparams((1, 2, 44100, 0, 'NONE', 'raw'))
        f.writeframes(array('h', [int(10000*math.sin(n*math.pi/50) + 20000*math.sin(n*math.pi/315)*math.exp(-(n % 22050)/1800)) for n in range(44100)]).tobytes()*30)
    server = ThreadingHTTPServer(('127.0.0.1', 0), lambda *a: Handler(*a, directory=tmp))
    threading.Thread(target=server.serve_forever, daemon=True).start()
    engine = os.getenv("DJ_BROWSER", "chromium")
    browser = getattr(pw, engine).launch(executable_path=os.getenv("CHROMIUM") if engine == "chromium" else None)
    page = browser.new_page()
    page.set_default_timeout(5000)
    errors = []
    page.on('pageerror', lambda e: errors.append(str(e)))
    page.goto('http://127.0.0.1:%d/' % server.server_port)
    page.click('[dj-mode]')
    assert page.evaluate("command==='pause' && player.djActive")
    def check_mix_bounds():
        # Playwright click() would scroll hidden buttons into view, masking a regression.
        bounds = page.locator('#jam-dj.mx-open').evaluate("""d => {
            const box=d.getBoundingClientRect();
            const nodes=d.querySelectorAll('.mx-play .play, .mx-bend button, .mx-cue button, .mx-cross .cross, .mx-scope, .mx-fader .pitch');
            const fits=Array.from(nodes).every(el=>{
                const r=el.getBoundingClientRect();
                return r.width>0 && r.height>0 && r.top>=Math.max(0,box.top)-1 &&
                    r.left>=Math.max(0,box.left)-1 && r.right<=Math.min(innerWidth,box.right)+1 &&
                    r.bottom<=Math.min(innerHeight,box.bottom)+1;
            });
            return [nodes.length, fits, d.scrollTop, d.scrollHeight-d.clientHeight, d.scrollWidth-d.clientWidth];
        }""")
        assert bounds[:3] == [15, True, 0] and max(bounds[3:]) <= 1, (page.viewport_size,bounds)

    for w,h in [(1598,881),(1998,1101),(1366,768),(1024,600),(375,667),(667,375),(667,320),(320,568)]:
        page.set_viewport_size(dict(width=w,height=h))
        check_mix_bounds()
        orientation = page.locator('.mx-A .pitch').evaluate('el=>getComputedStyle(el).writingMode')
        assert orientation == ('horizontal-tb' if w < h else 'vertical-lr'), (w,h)
    page.set_viewport_size(dict(width=1366,height=768))
    page.click('.mx-mode')
    a,b = [page.locator('section').nth(i) for i in (0,1)]
    for deck in (a,b):
        deck.locator('.load').click()
        deck.locator('.play').click()
    page.wait_for_function("""Array.from(document.querySelectorAll('.dj-info'))
        .every(el=>el.textContent.includes('Detected 120.00'))""", timeout=20000)
    assert a.locator('.bpm').input_value() == '126'
    assert b.locator('.bpm').input_value() == '120'
    assert a.locator('.dj-use').is_visible()
    assert a.locator('.dj-peaks').evaluate(
        "c=>c.getContext('2d').getImageData(0,0,c.width,c.height).data.some(v=>v>0)")
    b.locator('.dj-double').click()
    assert b.locator('.bpm').input_value() == '240'
    assert page.evaluate("audios[1].playbackRate===1")
    b.locator('.dj-half').click()
    assert b.locator('.bpm').input_value() == '120'
    b.locator('.sync').click()
    assert page.evaluate("audios[1].playbackRate===1.05")
    page.locator('.mx-stats').check()
    page.locator('.mx-limit').select_option(label='30')
    page.click('.mx-mode')
    page.wait_for_function("document.querySelector('.mx-summary').textContent.includes('/30 fps')")
    assert page.locator('.mx-diagnostics').is_visible()
    assert 'wait' in page.locator('.mx-stat-a').inner_text()
    assert page.locator('.mx-A .mx-scope canvas').evaluate(
        "c=>c.getContext('2d').getImageData(0,0,c.width,c.height).data.some(v=>v>0)")
    check_mix_bounds()
    page.locator('.mx-B .plus').hover()
    page.mouse.down()
    assert page.evaluate("Math.abs(audios[1].playbackRate-1.07)<1e-6")
    page.mouse.up()
    assert page.evaluate("audios[1].playbackRate===1.05")
    page.click('.mx-mode')
    page.wait_for_function("gains.every(g=>g.peak()>0.08)")
    for side in [0,1]:
        page.evaluate("v=>{let x=document.querySelector('.cross');x.value=v;x.oninput()}", side*100)
        page.wait_for_function("gains[%d].peak()<0.001 && gains[%d].peak()>0.1" % (2-side,1+side))
    a.locator('.play').click()
    a.locator('.dj-wave').click()
    page.wait_for_function("Math.abs(audios[0].currentTime-15)<0.5")
    a.locator('.set').click()
    mark = a.locator('.mark').inner_text()
    a.locator('.pad').first.click()
    a.locator('.hold').hover()
    page.mouse.down()
    page.wait_for_function("!audios[0].paused")
    page.mouse.up()
    page.wait_for_function("audios[0].paused")
    assert a.locator('.mark').inner_text()==mark
    page.click('.mx-exit')
    page.wait_for_function("!player.djActive && audios.every(a=>a.paused)")
    downloads = []
    page.on('request', lambda r: downloads.append(r.url) if r.resource_type == 'fetch' else None)
    page.reload()
    page.click('[dj-mode]')
    page.click('.mx-mode')
    a.locator('.load').click()
    page.wait_for_function("audios[0].readyState>0")
    a.locator('.pad.lit').click()
    page.wait_for_function("!audios[0].paused")
    assert a.locator('.mark').inner_text()==mark
    assert 'Detected 120.00' in a.locator('.dj-info').inner_text()
    assert not downloads, downloads
    assert not errors, errors
    browser.close()
    server.shutdown()
    print('DJ smoke PASS')
