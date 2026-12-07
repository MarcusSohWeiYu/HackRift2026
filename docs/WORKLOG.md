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
