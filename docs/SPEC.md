# Voca: Project Spec (HackRift 2026)

> **Name:** Voca (from "voice" / "vocal"): so people with unclear speech are understood the first time.
> **One line:** AI smart glasses for people with motor speech disorders (dysarthria, apraxia of speech), such as people with cerebral palsy. They say what they mean, slowly or slurred, and can look or point at what they mean. Voca works out the clear sentence, checks it with them by a head movement, and then **speaks it aloud**.
> **This file is the source of truth for what we build and why.** How to run it is in `README.md`. Progress is in `docs/STATUS.md`. Decisions are in `docs/DECISIONS.md` (a later decision wins over this file).
> _Target user changed on 2026-12-08 from stroke survivors with aphasia to people with motor speech disorders (D-035)._

---

## 0. Hackathon context

- **Event:** HackRift 2026 (SIT, SITech Developers Club).
- **Dates:** submission due **Thu 10 Dec, 11am** (team target 10:30). Finals on **Fri 11 Dec** at SIT Punggol: 5-minute pitch and demo, 2 minutes of Q&A.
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
- **Build goal:** a **reliable live demo**, on the laptop or on Render. Product polish beyond the demo is out of scope.

---

## 1. The problem

### 1.1 Problem statement
People with **motor speech disorders** know exactly what they want to say, and their language is intact, but the muscles or the planning for speech don't cooperate. Speech comes out slow, slurred, effortful or broken. Strangers, shop staff and voice assistants often can't understand them, so a family member speaks for them or they give up.
- **Dysarthria:** weak or poorly controlled speech muscles. Common in **cerebral palsy (CP)**, and after a stroke, brain injury, Parkinson's or MND.
- **Apraxia of speech:** the brain struggles to plan the mouth movements, so sounds come out distorted or inconsistent. In adults it usually follows a stroke; in children it is childhood apraxia of speech.

### 1.2 Evidence (cite in the pitch; check the originals before quoting)
- **CP:** speech or language problems in about **50–58%** of children with CP (registry studies: Bax et al. 2006; Himmelmann et al. 2013). An EU research summary says nearly **90%** of children with CP have dysarthria at some point.
- **Not everyone can speak:** about **1 in 4** children with CP can't talk (Novak et al. 2012). Voca is for those who can speak but aren't understood.
- **Adults are under-served:** dysarthria stays a main speech problem for many adults with CP, and about half of young adults with CP who needed speech therapy said the need was unmet (Rioual et al. 2024).
- **Stroke:** dysarthria affects up to **42%** of stroke survivors (JMIR Formative Research, 2026).
- **Singapore:** Cerebral Palsy Alliance Singapore (CPAS) has a speech and language team for children and adults, and fits communication devices for people with reduced speech intelligibility.
- **Standard speech recognition fails on dysarthric speech**, which is why specialised apps such as Voiceitt exist.

### 1.3 Why existing options fall short
| Existing option | Limitation |
| --- | --- |
| Picture / letter boards | Slow, fixed vocabulary, need a steady hand, don't speak |
| AAC apps and eye-gaze devices | Built for people who can't speak; slow to type; ignore the speech the person *can* produce |
| Standard speech-to-text / Siri | Fails on slurred or distorted speech |
| Voiceitt (dysarthric speech recognition) | US$50/month or US$500/year; needs voice training first; uses only the audio, not what the person is looking at or what was just said; no check before speaking |
| Ray-Ban Meta AI glasses | From S$629 (Gen 2, Singapore); a general assistant, not built for slurred speech; doesn't speak **on behalf of** the user. Voca plans a ~US$50 clip-on for the person's own glasses (planned, not built) |
| ChatGPT / Gemini live camera mode | Not built for speech disorders; no check before speaking; not hands-free; doesn't speak **on behalf of** the user |

### 1.4 Our insight
Unclear speech plus context is often enough. Voca combines **three partial signals**: the sounds the person makes, **what they are looking or pointing at**, and **what the other person just said**. Neither alone is enough; together they usually pin down the sentence. A quick head movement confirms it before anyone hears it.

