# Jamstash

Stream music from your Subsonic or Airsonic server in a browser. Build a queue, export playlists or mix two tracks from the queue with **DJ Mode 0.2.18-r3**.

This fork adds a responsive player, an installable web app and two DJ decks to the [original Jamstash project](https://github.com/tsquillario/Jamstash).

[Quick start](#quick-start) · [Playlists](#playlists) · [DJ Mode](#dj-mode) · [Build and test](#build-and-test) · [Mixer & EQ 操作ガイド](docs/DJ-0.2.18.ja.md)

![DJ Mix with the two waveforms aligned at 120 BPM and Deck B locked to Deck A](docs/screenshots/mix.png)

## Quick start

Use the prebuilt files in `dist/` with a static web server. For a local preview, run these commands from a terminal with Git and Python 3 installed.

```bash
git clone https://github.com/tknr/Jamstash.git
cd Jamstash
python3 -m http.server 8080 --bind 127.0.0.1 --directory dist
```

1. Open [Jamstash on localhost](http://127.0.0.1:8080/). Open **Menu** if the navigation icons are hidden, then select **Settings** (gear).
2. Enter your server's base URL, username and password. Choose **json** for **Protocol** if your server is on the same origin or supports CORS. Leave **Jukebox** disabled for browser playback and DJ Mode.
3. Save the settings, open **Library** and select an artist or playlist. Add songs to the queue and press **Play**. Select **DJ** to load the queued tracks into the decks.

### Hosting and browser storage

- For other devices, serve the **contents of `dist/`** over HTTPS. Keep its directory structure intact so the web workers, audio worklet, icons and service worker load correctly. Use HTTPS for the music server as well. For separate origins, configure CORS on the API and media endpoints and support byte-range requests for seeking.
- Jamstash saves settings in browser storage and sends Subsonic credentials in API query parameters. The `enc:` password representation is reversible. Use a trusted browser profile and avoid sharing request URLs or logs that contain credentials.
- On iPhone, open the HTTPS site in Safari and choose **Share → Add to Home Screen**. The service worker caches the static application shell. Library requests, cover art from the API and music streams still need a server connection.

## Library and queue

![A saved playlist in the desktop library, with the queue on the right and playback controls along the bottom](docs/screenshots/library.png)

**Browse** opens the library on small screens. **Queue** shows the upcoming tracks beside the library on wide screens or over it on smaller screens. **Menu** hides the navigation and search tools while keeping playback controls available. Jamstash remembers the menu position.

The standard player uses native HTML audio. It supports seeking, repeat, keyboard shortcuts, optional queue and position saving, and system media controls where available. You can also browse starred music, podcasts and the Archive.org Live Music Archive.

## Playlists

Open **Library → Playlists**, then choose a saved playlist. If you changed the track order, select **Save** first. Both actions below read the playlist stored on the server.

| Export | Download audio |
| --- | --- |
| ![Export playlist with UTF-8 M3U8, unchanged paths and EXTINF metadata](docs/screenshots/export.png) | ![Download audio with the number of tracks, archive size and Save ZIP button](docs/screenshots/audio.png) |
| Choose **Save file** to write a UTF-8 M3U8 or M3U playlist. **Share file** appears on supported devices. | Choose **Save ZIP** to keep the original audio files. Your account needs download permission. |

**Export** preserves order and duplicate entries. It writes file paths, so the receiving player must have access to the music at those paths. Keep the API paths or specify a Linux/macOS, Windows drive or UNC root. Set defaults under **Settings → Playlist Export**, including whether to include `#EXTINF` metadata.

**Download audio** creates one ZIP containing the original tracks and a UTF-8 M3U8 playlist in playback order. Extract everything together. The M3U8 uses only the numbered filenames in the ZIP and ignores **Music library root**. Standalone **Export** retains its path settings. The archive must be smaller than 4 GiB (ZIP32, up to 65,533 tracks). Available browser memory and storage may impose lower limits.

Choose **Settings → Language → English** (default) or **日本語**, then **Save** to remember the choice in this browser.

## DJ Mode

The two decks share the regular player's queue. **Mix** puts waveforms, transport controls and the crossfader on one screen. **Controls** lets you edit the beat grid, set cues and choose the playback engine.

| Mobile library | Mix · Loop | Mix · Sync |
| --- | --- | --- |
| ![Compact library with Browse, Queue, DJ and the player visible](docs/screenshots/mobile.png) | ![Deck A looping four beats, with the loop highlighted in green](docs/screenshots/loop.png) | ![Deck B following Deck A with Beat Sync and LOCK on](docs/screenshots/sync.png) |

### Mixer and EQ

The header icons show where each button takes you. Select the vinyl record for **Mix**, the sliders for **Mixer** or the gear for **Controls**.

Open **Mixer** from **Mix** or **Controls**. Drag a knob up or down to adjust **Gain**, **High**, **Mid**, **Low** or **Filter**. Drag Filter down for low-pass or up for high-pass. Tap the label under a knob to reset it. The vertical faders adjust deck levels. Switch back with **Mix** or the **Controls** icon. Settings stay in effect until you close DJ Mode.

Tap **KILL LO**, **MID** or **HI** below either deck to cut that band. An active switch turns red with a white underline. Tap again to restore the band at its current EQ setting. All three switches together mute that deck. A red line on the Mix/Mixer button indicates that at least one band is cut.

![Mixer with the lows cut on Deck A and the highs cut on Deck B](docs/screenshots/eq-mix.png)

The meters beside the vertical faders (below the track selectors in Mix) show the signal after EQ and before the deck level and crossfader. The bar below the crossfader shows the master output. A red peak indicator warns that the signal reached full scale. Reduce Gain or the boosted bands if the deck peaks, or lower the master volume if only the mix peaks.

### Mix two tracks

1. Queue at least two tracks, select **DJ**, then choose a track and press **Load** on each deck. Wait for BPM and waveform analysis.
2. Open **Controls** and check the beat markers. For bar alignment, choose 3 or 4 beats per bar, seek to a known downbeat and press **SET 1** on each deck. Return to **Mix**.
3. Play Deck A first. **Auto** makes it the master. In the **Sync** panel, choose **1 bar** on Deck B and press **Play**. **WAIT** means the start is scheduled. Press **Play** again to cancel.
4. Once both decks are playing, tap **Tempo** in the header to select **Beat** or **Bar**. On the follower, press **SYNC** for a single alignment or **LOCK** to follow the master continuously. Move the crossfader from A to B.

| Mode | What follows the master |
| --- | --- |
| Tempo | Playback speed based on the original BPM |
| Beat | Grid tempo and beat position |
| Bar | Grid tempo and position within the bar. Both decks must use the same meter. |

The phase meter shows how far the follower is ahead (+) or behind (−). **ADJ** indicates a small speed correction. If the difference exceeds 80 ms, **SYNC!** prompts you to realign manually. Moving the follower's pitch slider releases the lock. **Key Lock** is a separate control that preserves musical pitch when playback speed changes.

<details>
<summary>Deck controls, loops and playback engines</summary>

![Controls view with beat grid editing, hot cues, loop settings, pitch and level for both decks](docs/screenshots/controls.png)

- **Jump** moves by 1, 2, 4, 8, 16, 32 or 64 beats. **Q** snaps newly set cue points and beat jumps to the grid.
- **Pads** provides four hot cues per deck. Beat grids and cue points are stored locally in IndexedDB.
- **Loop** creates an automatic loop. **Loop edit** sets manual IN and OUT points, halves or doubles the length. Exit and re-enter the loop with **Exit** and **RE**.
- **Engine (next Load)** defaults to PCM 24 kHz (Eco). PCM 44.1 kHz uses more memory. The decks share a 192 MiB PCM budget. Try Stream or native preload for long tracks. Native seeking and scheduled starts depend on the browser's media engine.
- **Monitor** displays performance diagnostics. It does not provide a separate headphone output.

</details>

[Advanced Sync 操作手順](docs/DJ-0.2.17.ja.md) · [Beat Sync](docs/DJ-0.2.16.ja.md) · [コンパクトメニュー](docs/Compact-Menu.ja.md)

Screenshots show DJ Mode 0.2.17 and the 0.2.18-r3 mixer running in Chromium with a local test server, fictional track names and synthetic test signals. The portrait views use a 375 × 667 viewport. DJ Mode 0.2.17 was also checked on desktop Firefox and iOS Safari.

## Build and test

The app uses AngularJS, jQuery and the Web Audio API. The application version in `package.json` and the DJ Mode version are tracked separately.

Use Node.js, npm and Yarn as listed in [mise.toml](mise.toml). Run the following from the repository root to install dependencies and rebuild `dist/`. The distribution task runs Bower and Grunt.

```bash
yarn install
yarn dist
```

Use `yarn serve` for development. To test playlist export and audio downloads, run the two Node checks.

```bash
node tests/test-export.cjs
node tools/playlist-audio-test.js
```

For DJ and PWA release checks on Ubuntu, install `uv` and run the browser setup once. The setup script installs Playwright and its browser dependencies.

```bash
./install_webkit.sh
./run_dj_beatgrid_release.sh
./run_dj_engine_smoke.sh --headless
```

The release suite tests Firefox, WebKit and Chromium. Chromium is the default Edge substitute. Set `DJ_EDGE_BROWSER=msedge` to use an installed Edge browser. The engine suite covers WebKit and the selected Chromium-based browser. See [browser targets](tools/browser_targets.py) and [development status](docs/DEVELOPMENT_STATUS.md).

## License

[GNU General Public License v2](gpl-2.0.txt). The bundled Font Awesome Free icons have their own [license](dist/FONT-AWESOME-LICENSE.txt).
