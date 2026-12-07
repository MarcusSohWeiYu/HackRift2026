# STATUS: Voca feature board (Kanban)

**How it works:**
- Work is split into **features (cards)**, not roles. Anyone can pick any card in **To do** whose dependencies are done.
- **Claim a card:** move its ID to **In progress**, add `@yourname` + branch, then commit and push this file *before* coding, so nobody doubles up.
- **WIP limit: 2 cards per person.** Finish or unclaim before taking more.
- **Done:** all acceptance criteria are met, the code is merged to `main`, the card is moved to **Done**, and a WORKLOG entry is added. All in the same commit.
- Edit only **your own** board lines and cards. If you need to change another card's files, ask the claimer (or note it in WORKLOG).
- **Shared contract:** `src/lib/types.ts` (from F00). Any change gets a **⚠ BREAKING** note in WORKLOG.

---

## 🗂 Board
| ⬜ To do | 🟡 In progress | 👀 Review / testing | ✅ Done |
| --- | --- | --- | --- |
| F01 Live glasses view · Marcus | | F04 AI interpreter · Jeff (needs real key) | F00 Scaffold + contract · Jeff |
| F02 Voice capture · Marcus | | F07 Speak out · Jeff (ElevenLabs needs key) | F05 AI decision panel · Jeff |
| F03 Pointing detection · Marcus | | | F06 Confirm flow · Jeff |
| F08 Nod / shake · Marcus (IMU detector and camera-motion version done in `src/lib/gesture/`, D-024) | | | F09 Personal memory · Jeff |
| | F10 Glasses hookup + calibration · Marcus · F10-glasses-hookup (camera unreachable → phone camera, D-025; glasses mic works; calibration left) | | Glasses simulator `/glasses` · Jeff |
| F11 Upload backup · Marcus | | | |
| F12 Eval harness + chart · Dom | | | |
| F13 Eval dataset · Dom leads, all record | | | |
| F14 UI polish · Jeff | | | |
| F15 Demo kit · Dom | | | |
| F16 Pitch evidence + submission · Dom | | | |

*Names are the planned owner. When you start a card, move it to In progress and add your branch: `F03 Pointing detection · Marcus · F03-pointing`*

---

## 👥 Team split
| Person | Focus | Cards (in order) |
| --- | --- | --- |
| **Marcus** | 👓 **Glasses integration**: everything that comes from the glasses | F10 Glasses hookup (start Day 2 AM) → F01 Live glasses view → F02 Voice capture (glasses mic) → F03 Pointing → F08 Nod/shake + calibration → F11 Upload backup |
| **Jeff** | 🖥 **Dashboard, front end + back end** | F00 Scaffold + contract → F05 AI decision panel → F06 Confirm flow → F07 Speak out → F04 AI interpreter → F09 Personal memory → F14 UI polish · integration lead |
| **Dom** | 🎤 **Demo & pitch**: flow, hook, impressing the judges | F15 Demo kit (script, hook, props, rehearsal, backup video) → F16 Pitch evidence (interviews, slides, submission) → F13 Eval dataset (lead) → F12 Eval chart · also writes `data/lexicon.json` + `data/profile.json` content for F04/F09 |
| **All** | | Record 10+ eval cases each (F13), rehearse together |

**Load balancing:**
- **Jeff has the most cards.** If he falls behind, F04 (AI interpreter) or F09 (memory) moves to whoever is free. Marcus is the likely backup once the glasses are working.
- **Dom's cards don't block anyone,** so he can pick up F12 (eval script, built with Claude) and help test the dashboard.
- **Hand-offs:** Marcus delivers hooks (`useCapture`, `useAudioRecorder`, `usePointing`, `useHeadMotion`). Jeff wires them into `page.tsx`. Dom turns the eval results + interviews into the pitch.

**Milestones:**
- **Day 2, first hour:** F00 merged. Everyone else starts with mocks.
- **Day 2, ~6pm (Integration 1):** F01–F07 joined end to end with Yes/No buttons.
- **Day 3, ~6pm (Integration 2 + feature freeze):** F08–F12 in. Bug fixes only after this.
- **Day 3 evening:** full rehearsal. **Day 4, 10:30am:** submit.

---

## 🃏 Feature cards

### F00 · Scaffold + contract ⭐ do first
- **What:** Next.js (App Router) + TS + Tailwind + shadcn/ui; folder layout per SPEC §9.2; `.env.example`; `src/lib/types.ts` (draft below); empty 5-panel page.
- **Done when:**
  - `npm run dev` shows the 5 empty panels
  - `types.ts` is merged
  - the hook signatures below are agreed by all 3
- **Files:** project root, `src/lib/types.ts`, `src/app/page.tsx` (skeleton)
- **Depends on:** nothing
- **Spec:** §8, §9.1–9.2

