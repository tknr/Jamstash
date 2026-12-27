"""Beat Sync regression using generated PCM clicks and the real mixer graph."""
import os
import wave


def sync_tracks(root):
    tracks = []
    for i, (bpm, anchor) in enumerate([(120, .10), (125, .34)]):
        name = f'click-{i}.wav'
        rate, duration = 24000, 96
        samples = bytearray(rate * duration * 2)
        for n in range(round(duration * bpm / 60)):
            j = round(rate * (anchor + n * 60 / bpm)) * 2
            samples[j:j+96] = b'\x00\x40' * 48
        with wave.open(str(root/name), 'wb') as audio:
            audio.setparams((1, 2, rate, 0, 'NONE', 'raw'))
            audio.writeframes(samples)
        tracks.append(dict(name=name, artist='Sync', url=name, id=i, bpm=bpm, anchor=anchor, duration=duration))
    (root/'measure.js').write_text("""
        class Probe extends AudioWorkletProcessor {
            constructor() { super(); this.last = [-sampleRate,-sampleRate]; }
            process(inputs) {
                for (let k=0; k<2; k++) {
                    const ch = inputs[k][0];
                    if (!ch) continue;
                    for (let i=0; i<ch.length; i++) {
                        if (Math.abs(ch[i]) > .05 && currentFrame+i-this.last[k] > sampleRate*.2) {
                            this.last[k] = currentFrame+i;
                            this.port.postMessage([k,this.last[k]/sampleRate]);
                        }
                    }
                }
                return true;
            }
        }
        registerProcessor('sync-probe',Probe);
    """, encoding='utf8')
    return tracks


