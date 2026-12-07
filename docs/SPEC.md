# Voca: Project Spec (HackRift 2026)

> **Name:** Voca (from "voice" / "vocal"): giving stroke survivors with speech impairment their voice back.
> **One line:** AI smart glasses that help stroke survivors with aphasia speak. Voca combines what they **point at** with the **broken words** they manage to say, works out the sentence they mean, checks it with them through a **nod**, and then **speaks it aloud**.
> **This file is the source of truth for the build.** Progress is tracked in `docs/STATUS.md`. Decisions are in `docs/DECISIONS.md`.

---

## 0. Hackathon context

- **Event:** HackRift 2026 (SIT, SITech Developers Club).
- **Deadline:** submission due **Day 4, 11am**. The top 12 pitch on Day 5.
- **Problem statement:** *How might we harness AI to make the world more sustainable, inclusive, safe, and resilient by building practical solutions to real-world challenges?* Our fit: **Inclusive** and **Community**.
- **Rubric:**
  - Problem & Impact 25%
  - Prototype & Technical Execution 25%
  - Solution & Innovation 20%
  - Feasibility & Future Potential 15%
  - Demo & Pitch 15%
- **Hard requirements:**
  - meaningful AI functionality
  - evidence of potential impact (testing, feedback or simulation)
- **Build goal:** a **reliable live demo on localhost**. Product polish beyond the demo is out of scope.

---

## 1. The problem

### 1.1 Problem statement
Many stroke survivors in Singapore are left with **aphasia**. Their intelligence is intact, but the words come out fragmented or wrong ("telephone... oolong... tea"). They know exactly what they want, but everyday moments like ordering at a hawker stall or asking for water become frustrating and isolating, and someone else often has to speak for them.

### 1.2 Evidence (cite in the pitch)
- **Scale:** More than **8,000** adults in Singapore had a stroke in 2018. About **1 in 3** survivors were diagnosed with aphasia (Singapore Stroke Registry 2018, cited by TTSH).
- **Intelligence is intact:** aphasia affects communication, not IQ (SingHealth / HealthXchange).
- **Dysarthria** (slurred speech from weak muscles) affects up to **42%** of stroke survivors (JMIR Formative Research, 2026).
- **Our scenario is documented:** TTSH describes a patient pointing at coffee on a menu while saying *"Telephone ... oolong ... tea!"*
- **Pictures help:** people with aphasia often process images more easily. MOH's Stroke Services Improvement team released a **pictorial communication booklet** in Oct 2025.
- **Communication partners matter:** family and caregivers play a crucial role in helping people with aphasia communicate (NNI / SingHealth).

### 1.3 Why existing options fall short
| Existing option | Limitation |
| --- | --- |
| Paper picture boards / pictorial booklet | Fixed vocabulary, slow, can't build a sentence, doesn't speak |
| AAC apps (e.g. GusAI Speech) | Grid- or phrase-based; don't use what the person is **pointing at**; not localised to Singapore vocabulary |
| Standard speech-to-text / Siri | Fails on unclear or aphasic speech |
| ChatGPT / Gemini live camera mode | Not built for aphasia; no confirmation step; no personal profile; not hands-free; doesn't speak **on behalf of** the user |
| Research wearables (Revoice choker, Neural Drive BCI) | Specialised hardware or clinical stage; not built around pointing + speech |

### 1.4 Our insight
People with aphasia already communicate with **two partial signals at once**: they **point** and they say **fragments**. Neither is enough alone, but **together they're often enough** to work out what's meant. A multimodal AI can combine both signals with the person's habits.

---

## 2. Target users

### 2.0 Why we built this
Dom's girlfriend's grandfather had a stroke some years ago. He now uses a wheelchair and is physically weak. He still tries to speak, but it comes out mumbled and hard to understand. He can still **point**, for example at a menu. Pointing tells us *what* he means; his mumbled words tell us *what he wants about it*. Voca combines the two (plus what the camera sees and his profile), turns them into a clear sentence, and the phone says it for him once he confirms.

What this means for the product:
- **Hands-free:** he can't comfortably hold up a phone or tablet, so the camera sits on his glasses.
- **Seated view:** the camera sees the world from wheelchair height, often looking up at a counter or menu.
- **Speech is a weak signal:** expect mumbled, slurred speech (dysarthria), not just wrong words. Pointing and context carry more of the weight.
- **Low effort to confirm:** a small nod or one tap, not a long interaction.

