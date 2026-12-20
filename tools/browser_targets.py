"""Exact release browser versions; Chromium 159 is an explicit Edge proxy."""
from pathlib import Path

TARGETS = {'firefox': '162.0.1', 'webkit': '27.2',
           'msedge': '159.0.4402.72', 'chromium': '159.0.8154.6'}


def browser_options(parser):
    parser.add_argument('--browser', choices=TARGETS, required=True)
    parser.add_argument('--edge-path', type=Path)
    parser.add_argument('--chromium-path', type=Path)


def launch(pw, args):
    if args.browser == 'msedge':
        options = {'executable_path':str(args.edge_path.resolve())} if args.edge_path else {'channel':'msedge'}
        return pw.chromium.launch(**options)
    if args.browser == 'chromium':
        options = {'executable_path':str(args.chromium_path.resolve())} if args.chromium_path else {}
        return pw.chromium.launch(**options)
    return getattr(pw,args.browser).launch()


def verify_version(browser, args, page=None):
    wanted = TARGETS[args.browser]
    if args.browser == 'msedge':
        if page is None:
            raise ValueError('Edge version check requires a secure-origin page')
        brands = page.evaluate("""async()=>navigator.userAgentData ?
            (await navigator.userAgentData.getHighEntropyValues(['fullVersionList'])).fullVersionList : []""")
        assert any(item['brand']=='Microsoft Edge' and item['version']==wanted for item in brands), brands
        print('Microsoft Edge full version:',wanted,flush=True)
    else:
        assert browser.version == wanted, (browser.version, wanted)
        if args.browser == 'chromium':
            print('Chromium 159 proxy for Edge 159.0.4402.72 (same engine major; not branded Edge)',flush=True)