---

## 2. Target users

### 2.0 Who we are building for
People with motor speech disorders who **can speak but are hard to understand**, and whose understanding is intact:
- **Main persona: an adult with cerebral palsy and dysarthria.**
- **Also:** people with dysarthria or apraxia of speech after a stroke or brain injury.
- **Not for:** people who can't speak at all (they need AAC or eye gaze), or people who don't understand language well enough to check a guess.

What this means for the product:
- **Hands-free:** many have limited or unsteady arm and hand control, so the camera sits on the glasses and confirming is done with the head (§6.3). Tapping a button is the fallback, often for a carer.
- **Pointing is optional:** a rough point, or simply looking at the thing (the centre of the camera view), is enough.
- **Speech is the main signal:** usually a whole sentence, slurred or slow, not single words. Context fills the gaps.
- **Low effort to confirm:** one slow head movement, not a long interaction.
- **Anywhere:** no local vocabulary list for now (may come back as optional localisation, D-038). Voca reads what's in front of the person (menus, signs, objects) instead (D-036).

### 2.1 Persona: Sam, 24 (draft; replace with a real story from the interviews, §12.2)
Sam is the name on the demo dashboard (`data/profile.json`) and the woman drawn in the pitch deck.
- Has cerebral palsy with dysarthria. Speaks in full sentences, but slowly and slurred; strangers often ask Sam to repeat.
- Uses a wheelchair. Arm movements are unsteady, so pointing is rough and tapping a small phone button is hard. Head control is good enough for slow up/down and side-to-side movements.
- Understands everything and knows exactly what she wants to say.
- Wants to order for herself and chat with people who don't know her voice, without a family member translating.

### 2.2 Secondary: carer / family (pitch only)
They set up the person's profile (common needs, usual orders, how certain words sound). For the MVP, this is `data/profile.json`. They can tap Yes/No for the person if needed.

### 2.3 Listener
The shop staff, nurse, classmate or family member who hears the clear spoken sentence. They don't need to do anything. Their question ("hot or cold?") is used as context for the reply.

---

## 3. Use cases

- **Ordering (request):** Sam looks at "Lemon Tea" on a drinks menu and says *"le... mon... tea"* (heard as "lottery"). Voca proposes **"One lemon tea, please."** Sam tilts her head up to confirm, and it's spoken aloud.
- **Replying (reply):** the server asks "Hot or cold?" and Sam says *"co..."*. Voca proposes **"Cold, please."** The previous question ("tea or coffee?") is remembered too.
- **Daily needs:** Sam looks at a water bottle and says *"wa... ter... cup"*. Voca proposes **"Can I have some water, please?"**
- **Discomfort:** Sam says *"neck... hurt"*. Voca proposes **"My neck hurts."** The output gets an urgency flag. Voca never diagnoses.
- **Clear speech:** if a sentence comes out clearly, it's offered as said. It skips the check only when the wearer has turned on "Auto-speak clear speech" (off by default, D-042).

> The user never picks a mode. Gemini decides by itself whether the person is replying or requesting (D-032).

---

## 4. Product principles (non-negotiable)

1. **A guess is never spoken without the user's Yes.** By default every sentence waits for a Yes; clear speech skips it only if the wearer turns on "Auto-speak clear speech" (D-034, D-042).
2. **The check is private, the voice is public** (D-026): the candidate goes to the wearer first; only after Yes is it said out loud.
3. **Dignity:** first-person sentences ("I want..."), in the person's own words. Voca clarifies; it doesn't put words in their mouth.
4. **Rejecting is cheap:** No shows the next option. After 3 No's, "None of these. Try again."
5. **Large, simple, visual UI.**
6. **No medical diagnosis.**
7. **Privacy:** audio and images go to Google Gemini and are never written to disk or logs on our server; only the text history of approved sentences is saved. Full statement: README → Privacy.
8. **Works anywhere:** no built-in local vocabulary for now (D-036, D-038).

---