### 2.1 Primary user: a stroke survivor with aphasia
**Persona: Mr Lim, 68** (based on the person above)
- Retired. Had a stroke and now has expressive aphasia with dysarthria: his speech is mumbled and slurred.
- Uses a wheelchair and is physically weak, but can still point, nod and shake his head.
- Understands most of what's said to him.
- Uses Singlish and Mandarin, plus Hokkien food terms. Says fragments like "teh... peng... siew..."
- Wants independence: to order his own kopi without his family speaking for him.

**Who it suits:**
- **Best fit:** mild-to-moderate expressive aphasia, where comprehension is mostly intact.
- **Less suitable:** severe receptive aphasia. List it as a limitation.

### 2.2 Secondary: caregiver / family (pitch only)
They set up the person's profile (usual orders, common needs, words he substitutes). For the MVP, this is a JSON file.

### 2.3 Listener
The stall owner or nurse who hears the clear spoken sentence. They don't need to do anything.

---

## 3. Use cases

- **Demo scenario: hawker drinks menu.** Mr Lim points at "Teh Peng" and says *"teh... ah... peng... siew..."*. Voca proposes **"One teh peng, less sweet, please."** He nods, and it's spoken aloud.
- **Daily needs** (works the same way; no separate mode): he points at a water bottle and says *"wa... wa... cup."* Voca proposes **"Can I have some water, please?"**
- **Discomfort:** he points at his knee and says *"pain... pain."* Voca proposes **"My knee hurts."** The output gets an urgency flag. Voca never diagnoses.

> There are **no modes**. A single prompt covers both hawker vocabulary and daily needs (§10).

---

## 4. Product principles (non-negotiable)

1. **The user confirms before anything is spoken.** No yes, no speech.
2. **Dignity:** first-person sentences ("I want..."), so the user speaks for themselves.
3. **Rejecting is cheap:** shake to see the next option. After 3 rejections, show "Try again."
4. **Large, simple, visual UI.**
5. **No medical diagnosis.**
6. **Privacy:** full images aren't stored. Only text history is saved.

---

## 5. MVP scope

### Must have
1. **Glasses feed:** the live video from the smart glasses appears in the web app (§6.1).
2. **Capture trigger:** press **Spacebar** or click **Speak**. *Stretch:* auto-trigger when a pointing hand is held still for 1s. On trigger, the app grabs one frame and records audio (up to 6s, or until silence).
3. **Pointing detection:** the fingertip is detected and the target marked on the frame.
4. **AI interpretation (Gemini):** sends the annotated frame, the audio, the profile and recent history. Gets back **3 ranked candidate sentences** with confidence, as JSON.
5. **Nod confirmation from glasses camera motion** (§6.3):
   - camera tilts down then up = **nod = yes**
   - camera swings left and right = **shake = no**, which moves to the next candidate
   - on-screen Yes/No buttons as a fallback
6. **Speak out:** text-to-speech of the confirmed sentence.
7. **Live Demo Dashboard:** the 5 panels in §8. This **is** the app.
8. **Personalisation:** `profile.json` plus history of confirmed sentences (`history.json`), both included in the prompt.

### Won't have
- Login / auth / sessions
- Hawker vs Home modes
- Profile editor UI (edit the JSON file instead)
- Caregiver log UI
- Metrics panel, replay, comparison view
- Real eye tracking
- Voice cloning
- Offline AI

---

## 6. Hardware

### 6.1 Camera: smart glasses
- The glasses model is **still to be confirmed**. Build against a **`CaptureSource` interface**, so the source can be swapped:
  - `WebcamSource` (**build first**): `getUserMedia` with a selectable `deviceId`. Works for glasses that show up as a USB/UVC webcam or virtual camera (e.g. through OBS), or for a laptop webcam while developing.
  - `StreamUrlSource`: glasses that stream over WiFi (MJPEG/HTTP URL). Draw the stream into a `<canvas>`. Proxy it through a Next.js route if CORS blocks it.
  - `UploadSource` (**demo backup, must work**): pick an image and an audio file, or use the files in `/eval/cases`.
- Add a camera dropdown on the dashboard to pick the source and device.

### 6.2 Microphone and speaker
- **Mic:** a selectable audio input device (the glasses mic if it shows up as an input; otherwise a laptop or USB mic). Record with `MediaRecorder`.
- **Speaker:** the demo laptop's speaker, or a Bluetooth speaker paired to the laptop, at full volume.

