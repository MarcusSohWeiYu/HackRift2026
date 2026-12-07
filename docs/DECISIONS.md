# DECISIONS: Voca

Append-only. Format: `D-### · date · decision · why · alternatives rejected`.

- **D-001 · Day 1 · Problem:** stroke survivors with aphasia, whose speech is broken but whose intelligence is intact. **Why:** strong Singapore evidence (1 in 3 stroke survivors) and a clear AI role.
- **D-002 · Day 1 · Core interaction:** point + speak fragments → AI gives 3 candidates → nod to confirm → spoken aloud. **Why:** combining two partial signals; the user always stays in control.
- **D-003 · Day 1 · AI:** Google Gemini, server-side only. **Why:** image + audio in one call, multilingual, JSON output.
- **D-004 · Day 1 · Nod/shake from glasses camera motion** (global frame shift), not a face camera. **Why:** the glasses are head-mounted, so no extra camera is needed. **Fallback:** Yes/No buttons.
- **D-005 · Day 1 · No login, sessions or modes.** **Why:** focus on the demo; fewer moving parts.
- **D-006 · Day 1 · Dashboard = exactly 5 panels** (Live view, Heard, AI decision, Confirmation, Spoken). Close-up, metrics, replay, caregiver log and profile editor were dropped. **Why:** focus; avoid confusing the build.
- **D-007 · Day 1 · UI:** shadcn/ui + Tailwind.
- **D-008 · Day 1 · Storage:** local JSON files in `/data` behind a `Store` interface. **Why:** simplest option for a localhost demo. **Note:** Vercel's filesystem doesn't persist, so swap in Vercel Blob/KV or Turso only if we deploy.
- **D-009 · Day 1 · Run on localhost** for the demo (`npm run build && npm start`). Vercel is optional, later.
- **D-010 · Day 1 · TTS:** browser `speechSynthesis`, English and Mandarin. Hokkien is input only.
- **D-011 · Day 1 · Name:** Voca.
- **D-012 · Day 1 · Localhost only; Vercel dropped.** One Node process (`npm run build && npm start`) owns state in memory; history and profile stay as JSON files in `/data`. Supersedes the "Vercel optional" part of D-008/D-009. **Why:** removes serverless limits (no shared memory, no push, read-only disk). Agreed by Jeff on 2026-12-07.
- **D-013 · Day 1 · Speed comes first** in every trade-off (model, payload size, pre-generation).
- **D-014 · Day 1 · Live updates via Server-Sent Events.** `GET /api/stream` (`EventSource`) pushes state, previews and commands. Glasses send `POST /api/frame` (preview or capture: image, audio or text, pointing point, head motion) and `POST /api/confirm` (nod/shake); the dashboard sends `POST /api/control`. **Rejected:** 1 s polling, WebSockets, BroadcastChannel (same browser only).
- **D-015 · Day 1 · AI model:** `@google/genai`, server-side, model from `GEMINI_MODEL`, default `gemini-3.5-flash-lite` (fastest); `gemini-4-hydrogen` with thinking `low` if accuracy isn't enough. Structured JSON, 3 candidates EN + 中文, **streamed** so panels ② and ③ fill in live. Frames ~768px JPEG; short webm/opus audio. Mock results when `GEMINI_API_KEY` is unset. Marcus provides a paid-tier key.
- **D-016 · Day 1 · Patient's own voice:** ElevenLabs TTS with a cloned voice, lowest-latency Flash model, server-side (`ELEVENLABS_API_KEY`, `ELEVENLABS_VOICE_ID`). Audio for all 3 candidates is pre-generated as soon as they arrive, so a nod plays instantly. Falls back to browser `speechSynthesis` with no key or on failure. Supersedes D-010 for output. Paid plan approved by Jeff.
- **D-017 · Day 1 · Nod/shake detection is a swappable module** (`src/lib/gesture/`). Today: gyroscope (IMU) detector on the glasses side posting `/api/confirm`. Camera-motion detection (SPEC §6.3) can replace it once Marcus knows the hardware.
- **D-018 · Day 1 · Stack unchanged:** Next.js 16.5, shadcn/ui, Tailwind.
- **D-019 · Day 1 · Voice output, fewer dependencies.** Replaces D-010 and D-016. Order: (1) default browser `speechSynthesis`, best installed voice (macOS "Premium", then "Enhanced"), offline, instant; (2) optional Gemini TTS with the same key when `TTS_PROVIDER=gemini`; (3) optional ElevenLabs Flash with a built-in voice when `TTS_PROVIDER=elevenlabs` and its key + voice ID are set, called with fetch (no SDK). Cloud audio is pre-generated for the 3 candidates only when a cloud voice is on; any failure falls back to the browser voice. One `speak()` module (`src/lib/tts/speak.ts`) hides which voice speaks. No voice cloning for now. Agreed by Jeff on 2026-12-07.
- **D-020 · Day 1 · English only for now.** Output and UI are English; the EN / 中文 toggle and `text_zh` are removed. Supersedes the Mandarin part of D-010/D-015. **Why:** Singapore has four official languages; supporting two of them is arbitrary, so start with one use case (Jeff, 2026-12-07). Input may still contain Singlish and hawker terms. Add languages later via the `Lang` type.