## 5. MVP scope (as built)

### Have
1. **Camera:** `/glasses` sends live frames (~4 fps): the laptop webcam (prototype, D-030) or a phone worn as the glasses (D-033).
2. **Capture:** hold **Space** / click **Speak** on the dashboard (laptop mic), the always-listening `/companion` phone (D-034), or hold the screen on `/glasses?solo`.
3. **Pointing:** Gemini finds the finger in the picture; a tap draws a marker instead (D-021). Gemini reads the menu names it can see and names the item from that list (D-032).
4. **AI interpretation:** two Gemini calls: a literal transcript with no context, then the interpreter with the image, audio, transcript, profile, history and conversation. Returns **3 ranked candidates** as streamed JSON (D-015, D-028).
5. **Confirmation:** nod/shake from the camera motion when the camera moves with the head (D-024); Yes/No on the companion or dashboard and Y/N keys as fallback. **To build:** tilt-hold mode (hold up = Yes, hold down = No) and a gesture-mode setting: nod/shake, tilt or both (D-037, D-038, §6.3).
6. **Speak out:** Gemini TTS, voice Charon (D-027).
7. **Live dashboard:** the 5 panels in §8. This is what judges watch.
8. **Personalisation:** `profile.json`, confirmed-sentence history, and heard → meant pairs in the prompt (D-032).

### Won't have
- Login / accounts (only a shared password on Render)
- User-chosen modes
- Profile editor UI (edit the JSON file instead)
- Caregiver log UI
- Metrics panel, replay, comparison view
- Real eye tracking
- Voice cloning
- Offline AI
- Languages other than English for output (D-020)

---

## 6. Hardware

### 6.1 Camera
- **Prototype:** the laptop webcam on `/glasses` (D-030). Marcus's Hyper AI Capture Glasses can't be used: no camera or mic access.
- **Mock-up:** a phone worn as the glasses. On a phone, `/glasses` shows only the rear camera behind a glasses frame, with no text or sound (D-023, D-033).
- **Real hardware later:** the XIAO ESP32S3 Sense camera on the glasses, posting to the same `/api/frame` API with its own `device`. Planned, not built: a clip-on for the person's own glasses, about US$50 in parts (possible price about $100).
- **Why a glasses camera:** many users can't hold up a phone, and a phone propped up facing the user points its back camera the wrong way. Glasses see what the person is looking at. Head movement may shake the image; a phone on a wheelchair mount is the alternative.
- **No camera:** `/glasses/test`, the test bench (drawn scenes, typed speech, Nod/Shake). Also the demo backup.

### 6.2 Microphone and speaker
- **Mic:** the dashboard laptop mic (hold Space), the `/companion` phone (always listening), or the solo phone (hold the screen).
- **Speaker:** the companion phone, the solo phone, or the dashboard laptop. The dashboard stays silent while a phone is the glasses.
- **Real product:** the camera is in the glasses. The paired phone calls Gemini and says the sentence through its own speaker. A small whisper speaker on the temple gives the private check (D-026, D-033).

### 6.3 Head gestures from camera motion
The camera moves with the head, so a head movement shifts the whole picture. Many of our users can't easily lift a hand to tap a button, so **the head is the main way to answer**; buttons are the fallback (often for a carer).

| Gesture | Camera movement | Meaning | Status |
| --- | --- | --- | --- |
| **Hold up** | tilts **up** and stays there ~1 s | ✅ YES | to build (D-037) |
| **Nod** | tilts **down**, then back **up**, quickly | ✅ YES | built |
| **Hold down** | tilts **down** and stays there ~1 s | ❌ NO → next candidate | to build (D-037) |
| **Shake** | swings **left ↔ right**, at least twice | ❌ NO → next candidate | built |
| Still | almost no motion | waiting | built |

**Gesture mode (D-038, to build):** the helper picks what works for the person, as `gestureMode` in the profile: `nod-shake` (default, built), `tilt` (hold up / hold down only) or `both`. In `nod-shake` mode a held tilt does nothing, and in `tilt` mode a nod or shake does nothing, so a movement the person can't control doesn't answer for them. Buttons and Y/N work in every mode.

