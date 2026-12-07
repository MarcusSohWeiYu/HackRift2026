# Hyper AI Capture Glasses: reverse-engineering findings

Scope: local Bluetooth and WiFi only. No vendor cloud, no firmware changes.

## Phase 1: Recon (2026-12-07)

### Environment
- Mac Bluetooth controller: Broadcom BCM_4388C2, on. Supports HFP, A2DP, GATT, LEA.
- Python 3.14.7. `bleak` installed in `glasses-re/.venv`.
- Tools present: ffmpeg, ffplay. Missing: nmap, tshark, adb, jadx (needed for phases 2–3).

### Blocker: macOS Bluetooth permission
- `bleak` scans from Claude Code's shell crash with SIGABRT (exit 134).
- Crash report namespace `TCC`: the parent app has no `NSBluetoothAlwaysUsageDescription`.
  The process tree runs under Claude.app, which cannot get Bluetooth permission.
- Workaround: run the BLE scripts from **Terminal.app** (or iTerm) and allow Bluetooth when
  macOS asks (System Settings → Privacy & Security → Bluetooth).

### Bluetooth audio input ✅ works
- Paired the glasses with the Mac over classic Bluetooth. They appear as **HY-16**
  (classic BT address `F8:22:26:06:30:C9`).
- macOS gives two devices: HY-16 input (1 ch, Bluetooth) and HY-16 output (2 ch).
  macOS made both the default input and the default output.
- ffmpeg avfoundation: audio device index 3 = `HY-16 [uid:F8-22-26-06-30-C9:input]`.
- 4 s test recording (`mic-test.wav`, not committed): **16 kHz mono s16** (HFP wideband),
  mean −32.9 dB, max −10.4 dB, so it picks up real speech, not silence.
- Browser: `navigator.mediaDevices.enumerateDevices()` should list an `audioinput` labelled
  "HY-16". Pass its `deviceId` to `getUserMedia({ audio: { deviceId } })`.
- Caveat: while the HFP mic is open, the glasses' speakers drop to low-quality call audio.
  TTS goes to the glasses if HY-16 stays the default output.
  Switch the output back to the MacBook speakers if the judges need to hear it.

### BLE devices ✅ glasses found
Scan run from Terminal.app, 15 s. The glasses advertise as:
- **Name `HY-16`**, RSSI −39 dBm, macOS BLE id `DFF310F7-95E8-813D-CA70-6EA9A882174F`
  (a per-Mac UUID, not the real address).
- Manufacturer data, company id `0x5348` (bytes `48 53` = "HS"; not a Bluetooth SIG id):
  `43 02 | c9 30 06 26 22 f8 | 01 00 02 00 01 01`
  - bytes 2–7 = classic BT address `F8:22:26:06:30:C9` in reverse byte order
  - `43 02` and the trailing `01 00 02 00 01 01` are unknown (maybe a device type,
    a version, or state flags)
- No service UUIDs in the advertisement, so connecting is the only way to see the GATT table.

### GATT dump
- Script: `gatt_dump.py` (read-only: it lists services, reads readable characteristics,
  then listens on notify characteristics for 30 s). Must run from Terminal.app.
- Output is written to `gatt-dump.txt`.

#### Run 1 (2026-12-07 23:25, Terminal.app, 30 s, button presses not labelled)
- Connected without pairing or a PIN. MTU = 495.
- **Service `66666666-6666-6666-6666-666666666666`**
  - char `77777777-…-777777777777` (write, write-without-response, notify)
  - Placeholder-style UUIDs. Possibly a vendor/OTA channel. **Do not write to it blindly.**
- **Service `01000100-0000-2000-8000-009078563412`**
  - char `03000300-…-009278563412` (read, write, write-without-response), value `00`. Probably the command/TX channel.
  - char `02000200-…-009178563412` (notify). Event/RX channel.
  - Looks like a UART-style pair: write commands to 0003, events come back on 0002.
- Only 2 notifications were received, both at +25.85 s on char 0002:
  - `a5 0800 05 0903 0c 0200 0500 d9c1`
  - `a5 0800 05 0903 0d 0200 0600 e4f1`
- **Frame format (confirmed by checksum):** `a5 | len u16le | body (len bytes) | crc16 le`
  - The CRC is **CRC-16/ARC** over everything before it, header included. Both frames check out.
  - So the protocol is **not encrypted**.
  - Body guess: `type(05) | cmd(09 03) | seq(0c→0d) | plen u16le(02 00) | payload(0500→0600)`.
  - The payload increments 5→6 (a photo counter? a state?). Not known yet.
