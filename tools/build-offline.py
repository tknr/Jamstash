#!/usr/bin/env python3
"""Rebuild dist using the vendor assets bundled in the supplied repository.
No npm/bower/network required. Does not update third-party libraries.
"""
from pathlib import Path
import hashlib, re, shutil, tempfile

root = Path(__file__).resolve().parents[1]
app, dist = root/'app', root/'dist'

def only(pattern):
    files = sorted(dist.glob(pattern))
    if len(files) != 1:
        raise SystemExit(f'Expected exactly one bundled vendor asset matching {pattern}; found {files}')
    return files[0]

vendor_js = only('scripts/vendor.min*.js')
vendor_css = only('styles/vendor.min*.css')
with tempfile.TemporaryDirectory(dir=root) as folder:
    target = Path(folder)/'dist'; target.mkdir()
    (target/'scripts').mkdir(); (target/'styles').mkdir()
    shutil.copy2(vendor_js, target/'scripts'/vendor_js.name)
    shutil.copy2(vendor_css, target/'styles'/vendor_css.name)
    # Keep vendor stylesheet resources and fonts with their original revision names.
    for p in (dist/'styles').iterdir():
        if p.is_dir(): shutil.copytree(p, target/'styles'/p.name)
        elif p.suffix != '.css': shutil.copy2(p, target/'styles'/p.name)
    for p in app.rglob('*'):
        if not p.is_file() or 'bower_components' in p.parts or p.name.endswith('_test.js'): continue
        rel = p.relative_to(app)
        if rel.parts[0] == 'images' or p.suffix in ('.css','.html','.json','.webmanifest') or rel.as_posix() == 'sw.js':
            dest = target/rel; dest.parent.mkdir(parents=True, exist_ok=True); shutil.copy2(p,dest)
    html = (app/'index.html').read_text()
    html = re.sub(r'<!-- build:css\(\.\) styles/vendor.min.css -->.*?<!-- endbuild -->',f'<link rel="stylesheet" href="styles/{vendor_css.name}">',html,flags=re.S)
    html = re.sub(r'<!-- build:js\(\{\.,app\}\) scripts/vendor.min.js -->.*?<!-- endbuild -->',f'<script src="scripts/{vendor_js.name}"></script>',html,flags=re.S)
    def bundle(match):
        paths = re.findall(r'<script src="([^"]+)"',match.group(0))
        data = '\n;\n'.join((app/path).read_text() for path in paths) + '\n'
        name = 'app.'+hashlib.sha256(data.encode()).hexdigest()[:12]+'.js'
        (target/'scripts'/name).write_text(data)
        return f'<script src="scripts/{name}"></script>'
    html = re.sub(r'<!-- build:js\(app\) scripts/scripts.min.js -->.*?<!-- endbuild -->',bundle,html,flags=re.S)
    html = re.sub(r'<!-- build:css\(app\) styles/concat.min.css -->|<!-- endbuild -->','',html)
    (target/'index.html').write_text(html)
    # Generate an exact static asset list for the offline distribution, excluding media or API calls.
    if (target/'sw.js').exists():
        assets = ['./'+p.relative_to(target).as_posix() for p in sorted(target.rglob('*')) if p.is_file() and p.name != 'sw.js']
        import json
        digest = hashlib.sha256()
        for asset in assets:
            digest.update(asset.encode()); digest.update((target/asset).read_bytes())
        sw = (target/'sw.js').read_text().replace('/* BUILD_ASSETS */ []',json.dumps(assets)).replace("/* BUILD_VERSION */ 'source-v1'",json.dumps(digest.hexdigest()[:16]))
        (target/'sw.js').write_text(sw)
    shutil.rmtree(dist)
    shutil.move(str(target),str(dist))
print('Rebuilt dist using bundled vendor assets.')
