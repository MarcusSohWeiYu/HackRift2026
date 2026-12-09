# STATUS: Voca feature board (Kanban)

_Last checked against the code: 2026-12-09 (commit b1a38b2, final judge pass)._

**How it works:**
- Work is split into **features (cards)**, not roles. Anyone can pick any card in **To do** whose dependencies are done.
- **Claim a card:** move its ID to **In progress** with `@yourname`, then commit and push this file *before* coding, so nobody doubles up.
- **WIP limit: 2 cards per person.** Finish or unclaim before taking more.
- **Done:** the "Done when" is met, the code is on `main`, the card is moved to **Done**, and a WORKLOG entry is added, all in the same commit.
- Edit only **your own** board lines and cards. If you need to change another card's files, ask the claimer (or note it in WORKLOG).
- **Shared contract:** `src/lib/types.ts`. Any breaking change gets a **⚠ BREAKING** note in WORKLOG.

---

## 🗂 Board
| ⬜ To do | 🟡 In progress | 👀 Review / testing | ✅ Done |
| --- | --- | --- | --- |
| F18 Head-tilt + gesture mode (D-037/38) · free | F17 User research · Jeff | F03 Pointing · needs a 10-try check | F00 Scaffold + contract |
| | | F08 Nod / shake · needs a 10-try check on a worn phone | F01 Live camera view |
| F13 Eval dataset (19 synthetic + 30 real TORGO + 24 TORGO words on a board + 72 fake; interviews next) · all | | | F02 Voice capture |
| | | F14 UI polish · Jeff · check on the real projector | F04 AI interpreter |
| F15 Demo kit · Dom | | F20 Voca speech model + audio upload · Dom · needs a live Colab run<br>F21 Nightly learning (/learning, many users, simulated training) · Jeff · needs a real Yes on the phone | F05 AI decision panel |
| F16 Pitch + submission · Dom | | | F06 Confirm flow |
| | | | F07 Speak out |
| | | | F09 Personal memory |
| | | | F19 Helper page: people + fixes (D-045) |
| | | | F11 Backup (as the test bench) |
| | | | F12 Eval chart (context A/B) |
| | | | ~~F10 Glasses hookup~~ dropped (D-030) |

---

## 👥 Team split
| Person | Focus | Cards |
| --- | --- | --- |
| **Marcus** | 👓 Glasses. His Hyper glasses can't be used (D-030), so the prototype uses the laptop webcam and phones. | Free to help with F03/F08 checks, F18 head tilt, F13 recordings, F14 |
| **Jeff** | 🖥 Dashboard, server, AI · integration lead | F14 UI polish, F17 user research |
| **Dom** | 🎤 Demo & pitch | F15 Demo kit → F16 Pitch + submission → F12 Eval chart · lexicon/profile content |
| **All** | | F13 recordings, rehearsal |

**Target user changed (D-035):** people with motor speech disorders, main persona an adult with cerebral palsy and dysarthria. No Singapore vocabulary for now (D-036, D-038). Head gesture mode is a setting: nod/shake, tilt or both (D-038).

**What's left:**
- **Wed 9 Dec:** interviews with people with CP or dysarthria, carers or therapists, recorded with consent (F17), eval chart (F12), demo kit and backup video (F15), feature freeze in the evening.
- **Thu 10 Dec, 10:30am:** submit (team target; hard deadline 11am).
- **Fri 11 Dec:** finals at SIT Punggol.

---

## 🃏 Feature cards

### ✅ F00 · Scaffold + contract
Next.js 16.5 + TypeScript + Tailwind + shadcn/ui, 5-panel dashboard, `src/lib/types.ts`. The server owns the pipeline and pushes over Server-Sent Events (D-014).

### ✅ F01 · Live camera view (Panel ①)
`/glasses` sends ~4 fps previews: the laptop webcam (D-030) or a phone's rear camera behind a glasses frame (D-023, D-033). No camera picker; the old `CaptureSource` / `WebcamSource` plan was replaced by `/glasses`.

### ✅ F02 · Voice capture (Panel ②)
Dashboard: hold Space or click Speak (laptop mic). `/companion`: always listening, ends a clip after a 1.3 s pause (D-034). `/glasses?solo`: hold the screen. Panel ② shows the waveform and the literal transcript (D-028).

### 👀 F03 · Pointing
Gemini finds the finger in the picture (`pointing: true` without `point`), or a drawn marker is used when the user taps (D-021). MediaPipe was not needed. Gemini reports `finger_seen` and reads menu names (`visible_items`) to pick the item (D-032).
- **Still to do:** the "8 of 10 tries" check on real menus.