### F01 · Live glasses view (Panel ①)
- **What:** `CaptureSource` interface + `WebcamSource` with a camera device picker; `useCapture` hook; Panel ① shows the live feed; `grabFrame()` returns a JPEG.
- **Done when:**
  - you can pick a camera, see it live in Panel ①
  - `grabFrame()` returns base64 ≤ 1024px
- **Files:** `src/lib/capture/*`, `src/hooks/useCapture.ts`, `src/components/LiveViewPanel.tsx`
- **Depends on:** F00
- **Spec:** §6.1, §8

### F02 · Voice capture (Panel ②)
- **What:** `useAudioRecorder` (MediaRecorder, mic picker, stops on silence or after 6s); live waveform; Panel ② shows the waveform + `transcript_guess`.
- **Done when:**
  - recording starts and stops, returns base64 audio + MIME type
  - the waveform animates while speaking
- **Files:** `src/lib/audio/*`, `src/hooks/useAudioRecorder.ts`, `src/components/HeardPanel.tsx`
- **Depends on:** F00
- **Spec:** §6.2, §8

### F03 · Pointing detection
- **What:** MediaPipe HandLandmarker → fingertip → target point → annotated frame (red dot + arrow); overlay shown on Panel ①; `usePointing` hook.
- **Done when:**
  - pointing at a menu item marks the right spot in ≥ 8 of 10 tries
  - with no hand, returns `pointing: false`
- **Files:** `src/lib/vision/pointing.ts`, `src/hooks/usePointing.ts`
- **Depends on:** F01
- **Spec:** §9.3

### F04 · AI interpreter
- **What:** `POST /api/interpret` → Gemini (image + audio + profile + history + lexicon) → `InterpretResult` JSON; prompt v1; `data/lexicon.json`; retry + timeout.
- **Done when:**
  - a script sending a sample image + audio gets valid JSON with 3 candidates in ≤ 6s
  - bad JSON triggers a retry
