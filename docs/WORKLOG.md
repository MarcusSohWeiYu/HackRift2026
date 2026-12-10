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

### 2026-12-08 01:50 · Jeff (via Kiro) · prompt faithfulness · main
- Bug: a clear "Can I get this drink, please?" (audio arrived, transcript_guess was right) came out as "One teh peng siew dai, please." because the prompt used the profile as a prior and Gemini replaced the words with a usual order.
- Fix: faithfulness rules in SYSTEM_PROMPT: candidate 1 stays closest to the words heard; clear speech is kept as is; profile only breaks ties; low confidence when unclear.
- Results: clear sentences now come back unchanged (0.95). APROCSA short clips: 1554, 1713 now right at #1; 1738 garble now 0.45 instead of a confident wrong guess; 1731 still wrong.

### 2026-12-08 11:40 · Jeff (via Kiro) · reply + request accuracy · main
- Done: D-032. ⚠ `types.ts` additive: `InterpretRequest.conversation`, `ConversationTurn`, `InterpretResult.mode/partner_said/wearer_said/visible_items`, `HistoryEntry.heard`. `/api/interpret` accepts `conversation`. Eval set: `sh scripts/make-eval-set.sh && node scripts/eval-set.mjs` (results in data/eval/, git-ignored).
- Not done / next: real dysarthric speech is still untested beyond APROCSA; the stand-in voice is clear TTS slowed and muffled. "chi... rice" is still heard as fried rice.

### 2026-12-08 · Jeff (via Kiro + Claude) · docs cleanup · main
- Done: README, AGENTS.md, PRODUCT.md, SPEC.md and STATUS.md brought in line with the code and D-012..D-034 (webcam/phone cameras, two Gemini calls, reply vs request, clear speech said straight away, companion phone, Render, Gemini TTS). Removed the old plan (MediaPipe, CaptureSource, browser voice, Mandarin output, `npm run eval`). STATUS board re-checked card by card: F03/F08 in Review (need the 10-try checks), F10 dropped, F11 done as the test bench, F17 user research added.
- Not done / next: target user may change (e.g. cerebral palsy); marked as open in SPEC §2 and §17, not decided. outreach-plan.md doesn't cover cerebral palsy yet.
- Files touched: README.md, AGENTS.md, PRODUCT.md, docs/SPEC.md, docs/STATUS.md, docs/WORKLOG.md.

### 2026-12-08 · Jeff (via Claude) · target user change + no Singapore vocabulary · main
- Done: D-035 new target (motor speech disorders, main persona an adult with CP and dysarthria). D-036: prompt no longer sends `lexicon.json` or mentions Singapore/aphasia; plain English; demo profile is "Sam" with no usual orders. D-037: head-tilt hold for Yes/No designed, new card F18 (not built). SPEC §0–4, 6.3, 7, 8, 10–18, PRODUCT, README, AGENTS, STATUS and outreach-plan rewritten for CP; interviews on Wed 9 Dec recorded with consent.
- Eval without vocabulary: 13 and 15/19 top-1 in two runs (was 14–16), ordering 9/9 (was 7/9). c-lunch "chi... rice" is now said without asking as "Fried rice." (wrong); m-sugar depends on the word "kosong".
- Not done / next: F18 head-tilt code; real dysarthric speech (TORGO / UA-Speech, interview recordings); test bench presets and the `/glasses/test` placeholder still use teh peng (demo props only); mock still uses `lexicon.json`.
- Gotchas: `data/profile.json` changed (generic). `scripts/check-mock.ts` silent case now expects the first common need.
- Files touched: src/lib/ai/{prompt,gemini}.ts, src/app/layout.tsx, data/profile.json, scripts/check-mock.ts, README.md, AGENTS.md, PRODUCT.md, docs/{SPEC,STATUS,DECISIONS,WORKLOG,outreach-plan}.md.

### 2026-12-08 · Jeff (via Claude) · gesture mode + competitors · main
- Done: D-038 gesture mode is a helper setting (nod-shake / tilt / both), Singapore vocabulary off "for now". D-039 competitors: Voiceitt US$50/month, Ray-Ban Meta from S$629 vs planned ~US$50 clip-on. SPEC §1.3, §5, §6.3, §15, §16, §18, PRODUCT, AGENTS and F18 card updated.
- Not done / next: F18 code (tilt hold + `gestureMode` in profile). Clip-on hardware not built.
- Gotchas: don't pitch Voca as fully free: Gemini API and hosting cost money past the free tier.
- Files touched: AGENTS.md, PRODUCT.md, docs/{SPEC,STATUS,DECISIONS,WORKLOG}.md.

### 2026-12-08 · Jeff (via Claude) · companion speed + voice choice · main
- Done: D-040. Early TTS from step 1 on fluent speech; TTS only for the shown card (10 RPM); companion voice picker with "Hear it"; Hold to speak on "Say this?" starts a new turn; "Say this?" dismissed after 10 s untouched. Tested on port 3005: clear sentence auto-spoken with audio at 5.4 s (was 7.5 s); dismiss, voice and sample endpoints checked; 12-clip CP eval unchanged (4–5/12).
- Not done / next: streaming TTS or ElevenLabs for a shorter wait; real CP speech is still hard without context (see D-040).
- Gotchas: ⚠ `types.ts` additive: `ControlBody` gains `{action:"dismiss"}` and `{action:"voice", voice}`. `interpret()` takes a third `onHeard(step1)` callback. `server/tts.ts`: `pregenerate(run, text, lang, onChange?)` takes one text; new `setVoice`, `ttsStatuses(texts, lang)`, `getAudio(run, text, lang, voice?)`. `/api/tts?sample=<voice>` plays the sample line. Don't tell the hearing prompt the wearer has dysarthria: it stops marking any speech fluent.
- Files touched: src/app/api/tts/route.ts, src/components/companion/Companion.tsx, src/config.ts, src/lib/ai/interpret.ts, src/lib/server/{session,tts,validate}.ts, src/lib/types.ts, docs/{DECISIONS,WORKLOG}.md.

### 2026-12-08 · Jeff (via Claude) · F13 real + fake dysarthric test sets · main
- Done: D-041. `scripts/get-torgo.py` (30 real TORGO sentences), `scripts/make-fake-dysarthric.mjs` (72 fake clips, 3 levels), `scripts/eval-speech.mjs` (WER scoring, audio only). Prompt: stay close to the sounds with no context; English only; not auto-spoken when the model is torn. Results in RESEARCH-speech.md.
- Not done / next: the last prompt changes (English only, "torn", grammar examples) passed TORGO + fake once, but the 19-case `eval-set.mjs` regression run didn't finish: **Gemini prepaid credits ran out (402)** mid-run. Top up, then rerun `node scripts/eval-set.mjs`. Severe speakers (TORGO t01–t15) are still 2/15.
- Gotchas: the eval reads `data/history.json` through the server. A used history full of drink orders pulled answers towards drinks; run evals on a server with an empty history.
- Files touched: src/lib/ai/{prompt,gemini,interpret}.ts, scripts/{get-torgo.py,make-fake-dysarthric.mjs,eval-speech.mjs}, docs/{RESEARCH-speech,DECISIONS,WORKLOG,STATUS}.md.