- `gatt_dump.py` now decodes frames and lets the user type labels (Enter) to timestamp actions.
- The user reports video recording on the glasses isn't working (cause under investigation).

### Recording behaviour (2026-12-07, user report)
- Video/recording didn't start while the glasses were connected to the Mac as a headset (HFP/A2DP).
  It worked after disconnecting from the Mac.
- Recording is started from the **Hyper phone app's Record button**. No gesture on the glasses found yet.
- Web search found only "Hyper AI audio recording glasses" (long-press left temple, no screen).
  No web source confirms a camera, but the user confirmed the app recording **is video**, so the glasses have a camera.
- To trigger recording from the laptop, we need the app's command. The Mac can't sniff
  phone↔glasses BLE traffic, so capture it with an iOS Bluetooth logging profile + PacketLogger.
- Next question: how does the video get from the glasses to the phone? A file transfer over a
  glasses WiFi hotspot is the usual way for camera glasses; BLE is too slow for video.

## Phase 2: WiFi (2026-12-07)
- nmap 7.993 installed (Homebrew).
- After recording, the app saves the video inside the app itself. The transport (BLE or WiFi) is still unknown.
- The Mac's WiFi scan (`system_profiler SPAirPortDataType`) shows **redacted SSIDs**:
  macOS hides network names from processes without Location permission.
  So the user has to look for the glasses' network in the WiFi menu by eye.
- The Mac is currently on a home/venue network, router 192.168.4.1.
- **Gesture (user report):** tap once = start audio recording; tap again = add video
  (audio + video); stop = video stops, then audio stops. Works on the glasses without the app.

#### BLE run 2 (23:39, 90 s): tap 1 (voice) → tap 2 (video) → stop
Raw: `gatt-dump-run2.txt`. All CRCs ok. No MARK lines were logged, so labels are inferred from timing.

| t (s) | type | cmd | payload | interpretation (hypothesis) |
|---|---|---|---|---|
| 36.70 | 05 | 0903 | 0b00, then 0c00 | tap 1: tap counter (old, new) |
| 40.64 | 05 | 0903 | 0c00, then 0d00 | tap 2 |
| 71.12 | 05 | 0e03 | 01 | some state → on (video actually started? wear sensor?) |
| 80.44 | 05 | 0e03 | 00 | same state → off (stop) |
| 80.44 | 05 | 0903 | 0d00, then 0e00 | stop tap |
| 82.45 | 02 | 0103 | 01 4e | 0x4e = 78. Battery %? |

- **`0903` = tap event.** It fires once per tap, sends the counter before and after,
  and the counter keeps counting across sessions (run 1: 05→06; run 2: 0b→0e).
- `0e03` toggles 1 → 0 around recording. Probably a recording or camera state.
- Type `05` looks like an unsolicited event; type `02` may be a status report.
- Nothing video-sized came over BLE. Video transfer is not on these characteristics.
- Side idea: the `0903` tap event could act as a **hardware button for Voca** (e.g. tap = confirm),
  read live by the laptop over BLE.

### iPhone cable capture, sync attempt 1 (2026-12-08 00:49–00:51)
Setup: iPhone on USB, `rvictl` → `rvi0`, `sudo tcpdump` filtered to private↔private traffic only
(`sync.pcap`), and `idevicesyslog` → `iphone.syslog` (both git-ignored).

- **Local network:** the iPhone (192.168.4.100, home WiFi) only talked to 192.168.4.94:8008/8009
  (Google Cast, a TV/Chromecast). **No traffic to the glasses over WiFi, and the iPhone did not
  join any other network.**
- **App identity:** process `Hyper`, bundle id `com.hyper.aiglass`. It logs UI strings, so the log gives a timeline:
  - 00:49:35–36: BLE writes #3–5 right after connecting (handshake / status queries?)
  - 00:49:37: "Start recording video", then "Please confirm…", "Yes"
  - 00:49:39: BLE write #7, "Processing"
  - 00:49:42: **"The glasses did not confirm the change. Check the recording status on the device."**
  - 00:50:01: BLE write #8
  - 00:50:56: Photos tab: **"No photos or videos"**, so nothing had synced yet
- App strings worth knowing: **"Live Video"**, "Take photo", "Sync device files",
  "New media files to sync (%n)", "Sync to view in Photos or AI Recording".
  So the app has a **live video** feature and an explicit **sync** step.
- BLE write payloads are `<private>` in the iOS log. The Bluetooth logging profile + PacketLogger is needed to see bytes.
- The app's internet traffic is HTTPS to redacted hostnames (cloud). It isn't captured or used.

