from pathlib import Path
import re, json, base64, io, wave
from playwright.sync_api import sync_playwright
import os
from playwright.sync_api import expect
# Test-only: inject static assets and mock API in an opaque browser document.
# Does not test HTTP navigation, actual download delivery, or iOS device behavior.
root=Path(__file__).resolve().parents[1]/'dist'
html=(root/'index.html').read_text()
html=re.sub(r'\sng-app="JamStash"','',html)
html=re.sub(r'<script[^>]*src="[^"]+"[^>]*></script>','',html)
html=re.sub(r'<link[^>]*>','',html)
styles='\n'.join((root/f).read_text() for f in ['styles/Style.css','player/player.css','queue/queue.css','subsonic/subsonic.css','player/repeat-directive/repeat-directive.css','subsonic/breadcrumbs-directive/breadcrumbs-directive.css','styles/Mobile.css'])
# No network activity; map local asset URLs to data URLs in CSS and templates.
def data(name):
 import mimetypes
 p=root/name
 if not p.is_file(): return 'data:,'
 return 'data:'+str(mimetypes.guess_type(p.name)[0] or 'application/octet-stream')+';base64,'+base64.b64encode(p.read_bytes()).decode()
styles=re.sub(r'url\([\'\"]?(?:\.\./)?(images/[^\)\'\"]+)[\'\"]?\)',lambda m:'url('+data(m[1])+')',styles)
def patch_html(h):
 return re.sub(r'(?<!ng-)(src|href)="(images/[^"#]+)(#[^"]+)?"',lambda m:m[1]+'="'+data(m[2])+(m[3] or '')+'"',h)
html=patch_html(html).replace('</head>','<style>'+styles+'</style></head>')
templates={str(p.relative_to(root)):patch_html(p.read_text()) for p in root.rglob('*.html') if p.name!='index.html'}
jsons={str(p.relative_to(root)):json.loads(p.read_text(encoding='utf-8-sig')) for p in root.rglob('*.json')}
# Browser location is opaque about:blank; provide the storage and URL services in-memory for this isolated test only.
init="""(function(){function storage(){const d={};return {getItem:k=>d[k]??null,setItem:(k,v)=>d[k]=String(v),removeItem:k=>delete d[k],clear:()=>Object.keys(d).forEach(k=>delete d[k]),key:i=>Object.keys(d)[i]??null,get length(){return Object.keys(d).length}}}Object.defineProperty(window,'localStorage',{value:storage()});Object.defineProperty(window,'sessionStorage',{value:storage()}); Object.defineProperty(document,'cookie',{get(){return ''},set(v){}}); })();"""
script="""
angular.module('JamStash').config(['$sceDelegateProvider',function(p){p.resourceUrlWhitelist(['**']);}]).config(['$provide',function($provide){
$provide.decorator('$browser',['$delegate',function(b){var url='https://jamstash.test/#/settings';b.url=function(v){if(v===undefined)return url;url=v;return b;};b.baseHref=function(){return '/';};b.onUrlChange=function(){return b;};b.$$checkUrlChange=function(){};return b;}]);
$provide.decorator('$httpBackend',['$delegate',function(b){return function(method,url,post,callback){var path=url.replace(/^https?:\\/\\/[^/]+\\/?/,'').split('?')[0];var response=window.__templates[path]; if(response!==undefined){setTimeout(()=>callback(200,response,'Content-Type: text/html','OK'),1);return;}if(window.__jsons[path]!==undefined){setTimeout(()=>callback(200,JSON.stringify(window.__jsons[path]),'Content-Type: application/json','OK'),1);return;}const m=path.split('/').pop().split('.')[0];window.__calls.push(m);const r=window.__api[m]||{};setTimeout(()=>callback(200,JSON.stringify({'subsonic-response':Object.assign({status:'ok',version:'1.16.1'},r)}),'Content-Type: application/json','OK'),1);};}]);
$provide.decorator('map',['$delegate',function(map){var orig=map.mapSong;map.mapSong=function(track){var song=orig.call(map,track);song.url=window.__audio;return song;};return map;}]);
$provide.decorator('playlistExporter',['$delegate',function(ex){ex.download=function(name,body){window.__export={name,body};};return ex;}]);
}]);
angular.module('JamStash').run(['$location','$templateCache',function(l,c){Object.keys(window.__templates).forEach(k=>c.put(k,window.__templates[k]));l.path('/settings');}]); angular.bootstrap(document.documentElement,['JamStash']);
"""
tracks=[dict(id='101',title='Track A 日本語',artist='Artist A',album='Album A',duration=2,suffix='wav',path='Artist A/Track A 日本語.wav'),dict(id='102',title='Track B',artist='Artist B',album='Album B',duration=2,suffix='wav')]
api={'ping':{},'getIndexes':{'indexes':{'index':[{'name':'A','artist':[{'id':'a','name':'Artist A'}]}]}},'getMusicFolders':{'musicFolders':{'musicFolder':[{'id':1,'name':'Music'}]}},'getPlaylists':{'playlists':{'playlist':[{'id':'1','name':'Mock 日本語','owner':'test','songCount':2}]}},'getPlaylist':{'playlist':{'id':'1','name':'Mock 日本語','songCount':2,'entry':tracks}},'getSong':{'song':dict(tracks[1],path='Artist B/Track B.wav')},'getGenres':{'genres':{'genre':[{'value':'House'}]}},'getPodcasts':{'podcasts':{'channel':[]}},'getAlbumList':{'albumList':{'album':[{'id':'a','title':'Album A','name':'Album A','artist':'Artist A','isDir':True}]}}}
buf=io.BytesIO()
with wave.open(buf,'wb') as f: f.setnchannels(1);f.setsampwidth(2);f.setframerate(8000);f.writeframes(b'\0\0'*24000)
audio='data:audio/wav;base64,'+base64.b64encode(buf.getvalue()).decode()
def navigate(page, route):
 # The harness mocks $browser.url; drive Angular routes without browser hash navigation.
 page.evaluate("route => {var i=angular.element(document.documentElement).injector(); i.get('$rootScope').$apply(function(){i.get('$location').path(route);});}", route)