**Why hold up = Yes and hold down = No:** a held tilt is one slow movement, easier than a repeated shake for someone with limited head control. A tired head tends to drop forward, so a false "down" must be the harmless answer: a false No only shows the next option, while a false Yes speaks out loud. The ~1 s hold separates "hold down" from the quick down-and-up of a nod. The hold time should be tunable per person (`src/config.ts`), and the angle is measured from where the head was when the candidate appeared, so a head that rests tilted still works.

**As built (`src/lib/gesture/camera.ts`, D-024):** block matching on a 96×54 grey copy, then one Lucas-Kanade step, turned into pitch and yaw rates with a 65° field of view. The rates feed the same nod/shake detector as a gyroscope would (`src/lib/gesture/imu.ts`, D-017). Thresholds are in `src/config.ts`. Hold detection needs the pitch rate added up into an angle since the candidate appeared.

**Limits:** a blank view (lens covered, dark room) reads as still; a scene moving on its own can look like head motion; involuntary head movements (common in dyskinetic CP) can trigger a gesture, so longer holds or the buttons are needed for those users; a fixed laptop webcam can't see head movement, so use Y/N. If real glasses have a gyroscope, send its rates instead.

---

## 7. User flow

```
/glasses streams previews to the server
   │  wearer points and speaks (Space on the dashboard, or the companion hears it)
   ▼
Capture: the glasses' latest frame + the audio → POST /api/frame
   ▼
Server: Gemini call 1, literal transcript (no context)
        Gemini call 2, interpreter (image, audio, transcript, profile, history, conversation) → streamed JSON
   ▼
Clear complete speech? ── yes ──► speak it as said
   │ no
   ▼
Confirm privately: "Say this?" (companion / dashboard / solo phone)
   Yes (head up / nod / button) → speak      No (head down / shake / button) → next      3× No → "Try again"
   ▼
Speak: Gemini TTS + huge text on Panel ⑤ → history saved → idle
```

The server owns the state and pushes it to every screen over Server-Sent Events (D-012, D-014).
**States:** `idle → capturing → analysing → confirming → speaking → idle`, plus `error`.

---

## 8. Live Demo Dashboard (5 panels)

Single page at `/`, screen-shared during the demo. 16:9, readable from the back of a room.

```
┌──────────────────────────────┬───────────────────────────────┐
│ ① LIVE GLASSES VIEW          │ ② WHAT WE HEARD               │
│  live feed + pointing marker │  waveform + literal transcript│
│  + head-motion arrow (↑↓←→)  │  "le... mon... tea"            │
├──────────────────────────────┼───────────────────────────────┤
│ ④ CONFIRMATION               │ ③ HOW THE AI DECIDED          │
│  "One lemon tea, please."    │  🖼 sees: "Lemon Tea (menu)"   │
│                              │  🎤 hears: "lottery"           │
│  ✅ YES   ❌ NO   (Y / N)      │  👤 profile: none             │
│                              │  → 3 candidates + conf. bars  │
├──────────────────────────────┴───────────────────────────────┤
│ ⑤ 🔊 SPOKEN SENTENCE (huge text)                              │
└──────────────────────────────────────────────────────────────┘
```

1. **Live glasses view:** the feed, the pointing marker, and a live head-motion arrow.
2. **What we heard:** the waveform and the literal transcript (D-028).
3. **How the AI decided:** Sees, Hears, Profile hint, 3 candidates with confidence bars, urgency badge.
4. **Confirmation:** the current candidate in large text with its position (e.g. 1/3), status, Yes/No buttons.
5. **Spoken sentence:** the confirmed sentence in **≥ 64px** text.

**Header:** connection status, the pipeline stepper (`Point → Capture → Hear → Understand → Confirm → Speak`), links to **Sample menus** and the **Test bench**, and the **Speak** button.

**UI:** shadcn/ui + Tailwind. High contrast, text ≥ 28px except labels.