### ✅ F04 · AI interpreter
`src/lib/ai/`: a context-free transcript call, then a streamed interpreter call (D-028). Conversation memory and reply vs request (D-032). Clear speech is kept as said (D-034). Default model `gemini-3.5-flash-lite`; ~3.4 s per turn on the eval set. Candidate 1 keeps the heard words, context goes to 2–3 (D-055); fixed seed on the hearing step (D-056).

### ✅ F05 · AI decision panel (Panel ③)
Sees / Hears / Profile hint, 3 candidates with confidence bars, urgency badge.

### ✅ F06 · Confirm flow (Panel ④)
`idle → capturing → analysing → confirming → speaking → idle/error`. Yes/No buttons, Y/N keys, nod/shake; No moves to the next candidate; after 3 No's, "None of these. Try again." Clear speech skips the check (D-034).

### ✅ F07 · Speak out (Panel ⑤)
Gemini TTS, voice Charon, pre-generated for the candidates (D-027). English only (D-020). Plays on the companion phone, the solo phone or the dashboard.

### 👀 F08 · Nod / shake
`src/lib/gesture/`: IMU detector and a camera-motion version (D-017, D-024). Works when the camera moves with the head (a worn phone). A fixed webcam can't see a nod, so use Y/N there.
- **Still to do:** the "8 of 10 tries, no false triggers" check on a worn phone.

### ✅ F09 · Personal memory
`Store` + `JsonFileStore`, `data/profile.json` (Sam), `data/history.json` (git-ignored), `npm run reset-history`. Confirmed sentences and heard → meant pairs go back into the prompt (D-032). Live Gemini test 2026-12-09 (`scripts/learn-ab.mjs`, synthetic speech, one run): after one helper fix per sentence, 1/12 → 7/12 new recordings right first try; 5 unrelated sentences unchanged.

### ~~F10 · Glasses hookup + calibration~~ dropped
Marcus's Hyper AI Capture Glasses give no camera or mic access (D-030). The XIAO ESP32S3 Sense camera can post to the same `/api/frame` API later.

### ✅ F11 · Backup without a camera
Done as `/glasses/test` (drawn scenes, typed speech, Nod/Shake) and `npm run demo:clips` (plays recorded clips into the server). No separate UploadSource.

### ✅ F12 · Eval chart
- **Done (2026-12-09):** context A/B on 30 synthetic café clips + 9 everyday. v1: 14/30 top-1 both ways. v2 after the D-055 prompt fix: with menu + conversation 15/30 vs audio only 10/30 (severe 3/10 vs 1/10), one run, within noise. Chart `docs/eval-context-chart.svg` / `.png` (v2, on deck slide "Does context help?"), table and caveats in docs/RESEARCH-speech.md, raw `docs/eval-context-ab-2026-12-09{,-v2}.json`. Learning chart `docs/eval-learning-chart.svg`.
- **Earlier:** `node scripts/eval-set.mjs` scores 19 synthetic cases (9 visual ordering, 7 conversation, 3 multi-turn) for top-1, top-3 and latency. Results in `data/eval/results-*.json` (git-ignored). Baseline 13/19 top-1; with Singapore vocabulary (v6) 14/19; without it (D-036) 13 and 15/19 in two runs, ordering 9/9, 1–2 wrong said without asking, ~3.5 s.
- **Depends on:** F13

### ⬜ F13 · Eval dataset
- **Have:** 19 cases made by `scripts/make-eval-set.sh` from macOS voices; 39 Kokoro order-ab cases (`scripts/make-order-ab.mjs`); 30 real TORGO sentences (speakers with CP/ALS, audio only); 24 real TORGO single words from all 8 dysarthric speakers, each with a drawn 8-word board (`scripts/make-torgo-board.py`; real-speech context A/B: top-1 7/24 audio only → 19/24 with the board, severe 0/12 → 8/12); 12 clips of a speaker with CP from a public interview (D-040); 6 APROCSA aphasia clips (less relevant).
- **Still to do:** consented recordings of real users. Replace `m-sugar` ("kosong" is a Singapore word, D-036).

### 👀 F14 · UI polish
Readable from 3 m on a projector; every error state handled.
- 2026-12-09: the dashboard scales with the screen (1280×720 and 1024×768 show the same layout as 1920×1080, nothing below the fold); the panel for the current step gets a thick ring; bigger panel titles, labels and stepper; captured picture stays up for the whole turn (`demo:order`); after 3 No's all candidates are struck through; the last spoken sentence is greyed during a new turn. Checked in headless Chrome with the mock at 1920×1080, 1366×768, 1280×720, 1024×768.
- **Still to do:** look at it on the real projector from 3 m; the error state was not triggered (the mock never fails).