- **Files:** `src/app/api/interpret/*`, `src/lib/ai/*`, `data/lexicon.json`
- **Depends on:** F00 (works with sample files; doesn't need F01–F03)
- **Spec:** §9.4, §10

### F05 · AI decision panel (Panel ③)
- **What:** shows Sees / Hears / Profile hint + 3 candidates with confidence bars (shadcn Progress) + urgency badge.
- **Done when:** it renders correctly from a mock `InterpretResult`, and then from the real API.
- **Files:** `src/components/DecisionPanel.tsx`
- **Depends on:** F00
- **Spec:** §8

### F06 · Confirm flow + pipeline (Panel ④)
- **What:**
  - state machine `idle → capturing → analysing → confirming → speaking → idle/error`
  - Spacebar / Speak button triggers capture → pointing → API
  - Panel ④ shows one candidate at a time with Yes/No buttons; No moves to the next; after 3 No's, show "Try again"
  - pipeline stepper
- **Done when:** the full loop works end to end with buttons (with mocks if others aren't ready).
- **Files:** `src/lib/state.ts`, `src/components/ConfirmPanel.tsx`, `src/components/PipelineStepper.tsx`, wiring in `src/app/page.tsx`
- **Depends on:** F00 (wires in F01–F05 when ready)
- **Spec:** §5, §7, §8

### F07 · Speak out (Panel ⑤)
- **What:**
  - `speak(text, lang)` using `speechSynthesis` (English / 中文 voices)
  - Panel ⑤ shows the confirmed sentence in ≥ 64px text
  - EN / 中文 output toggle
- **Done when:** confirming a sentence speaks it aloud and shows it huge.
- **Files:** `src/lib/tts/*`, `src/components/SpokenPanel.tsx`
- **Depends on:** F00
- **Spec:** §6.2, §8

### F08 · Nod / shake from camera motion
- **What:**
  - `headMotion.ts`: global frame shift → `Motion` + nod/shake gestures (debounce, rolling window)
  - `useHeadMotion` hook
  - live direction arrow on Panel ①
  - in Panel ④, nod = Yes and shake = No
- **Done when:**
  - on the glasses (or a webcam you move by hand), nod and shake are detected in ≥ 8 of 10 tries
  - there are no false triggers when holding still
- **Files:** `src/lib/vision/headMotion.ts`, `src/hooks/useHeadMotion.ts`, `src/config.ts`
- **Depends on:** F01 (F06 to wire into confirm)
- **Spec:** §6.3

### F09 · Personal memory
- **What:**
  - `Store` interface + `JsonFileStore` (atomic writes)
  - `data/profile.json` (Mr Lim)
  - `GET /api/profile`, `GET/POST /api/history`
  - `npm run reset-history`
  - the profile + last 20 history items are fed into F04's prompt
- **Done when:**
  - confirmed sentences are appended to `history.json`
  - the prompt includes the profile + history
- **Files:** `src/lib/store/*`, `src/app/api/history/*`, `src/app/api/profile/*`, `data/profile.json`, scripts
- **Depends on:** F00
- **Spec:** §9.5

### F10 · Glasses hookup + calibration
- **What:**
  - identify the glasses and get their feed into the browser (UVC webcam / OBS virtual cam / `StreamUrlSource`)
  - check whether the glasses mic shows up as an input
  - calibrate the motion sign + thresholds into `config.ts`
- **Done when:**
  - Panel ① shows the glasses feed live
  - calibration values are committed
- **Files:** `src/lib/capture/StreamUrlSource.ts` (if needed), `src/config.ts`, a notes section in WORKLOG
- **Depends on:** F01 · **Start investigating on Day 2. It's the biggest unknown.**
- **Spec:** §6.1, §17

### F11 · Upload backup
- **What:** `UploadSource`: pick an image + audio (or an eval case) and run the full pipeline without a camera.
- **Done when:** a full demo run works with no camera connected.
- **Files:** `src/lib/capture/UploadSource.ts`, a small UI in the settings popover
- **Depends on:** F01, F06
- **Spec:** §6.1, §9.8

### F12 · Eval harness + chart
- **What:**
  - `npm run eval` runs every case in 4 conditions (audio only / image only / image + audio / + profile)
  - Top-1 and Top-3 accuracy, latency
  - writes `eval/results.json` + a chart image for the slides
- **Done when:** the chart is produced from at least 30 cases.
- **Files:** `eval/*`
- **Depends on:** F04, F13
- **Spec:** §12.1

### F13 · Eval dataset (everyone)
- **What:** 30+ cases in `eval/cases/<id>/` (image with pointing hand, aphasia-style audio, `expected.json`). **Each person records 10+.**
- **Done when:** at least 30 cases are committed.
- **Depends on:** nothing (start Day 2 evening)
- **Spec:** §12.1

### F14 · UI polish
- **What:**
  - large high-contrast styling
  - panel animations on state change
  - urgency styling
  - settings popover (camera, mic, language)
  - error and instruction states
- **Done when:** the dashboard is readable from 3m on a projector, and every error state is handled.
- **Depends on:** F05–F07
- **Spec:** §8, §9.8

### F15 · Demo kit
- **What:**
  - printed hawker drinks menu + props
  - speaker setup
  - `npm run build && npm start` run checklist
  - rehearse the script
  - record the **backup demo video**
- **Done when:** a full rehearsal and the backup video are done.
- **Spec:** §11

### F16 · Pitch evidence + submission
- **What:**
  - interviews (2–3 quotes)
  - slides with the eval chart
  - submission write-up
  - submit by 10:30am Day 4
- **Depends on:** F12
- **Spec:** §1.2, §11, §12, §15

---

## 📜 Contract (from F00): agree before coding
```ts
// src/lib/types.ts
export type Candidate = { text: string; text_zh: string; icon: string; confidence: number };
export type Urgency = "none" | "discomfort" | "help";
export type InterpretResult = {
  transcript_guess: string; detected_object: string; profile_hint: string;
  candidates: Candidate[]; urgency: Urgency; reasoning_short: string;
};
export type InterpretRequest = {
  image: string; pointing: boolean; audio: string; audioMime: string;
  outputLanguage: "en" | "zh"; localTime: string;
};
export type HistoryEntry = { text: string; language: "en" | "zh"; urgency: Urgency;
  candidateRank: number; attempts: number; createdAt: string };
export type Profile = { name: string; outputLanguage: "en" | "zh"; inputLanguages: string[];
  usualOrders: string[]; commonNeeds: string[]; knownSubstitutions: Record<string,string>; notes: string };
export type PipelineState = "idle" | "capturing" | "analysing" | "confirming" | "speaking" | "error";
export type Motion = { dx: number; dy: number; direction: "up"|"down"|"left"|"right"|"still" };
export type Gesture = "nod" | "shake";

// Hooks
// useCapture(): { videoRef, devices, selectDevice(id), grabFrame(): Promise<string /*jpeg b64*/> }
// useAudioRecorder(): { start(): void, stop(): Promise<{audio: string, mime: string}>, level: number[] }
// usePointing(): { annotate(frameB64): Promise<{ image: string, pointing: boolean, point?: {x:number,y:number} }> }
// useHeadMotion(videoRef, { enabled }): { motion: Motion, onGesture(cb: (g: Gesture) => void) }
// speak(text: string, lang: "en" | "zh"): Promise<void>
```

## 🐞 Known issues
_(issue · who found it · card ID)_