def sync_smoke(page, tracks):
    page.evaluate("""async tracks=>{
        const db=await new Promise((resolve,reject)=>{
            const r=indexedDB.open('jamstash-dj',1);
            r.onupgradeneeded=()=>r.result.createObjectStore('tracks');
            r.onsuccess=()=>resolve(r.result);r.onerror=reject;
        });
        await new Promise((resolve,reject)=>{
            const tx=db.transaction('tracks','readwrite');
            for (const t of tracks) {
                const u=new URL(t.url,document.baseURI);
                const grid={bpm:t.bpm,anchorSec:t.anchor,manual:true};
                tx.objectStore('tracks').put({cue:1,hot:[2],bpm:t.bpm,grid,
                    analysis:{grid,bpm:t.bpm,seconds:t.duration,scanVersion:4,
                        peaks:new Uint8Array(1600),detail:new Uint8Array(9600)}},
                    JSON.stringify([u.origin,u.pathname,'fixture',t.id]));
            }
            tx.oncomplete=resolve;tx.onerror=reject;
        });
        window.saved=()=>new Promise(resolve=>{
            const r=db.transaction('tracks').objectStore('tracks').getAll();
            r.onsuccess=()=>resolve(JSON.stringify(r.result.map(({cue,hot,grid,bpm})=>[cue,hot,grid,bpm])));
        });
        window.before=await saved();
    }""", tracks)
    page.locator('#open').click()
    page.locator('.mx-mode').click()
    a, b = [page.locator('#jam-dj section').nth(i) for i in range(2)]
    for deck in [a, b]:
        deck.locator('.load').click()
        page.wait_for_function("i=>!document.querySelectorAll('section .play')[i].disabled", arg=int(deck == b))
    mode = page.locator('.mx-sync-mode')
    meter = page.locator('.mx-phase')
    master = page.locator('.mx-sync-master')
    b.locator('.sync').click()
    assert float(b.locator('.pitch').input_value()) == -4  # Legacy paused Tempo Sync
    b.locator('.reset').click()
    mode.click()
    b.locator('.sync').click()
    assert float(b.locator('.pitch').input_value()) == 0 and meter.inner_text() == '—'
    page.evaluate("""async()=>{
        const c=contexts[0];
        await c.audioWorklet.addModule('measure.js');
        window.hits=[[],[]];
        window.probe=new RealWorklet(c,'sync-probe',{numberOfInputs:2,numberOfOutputs:1});
        probe.port.onmessage=e=>hits[e.data[0]].push(e.data[1]);
        gains[1].connect(probe,0,0); gains[2].connect(probe,0,1); probe.connect(c.destination);
    }""")
    a.locator('.play').click()
    b.locator('.play').click()
    page.wait_for_function("hits.every(h=>h.length>=2)")
    assert meter.get_attribute('data-master') == 'A'
    a.locator('.sync').click()
    assert page.evaluate('nodes.length===2 && nodes.every(r=>!r.stops)')
    # Force a known initial offset even if the two Play gestures happened to align.
    page.evaluate("""()=>{
        const el=document.querySelectorAll('section .seek')[1];
        const a=contexts[0].currentTime-nodes[0].at;
        el.value=a+.38; el.oninput(); el.onchange();
    }""")
    b.locator('.sync').click()
    assert float(b.locator('.pitch').input_value()) == -4
    if os.environ.get('DJ_SYNC_ENDURANCE') == '1':
        for deck in (a, b):
            deck.locator('.dj-quantize').click()
            deck.locator('.dj-loop-auto').click()
            assert deck.locator('.dj-loop-auto').get_attribute('aria-pressed') == 'true'
        b.locator('.dj-follow').click()
        assert b.locator('.dj-follow').get_attribute('aria-pressed') == 'true'
        start = page.evaluate('contexts[0].currentTime')
        page.wait_for_function("t=>hits.every(h=>h.length && h[h.length-1]>=t+602)", arg=start, timeout=780000)
        left, right = page.evaluate('hits')
        beats = [t for t in left if start+.25 <= t <= start+601.25]
        errors = [1000*(t-min(right,key=lambda s:abs(t-s))) for t in beats]
        assert len(beats) >= 1201 and beats[-1]-beats[0] >= 599.999
        assert max(map(abs,errors)) <= 30 and b.locator('.dj-follow').get_attribute('aria-pressed') == 'true'
        print(f'PCM dual 4-beat loop LOCK {len(beats)} beats, peak {max(map(abs,errors)):.3f}ms', flush=True)
        return
    start = page.evaluate("contexts[0].currentTime")
    page.wait_for_function("t=>hits.every(h=>h.length && h[h.length-1]>=t+61.5)", arg=start, timeout=95000)
    left, right = page.evaluate('hits')
    beats = [t for t in left if start+.25 <= t <= start+61.25]
    assert len(beats) >= 121 and beats[-1]-beats[0] >= 59.999, len(beats)
    errors = [1000*(t-min(right,key=lambda s:abs(t-s))) for t in beats]
    print(f'120 BPM PCM graph ({beats[-1]-beats[0]:.3f}s): first={errors[0]:+.3f}ms '
          f'peak={max(map(abs,errors)):.3f}ms drift={errors[-1]-errors[0]:+.3f}ms', flush=True)
    assert max(map(abs,errors)) <= 30
    assert page.evaluate('nodes.length===4 && !nodes[0].stops && !nodes[3].stops')
    assert abs(float(meter.get_attribute('aria-valuenow'))) <= .06
    master.select_option('B')
    assert meter.get_attribute('data-master') == 'B'
    a.locator('.play').click()
    a.locator('.lock').check()
    a.locator('.dj-quantize').click()
    a.locator('.dj-loop-auto').click()
    a.locator('.play').click()
    a.locator('.sync').click()
    assert a.locator('.lock').is_checked()
    for selector in ['.dj-loop-auto', '.dj-quantize']:
        assert a.locator(selector).get_attribute('aria-pressed') == 'true'
    assert page.evaluate('!nodes[3].stops && nodes[nodes.length-1].node.loop')
    assert page.evaluate('async()=>before===await saved()')
    master.select_option('auto')
    assert meter.get_attribute('data-master') == 'B'
    b.locator('.play').click()
    assert meter.get_attribute('data-master') == 'A' and meter.inner_text() == '—'
    print('Tempo / Beat, AUTO, Master A/B, peer continuity, Loop, Q, Key Lock and saved metadata PASS', flush=True)
    a.locator('.play').click()
    a.locator('.lock').uncheck()
    a.locator('.dj-loop-exit').click()
    advanced_sync(page, a, b, master, mode)