### 6.3 Nod / shake detection from glasses camera motion
The glasses camera moves with the head, so a head gesture shifts the whole camera view.

| Gesture | Camera movement | Image shift | Meaning |
| --- | --- | --- | --- |
| **Nod** | tilts **down**, then back **up** | scene moves **up**, then **down** | ✅ YES |
| **Shake** | swings **left ↔ right**, at least twice | scene moves **right ↔ left**, alternating | ❌ NO → next candidate |
| Still | almost no motion | ~0 shift | waiting |

**Algorithm (`src/lib/vision/headMotion.ts`), runs in the browser:**
1. Sample frames at **≥ 10 fps**. Downscale each to ~160×120 grayscale.
2. Estimate the global shift **(dx, dy)** between consecutive frames. Either:
   - **(a)** phase correlation or block matching (simple, fast), or
   - **(b)** OpenCV.js optical flow (`goodFeaturesToTrack` + `calcOpticalFlowPyrLK`), taking the median vector.
3. Smooth over 3 frames. Keep a **1.5s rolling window** of cumulative motion.
4. Classify:
   - **Nod:** cumulative dy passes `T_v`, then returns toward 0 within ~1.2s, with |dx| < 0.5×|dy|.
   - **Shake:** dx changes direction **at least twice**, each swing past `T_h`, within ~1.5s, with small dy.
   - `T_v` and `T_h` start at ~8% of frame height/width. **Tune them with the real glasses.**
5. **Debounce:** ignore motion for 0.6s after a new candidate appears. Lock for 1s after a gesture.
6. Only listen during the **confirmation step**.
7. **Calibrate the sign once** with the real glasses (nod, then check the sign of dy). Store it in `src/config.ts`.
8. If the glasses expose a readable gyroscope/IMU, prefer it.

Expose `onMotion({dx, dy, direction})` for the dashboard arrow and `onGesture("nod" | "shake")`.

---

## 7. User flow (single page, localhost)

```
Dashboard open, glasses feed live
   │  user points at item + Spacebar / Speak button
   ▼
Capture: grab frame + record audio (≤6s / stop on silence)
   ▼
Pointing: MediaPipe HandLandmarker → fingertip → annotated frame
   ▼
POST /api/interpret (annotated frame, audio) → server adds profile + history → Gemini → JSON
   ▼
Confirm: show candidate #1, watch head motion
   nod → SPEAK      shake → next candidate      3× no → "Try again"
   ▼
Speak: TTS + huge text
   ▼
POST /api/history → append to data/history.json → back to idle
```

**State machine** (`src/lib/state.ts`):
`idle → capturing → analysing → confirming → speaking → idle`, plus `error`.

---

## 8. Live Demo Dashboard (FINAL: 5 panels)

Single page at `/`, screen-shared during the demo. 16:9, readable from the back of a room.

```
┌──────────────────────────────┬───────────────────────────────┐
│ ① LIVE GLASSES VIEW          │ ② WHAT WE HEARD               │
│  live feed + red fingertip   │  waveform + rough transcript  │
│  dot + arrow on target       │  "teh... ah... peng... siew"  │
│  + head-motion arrow (↑↓←→)  │                               │
├──────────────────────────────┼───────────────────────────────┤
│ ④ CONFIRMATION (NOD)         │ ③ HOW THE AI DECIDED          │
│  "One teh peng, less sweet,  │  🖼 sees: "Teh Peng (menu)"    │
│   please."                   │  🎤 hears: "teh..peng..siew"   │
│  ↓↑ → ✅ YES   ↔ → ❌ NO      │  👤 profile: usually less sweet│
│                              │  → 3 candidates + conf. bars  │
├──────────────────────────────┴───────────────────────────────┤
│ ⑤ 🔊 SPOKEN SENTENCE (huge text)                              │
└──────────────────────────────────────────────────────────────┘
```

1. **Live glasses view:** the feed, a fingertip dot and arrow on the target, and a live **head-motion arrow** with a short motion trace.
2. **What we heard:** the audio waveform and the rough transcript (`transcript_guess`).
3. **How the AI decided:**
   - **Sees** (`detected_object`), **Hears** (`transcript_guess`), **Profile hint** (`profile_hint`)
   - **3 candidates with confidence bars** (shadcn `Progress`)
   - an urgency badge if flagged