### 2026-12-08 · Jeff (via Claude) · safety, delay, context test, demo, docs · main
- Done: D-042. Opt-in "Auto-speak clear speech" (off by default); `/api/tts` serves only an approved sentence; built-in voice fallback + 60 s TTS cooldown after a failure; phone-side voice cache (50, Clear saved voice); per-turn timing log (numbers only) + `scripts/time-turn.mjs`; companion shows the first guess early; `scripts/context-ab.mjs` (with vs without image + conversation); `npm run demo:order` (recorded clip + menu, real pipeline, "Recorded clip (not live)" badge); Reset button in the dashboard header; panel ② label "Heard without context (audio only)". Docs: README pitch, limits and Privacy; docs/PITCH.md; docs/therapy-student-questions.md; SPEC/PRODUCT/AGENTS wording.
- Tested: typecheck + lint; with the offline mock on a copy (port 3011): a sentence waits at "Say this?", `/api/tts` 403 before Yes, `auto-speak` validated, timing line logged, `demo:order` shows the badge, `context-ab` runs end to end. Baseline timing (before): transcript 1.38 s, first guess 3.28 s, all guesses 3.44 s.
- Not done / next: **the Gemini key is out of prepaid credits (402)**, so no "after" timings, no live auto-speak gate test and no context A/B results yet. Needs: top-up, permitted dysarthric clips with the correct sentence, and an ordering clip for `demo:order`. Phone built-in voice not yet heard on a real iPhone.
- Gotchas: ⚠ `types.ts` additive: `ControlBody` gains `{action:"auto-speak", on}`. `speak()` now fetches the audio as a blob (4 s limit) instead of streaming via the audio element. `audioUrl()` adds `&v=<voice>` (used as the phone's cache key). Commit 12577bf (F13) also carried the first half of this work.
- Files touched: src/lib/server/{session,tts,timing,validate}.ts, src/app/api/tts/route.ts, src/lib/tts/speak.ts, src/lib/types.ts, src/components/companion/Companion.tsx, src/components/dashboard/{Header,HeardPanel}.tsx, scripts/{time-turn,context-ab,demo-order}.mjs, package.json, README.md, PRODUCT.md, AGENTS.md, docs/{SPEC,PITCH,STATUS,DECISIONS,WORKLOG,therapy-student-questions}.md.

### 2026-12-08 · Jeff (via Claude) · credits guard · main
- Done: daily Gemini call cap (D-043): `src/lib/ai/budget.ts` `allowGeminiCalls(n)`, checked in `interpret()` (2 per audio turn) and in TTS `start()` (1 per voice, over the cap = built-in voice). `config.geminiDailyCalls` 600, `GEMINI_DAILY_CALLS` overrides. Early step-1 TTS only with auto-speak on. Self-check: cap of 3 allows 2+1, refuses the rest.
- Not done / next: no live turn tested after the change (saves credits); typecheck + lint pass. Set a budget alert in Google Cloud billing. The benchmark/eval runs on 2026-12-08 (4 models × 78 clips) used most of the credits; ask before big-model or full-set runs.
- Gotchas: an eval run of the 102-clip sets needs `GEMINI_DAILY_CALLS` raised. The count lives in server memory: a restart resets it.
- Files touched: src/lib/ai/{budget,interpret}.ts, src/lib/server/{tts,session}.ts, src/config.ts, .env.example, docs/{DECISIONS,WORKLOG}.md.

### 2026-12-09 · Jeff (via Claude) · voice level for always-listening · main
- Done: D-044. `useAutoListen` takes `wearerLevel` and has `calibrate()` (4 s, median speech RMS, nothing recorded or sent while calibrating); start level = max(0.025, 0.5 × wearer level). `/companion`: "Set my voice level" + "Reset" (shown while Always listening is on), level kept in localStorage. Tested in headless Chrome with a fake mic tone and no Gemini key (mock): soft sound starts a clip with no level; calibration saves ~0.141 for a 0.2 tone and starts no clip; then the soft sound (0.035) is ignored and the loud one starts; the level survives a reload; Reset brings the soft one back.
- Not done / next: not tried with real voices in a room or on an iPhone; the 50% share is a guess, tune `LEVEL_SHARE` in `useAutoListen.ts` if partners still trigger or the wearer gets missed.
- Gotchas: if the wearer keeps talking past the 4 s window, the rest of that sentence starts a normal clip.
- Files touched: src/hooks/useAutoListen.ts, src/components/companion/Companion.tsx, docs/{DECISIONS,WORKLOG}.md.

### 2026-12-09 · Marcus (via Claude) · F17 user research · main
- Done: interview with two Year 4 SIT speech therapy students (online, recorded with consent). Transcript (anonymised, lightly cleaned) and summary in `docs/interviews/`. Key findings: the idea "can work" for people whose speech is intact but unclear; eye gaze AAC costs 10–20k, needs calibrating every use, and a ~10-word sentence takes a new user a few minutes; a Google app (likely Project Relate) does phrase-trained slurred-speech interpretation; suggested a speaker on/off switch and a caregiver app for common phrases. Lead: ISAAC Singapore (volunteer AAC group, IG/email).
- Not done / next: ask the students for quote and clip permission before using names, quotes or video in the pitch or demo video. Contact ISAAC Singapore. Team debrief leaning: target = can move a bit and mumble words (not non-speaking), forward camera only, no eye tracking; caregiver correction log feeding predictions (overlaps D-032 `personalExamples`). Not written to DECISIONS.md yet.
- Gotchas: real names are in `docs/interviews/names.local.md` (git-ignored). The patient story in the transcript is a stroke/aphasia patient, not CP.
- Files touched: docs/interviews/2026-12-09-slt-students-{transcript,summary}.md, docs/WORKLOG.md.

### 2026-12-09 · Jeff (via Claude) · F19 helper page, several people, fixes · main
- Done: D-045. `/helper` (own page): pick a person, recent turns with **Fix**, a "sounds like → means" fixes list (add/delete), name/common needs/notes, **Use for <name>**. `GET/POST /api/patients`. `Store` reads/writes `data/patients.json` (seeded from `data/profile.json`); `getProfile()` returns the active person; `getHistory(limit, patientId)` filters by person. Missed turns (all 3 rejected) are now logged in memory for the helper. `applyFix()` puts an exact-match fix first in both the Gemini and mock paths; prompt line for fuzzy matches. `scripts/demo.sh` prints the `/helper` link.
- Tested: typecheck, lint, `check-mock`, `interpret.check` (applyFix cases). On a copy with the mock (no key): bad input → 400, unknown id → 404; add Alex, use Alex; "teh peng" rejected ×3 → shows on /helper as "None of the guesses fitted"; fix "teh peng" → "kopi peng" → next turn's suggestion 1 is "kopi peng" for Alex, not for Sam; survives a restart; history tagged `patientId: alex`. Screenshot of /helper checked.
- Not done / next: **not tried with live Gemini** (no credits spent): check that a near (not exact) match of a fix is picked up by the prompt. Speaker on/off and a PWA manifest (from the interview) not built.
- Gotchas: ⚠ `types.ts` additive: `Patient`, `PatientsFile`, `HelperTurn`, `PatientsBody`; `HistoryEntry.patientId?`. `data/profile.json` is now only the first-run seed: edit people on `/helper` (or `data/patients.json`, then restart). `npm run reset-history` doesn't touch patients; delete `data/patients.json` to go back to the seed.
- Files touched: src/app/helper/page.tsx, src/components/helper/Helper.tsx, src/app/api/patients/route.ts, src/lib/store/Store.ts, src/lib/server/{session,validate}.ts, src/lib/ai/{interpret,interpret.check,prompt}.ts, src/lib/types.ts, scripts/demo.sh, .gitignore, README.md, docs/{STATUS,DECISIONS,WORKLOG}.md.

### 2026-12-09 · Jeff (via Claude) · fix: show Gemini failures as a Voca problem · main
- Done: when Gemini fails (out of credits / over limit, bad key, today's `GEMINI_DAILY_CALLS` cap, or no answer) the phone, dashboard and earpiece now say it's a Voca problem, "Not your speech", with the reason. Before, every failure was "Sorry, try again.", and a failed step 1 (transcribe) even showed "I didn't catch that", which blamed the speaker. `systemError()` in `interpret.ts` maps the error to one of `SYSTEM_ERRORS`; `transcribeAudio` now rethrows 4xx errors instead of returning "".
- Tested: `interpret.check` (429, 402, "prepayment credits", 400 bad key, 503, bad JSON). On a copy with a fake key: `/api/interpret` (typed and audio) and the live pipeline (`/api/frame` → stream state) both return "Voca's AI key isn't working. Not your speech: tell your helper." Not tested against a real out-of-credits account; matched on HTTP 402/429 and words like quota/billing/credit.
- Gotchas: timeouts and 5xx on step 1 are still swallowed (step 2 still has the audio).
- Files touched: src/lib/ai/{interpret,interpret.check,gemini}.ts, src/lib/server/session.ts, src/app/api/interpret/route.ts, src/components/companion/Companion.tsx, src/components/dashboard/ConfirmPanel.tsx, docs/WORKLOG.md.

### 2026-12-09 · Marcus (via Claude) · pitch deck PDF · main
- Done: added the 15-slide pitch deck as `docs/Voca_Pitch_Deck.pdf` (title, who we build for, problem, Singapore numbers, today's options, Meet Voca, how it works, speech + pointing, yes/no by head, live demo, SLT student interview, 3-year cost, parts, what's next, thank you).
- Not done / next: deck still pitches **glasses with built-in mics/camera** and "~US$50 to build"; the prototype is a webcam/phone (D-030), so say "concept" for the hardware in the video and pitch. Slide 11 uses interview findings: quote/clip permission from the students is still pending (no names or quotes are on the slide).
- Files touched: docs/Voca_Pitch_Deck.pdf, docs/WORKLOG.md.

### 2026-12-09 · Jeff (via Claude) · F13 realistic fake speech (Kokoro) · main
- Done: D-046. `scripts/make-fake-kokoro.py`: 96 clips (32 sentences incl. 8 ordering lines × 3 levels) in `data/datasets/fake-kokoro/` (git-ignored) with `review.html`; `--from <file> <level>` processes a real recording. Results in RESEARCH-speech.md: by local Whisper, new fakes are about as hard as real TORGO (severe 2/32 vs real 3/15; old fakes 13/24).
- Not done / next: not run through Gemini (`node scripts/eval-speech.mjs data/datasets/fake-kokoro` costs ~192 calls; ask first). Not checked by ear by a speech therapist.
- Gotchas: needs `uv` and ffmpeg; Python 3.12 (kokoro-onnx has no wheels for 3.15). Severe clips make Whisper invent words (WER > 100%).
- Files touched: scripts/make-fake-kokoro.py, docs/{DECISIONS,RESEARCH-speech,WORKLOG}.md.

### 2026-12-09 · Marcus (via Claude) · pitch deck PDF → HTML · main
- Done: replaced `docs/Voca_Pitch_Deck.pdf` with `docs/Voca_Pitch_Deck.html`: same 15 slides as a self-contained viewer (← → keys, N = speaker notes with timings, F = full screen, swipe on phones). Open it in a browser.
- Gotchas: the slides are embedded JPEG images (base64), so slide text can't be edited in the HTML; only the speaker notes (`const N=[...]` near the end of the file) and the viewer are plain text. Edit slide visuals in the original deck tool and re-export. The file is ~4.9 MB.
- Files touched: docs/Voca_Pitch_Deck.{pdf→html}, docs/WORKLOG.md.

### 2026-12-09 · Marcus (via Claude) · pitch deck editable HTML · main
- Done: replaced `docs/Voca_Pitch_Deck.html` with a version built as real HTML/CSS (15 slides, ← → keys, F = full screen, swipe). Slide text is now plain text you can edit directly in the file; only photos/renders are embedded images. ~3.7 MB.
- Gotchas: this version has no speaker notes (the old `N` key notes are gone). Slides 6, 7, 13 and 14 still say the glasses work end to end; the prototype is webcam + phone (D-030). Slide 4 is mostly stroke numbers despite the CP focus (D-035).
- Files touched: docs/Voca_Pitch_Deck.html, docs/WORKLOG.md.

### 2026-12-09 · Jeff (via Claude) · fix: always-listening picks up other people · main
- Done: tested the whole flow in real Chrome as a user (laptop `/glasses` + dashboard, wearer `/companion`, helper `/helper`, real TORGO "cake" clip): works end to end. Then Jeff found `/companion` still recorded other people with the voice level set. Cause: the mic's auto gain boosts far voices up to the wearer's loudness, so the level gate barely works. `useAutoListen` now asks for `autoGainControl: false`, and `LEVEL_SHARE` is 0.5 → 0.7.
- Not done / next: not tried in a real room yet (typecheck + lint only). Set the voice level again after this change (it was measured with auto gain on). Volume can't tell voices apart; if others still get through, use Hold to speak on stage or a headset/lapel mic near the mouth.
- Gotchas: tapping Yes within ~1 s of "Say this?" plays the phone's built-in voice (Gemini TTS takes ~4 s, the phone waits 4 s). With the laptop webcam as the glasses, the dashboard also speaks: mute that tab.
- Files touched: src/hooks/useAutoListen.ts, docs/WORKLOG.md.

### 2026-12-09 · Jeff (via Claude) · chore: phones can open `npm run dev` over Tailscale · main
- Done: `allowedDevOrigins: ["**.ts.net"]` in next.config.ts. Before, phones on the `npm run phone` link stuck on "Connecting…"/"Loading…" because Next dev blocks other hostnames. Checked `/companion` and `/helper` over https://…ts.net:8443 in a browser: both load, no errors.
- Not done / next: nothing. `npm start` / `npm run demo` ignore this setting.
- Gotchas: `*.ts.net` doesn't work; the Tailscale host has two labels before ts.net, so it needs `**`.
- Files touched: next.config.ts, docs/WORKLOG.md.

### 2026-12-09 · Jeff (via Claude) · feat: "This phone's voice" option · main
- Done: D-047. New last option in `/companion`'s voice picker. No Gemini TTS call with it; `speak.ts` now always picks the best English device voice (Premium > Enhanced > default) for the built-in voice, so the fallback sounds better too. Checked in Chrome (iPhone emulation): picking it and tapping "Hear it" made no /api/tts request and toasted "Voice: Samantha" (the Mac has no Premium voice).
- Not done / next: not tried on a real iPhone. If the toast doesn't say Ava after downloading it, iOS Safari isn't exposing that voice to web pages.
- Gotchas: the voice choice is global on the server (last phone to connect wins), same as before.
- Files touched: src/config.ts, src/lib/server/tts.ts, src/lib/tts/speak.ts, src/components/companion/Companion.tsx, docs/DECISIONS.md, docs/WORKLOG.md.

### 2026-12-09 · Jeff (via Claude) · fix: companion settings usable while it hears speech · main
- Done: "Hearing you…" now replaces only the status line on `/companion`, not the whole screen, so Voice, Hear it, auto-speak and voice level stay usable in a noisy room. Typecheck + lint pass.
- Not done / next: the settings still hide while a card, "Thinking…" or speaking is on screen (by design). Turn off "Always listening" (top) to configure in peace.
- Files touched: src/components/companion/Companion.tsx, docs/WORKLOG.md.

### 2026-12-09 · Jeff (via Claude) · feat: companion top bar: mute, camera switch, settings anytime · main
- Done: `/companion` top bar has **Mic** (tap to mute: no always-listening and no hold to speak), **Camera** (switches the `/glasses` camera off/on from the phone) and a **⚙ settings** sheet that opens on any screen (voice, Hear it, always listening, auto-speak, voice level, clear saved voice). The settings left the idle screen; "Always listening" moved from the top bar into settings. Checked in Chrome (iPhone emulation): mute, settings and the camera state all switch; no page errors.
- ⚠ BREAKING (additive): `SessionState.glasses.cameraOff?: boolean`, `ControlBody` `{ action: "camera"; on }`, pipeline action `{ type: "camera" }`. Camera off: `/glasses` stops its camera and sends no previews, so after `glassesTimeoutMs` (3 s) Voca goes speech-only.
- Not done / next: the `/glasses` side of the camera switch is not checked in a browser (it would have taken over the live laptop camera); check that the webcam light goes off. Mute is not remembered after a reload.
- Files touched: src/components/companion/Companion.tsx, src/components/glasses/GlassesSimulator.tsx, src/lib/types.ts, src/lib/pipeline.ts, src/lib/server/session.ts, src/lib/server/validate.ts, docs/WORKLOG.md.

### 2026-12-09 · Jeff (via Claude) · revert: remove "This phone's voice" · main
- Done: D-048. Removed the option from `config.VOICES`, its server guard and the companion's sample branch. A phone that saved it falls back to Charon. The fallback still picks the best device voice. Server voice set back to Charon.
- Not done / next: faster cloud voice later (Jeff).
- Files touched: src/config.ts, src/lib/server/tts.ts, src/lib/tts/speak.ts, src/components/companion/Companion.tsx, docs/DECISIONS.md, docs/WORKLOG.md.

### 2026-12-09 · Jeff (via Claude) · fix: no "Tap to turn on sound" after Yes on iPhone · main
- Done: sound is unlocked on `click` (iPhone Safari doesn't treat a touch `pointerdown` as a gesture, so the old one-time unlock never counted) and retried on every tap until it works, instead of once. The Yes tap itself now unlocks, so the sentence plays on its own. An unlock never cuts off a sentence that is playing. Typecheck + lint pass.
- Not done / next: not checked on a real iPhone yet. A nod (no tap) as the very first action after loading the page can still need one tap.
- Files touched: src/hooks/useSpeaker.ts, src/lib/tts/speak.ts, docs/WORKLOG.md.

### 2026-12-09 · Jeff (via Claude) · feat: first card at once, phone voice, one speaker, simpler companion · main
- Done: D-049. First card answerable while the others stream; built-in voice right after Yes (`CLOUD_VOICE = false`); companion stream sends state only; dashboard silent while a companion is connected; companion top bar trimmed to Voca + ⚙ (mic and camera in settings). New `src/lib/pipeline.check.ts` (early card, No while streaming, late result after Yes) passes; typecheck + lint pass. One live turn in emulation: card on screen 1.3 s after a typed capture, no "Tap to turn on sound" after Yes, the companion stream got only `state` events.
- Not done / next: Jeff to judge the iPhone built-in voice by ear (flip `CLOUD_VOICE` back if it's too poor). In the live log, the first card was ready only ~0.3 s before all three (3.93 s vs 4.23 s), so the big win is the voice, not the early card.
- Gotchas: ⚠ BREAKING (additive) `SessionState.streaming?`, `SessionState.companion?`, pipeline action `companion`; `shown()` is exported from pipeline.ts. The hub's `subscribers` is now a Map: restart `npm run dev` after pulling (hot reload keeps the old Set).
- Files touched: src/lib/types.ts, src/lib/pipeline.ts, src/lib/pipeline.check.ts, src/lib/server/hub.ts, src/lib/server/tts.ts, src/app/api/stream/route.ts, src/hooks/useSession.ts, src/config.ts, src/components/companion/Companion.tsx, src/components/dashboard/Dashboard.tsx, docs/DECISIONS.md, docs/WORKLOG.md.

### 2026-12-09 · Jeff (via Claude) · fix: laptop spoke although the companion phone was connected · main
- Done: a new turn, retry or reset rebuilt the state without `companion`, so after the first sentence the dashboard thought no phone was there and spoke too. The flag is now kept like `glasses`; `src/lib/pipeline.check.ts` covers it.
- Gotchas: the flag is set when the companion's stream connects, so after this fix reload `/companion` once (or wait for it to reconnect).
- Files touched: src/lib/pipeline.ts, src/lib/pipeline.check.ts, docs/WORKLOG.md.

### 2026-12-09 · Jeff (via Claude) · revert: Gemini voice for the demo · main
- Done: D-050. `CLOUD_VOICE = true`; the voice picker and "Hear it" are back in the companion's settings.
- Files touched: src/config.ts, docs/DECISIONS.md, docs/WORKLOG.md.

### 2026-12-09 · Jeff (via Claude) · feat: /glasses on a laptop is the plain glasses camera · main
- Done: on a laptop, `/glasses` shows the webcam as it is (no glasses mock-up), labelled "Glasses camera": the webcam is treated as the real glasses camera (D-030). The glasses-frame mock-up only shows when a phone opens `/glasses` to stand in for the glasses. Page title "Glasses camera". Typecheck + lint pass.
- Not done / next: not checked in a browser (a second `/glasses` would have joined the live session as another camera). The test bench (`/glasses/test`) is unchanged.
- Files touched: src/components/glasses/GlassesSimulator.tsx, src/app/glasses/page.tsx, docs/WORKLOG.md.

### 2026-12-09 · Jeff (via Claude) · feat: npm run glasses, the webcam as a standalone glasses camera · main
- Done: D-051. `scripts/glasses-cam.mjs` + `npm run glasses`. Checked against the dev server with an ffmpeg test pattern in place of the camera: it connects to the stream, the server lists the device as "Glasses camera" and its previews arrive.
- Not done / next: the real webcam is not checked (my shell has no macOS camera permission; the first run in Terminal asks for it). The capture path (`capture-request` → capture) is not run live, so it didn't start a Gemini turn in Jeff's session; it uses the same `/api/frame` body as `/glasses`.
- Gotchas: close any `/glasses` tab while it runs, or two cameras take turns as the glasses. The UGREEN camera needs `-pixel_format nv12` (set).
- Files touched: scripts/glasses-cam.mjs, package.json, README.md, docs/DECISIONS.md, docs/WORKLOG.md.

### 2026-12-09 · Jeff (via Claude) · feat: server-side nod/shake for camera-only glasses · main
- Done: D-052. New `POST /api/motion` (`src/app/api/motion/route.ts`) + `src/lib/server/headMotion.ts`; `npm run glasses` now also streams 96×54 grey frames at 20 fps (a second ffmpeg output on fd 3). Checked on an isolated copy (port 3100, no Gemini key, mock AI): capture → candidate "Can I have some water, please?" → a still head gives nothing → a synthetic 0.6 s nod → Yes, phase speaking. Bad frame size → 400. The script with an ffmpeg test pattern sends ~20 frames/s.
- Not done / next: not tried with a real head-mounted camera. Shake goes through the same detector (camera.check passes at 15 and 20 fps; fails at 10).
- Gotchas: a fixed desk webcam can read people walking past as a shake: `NODS=0`. Ctrl-C prints ffmpeg "Broken pipe" lines; harmless.
- Files touched: src/app/api/motion/route.ts, src/lib/server/headMotion.ts, scripts/glasses-cam.mjs, README.md, docs/DECISIONS.md, docs/WORKLOG.md.

### 2026-12-09 · Jeff (via Claude) · fix: louder voice on the companion phone · main
- Done: D-053. `louder()` on Gemini TTS PCM (self-check: `node --experimental-strip-types src/lib/server/loudness.check.ts`), phone cache renamed so old quiet audio isn't replayed, companion releases the mic during "speaking". Restarted the local dev server to clear the server's in-memory voice cache.
- Not done / next: not heard on the iPhone yet; not measured on a real Gemini clip (the check uses a synthetic quiet signal). If it distorts, lower TARGET_RMS in loudness.ts.
- Files touched: src/lib/server/loudness.ts, src/lib/server/loudness.check.ts, src/lib/server/tts.ts, src/lib/tts/speak.ts, src/components/companion/Companion.tsx, docs/DECISIONS.md, docs/WORKLOG.md.

### 2026-12-09 · Jeff (via Claude) · docs: hearing step swappable for a custom slurred-speech model · main
- Done: D-054. A friend's model may later replace Gemini's step-1 transcript. The seam is `transcribeAudio()` → `{ text, fluent }`, with one caller in `interpret()`; a comment there points to D-054. No code change beyond the comment.
- Not done / next: nothing to plug in yet. When the model is ready: wrap it in a function with the same result, compare on the TORGO set, then switch.
- Files touched: src/lib/ai/gemini.ts (comment), docs/DECISIONS.md, docs/WORKLOG.md.

### 2026-12-09 · Jeff (via Claude) · docs: 2026 judges background · main
- Done: filled "2026 judges" in docs/past-hackrift-research.md from the poster and public profiles (no contact details). Tan Chung Hong and Varick Lim matches are marked unconfirmed.
- Not done / next: per-judge pitch/Q&A ideas are in the chat, not decided; nothing built.
- Files touched: docs/past-hackrift-research.md, docs/WORKLOG.md.

### 2026-12-09 20:15 · Jeff (via Kiro) · F12 · main
- Done: context A/B eval and chart. `scripts/make-order-ab.mjs` builds 39 cases (10 café sentences + 3 everyday × mild/moderate/severe Kokoro clips) with two drawn menu boards; one run of `context-ab.mjs` on an isolated copy (port 3200, empty history, `GEMINI_DAILY_CALLS=200`), 156 Gemini calls, Gemini 3.5 Flash-Lite. Café top-1: audio only 14/30, with menu + conversation 14/30 (mild 8→9, moderate 3→4, severe 3→1). Context made the model swap what was said for a menu item. Table in docs/RESEARCH-speech.md; chart `docs/eval-context-chart.svg` (+ .png via `scripts/context-chart.mjs`); raw results `docs/eval-context-ab-2026-12-09.json`.
- Not done / next: the pitch can't claim "context makes slurred speech understood" from this. A prompt fix (keep the heard words, use the menu only for unclear ones) then one re-run (≈156 calls) would test it. Synthetic clips only, n = 10 per level, one run.
- Gotchas: the WER ≤ 25% rule counts "No chili" and "Take away" as wrong; normalised scoring gives 18/30 vs 16/30, same conclusion. Menus need Google Chrome + sips (macOS).
- Files touched: scripts/make-order-ab.mjs, scripts/context-chart.mjs, docs/eval-context-chart.svg, docs/eval-context-chart.png, docs/eval-context-ab-2026-12-09.json, docs/RESEARCH-speech.md, docs/STATUS.md, docs/WORKLOG.md.

### 2026-12-09 · Jeff (via Kiro) · docs: pitch fact-check, Q&A prep, submission write-up · main
- Done: fact-checked every number in `docs/Voca_Pitch_Deck.html` against public sources and the code. Deck now 14 slides: added "Does context help?" (embeds `eval-context-chart.svg`, honest "not yet" caption); merged "Cost over 3 years" into "Planned hardware + cost"; thank-you + GitHub moved into the "What's next" footer. Labelled planned items (glasses clip-on, tilt, gesture mode, sensitivity, settings screen); removed the motion sensor and "all-day battery"; fixed the pipeline text (Gemini hear → interpret → voice, no separate object detection); "speech therapists" → "speech therapy students", paraphrased. Source footnotes on slides 4, 5, 13. New `docs/QA-PREP.md` (12 judge questions, cost per turn worked out from the code + Google's price list) and `docs/SUBMISSION.md`. Two lines in PITCH.md.
- Not done / next: F12 landed during this session, so its numbers (14/30 both ways) are filled in where `<!-- NUMBERS FROM F12 -->` marks them; update those spots after any re-run. Ask the two students for permission before quoting them at all. Log Gemini `usageMetadata` once to confirm the token estimates.
- Gotchas: the deck now loads one external file (`docs/eval-context-chart.svg`, relative path), so keep it next to the HTML. Deck persona is Mei; SPEC §2.1 draft persona is Sam. The CP registry "2 in 5" (CFCS IV–V) includes people who don't speak.
- Files touched: docs/Voca_Pitch_Deck.html, docs/QA-PREP.md, docs/SUBMISSION.md, docs/PITCH.md, docs/WORKLOG.md.

### 2026-12-09 · Jeff (via Kiro) · F14 projector polish + demo checklist · main
- Done: lint, typecheck and build pass. Walked the demo path on a mock-only server (port 3300, no key) in headless Chrome: dashboard, test bench, typed capture → 3 candidates (~0.55 s) → No → next → Yes → spoken; 3 No's → "None of these"; Reset; companion; `demo:order` with a `say` clip. Fixed: (1) at 1280×720 the Yes/No buttons and panel ⑤ were below the fold: the dashboard now scales its rem with the screen (`globals.css`, `html:has(.voca-dashboard)`, 16px at 1080p); (2) `demo:order`'s menu photo vanished after 3 s (glasses timeout) and showed "No glasses connected": the captured frame now stays for the whole turn; (3) after 3 No's panel ③ showed no candidate as rejected: all are struck through; (4) the previous spoken sentence looked like the new answer: greyed during a new turn. Added a thick ring on the panel for the current step, bigger panel titles, labels, stepper and mock badge. New docs/DEMO-CHECKLIST.md.
- Not done / next: check on the real projector from 3 m. Error state not triggered (mock can't fail). Screenshots in /tmp/voca-demo-shots (not committed).
- Gotchas: `npx tsc --noEmit` fails on `LayoutProps` until `npm run build` (or `next typegen`) has generated the route types. The scaling only applies at ≥1024 px wide, phones are unchanged.
- Files touched: src/app/globals.css, src/components/dashboard/{Dashboard,Panel,Header,LivePanel,HeardPanel,DecisionPanel,ConfirmPanel,SpokenPanel}.tsx, docs/DEMO-CHECKLIST.md, docs/STATUS.md, docs/WORKLOG.md.

### 2026-12-09 · Jeff (via Kiro, judge-review agent) · docs: judge review · main
- Done: judged the repo as a stranger: fresh clone in /tmp/voca-judge, `npm install`, `npm run build`, `PORT=3400 npm start` with no key (mock, zero Gemini calls). Test bench → **Order teh peng, less sweet** → Tap temple → dashboard → Y → spoken: works. Rendered all 14 deck slides at 1920×1080 (headless Chrome) and checked them. Fixes: README first screen (what it is, "Judges, start here" links to SUBMISSION / deck / Q&A, demo video placeholder, dashboard screenshot `docs/dashboard-mock.png` from the mock run, a 30-second no-key quick start via `/glasses/test`; `npm run demo` moved to "with a key"); SUBMISSION "How to run" gets the same no-key path and a video placeholder. Persona is **Sam** everywhere (dashboard name; deck alt text and slide 2 footnote were "Mei"), drawn as a woman in the deck, so SPEC §2.1 and DEMO-CHECKLIST use she/her. Deck: slide 2 CP caption no longer runs into the footnote; slide 13 "Nods from the camera" had a mic icon (now the up/down arrow) and "never saved" → "never written to disk" (README Privacy wording); nav count 1/15 → 1/14. "About 4 of 12" → "4–5 of 12" in README/PITCH to match D-040 and SUBMISSION. `scripts/demo.sh` no-key warning said nothing is spoken; the built-in voice does speak.
- Not done / next: demo video link (README + SUBMISSION placeholders, human). Deck slides 7, 8, 10 show iced lemon tea but the test bench and DEMO-CHECKLIST use teh peng: pick one drink for the live demo. The deck never shows the real dashboard; consider a screenshot from a real Gemini turn on slide 10. Slide 12 chart text is small (~14 px) from the back of a room; left as is because F12 is being re-run. Dashboard panel order on screen reads ①②/④③ (③ is right of ④).
- Gotchas: F12 numbers and slide 12 untouched. Slide screenshots in /tmp/voca-shots/deck (before) and /tmp/voca-shots/deck-after (after); not committed.
- Files touched: README.md, docs/SUBMISSION.md, docs/PITCH.md, docs/SPEC.md, docs/DEMO-CHECKLIST.md, docs/Voca_Pitch_Deck.html, docs/dashboard-mock.png, scripts/demo.sh, docs/WORKLOG.md.

### 2026-12-09 · Jeff (via Kiro) · F04 prompt fix + F12 re-run · main
- Done: D-055. Prompt: candidate 1 keeps the heard words, context goes to candidates 2–3, requests/modifiers never swapped for menu items. Tuned 2 drafts on 10 clips with context (40 Gemini calls), then one full `context-ab.mjs` run of the 39-case order-ab set (156 calls), isolated copy on port 3210 with `GEMINI_DAILY_CALLS` capped; 196 calls total. Café top-1 audio only 14 → 10/30, with context 14 → 15/30 (severe 1 → 3). Table and examples in docs/RESEARCH-speech.md; raw `docs/eval-context-ab-2026-12-09-v2.json`; chart regenerated from v2 (old kept as `docs/eval-context-chart-v1.svg`). check-mock, pipeline.check, typecheck and lint pass (2 old lint warnings).
- Not done / next: the pitch deck slide "Does context help?", docs/QA-PREP.md and docs/SUBMISSION.md quote the v1 numbers (14/30 both ways) and embed the chart, which now shows v2: update their captions. Severe garbled speech still gets menu items as candidate 1.
- Gotchas: the hearing step (unchanged) gave a different transcript on 23/39 clips between the two runs, so single-run differences of a few clips are noise. The 10 tuning clips are part of the 39.
- Files touched: src/lib/ai/prompt.ts, docs/RESEARCH-speech.md, docs/DECISIONS.md, docs/WORKLOG.md, docs/eval-context-ab-2026-12-09-v2.json, docs/eval-context-chart.svg, docs/eval-context-chart.png, docs/eval-context-chart-v1.svg.

### 2026-12-09 · Jeff (via Kiro, test agent) · F09 learns-with-use + F04 hearing seed · main
- Done: (1) Hearing stability, 60 Gemini calls (`scripts/hear-ab.mjs`): 10 order-ab clips heard twice per config. Same transcript both times: current 4/10, temperature 0 2/10 (Google: temperature is ignored by 3.5 Flash-Lite), `seed: 42` 10/10; WER no real difference (none under 25%). Step 1 now sends `seed: 42` (D-056); interpreter unchanged. (2) Learning loop, 92 calls (`scripts/learn-ab.mjs`): 12 sentences that failed with context in v2; a fix made from one clip via `POST /api/patients` (as `/helper` does), a different clip tested. Top-1 1/12 → 7/12, top-3 2/12 → 8/12; 5 unrelated clips 4/5 → 4/5, none pulled to a fixed sentence. 152 calls total, isolated APFS clone on port 3220, key copy deleted. New section "Learns with use" in docs/RESEARCH-speech.md with caveats; chart docs/eval-learning-chart.svg/.png (`scripts/learn-chart.mjs`); docs/eval-context-chart.svg/.png redrawn at 1920×1080 with text ≥ 30 px (same v2 data). check-mock, pipeline.check, tsc, lint pass (2 old warnings).
- Not done / next: the deck/QA-PREP/SUBMISSION weren't touched (another agent); the learning chart and claim are ready for them. Not tested: a long fix list over many sentences, or real patients' speech.
- Gotchas: the 12 fixes are exactly the 12 tested sentences (best case: a short list of this person's sentences), and 3 fixes map a clean transcript to itself; the exact-match `applyFix` never fired, all gains came via the prompt. The context chart is now 1920×1080 (was 1600×900, same 16:9). Older runs (v1/v2) had no seed, so their step-1 transcripts aren't comparable one-to-one with new runs.
- Files touched: src/lib/ai/gemini.ts, scripts/hear-ab.mjs, scripts/learn-ab.mjs, scripts/learn-chart.mjs, scripts/context-chart.mjs, docs/RESEARCH-speech.md, docs/DECISIONS.md, docs/WORKLOG.md, docs/eval-hear-ab-2026-12-09.json, docs/eval-learn-ab-2026-12-09.json, docs/eval-learning-chart.svg, docs/eval-learning-chart.png, docs/eval-context-chart.svg, docs/eval-context-chart.png.

### 2026-12-09 · Jeff (via Kiro) · docs: deck v2 numbers, real screenshots, demo match · main
- Done: deck slide 12 "Does context help? Somewhat" now quotes the v2 run (15/30 with menu + conversation, 17/30 top 3, vs 10/30 audio only; severe 3/10 vs 1/10; one run, n = 10, within noise, synthetic) with the honest takeaway "context changes the guesses but doesn't yet reliably fix severe speech, so Sam confirms every sentence". Same numbers in QA-PREP, SUBMISSION and PITCH (Honest limits). Deck story switched from iced lemon tea to the demo's "One teh peng, less sweet, please." (slides 2, 7, 10; DEMO-CHECKLIST script says the same). Replaced the drawn "Speech + pointing = meaning" slide with "Learns with use": real /helper screenshots of a fix (none of the guesses fitted → helper types "Kopi O kosong, please." → saved) and a placeholder for `docs/eval-learning-chart.svg` with caption "TBD" and `<!-- NUMBERS FROM LEARNING EVAL -->` (the chart box hides the broken image until the file exists). Slide 10 shows real dashboard panels ①–⑤, slide 9 the real companion screen. Still 14 slides. Rendered all 14 at 1920×1080 in headless Chrome: no overflow or clipping; only footers are below 20 px.
- Screenshots: `docs/screens/*.png`, from an isolated copy (/tmp/voca-deckshots, `PORT=3500`, no GEMINI_API_KEY, so offline mock, zero Gemini calls), test bench **Order teh peng, less sweet** in Fragments mode ("teh... peng... siew..."). Crops leave out the Mock badge; captions say "prototype screenshot, offline test bench, typed speech, % are placeholders".
- Not done / next: when the learning eval lands, put its result in the slide 8 caption (marker). Slide 6 still shows the drawn lemon-tea illustration (alt text made generic). SPEC.md examples still use lemon tea (not touched).
- Files touched: docs/Voca_Pitch_Deck.html, docs/screens/*.png, docs/QA-PREP.md, docs/SUBMISSION.md, docs/PITCH.md, docs/DEMO-CHECKLIST.md, docs/WORKLOG.md.

### 2026-12-09 · Jeff (via Claude) · docs: learning result on the deck · main
- Done: slide 8 caption filled from the learning eval (fcbfa66): 1/12 → 7/12 right first try after one helper fix; 5 unrelated sentences unchanged; synthetic speech, one run.
- Files touched: docs/Voca_Pitch_Deck.html, docs/WORKLOG.md.

### 2026-12-09 · Jeff (via Kiro, judge-review agent) · docs: final judge pass · main
- Done: consistency sweep on the newest evidence (context A/B v2 15/30 vs 10/30, severe 3/10 vs 1/10, within noise; learns with use 1/12 → 7/12 top-1, 2/12 → 8/12 top-3, 5 unrelated unchanged, best case; hearing seed 10/10 repeatable). README: new "Evidence so far" paragraph, `learn-ab` / `hear-ab` script rows, self-checks run with `npx tsx` (`interpret.check.ts` fails under plain `node --experimental-strip-types`). SUBMISSION: learning and seed rows in the Evidence table, seed in "How AI is used". QA-PREP: new Q3b "Does it learn?" with caveats, seed bullet in Q3, 13 questions. PITCH: learning + seed lines in Honest limits. STATUS: F12 card has v1 + v2 numbers (stale "chart still to do" removed), F09/F19 have the live learning result, F13 lists the real speech already used, F04 notes D-055/D-056, profile is Sam (not Mr Lim), 402 known issue marked topped up, "not tested on real speech" reworded (TORGO + interview clips were tested; no live user). Deck (still 14 slides): "Learns with use" moved after "Does context help?" so the demo is followed by the evidence; its caption says "best case" and the footer why; slide 4 footer says the CP registry figure includes people who don't speak. DEMO-CHECKLIST points at slide 9 (was 10). Lint warnings fixed (unused `YEL` in context-chart.mjs; ternary-as-statement in glasses-cam.mjs, same behaviour). Lint 0 warnings, build, tsc, all `*.check.ts` and check-mock pass. Zero Gemini calls.
- Not done / next: demo video link (README + SUBMISSION placeholders), backup video, permission to quote the students, projector check (F14), 8/10 checks for F03/F08. Slide 6 drawing still shows iced lemon tea (alt text is generic, not misleading). Deck screenshots at /tmp/voca-judge2/final (not committed).
- Gotchas: my overflow checker flags boxes outside the slide but not text overlapping a sibling; look at the PNGs.
- Files touched: README.md, docs/SUBMISSION.md, docs/QA-PREP.md, docs/PITCH.md, docs/STATUS.md, docs/DEMO-CHECKLIST.md, docs/Voca_Pitch_Deck.html, scripts/context-chart.mjs, scripts/glasses-cam.mjs, docs/WORKLOG.md.

### 2026-12-09 · Jeff (via Kiro, research agent) · docs: feasibility and path to users · main
- Done: researched who pays and who reaches users in Singapore (official sources, checked 9 Dec 2026): Assistive Technology Fund (SG Enable) = means-tested up to 90%, lifetime cap S$40,000, PCHI ≤ S$4,800, applied for by a therapist/social worker at a public hospital or SSA, no consumables, no device "listing" (SG Enable doesn't endorse devices); ELI Grant funds disability innovation (funded AiSee, an AI camera wearable); CPAS serves ~200 adults with CP; TTSH Speech Therapy serves CPAS; ISAAC Singapore; Proloquo2Go S$349.98 (SG App Store); PDPC guidance on photos of bystanders. Monthly cost: US$0.003 × 50 turns × 30 days ≈ US$4.50 (≈ S$5.80), range US$3–6. Deck slide 14 "What's next" rewritten: Now → Step 1 pilot with 5 people (what we measure) → Step 2 clip-on → Step 3 who pays (ATF, ELI), a "Risks we plan for" row (internet, bystanders/PDPA, severe speech), the ask, source footnote; slide 13 chip "~US$4.50 a month" and footnote with the calculation + Proloquo2Go. Still 14 slides; slides 13–14 rendered at 1920×1080 in headless Chrome, nothing outside the slide. QA-PREP Q1 (monthly cost), Q5 (PDPA note grounded in the code), Q12 rewritten (pilot, funding route, cost comparison, risks, sustainability) + source rows; SUBMISSION "Next steps" with pilot, funding, cost, risks; README Privacy gets a PDPA/bystanders bullet; outreach-plan CPAS phone fixed (6585 5600, was marked "check"). Ready-to-send messages to ISAAC Singapore, CPAS and the two students in `docs/outreach-messages.local.md` (git-ignored; copied into the main checkout). Zero Gemini calls.
- Not done / next: send the three messages; until someone replies, say "we're writing to", never "partner". Ask SG Enable (ATF@sgenable.sg) whether a clip-on + API service can be an ATF device. Real-use build should drop the `/glasses` 4 fps preview stream (sent to our server for the dashboard; memory only).
- Gotchas: the ATF FAQ PDF URL says "may2025" but the content is "updated 4 Oct 2026". The ATF can't be applied for by us or by users directly: it goes through a Touchpoint therapist.
- Files touched: docs/Voca_Pitch_Deck.html, docs/QA-PREP.md, docs/SUBMISSION.md, README.md, docs/outreach-plan.md, docs/WORKLOG.md.

### 2026-12-09 · Jeff (via Claude) · deck slide 13 wording
- Slide 13 said "no subscription" next to the new "~US$4.50 a month" chip; it now says "one-off" for the parts estimate. Rendered slides 13–14 at 1920×1080: no overflow.
- Demo video: Marcus owns it; the draft-video agent was cancelled before committing anything.

### 2026-12-09 · Jeff (via Kiro, test agent) · F13 real CP speech + a board · main
- Done: first context test on real dysarthric speech. `scripts/make-torgo-board.py` picks 24 single-word TORGO recordings from all 8 dysarthric speakers (12 severe, 4 moderate-severe, 4 moderate, 4 mild; HF mirror `neuronbit/torgo_full_dataset_with_id`, which keeps speaker ids) and draws an 8-word board per case (same-kind and sound-alike distractors, shuffled), partner "Which one?". `context-ab.mjs` scores `board` cases by word (target present, no other board word), WER for the rest. One run, 96 Gemini calls, isolated APFS clone on port 3230, `GEMINI_DAILY_CALLS=100`, key copy deleted. Top-1 audio only 7/24 → with board 19/24; severe 0/12 → 8/12. New section "Real CP speech + a board" in docs/RESEARCH-speech.md with caveats and the TORGO licence; chart docs/eval-real-chart.svg/.png (`scripts/real-chart.mjs`).
- Not done / next: deck/QA-PREP/SUBMISSION not touched (another agent); the claim is at the end of the new section. Not tested: real sentences with context, spontaneous speech.
- Gotchas: single words on an 8-word board is a closed set, much easier than sentences; say so whenever the number is quoted. TORGO audio is academic-use only and not redistributable: it stays in git-ignored `data/datasets/torgo-board/`. Needs `uv run --with pyarrow` (no repo dependency) and ~650 MB of parquet (pass a cache dir as the first argument).
- Files touched: scripts/make-torgo-board.py, scripts/context-ab.mjs, scripts/real-chart.mjs, docs/RESEARCH-speech.md, docs/STATUS.md, docs/WORKLOG.md, docs/eval-real-ab-2026-12-09.json, docs/eval-real-cases-2026-12-09.json, docs/eval-real-chart.svg, docs/eval-real-chart.png.

### 2026-12-09 · Jeff (via Claude) · real-speech result into the pitch
- Deck slide 11 is now "Seeing the choices helps": the real TORGO + board chart (eval-real-chart.svg) leads; synthetic café result kept as the third fact. Rendered at 1920×1080, title fits, no overflow.
- README evidence, PITCH honest limits, QA-PREP evidence + severe-speech risk, SUBMISSION results table all carry the same numbers (19/24 vs 7/24; severe 8/12 vs 0/12; single words, one run). Recounted from docs/eval-real-ab-2026-12-09.json.

### 2026-12-09 · Jeff (via Claude) · outreach closed
- Team decision: no more interviews before submission. Marcus contacted organisations; in the time available only the two speech therapy students were interviewed. QA-PREP and SUBMISSION no longer say "we're writing to CPAS and ISAAC Singapore"; the deck's ask (introductions for a pilot) stays.
- Demo video: Marcus will add it to the repo; review it then.

### 2026-12-09 · Jeff (via Claude) · voice not playing in the demo test
- Cause: Gemini TTS `gemini-3.8-flash-lite-tts` timed out (8 s in the app, 30 s in a direct test). `gemini-3.1-flash-tts-preview` answered in ~5 s (raw PCM, so the louder voice of D-053 still applies). Set `GEMINI_TTS_MODEL=gemini-3.1-flash-tts-preview` in `.env.local` (no code change); `.env.example` notes the fallback. `gemini-3.8-flash-tts` also worked (4.5 s) but returns WAV, which skips the loudness boost.
- Demo camera: `npm run glasses` (webcam as the standalone glasses camera, D-051), `NODS=0`; answer on the companion.
- Follow-up: the phone gave up on cloud audio after 4 s, shorter than the ~5.7 s the fallback TTS model takes, and "Hear it" passed empty text to the built-in voice ("No voice available on this device"). Now `CLOUD_WAIT_MS = 8000` (server already waits up to 12 s) and the sample falls back to speaking `VOICE_SAMPLE`. Build + lint pass.

### 2026-12-09 · fix: confirmed sentence never waits on a slow cloud voice
- The phone now plays Gemini's voice only if the server says it's already "ready" (1.5 s fetch cap); otherwise the iPhone's built-in voice speaks at once. The "Hear it" sample still waits up to 8 s. Reason: `gemini-3.8-flash-lite-tts` times out today and the 3.1 preview takes ~5–6 s, so waiting made Yes → speech slow.

### 2026-12-09 · fix: wait for the natural Gemini voice instead of the robotic fallback
- Feedback in the live test: the iPhone built-in voice sounds robotic. The phone now waits up to 8 s for a Gemini voice still being made ("pending"), 3 s for a "ready" one, and uses the built-in voice only when Gemini failed. Timing today: `gemini-3.8-flash-lite-tts` times out (32 s), `gemini-3.8-flash-tts` 5.6 s, `gemini-3.1-flash-tts-preview` 6.5 s (in use).

### 2026-12-09 · fix: fast natural voice (ElevenLabs Flash), Gemini TTS streamed, TTS kept across runs (D-057)
- Live test: robotic iPhone voice, then ~5 s waits for Gemini's voice (Yes at ~4.3 s, Gemini audio ready at ~9 s). Now ElevenLabs answers in ~0.2 s, louder (PCM + D-053 boost, -12.5 dB mean, same as Gemini). Gemini path streams (first audio 3.5 s vs 6.1 s, checked through the server). The server no longer drops voice from older runs, so repeats play at once.
- Why the ElevenLabs key was "missing": both earlier sessions took it with a one-use private card marked "not saved to .env.local". It's now in `.env.local` (git-ignored).
- Not checked: streamed Gemini playback on an iPhone (Web Audio); only the ElevenLabs path is live.

### 2026-12-09 · fix: hold to speak broke after a voice played; voice picker = 4 tested voices (D-058)
- Hold to speak stopped working after the first spoken sentence: the streamed-voice change set `navigator.audioSession.type = "playback"` on tap, which blocks the iPhone mic. Removed.
- Voice picker: 4 voices mapped to ElevenLabs + Gemini (D-058), each tested through the server.

### 2026-12-09 · fix: companion lag, hold to speak on iPhone, Mic/Camera buttons back on the home screen
- Lag: always-listening set an unused mic level 60 times a second, so the whole companion re-rendered every frame. Removed; idle page now ~0 script time (Chrome, 5 s).
- Hold to speak: always-listening now lets go of the mic before the hold recording opens it (iPhone may refuse a second open), and a failed open shows a toast instead of doing nothing. Also no Web Audio resume on taps.
- Mic and Camera toggles are back in the header (moved into Settings in 9d230fe); Settings keeps them too.
- Tested with Playwright: Chrome and WebKit (iPhone 15 profile), 3× hold → Yes → hold, header toggles. Not tested on a real iPhone: needs the user's phone.

### 2026-12-09 · fix: confirmed sentences play at media volume on iPhone, not call volume
- Live test: after the mic was used, the iPhone played Voca's voice at call volume (quiet). `useSpeaker` now sets `navigator.audioSession.type = "playback"` (media volume) only while a confirmed sentence plays, and back to `"auto"` after, so the mic still opens next turn (the mic is always closed while speaking). The "Hear it" sample is left alone because always-listening may still hold the mic then.
- Checked: typecheck, lint, build; WebKit accepts auto → playback → auto. Not checked: loudness and the next mic turn on a real iPhone.
- Demo setup note: the UGREEN USB webcam is the glasses camera now (`CAMERA="UGREEN Camera" npm run glasses`).

### 2026-12-09 · feat: always listening keeps what other people say as context (D-059)
- `useAutoListen` starts a clip for any voice and tags it `wearer` by the clip's peak vs the set voice level; it now pauses only while Voca speaks (and 1.2 s after), not while thinking or asking.
- Companion: wearer clip while ready → a turn as before; anything else → new control action `context` (types, validate, session `hearContext`): one transcript call, saved as a partner turn. The server logs each turn as `context partner: "…"` / `context wearer: "…"`.
- Daily Gemini cap 600 → 3000 (`config.geminiDailyCalls`).
- Checked: typecheck, lint, build; on a separate server on port 3001 (live session untouched) a clear `say` clip and a two-voice clip both became partner turns. Known limit: an unlabelled clip with both voices can keep the wearer's reply in the partner line. Not tested on a real iPhone yet.

### 2026-12-09 22:30 · Dom (via Claude) · F20 Voca speech model + audio upload · F20-voca-asr
- Done: `colab/Voca_ASR_Server.ipynb` (Drive-mounted adapters → whisper-medium fp16, r2_general + r1_general→r1_personal merged on the T4; FastAPI `POST /transcribe?model_name=` raw audio → `{text, alternatives, model, ms}`, `GET /health`; ngrok static domain from Colab Secrets `NGROK_AUTHTOKEN` / `NGROK_DOMAIN`; keep-alive cell). `src/lib/ai/voca.ts`: Voca first in `interpret()`, Gemini step 1 as fallback (unset/off/error/40 s/empty), alternatives → prompt `heardAlternatives`, budget counts 1 call when Voca heard. Panel ②: "Voca speech model" / "Gemini (fallback)" label + Mic | Upload switch (`UploadClip.tsx`, `src/lib/audioFile.ts`: file → start/length ≤ 30 s → 16 kHz WAV) using the same capture path as the mic. `voca.check.ts` (fake server: ok, alternatives, model name, empty, 500, bad JSON, offline) passes; interpret.check, check-mock, lint, tsc pass (tsc's `LayoutProps` error is pre-existing).
- Not done / next: live run with the Colab notebook (3 test clips, then notebook off → fallback); set `VOCA_ASR_URL` in `.env.local` and on Render. `npm run build` not run here (sandbox can't fetch Google Fonts).
- Live test 22:45 (Colab **CPU**, GPU/TPU blocked by today's usage limit): via the ngrok URL, 3 x_nb clips: r2_general "I don't need to be anywhere else" (alts "…in a crowd"), "I would do anything for him", "to the best of my ability anyway and take it from there"; r1_personal "I don't need to be in a crowd", "I would do anything for him.", "…and then they can take it from there." Server 20–24 s a clip on CPU (round trip 22–45 s), so `config.voca.timeoutMs` is 40 s; a T4 does ~1–2 s. Notebook auto-falls back to CPU (ctranslate2 int8, models cached in Drive `voca_ct2/`); ngrok started as a process with `--url` (pyngrok's `domain=` is rejected by the current agent).
- 23:25 Kaggle GPU (Colab GPU quota used up): `colab/Voca_ASR_Server_Kaggle.ipynb` = same server, adapters from a private Kaggle dataset `dominictham/voca-adapters` (fp16, 80 MB, uploaded as 22 pieces `part_00..21`, joined by the notebook), ngrok secrets in Kaggle Add-ons → Secrets, GPU T4 x2. Same 3 clips via the ngrok URL: 1.6–2.0 s round trip (server ~1.3 s), same transcripts. On GPU `alternatives` came back empty (CPU gave 2); not fixed yet. Only one place can hold the ngrok domain (ERR_NGROK_334), so stop Colab before Kaggle. Kaggle Run All stopped after cell 3 once; running cell 4 then 5 by hand fixed it.
- Gotchas: ⚠ BREAKING (additive) `types.ts`: `InterpretResult.heardBy?: "voca" | "gemini"`. Free Colab stops after ~12 h / idle: start it on the morning (DEMO-CHECKLIST step 0). The ngrok URL is public; don't post it. `pipeline.check.ts` already failed before this change.
- Files touched: colab/Voca_ASR_Server.ipynb, colab/Voca_ASR_Server_Kaggle.ipynb, src/lib/ai/{voca,voca.check,interpret,prompt}.ts, src/lib/audioFile.ts, src/components/dashboard/{Dashboard,HeardPanel,UploadClip}.tsx, src/lib/types.ts, src/config.ts, .env.example, docs/{STATUS,DECISIONS,DEMO-CHECKLIST,WORKLOG}.md

### 2026-12-09 · fix: no "Tap to turn on sound" button on the companion
- Live test: the wearer can't be expected to tap a sound button. Removed it from the companion.
- Sound now unlocks on any touch, including letting go of hold to speak (`touchend`), and the Web Audio context (streamed Gemini voice) is resumed on that touch again. If iPhone still blocks a sentence under the "playback" session, `useSpeaker` retries once as "auto" (playing while the mic is open is allowed).
- Checked: typecheck, lint, build. Not checked on a real iPhone. If sound is still blocked there, the companion shows nothing and the server moves on after its speaking timeout. Dashboard and glasses page keep their button.

### 2026-12-09 · feat: glasses-frame overlay on /glasses, switchable
- The glasses-frame mock-up (darkened outside two lenses) now shows on the /glasses lens view on any device, laptop webcam included (before: phones only). A "frame on/off" button top-right toggles it; the choice is kept on that device (localStorage `voca-glasses-frame`).
- Checked: typecheck, lint, build; Chrome on a separate port-3001 server (live session untouched): frame on, off, and off kept after reload.

### 2026-12-09 · feat: glasses frame on the dashboard Live view; smoother webcam Live view
- Dashboard panel ① gets the same glasses-frame overlay, with a "Glasses frame on/off" button (kept per device, `voca-live-frame`). The frame moved to `src/components/glasses/GlassesFrame.tsx` (shared with /glasses, plus `useFrameToggle`).
- `npm run glasses` sends the Live view at 15 fps (was 4): measured 73 previews in 5 s on the dashboard stream. Phones on /glasses still send `config.previewFps` (4) over Wi-Fi.
- Checked: typecheck, lint, build; dashboard on a port-3001 test server in Chrome: frame on, off, off kept after reload.

### 2026-12-10 · feat: companion big Mic/Camera buttons; tap to speak setting
- Users have limited hand control: Mic and Camera are now two big buttons (80 px tall, half width each) under the header, not small pills. Settings and close buttons grew to 56 px.
- New setting "Tap to speak": tap once to start, tap again to stop, instead of press-and-hold. Kept per phone (localStorage `voca-tap-to-speak`), off by default. The clip also ends at the usual max length.
- Checked: typecheck, lint, build; Chrome at phone width on a port-3001 test server: tap → "Tap to stop · 1.4s", tap → "Tap to speak". Not checked on a real iPhone.

### 2026-12-10 · F21: nightly learning page (/learning) — real clip queue, simulated training (D-061)
- `/learning`: today's confirmed clips (play, train/reworded tag, delete), the night's 6 steps lighting up (collect → filter → upload → train → test → switch only if better), and a word-error chart per night. "Skip to 12:00 am" runs a night in ~15 s; a server timer also runs one at 00:00.
- Real: opt-in, clips saved on Yes (`saveConfirmed` in `src/lib/server/learn.ts`, called from `confirm()`), the reworded filter, the batch leaving the queue (`data/learn/batches/night-N`). Simulated (labelled on the page): training and the test scores. Quiet days are topped up to 30 clips with simulated ones, shown as "N real + M simulated".
- Off-by-default real path: `.github/workflows/nightly-train.yml` + `cloud/nightly/` (Kaggle GPU). `train.py` is an outline only.
- Types: added `LearnClip`, `LearnNight`, `LearnStep`, `LearnStatus` to `types.ts` (additions, not breaking).
- Checked: `npx tsx src/lib/server/learn.check.ts`; typecheck, lint, build; Chrome on an isolated port-3001 copy: 3 seeded clips (2 train, 1 reworded), 3 nights run, chart 49 → 46.4 → 43.2 → 40.6, bad clip id → 404, phone width. Not checked: a real Yes on the phone saving a clip (needs the live pipeline).

### 2026-12-10 · F21: /learning with many users, model choice and pinning (D-062)
- `/learning` now shows 5 people: "You" (real) and 4 simulated people. Each person has a Share switch and a model setting: newest personal, newest community, or pin one dated model (never changed at night). The night has 7 steps: collect from everyone → filter → one upload → community model → personal models → test → send to everyone except pinned. The chart has one line per person: the word errors of the model they use.
- Personal models are retrained only for people who use one and have 50+ new clean clips (`PERSONAL_MIN` in `learn.ts`), not for every user every night.
- ⚠ BREAKING `types.ts`: `LearnNight` reshaped (per-user `users[]`, `community`), `LearnStep` "train" → "community" + "personal"; added `LearnModel`, `LearnUser`, `LearnUserNight`, `LearnChoice`. Only `/learning` uses them. `data/learn/state.json` from v1 is reset automatically (version 2). `POST /api/learn` `{action:"user", user, share?, choice?}` replaces the opt-in action.
- Checked: learn.check, typecheck, lint, build; isolated port-3001 copy: 5 nights, a pinned user stays on their model, a rejected community model keeps the old one for all, a personal model at most every ~3 nights per person, bad choice → 400, no overflow at phone width.
- Files touched: src/lib/types.ts, src/lib/server/learn.ts, src/app/api/learn/route.ts, src/components/learning/Learning.tsx, docs.

### 2026-12-10 · fix: Voca's voice plays with the iPhone in silent mode
- The silent switch mutes Web Audio (the streamed Gemini voice) and the built-in voice, but not `<audio>`. `speak()` now plays a silent looping `<audio>` alongside each sentence (unlocked on the first tap), which moves the page to the media channel.
- Checked: typecheck, lint, build. Not yet checked on the iPhone in silent mode (Jeff testing live).
- Files touched: src/lib/tts/speak.ts

### 2026-12-10 · docs: explainer pages in the repo
- Done: the feature map, the "learns your voice" explainer and the 8 Dec benchmarks page now live in `docs/pages/` as standalone HTML that opens straight from the file system (fonts need internet). Linked from README. They were only claude.ai artifacts before.
- Checked: each opens from file:// in Chrome at 1280 and 390 px with no JS errors and no sideways scroll.
- Gotchas: the benchmarks page is a snapshot of 8 Dec numbers (Gemini voice still in use then); the feature map reflects 10 Dec.
- Files touched: docs/pages/*, README.md

### 2026-12-10 · Jeff (via Claude) · main without nightly learning + speech model on the laptop (D-063)
- Done: nightly learning (F21: `/learning`, clip queue, simulated community/personal training, D-061/D-062) moved to branch `F21-learning`; removed from `main` because the demo video doesn't have it. ⚠ BREAKING `types.ts`: the `Learn*` types are gone from main (only F21 used them). `scripts/asr_server.py` + `npm run asr`: Dom's speech model (Whisper-medium + LoRA adapter) runs on the laptop at `127.0.0.1:8000`, same API as the notebooks, so no Kaggle/Colab/ngrok. Adapters go in `models/asr/adapters/<name>/` (git-ignored); the first run downloads Whisper-medium and builds an int8 model. Removed the "learns your voice" page and the Learn column of the feature map.
- Checked: plain Whisper-medium (`base`) on an M1: ~2.3 s a sentence on the Apple GPU (3.3 s CPU), same text; full turn on an isolated port-3001 copy with `VOCA_ASR_URL=http://127.0.0.1:8000` → panel ② heard by Voca, 4.2 s to 3 suggestions; typecheck (after build), lint, build.
- Not done / next: the `r3_demo6` adapter is in Dom's private Kaggle dataset (403 for Jeff's account); once it's in `models/asr/adapters/r3_demo6/`, run `npm run asr` and check a few of Jeff's clips.
- Files touched: scripts/asr_server.py, package.json, .gitignore, .env.example, src/lib/ai/voca.ts, F21 files removed, README.md, docs/DEMO-CHECKLIST.md, docs/DECISIONS.md, docs/STATUS.md, docs/pages/*

### 2026-12-10 · Jeff (via Claude) · local speech model hears first by default
- Done: `npm run demo` starts the local speech model too when `VOCA_ASR_URL=http://127.0.0.1:8000` and nothing is on port 8000, prints when it's ready and stops it on Ctrl+C. `asr_server.py` reads `VOCA_ASR_MODEL` from `.env.local`. Until Dom's `r3_demo6` adapter is on the laptop, `VOCA_ASR_MODEL=base` (plain Whisper-medium, not tuned to slurred speech).
- Checked: `npm run demo` on :3000 → "base: ready on mps in 3s"; two live turns heard by Voca (panel ②), 9.7 s cold, 5.2 s warm; model alone ~2.7 s a clip.
- Files touched: scripts/demo.sh, scripts/asr_server.py, docs/DEMO-CHECKLIST.md

### 2026-12-10 · Jeff (via Claude) · speech model back on Dom's Kaggle + ngrok (D-064)
- Done: removed the laptop speech model (`scripts/asr_server.py`, `npm run asr`, the demo.sh auto-start, `models/`); Dom's Kaggle notebook already serves it through ngrok. `.env.local`: `VOCA_ASR_URL` = the ngrok link, `VOCA_ASR_MODEL=r3_demo6`. DEMO-CHECKLIST step 0 is the Kaggle Run All again. Feature map says Kaggle via ngrok, r3_demo6.
- Checked: ngrok `/health` lists r2_general, r1_personal, r3_demo6; `npm run demo` + one clip on :3000 → heardBy "voca", 4.3 s turn; lint clean.
- Files touched: scripts/demo.sh, scripts/asr_server.py (deleted), package.json, .env.example, .gitignore, README.md, src/lib/ai/voca.ts, docs/DEMO-CHECKLIST.md, docs/DECISIONS.md, docs/pages/feature-map.html

### 2026-12-10 · Jeff (via Claude) · webcam live view no longer freezes in a background tab
- Done: `/glasses` redrew the camera picture only on requestAnimationFrame, which Chrome stops for a hidden tab, so the dashboard's live view froze on one frame when the dashboard tab was in front (and after ~5 min Chrome throttles the tab's timers to once a minute). The preview now redraws before each send and ticks from a tiny Web Worker, which Chrome doesn't throttle.
- Checked: on :3001 with animation frames stopped in the glasses page, 33 different preview frames in 8 s (previewFps 4); lint + tsc clean.
- Files touched: src/components/glasses/GlassesSimulator.tsx

### 2026-12-10 · Jeff (via Claude) · demo camera = `npm run glasses`
- Done: the `/glasses` webcam tab still froze for Jeff (the server showed it disconnected), so the demo camera is now the USB webcam via `CAMERA="UGREEN Camera" npm run glasses` (D-051), no browser tab. DEMO-CHECKLIST step 3 updated.
- Checked: dashboard state "Glasses camera" connected, 76 different preview frames in 5 s.
- Files touched: docs/DEMO-CHECKLIST.md

### 2026-12-10 · Marcus (via Claude) · login page with judge account · main
- Done: D-065. `/login` page shows and pre-fills the judge account `judge` / `12345678`; `/api/login` checks it (or the team `VOCA_PASSWORD`) and sets a cookie; `src/proxy.ts` sends signed-out browsers to `/login`, returns 401 for `/api/*`, and still accepts Basic auth for scripts. Tested locally with a test `VOCA_PASSWORD`: redirect, API 401, wrong password, judge and team sign-in, blocked off-site `next`, Basic auth. `next build` passes.
- Not done / next: not yet checked on the live Render site after deploy.
- Gotchas: with Cache Components on, `searchParams` must be read inside `<Suspense>` or the dev server errors (the page does this). Changing `VOCA_PASSWORD` signs everyone out.
- Files touched: src/proxy.ts, src/config.ts, src/lib/server/auth.ts, src/app/login/page.tsx, src/app/api/login/route.ts, README.md, docs/{DECISIONS,WORKLOG}.md.

### 2026-12-10 · Marcus (via Claude) · Gemini timeout 10 s → 20 s · main
- Done: `config.interpret.timeoutMs` 10000 → 20000. On Render a turn failed at exactly 10.1 s with "I didn't catch that" while the waveform showed sound: Gemini's hearing step hit the 10 s limit.
- Not done / next: a timed-out hearing step is still treated as silence (`transcribeAudio` returns "" on non-4xx errors), so a slow Gemini still shows "I didn't catch that" instead of "Voca's AI didn't answer". If it happens again, check the Render logs for `transcribe: failed:` and `voca asr: falling back to Gemini:`. Worst case a turn now waits longer (step 2 retries once).
- Files touched: src/config.ts, docs/WORKLOG.md.

### 2026-12-10 · Marcus (via Claude) · login lands on the dashboard · main
- Done: after signing in, `/api/login` always redirects to `/` (the dashboard) with a path-only `Location`. Before, it built an absolute URL from `request.url`, which on Render is the internal `http://localhost:10000`, so judges were sent to localhost. Removed the `next` return-to-page parameter. Tested on a production build with a Render Host header: `/glasses` → `/login`, judge login → `/`, wrong password → `/login?error=1`, Basic auth for scripts still 200.
- Gotchas: in `src/proxy.ts`, `NextResponse.redirect(new URL(..., request.url))` is fine (Next rewrites same-origin redirects to a path); a hand-made relative `Location` there returns 500.
- Files touched: src/app/api/login/route.ts, src/app/login/page.tsx, src/proxy.ts, docs/WORKLOG.md.

### 2026-12-10 · Marcus (via Claude) · dashboard "Demo views" buttons · main
- Done: dashboard header has a dashed "Demo views" box with Glasses view (`/glasses`), Companion (`/companion`) and Helper (`/helper`) links, each in a new tab, so judges can open every screen from the dashboard.
- Files touched: src/components/dashboard/Header.tsx, docs/WORKLOG.md.
