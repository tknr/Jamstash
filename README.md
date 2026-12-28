# Jamstash

Stream music from your Subsonic or Airsonic server in a browser. Build a queue, export playlists or mix two tracks from the queue with **DJ Mode 0.2.18-r3**.

This fork adds a responsive player, an installable web app and two DJ decks to the [original Jamstash project](https://github.com/tsquillario/Jamstash).

[Open Jamstash](https://tknr.github.io/Jamstash/dist/) · [User manual (English)](manual/manual.md) · [操作説明書（日本語）](manual/manual.ja.md)

## Run locally

For a local preview of the prebuilt app, use Git and Python 3.

```bash
git clone https://github.com/tknr/Jamstash.git
cd Jamstash
python3 -m http.server 8080 --bind 127.0.0.1 --directory dist
```

Open [localhost:8080](http://127.0.0.1:8080/). For self-hosting, serve the contents of `dist/` over HTTPS and preserve the directory structure for the workers, icons and service worker. Configure the music server for the origin of your deployment.

## Build and test

The app uses AngularJS, jQuery and the Web Audio API. The application version in `package.json` and the DJ Mode version are tracked separately.

Use Node.js, npm and Yarn as listed in [mise.toml](mise.toml). Run the following from the repository root to install dependencies and rebuild `dist/`. The distribution task runs Bower and Grunt.

```bash
yarn install
yarn dist
```

Use `yarn serve` for development. Run the Node checks for playlists and language settings.

```bash
node tests/test-export.cjs
node tools/playlist-audio-test.js
node tools/language-test.js
```

For DJ and PWA release checks on Ubuntu, install `uv` and run the browser setup once. The setup script installs Playwright and its browser dependencies.

```bash
./install_webkit.sh
./run_dj_beatgrid_release.sh
./run_dj_engine_smoke.sh --headless
```

To check the built language selector and ZIP download with a simulated REST server, run these after building `dist/` and installing the browsers.

```bash
env/bin/python tools/playlist-language-smoke.py --browser firefox
env/bin/python tools/playlist-language-smoke.py --browser webkit
env-chromium159/bin/python tools/playlist-language-smoke.py --browser chromium
```

The release suite tests Firefox, WebKit and Chromium. Chromium is the default Edge substitute. Set `DJ_EDGE_BROWSER=msedge` to use an installed Edge browser. The engine suite covers WebKit and the selected Chromium-based browser. See [browser targets](tools/browser_targets.py) and [development status](docs/DEVELOPMENT_STATUS.md).

## License

[GNU General Public License v2](gpl-2.0.txt). The bundled Font Awesome Free icons have their own [license](dist/FONT-AWESOME-LICENSE.txt).