---

## 9. Technical architecture

### 9.1 Stack
| Layer | Choice |
| --- | --- |
| App | **Next.js 16.5 (App Router) + React 19 + TypeScript** |
| UI | **shadcn/ui + Tailwind CSS 4** |
| Live updates | Server-Sent Events from one Node process (D-014) |
| Pointing | Gemini finds the finger in the image (D-021) |
| Head motion | custom block matching + Lucas-Kanade in the browser (D-024) |
| AI | **Google Gemini** via `@google/genai`, server-side only. Default `gemini-3.5-flash-lite`, set by `GEMINI_MODEL` (D-015) |
| Voice | Gemini TTS, voice Charon; ElevenLabs optional (D-027) |
| Storage | Local JSON files in `/data` through a `Store` interface (§9.5) |
| Run | Laptop: `npm run demo`. Phones reach it over Tailscale Serve https (D-021). Hosted: Render, Singapore, with a shared password (D-031) |

### 9.2 Repo layout
```
/README.md                      # How to run, pages, API, scripts
/CLAUDE.md, AGENTS.md           # Rules for AI agents
/PRODUCT.md                     # Product context for design work
/render.yaml                    # Render Blueprint (D-031)
/docs                           # SPEC, STATUS, DECISIONS, WORKLOG, research, outreach plan
/data
  profile.json, lexicon.json    # committed
  history.json                  # confirmed sentences (git-ignored)
  datasets/, eval/              # APROCSA clips and eval audio/results (git-ignored)
/scripts                        # demo.sh, eval-set.mjs, eval-cases.json, APROCSA tools, reset-history
/src
  /app
    page.tsx                    # dashboard
    glasses/page.tsx            # camera (webcam / phone); glasses/test = test bench
    companion/page.tsx          # wheelchair phone
    menus/                      # sample stall photos
    /api/{frame,confirm,control,stream,interpret,tts,history,profile}/route.ts
  /components/{dashboard,glasses,companion,ui}
  /hooks                        # useSession, useMicRecorder, useAutoListen, useSpeaker, useWaveform
  /lib
    /ai                         # prompt.ts, gemini.ts, interpret.ts, mock.ts, partialJson.ts
    /server                     # session.ts (pipeline), hub.ts (SSE), tts.ts, validate.ts
    /gesture                    # camera.ts, imu.ts (nod/shake)
    /glasses/sim                # test bench scenes and synthetic gyro
    /store/Store.ts             # JsonFileStore
    /tts/speak.ts               # client playback
    types.ts                    # shared shapes (single source of truth)
  config.ts                     # thresholds and timeouts
  proxy.ts                      # VOCA_PASSWORD gate
```

### 9.3 Pointing
- **Finger:** `pointing: true` with no `point` tells Gemini to find the finger in the image. Gemini reports `finger_seen`. When no finger is seen, the candidate that matches the heard words moves to #1 (D-028).
- **Marker:** a tap or click sends `point {x, y}` and the frame has a red marker drawn on it. A drawn marker always counts as pointing (D-032).
- **Menu items:** Gemini lists `visible_items` and must name the item from that list (D-032).

### 9.4 API
The routes and their directions are in `README.md`; the shapes are in `src/lib/types.ts`. The main result is `InterpretResult`:
```json
{
  "mode": "request",
  "transcript_guess": "lottery",
  "detected_object": "Menu item 'Lemon Tea' on the drinks board",
  "profile_hint": "none",
  "candidates": [
    { "text": "One lemon tea, please.", "icon": "🍋", "confidence": 0.82 },
    { "text": "One iced lemon tea, please.", "icon": "🍋", "confidence": 0.11 },
    { "text": "Can I have this, please?", "icon": "👉", "confidence": 0.04 }
  ],
  "urgency": "none",
  "reasoning_short": "Pointing at Lemon Tea; 'lottery' sounds like 'lemon tea'."
}
```
`urgency` is `"none" | "discomfort" | "help"`. The real type has more fields (`finger_seen`, `visible_items`, `partner_said`, `wearer_said`, clear-speech flags); see `types.ts`.

