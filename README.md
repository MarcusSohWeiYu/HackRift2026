# Voca

**Voca helps people with CP be understood, and never speaks a guess they haven't approved.**

AI smart glasses for people with motor speech disorders, such as dysarthria from cerebral palsy (CP). The wearer says what they mean, even if it comes out slurred, and can look or point at things. Gemini combines the sound, the camera picture and the conversation into 3 likely sentences. The wearer approves one with a head movement or a button, and only then does Voca say it out loud. HackRift 2026 entry.

**Judges, start here:** [submission write-up](docs/SUBMISSION.md) (problem, evidence, limits) · demo video: _link added at submission_ · [pitch deck](docs/Voca_Pitch_Deck.html) (open in a browser) · [Q&A prep](docs/QA-PREP.md).

![The dashboard during a turn (offline mock): ① camera view of a drinks menu, ② what was heard, ③ 3 sentences with confidence, ④ waiting for Yes/No, ⑤ spoken sentence](docs/dashboard-mock.png)

**Evidence so far** (one run each, small n; details in [RESEARCH-speech.md](docs/RESEARCH-speech.md)): On real recordings of 8 speakers with dysarthria from CP or ALS (TORGO), with an 8-word board in view, Voca picked the right single word first time for 19 of 24 clips vs 7 of 24 from audio alone; severe 8 of 12 vs 0 of 12 (one run; single words on a closed board are easier than open sentences; guessing = 3 of 24). On synthetic slurred speech, with the menu + conversation, 15/30 café orders right first try vs 10/30 from audio alone (severe 3/10 vs 1/10), within run-to-run noise. After a helper fixed each wrong sentence once on `/helper`, 7 of 12 new recordings of those sentences were right first try, up from 1 of 12 (top 3: 2 → 8 of 12); 5 unrelated sentences were unchanged. That is a best case: the fixes cover exactly the sentences tested.

**Limits:** 4–5 of 12 right first try on clips of a real speaker with CP (D-040); not yet tested with a real user with CP; not for medical or official use. The glasses clip-on (about US$50 in parts) is planned, not built: today the camera is a laptop webcam or a phone.

## Try it in 30 seconds (no API key needed)

Needs Node 20.9+ (checked on Node 26). Without a Gemini key the app runs an offline mock: answers are labelled **Mock** and nothing is sent to Google.

```bash
npm install
npm run build && npm start   # http://localhost:3000 (PORT=3400 npm start for another port)
```