4. **Confirmation:**
   - the current candidate in large text, with its position (e.g. 1/3)
   - status: "Waiting for nod...", then ✅ YES or ❌ NO, then the next candidate
   - fallback Yes/No buttons
5. **Spoken sentence:** the confirmed sentence in **≥ 64px** text, shown as it's spoken.

**Also on the page:**
- A pipeline stepper: `Point → Capture → Hear → Understand → Confirm → Speak`
- A small settings popover: camera source and device, mic device, output language (EN / 中文)

**UI:** **shadcn/ui** (Card, Badge, Progress, Button, Select, Popover) + Tailwind. High contrast, text ≥ 28px except labels. Panels animate in as each state is reached.

---

## 9. Technical architecture

### 9.1 Stack
| Layer | Choice |
| --- | --- |
| App | **Next.js (App Router) + React + TypeScript** |
| UI | **shadcn/ui + Tailwind CSS** |
| Pointing | `@mediapipe/tasks-vision` HandLandmarker (in the browser) |
| Head motion | custom phase correlation / block matching, or OpenCV.js optical flow (in the browser) |
| AI | **Google Gemini API**: a current multimodal "flash"-tier model that takes **image + audio** in one request and returns JSON (check the latest model name in Google AI Studio). Called **server-side only** from an API route. Key in `.env.local` as `GEMINI_API_KEY`. |
| TTS | Browser `speechSynthesis` (`en-SG`/`en-GB`, `zh-CN`). Upgrade later: Gemini or Google Cloud TTS |
| Storage | **Local JSON files** in `/data` through a `Store` interface (§9.5) |
| Run | **localhost** (`npm run build && npm start` for the demo). Browsers treat localhost as secure, so camera and mic work without HTTPS. |
| Hosting (optional, later) | Vercel. See §9.6 for the storage caveat. |

### 9.2 Repo structure
```
/CLAUDE.md                      # Existing team file + merged Voca rules (read first)
/docs
  SPEC.md                       # This file: what we're building
  STATUS.md                     # Task board: todo / in progress / done, owners
  DECISIONS.md                  # Decision log (why we chose X)
  WORKLOG.md                    # Append-only session handoff notes
/data
  profile.json                  # Mr Lim's profile (edited by hand)
  history.json                  # Confirmed sentences (appended by the app)
  lexicon.json                  # Hawker + daily-needs vocabulary
/eval
  /cases/<id>/image.jpg, audio.webm, expected.json
  run-eval.ts                   # Accuracy script (npm run eval)
/src
  /app
    page.tsx                    # The dashboard (single page)
    /api/interpret/route.ts     # Gemini call
    /api/history/route.ts       # GET recent / POST append
    /api/profile/route.ts       # GET profile
    /dev/sensors/page.tsx       # C's test page (camera, audio, pointing, motion)
  /components
    /ui/*                       # shadcn components
    LiveViewPanel.tsx           # ①
    HeardPanel.tsx              # ②
    DecisionPanel.tsx           # ③
    ConfirmPanel.tsx            # ④
    SpokenPanel.tsx             # ⑤
    PipelineStepper.tsx
    SettingsPopover.tsx
  /hooks                        # useCapture, useAudioRecorder, usePointing, useHeadMotion (C)
  /lib
    /capture/CaptureSource.ts   # interface + WebcamSource, StreamUrlSource, UploadSource
    /vision/pointing.ts         # HandLandmarker → fingertip → annotated frame
    /vision/headMotion.ts       # Camera motion → nod/shake
    /audio/recorder.ts          # MediaRecorder + silence stop + waveform data
    /ai/gemini.ts               # Request builder + schema (server only)
    /ai/prompt.ts               # System prompt + lexicon + profile + history
    /tts/speak.ts               # speechSynthesis wrapper
    /store/Store.ts             # Storage interface + JsonFileStore
    state.ts                    # Pipeline state machine (useReducer)
    types.ts                    # Shared types (single source of truth for shapes)
  config.ts                     # Thresholds, motion sign, timeouts
```

### 9.3 Pointing detection (`src/lib/vision/pointing.ts`)
- Run HandLandmarker on the captured frame.
- Use **index fingertip (landmark 8)** and the direction from **landmark 5 to 8**. The target point is the tip plus 0.15 × frame width along that direction (configurable).
- Output:
  - `annotatedFrame` (JPEG base64, red dot + arrow)
  - `point {x, y}` (normalised)
  - `pointing: boolean`
