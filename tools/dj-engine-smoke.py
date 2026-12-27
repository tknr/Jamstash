"""Standalone DJ UI/audio graph test; no Airsonic, Bower or credentials needed.
Run from the repository root. Optional --track-a/--track-b use local MP3s (ffprobe).
The waveform cache is synthetic; the media element and Web Audio graph are real.
"""
import argparse
import json
import math
import os
import re
import shutil
import subprocess
import threading
import wave
from array import array
from functools import partial
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from tempfile import TemporaryDirectory
from playwright.sync_api import sync_playwright
from browser_targets import browser_options, launch, verify_version

ROOT = Path(__file__).resolve().parent.parent
HTML = '''<!doctype html><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<link rel="stylesheet" href="dj.css"><style>body{background:#222;color:white;margin:0}</style>
<button id="open">DJ</button><script>
var player = {queue: __TRACKS__, onPlaybackCommand: cmd => window.command = cmd};
var globals = {settings:{Username:'fixture'}};
// Minimal Angular adapter: execute the actual DJ directive without booting Jamstash.
var angular = {module:()=>({directive:(name, parts)=>parts[parts.length-1](player, globals).link(
    {$evalAsync(){},$on(){}}, {on:(event,fn)=>document.querySelector('#open').addEventListener(event,fn),off(){}})})};
var channelInputs=[], audios=[], mediaWrites=[], nodes=[], gains=[], contexts=[], mediaErrors=[];
var blobFaults=0, audioBlobs=[];
var makeObjectURL=URL.createObjectURL.bind(URL);
URL.createObjectURL=function(blob){
    if(blob && blob.type && blob.type.startsWith('audio/')){
        const fault=blobFaults>0;
        if(fault) blobFaults--;
        audioBlobs.push({fault,type:blob.type,size:blob.size});
        // Deliberately give the real media decoder one invalid resource;
        // the original downloaded Blob is not modified.
        if(fault) return makeObjectURL(new Blob([new Uint8Array(64)],{type:blob.type}));
    }
    return makeObjectURL(blob);
};
var allocations={sources:0,worklets:0};
var RealWorklet=window.AudioWorkletNode;
if(RealWorklet) window.AudioWorkletNode=function(ctx,name,options){
    if(!options?.processorOptions?.probe) allocations.worklets++;
    return new RealWorklet(ctx,name,options);
};
var RealAudio=Audio, realGain=AudioContext.prototype.createGain, realSource=AudioContext.prototype.createBufferSource;
var realMedia=AudioContext.prototype.createMediaElementSource, mediaMeta=new WeakMap(), nativeReplacements=0;
AudioContext.prototype.createMediaElementSource=function(a){
    var node=realMedia.call(this,a), connect=node.connect.bind(node);
    node.connect=function(target,...args){
        // Each native source (including a replacement) connects to its stable strip input.
        if(!channelInputs.includes(target)) channelInputs.push(target);
        var deck=channelInputs.indexOf(target);
        if(deck>=0 && deck<2){
            if(audios[deck] && audios[deck]!==a) nativeReplacements++;
            audios[deck]=a;mediaWrites[deck]=mediaMeta.get(a);
        }
        return connect(target,...args);
    };
    return node;
};
window.Audio=function(){
    var a=new RealAudio(), writes={rate:0,lock:0};mediaMeta.set(a,writes);
    a.addEventListener('error',()=>{mediaErrors.push({deck:audios.indexOf(a),code:a.error&&a.error.code,
        kind:a.currentSrc.startsWith('blob:')?'blob':a.currentSrc?'media':'empty',
        ready:a.readyState,network:a.networkState});},true);
    ['playbackRate','preservesPitch','webkitPreservesPitch','mozPreservesPitch'].forEach(name=>{
        var p=Object.getOwnPropertyDescriptor(HTMLMediaElement.prototype,name);
        if(p && p.get && p.set) Object.defineProperty(a,name,{configurable:true,
            get:()=>p.get.call(a),set:v=>{writes[name==='playbackRate'?'rate':'lock']++;p.set.call(a,v);}});
    });return a;
};
AudioContext.prototype.createGain=function(){
    var g=realGain.call(this),meter=this.createAnalyser();g.connect(meter);gains.push(g);contexts.push(this);
    g.hz=function(){
        const samples=new Float32Array(meter.fftSize);meter.getFloatTimeDomainData(samples);
        const edges=[];
        for(let i=1;i<samples.length;i++)if(samples[i-1]<=0&&samples[i]>0)edges.push(i);
        return (edges.length-1)*meter.context.sampleRate/(edges[edges.length-1]-edges[0]);
    };
    g.peak=function(){var a=new Float32Array(meter.fftSize);meter.getFloatTimeDomainData(a);return Math.max(...a.map(Math.abs));};return g;
};
AudioContext.prototype.createBufferSource=function(){
    allocations.sources++;
    var n=realSource.call(this),rec={node:n,starts:0,stops:0};
    var start=n.start.bind(n),stop=n.stop.bind(n);
    n.start=(...args)=>{if(!rec.starts && n.buffer.length>128) nodes.push(rec);rec.starts++;rec.scheduled=performance.now();rec.at=args[0];rec.offset=args[1]||0;return start(...args)};n.stop=(...args)=>{rec.stops++;return stop(...args)};
    return n;
};
</script><script src="dj-analysis.js"></script><script src="dj-beatgrid.js"></script><script src="dj.js"></script>'''