1. Open `http://localhost:3000` (the dashboard) and, in a second tab, `http://localhost:3000/glasses/test` (the test bench, no camera needed).
2. On the test bench, click **Order teh peng, less sweet**, then **Tap temple (capture)**.
3. Back on the dashboard: the panels fill in and ④ asks "Say this?". Press **Y** to speak it (the browser's built-in voice), **N** for the next sentence.

**With a key** (real answers and the Gemini voice): `cp .env.example .env.local`, add `GEMINI_API_KEY`, then `npm run demo`. It builds, starts on port 3000 (stopping an old server there), shares the app to phones over Tailscale if it's installed, and prints the links. The voice is picked on `/companion` (default Charon); if it fails or takes over 4 s, the device's built-in voice speaks instead (D-042).

Team docs: [SPEC](docs/SPEC.md) (what and why) · [PITCH](docs/PITCH.md) · [STATUS](docs/STATUS.md) (what's done) · [DECISIONS](docs/DECISIONS.md) · [WORKLOG](docs/WORKLOG.md) · [DEMO-CHECKLIST](docs/DEMO-CHECKLIST.md) · [user research plan](docs/outreach-plan.md) · [interview summary](docs/interviews/2026-12-09-slt-students-summary.md).

Explainer pages (open the file in a browser, no server needed): [feature map](docs/pages/feature-map.html) (what's built, simulated or not built yet; hover a station) · [benchmarks](docs/pages/benchmarks.html) (timings and model comparison from 8 Dec).

## Pages

| Page | What it is |
| --- | --- |
| `/` | Dashboard for the judges: 5 panels (Live view, What we heard, How the AI decided, Confirmation, Spoken). Hold **Space** or click **Speak** to talk into the laptop mic; **Y/N** to answer. |
| `/glasses` | The glasses camera. On a laptop it sends the **webcam** (the main prototype, D-030). On a phone it shows only the rear camera behind a glasses frame, no text or sound (D-033). Nod or shake is read from the camera motion (D-024). |
| `/companion` | The phone on the wheelchair: always listening, the private "Say this?" card with big Yes/No, and it plays the voice (D-033, D-034). |
| `/helper` | The helper's (carer's) own phone. Pick one of the people they look after; see their recent turns and **Fix** a wrong guess (saved as "sounds like → means", used from the next turn); add a fix by hand; edit their name, common needs and notes; **Use for <name>** switches who Voca is set up for (D-045). |
| `/glasses?solo` | One phone does everything: hold the screen to talk, check on screen, nod to say it aloud (D-026). |
| `/glasses/test` | Test bench with no camera: drawn scenes, typed speech, Nod/Shake buttons. Also the demo backup. |
| `/menus` | Real stall menu photos to point the camera at. |

Every sentence is checked with the wearer first ("Say this?" → Yes), so a guess is never said out loud without their approval (D-026). **Auto-speak clear speech** on `/companion` (off by default) lets clear, complete speech skip the check (D-034, D-042).

## Ways to demo

- **Laptop only (main prototype):** open `/` and `/glasses` on the laptop. Point at a menu in front of the webcam, hold Space and speak, answer with Y/N.
- **Two phones:** run `npm run demo` and open the printed links. Phone 1, worn as the glasses: `/glasses`. Phone 2, on the wheelchair: `/companion`. Point with phone 1 and just speak.
- **One phone:** open `/glasses?solo` on the phone.
- **No camera:** `/glasses/test`, or play recorded clips with `npm run demo:clips -- 1731 --open`.
- **Hawker-stall order (recorded clip):** `npm run demo:order -- <clip> <menu.jpg> "<what they meant>"`. Plays a recorded speech clip and sends it with the menu photo through the real pipeline. The dashboard's live view says **Recorded clip (not live)**; panel ② shows what was heard without context, panel ③ the guess made with the menu. Nod or press Y to speak it. The script tells you if the clip doesn't show the transcript being wrong and the guess right. **Reset** (dashboard header) or re-running it starts over.

### Phones need https

Phones only allow the camera and mic over https, so the laptop shares the app over Tailscale (D-021):

1. Install Tailscale on the laptop and the phones, signed in to the same account.
2. `npm start`, then `npm run phone`. It prints `https://<laptop>.<tailnet>.ts.net:8443/`. (`npm run demo` does both.)
3. On iPhone, use Share → **Add to Home Screen** for full screen.
4. `npm run phone:off` stops sharing.

Cloudflare quick tunnels don't work: they hold back Server-Sent Events.

### Host on Render (no laptop)

1. Render dashboard → **New → Blueprint** → pick this repo. It reads `render.yaml`.
2. Fill in `GEMINI_API_KEY` and choose a `VOCA_PASSWORD`. Deploy (about 3 minutes).
3. Open `https://voca-xxxx.onrender.com/glasses` on the phone (mobile data is fine). The browser asks for the password once; any username works.

History resets on every deploy. The `starter` plan stays awake; `free` sleeps after 15 minutes idle (D-031).

## How the parts talk to the server

| Direction | Route | What |
| --- | --- | --- |
| Glasses → server | `POST /api/frame` | `preview` frames ~4 fps (image, pointing point, head motion) and one `capture` per turn (adds audio or text) |
| Glasses / companion → server | `POST /api/confirm` | `nod` / `shake` |
| Dashboard / companion → server | `POST /api/control` | capture request (may carry laptop audio), retry, browse, spoken, reset |
| Server → everyone | `GET /api/stream` | Server-Sent Events: `state`, `preview`, `capture`, `command` |
| Anyone | `POST /api/interpret` | One-off interpretation (used by the eval scripts) |

Shapes live in [src/lib/types.ts](src/lib/types.ts). Real glasses must speak the same API. Every part works on its own (D-022). For example, the server alone:

```bash
curl -X POST localhost:3000/api/frame -H 'content-type: application/json' -d '{"kind":"capture","pointing":false,"speechText":"teh peng"}'
curl -N localhost:3000/api/stream
```

## Scripts

| Command | What |
| --- | --- |
| `npm run demo` | Build, share to phones, start, print links |
| `npm run phone` / `phone:off` | Start or stop the Tailscale https link |
| `npm run glasses` | The webcam as the standalone glasses camera, no browser tab (D-051). `CAMERA="UGREEN Camera"` picks one (`-- --list`); `VOCA_URL` / `VOCA_PASSWORD` for Render. Nod = Yes, shake = No, worked out on the server (D-052); `NODS=0` for a webcam standing still on a desk. Close any `/glasses` tab while it runs |
| `npm run asr` | Voca's speech model on this laptop at `127.0.0.1:8000` (D-063; needs `uv`). Put the adapter folder in `models/asr/adapters/<name>/`; first run downloads Whisper-medium (~3 GB) and builds it. ~2.3 s a sentence on an M1 |
| `npm run reset-history` | Empty `data/history.json` before a demo |
| `npm run lint` | ESLint |
| `npm run samples` | Download the APROCSA aphasia clips into `data/datasets/` (git-ignored, research licence) |
| `npm run demo:clips -- <ids> --open` | Play APROCSA clips into the running server |
| `npm run eval:clips` | Score the APROCSA clips (needs a key) |
| `npm run demo:order -- <clip> <menu.jpg> "<truth>"` | Hawker-stall demo with a recorded clip (see Ways to demo) |
| `node scripts/context-ab.mjs <set dir>` | Same clips with and without context (image + conversation): top-1, top-3, average time, failures. Format in the script header; needs empty history |
| `node scripts/learn-ab.mjs <set dir> <url>` | Learns-with-use test: before/after one helper fix per sentence, plus no-harm clips (needs a key, empty history) |
| `node --env-file=.env.local scripts/hear-ab.mjs <set dir> <ids>` | Is the hearing step repeatable? Each clip heard twice per config (needs a key) |
| `node scripts/time-turn.mjs [url] [runs]` | Times each step of a real turn (numbers only). The server also logs `timing run N: …` per turn |
| `sh scripts/make-eval-set.sh && node scripts/eval-set.mjs` | Make and score the 19-case synthetic eval set (results in `data/eval/`) |
| `npx tsx scripts/check-mock.ts`, `npx tsx <file>.check.ts` | Self-checks, no key needed (`*.check.ts` in `src/lib`, `src/lib/ai`, `src/lib/gesture`, `src/lib/server`, `src/lib/glasses/sim`) |

## Privacy

What the code does today (checked 2026-12-08). Voca is a prototype: don't use it for medical or official conversations.

- **Sent to Google Gemini:** for each turn, the speech clip (twice: once for a word-for-word transcript, once to work out the sentence), one camera picture, the recent conversation text and the last confirmed sentences. For the voice, the text of the approved sentence. Google's Gemini API terms apply (on the free tier Google may use the data to improve its products).
- **Camera:** while `/glasses` is open it sends about 4 small pictures a second to our server for the dashboard's live view. Only the picture taken when the wearer speaks goes to Gemini.
- **Microphone:** `/companion` listens all the time but only sends clips loud enough to be speech. Hold to speak records only while held.
- **Never written to disk or logs on our server:** audio and pictures. Transcripts reach disk only as the "heard" text of approved sentences and of fixes a helper saves (below). Server logs hold only error messages, connection counts and step times (numbers).
- **Kept in server memory only:** the latest camera picture and the latest clip (shown on the dashboard, replaced by the next one), the conversation (12 turns, cleared after 10 minutes idle or on Reset), the voice audio for the current turn, and the last 30 finished turns (heard text and what was said, or that nothing fitted) for `/helper`.
- **Saved on our server:** `data/history.json`, the approved sentences with what was heard, the rank picked, attempts and time. It is how Voca learns a person's speech (heard → meant examples in the prompt). It's one file for everyone using that server; `npm run reset-history` empties it, and on Render it's wiped on each deploy. Each sentence is tagged with the person it belongs to. `data/patients.json` (created from `data/profile.json` on first run) holds each person's profile and the helper's fixes.
- **PDPA and people nearby:** the camera can catch bystanders. Singapore's PDPC treats photos of identifiable people, including those in the background, as personal data that generally needs consent ([advisory guidelines](https://www.pdpc.gov.sg/-/media/files/pdpc/pdf-files/advisory-guidelines/ag-on-selected-topics/advisory-guidelines-on-the-pdpa-for-selected-topics-17-may-2022.pdf), 4.15). Today only the one picture taken when the wearer speaks goes to Gemini, and no picture is written to disk (`src/lib/store/Store.ts` writes JSON text only). The `/glasses` live preview (about 4 pictures a second, memory only) exists for the demo dashboard; a real-use build should drop it. Before any pilot: written consent, a visible notice on the device, Gemini's paid tier, and a check of PDPA rules on sending data to Google overseas.
- **Saved on the phone:** the chosen voice and settings, and the generated voice audio of approved sentences (up to 50, keyed by text, voice and language) so a repeated sentence plays at once. **Clear saved voice** on `/companion` deletes it. The wearer's own speech is never saved on the phone.
