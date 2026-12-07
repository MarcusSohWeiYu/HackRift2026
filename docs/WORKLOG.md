# WORKLOG: session handoffs (append-only, newest at bottom)

Template:
```
### YYYY-MM-DD HH:MM · <name> · <feature IDs> · <branch>
- Done:
- Not done / next:
- Gotchas:
- Files touched:
```

### 2026-12-07 · Marcus · setup · main
- Done: SPEC, STATUS, DECISIONS, WORKLOG created; CLAUDE-MD-ADDITIONS.md ready to merge into the existing CLAUDE.md.
- Not done / next: F00 scaffold + contract first; start F10 glasses investigation early.
- Gotchas: the glasses model isn't decided yet. Build `WebcamSource` first, with a laptop webcam.
- Files touched: docs/*

### 2026-12-07 19:30 · Jeff (via Claude) · F00 F04 F05 F06 F07 F09 + glasses simulator · F00-mvp
- Done: Next.js 16.5 + shadcn scaffold; 5-panel dashboard; `/glasses` simulator (scenes, pointing, typed or recorded speech, 50 Hz gyro nod/shake); server-owned pipeline with SSE (`/api/stream`), `/api/frame`, `/api/confirm`, `/api/control`; streamed Gemini (mock without key); ElevenLabs pre-generation with browser-voice fallback; JSON history. End-to-end test in headless Chrome: capture → 3 candidates in 0.8 s (mock) → shake → nod → spoken → history saved.
- Not done / next: real Gemini + ElevenLabs keys (Marcus / Jeff) and latency timing; F01–F03 real camera/mic/pointing; F08 camera-motion detector if the glasses have no gyro; F11 upload backup; F12–F16.
- Gotchas: ⚠ BREAKING `types.ts`: BroadcastChannel `GlassesSignal`/`AppCommand` removed, HTTP + SSE types added (`FrameUpload`, `ConfirmBody`, `ControlBody`, `SessionState`, `StreamEvents`); `InterpretRequest.speechText` added. The server writes history on Yes; don't also POST `/api/history`. Gemini may reject webm audio; untested without a key. Only one `next dev` per folder.
- Files touched: everything under `src/`, `data/`, `scripts/`, README.md, PRODUCT.md, docs/DECISIONS.md (D-012..D-018).

### 2026-12-07 19:50 · Jeff (via Claude) · F07 English only + voice order · main
- Done: English only (D-020): EN/中文 toggle, `text_zh` and `set-language` removed. Voice (D-019): browser voice by default (picks macOS Premium/Enhanced); optional `TTS_PROVIDER=gemini|elevenlabs` pre-generates cloud audio, falling back to the browser voice. One `speak()` in `src/lib/tts/speak.ts`. E2E rerun passes.
- Not done / next: Gemini TTS untested without a key. SPEC.md §2/§8/§15 still mention Mandarin output; D-020 supersedes them.
- Gotchas: ⚠ BREAKING `types.ts`: `Lang` is now `"en"` only, `Candidate.text_zh` and `ControlBody` `set-language` removed.
- Files touched: src/lib/types.ts, src/lib/tts/*, src/lib/server/tts.ts, src/app/api/tts, src/lib/ai/*, dashboard panels, EarpieceStatus, .env.example, CLAUDE.md, DECISIONS.md.

### 2026-12-07 21:50 · Jeff (via Kiro) · phone camera + standalone parts · main
- Done: phone as the glasses (D-021): `/glasses` on a touch device starts the rear camera, finger pointing (AI finds the finger; tap still marks a spot), capture button under the view, `npm run phone` via Tailscale Serve. Each part alone (D-022): dashboard mic when no glasses, simulator voice toggle, 12 s `speaking` timeout on the server. Headless Chrome tests pass on localhost and over the Tailscale https link: old e2e, dashboard alone, glasses alone, emulated iPhone with fake camera.
- Not done / next: not tried on a real iPhone (iOS Safari video and mic formats). Finger pointing is untested without a Gemini key; the mock ignores the image. Phone motion sensors for real nod/shake not wired (Nod/Shake buttons only). F03 (Marcus) still owns real-glasses pointing.
- Gotchas: ⚠ BREAKING `types.ts`: `FrameUpload.image`, `CaptureView.image` and `InterpretRequest.image` are optional (dashboard-mic captures have no picture); `InterpretRequest.point` added. `pointing: true` without `point` now means "finger", so eval cases with a drawn red marker must send `point`. Only frames with `device` (or previews) count as connected glasses. `useMicRecorder` moved to `src/hooks/`.
- Files touched: src/lib/types.ts, src/lib/server/{validate,session}.ts, src/app/api/{frame,interpret}/route.ts, src/lib/ai/{prompt,gemini,interpret}.ts, src/lib/api.ts, src/hooks/{useMicRecorder,useSpeaker}.ts, src/components/dashboard/{Dashboard,Header,HeardPanel,LivePanel}.tsx, src/components/glasses/{GlassesSimulator,VoicePanel}.tsx, package.json, README.md, CLAUDE.md, DECISIONS.md.

### 2026-12-07 22:30 · Jeff (via Kiro) · phone lens view · main
- Done: phone `/glasses` is only the camera with a glasses-frame overlay, tap for full screen and wake lock, plus Add to Home Screen metadata for iPhone (D-023). `/glasses?lens` forces the view on a laptop. With glasses connected, the dashboard's Space/Speak now records the laptop mic, and the recording goes with `capture-request`. If the mic is blocked, Space asks for a capture as before. Headless test passes on an emulated iPhone in landscape with a fake camera: dashboard Space → phone frame + laptop audio → 3 candidates → Y → spoken.
- Not done / next: not tried on a real iPhone. A quick Space tap (<250 ms) with the desktop simulator no longer captures; hold it, or use the simulator's own Space.
- Gotchas: `ControlBody` `capture-request` gains optional `audio`/`audioMime` (additive). The glasses' own speech wins over the dashboard audio.
- Files touched: src/lib/types.ts, src/lib/server/{validate,session}.ts, src/components/dashboard/Dashboard.tsx, HeardPanel.tsx, src/components/glasses/GlassesSimulator.tsx, src/app/glasses/page.tsx, README.md, DECISIONS.md.

### 2026-12-07 23:10 · Jeff (via Kiro) · user story · main
- Done: SPEC §2.0 "Why we built this": Dom's girlfriend's grandfather (stroke, wheelchair, physically weak, mumbled speech, can still point). Persona Mr Lim updated to match; PRODUCT.md Users updated.
- Files touched: docs/SPEC.md, PRODUCT.md.

### 2026-12-08 00:30 · Jeff (via Kiro) · conversation context + test clips · main
- Done: prompt uses the conversation partner's words in the clip as context for the wearer's reply. `/api/interpret` accepts audio without an image. 6 APROCSA question→reply clips + review page + `scripts/eval-clips.mjs`.
- Not done / next: not run against Gemini (no key yet). No live "keep listening" mode: hold Space before the partner speaks so the clip contains both voices.
- Files touched: src/lib/ai/prompt.ts, src/app/api/interpret/route.ts, scripts/{make-aprocsa-clips.py,eval-clips.mjs}, docs/RESEARCH-speech.md.

### 2026-12-08 01:10 · Marcus (via Claude) · F10 · F10-glasses-hookup
- Done: identified the real glasses (Hyper AI, BLE/BT name HY-16). Glasses mic works on the Mac as a Bluetooth headset input (16 kHz mono), so the dashboard mic gets it for free. Mapped the BLE GATT table, cracked the frame format (CRC-16/ARC, unencrypted), and decoded the tap (`0903`), recording-state (`0e03`) and probable battery (`0103`) events. Camera: no way found to trigger it or pull video (BLE guesses ignored, no WiFi/HTTP/RTSP seen). Decision D-025: phone camera stays.
- Not done / next: motion calibration for phone-camera nod/shake (F10's second half / F08). Optional: tap-to-confirm over BLE (needs a small local bridge, because the browser here can't use the glasses' BLE directly without Web Bluetooth). Optional stretch: iOS Bluetooth profile + PacketLogger to capture the app's "Live Video".
- Gotchas: macOS blocks Bluetooth (TCC) for scripts started from Claude Code, so run `glasses-re/*.py` from Terminal.app. The glasses stop BLE advertising while the iPhone or Mac is connected. With the glasses mic open, their speakers drop to call quality, so route TTS to the Mac speakers.
- Files touched: glasses-re/* (new), docs/STATUS.md, docs/DECISIONS.md, docs/WORKLOG.md.
