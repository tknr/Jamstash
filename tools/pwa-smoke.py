#!/usr/bin/env python3
"""Test real PWA registration, icons, static caches and offline navigation.

HTTP loopback is a browser-defined secure context. No external network or
Airsonic account is required. --https also works on browsers accepting the
fixture's temporary certificate for Service Worker fetches.
"""
import argparse
import json
import re
import shutil
import ssl
import subprocess
import threading
from functools import partial
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from tempfile import TemporaryDirectory
from playwright.sync_api import sync_playwright
from browser_targets import browser_options, launch, verify_version

ROOT = Path(__file__).resolve().parent.parent


class FixtureServer(ThreadingHTTPServer):
    request_queue_size = 128


class Handler(SimpleHTTPRequestHandler):
    def log_message(self, format, *args):
        if len(args) >= 2 and str(args[1]).startswith(('4','5')):
            print('HTTP error:',format % args,flush=True)

    def end_headers(self):
        # Prove the offline experiment uses CacheStorage, not HTTP cache.
        self.send_header('Cache-Control','no-store')
        super().end_headers()


def test(page, context, url, assets, version, args):
    page.goto(url+'probe.html')
    print('Secure fixture loaded',flush=True)
    assert page.evaluate("isSecureContext && 'serviceWorker' in navigator && 'caches' in window")
    if args.browser == 'msedge':
        verify_version(page.context.browser,args,page)
    prefix='jamstash-shell:'+url+':'
    old=prefix+'obsolete'
    unrelated='other-application-test-cache'
    page.evaluate("async names=>{for(const name of names) await caches.open(name);}",[old,unrelated])
    page.goto(url)
    print('App loaded, waiting for Service Worker activation',flush=True)
    page.wait_for_function("""async()=>{const registration=await navigator.serviceWorker.getRegistration();
        return registration && registration.active && registration.active.state==='activated';}""", timeout=60000)
    print('Service Worker activated',flush=True)
    # Navigate by an ordinary link after activation; Playwright's reload
    # and protocol navigation can bypass a worker in some engines.
    page.reload()
    page.evaluate('navigator.serviceWorker.ready.then(r=>r.scope)')
    page.goto(url+'probe.html')
    page.locator('#app-link').click()
    page.wait_for_load_state('load')
    print('Controller:',page.evaluate('navigator.serviceWorker.controller?.scriptURL'),flush=True)
    assert page.evaluate('!!navigator.serviceWorker.controller'), 'Navigation not controlled by active worker'
    print('New navigation is controlled',flush=True)
    page.wait_for_function("window.angular && angular.element(document.documentElement).injector()")
    names=page.evaluate('caches.keys()')
    assert prefix+version in names and old not in names and unrelated in names,names
    cached=page.evaluate("""async name=>{
        const cache=await caches.open(name);return (await cache.keys()).map(r=>r.url).sort();
    }""",prefix+version)
    expected=sorted(url+name.removeprefix('./') for name in assets)
    assert cached==expected,(set(expected)-set(cached),set(cached)-set(expected))
    icons=page.evaluate("""async()=>{
        const manifest=await fetch('manifest.webmanifest').then(r=>{if(!r.ok)throw Error(r.status);return r.json();});
        const paths=manifest.icons.map(i=>({src:i.src,size:Number(i.sizes.split('x')[0])}));
        paths.push({src:document.querySelector('link[rel="apple-touch-icon"]').getAttribute('href'),size:180});
        return await Promise.all(paths.map(async i=>{
            const response=await fetch(i.src);const image=new Image();
            image.src=i.src;await image.decode();
            return {src:i.src,status:response.status,mime:response.headers.get('content-type'),
                expected:i.size,width:image.naturalWidth,height:image.naturalHeight};
        }));
    }""")
    assert len(icons)==3 and {i['expected'] for i in icons}=={180,192,512},icons
    assert all(i['status']==200 and 'image/png' in i['mime'] and i['width']==i['height']==i['expected'] for i in icons),icons
    print('PNG icons / manifest / Apple touch icon: HTTP 200, correct decoded dimensions',flush=True)
    # Requests outside the exact shell must remain network-only.
    probes=[{'path':'manifest.webmanifest?token=fixture'}, {'path':'api-probe.json'},
            {'path':'track-probe.wav'}, {'path':'images/pwa-512.png','headers':{'Range':'bytes=0-9'}}]
    assert page.evaluate("""async probes=>{const responses=await Promise.all(probes.map(p=>fetch(p.path,{headers:p.headers})));
        return responses.every(r=>r.ok);}""",probes)
    assert page.evaluate("""async name=>(await (await caches.open(name)).keys()).map(r=>r.url).sort()""",prefix+version)==expected
    # With network disabled, the actual worker serves the entry page and
    # all required JS/CSS/icons. Query/API/audio/range requests must fail.
    context.set_offline(True)
    try:
        page.goto(url,wait_until='load')
        page.wait_for_function("window.angular && angular.element(document.documentElement).injector()")
        assert page.locator('[dj-mode]').count()==1
        assert page.evaluate("""async()=>{
            const r=await fetch('FONT-AWESOME-LICENSE.txt');
            return r.ok && (await r.text()).includes('CC BY 4.0 License');
        }""")
        if not page.locator('[dj-mode]').is_visible():
            page.locator('#menu-toggle').click()
        page.locator('[dj-mode]').click()
        page.locator('#jam-dj.mx-open').wait_for()
        assert page.locator('.mx-A .play svg[data-dj-icon="play"]').is_visible()
        assert page.locator('.mx-A .load svg[data-dj-icon="folder-open"]').is_visible()
        assert page.locator('.mx-exit svg[data-dj-icon="xmark"]').is_visible()
        page.locator('.mx-exit').click()
        print('Offline inline DJ icons and bundled attribution PASS',flush=True)
        assert page.evaluate("""async()=>{
            const r=await fetch('images/pwa-512.png');return r.ok && (await r.blob()).size>0;
        }""")
        assert page.evaluate("""async probes=>(await Promise.all(probes.map(async p=>{
            try {await fetch(p.path,{headers:p.headers,cache:'no-store'});return false;} catch (_) {return true;}
        }))).every(Boolean)""",probes), 'Non-shell request was served while offline'
    finally:
        context.set_offline(False)
    print(f'PWA Service Worker: activated, {len(expected)} exact cached assets, old cache removed, unrelated cache retained',flush=True)
    print('Offline app reload / icon / no API, query, media or range caching PASS',flush=True)