def advanced_sync(page, a, b, master, mode):
    for deck, anchor in [(a,.10),(b,.34)]:
        deck.locator('.reset').click()
        deck.locator('.seek').evaluate('''(el,t)=>{el.value=t;el.oninput();el.onchange()}''', anchor)
    mode.click()
    assert mode.inner_text() == 'Bar'
    master.select_option('A')
    a.locator('.play').click()
    b.locator('.dj-start').select_option('4')
    page.evaluate("""()=>{
        const play=document.querySelectorAll('section .play')[1];
        for(let i=0;i<100;i++){
            play.click();
            if(!play.classList.contains('dj-queued')) throw Error('not armed '+i);
            play.click();
            if(play.classList.contains('dj-queued') || !nodes.at(-1).stops) throw Error('not canceled '+i);
        }
    }""")
    b.locator('.play').click()
    a.locator('.play').click()
    assert not b.locator('.play').evaluate("el=>el.classList.contains('dj-queued')")
    a.locator('.play').click()
    b.locator('.dj-start').select_option('1')
    b.locator('.play').click()
    at = page.evaluate('nodes.at(-1).at')
    page.wait_for_function('t=>hits.every(h=>h.at(-1)>t+.1)', arg=at)
    error = page.evaluate('t=>hits.map(h=>Math.min(...h.map(x=>Math.abs(x-t)*1000)))',at)
    assert max(error) <= 30, error
    b.locator('.dj-follow').click()
    assert b.locator('.dj-follow').get_attribute('aria-pressed') == 'true'
    a.locator('.pitch').evaluate('e=>{e.value=2;e.oninput()}')
    page.wait_for_function('Math.abs(nodes.at(-1).node.playbackRate.value*125-122.4)<.01')
    page.evaluate("""()=>{
        const master=document.querySelector('.mx-sync-master');
        const locks=document.querySelectorAll('section .dj-follow');
        for(let i=0;i<100;i++){
            master.value=i%2?'A':'B';master.onchange();
            if(locks[i%2].getAttribute('aria-pressed')!=='true') throw Error('lost lock '+i);
        }
    }""")
    b.locator('.pitch').evaluate('e=>{e.value=1;e.oninput()}')
    assert b.locator('.dj-follow').get_attribute('aria-pressed') == 'false'
    mode.click()
    assert mode.inner_text() == 'Tempo'
    b.locator('.dj-follow').click()
    assert abs(float(b.locator('.pitch').input_value())+2.08)<.01
    b.locator('.dj-follow').click()
    a.locator('.reset').click()
    assert abs(float(b.locator('.pitch').input_value())+2.08)<.01
    assert page.evaluate('async()=>before===await saved()')
    print(f'Advanced Sync: start errors {error} ms, 100 cancellations, 100 master changes, Bar/Tempo LOCK PASS',flush=True)
    b.locator('.play').click()
    b.locator('.dj-start').select_option('4')
    b.locator('.hold').focus()
    page.keyboard.down('Space')
    assert b.locator('.dj-follow-state').inner_text() == 'WAIT'
    page.keyboard.up('Space')
    assert page.evaluate('nodes.at(-1).stops && nodes.at(-1).offset===1')
    b.locator('.pad').first.click()
    assert b.locator('.dj-follow-state').inner_text() == 'WAIT'
    assert page.evaluate('nodes.at(-1).offset===2')
    b.locator('.play').click()
    b.locator('.dj-start').select_option('off')
    b.locator('.lock').check()
    b.locator('.play').click()
    mode.click()
    b.locator('.dj-follow').click()
    assert b.locator('.dj-follow').get_attribute('aria-pressed') == 'true'
    b.locator('.plus').focus()
    page.keyboard.down('Space')
    page.wait_for_function("document.querySelectorAll('.dj-follow-state')[1].textContent==='HOLD'")
    page.keyboard.up('Space')
    page.wait_for_function("document.querySelectorAll('.dj-follow-state')[1].textContent!=='HOLD'")
    b.locator('.dj-jump-forward').click()
    page.wait_for_function("Math.abs(+document.querySelector('.mx-phase').getAttribute('aria-valuenow'))<.06")
    assert b.locator('.dj-follow').get_attribute('aria-pressed') == 'true'
    assert b.locator('.lock').is_checked()
    print('CUE / Hot Cue cancel, Key Lock, Bend hold and Beat Jump with LOCK PASS',flush=True)