class Handler(SimpleHTTPRequestHandler):
    """Local static HTTP fixture with single byte-range support for media playback."""
    def log_message(self, *args):
        pass

    def send_head(self):
        self.remaining = None
        if (self.path.split('?', 1)[0].endswith('/player/dj-keylock.js')
                and getattr(self.server, 'fail_keylock', False)):
            self.send_response(503)
            self.send_header('Cache-Control', 'no-store')
            self.send_header('Content-Type', 'text/plain')
            self.send_header('Content-Length', '0')
            self.end_headers()
            return None
        path = Path(self.translate_path(self.path))
        if path.suffix not in ('.mp3', '.wav') or not path.is_file():
            return super().send_head()
        size = path.stat().st_size
        header = self.headers.get('Range')
        start, end = 0, size - 1
        if header:
            m = re.fullmatch(r'bytes=(\d*)-(\d*)', header)
            if not m or not any(m.groups()):
                self.send_error(416)
                return None
            if m[1]:
                start = int(m[1]); end = min(end, int(m[2])) if m[2] else end
            else:
                start = max(0, size - int(m[2]))
            if not 0 <= start <= end < size:
                self.send_response(416); self.send_header('Content-Range', f'bytes */{size}'); self.end_headers()
                return None
        f = path.open('rb'); f.seek(start)
        self.remaining = end - start + 1
        self.send_response(206 if header else 200)
        self.send_header('Content-Type', self.guess_type(str(path)))
        self.send_header('Content-Length', str(self.remaining))
        self.send_header('Accept-Ranges', 'bytes')
        if header:
            self.send_header('Content-Range', f'bytes {start}-{end}/{size}')
        self.end_headers()
        return f

    def copyfile(self, source, output):
        if self.remaining is None:
            return super().copyfile(source, output)
        try:
            while self.remaining:
                data = source.read(min(65536, self.remaining))
                if not data:
                    break
                output.write(data); self.remaining -= len(data)
        except (BrokenPipeError, ConnectionResetError):
            pass


def make_track(tmp, i, original):
    if original:
        original = Path(original).expanduser().resolve()
        name = f'track-{i}.mp3'
        shutil.copyfile(original, tmp / name)
        seconds = float(subprocess.check_output(['ffprobe','-v','error','-show_entries','format=duration',
                    '-of','default=noprint_wrappers=1:nokey=1',str(original)], text=True).strip())
    else:
        name, seconds = f'track-{i}.wav', 40
        pcm = array('h')
        for n in range(44100):
            x = int(9000*math.sin(2*math.pi*(220+i*110)*n/44100))
            pcm.extend((x,x))
        if os.sys.byteorder != 'little':
            pcm.byteswap()
        with wave.open(str(tmp / name),'wb') as f:
            f.setparams((2,2,44100,0,'NONE','raw')); f.writeframes(pcm.tobytes()*seconds)
    return dict(name=f'Track {i}',artist='Fixture',url=name,id=i,duration=seconds,bpm=[164.72,173.36][i])


def mixer_response(page):
    # Render the production strip offline, independent of device output volume.
    source = (ROOT/'app/player/dj.js').read_text(encoding='utf-8')
    strip = source[source.index('    function channelStrip('):source.index('    function levelMeter(')]
    results = page.evaluate("""async () => {
    """ + strip + """
        const results = {};
        for (const [name,hz,value] of [['Flat',1000,0],['Gain',1000,6],['Low',60,-12],
            ['Mid',1000,-12],['High',10000,-12],['LP',4000,-100],['HP',80,100],['Reset',1000,0],
            ['KillLow',50,['Low']],['KillMid',1000,['Mid']],['KillHigh',12000,['High']],
            ['KeepMid',1000,['Low','High']],['KeepLow',50,['Mid','High']],
            ['KeepHigh',12000,['Low','Mid']],['Silence',1000,['Low','Mid','High']]]) {
            const ctx = new OfflineAudioContext(2,24000,48000);
            const eq = channelStrip(ctx,ctx.destination);
            const src = ctx.createBufferSource(), buf = ctx.createBuffer(2,24000,48000);
            for(let i=0;i<24000;i++) {
                const x=.25*Math.sin(2*Math.PI*hz*i/48000);
                buf.getChannelData(0)[i]=x;
                buf.getChannelData(1)[i]=-x;
            }
            src.buffer=buf; src.connect(eq.input);
            if(Array.isArray(value)) {
                value.forEach(band=>eq.kill(band,true));
            } else if(name==='Reset') {
                eq.kill('Mid',true); eq.kill('Mid',false);
                eq.set('Filter',100); eq.set('Filter',0);
                eq.set('Mid',-12); eq.set('Mid',0);
            } else if(name!=='Flat') eq.set(['LP','HP'].includes(name)?'Filter':name,value);
            src.start();
            const out=await ctx.startRendering();
            const l=out.getChannelData(0), r=out.getChannelData(1);
            let power=0;
            for(let i=12000;i<24000;i++) {
                if(!Number.isFinite(l[i]+r[i]) || Math.abs(l[i]+r[i])>1e-5) throw Error('stereo mismatch');
                power+=l[i]*l[i];
            }
            results[name]=10*Math.log10(Math.max(1e-15,power/12000*32));
            eq.destroy();
        }
        return results;
    }""")
    for name, target in [('Flat',0),('Reset',0),('Gain',6),('Low',-12),('Mid',-12),('High',-12)]:
        assert abs(results[name]-target) < .75, results
    assert results['LP'] < -45 and results['HP'] < -45, results
    for band in ('Low','Mid','High'):
        assert results['Kill'+band] < -40 and abs(results['Keep'+band]) < .15, results
    assert results['Silence'] < -100, results
    print('Mixer dB', {k:round(v,2) for k,v in results.items()}, flush=True)