- No hand found: send the plain frame with `pointing: false`.

### 9.4 API

**`POST /api/interpret`**

Request:
```json
{
  "image": "<base64 jpeg, annotated>",
  "pointing": true,
  "audio": "<base64>",
  "audioMime": "audio/webm",
  "outputLanguage": "en",
  "localTime": "2026-12-09T15:10:00+08:00"
}
```

The server loads `profile.json` and the last 20 items of `history.json`, builds the prompt (§10), and calls Gemini with `responseMimeType: "application/json"` and the schema below.

Response (`InterpretResult` in `types.ts`):
```json
{
  "transcript_guess": "teh ... peng ... siew",
  "detected_object": "Menu item 'Teh Peng' on the drinks board",
  "profile_hint": "Usually orders teh peng siew dai",
  "candidates": [
    { "text": "One teh peng, less sweet, please.", "text_zh": "一杯冰奶茶，少糖，谢谢。", "icon": "🧋", "confidence": 0.82 },
    { "text": "One teh peng, please.", "text_zh": "一杯冰奶茶，谢谢。", "icon": "🧋", "confidence": 0.11 },
    { "text": "One teh O peng, please.", "text_zh": "一杯冰红茶，谢谢。", "icon": "🍹", "confidence": 0.04 }
  ],
  "urgency": "none",
  "reasoning_short": "Pointing at Teh Peng; 'siew' likely 'siew dai'; profile prior."
}
```
`urgency` is one of `"none" | "discomfort" | "help"`.

**`GET /api/history?limit=20`** and **`POST /api/history`** with `{ text, language, urgency, candidateRank, attempts }`.

**`GET /api/profile`**

### 9.5 Storage (local JSON)
- `Store` interface: `getProfile()`, `getHistory(limit)`, `appendHistory(entry)`.
- `JsonFileStore` reads and writes `/data/*.json` using `fs/promises`. Write atomically: write to a temp file, then rename.
- Commit `profile.json` and `lexicon.json`. Commit `history.json` as an empty array, and **don't commit demo-run history** (reset it before demos with `npm run reset-history`).

`profile.json` example:
```json
{
  "name": "Mr Lim",
  "outputLanguage": "en",
  "inputLanguages": ["en", "zh", "nan"],
  "usualOrders": ["teh peng siew dai", "kopi O kosong"],
  "commonNeeds": ["water", "toilet", "TV remote", "knee pain"],
  "knownSubstitutions": { "telephone": "teh", "red": "hot" },
  "notes": "Right hand weak; points with left hand."
}
```

### 9.6 Hosting note (only if we deploy)
- **The demo runs on localhost.** No hosting is needed to demo or test.
- On Vercel, the filesystem is **read-only/temporary**. JSON files and a SQLite file **won't persist** between requests or deploys.
- If we deploy, add a second `Store` implementation backed by **Vercel Blob/KV** or **Turso** (hosted SQLite). The rest of the app stays the same.

### 9.7 Performance targets
- Trigger to first candidate shown: **≤ 4s** target, ≤ 6s acceptable.
- Gesture to reaction: ≤ 0.5s.
- Image ≤ 1024px on the long edge, JPEG quality 0.7. Audio ≤ 6s.

### 9.8 Error handling
- Gemini > 10s or bad JSON: retry once, then "Sorry, try again."
- No audio: interpret from the image and context alone, and show "No speech detected."
- Camera or mic denied: show an instructions panel.
- **UploadSource must always work**, as the live-demo backup.

---

## 10. Prompt (`src/lib/ai/prompt.ts`)