### 9.5 Storage (local JSON)
- `Store` interface: `getProfile()`, `getHistory(limit)`, `appendHistory(entry)`. `JsonFileStore` writes atomically (temp file, then rename).
- `profile.json` and `lexicon.json` are committed. `history.json` is git-ignored; empty it before demos with `npm run reset-history`.
- On Render, history resets on every deploy. That's fine for the demo (D-031).
- The conversation (partner lines + confirmed sentences, 12 turns) is kept in memory and cleared after 10 minutes idle or on reset (D-032).

### 9.6 Hosting
- **Laptop:** `npm run demo` builds, starts and prints phone links over Tailscale.
- **Render:** `render.yaml`, one always-on web service in Singapore. `VOCA_PASSWORD` gates every page and API so strangers can't spend the Gemini key (D-031).
- **Rejected:** Vercel (serverless has no shared memory, no push, read-only disk; D-012) and Cloudflare quick tunnels (they buffer Server-Sent Events; D-021).

### 9.7 Performance
- Trigger to first candidate: target **≤ 4 s**. Measured: ~3.4 s average on the eval set with `gemini-3.5-flash-lite` (D-032). `gemini-4-hydrogen` was more accurate (18/19) but took ~10 s.
- Image ≤ 1024px on the long edge (menu photos scaled to 768px in the eval). Companion clips end after a 1.3 s pause, max 12 s (D-034).

### 9.8 Error handling
- Gemini failure or bad JSON: "Sorry, try again."
- Silence with nothing pointed at: "I didn't catch that" instead of a guess (D-032).
- A failed voice clip is retried once on the server; the player waits up to 14 s, then shows an error (D-027).
- No key: labelled mock answers, nothing spoken.
- Camera or mic denied: an instructions message. The test bench works with neither.

---

## 10. Prompt

The prompt is in `src/lib/ai/prompt.ts`; read it there, not here. Its main rules:
- The user has a motor speech disorder: they know what they want to say, but sounds come out slurred, slow, distorted or broken.
- Combine the sounds, what is looked or pointed at, the conversation and the profile. Neither the picture nor the audio alone is reliable.
- Candidate 1 stays closest to the words heard. Clear speech is kept as said; the profile only breaks ties (D-028, D-034).
- Decide `mode`: **reply** answers what the partner said; **request** names what is pointed at, using names read off the menu or signs (`visible_items`, D-032).
- First person, short, polite, natural everyday English. One emoji icon. Confidences sum to ≤ 1.
- No built-in vocabulary list for now (D-036, D-038). Set urgency for pain, distress or needing help. Never diagnose or give medical advice.
- Return only JSON matching the schema.

`data/lexicon.json` (Singapore hawker terms) is now used only by the offline mock (`src/lib/ai/mock.ts`), never sent to Gemini.

---

## 11. Demo script (Fri 11 Dec, about 2 minutes of the 5)

**Setup:** the wearer sits, as in a wheelchair, at a printed drinks menu (or `/menus` on a screen). The laptop runs `npm run demo` (or Render), screen-shares the dashboard, and the companion phone or a speaker plays the voice.

**Pitch line:** "Voca helps people with CP be understood, and never speaks a guess they haven't approved." Never say "Voca understands people with CP." Wording, limits and future uses: [PITCH.md](PITCH.md).

1. **Hook (20s):** play a recorded clip of slurred speech we have permission to use: "Did you understand that? Most people don't, and that happens to them every day."
2. **Problem (20s):** they know exactly what they want to say; strangers can't understand them, so someone else speaks for them. Voca is about independence: speaking for themselves when no carer is there, or when they don't want someone speaking for them.
3. **Live demo (60s):**
   - The wearer looks at "Lemon Tea" and says "le... mon... tea", slurred.
   - On the dashboard: the live view, the heard panel's literal transcript ("lottery"), the AI panel's reasoning and confidence bars.
   - The wearer tilts their head up (or presses Yes), and Voca says **"One lemon tea, please."**
   - Second run: the server asks "Hot or cold?", the wearer says "co..." and Voca replies.
   - Optional: shake for No on the first option, then Yes on the second.