with sync_playwright() as p:
 b=p.chromium.launch(executable_path=os.environ.get('CHROMIUM','/usr/bin/chromium'),args=['--no-sandbox']);
 for w,h,t in [(1366,768,False),(375,667,True),(667,375,True),(320,568,True),(820,1180,True)]:
  if os.environ.get('TEST_WIDTHS') and str(w) not in os.environ['TEST_WIDTHS'].split(','): continue
  c=b.new_context(viewport={'width':w,'height':h},has_touch=t); page=c.new_page(); errors=[]; page.on('pageerror',lambda e: errors.append(str(e))); page.on('console',lambda m: errors.append(m.text) if m.type=='error' and 'Error:' in m.text and not 'Failed to load resource' in m.text else None)
  page.set_content(html,wait_until='domcontentloaded'); page.add_script_tag(content=init); page.add_script_tag(content=next(root.glob('scripts/vendor.min*.js')).read_text()); page.add_script_tag(content=next(root.glob('scripts/app.*.js')).read_text()); page.evaluate('(x)=>Object.assign(window,x)',dict(__templates=templates,__jsons=jsons,__api=api,__audio=audio,__calls=[]));page.add_script_tag(content=script)
  try:
   page.locator('#Username').fill('test',timeout=5000);page.locator('#Password').fill('testpassword');page.locator('#Server').fill('https://jamstash.test');page.locator('#Protocol').select_option(label='json');page.locator('#NotificationSong').uncheck();page.locator('#AutoPlay').uncheck();page.locator('#ShowQueue').uncheck()
   expect(page.locator('#DefaultExportFormat')).to_have_value('m3u8');expect(page.locator('#DefaultExportMode')).to_have_value('original');expect(page.locator('#DefaultExportExtended')).to_be_checked()
   page.locator('#DefaultExportMode').select_option('posix');page.locator('#DefaultExportRoot').fill('relative');page.locator('#settings a[title="Save Settings"]').click();expect(page.locator('#PlaylistExportSettings [role=alert]')).to_contain_text('absolute Linux/macOS');expect(page.locator('#settings')).to_be_visible()
   page.locator('#DefaultExportRoot').fill('/mnt/music/');page.locator('#DefaultExportFormat').select_option('m3u');page.locator('#DefaultExportExtended').uncheck();page.locator('#settings a[title="Save Settings"]').click();page.locator('#tabLibrary').wait_for(state='visible',timeout=5000)
   saved=page.evaluate("JSON.parse(localStorage.getItem('Settings')).PlaylistExport");assert saved==dict(extension='m3u',mode='posix',root='/mnt/music/',extended=False),saved
   navigate(page, '/settings');expect(page.locator('#DefaultExportRoot')).to_have_value('/mnt/music/');expect(page.locator('#DefaultExportFormat')).to_have_value('m3u');expect(page.locator('#DefaultExportExtended')).not_to_be_checked()
   # A draft that was never saved must not change the export defaults.
   page.locator('#DefaultExportRoot').fill('/unsaved/');navigate(page, '/library');expect(page.locator('#tabLibrary')).to_be_visible()
   if w<768: page.get_by_role('button',name='Browse',exact=True).click()
   page.locator('#left-component').get_by_text('Playlists',exact=True).click(timeout=5000);page.locator('#PlaylistContainer').get_by_text('Mock 日本語',exact=True).click(timeout=5000);page.locator('#right-component .song').first.wait_for(timeout=5000)
   page.locator('#action_ExportPlaylist').click();page.locator('.export-dialog').get_by_text('2 tracks',exact=False).wait_for(timeout=5000)
   expect(page.locator('#exportFormat')).to_have_value('m3u');expect(page.locator('#exportMode')).to_have_value('posix');expect(page.locator('#exportRoot')).to_have_value('/mnt/music/');expect(page.locator('.export-check input')).not_to_be_checked()
   page.get_by_role('button',name='Save file',exact=True).click();export=page.evaluate('window.__export');assert export['name']=='Mock 日本語.m3u' and '/mnt/music/Artist B/Track B.wav' in export['body'] and '#EXTINF' not in export['body'],export
   page.locator('#exportFormat').select_option('m3u8');page.locator('#exportRoot').fill('/temporary');page.locator('.export-check input').check();page.get_by_role('button',name='Save file',exact=True).click();export=page.evaluate('window.__export');assert export['name']=='Mock 日本語.m3u8' and '/temporary/Artist B/Track B.wav' in export['body'] and '#EXTINF' in export['body'],export
   assert 'testpassword' not in export['body'];assert 'getSong' in page.evaluate('window.__calls')
   assert page.evaluate("JSON.parse(localStorage.getItem('Settings')).PlaylistExport")==saved
   page.get_by_role('button',name='Close',exact=True).click();page.locator('#action_ExportPlaylist').click();page.locator('.export-dialog').get_by_text('2 tracks',exact=False).wait_for(timeout=5000);expect(page.locator('#exportFormat')).to_have_value('m3u');expect(page.locator('#exportRoot')).to_have_value('/mnt/music/');expect(page.locator('.export-check input')).not_to_be_checked()
   page.get_by_role('button',name='Close',exact=True).click();page.locator('#action_PlayAlbum').click();page.wait_for_function("document.querySelector('audio') && !document.querySelector('audio').paused",timeout=5000)
   page.get_by_role('button',name='Queue',exact=True).click();page.locator('#SideBar').wait_for(timeout=5000);assert page.evaluate("document.querySelector('#player').getBoundingClientRect().bottom <= innerHeight + 1");assert page.evaluate('document.documentElement.scrollWidth <= innerWidth+1');
   path=Path(os.environ.get('SCREENSHOTS','test-screens'));path.mkdir(exist_ok=True);page.screenshot(path=str(path/f'chromium-{w}x{h}.png'))
   page.get_by_role('button',name='Queue',exact=True).click();page.locator('#SideBar').wait_for(state='hidden',timeout=5000);page.wait_for_function("document.querySelector('#songdetails li.song').textContent.includes('Track B')",timeout=7000)
   navigate(page, '/settings');expect(page.locator('#DefaultExportRoot')).to_have_value('/mnt/music/');page.locator('#settings a[title^="Reset Settings"]').click();expect(page.locator('#DefaultExportMode')).to_have_value('original');expect(page.locator('#DefaultExportFormat')).to_have_value('m3u8');expect(page.locator('#DefaultExportExtended')).to_be_checked();assert page.evaluate("localStorage.getItem('Settings')") is None
   print('PASS',w,h,'API export, saved settings, one-off override, reset, UI, audio, next track',flush=True)
   print('JS errors:',errors,flush=True)
  except Exception as e:
   print('FAIL',w,h,str(e),errors,flush=True); print(page.locator('body').inner_text()[:2000],flush=True);page.screenshot(path='test-failure.png'); raise
  assert not errors, errors
  c.close()
 b.close()
