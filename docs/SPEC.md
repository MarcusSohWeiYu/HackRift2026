# Voca: Project Spec (HackRift 2026)

> **Name:** Voca (from "voice" / "vocal"): giving stroke survivors with speech impairment their voice back.
> **One line:** AI smart glasses that help stroke survivors with aphasia speak. Voca combines what they **point at** with the **broken words** they manage to say, works out the sentence they mean, checks it with them, and then **speaks it aloud**.
> **This file is the source of truth for what we build and why.** How to run it is in `README.md`. Progress is in `docs/STATUS.md`. Decisions are in `docs/DECISIONS.md` (a later decision wins over this file).
> _Updated to match the build on 2026-12-08._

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
Many stroke survivors in Singapore are left with **aphasia**. Their intelligence is intact, but the words come out fragmented or wrong ("telephone... oolong... tea"). They know exactly what they want, but everyday moments like ordering at a hawker stall or asking for water become frustrating and isolating, and someone else often has to speak for them.

### 1.2 Evidence (cite in the pitch)
- **Scale:** More than **8,000** adults in Singapore had a stroke in 2018. About **1 in 3** survivors were diagnosed with aphasia (Singapore Stroke Registry 2018, cited by TTSH).
- **Intelligence is intact:** aphasia affects communication, not IQ (SingHealth / HealthXchange).
- **Dysarthria** (slurred speech from weak muscles) affects up to **42%** of stroke survivors (JMIR Formative Research, 2026).
- **Our scenario is documented:** TTSH describes a patient pointing at coffee on a menu while saying *"Telephone ... oolong ... tea!"*
- **Pictures help:** people with aphasia often process images more easily. MOH's Stroke Services Improvement team released a **pictorial communication booklet** in Oct 2025.
- **Communication partners matter:** family and caregivers play a crucial role in helping people with aphasia communicate (NNI / SingHealth).
- **Who needs it most:** people with non-fluent (Broca's) aphasia or dysarthria, who understand well but get out only a word or two, especially in the first weeks after a stroke. Many people with mild (anomic) aphasia speak almost normally and don't need Voca. Confirm this with therapists (§12.2).

### 1.3 Why existing options fall short
| Existing option | Limitation |
| --- | --- |
| Paper picture boards / pictorial booklet | Fixed vocabulary, slow, can't build a sentence, doesn't speak |
| AAC apps (e.g. GusAI Speech) | Grid- or phrase-based; don't use what the person is **pointing at**; not localised to Singapore vocabulary; need reading and a steady hand |
| Standard speech-to-text / Siri | Fails on unclear or aphasic speech |
| ChatGPT / Gemini live camera mode | Not built for aphasia; no confirmation step; no personal profile; not hands-free; doesn't speak **on behalf of** the user |
| Research wearables (Revoice choker, Neural Drive BCI) | Specialised hardware or clinical stage; not built around pointing + speech |

### 1.4 Our insight
People with aphasia already communicate with **two partial signals at once**: they **point** and they say **fragments**. Neither is enough alone, but **together they're often enough** to work out what's meant. A multimodal AI can combine both signals with the conversation and the person's habits.

---

## 2. Target users

> **Open (2026-12-08):** the team may change the target user, for example to people with cerebral palsy. Until that is decided, this section stands.

### 2.0 Why we built this
Dom's girlfriend's grandfather had a stroke some years ago. He now uses a wheelchair and is physically weak. He still tries to speak, but it comes out mumbled and hard to understand. He can still **point**, for example at a menu. Pointing tells us *what* he means; his mumbled words tell us *what he wants about it*. Voca combines the two (plus what the camera sees and his profile), turns them into a clear sentence, and the phone says it for him once he confirms.

Mumbling may be **dysarthria** (weak speech muscles) rather than aphasia (a language problem), or both. Ask the family which one his doctor named.

What this means for the product:
- **Hands-free:** he can't comfortably hold up a phone or tablet, so the camera sits on his glasses.
- **Seated view:** the camera sees the world from wheelchair height, often looking up at a counter or menu. Visuals and the pitch show a seated, frail user.
- **Speech is a weak signal:** expect mumbled, slurred speech, not just wrong words. Pointing and context carry more of the weight.
- **Low effort to confirm:** a small nod or one tap, not a long interaction.

### 2.1 Primary user: a stroke survivor with aphasia
**Persona: Mr Lim, 68** (based on the person above)
- Retired. Had a stroke and now has expressive aphasia with dysarthria: his speech is mumbled and slurred.
- Uses a wheelchair and is physically weak, but can still point, nod and shake his head. Right hand weak; points with his left.
- Understands most of what's said to him.
- Speaks Singlish with Mandarin and Hokkien food terms, e.g. "teh... peng... siew..." Voca answers in English (D-020).
- Wants independence: to order his own kopi without his family speaking for him.

**Who it suits:**
- **Best fit:** mild-to-moderate expressive aphasia or dysarthria, where comprehension is mostly intact.
- **Less suitable:** severe receptive aphasia, since they may not notice a wrong guess. List it as a limitation.

### 2.2 Secondary: caregiver / family (pitch only)
They set up the person's profile (usual orders, common needs, words he substitutes). For the MVP, this is `data/profile.json`.

### 2.3 Listener
The stall owner, nurse or family member who hears the clear spoken sentence. They don't need to do anything. Their question ("hot or cold?") is used as context for the reply.

---

## 3. Use cases

- **Ordering (request):** Mr Lim points at "Teh Peng" and says *"teh... ah... peng... siew..."*. Voca proposes **"One teh peng, less sweet, please."** He confirms, and it's spoken aloud.
- **Replying (reply):** the stall owner asks "Hot or cold?" and he says *"co..."*. Voca proposes **"Cold, please."** The previous question ("tea or coffee?") is remembered too.
- **Daily needs:** he points at a water bottle and says *"wa... wa... cup."* Voca proposes **"Can I have some water, please?"**
- **Discomfort:** he points at his knee and says *"pain... pain."* Voca proposes **"My knee hurts."** The output gets an urgency flag. Voca never diagnoses.
- **Clear speech:** if he says a clear, complete sentence, it's spoken as said, with no check (D-034).

> The user never picks a mode. Gemini decides by itself whether he is replying or requesting (D-032).

---

## 4. Product principles (non-negotiable)

1. **A guess is never spoken without the user's Yes.** Only clear, complete speech is said straight away (D-034).
2. **The check is private, the voice is public** (D-026): the candidate goes to the wearer first; only after Yes is it said out loud.
3. **Dignity:** first-person sentences ("I want..."), so the user speaks for themselves.
4. **Rejecting is cheap:** No shows the next option. After 3 No's, "None of these. Try again."
5. **Large, simple, visual UI.**
6. **No medical diagnosis.**
7. **Privacy:** full images aren't stored. Only text history is saved.

---

## 5. MVP scope (as built)

### Have
1. **Camera:** `/glasses` sends live frames (~4 fps): the laptop webcam (prototype, D-030) or a phone worn as the glasses (D-033).
2. **Capture:** hold **Space** / click **Speak** on the dashboard (laptop mic), the always-listening `/companion` phone (D-034), or hold the screen on `/glasses?solo`.
3. **Pointing:** Gemini finds the finger in the picture; a tap draws a marker instead (D-021). Gemini reads the menu names it can see and names the item from that list (D-032).
4. **AI interpretation:** two Gemini calls: a literal transcript with no context, then the interpreter with the image, audio, transcript, profile, history and conversation. Returns **3 ranked candidates** as streamed JSON (D-015, D-028).
5. **Confirmation:** Yes/No on the companion or dashboard, Y/N keys, or nod/shake from the camera motion when the camera moves with the head (D-024).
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
- **Real hardware later:** the XIAO ESP32S3 Sense camera on the glasses, posting to the same `/api/frame` API with its own `device`.
- **No camera:** `/glasses/test`, the test bench (drawn scenes, typed speech, Nod/Shake). Also the demo backup.

### 6.2 Microphone and speaker
- **Mic:** the dashboard laptop mic (hold Space), the `/companion` phone (always listening), or the solo phone (hold the screen).
- **Speaker:** the companion phone, the solo phone, or the dashboard laptop. The dashboard stays silent while a phone is the glasses.
- **Real product:** the camera is in the glasses. The paired phone calls Gemini and says the sentence through its own speaker. A small whisper speaker on the temple gives the private check (D-026, D-033).

### 6.3 Nod / shake from camera motion
The camera moves with the head, so a head gesture shifts the whole picture.

| Gesture | Camera movement | Meaning |
| --- | --- | --- |
| **Nod** | tilts **down**, then back **up** | ✅ YES |
| **Shake** | swings **left ↔ right**, at least twice | ❌ NO → next candidate |
| Still | almost no motion | waiting |

**As built (`src/lib/gesture/camera.ts`, D-024):** block matching on a 96×54 grey copy, then one Lucas-Kanade step, turned into pitch and yaw rates with a 65° field of view. The rates feed the same nod/shake detector as a gyroscope would (`src/lib/gesture/imu.ts`, D-017). Thresholds are in `src/config.ts`.

**Limits:** a blank view (lens covered, dark room) reads as still; a scene moving on its own can look like head motion; a fixed laptop webcam can't see a nod, so use Y/N. If real glasses have a gyroscope, send its rates instead.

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
   Yes or nod → speak      No or shake → next candidate      3× No → "Try again"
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
│  + head-motion arrow (↑↓←→)  │  "teh... ah... peng... siew"  │
├──────────────────────────────┼───────────────────────────────┤
│ ④ CONFIRMATION               │ ③ HOW THE AI DECIDED          │
│  "One teh peng, less sweet,  │  🖼 sees: "Teh Peng (menu)"    │
│   please."                   │  🎤 hears: "teh..peng..siew"   │
│  ✅ YES   ❌ NO   (Y / N)      │  👤 profile: usually less sweet│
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
  "transcript_guess": "teh ... peng ... siew",
  "detected_object": "Menu item 'Teh Peng' on the drinks board",
  "profile_hint": "Usually orders teh peng siew dai",
  "candidates": [
    { "text": "One teh peng, less sweet, please.", "icon": "🧋", "confidence": 0.82 },
    { "text": "One teh peng, please.", "icon": "🧋", "confidence": 0.11 },
    { "text": "One teh O peng, please.", "icon": "🍹", "confidence": 0.04 }
  ],
  "urgency": "none",
  "reasoning_short": "Pointing at Teh Peng; 'siew' likely 'siew dai'; profile prior."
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
- Combine the pointed object, the sounds, the conversation and the profile. Neither the picture nor the audio alone is reliable.
- Candidate 1 stays closest to the words heard. Clear speech is kept as said; the profile only breaks ties (D-028, D-034).
- Decide `mode`: **reply** answers what the partner said; **request** names what is pointed at (D-032).
- First person, short, polite, natural Singapore English. One emoji icon. Confidences sum to ≤ 1.
- Set urgency for pain, distress or needing help. Never diagnose or give medical advice.
- Return only JSON matching the schema.

### 10.1 Vocabulary (`data/lexicon.json`), always included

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

---

## 11. Demo script (Fri 11 Dec, about 2 minutes of the 5)

**Setup:** the wearer sits, as in a wheelchair, at a printed hawker menu (or `/menus` on a screen). The laptop runs `npm run demo` (or Render), screen-shares the dashboard, and the companion phone or a speaker plays the voice.

1. **Hook (20s):**
   - "1 in 3 stroke survivors in Singapore lose their words, but not their minds."
   - Play audio: "telephone... oolong... tea."
2. **Problem (20s):** Mr Lim can't order his own kopi, so his daughter speaks for him.
3. **Live demo (60s):**
   - The wearer points at "Teh Peng" and says "teh... peng... siew..."
   - On the dashboard: the live view, the heard panel's fragments, the AI panel's reasoning and confidence bars.
   - The wearer says Yes, and Voca says **"One teh peng, less sweet, please."**
   - Second run: the stall owner asks "Hot or cold?", the wearer says "co..." and Voca replies.
   - Optional: say No to the first option, then Yes to the second.
4. **Evidence (15s):** the eval chart (§12) and user research quotes.
5. **Close (5s):** "Voca gives them their voice. They still choose the words."

**Backup:** a pre-recorded demo video, the test bench, and `npm run demo:clips`.

---

## 12. Impact evidence (required)

### 12.1 Simulation test
- **Have:** 19 synthetic cases in `scripts/eval-cases.json` (9 ordering with menu photos, 7 conversation replies, 3 multi-turn). Audio is macOS voices, slowed and muffled as a stand-in for slurred speech, not real patients. Run `sh scripts/make-eval-set.sh && node scripts/eval-set.mjs`.
- **Results so far (top-1 of 19):** baseline 13; after D-032 14–16 across runs (latest 14, top-3 15) at ~3.4 s. 4 of 19 were said without asking, all correct (D-034).
- **Real aphasic speech:** 6 APROCSA clips from stroke survivors with aphasia (docs/RESEARCH-speech.md). Partner vs wearer was separated in all 6; meaning was right in 2, plausible in 2, wrong or unstable in 2.
- **Still to do:** reach 30 cases, add real human recordings, and make a chart for the slides (F12, F13).

### 12.2 Human feedback
- Talk to at least one of: a speech therapist, a stroke survivor or caregiver, or Stroke Support Station (S3) / SNSA. Get 2–3 quotes with permission.
- Plan, messages and questions: `docs/outreach-plan.md`.

---

## 13. How we split the work

Work is split into **feature cards** on the board in `docs/STATUS.md`.

| Person | Focus |
| --- | --- |
| **Marcus** | 👓 Glasses. His Hyper glasses can't be used (D-030); helps with testing and recordings |
| **Jeff** | 🖥 Dashboard, server and AI · integration lead · user research |
| **Dom** | 🎤 Demo & pitch · eval chart · lexicon/profile content |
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

- **"Why not ChatGPT/Gemini live?"**
  - Voca is built for aphasia: it combines pointing with fragmented speech and uses local vocabulary.
  - It checks with the user before a guess is spoken, speaks *for* the user, and learns their profile and word substitutions.
- **"How is this different from Neural Drive?"**
  - Neural Drive is a brain–computer interface for people who can't move or speak.
  - Voca serves the larger group who *can* point and say fragments, but whose words come out wrong.
- **"What if it's wrong?"** A guess is never spoken without a Yes. It offers 3 ranked options, and our eval measures top-1 and top-3 accuracy.
- **"Why glasses, if the demo uses a webcam?"** The webcam and phones stand in for a glasses camera; real glasses post to the same API (§6.1).
- **"Privacy?"** No images are stored, only the text history. The API key is server-side. On Render, a password protects the site.
- **"Scale / who pays?"** Hospital and community rehab speech therapy, Stroke Support Station, and family subscriptions.
- **"Languages?"** Input can be Singlish with Mandarin and Hokkien food terms. Output is English only for now (D-020); other official languages are next.

---

## 16. Limitations and future work

- **Severe receptive aphasia:** these users may not notice a wrong guess.
- **Real dysarthric speech:** only tested on 6 APROCSA clips and synthetic stand-ins.
- **Pointing:** depends on Gemini seeing the finger; with no finger seen, Voca trusts the words.
- **Nod/shake:** needs a camera that moves with the head; false triggers from a moving scene.
- **Known miss:** "chi... rice" is still heard as fried rice.
- **Future:**
  - real glasses camera (XIAO ESP32S3 Sense) and a whisper speaker for the private check
  - eye-gaze glasses
  - personal speech model
  - voice cloning from pre-stroke recordings
  - caregiver app and log
  - speech therapist dashboard
  - more output languages
  - offline on-device models

---

## 17. Open questions

1. **Target user:** stay with stroke survivors with aphasia or dysarthria, or change (for example to cerebral palsy)? Ask the therapists in the user research.
2. **Demo venue:** laptop with Tailscale, or Render on mobile data? Render is configured but not confirmed live.
3. **Answered:** glasses model (Hyper can't be used; webcam and phones, D-030, D-033); eval audio (synthetic set + APROCSA, §12.1); research contacts (`docs/outreach-plan.md`).

---

## 18. Sources

- TTSH, Life after Stroke: Living with Aphasia: https://www.ttsh.com.sg/About-TTSH/TTSH-News/Pages/Life-after-Stroke---Living-with-Aphasia.aspx
- HealthXchange, Stroke and communication impairment: https://www.healthxchange.sg/news/stroke-and-communication-impairment
- SingHealth / NNI, Words don't come easy: https://www.singhealth.com.sg/news/patient-care/words-don-t-come-easy
- HealthHub, Speech therapy after stroke: https://www.healthhub.sg/health-conditions/stroke-speech-therapy
- JMIR Formative Research 2026 (dysarthria up to 42%): https://formative.jmir.org/2026/1/e85230
- JMIR 2026, R-SPEAK AI app for aphasia: https://www.jmir.org/2026/1/e93518
- Copenhagen aphasia study (aphasia types one year after stroke): https://pubmed.ncbi.nlm.nih.gov/14530636/
- GusAI Speech: https://apps.apple.com/app/id6829038868
- Revoice wearable (News-Medical): https://www.news-medical.net/news/20260121/Wearable-AI-device-turns-silent-throat-signals-into-fluent-speech-for-stroke-patients.aspx
- Neural Drive (NUS Computing): https://www.comp.nus.edu.sg/news/nus-computing-student-co-founds-neural-drive-now-building-in-san-francisco-after-us250000-raise/
