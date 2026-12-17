# DJ Mode 0.2.5 - playback stability and engine comparison

Base: `feature/dj-mode-0.2`, commit `f55c67a` (0.2.4). No new runtime package or build configuration. Existing CUE/BPM/waveform IndexedDB records are unchanged. The default Stream engine retains native Key Lock and streaming.

## Engine choice

Controls > Engine (next Load) is per deck. Choose the mode, then click Load for the selected track. Changing the selector alone never switches playback. Pause the deck before loading; PCM Load also requires both decks paused and scans finished. The label beside the selector and Monitor show the loaded mode.

- **Stream**: original media-element streaming. Set `playbackRate` and `preservesPitch` only when the actual value changes. Key Lock remains available if the browser supports it.
- **Preload (native)**: fetch a complete compressed file into a temporary Blob URL, then use the same native audio engine. Key Lock remains available. This separates network delivery from native rate/pitch-correction behavior. Requires CORS and a full HTTP response; a partial response is rejected. Wait for Load to finish before pressing Play.
- **PCM (no Key lock)**: experimental whole-track 44.1 kHz decoded AudioBuffer. Change the running AudioBufferSourceNode's playbackRate AudioParam in place. The node is recreated only for intentional seek, pause/resume or track change, not for Bend/Fader/Sync. This changes pitch as well as tempo; native Key Lock is disabled in this mode. Previous native Key Lock preference is restored on a native Load. Do not use it as a pitch-preserving engine.

Only one PCM deck is supported at a time, including a decode in progress. To test the other deck, reload the first in Stream/Preload mode first. The compressed file limit is 40 MiB; PCM requires known track duration and allows up to 192 MiB of stereo float32 samples (about 9m30s at 44.1 kHz). Actual decoded length/channel count and expected duration are checked. This is a retained-buffer limit, not a guarantee of peak memory: decoding, browser internals, waveform analysis and the Blob can require additional memory. Start with one PCM track; the other can use Stream. PCM loading can be slow on a mobile device. The 120 s timeout covers the download, not the native decode. Closing the dialog or reloading cancels the fetch and ignores stale decode results; a decode already in progress cannot be aborted by JS. Full-track local loading is serialized. Blob URLs, sources, timers and PCM reservations are released when replaced/closed. No offline copies are persisted. No silent fallback to another engine is performed. If preload fails, choose Stream and Load again.

Analysis can reuse the temporary Blob URL instead of fetching the song again. Existing analysis cache is preferred; no forced Rescan. Avoid new scans while performing.

## Monitor

Enable Monitor in Controls; return to Mix or remain in Controls. Existing FPS, JS, long-frame and buffer metrics are retained. Each deck shows:

- `stream`, `local` or `pcm`: actual selected engine after Load.
- `wait`: native media waiting events; not necessarily network-specific.
- `stall N/Mms`: intervals of unchanged playback position while playing, sampled every 200 ms, starting at approximately 350 ms. M is the maximum *observed* interval, not exact audio-dropout length. Seeking, pause and hidden page intervals are excluded. PCM position is derived from the AudioContext clock, so this cannot prove the audible output is uninterrupted.
- `pause`: unexpected media pause events while playback was requested (not normal user pause/end).
- `rate X/Y`: explicit rate writes / native pitch-lock writes since Load. Bend should change X on press/release without increasing Y. This does not count browser-internal changes.
- `ctx`: AudioContext state (Mix summary).

## Compare on iPhone

Use the same two songs, 30 FPS, Smooth scroll on, Monitor on. Test on 5G without screen recording first; capture Monitor after repeated +/- presses. Try 1) Stream + Key Lock on, 2) Preload + Key Lock on, 3) Preload + Key Lock off, 4) A Stream, B PCM (Key Lock unavailable). Start both tracks after loading. In each case hold Bend for 1-2 seconds, release, repeat. If only the stream fails, investigate delivery/range buffering. If both native modes fail but PCM works, investigate the native media rate/pitch correction path. A stall-free monitor is not proof of absence of audible gaps.

## Regression

From the repo root:

```sh
node tools/dj-analysis-test.js
node tools/dj-queue-test.js
node tools/dj-render-test.js
node tools/dj-audio-test.js
./build.sh
```

`dj-audio-test.js` mocks media I/O and checks guarded setters, AudioParam clock, no node restart on Bend, seek/pause/end, local limits, reservation, cancellation and cleanup, stall probe. It does not execute real Safari or Web Audio processing.

## Ubuntu 24.04 WebKit

Install a separate Python venv (do not change Jamstash's Yarn dependencies):

```sh
sudo apt install python3-venv
python3 -m venv ~/.venvs/jamstash-webkit
source ~/.venvs/jamstash-webkit/bin/activate
python -m pip install --upgrade playwright
python -m playwright install --with-deps webkit
DJ_BROWSER=webkit python tools/dj-engine-smoke.py
DJ_BROWSER=webkit python tools/dj-engine-smoke.py --headed
```

The standalone test uses a localhost HTTP server, generated WAVs, a minimal Angular directive adapter, and synthetic cached waveform data. Actual HTMLMediaElement and Web Audio nodes are used. It compares native Preload vs PCM, verifies rate writes, clock progress, source lifetime, signal presence at both deck gain meters, seek/CUE and basic Mix control bounds. It reports native clock stalls and continues the PCM comparison. It is not an end-to-end Airsonic test or an audio recording analysis. For your own MP3s:

```sh
sudo apt install ffmpeg
DJ_BROWSER=webkit python tools/dj-engine-smoke.py --track-a /path/a.mp3 --track-b /path/b.mp3
```

The original files are not part of the patch. For the existing Angular/Bower fixture after `bower install`, you can also run `DJ_BROWSER=webkit python tools/dj-smoke.py`.

For manual checks:

```sh
sudo apt install epiphany-browser libwebkit2gtk-4.1-0 webkit2gtk-driver
epiphany https://192.168.11.2/app/jamstash/
/usr/lib/x86_64-linux-gnu/webkit2gtk-4.1/MiniBrowser https://192.168.11.2/app/jamstash/
```

Use a normal desktop session; trust the LAN HTTPS CA as appropriate. `MiniBrowser` path is for amd64. WebKitGTK/Playwright Linux are not iOS Safari: media backend/codecs, OS audio stack, GPU/compositing, resource limits and touch input differ. Final playback-stability validation still needs the iPhone SE3. Official references: https://playwright.dev/python/docs/intro and https://playwright.dev/python/docs/browsers .