### 10.1 System prompt (draft)
```
You are an assistive communication interpreter for a stroke survivor with aphasia in Singapore.
They understand well but struggle to produce words. Their speech may contain:
- fragments or single syllables ("teh... peng")
- similar-sounding wrong words or related-meaning wrong words (e.g. "telephone" for "teh", "cup" for "water")
- mixed English, Singlish, Mandarin and Hokkien terms
- slurred pronunciation

Inputs:
1. An image from their smart glasses. A red dot/arrow marks where they point (if pointing=true).
2. An audio clip of what they managed to say.
3. Their profile (usual orders, common needs, known word substitutions).
4. Their recently confirmed sentences.
5. Local time.
6. Vocabulary: Singapore hawker drinks/food terms and common daily needs.

Task: infer what they most likely want to SAY by combining all signals. The pointed object and the
audio must be weighed together; neither alone is reliable. Use the profile as a prior, but current
evidence wins.

Return up to 3 candidate sentences ranked by likelihood:
- first person, short, polite, natural Singapore English (e.g. "One kopi O kosong, please.")
- a Simplified Chinese version in text_zh
- one emoji icon
- confidence values summing to ≤ 1
Also return transcript_guess, detected_object, and profile_hint (one short line on how the profile
influenced you, or "none").
If they signal pain, distress or needing help, set urgency. Never diagnose or give medical advice.
Return ONLY JSON matching the schema.
```

### 10.2 Vocabulary (`data/lexicon.json`), always included

**Hawker terms:**

| Term | Meaning |
| --- | --- |
| Kopi | Coffee with condensed milk |
| Kopi O | Black coffee with sugar |
| Kopi C | Coffee with evaporated milk and sugar |
| Teh | Tea with condensed milk |
| Teh O | Black tea with sugar |
| Teh C | Tea with evaporated milk and sugar |
| Peng | Iced |
| Siew dai | Less sweet |
| Kosong | No sugar |
| Gah dai | More sweet |
| Gao | Strong |
| Po | Weak |
| Teh tarik | Pulled milk tea |
| Milo dinosaur | Iced Milo topped with Milo powder |
| Da bao / ta pau | Takeaway |
| Common foods | Chicken rice, char kway teow, laksa, wonton mee, nasi lemak, kaya toast, half-boiled eggs |

**Daily needs:** water, hungry, toilet, pain (where), cold/hot, fan/aircon, TV/remote, phone/call someone, medicine, tired/sleep, go out, help.

*Have a teammate who orders kopi regularly verify these terms.*

---

## 11. Demo script (Day 5, about 2 minutes)

**Setup:** wearer in smart glasses at a printed hawker drinks menu. A laptop runs `localhost`, screen-shares the dashboard, and plays the voice through a speaker.

1. **Hook (20s):**
   - "1 in 3 stroke survivors in Singapore lose their words, but not their minds."
   - Play audio: "telephone... oolong... tea."
2. **Problem (20s):** Mr Lim can't order his own kopi, so his daughter speaks for him.
3. **Live demo (60s):**
   - The wearer points at "Teh Peng" and says "teh... peng... siew..."
   - On the dashboard: the live view marks the target, the heard panel shows fragments, the AI panel shows its reasoning and confidence bars.
   - The wearer **nods**, and Voca says **"One teh peng, less sweet, please."**
   - Second run: the wearer **shakes** at the first option, then nods at the second.
   - Third run: points at the knee and says "pain." The urgency badge shows.
4. **Evidence (15s):** the eval chart from §12: image + audio vs audio only.
5. **Close (5s):** "Voca gives them their voice. They still choose the words."

**Backup:** a pre-recorded demo video, plus UploadSource with the eval files.

---

## 12. Impact evidence (required)

### 12.1 Simulation test (`npm run eval`)
- **30+ cases** in `/eval/cases`. Each case has:
  - an image with a pointing hand (menu items and daily objects)
  - aphasia-style audio (fragments, substitutions, slurring), recorded by teammates following real examples from the literature
  - `expected.json`
- **Conditions:**
  - audio only
  - image + pointing only
  - **image + pointing + audio**
  - full input + profile
- **Metrics:**
  - Top-1 and Top-3 accuracy
  - average latency
  - average tries before a yes
- **Output:** `eval/results.json` + a chart for the pitch.

### 12.2 Human feedback
- Talk to at least one of: a speech therapist, a stroke survivor or caregiver, or Stroke Support Station (S3) / SNSA. Get 2–3 quotes.
- Role-play usability test with 5 classmates: time to communicate an order, with and without Voca.

---

## 13. How we split the work (feature Kanban, 3 people)

Work is split into **feature cards F00–F16** on the Kanban board in `docs/STATUS.md`. Anyone can claim any card whose dependencies are done (max 2 per person). Each card lists what to build, how we know it's done, which files it touches, and the relevant spec sections.

**Team split:**