4. **Evidence (15s):** the eval chart (§12) and interview quotes.
5. **Close (5s):** "Voca doesn't speak for them. It makes sure they're understood."

**Reliable version (recorded clip):** `npm run demo:order -- <clip> <menu.jpg> "<truth>"` runs a recorded ordering clip with the menu photo through the real pipeline, labelled "Recorded clip (not live)" on the dashboard: panel ② (heard without context) is wrong, panel ③ (with the menu) is right, then nod → spoken. **Reset** in the dashboard header starts over.

**Backup:** a pre-recorded video of the reliable version, the test bench, and `npm run demo:clips`.

---

## 12. Impact evidence (required)

### 12.1 Simulation test
- **Have:** 19 synthetic cases in `scripts/eval-cases.json` (9 ordering with menu photos, 7 conversation replies, 3 multi-turn). Audio is macOS voices, slowed and muffled as a stand-in for slurred speech, not real people. Run `sh scripts/make-eval-set.sh && node scripts/eval-set.mjs`.
- **Results (top-1 of 19):** baseline 13; with the Singapore vocabulary 14–16 (latest 14). Without it (D-036), two runs: 13 and 15 (ordering 9/9 both times, up from 7/9). Clear speech said without asking: 4–6 per run, 1–2 wrong ("chi... rice" heard clearly as "Fried rice"). One case (`m-sugar`, "no... kos" for *kosong*) depends on a Singapore word and should be replaced.
- **Old real-speech clips:** 6 APROCSA clips from people with aphasia (docs/RESEARCH-speech.md). Less relevant now.
- **Still to do:** test on real dysarthric speech. The **TORGO** and **UA-Speech** datasets include speakers with CP and dysarthria (research licences). Plus consented recordings from the interviews (§12.2). Then a chart for the slides (F12, F13).

### 12.2 Human feedback
- Talk to at least one of: a speech therapist (e.g. at CPAS), a person with CP or dysarthria, or a carer. Record with consent. Get 2–3 quotes with permission, and if possible a real person's story for the pitch (§2.1).
- Plan, messages and questions: `docs/outreach-plan.md`.

---

## 13. How we split the work

Work is split into **feature cards** on the board in `docs/STATUS.md`.

| Person | Focus |
| --- | --- |
| **Marcus** | 👓 Glasses. His Hyper glasses can't be used (D-030); helps with testing and recordings |
| **Jeff** | 🖥 Dashboard, server and AI · integration lead · user research |
| **Dom** | 🎤 Demo & pitch · eval chart · profile content |
| **All** | Eval recordings, rehearsal |

The shared contract is `src/lib/types.ts`.

---

## 14. Timeline

- **Mon 7 Dec (Day 1):** kickoff, spec, MVP on `main`.
- **Tue 8 Dec (Day 2):** phone and webcam cameras, two-call interpretation, reply vs request, eval set, two-phone mock-up, Render config, outreach plan.
- **Wed 9 Dec (Day 3):** user research sessions, eval chart, demo kit, backup video, rehearsal. Feature freeze in the evening.
- **Thu 10 Dec (Day 4):** fixes and write-up. **Submit by 10:30am** (deadline 11am).
- **Fri 11 Dec (Day 5):** finals at SIT Punggol.

---

## 15. Judge Q&A prep