def smoke(page, tracks, actual, server):
    # Use cached synthetic peaks so the test isolates playback instead of scanning.
    page.evaluate('''async tracks=>{
        const db=await new Promise((resolve,reject)=>{const r=indexedDB.open('jamstash-dj',1);
            r.onupgradeneeded=()=>r.result.createObjectStore('tracks');r.onsuccess=()=>resolve(r.result);r.onerror=reject;});
        await new Promise((resolve,reject)=>{const tx=db.transaction('tracks','readwrite');
            for(const song of tracks){const u=new URL(song.url,document.baseURI);
                tx.objectStore('tracks').put({cue:0,hot:[],bpm:song.bpm,analysis:{seconds:song.duration,bpm:song.bpm,scanVersion:4,
                    peaks:new Uint8Array(1600).fill(100),detail:new Uint8Array(Math.ceil(song.duration*100)).fill(100)}},
                    JSON.stringify([u.origin,u.pathname,'fixture',song.id]));}
            tx.oncomplete=resolve;tx.onerror=reject;});db.close();
    }''', tracks)
    server.fail_keylock = True
    page.locator('#open').click()
    assert page.evaluate("player.djActive && command==='pause'")
    page.locator('.mx-mode').click()
    a,b=[page.locator('#jam-dj section').nth(i) for i in range(2)]
    def load(deck,mode):
        deck.locator('.dj-engine').select_option(mode)
        deck.locator('.load').click()
        deck.locator('.play').wait_for(state='visible')
        i=0 if deck==a else 1
        try:
            page.wait_for_function('''i=>{const d=document.querySelectorAll('#jam-dj section')[i];
                return !d.querySelector('.play').disabled && !d.querySelector('fieldset').disabled &&
                       d.querySelector('.dj-info').textContent.includes('Detected');}''',
                arg=i,timeout=120000)
        except Exception:
            print(f'Load deck {i} ({mode}) diagnostics:',page.evaluate('''i=>{
                const d=document.querySelectorAll('#jam-dj section')[i],m=audios[i];
                return {info:d.querySelector('.dj-info').textContent,status:d.querySelector('.dj-deck-status').textContent,
                    fieldDisabled:d.querySelector('fieldset').disabled,engine:d.querySelector('.dj-engine-now').textContent,
                    ready:m.readyState,network:m.networkState,paused:m.paused,duration:m.duration,
                    currentSrc:m.currentSrc.startsWith('blob:')?'blob':m.currentSrc?'media':'empty',
                    error:m.error&&{code:m.error.code,message:m.error.message}};
            }''',i),flush=True)
            raise
    # Real HTTP failure on the Worklet module, followed by an idle retry.
    # Do not fake addModule; exercise the browser's actual Worklet loader.
    page.wait_for_function("document.querySelector('.mx-keylock-state').textContent.includes('Failed')", timeout=20000)
    details=page.locator('.mx-keylock-details').inner_text()
    assert 'Secure Context: Yes' in details and 'HTTP 503' in details, details
    load(a,'pcm')
    assert a.locator('.lock').is_disabled()
    if actual:
        a.locator('.seek').evaluate("el=>{el.value=15;el.oninput();el.onchange()}")
    prepared=page.evaluate('({...allocations})')
    a.locator('.play').click()
    page.wait_for_function('nodes.length===1 && nodes[0].starts===1 && gains[1].peak()>0.001', timeout=30000)
    assert prepared==page.evaluate('({...allocations})'), 'Unlocked PCM Play allocated a voice'
    if not actual:
        page.locator('.mx-mixer').click()
        bank_a,bank_b=[page.locator('.mx-'+side+' .dj-eq') for side in 'AB']
        meter = bank_a.locator('.dj-vu')
        page.wait_for_function("document.querySelector('.mx-A .dj-vu').getAttribute('aria-valuenow') > -20")
        before_level = page.evaluate('gains[1].peak()')
        for button in bank_a.locator('.dj-kills button').all():
            button.click()
        page.wait_for_function('gains[1].peak()<.00001')
        page.wait_for_function("document.querySelector('.mx-A .dj-vu').getAttribute('aria-valuenow') == -48")
        for button in bank_a.locator('.dj-kills button').all():
            button.click()
        page.wait_for_function('x=>Math.abs(gains[1].peak()-x)<.005', arg=before_level)
        bank_a.locator('.dj-eq-gain').fill('6')
        page.wait_for_function('x=>gains[1].peak()>1.8*x', arg=before_level)
        bank_a.locator('.dj-eq-filter').fill('100')
        page.wait_for_function('gains[1].peak()<.001')
        for band in ('Filter','Gain'):
            bank_a.get_by_role('button',name='Reset Deck A '+band,exact=True).click()
        page.wait_for_function('x=>Math.abs(gains[1].peak()-x)<.005', arg=before_level)
        page.locator('.cross').fill('100')
        page.wait_for_function('gains[1].peak()<.001')
        assert float(meter.get_attribute('aria-valuenow')) > -20
        page.wait_for_function("document.querySelector('.mx-cross .dj-vu').getAttribute('aria-valuenow') == -48")
        page.locator('.cross').fill('50')
        page.locator('.mx-mode').click()
        assert page.evaluate('nodes.length===1 && !nodes[0].stops')
        print('Live gain/filter reset, pre-fader and master meters, voice continuity PASS',flush=True)
    retry_lock=page.locator('.mx-keylock-retry')
    assert retry_lock.is_disabled()
    before=page.evaluate('nodes.map(n=>[n.starts,n.stops])')
    # Even invoking the handler directly while playing must not retry.
    retry_lock.evaluate('el=>el.onclick()')
    assert before==page.evaluate('nodes.map(n=>[n.starts,n.stops])')
    assert 'Attempts: 1/4' in page.locator('.mx-keylock-details').inner_text()
    a.locator('.play').click()
    assert page.evaluate('nodes[0].stops===1')
    server.fail_keylock = False
    retry_lock.click()
    page.wait_for_function("document.querySelector('.mx-keylock-state').textContent.includes('Ready')", timeout=20000)
    assert not a.locator('.lock').is_disabled()
    a.locator('.lock').check()
    page.locator('.mx-stats').check()
    page.locator('.mx-mode').click()
    play=page.locator('.mx-A .play')
    page.wait_for_function('contexts[0].state==="running"')
    page.wait_for_function('gains[1].peak()<0.001')
    page.wait_for_function("/standby lock(?! init)/.test(document.querySelector('.mx-stat-a').textContent)")
    prepared=page.evaluate('({...allocations})')
    play.evaluate('''el=>el.addEventListener('pointerdown',e=>{
        const at=performance.now(); window.startup={at};
        const poll=setInterval(()=>{
            if(gains[1].peak()>0.001){startup.render=performance.now()-at;clearInterval(poll)}
            else if(performance.now()-at>30000){startup.render=-1;clearInterval(poll)}
        },5)
    },{once:true,capture:true})''')
    play.hover(); page.mouse.down()
    # Source starts on down, before release/click; both retain one voice.
    page.wait_for_function('nodes.length===2 && nodes[1].starts===1',timeout=3000)
    page.mouse.up()
    assert prepared==page.evaluate('({...allocations})'), 'Locked PCM Play allocated a voice'
    assert page.evaluate('nodes[1].stops===0')
    page.wait_for_function('startup.render!==undefined && startup.render>=0',timeout=30000)
    page.wait_for_function("document.querySelector('.mx-stat-a').textContent.includes('warm · start') && /DSP [0-9]+ms/.test(document.querySelector('.mx-stat-a').textContent)",timeout=5000)
    if not actual:
        elapsed=page.evaluate('startup.render')
        assert elapsed<2000,elapsed
        print(f'Prepared PCM Lock: pointerdown → graph signal {elapsed:.1f} ms (not speaker latency)',flush=True)
    print('Prepared PCM:',page.locator('.mx-stat-a').inner_text(),flush=True)
    play.click()
    assert page.evaluate('nodes[1].stops===1')
    page.locator('.mx-mode').click()
    page.evaluate('nodes.length=0')
    print('Key Lock HTTP 503, unlocked PCM, active playback retry guard and idle retry passed',flush=True)
    load(a,'stream'); load(b,'local')
    assert page.evaluate("audios[1].src.startsWith('blob:')")
    # Don't click through the initial media resource selection or its
    # one permitted retry. Require real metadata, not just Blob completion.
    page.wait_for_function("t=>audios[1].readyState>=1 && !audios[1].error && Math.abs(audios[1].duration-t)<Math.max(2,t*.02)",arg=tracks[1]['duration'],timeout=30000)
    assert page.evaluate("audios[1].crossOrigin===null && audios[0].crossOrigin==='anonymous'")
    if actual:
        # Real MP3 seeks need metadata. A browser may defer this until
        # playback; obtain it through a genuine Play gesture if necessary.
        for i,deck in enumerate((a,b)):
            if page.evaluate(f'audios[{i}].readyState<1'):
                deck.locator('.play').click()
                page.wait_for_function('i=>audios[i].readyState>=1',arg=i,timeout=30000)
                deck.locator('.play').click()
        a.locator('.seek').evaluate("el=>{el.value=15;el.oninput();el.onchange()}")
        b.locator('.seek').evaluate("el=>{el.value=90;el.oninput();el.onchange()}")
    a.locator('.play').click(); b.locator('.play').click()
    page.wait_for_function('!audios[0].paused && !audios[1].paused && gains[1].peak()>0.001 && gains[2].peak()>0.001',timeout=30000)
    if not actual:
        # Stream and native preload share the PCM strip without sharing EQ settings.
        page.locator('.mx-mixer').click()
        bank_a,bank_b=[page.locator('.mx-'+side+' .dj-eq') for side in 'AB']
        baseline=page.evaluate('[gains[1].peak(),gains[2].peak()]')
        bank_a.locator('.dj-eq-gain').fill('-6')
        page.wait_for_function('x=>Math.abs(gains[1].peak()/x[0]-.501)<.03 && Math.abs(gains[2].peak()/x[1]-1)<.03',arg=baseline)
        bank_b.locator('.dj-eq-filter').fill('100')
        page.wait_for_function('gains[2].peak()<.001')
        bank_a.get_by_role('button',name='Reset Deck A Gain',exact=True).click()
        bank_b.get_by_role('button',name='Reset Deck B Filter',exact=True).click()
        page.wait_for_function('x=>x.every((v,i)=>Math.abs(gains[i+1].peak()/v-1)<.03)',arg=baseline)
        page.locator('.mx-mode').click()
        print('Stream / native preload isolation and neutral reset PASS',flush=True)
    b.locator('.sync').click()
    page.locator('.mx-stats').check(); page.locator('.mx-limit').select_option('30')
    page.locator('.mx-mode').click()
    def hold(side, button, milliseconds=800):
        loc=page.locator(f'.mx-{side} .{button}'); loc.hover(); page.mouse.down()
        page.wait_for_timeout(milliseconds); page.mouse.up()
    before=page.evaluate('({...mediaWrites[1],t:audios[1].currentTime})')
    hold('B','plus'); hold('B','minus')
    after=page.evaluate('({...mediaWrites[1],t:audios[1].currentTime,paused:audios[1].paused})')
    assert after['rate']-before['rate']==4,(before,after)
    assert after['lock']==before['lock'],(before,after)
    native_progress=after['t']-before['t']
    print(f'Native preload: 4 rate changes, no Key Lock rewrite; position advanced {native_progress:.3f}s; paused={after["paused"]}',flush=True)
    if after['paused'] or native_progress<=1.0:
        print('Native playback interruption observed; continuing PCM comparison',flush=True)
    page.locator('.mx-mode').click()
    for i,deck in enumerate((a,b)):
        if not page.evaluate(f'audios[{i}].paused'):
            deck.locator('.play').click()
    # Exercise recovery of one actual HTMLMediaElement decoder error,
    # independently of the ordinary native-preload playback above.
    a.locator('.play').click()
    page.wait_for_function("!audios[0].paused && gains[1].peak()>.001")
    pre=page.evaluate("({errors:mediaErrors.length,blobs:audioBlobs.length,replacements:nativeReplacements,peerTime:audios[0].currentTime,peerSrc:audios[0].src})")
    page.evaluate('blobFaults=1')
    load(b,'local')
    page.wait_for_function("p=>mediaErrors.length>p.errors && audioBlobs.length===p.blobs+2 && nativeReplacements===p.replacements+1 && audios[1].readyState>=1 && !audios[1].error && Math.abs(audios[1].duration-p.expected)<Math.max(2,p.expected*.02)",
                           arg={**pre,'expected':tracks[1]['duration']},timeout=30000)
    assert page.evaluate("p=>mediaErrors.slice(p.errors).some(e=>e.deck===1 && e.code>0) && audioBlobs[p.blobs].fault && !audioBlobs[p.blobs+1].fault",pre)
    assert page.evaluate("audios[1].src.startsWith('blob:') && audios[1].crossOrigin===null")
    b.locator('.play').click()
    page.wait_for_function("!audios[1].paused && audios[1].currentTime>.1 && gains[2].peak()>.001",timeout=30000)
    assert page.evaluate("p=>!audios[0].paused && audios[0].src===p.peerSrc && audios[0].currentTime>p.peerTime && gains[1].peak()>.001",pre)
    b.locator('.play').click()
    a.locator('.play').click()
    print('Native preload: real decoder error, one fresh Blob retry, audible playback and peer continuity PASS',flush=True)
    load(b,'pcm')
    page.wait_for_function("!document.querySelectorAll('.lock')[1].disabled")
    assert not b.locator('.lock').is_checked()
    b.locator('.lock').check()
    if actual:
        b.locator('.seek').evaluate("el=>{el.value=90;el.oninput();el.onchange()}")
    b.locator('.sync').click(); a.locator('.play').click(); b.locator('.play').click()
    page.wait_for_function('nodes.length===1 && nodes[0].starts===1 && gains[1].peak()>0.001 && gains[2].peak()>0.001',timeout=30000)
    if not actual:
        page.wait_for_timeout(350)
        rate,hz=page.evaluate('[nodes[0].node.playbackRate.value,gains[2].hz()]')
        assert abs(rate-1)>0.04 and abs(hz-330)<4,(rate,hz)
        print(f'PCM Key lock: rate {rate:.4f}, output {hz:.2f} Hz (reference 330 Hz)',flush=True)
    page.locator('.mx-mode').click()
    page.wait_for_function("document.querySelector('.mx-stat-b').textContent.includes('pcm')")
    before=page.locator('.mx-B .mx-clock').inner_text()
    native_before=page.evaluate('({...mediaWrites[1]})')
    def secs(t):
        m,s=t.split(':'); return float(m)*60+float(s)
    hold('B','plus'); hold('B','minus')
    after=page.locator('.mx-B .mx-clock').inner_text()
    assert secs(after)-secs(before)>1.0,(before,after)
    assert page.evaluate('nodes.length===1 && nodes[0].starts===1 && nodes[0].stops===0')
    assert page.evaluate('audios[1].paused')
    assert page.evaluate('({...mediaWrites[1]})')==native_before
    page.wait_for_function('gains[1].peak()>0.001 && gains[2].peak()>0.001')
    print('PCM: audible on both decks, clock advanced, no source restart/stop during Bend',flush=True)
    for w,h in [(375,667),(667,375),(1366,768)]:
        page.set_viewport_size(dict(width=w,height=h))
        page.wait_for_timeout(100)
        bounds=page.locator('#jam-dj').evaluate('''d=>Array.from(d.querySelectorAll('.mx-play .play,.mx-bend button,.mx-cue button,.mx-cross .cross'))
            .every(n=>{let r=n.getBoundingClientRect();return r.width>0&&r.height>0&&r.top>=-1&&r.left>=-1&&r.bottom<=innerHeight+1&&r.right<=innerWidth+1})''')
        assert bounds,(w,h)
    page.locator('.mx-mode').click()
    b.locator('.seek').evaluate("el=>{el.value=10;el.oninput();el.onchange()}")
    assert page.evaluate('nodes.length===2 && nodes[0].stops>=1 && nodes[1].starts===1')
    b.locator('.play').click(); b.locator('.set').click()
    prepared=page.evaluate('({...allocations})')
    b.locator('.hold').hover();page.mouse.down()
    page.wait_for_function('nodes.length===3 && nodes[2].starts===1')
    assert prepared==page.evaluate('({...allocations})'), 'Paused CUE allocated a voice'
    page.mouse.up()
    assert page.evaluate('nodes[2].stops===1')
    a.locator('.play').click()
    page.wait_for_function('audios[0].paused')
    load(a,'pcm')
    a.locator('.lock').check()
    if actual:
        a.locator('.seek').evaluate("el=>{el.value=15;el.oninput();el.onchange()}")
        b.locator('.seek').evaluate("el=>{el.value=90;el.oninput();el.onchange()}")
    # Freeze only the clock exposed to JS. The real WebKit audio graph still runs.
    page.evaluate('''()=>{
        const ctx=contexts[0], frozen=ctx.currentTime, suspend=ctx.suspend.bind(ctx);
        window.cycles=0;
        ctx.suspend=()=>{cycles++;return suspend()};
        Object.defineProperty(ctx,'currentTime',{configurable:true,get:()=>frozen});
    }''')
    a.locator('.play').click(); b.locator('.play').click()
    page.wait_for_function('nodes.length===5 && gains[1].peak()>0.001 && gains[2].peak()>0.001')
    page.locator('.mx-mode').click()
    page.wait_for_function("['a','b'].every(s=>document.querySelector('.mx-stat-'+s).textContent.includes('pcm'))")
    def clocks():
        return [secs(page.locator(f'.mx-{side} .mx-clock').inner_text()) for side in 'AB']
    retry=page.locator('.mx-recover')
    retry.wait_for(state='visible')
    assert page.evaluate('cycles===1')
    stalled=clocks()
    page.wait_for_timeout(500)
    assert stalled==clocks()
    retry.click()
    page.wait_for_function('cycles===2')
    page.evaluate('delete contexts[0].currentTime')
    retry.wait_for(state='hidden')
    page.wait_for_function("contexts[0].state==='running' && !document.querySelector('.mx-summary').textContent.includes('held')")
    print('Simulated frozen clock: auto cycle, manual retry and recovery passed',flush=True)
    start=clocks()
    for side in 'AB':
        hold(side,'plus',500); hold(side,'minus',500)
    assert all(end-begin>1.5 for begin,end in zip(start,clocks()))
    assert page.evaluate('nodes.length===5 && nodes.slice(-2).every(r=>r.starts===1 && !r.stops && r.node.buffer.sampleRate===24000)')
    page.wait_for_function('gains[1].peak()>0.001 && gains[2].peak()>0.001')
    size=page.evaluate('nodes.slice(-2).reduce((n,r)=>n+r.node.buffer.length*r.node.buffer.numberOfChannels*4,0)')
    assert page.evaluate('cycles===2')
    assert size<=192*1048576
    print(f'Dual PCM: {size/1048576:.2f} MiB, both clocks and Bend passed',flush=True)
    # Playing seek: many moves are previews, then exactly one new voice.
    # The inactive deck's source and clock must be untouched.
    def drag_seek(selector, start, end, cancel=False):
        loc=page.locator(selector)
        box=loc.bounding_box()
        x,y=box['x']+box['width']*start,box['y']+box['height']/2
        peer=page.evaluate('nodes.length')
        loc.evaluate("el=>el.addEventListener('pointerdown',e=>window.djTestPointerId=e.pointerId,{once:true})")
        page.mouse.move(x,y);page.mouse.down()
        page.mouse.move(box['x']+box['width']*end,y,steps=15)
        page.wait_for_timeout(100)
        assert page.evaluate('nodes.length')==peer
        assert loc.locator('.dj-seek-target').is_visible()
        if cancel:
            loc.evaluate("el=>el.dispatchEvent(new PointerEvent('pointercancel',{pointerId:window.djTestPointerId,bubbles:true}))")
        page.mouse.up()
        if cancel:
            assert page.evaluate('nodes.length')==peer
        else:
            page.wait_for_function('n=>nodes.length===n+1',arg=peer)
        assert not loc.locator('.dj-seek-target').is_visible()
    peer=page.evaluate('nodes.length-1')
    peer_time=clocks()[1]
    count=page.evaluate('nodes.length')
    drag_seek('.mx-A .dj-wave',0.4,0.25)
    assert page.evaluate('n=>nodes[n].stops===0',peer)
    assert page.evaluate('nodes.length')==count+1
    assert abs(clocks()[0]-tracks[0]['duration']*.25)<2.0
    assert clocks()[1]>=peer_time
    drag_seek('.mx-A .mx-scope',0.5,0.7)
    drag_seek('.mx-A .dj-wave',0.3,0.5,cancel=True)
    assert page.evaluate('n=>nodes[n].stops===0',peer)
    page.wait_for_function('gains[1].peak()>0.001 && gains[2].peak()>0.001')
    if not actual:
        page.wait_for_timeout(300)
        assert abs(page.evaluate('gains[1].hz()')-220)<4
    page.locator('.mx-mode').click()
    assert a.locator('.lock').is_checked() and b.locator('.lock').is_checked()
    # Range input previews without relaunch; change commits once.
    count=page.evaluate('nodes.length')
    a.locator('.seek').evaluate("el=>{for(let t=5;t<8;t+=0.1){el.value=t;el.oninput()}}")
    assert page.evaluate('nodes.length')==count
    a.locator('.seek').evaluate("el=>el.onchange()")
    page.wait_for_function('n=>nodes.length===n+1',arg=count)
    assert page.evaluate('n=>nodes[n].stops===0',peer)
    a.locator('.play').click()
    count=page.evaluate('nodes.length')
    a.locator('.dj-wave').click(position={'x':40,'y':15})
    assert page.evaluate('nodes.length')==count
    a.locator('.set').click()
    assert a.locator('.mark').inner_text()!='0:00.0'
    a.locator('.play').click()
    page.wait_for_function('n=>nodes.length===n+1',arg=count)
    print('Seek preview/commit, cancellation, fine waveform, range, paused CUE, PCM lock and peer continuity passed',flush=True)
    # Swap in both directions. Retain node counters, not references to old audio buffers.
    for playing,idle,dest,side in [(a,b,'0',1),(b,a,'1',2)]:
        if not idle.locator('.load').is_enabled():
            idle.locator('.play').click()
        assert playing.locator('.load').is_disabled()
        assert playing.locator('.lock').is_checked()
        before=page.evaluate('nodes.map(n=>[n.starts,n.stops])')
        page.evaluate('nodes.forEach(r=>{if(r.stops) r.node=null})')
        idle.locator('.tracks').select_option(dest)
        load(idle,'pcm')
        assert idle.locator('.lock').is_checked()
        assert str(int(dest)+1)+' ·' in idle.locator('.titleLine').inner_text()
        assert before==page.evaluate('nodes.map(n=>[n.starts,n.stops])')
        assert playing.locator('.load').is_disabled()
        page.wait_for_function(f'gains[{side}].peak()>0.001')
        if side==1:
            idle.locator('.play').click()
            page.wait_for_function('gains[2].peak()>0.001')
    b.locator('.play').click()
    print('PCM Key lock and live replacement A → B / B → A passed',flush=True)
    # Use a known manual grid on generated tones. A burst must retain all
    # requested jumps without allocating one Worklet/source for every click.
    for deck in (a,b):
        if not deck.locator('.load').is_enabled():
            deck.locator('.play').click()
        deck.locator('.seek').evaluate("el=>{el.value=5;el.oninput();el.onchange()}")
        deck.locator('.grid-set').click()
        deck.locator('.dj-quantize').click()
        deck.locator('.dj-jump-size').select_option('1')
        assert deck.locator('.dj-quantize').get_attribute('aria-pressed')=='true'
    # Start B first, then A. Do not compare a playing deck to the old
    # paused seek value: Playwright/OS timing can move it several beats.
    b.locator('.play').click()
    peer=page.evaluate('nodes.length-1')
    a.locator('.play').click()
    page.wait_for_function('gains[1].peak()>0.001 && gains[2].peak()>0.001')
    count=page.evaluate('nodes.length')
    period=60/float(a.locator('.bpm').input_value())
    # Actual starts are captured at the Web Audio boundary. The 16 forward
    # and 16 back commands must cancel from the first jump's snapped beat.
    a.locator('.dj-jump-forward').evaluate("""el=>{
        const back=el.parentElement.querySelector('.dj-jump-back');
        for(let i=0;i<16;i++)el.click();
        // Simulate a slow main-thread task lasting beyond the 40 ms gate.
        // A pending queue must not be bypassed by elapsed wall-clock time.
        const until=performance.now()+65;while(performance.now()<until){}
        for(let i=0;i<16;i++)back.click();
    }""")
    try:
        page.wait_for_function("([n,p])=>nodes.length>=n+2 && Math.abs(nodes[nodes.length-1].offset-(nodes[n].offset-p))<.01 && nodes.filter(r=>r.starts&&!r.stops).length===2",
                               arg=[count,period],timeout=5000)
    except Exception:
        print('Beat Jump burst offsets:',page.evaluate('n=>nodes.slice(n-1).map(r=>({offset:r.offset,at:r.at,starts:r.starts,stops:r.stops}))',count),flush=True)
        raise
    assert page.evaluate('n=>nodes[n].stops===0',peer)
    assert page.evaluate('nodes.length')-count==2
    page.wait_for_function('gains[1].peak()>0.001 && gains[2].peak()>0.001')
    # The UI must follow the actual source clock, not the fixture's 5s.
    page.wait_for_function("""()=>{const r=nodes[nodes.length-1],p=r.offset+(contexts[0].currentTime-r.at)*r.node.playbackRate.value;
        return Math.abs(+document.querySelector('#jam-dj section .dj-wave').getAttribute('aria-valuenow')-p)<.35;
    }""",timeout=5000)
    assert page.evaluate('nodes.filter(n=>n.starts&&!n.stops).length===2')
    print('Locked PCM burst: 32 beat jumps, bounded voice allocation, peer continuity PASS',flush=True)
    # Both decks loop at the AudioBufferSource layer with Key Lock enabled.
    # 100+ complete cycles are measured by real AudioContext elapsed time;
    # no timer-driven PCM seeking or new voice allocation is permitted.
    for deck in (a,b):
        deck.locator('.play').click()
        deck.locator('.seek').evaluate("el=>{el.value=5;el.oninput();el.onchange()}")
        deck.locator('.dj-loop-size').select_option('0.25')
        deck.locator('.dj-loop-auto').click()
        assert deck.locator('.dj-loop-auto').get_attribute('aria-pressed')=='true'
        deck.locator('.play').click()
    page.wait_for_function('gains[1].peak()>0.001 && gains[2].peak()>0.001')
    pair=page.evaluate('nodes.map((r,i)=>({r,i})).filter(x=>x.r.starts&&!x.r.stops).map(x=>x.i)')
    assert len(pair)==2
    assert page.evaluate('ids=>ids.every(i=>nodes[i].node.loop)',pair)
    count=page.evaluate('nodes.length')
    page.evaluate('''ids=>{window.loopTestStart=contexts[0].currentTime;
        window.loopTestPeriod=Math.max(...ids.map(i=>(nodes[i].node.loopEnd-nodes[i].node.loopStart)/nodes[i].node.playbackRate.value));}''',pair)
    page.wait_for_function('contexts[0].currentTime-loopTestStart>=101*loopTestPeriod',timeout=40000)
    # Pitch change (Bend) must not create or stop a source.
    rate_before=page.evaluate('i=>nodes[i].node.playbackRate.value',pair[0])
    a.locator('.plus').hover();page.mouse.down()
    page.wait_for_timeout(350)
    rate_during=page.evaluate('i=>nodes[i].node.playbackRate.value',pair[0])
    page.mouse.up()
    assert rate_during>rate_before+.005,(rate_before,rate_during)
    # Web Audio parameter writes become visible at a render quantum;
    # wait for pointerup + the audio-thread rate update, rather than race it.
    page.wait_for_function("([i,rate])=>Math.abs(nodes[i].node.playbackRate.value-rate)<.001",
                           arg=[pair[0],rate_before],timeout=3000)
    # Persistent Pitch fader (separate from the momentary Bend above).
    pitch=a.locator('.pitch')
    prior_pitch=pitch.input_value()
    bounds=page.evaluate('ids=>ids.map(i=>[nodes[i].node.loopStart,nodes[i].node.loopEnd])',pair)
    pitch.fill('4')
    page.wait_for_function("i=>Math.abs(nodes[i].node.playbackRate.value-1.04)<.001",arg=pair[0],timeout=3000)
    page.wait_for_timeout(500)
    assert page.evaluate('ids=>ids.map(i=>[nodes[i].node.loopStart,nodes[i].node.loopEnd])',pair)==bounds
    pitch.fill(prior_pitch)
    page.wait_for_function("([i,rate])=>Math.abs(nodes[i].node.playbackRate.value-rate)<.001",arg=[pair[0],rate_before],timeout=3000)
    assert a.locator('.lock').is_checked() and b.locator('.lock').is_checked()
    assert a.locator('.lock').is_disabled() and b.locator('.lock').is_disabled()
    assert page.evaluate('nodes.length')==count
    assert page.evaluate('ids=>ids.every(i=>nodes[i].node.loop && !nodes[i].stops)',pair)
    for deck,i in zip((a,b),pair):
        pos=float(deck.locator('.dj-wave').get_attribute('aria-valuenow'))
        limits=page.evaluate('i=>[nodes[i].node.loopStart,nodes[i].node.loopEnd]',i)
        assert limits[0]-.04<=pos<=limits[1]+.04,(pos,limits)
    page.wait_for_function('gains[1].peak()>0.001 && gains[2].peak()>0.001')
    print('Dual PCM: 100+ real-clock loop cycles, Key Lock, pitch, no voice restart PASS',flush=True)
    # EXIT only changes loop property; peer continues. Re-enable the same
    # saved range, then test pause and resuming without losing the loop.
    a.locator('.dj-loop-exit').click()
    assert page.evaluate('i=>!nodes[i].node.loop && !nodes[i].stops',pair[0])
    assert page.evaluate('i=>nodes[i].node.loop && !nodes[i].stops',pair[1])
    a.locator('.dj-loop-re').click()
    assert a.locator('.dj-loop-auto').get_attribute('aria-pressed')=='true'
    a.locator('.play').click()
    a.locator('.play').click()
    page.wait_for_function('nodes.filter(r=>r.starts&&!r.stops).every(r=>r.node.loop)')
    a.locator('.dj-loop-exit').click()
    b.locator('.dj-loop-exit').click()
    b.locator('.play').click()
    a.locator('.dj-scan').click()
    page.wait_for_function('''()=>{const d=document.querySelectorAll('#jam-dj section')[0];
        return d.querySelector('.dj-scan').textContent==='Rescan' &&
               /^(Detected|No steady beat)/.test(d.querySelector('.dj-info').textContent)}''',timeout=120000)
    print('PCM rescan:',a.locator('.dj-info').inner_text(),flush=True)
    page.locator('.mx-exit').click(); page.wait_for_function('!player.djActive && contexts[0].state==="closed"')
    assert page.evaluate('audios.every(a=>a.paused)')
    print('PCM seek, CUE, cleanup and Mix bounds passed',flush=True)