### Record-trigger experiment (prepared 2026-12-08)
- `try_record.py`: bounded guess. Sends cmd `0e03` payload `01` with frame types 01–04
  (max 4 writes, only to char 0003), and stops at the first response. Sends `00` (off) if recording turns on.
- Frame builder self-test reproduces 3 captured frames byte for byte (`--selftest`).
- **Result (01:00):** connected and sent 4 frames (types 01–04, cmd 0e03, payload 01).
  GATT writes were accepted, but **the glasses sent no response at all** and nothing visibly happened.
  Guessing further isn't worth it; we need the app's real bytes (iOS Bluetooth profile + PacketLogger).
- Note: the glasses stop BLE advertising while the iPhone or Mac holds a connection.
  Disconnect both (iPhone: turn Bluetooth off in Settings) before running Mac BLE scripts.

## Time-box check (2026-12-08 ~01:00, ~1 h 45 m in)
- ✅ Mic: works as a Bluetooth headset ("HY-16" input in the browser).
- ✅ BLE events: tap (`0903`), recording state (`0e03`), battery (`0103`?) readable live, unencrypted.
- ❌ Start recording from laptop: command unknown; guesses ignored.
- ❌ Video off the glasses: no WiFi/HTTP/RTSP seen; the app's "Live Video"/"Sync" were not exercised successfully.
- Recommendation: phone-camera fallback for images; keep the glasses mic + tap-to-confirm.
  Stretch goal, if time allows: PacketLogger capture of "Live Video" to learn the transport.

## 🎯 Video path found (2026-12-08 01:03, capture `live.pcap` + `live-iphone.syslog`)
User recorded on the glasses, then pressed Sync in the Hyper app, with `rvictl` + `tcpdump` + the iOS log running.

**The glasses run their own WiFi hotspot + HTTP server.**
- At 01:03:37 the Hyper app calls `NEHotspotConfigurationManager` to add a network
  **SSID `EchoEye-A4A8`** (WPA2-PSK, 2.4 GHz channel 7). The app supplies the password (not logged).
- The iPhone joins at 01:03:43 and gets **192.168.96.10**. The glasses are **192.168.96.1**.
- What makes the glasses turn the hotspot on is probably a BLE command from the app (bytes unknown).

**HTTP API on `http://192.168.96.1:80`** (`Server: EmbeddedHTTP/1.0`, no auth seen, User-Agent `Hyper/3 CFNetwork/...`):

| Request | Response |
|---|---|
| `GET /api/glass/file-list` | `{"files":[{"name":"20261208_010223_1920x1080.mp4","size":-1,"url":"/channel0/20261208_010223_1920x1080.mp4","thumbnail":"/channel0/…mp4"}]}` |
| `GET /channel0/20261208_010223_1920x1080.mp4` | 200, `application/octet-stream`, 82,621,198 bytes (1080p MP4) |
| `DELETE /channel0/20261208_010223_1920x1080.mp4` | `{ "result": "OK"}`: **the app deletes the clip after syncing** |

- File names follow `YYYYMMDD_HHMMSS_1920x1080.mp4`, under `/channel0/`.
- Speed: ~82 MB in ~25 s ≈ **3 MB/s**, so a 5 s clip (~7 MB) should take ~2–3 s.
- A laptop fetcher must **never DELETE**, and must grab a clip **before** the phone app syncs it away.

### Next
1. Get the `EchoEye-A4A8` password (iPhone Settings → Wi-Fi → ⓘ → Password, if iOS shows it for app-added networks).
2. Find out how long the hotspot stays up after a sync, and whether it can be turned on without the app.
3. Mac joins → `curl http://192.168.96.1/api/glass/file-list` → download the newest clip → ffmpeg grabs a frame.

### Camera: remaining routes tried (2026-12-08 ~01:30) — all closed
- **USB webcam:** glasses plugged into the Mac by cable → no camera, no USB data device, only a
  "USB Billboard Device" (the port is **charge-only**). Not a UVC webcam.
- **Bluetooth serial port:** `/dev/cu.HY-16` exists (SPP) but is **silent** on a passive read; would need guessed writes.
- **App "Live Video":** user reports it does not work, so the screen-mirror → OBS virtual-cam route is out.
- **Default WiFi passwords:** user tried 12345678 / 1234567890 / 88888888 on `EchoEye-A4A8` by hand — none worked.
- **Conclusion:** the video is reachable only by joining the glasses' WPA2 hotspot, and the password is
  set by the app (`NEHotspotConfiguration`) and not exposed. Needs the password from Tracup / the manual.
  `fetch_clip.sh` is ready to pull the newest clip (read-only, never deletes) once on the network.