- **"Why not Voiceitt?"** Voiceitt costs US$50 a month (or US$500 a year), only listens, and needs voice training first. Voca also uses what the person is looking at and what was just said, works on day one, and checks with the person before anything is spoken.
- **"Why not ChatGPT/Gemini live?"** It isn't built for speech disorders: no check before speaking, not hands-free, doesn't speak *for* the user, doesn't learn how this person sounds.
- **"What if it's wrong?"** A guess is never spoken without a Yes. It offers 3 ranked options, and our eval measures top-1 and top-3 accuracy.
- **"What if they can't move their hands?"** They answer with the head: nod/shake, or (to build) hold up for Yes and down for No; the helper picks the mode that suits them. Buttons are only the fallback.
- **"Why not Ray-Ban Meta glasses?"** They cost S$629 and up, and are a general assistant, not built for slurred speech or for speaking on someone's behalf. Voca's plan is a ~US$50 clip-on for the glasses the person already wears, with a 3D-printed case (not built yet; today the camera is a webcam or phone). Honest note: no subscription, but the Gemini API and hosting cost money beyond the free tier.
- **"Involuntary movements?"** The hold time is tunable per person, and a false No is harmless. For people with strong involuntary movement, a carer can use the buttons.
- **"Why glasses, if the demo uses a webcam?"** The webcam and phones stand in for a glasses camera; real glasses post to the same API (§6.1).
- **"Privacy?"** No images are stored, only the text history. The API key is server-side. On Render, a password protects the site.
- **"Scale / who pays?"** CP and disability organisations (e.g. CPAS), rehab speech therapy, schools, and family subscriptions.
- **"Languages?"** English output for now (D-020). No built-in local vocabulary; it reads what's in front of the person.

---

## 16. Limitations and future work

- **People who can't speak at all:** Voca needs some speech; they need AAC or eye gaze.
- **Real dysarthric speech:** not tested yet beyond synthetic stand-ins (§12.1).
- **Involuntary movements:** may trigger head gestures; needs per-person tuning.
- **Pointing:** rough pointing works only when Gemini sees the finger; otherwise Voca trusts the words.
- **Known miss:** "chi... rice" is heard as "fried rice", and a clear-sounding wrong transcript can be spoken without asking.
- **Future:**
  - tilt-hold gestures and the gesture-mode setting (D-037, D-038); ~US$50 clip-on with a 3D-printed case, then real glasses with a gyroscope
  - a personal speech model that learns each person's voice
  - eye-gaze glasses
  - voice cloning or a personal voice
  - carer app and log
  - speech therapist dashboard
  - more output languages
  - offline on-device models

---

## 17. Open questions

1. **Real users:** can we interview and record (with consent) someone with CP or dysarthria on Wed 9 Dec? Their story replaces the draft persona.
2. **Head control:** how many people with CP can do a slow held tilt reliably? Ask therapists.
3. **Demo venue:** laptop with Tailscale, or Render on mobile data? Render is configured but not confirmed live.

---

## 18. Sources

- Speech in children with CP (review, PMC): https://pmc.ncbi.nlm.nih.gov/articles/PMC6440310
- CORDIS, inclusive voice AI for people with speech impairments (CP and dysarthria): https://cordis.europa.eu/article/id/446340-inclusive-voice-ai-for-people-with-speech-impairments
- CPAS Speech & Language Pathology: https://cpas.org.sg/?p=8727
- NICE QS191, communication in adults with CP: https://www.nice.org.uk/guidance/QS191/chapter/quality-statement-5-communication
- JMIR Formative Research 2026 (dysarthria after stroke up to 42%): https://formative.jmir.org/2026/1/e85230
- Voiceitt app: https://futurumgroup.com/insights/voiceitt-launches-accessible-and-inclusive-voice-enabled-experience-app/
- Voiceitt trial with CP and stroke users (NCT06874322): https://clinicaltrials.gov/study/NCT06874322
- Voiceitt price (own web app subscription page, checked 2026-12-08: US$50/month, US$500/year, 30-day trial): https://web.voiceitt.com
- Ray-Ban Meta in Singapore, from S$629: https://about.fb.com/news/2026/04/essilorluxottica-and-meta-launch-ai-glasses-in-singapore/
- XIAO ESP32S3 Sense, ~US$14: https://makezine.com/products/boards/seeed-xiao-esp32s3-sense
- Secondary summary of CP speech statistics (verify against the originals): https://voxbooster.com/blog/cerebral-palsy-dysarthria-speech-intelligibility-statistics-2026