def main():
    parser=argparse.ArgumentParser(description=__doc__)
    browser_options(parser)
    parser.add_argument('--https',action='store_true')
    args=parser.parse_args()
    with TemporaryDirectory() as folder, sync_playwright() as pw:
        root=Path(folder)/'app/jamstash'
        shutil.copytree(ROOT/'dist',root)
        sw=(root/'sw.js').read_text()
        assets=json.loads(re.search(r'const STATIC = (\[.*?\]);',sw).group(1))
        version=json.loads(re.search(r'const version = ("[0-9a-f]{16}");',sw).group(1))
        assert len(assets)>3 and all((root/name.removeprefix('./')).is_file() for name in assets)
        (root/'probe.html').write_text('<!doctype html><title>Fixture</title><link rel="icon" href="data:,"><a id="app-link" href="index.html">Open app</a>')
        (root/'api-probe.json').write_text('{"fixture":true}')
        (root/'track-probe.wav').write_bytes(b'test-media')
        server=FixtureServer(('127.0.0.1',0),partial(Handler,directory=folder))
        if args.https:
            cert=Path(folder)/'cert.pem'; key=Path(folder)/'key.pem'
            subprocess.run(['openssl','req','-x509','-newkey','rsa:2048','-nodes','-days','1',
                '-subj','/CN=localhost','-addext','subjectAltName=IP:127.0.0.1','-keyout',str(key),'-out',str(cert)],
                check=True,stdout=subprocess.DEVNULL,stderr=subprocess.DEVNULL)
            tls=ssl.SSLContext(ssl.PROTOCOL_TLS_SERVER);tls.load_cert_chain(cert,key)
            server.socket=tls.wrap_socket(server.socket,server_side=True)
        threading.Thread(target=server.serve_forever,daemon=True).start()
        try:
            with launch(pw,args) as browser:
                print(f'{args.browser} {browser.version}; PWA DIST',flush=True)
                if args.browser!='msedge': verify_version(browser,args)
                context=browser.new_context(ignore_https_errors=True)
                page=context.new_page();page.set_default_timeout(30000)
                url=f'{"https" if args.https else "http"}://127.0.0.1:{server.server_port}/app/jamstash/'
                test(page,context,url,assets,version,args)
                print('PWA regression PASS',flush=True)
        finally:
            server.shutdown();server.server_close()


if __name__=='__main__':
    main()