### ⬜ F15 · Demo kit
Printed drinks menu (or `/menus`), seated wearer, speaker, `npm run demo` checklist, rehearsal, **backup demo video**. Decide laptop vs Render for the venue.
- Note (Jeff, 2026-12-09): checklist, fallbacks and a 60 s script are in [DEMO-CHECKLIST.md](DEMO-CHECKLIST.md). Dom: adjust to the final pitch; the backup video is still to do.

### ⬜ F16 · Pitch + submission
Slides with the eval chart and user research quotes, submission write-up, submit by 10:30am Thu 10 Dec.
- **Depends on:** F12, F17

### ⬜ F18 · Head-tilt Yes/No + gesture mode
Hold the head tilted up ~1 s = Yes; tilted down ~1 s = No (D-037). `gestureMode` in `data/profile.json` picks `nod-shake` (default), `tilt` or `both`; buttons always work (D-038, SPEC §6.3). Add pitch up into an angle from when the candidate appears; hold time in `src/config.ts`. Files: `src/lib/gesture/*`, `src/config.ts`, `src/lib/types.ts` (Profile, ⚠ BREAKING note), `data/profile.json`, the gesture hint text on `/companion` and the dashboard.
- **Done when:** in `tilt` mode 8 of 10 holds each way are recognised on a worn phone and nods are ignored; in `nod-shake` mode holds are ignored; in `both` both work; a still head for 10 s gives no answer.

### ✅ F19 · Helper page: people + fixes · @Jeff
From the 2026-12-09 therapy student interview (caregiver app idea). `/helper` on the helper's phone: pick a person (a helper can look after several), see their recent turns, **Fix** a wrong guess as "sounds like → means", add or delete fixes, edit name, common needs and notes, and switch who Voca is set up for. Each person has their own history and fixes (`data/patients.json`). D-045.
- **Files:** src/app/helper/page.tsx, src/components/helper/Helper.tsx, src/app/api/patients/route.ts, src/lib/store/Store.ts, src/lib/server/{session,validate}.ts, src/lib/ai/{interpret,prompt}.ts, src/lib/types.ts
- **Done when:** a fix saved on `/helper` is suggestion 1 the next time those sounds come in, for that person only (checked with the offline mock). Live Gemini, 2026-12-09 (`scripts/learn-ab.mjs`): a fix made from one clip helped a different recording of the same sentence (1/12 → 7/12 top-1); the exact-match rule never fired, all gains came via the prompt.

### 👀 F20 · Voca speech model (Colab) + audio upload · @Dom
Step 1 (hearing) runs on our own Whisper-medium + LoRA model (fine-tuned on slurred speech; stranger WER 49% first guess / 39% best of 3 vs 57% base) on a free Colab T4 behind an ngrok static domain; Gemini hears instead whenever it's off, slow (40 s) or returns nothing. Its 2nd/3rd guesses go to the interpreter as `heardAlternatives`. Panel ② shows who heard it ("Voca speech model" / "Gemini (fallback)") and has a **Mic | Upload** switch: an uploaded file (start + length, max 30 s) is sent like a mic recording, with the camera picture. D-060.
- **Files:** colab/Voca_ASR_Server.ipynb, colab/Voca_ASR_Server_Kaggle.ipynb, src/lib/ai/{voca,voca.check,interpret,prompt}.ts, src/lib/audioFile.ts, src/components/dashboard/{Dashboard,HeardPanel,UploadClip}.tsx, src/lib/types.ts, src/config.ts, .env.example
- **Done when:** with the notebook running, the 3 test clips show "Voca speech model" in panel ② and 3 suggestions; with it stopped, the same clips show "Gemini (fallback)"; Upload works with and without glasses; `voca.check.ts` passes.

### 🟡 F17 · User research · @Jeff
Wed 9 Dec: interview people with CP or dysarthria, carers and speech therapists (CPAS first), recorded with consent. Plan, messages and questions: [outreach-plan.md](outreach-plan.md).
- **Done when:** 2–3 quotes (with permission), the top 3 findings, and ideally one real person's story are in the pitch and submission docs.

---

## 🐞 Known issues
_(issue · who found it · card ID)_
- "chi... rice" is still heard as fried rice · Jeff · F04
- A blank view or a scene moving on its own can read as head motion · Jeff · F08
- Not tested with a live user with CP (only recorded real speech: 30 TORGO sentences and 12 interview clips, audio only) · Jeff · F13
- ~~A clear-sounding wrong transcript can be spoken without asking~~ fixed: auto-speak is now opt-in, off by default (D-042) · Jeff · F04
- ~~Gemini key out of prepaid credits (402) on 2026-12-08~~ topped up: live evals ran on 2026-12-09. Check credit the night before finals (DEMO-CHECKLIST) · Jeff · F04
- Render: `render.yaml` is ready, but no live deploy has been confirmed · Jeff · F15