def main():
    parser=argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--track-a');parser.add_argument('--track-b');parser.add_argument('--headed',action='store_true')
    parser.add_argument('--sync-only', action='store_true', help='Measure PCM beats on the audio graph for 60 seconds')
    browser_options(parser, default=os.environ.get('DJ_BROWSER', 'webkit'))
    args=parser.parse_args()
    # Keep the older direct-invocation executable override working.
    if args.browser == 'chromium' and not args.chromium_path and os.environ.get('CHROMIUM'):
        args.chromium_path = Path(os.environ['CHROMIUM'])
    if bool(args.track_a)!=bool(args.track_b):
        parser.error('Supply both --track-a and --track-b, or neither')
    with TemporaryDirectory() as folder, sync_playwright() as pw:
        tmp=Path(folder)
        if args.sync_only:
            from dj_sync_smoke import sync_tracks, sync_smoke
            tracks=sync_tracks(tmp)
        else:
            tracks=[make_track(tmp,0,args.track_a),make_track(tmp,1,args.track_b)]
        for name in ('dj.js','dj.css','dj-analysis.js','dj-beatgrid.js'):
            shutil.copy(ROOT/'app/player'/name,tmp/name)
        (tmp/'player').mkdir();shutil.copy(ROOT/'app/player/dj-worker.js',tmp/'player/dj-worker.js')
        shutil.copy(ROOT/'app/player/dj-keylock.js',tmp/'player/dj-keylock.js')
        shutil.copy(ROOT/'app/player/dj-beatgrid.js',tmp/'player/dj-beatgrid.js')
        (tmp/'index.html').write_text(HTML.replace('__TRACKS__',json.dumps(tracks)),encoding='utf-8')
        server=ThreadingHTTPServer(('127.0.0.1',0),partial(Handler,directory=folder))
        threading.Thread(target=server.serve_forever,daemon=True).start()
        try:
            browser=launch(pw,args,headless=not args.headed)
            print(f'{args.browser} {browser.version}; media={"MP3" if args.track_a else "generated WAV"}',flush=True)
            page=browser.new_page(viewport={'width':1366,'height':768});page.set_default_timeout(15000)
            errors=[];page.on('pageerror',lambda error:errors.append(str(error)))
            page.goto(f'http://127.0.0.1:{server.server_port}/')
            try:
                verify_version(browser,args,page)
                if args.sync_only:
                    mixer_response(page)
                    sync_smoke(page,tracks)
                else:
                    smoke(page,tracks,bool(args.track_a),server)
                assert not errors,errors
                print('DJ engine smoke PASS',flush=True)
            except Exception:
                print('Browser errors:',errors,flush=True)
                print('Status:',page.locator('.dj-deck-status').all_text_contents(),flush=True)
                print('Media diagnostics:',page.evaluate('''()=>({errors:mediaErrors,blobs:audioBlobs,nativeReplacements,
                    decks:audios.map(m=>({ready:m.readyState,network:m.networkState,paused:m.paused,
                        duration:m.duration,error:m.error&&{code:m.error.code,message:m.error.message},
                        kind:m.currentSrc.startsWith('blob:')?'blob':m.currentSrc?'media':'empty'}))})'''),flush=True)
                print('Key Lock:',page.locator('.mx-keylock-details').all_text_contents(),flush=True)
                raise
            finally:
                browser.close()
        finally:
            server.shutdown();server.server_close()

if __name__=='__main__':
    main()