| Person | Focus | Cards |
| --- | --- | --- |
| **Marcus** | 👓 Glasses integration | F10 → F01 → F02 → F03 → F08 → F11 |
| **Jeff** | 🖥 Dashboard front end + back end | F00 → F05 → F06 → F07 → F04 → F09 → F14 · integration lead |
| **Dom** | 🎤 Demo & pitch | F15 → F16 → F13 (lead) → F12 · lexicon/profile content |
| **All** | | F13 recordings, rehearsal |

If Jeff falls behind, F04 or F09 moves to whoever is free.

The shared contract is `src/lib/types.ts` plus the hook signatures (agreed in F00).

---

## 14. Timeline

**Day 2** (card IDs in `docs/STATUS.md`)
- AM: F00 scaffold + contract first; then F01, F02, F04, F05 in parallel using mocks. First Gemini JSON result.
- PM: pointing, audio recorder, full capture → interpret → candidates, Yes/No buttons + TTS. **End-to-end with buttons.**
- Evening: interviews; record eval cases.

**Day 3**
- AM: head-motion nod/shake with the real glasses; calibration.
- PM: eval harness + results chart, prompt tuning, UI polish, `UploadSource` backup.
- Evening: full rehearsal; record the backup video; slides.

**Day 4 (until 11am):** fixes, final numbers, write-up. **Submit by 10:30am.**

---

## 15. Judge Q&A prep

- **"Why not ChatGPT/Gemini live?"**
  - Voca is built for aphasia: it combines pointing with fragmented speech and uses local vocabulary.
  - It always confirms with a nod before speaking, speaks *for* the user, and learns their profile and word substitutions.
- **"How is this different from Neural Drive?"**
  - Neural Drive is a brain–computer interface for people who can't move or speak.
  - Voca serves the larger group who *can* point and say fragments, but whose words come out wrong. It uses ordinary smart glasses.
- **"What if it's wrong?"** Nothing is spoken without a nod. It offers 3 ranked options, and our eval measures top-3 accuracy.
- **"Privacy?"** No images are stored, only the text history. The API key is server-side.
- **"Scale / who pays?"** Hospital and community rehab speech therapy, Stroke Support Station, and family subscriptions. Works on off-the-shelf glasses.
- **"Languages?"**
  - MVP input: English/Singlish, Mandarin and Hokkien food terms. Output: English or Mandarin.
  - Malay and Tamil are next.

---

## 16. Limitations and future work

- **Hokkien output:** browser TTS can't speak it, so Hokkien is input only.
- **Severe receptive aphasia:** these users may not follow the options.
- **Pointing:** detection may fail with a weak hand. Fallback: use the centre of the frame as the target.
- **Head-motion false triggers when walking:** only listen during confirmation.
- **Future:**
  - eye-gaze glasses
  - personal speech model
  - voice cloning from pre-stroke recordings
  - caregiver app and log
  - speech therapist dashboard
  - offline on-device models

---

## 17. Open questions (decide by Day 2 morning)

1. Glasses model, and how its feed reaches the browser (webcam/UVC, stream URL, or OBS virtual cam).
2. Does the glasses mic show up as an audio input?
3. Who records the eval audio, and from which literature examples?
4. A contact at a speech therapy department or Stroke Support Station?

---

## 18. Sources

- TTSH, Life after Stroke: Living with Aphasia: https://www.ttsh.com.sg/About-TTSH/TTSH-News/Pages/Life-after-Stroke---Living-with-Aphasia.aspx
- HealthXchange, Stroke and communication impairment: https://www.healthxchange.sg/news/stroke-and-communication-impairment
- SingHealth / NNI, Words don't come easy: https://www.singhealth.com.sg/news/patient-care/words-don-t-come-easy
- HealthHub, Speech therapy after stroke: https://www.healthhub.sg/health-conditions/stroke-speech-therapy
- JMIR Formative Research 2026 (dysarthria up to 42%): https://formative.jmir.org/2026/1/e85230
- JMIR 2026, R-SPEAK AI app for aphasia: https://www.jmir.org/2026/1/e93518
- GusAI Speech: https://apps.apple.com/app/id6829038868
- Revoice wearable (News-Medical): https://www.news-medical.net/news/20260121/Wearable-AI-device-turns-silent-throat-signals-into-fluent-speech-for-stroke-patients.aspx
- Neural Drive (NUS Computing): https://www.comp.nus.edu.sg/news/nus-computing-student-co-founds-neural-drive-now-building-in-san-francisco-after-us250000-raise/
