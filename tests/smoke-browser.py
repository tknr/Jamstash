#!/usr/bin/env python3
"""Run end-to-end smoke checks against a local mock Subsonic API.
Requires Python Playwright plus an installed browser. Not an iOS device test.
"""
import argparse, functools, io, json, os, threading, wave, math, struct
from pathlib import Path
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from urllib.parse import urlparse, parse_qs
from playwright.sync_api import sync_playwright, expect

ROOT=Path(__file__).resolve().parents[1]
TRACKS=[{'id':'101','title':'Track A 日本語','artist':'Artist A','album':'Album A','duration':2,'suffix':'wav','path':'Artist A/Album A/Track A 日本語.wav'}, {'id':'102','title':'Track B','artist':'Artist B','album':'Album B','duration':2,'suffix':'wav'}]
TRACKS[1]['track']=2
PLAYLIST={'id':'1','name':'Mock 日本語','songCount':2,'entry':TRACKS}
CALLS=[]
buf=io.BytesIO()
with wave.open(buf,'wb') as f:
    f.setnchannels(1); f.setsampwidth(2); f.setframerate(8000); f.writeframes(b'\0\0'*16000)
AUDIO=buf.getvalue()
class Handler(SimpleHTTPRequestHandler):
    def __init__(self,*args,**kwargs): super().__init__(*args,directory=str(ROOT/'dist'),**kwargs)
    def log_message(self,*args): pass
    def do_GET(self):
        url=urlparse(self.path)
        if not url.path.startswith('/rest/'): return super().do_GET()
        method=url.path.split('/')[-1].split('.')[0]; args=parse_qs(url.query); CALLS.append(method)
        if method=='stream':
            data=AUDIO; status=200; range_header=self.headers.get('Range')
            if range_header and range_header.startswith('bytes='):
                start,end=range_header[6:].split('-',1); start=int(start or 0); end=int(end) if end else len(data)-1; end=min(end,len(data)-1)
                self.send_response(206); self.send_header('Content-Range',f'bytes {start}-{end}/{len(data)}'); data=data[start:end+1]
            else: self.send_response(200)
            self.send_header('Accept-Ranges','bytes'); self.send_header('Content-Type','audio/wav'); self.send_header('Content-Length',str(len(data))); self.end_headers(); self.wfile.write(data); return
        info={
            'ping':{},'getIndexes':{'indexes':{'index':[{'name':'A','artist':[{'id':'a','name':'Artist A'}]}]}},
            'getMusicFolders':{'musicFolders':{'musicFolder':[{'id':1,'name':'Music'}]}},
            'getPlaylists':{'playlists':{'playlist':[{'id':'1','name':'Mock 日本語','owner':'test','songCount':2}]}},
            'getPlaylist':{'playlist':PLAYLIST},'getSong':{'song':dict(TRACKS[1],path='Artist B/Track B.wav')},
            'getGenres':{'genres':{'genre':[{'value':'House'}]}}, 'getPodcasts':{'podcasts':{'channel':[]}},
            'getAlbumList':{'albumList':{'album':[{'id':'a','title':'Album A','name':'Album A','artist':'Artist A','isDir':True}]}},
            'getRandomSongs':{'randomSongs':{'song':TRACKS}}, 'scrobble':{},
            'getMusicDirectory':{'directory':{'id':'a','name':'Artist A','child':TRACKS}}
        }.get(method,{})
        response={'subsonic-response':{'status':'ok','version':'1.16.1',**info}}
        body=json.dumps(response,ensure_ascii=False).encode(); ctype='application/json'
        if args.get('callback'):
            body=args['callback'][0].encode()+b'('+body+b');'; ctype='application/javascript'
        self.send_response(200); self.send_header('Content-Type',ctype+'; charset=utf-8'); self.send_header('Content-Length',str(len(body))); self.end_headers(); self.wfile.write(body)

