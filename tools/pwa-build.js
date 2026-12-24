/* Generate a deterministic, exact PWA shell from final Grunt output. */
'use strict';
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');

// Restrict the allowlist to packaged static assets (not arbitrary dist
// content, source maps, credentials, media or API data).
const runtime = new Set(['player/dj-worker.js', 'player/dj-beatgrid.js', 'player/dj-keylock.js']);
const templates = /^(archive|common|player|podcasts|queue|settings|subsonic)\/(?:[\w.-]+\/)*[\w.-]+\.html$/;
const staticData = new Set(['archive/json_collections.json', 'common/json_changelog.json']);
const styles = /^styles\/(?:[\w.-]+\/)*[\w.@-]+\.(?:css|png|gif|jpe?g|webp|svg|woff2?|ttf|otf|eot)$/i;
const images = /^images\/(?:[\w.-]+\/)*[\w.@-]+\.(?:png|gif|jpe?g|webp|svg|ico)$/i;
const scripts = /^scripts\/[\w.-]+\.js$/;

function allowed(name) {
    return name === 'index.html' || name === 'manifest.webmanifest' || name === 'FONT-AWESOME-LICENSE.txt' ||
        runtime.has(name) || staticData.has(name) ||
        templates.test(name) || styles.test(name) || images.test(name) || scripts.test(name);
}

function files(root, folder = '') {
    const out = [];
    for (const item of fs.readdirSync(path.join(root, folder), {withFileTypes: true})) {
        if (item.name.startsWith('.')) continue;
        const relative = folder ? folder + '/' + item.name : item.name;
        if (item.isDirectory()) out.push(...files(root, relative));
        else if (item.isFile() && allowed(relative)) out.push(relative);
    }
    return out;
}
function verifyIcon(root, name, size) {
    if (!/^images\/pwa-(180|192|512)\.png$/.test(name)) {
        throw Error('Unexpected PWA icon URL: ' + name);
    }
    const bytes = fs.readFileSync(path.join(root, name));
    if (bytes.length < 24 || !bytes.subarray(0,8).equals(Buffer.from([137,80,78,71,13,10,26,10])) ||
        bytes.toString('ascii',12,16) !== 'IHDR' ||
        bytes.readUInt32BE(16) !== size || bytes.readUInt32BE(20) !== size) {
        throw Error('Invalid PWA icon size/type: ' + name);
    }
}
function build(root, templatePath) {
    const manifest = JSON.parse(fs.readFileSync(path.join(root, 'manifest.webmanifest'), 'utf8'));
    if (manifest.start_url !== './' || manifest.scope !== './') throw Error('Manifest must use relative start_url and scope');
    for (const size of [192,512]) {
        const icon = (manifest.icons || []).find(item => item.sizes === size + 'x' + size && item.type === 'image/png');
        if (!icon || icon.src !== 'images/pwa-' + size + '.png') throw Error('Missing stable manifest icon: ' + size);
        verifyIcon(root, icon.src, size);
    }
    verifyIcon(root, 'images/pwa-180.png', 180);
    const html = fs.readFileSync(path.join(root, 'index.html'), 'utf8');
    if (!/<link\b[^>]*rel=["']apple-touch-icon["'][^>]*href=["']images\/pwa-180\.png["'][^>]*>/i.test(html)) {
        throw Error('Apple touch icon URL is missing or was renamed');
    }
    const assets = files(root).sort();
    for (const name of runtime) if (!assets.includes(name)) throw Error('Missing runtime asset: ' + name);
    if (!assets.includes('FONT-AWESOME-LICENSE.txt')) throw Error('Missing Font Awesome license');
    if (!assets.some(name => scripts.test(name)) || !assets.some(name => name.endsWith('.css'))) {
        throw Error('Missing built script or stylesheet');
    }
    const template = fs.readFileSync(templatePath, 'utf8');
    const hash = crypto.createHash('sha256').update(template);
    for (const name of assets) {
        const data = fs.readFileSync(path.join(root, name));
        hash.update(name + '\0' + data.length + '\0').update(data);
    }
    const version = hash.digest('hex').slice(0,16);
    const placeholder = '/* BUILD_ASSETS */ []';
    const versionPlaceholder = "/* BUILD_VERSION */ 'source-v1'";
    if (template.split(placeholder).length !== 2 || template.split(versionPlaceholder).length !== 2) {
        throw Error('Service Worker template placeholders missing or duplicated');
    }
    const output = template.replace(placeholder, JSON.stringify(assets.map(name => './' + name)))
        .replace(versionPlaceholder, JSON.stringify(version));
    fs.writeFileSync(path.join(root, 'sw.js'), output);
    return assets.length;
}
module.exports = build;
