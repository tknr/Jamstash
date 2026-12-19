#!/usr/bin/env python3
"""Exercise the real header, toolbar, controller and CSS without Airsonic.
Uses a fixture for route data, queue, player and external services (no audio
engine test). Run after bower install, with Playwright in the existing env.
"""
import argparse
import threading
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path

from playwright.sync_api import sync_playwright

ROOT = Path(__file__).resolve().parent.parent

STUBS = r"""
// Angular uses jqLite. Only the legacy controller's jQuery hooks are stubbed.
window.$ = function (target) {
    var api = {mouseenter: function(){}, mouseleave: function(){},
        on: function(){}, keydown: function(){},
        hide: function(){if(typeof target === 'string') document.querySelectorAll(target).forEach(function(el){el.style.display='none';});}};
    return api;
};
$.ajaxSetup = function(){};
angular.module('JamStash', [])
.value('$cookieStore', {get: function(){}})
.value('lodash', {})
.value('utils', {getValue: function(){}, switchTheme: function(){}})
.value('globals', {settings: {Server:'', Username:'', Password:'', ShowQueue:false}})
.value('model', {})
.value('notifications', {})
.value('player', {queue:[]})
.value('persistence', {getSettings:function(){}})
.value('Page', {})
.value('subsonic', {})
.value('Loading', {isLoading:false})
.run(['$rootScope', '$location', function(s, location){
    s.searching = {query:'', typeId:'song', types:[{id:'song',name:'Song'}]};
    s.selectedPlaylist = 'fixture';
    s.selected = true;
    location.path('/library');
}]);
"""

def fixture():
    index = (ROOT / 'app/index.html').read_text()
    library = (ROOT / 'app/subsonic/subsonic.html').read_text()
    header = index[index.index('    <div id="container"'):index.index('        <div id="content">')]
    # Real route toolbar markup; dialogs are siblings in the application.
    toolbar = library[library.index('        <div class="route-toolbar">'):library.index('        <div class="export-overlay"')]
    return '''<!doctype html><html ng-app="JamStash" ng-controller="AppController">
<head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">
<link rel="stylesheet" href="/app/styles/Style.css">
<link rel="stylesheet" href="/app/styles/Mobile.css">
<style>#fixture-list{height:100%;overflow:auto}.fixture-song{padding:12px}</style>
</head><body>''' + header + '''
<div id="content"><div ng-view>
<div id="tabLibrary" ng-if="isActive('/library')">''' + toolbar + '''
<div class="js-panes"><div class="lgsection"><div id="fixture-list">
<div class="fixture-song" ng-repeat="n in [1,2,3,4,5,6,7,8,9,10,11,12,13,14,15,16,17,18]">
<input ng-if="$first" id="fixture-selected" type="checkbox" ng-model="$root.selected"> Song {{n}}</div>
</div></div></div></div>
<div id="tabArchive" ng-if="isActive('/archive')"><div class="route-toolbar">Archive search</div><div class="js-panes">Archive tracks</div></div>
<div id="fixture-settings" ng-if="isActive('/settings')">Settings</div>
</div></div>
<div id="SideBar" ng-show="layout.queueOpen">Queue fixture</div>
<div id="player-host"><div id="player"><div id="playercontainer"><button id="fixture-play" type="button">Play</button><input id="seek-track" type="range" value="20"></div></div></div>
</div><script src="/angular.js"></script><script>''' + STUBS + '''
</script><script src="/app/common/main-controller.js"></script></body></html>'''

def make_handler(angular_path):
    html = fixture().encode()
    class Handler(BaseHTTPRequestHandler):
        def log_message(self, *_):
            pass
        def do_GET(self):
            path = self.path.split('?')[0]
            if path == '/':
                data, mime = html, 'text/html; charset=utf-8'
            elif path == '/angular.js':
                data, mime = angular_path.read_bytes(), 'application/javascript'
            elif path in ('/app/styles/Style.css', '/app/styles/Mobile.css', '/app/styles/Dark.css',
                          '/app/common/main-controller.js'):
                data = (ROOT / path.lstrip('/')).read_bytes()
                mime = 'text/css' if path.endswith('.css') else 'application/javascript'
            else:
                self.send_error(404)
                return
            self.send_response(200)
            self.send_header('Content-Type', mime)
            self.send_header('Content-Length', str(len(data)))
            self.end_headers()
            self.wfile.write(data)
    return Handler

def context(browser, width, height, touch=False, init=None):
    ctx = browser.new_context(viewport={'width':width,'height':height}, has_touch=touch)
    if init:
        ctx.add_init_script(init)
    return ctx

def check(page, opened):
    toggle = page.locator('#menu-toggle')
    page.wait_for_function(
        "(opened) => document.querySelector('#menu-toggle').getAttribute('aria-expanded') === String(opened)", arg=opened)
    assert page.locator('#nav').is_visible() == opened
    assert page.locator('#jslogo').is_visible() == opened
    if page.locator('.route-toolbar').count():
        assert page.locator('.route-toolbar').is_visible() == opened
    assert toggle.is_visible()
    assert page.locator('#globalactions button', has_text='Queue').is_visible()
    assert page.locator('#globalactions button', has_text='DJ').is_visible()
    assert page.locator('#fixture-play').is_visible()
    assert page.evaluate("document.querySelector('#container').scrollWidth <= document.querySelector('#container').clientWidth + 1")
    assert page.evaluate("""() => {
      const p=document.querySelector('#player-host').getBoundingClientRect();
      const c=document.querySelector('#container').getBoundingClientRect();
      return p.top >= c.top && p.bottom <= c.bottom+1;
    }""")

