"""Exercise built Settings, DJ controls and the downloaded ZIP using a local REST fixture."""
import argparse
import threading
import zipfile
from functools import partial
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from tempfile import TemporaryDirectory

from playwright.sync_api import sync_playwright, expect
from browser_targets import browser_options, launch, verify_version


class Handler(SimpleHTTPRequestHandler):
    def log_message(self, *args):
        pass


def test(page, url):
    errors = []
    page.on('pageerror', lambda error: errors.append(str(error)))
    page.goto(url + '#/settings', wait_until='domcontentloaded')
    language = page.locator('#Language')
    expect(language).to_have_value('en')
    save = page.locator('#SettingsForm [ng-click="save()"]')
    expect(save).to_have_text('Save')
    language.select_option('ja')
    expect(save).to_have_text('保存')
    page.locator('#DefaultExportMode').select_option('posix')
    page.locator('#DefaultExportRoot').fill('/mnt/test-music')
    save.click()
    page.reload(wait_until='domcontentloaded')
    expect(language).to_have_value('ja')
    expect(page.locator('html')).to_have_attribute('lang', 'ja')
    expect(page.locator('#DefaultExportRoot')).to_have_value('/mnt/test-music')
    page.locator('[dj-mode]').click()
    expect(page.locator('#jam-dj .mx-exit')).to_have_attribute('aria-label', 'DJ 終了')
    page.locator('#jam-dj .mx-exit').click()
    # Synthetic login kept in memory. All REST requests are intercepted locally.
    song = dict(id='1', path='original/夏.mp3', size=134217728)
    playlist = dict(name='選曲', songCount=2, entry=[song, song])
    audio = b'fixture-audio'

    def rest(route):
        if '/download.view?' in route.request.url:
            route.fulfill(body=audio, content_type='audio/mpeg')
        else:
            route.fulfill(json={'subsonic-response': dict(status='ok', playlist=playlist)})

    page.route('**/rest/**', rest)
    page.evaluate("""() => {
        const inj = angular.element(document.documentElement).injector();
        Object.assign(inj.get('globals').settings, {
            Server: location.origin, Username:'fixture', Password:'fixture', Protocol:'json'
        });
        location.hash = '#/library';
    }""")
    button = page.locator('#action_DownloadPlaylist')
    button.evaluate("""el => {
        const scope = angular.element(el).scope();
        scope.$apply(() => { scope.selectedPlaylist = 'fixture'; });
    }""")
    for action, icon, label in [
        ('ExportPlaylist', 'file-export', '選択したプレイリストを書き出す'),
        ('DownloadPlaylist', 'download', '音声をダウンロード'),
        ('DeletePlaylist', 'trash-can', '選択したプレイリストを削除'),
        ('SavePlaylist', 'floppy-disk', 'プレイリストを保存'),
        ('RemoveSongs', 'eraser', '選択曲をプレイリストから削除'),
    ]:
        control = page.locator('#action_' + action)
        expect(control).to_have_accessible_name(label)
        expect(control.locator(f'svg[data-icon="{icon}"]')).to_be_visible()
    button.click()
    with page.expect_download() as result:
        page.get_by_role('button', name='ZIP を保存').click()
    download = result.value
    assert download.suggested_filename == '選曲.zip', download.suggested_filename
    with TemporaryDirectory() as folder:
        dest = Path(folder) / 'test.zip'
        download.save_as(dest)
        with zipfile.ZipFile(dest) as archive:
            assert archive.testzip() is None
            names = ['001 - 夏.mp3', '002 - 夏.mp3']
            assert archive.namelist() == names + ['選曲.m3u8']
            assert archive.read('選曲.m3u8').decode('utf-8').splitlines() == ['#EXTM3U'] + names
            assert all(archive.read(name) == audio for name in names)
    page.goto(url + '#/settings', wait_until='domcontentloaded')
    language.select_option('en')
    expect(save).to_have_text('Save')
    expect(page.locator('html')).to_have_attribute('lang', 'en')
    assert not errors, errors


if __name__ == '__main__':
    parser = argparse.ArgumentParser()
    browser_options(parser)
    args = parser.parse_args()
    dist = Path(__file__).resolve().parents[1] / 'dist'
    with ThreadingHTTPServer(('127.0.0.1', 0), partial(Handler, directory=str(dist))) as server:
        threading.Thread(target=server.serve_forever, daemon=True).start()
        with sync_playwright() as pw, launch(pw, args) as browser:
            page = browser.new_page(service_workers='block')
            page.set_default_timeout(15000)
            page.route('**/*', lambda r: r.continue_() if r.request.url.startswith('http://127.0.0.1:') else r.abort())
            if args.browser == 'msedge':
                page.goto(f'http://127.0.0.1:{server.server_port}/settings/settings.html')
            verify_version(browser, args, page)
            test(page, f'http://127.0.0.1:{server.server_port}/')
            print(args.browser, browser.version, 'Settings / DJ / ZIP / M3U8 PASS')
        server.shutdown()