def main():
    ap=argparse.ArgumentParser(); ap.add_argument('--browser',choices=['chromium','firefox','webkit'],default='chromium'); ap.add_argument('--executable'); ap.add_argument('--screenshots',type=Path); args=ap.parse_args()
    http=ThreadingHTTPServer(('127.0.0.1',0),Handler); threading.Thread(target=http.serve_forever,daemon=True).start(); base=f'http://127.0.0.1:{http.server_port}'
    with sync_playwright() as p:
        kw={'headless':True}
        if args.executable: kw['executable_path']=args.executable
        if args.browser=='chromium': kw['args']=['--no-sandbox','--disable-dev-shm-usage']
        browser=getattr(p,args.browser).launch(**kw)
        for width,height,touch in [(1366,768,False),(375,667,True),(667,375,True),(320,568,True),(820,1180,True)]:
            context=browser.new_context(viewport={'width':width,'height':height},has_touch=touch,accept_downloads=True,service_workers='block')
            page=context.new_page(); errors=[]; page.on('pageerror',lambda e: errors.append(str(e))); page.on('console',lambda m: errors.append(m.text) if m.type=='error' and 'Error:' in m.text else None)
            page.goto(base+'/#/settings'); page.locator('#Username').fill('test'); page.locator('#Password').fill('testpassword'); page.locator('#Server').fill(base); page.locator('#Protocol').select_option(label='json'); page.locator('#NotificationSong').uncheck(); page.locator('#AutoPlay').uncheck(); page.locator('#ShowQueue').uncheck(); page.locator('#settings a[title="Save Settings"]').click()
            expect(page.locator('#tabLibrary')).to_be_visible(timeout=10000)
            if width<768: page.get_by_role('button',name='Browse',exact=True).click()
            page.locator('#left-component').get_by_text('Playlists',exact=True).click(); page.locator('#PlaylistContainer').get_by_text('Mock 日本語',exact=True).click()
            expect(page.locator('#right-component .song').first).to_be_visible()
            page.locator('#action_ExportPlaylist').click(); expect(page.locator('.export-dialog')).to_be_visible(); expect(page.locator('.export-dialog').get_by_text('2 tracks',exact=False)).to_be_visible()
            with page.expect_download() as d: page.get_by_role('button',name='Save file',exact=True).click()
            download=d.value; data=download.path().read_text(encoding='utf-8'); assert download.suggested_filename=='Mock 日本語.m3u8', download.suggested_filename
            assert 'Artist A/Album A/Track A 日本語.wav' in data and 'Artist B/Track B.wav' in data and 'testpassword' not in data, data
            assert CALLS.count('getSong')>=1
            page.get_by_role('button',name='Close',exact=True).click(); page.locator('#action_PlayAlbum').click()
            page.wait_for_function("document.querySelector('audio') && !document.querySelector('audio').paused", timeout=10000)
            # Native audio is the same element across queue toggles and tracks.
            page.evaluate("window.__audio = document.querySelector('audio')")
            page.get_by_role('button',name='Queue',exact=True).click(); expect(page.locator('#SideBar')).to_be_visible()
            assert page.evaluate("document.querySelector('audio') === window.__audio")
            assert page.evaluate("document.documentElement.scrollWidth <= innerWidth + 1")
            assert page.evaluate("document.querySelector('#player').getBoundingClientRect().bottom <= innerHeight + 1")
            if args.screenshots:
                args.screenshots.mkdir(parents=True,exist_ok=True); page.screenshot(path=str(args.screenshots/f'{args.browser}-{width}x{height}.png'))
            page.get_by_role('button',name='Queue',exact=True).click(); expect(page.locator('#SideBar')).to_be_hidden()
            page.wait_for_function("document.querySelector('audio').src.includes('id=102')",timeout=8000)
            assert not errors, errors
            print(f'PASS {args.browser} {width}x{height}: login, playlist API, M3U8 download, native audio, auto-next, queue toggle, viewport, no JS errors',flush=True)
            context.close()
        browser.close()
    http.shutdown()
if __name__=='__main__': main()