def library_test(browser, url, width, height, opened, touch=False):
    ctx = context(browser, width, height, touch)
    try:
        page = ctx.new_page()
        page.goto(url)
        check(page, opened)
        if not opened:
            page.locator('#menu-toggle').click()
        check(page, True)
        page.locator('#Search').fill('Batucada')
        page.locator('#fixture-selected').uncheck()
        page.locator('#seek-track').evaluate("(e) => { e.value='61'; window.savedPlayer=e; }")
        page.locator('#Search').evaluate("(e) => {window.savedSearch=e;}")
        # The legacy fixed submenu can overlap the header on a narrow screen.
        # Force that geometry on every viewport; do not bypass hit testing.
        page.locator('#submenu_AddToPlaylist').evaluate("""(e) => {
            const r = document.querySelector('#menu-toggle').getBoundingClientRect();
            Object.assign(e.style, {display:'block', left:r.left+'px', top:r.top+'px'});
        }""")
        assert page.evaluate("""() => {
            const t = document.querySelector('#menu-toggle');
            const r = t.getBoundingClientRect();
            return t.contains(document.elementFromPoint(r.left+r.width/2, r.top+r.height/2));
        }"""), 'Floating submenu intercepts Menu'
        before = page.locator('.js-panes').bounding_box()['height']
        if touch:
            page.locator('#menu-toggle').tap()
        else:
            page.locator('#menu-toggle').click()
        check(page, False)
        after = page.locator('.js-panes').bounding_box()['height']
        assert after > before + 10, (width, height, before, after)
        assert page.locator('#globalactions button', has_text='Browse').is_visible()
        assert page.evaluate("document.querySelector('#seek-track') === window.savedPlayer && savedPlayer.value === '61'")
        page.locator('#menu-toggle').focus()
        page.keyboard.press('Enter')
        check(page, True)
        assert page.locator('#Search').input_value() == 'Batucada'
        assert page.evaluate("document.querySelector('#Search') === window.savedSearch")
        assert not page.locator('#fixture-selected').is_checked()
        assert not page.locator('#submenu_AddToPlaylist').is_visible()
        # Actual modal styling must still outrank the elevated Menu button.
        assert page.evaluate("""() => {
            const modal = document.createElement('div');
            modal.className = 'export-overlay';
            document.querySelector('#content').appendChild(modal);
            try {
                const r = document.querySelector('#menu-toggle').getBoundingClientRect();
                return modal.contains(document.elementFromPoint(r.left+r.width/2, r.top+r.height/2));
            } finally {
                modal.remove();
            }
        }"""), 'Menu overlaps modal overlay'
        assert page.evaluate("document.querySelector('#seek-track') === window.savedPlayer && savedPlayer.value === '61'")
        page.locator('#action_Archive').click()
        page.locator('#tabArchive').wait_for()
        page.locator('#menu-toggle').click()
        check(page, False)
        page.locator('#menu-toggle').click()
        check(page, True)
        page.locator('#action_Settings').click()
        page.locator('#fixture-settings').wait_for()
        page.locator('#menu-toggle').click()
        check(page, False)
        page.reload()
        check(page, False)
        page.locator('#menu-toggle').click()
        check(page, True)
        page.reload()
        check(page, True)
        print(f'{width}x{height}: list +{after-before:.0f}px, state/route/keyboard/reload OK')
    finally:
        ctx.close()

def preferences_test(browser, url):
    ctx = context(browser, 1366, 768)
    try:
        page = ctx.new_page()
        page.goto(url)
        check(page, True)
        page.set_viewport_size({'width':375,'height':667})
        check(page, False)
        page.set_viewport_size({'width':1366,'height':768})
        check(page, True)
        page.locator('#menu-toggle').click()
        check(page, False)
        page.set_viewport_size({'width':375,'height':667})
        check(page, False)
        page.locator('#menu-toggle').click()
        page.set_viewport_size({'width':1366,'height':768})
        check(page, True)
        page.set_viewport_size({'width':375,'height':667})
        check(page, True)
    finally:
        ctx.close()
    ctx = context(browser, 375, 667, init="Storage.prototype.getItem = Storage.prototype.setItem = function(){throw new Error('blocked');}")
    try:
        page = ctx.new_page()
        page.goto(url)
        check(page, False)
        page.locator('#menu-toggle').click()
        check(page, True)
        page.locator('#menu-toggle').click()
        check(page, False)
    finally:
        ctx.close()
    print('Viewport defaults, explicit preference and blocked storage OK')

def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--browser', choices=['chromium','firefox','webkit'], default='webkit')
    parser.add_argument('--executable-path')
    parser.add_argument('--angular', type=Path, default=ROOT / 'bower_components/angular/angular.js')
    args = parser.parse_args()
    if not args.angular.is_file():
        parser.error('AngularJS missing: run bower install or provide --angular')
    server = ThreadingHTTPServer(('127.0.0.1', 0), make_handler(args.angular.resolve()))
    threading.Thread(target=server.serve_forever, daemon=True).start()
    url = f'http://127.0.0.1:{server.server_port}/'
    try:
        with sync_playwright() as p:
            options = {'headless':True}
            if args.executable_path:
                options['executable_path'] = args.executable_path
            browser = getattr(p,args.browser).launch(**options)
            try:
                print(f'{args.browser} {browser.version}')
                for width,height,opened,touch in [(1366,768,True,False),(375,667,False,True),(667,375,False,True),(320,568,False,True)]:
                    # Firefox has no Playwright touch emulation requirement for layout.
                    library_test(browser,url,width,height,opened,touch and args.browser != 'firefox')
                preferences_test(browser,url)
            finally:
                browser.close()
    finally:
        server.shutdown()
        server.server_close()
    print('Compact menu smoke PASS')

if __name__ == '__main__':
    main()
