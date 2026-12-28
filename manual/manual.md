# Jamstash user manual

[Open Jamstash](https://tknr.github.io/Jamstash/dist/) · [日本語](manual.ja.md) · [Project README](../README.md)

Jamstash plays music from your Subsonic or Airsonic server. The [hosted player](https://tknr.github.io/Jamstash/dist/) runs in your browser. Have your music server address and account ready. You can start listening without cloning or building the project.

[Connect](#connect) · [Play music](#play) · [Manage playlists](#lists) · [Export or download](#download) · [Mix two tracks](#dj) · [Deck controls](#decks) · [Troubleshooting](#help)

<a id="connect"></a>

## 1. Connect to your music server

1. Open [Settings](https://tknr.github.io/Jamstash/dist/#/settings). If you are already in the player, expand **Menu** and choose the gear.
2. Enter your music server **Username** and **Password**. In **Server**, enter the HTTPS base address, including any application path. For example, if you sign in at `https://music.example.org/airsonic/`, enter `https://music.example.org/airsonic`. Omit `/rest` and any page or query string.
3. Under **Options → Language**, keep **English** (default) or select **日本語**. The labels change immediately. To switch back, use **設定 → 表示言語 → English**.

![Login fields and English language selector in Settings](images/settings-en.png)

4. Leave **Jukebox → Enable** unchecked for playback on this device and for DJ Mode. Scroll down to **Advanced → Protocol**. Select **json** if your server allows cross-origin requests from the hosted player.
5. Select **Save** at the bottom of the form. After a successful connection the library opens. Reopen Settings to change the language or server later.

![Protocol set to json and Save at the bottom right of the form](images/lower-en.png)

**For the server administrator:** The hosted app's origin is `https://tknr.github.io`. Allow that origin on the REST and audio endpoints (CORS). Test the media URL as well as the API. Seeking works best with HTTP byte-range support. The legacy `jsonp` option cannot grant browser access to audio files for DJ decoding or ZIP downloads.

**On a shared device:** Settings are saved in browser storage. The password representation is reversible, and API request URLs can contain credentials. Use a trusted browser profile and keep request URLs and logs private.

<a id="play"></a>

## 2. Play music and build a queue

Choose **Library** (headphones). Expand **Browse** if the left column is hidden. Choose **Artists** and an album, open **Playlists**, or select **Song**, **Album** or **Artist** beside the search box and press the magnifying glass.

![Evening Set on the left, tracks in the middle, Blue Hour and Sundial queued on the right](images/library-en.png)

**Try it:** Select the rows for two tracks, then choose **+ Queue**. Open **Queue** and press ▶ beside the first track. The picture shows *Blue Hour* followed by *Sundial*. The bottom bar controls playback and position.

| Goal | Action |
| --- | --- |
| Add one track without interrupting playback | Use **+** on its row. |
| Play only this track | Use ▶ on the library row. This replaces the queue. |
| Play from here to the end | Double-click the row on desktop. This also replaces the queue. |
| Reorder or remove upcoming tracks | Use ↑ or ↓ in Queue, or remove a row with ×. Queue changes leave saved playlists intact. |
| Resume later | Enable **Settings → Save Progress** and save. Turn off **Auto Play** if you want playback to end with the queue. |

### Phone and keyboard

On a phone, **Menu** reveals the search and playlist actions. **Browse** opens the selection panel and **Queue** opens the upcoming tracks. Close the panel to return to the song list.

![Phone layout with Menu, Browse, Queue and DJ above the playlist](images/mobile-en.png)

On iPhone, open the hosted player in Safari and use **Share → Add to Home Screen** for quick access. The app caches its interface. Browsing and streaming still require a connection to your server.

With focus outside the controls, use **Space** to play or pause, **← / →** for previous or next, **− / +** for volume and **Esc** to hide the queue. These shortcuts are inactive in DJ Mode.

<a id="lists"></a>

## 3. Create and edit a playlist

A **queue** is the playback order on this device. A **playlist** is a named list on the server.

1. In Library, choose the standalone **+** beside **+ Playlist**, enter a name and confirm.
2. Select song rows, choose **+ Playlist** and pick the new list.
3. Open **Browse → Playlists → My Playlists** and choose the list. Use ↑ and ↓ to change the order. To take tracks out, select them and choose **Remove Song(s)**.
4. Select **Save** before exporting or downloading. Both actions read the server's saved order. **Delete** removes the whole playlist after confirmation.

<a id="download"></a>

## 4. Export or download

Open a saved playlist first. The actions appear above its tracks.

| What do you need? | Choose | What you get |
| --- | --- | --- |
| A list for a player that already has the audio | **Export** | One UTF-8 M3U8 or M3U file with paths to existing files |
| A copy of the music to take with you | **Download audio** | One ZIP with original audio and a matching UTF-8 M3U8 |

### Export paths to existing music

![Export playlist dialog with M3U8, original API paths and extended metadata selected](images/export-en.png)

1. Select **Export** and choose a format. Use **M3U8** unless the destination player requires the `.m3u` extension.
2. Choose **File paths** based on where the destination player sees the files. For example, if the API returns `Haru/Blue Hour.wav`, the choices below produce these paths.

| File paths | Music library root | Line in the playlist |
| --- | --- | --- |
| API path unchanged | Unused | `Haru/Blue Hour.wav` |
| Linux / macOS root | `/mnt/music` | `/mnt/music/Haru/Blue Hour.wav` |
| Windows / UNC root | `M:\Music` | `M:\Music\Haru\Blue Hour.wav` |

3. Optionally include **#EXTINF** for duration, artist and title. Select **Save file** or **Share file** where available. Set future defaults under **Settings → Playlist Export**.

If the API already returns absolute paths, use **API path unchanged**. The exported list contains file paths and preserves duplicate entries.

### Download the audio and playlist together

![Download audio dialog showing seven tracks ready for Save ZIP](images/zip-en.png)

1. Choose **Download audio**. Keep the tab open while Jamstash retrieves each original file. Your account needs download permission.
2. Check the track count and size, then select **Save ZIP**.
3. Extract the entire ZIP into one folder. Open the `.m3u8` file from that folder in your music player. Keep the numbered filenames unchanged.

For example, `Evening Set.m3u8` starts with the following lines. The first track appears again at position seven as `007 - Blue Hour.wav`.

```text
#EXTM3U
001 - Blue Hour.wav
002 - Sundial.wav
```

The ZIP uses relative filenames regardless of **Music library root**. It is a single ZIP32 archive under 4 GiB, with up to 65,533 tracks. Browser memory or storage can impose a lower limit. If the playlist is too large, create smaller playlists and download each separately.

<a id="dj"></a>

## 5. Mix two tracks

Start with two tracks of similar tempo in **Queue**. Lower the volume, turn off Jukebox and choose **DJ**. Regular playback pauses. Deck A is blue, Deck B is orange. Header icons show the view they will open.

| Icon | Destination | Use it for |
| --- | --- | --- |
| Vinyl record | **Mix** | Waveforms, playback, sync and crossfader |
| Gear inside DJ | **Controls** | Playback engine, grid and cue editing |
| Sliders | **Mixer** | Gain, EQ, filter and deck levels |

### Load the decks

Open **Controls**. Choose the first track on A and the second on B, then use the folder button on each deck. Wait for waveforms and BPM values. Scroll inside Controls for more options.

![Controls after loading Blue Hour at 120 BPM and Sundial at 125 BPM](images/controls-en.png)

### Move from A to B

1. Return to **Mix**. Move the horizontal A–B crossfader toward A. Press ▶ on A and leave the master selector on **Auto**.
2. Choose **Sync** in the panel selector. Start B. Tap **Tempo** in the header until it reads **Beat**, then press **SYNC** on B. In the example, B changes from 125 to 120 BPM. Check that the beat markers line up.
3. For continuous correction, enable **LOCK** on B. Listen as you move the crossfader through the center toward B. Pause A when the transition is complete.

![Mix with both decks at 120 BPM and the Sync controls open](images/mix-en.png)

**Tempo** matches speed. **Beat** also aligns beats. **Bar** aligns positions within a bar and needs matching meters. **SYNC** aligns once. Moving the follower's pitch slider releases **LOCK**. **Key Lock** separately preserves musical pitch as speed changes.

To start on a bar boundary, set the downbeat on both decks first. With A playing, select **1 bar** on B and press ▶. **WAIT** means the start is scheduled. Press ▶ again to cancel.

### Shape the transition

![Mixer with the red LO switch cutting the bass on Deck A](images/mixer-en.png)

In **Mixer**, drag a knob up or down. Tap the label below it to reset. **Gain** adjusts input level. **Low**, **Mid** and **High** shape the tone. Drag **Filter** down for low-pass or up for high-pass. The vertical faders set the deck levels.

Try cutting A's bass as B comes in by tapping **LO** on A. Tap again to restore it. Active cuts are red. Enabling **LO**, **MID** and **HI** together silences that deck. A red underline on the view button reminds you a cut is active. Settings carry across views until you exit DJ.

The deck meters show the signal after EQ, before the level faders and crossfader. If a deck peaks red, lower its gain or EQ boost. If only the output meter below the crossfader peaks, lower **Master**.

<a id="decks"></a>

## 6. Cues, loops and playback engines

| Task | Steps |
| --- | --- |
| Correct the grid | In **Controls**, check the detected BPM. Set 3 or 4 beats per bar, seek to a downbeat and press **SET 1**. Use the 10 ms buttons for a small shift. |
| Preview a cue | Press **Set CUE** at the desired point. While paused, hold **CUE** to preview. Release to return. |
| Recall a hot cue | In **Pads**, press an empty pad (1–4) to store a point. Press it again to play from there. To erase it, choose **Clear** then the pad. |
| Jump by beats | Choose **Jump**, set 1, 2, 4, 8, 16, 32 or 64 beats and use the arrows. **Q** snaps new cue points and jumps to the grid. |
| Repeat four beats | Select **Loop → 4 → Auto**. **Exit** leaves the loop and **RE** recalls it. |
| Set your own loop | Choose **Loop edit**, press **IN** at the start and **OUT** at the end. **÷2** and **×2** resize it. |

![Phone in Loop view with the four-beat loop active on Deck A](images/loop-en.png)

Grids and cue points are stored in this browser's IndexedDB. **Engine (next Load)** takes effect when you load the track again. Start with **PCM 24 kHz (Eco)**. **PCM 44.1 kHz** consumes more of the shared 192 MiB PCM budget. For long tracks try **Stream** or **Preload (native)**. **Monitor** shows performance statistics, not a headphone mix.

<a id="help"></a>

## 7. Troubleshooting

| Symptom | What to check |
| --- | --- |
| Settings stays open after Save | Verify the HTTPS server address, application path and account. Check that your device can reach the server and that it accepts the hosted origin. |
| Playback works but Download audio fails | Check download permission and CORS on the REST download endpoint. Use **Retry this ZIP** after fixing the issue. |
| The downloaded playlist skips files | Extract all files together and restore numbered names. For a standalone Export, verify paths on the destination device. |
| DJ has no tracks or no sound | Add tracks to Queue, disable Jukebox and load a track. Check the crossfader, level and red band switches. |
| The decks drift apart | Check both grids and BPM. **ADJ** indicates a small correction. If **SYNC!** appears, press **SYNC** on the follower again. |

[Open Jamstash](https://tknr.github.io/Jamstash/dist/) · [Back to setup](#connect)

Screenshots use the hosted version's build (DJ 0.2.18-r3) in Chromium with a local test server, fictional accounts and synthetic audio. Phone images use a 375 × 667 viewport.
