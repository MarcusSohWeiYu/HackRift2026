# Voca: submission write-up (HackRift 2026)

**Voca helps people with cerebral palsy be understood, and never speaks a guess they haven't approved.**

Repo: https://github.com/MarcusSohWeiYu/HackRift2026 · Demo video: _link added at submission_ · Team Voca: Marcus, Jeff, Dominic, Caitlyn

## The problem

Some people know exactly what they want to say but can't say it clearly. Motor speech disorders (dysarthria, apraxia of speech) come from cerebral palsy (CP), stroke or brain injury. Their language is intact; the muscles or the planning of speech aren't. Strangers ask them to repeat, guess wrong, or turn to a carer and talk over them. So ordering a drink at a hawker stall alone becomes hard.

In Singapore:
- In the Singapore CP registry, 60 of 147 people had inconsistent or limited communication even with familiar people ([Ng et al., Ann Acad Med Singap 2021](https://annals.edu.sg/pdf/50VolNo2Feb2021/V50N2p111.pdf)).
- Stroke episodes rose from 6,720 in 2013 to 10,664 in 2023 (NRDO Singapore Stroke Registry Annual Report 2023). Nearly 1 in 4 strokes happen to people under 60, and up to 60% of survivors have long-term disabilities that can affect walking, talking or swallowing ([MOH, 4 Oct 2024](https://www.moh.gov.sg/newsroom/speech-by-dr-janil-puthucheary--senior-minister-of-state--ministry-of-health--at-the-20th-singapore-international-stroke-conference--4-october-2024/)).

## Who it's for

An adult with CP and dysarthria (our persona: speaks in full sentences, slowly and slurred; uses a wheelchair; unsteady hands; good enough head control for a slow nod). Also dysarthria or apraxia after a stroke. **Not** for people who can't speak at all (they need AAC or eye gaze), or who can't understand well enough to check a guess.

## What Voca does

1. The person says what they mean, slurred or broken, and can look or point at things.
2. Gemini writes down what it heard **with no context**, so the context can't change what was heard.
3. Gemini then combines the audio, the camera picture (a menu, a sign, an object) and the conversation so far into **3 likely sentences**.
4. The person checks the first one privately on the companion phone: **nod = Yes, shake = next one**, or tap Yes/No.
5. **Only after a Yes** does Voca say the sentence aloud.

It needs **no speech training** before first use. It learns from use: confirmed sentences ("heard → meant") go back into the prompt, and a carer can **Fix** a wrong guess on `/helper` so it's right next time.

A 5-panel dashboard shows judges each step: Live view, Heard (without context), AI decision, Confirmation, Spoken.

## How AI is used

AI does the core job: turning unclear speech plus context into a sentence the person can approve.
- **Hear** (`src/lib/ai/gemini.ts`, `transcribeAudio`): `gemini-3.5-flash-lite`, audio only, word-for-word transcript and a "sounded fluent" flag (D-028), fixed seed so the same recording is heard the same way (D-056).
- **Interpret** (`interpretWithGemini`): same model, streamed JSON. Audio + picture + transcript + conversation + profile + personal examples → mode (reply or request), visible menu items, whether a finger is seen, 3 candidates with confidence (D-032).
- **Voice** (`src/lib/server/tts.ts`): `gemini-3.8-flash-lite-tts` speaks the approved sentence; the phone's built-in voice is the fallback (D-042).
- Nod/shake is not AI: it's measured from how the camera picture slides between frames (`src/lib/gesture/camera.ts`, D-024).

Cost: about US$0.002–0.004 per turn at Google's current prices (working in [QA-PREP.md](QA-PREP.md) Q1).

## Architecture

```mermaid
flowchart LR
  G["/glasses<br/>webcam or phone<br/>(or npm run glasses)"] -- "POST /api/frame<br/>previews + capture" --> S
  G -- "POST /api/motion<br/>grey frames" --> S
  C["/companion phone<br/>mic, Say this? card, speaker"] -- "POST /api/control<br/>POST /api/confirm" --> S
  D["/ dashboard<br/>5 panels"] -- "POST /api/control" --> S
  H["/helper<br/>carer's phone"] -- "/api/patients" --> S
  S["Next.js server<br/>session + pipeline"] -- "GET /api/stream (SSE)" --> G & C & D
  S --> A1["Gemini: hear<br/>(audio only)"]
  A1 --> A2["Gemini: interpret<br/>(audio + picture + context)"]
  A2 --> S
  S -- "after the card is shown" --> T["Gemini TTS<br/>/api/tts"]
  S <--> F[("data/*.json<br/>history, patients")]
```

One Node process owns the state and pushes updates over Server-Sent Events (D-014). Storage is local JSON via `src/lib/store/Store.ts`. Runs on a laptop (`npm run demo`) or on Render (`render.yaml`, password-protected, D-031). Next.js 16 App Router, TypeScript, Tailwind, shadcn/ui.

## Evidence

All small tests. None with a real user with CP yet.

| Test | Result | Source |
| --- | --- | --- |
| 12 clips of a real speaker with CP (public interview), audio only | 4–5 of 12 right first try, ~3 s | D-040 |
| 30 TORGO sentences (real speakers with CP/ALS), audio only | mild 11/15, severe 2/15 | RESEARCH-speech.md |
| 24 TORGO single words (8 real speakers with CP/ALS), audio only vs with an 8-word board in view, one run | Right first time 7/24 → 19/24; severe 0/12 → 8/12 (guessing ≈ 3/24). Single words on a closed board are easier than sentences | RESEARCH-speech.md, eval-real-ab-2026-12-09.json |
| 19 synthetic cases (stand-in voices), with picture + conversation | 13–15 of 19 right first try; ordering 9/9; ~3.5 s | STATUS F12 |
| 30 synthetic café orders, audio only vs with menu + conversation (one run after the D-055 prompt fix) | With context 15/30 first try (17/30 top 3) vs audio only 10/30; severe 3/10 vs 1/10. n = 10 per level, one run: within noise. The fix stopped the menu overwriting what was said in several cases. Context changes the guesses but doesn't yet reliably fix severe speech, so every sentence is confirmed. <!-- NUMBERS FROM F12 --> | `scripts/context-ab.mjs`, RESEARCH-speech.md |
| Learns with use: a helper fixes each of 12 wrong sentences once on `/helper`, then a different recording of each is tried (synthetic speech, one run) | Right first try 1/12 → 7/12 (top 3: 2/12 → 8/12). 5 unrelated sentences: 4/5 before and after, none pulled to a fixed sentence. Best case: the fixes cover exactly the sentences tested. | `scripts/learn-ab.mjs`, RESEARCH-speech.md |
| Is the hearing step repeatable? 10 clips heard twice | Same transcript 4/10 by default, 10/10 with a fixed seed (now on, D-056). Makes tests and replayed clips repeatable; doesn't make live speech better heard. | `scripts/hear-ab.mjs`, D-056 |
| Interview: two Year 4 speech and language therapy students (9 Dec) | They think it can work for people whose language is intact but speech is unclear. Their caregiver-app idea became `/helper`. | docs/interviews |

Latency: transcript ~1.4 s, first sentence ~3.3–3.9 s, voice ~3–4 s after Yes (WORKLOG).

## Limits

- First-try accuracy on real slurred speech is low (4–5 of 12). The Yes step is what makes it safe to use anyway.
- Not tested with a real person with CP.
- **The glasses clip-on is planned, not built.** Today the camera is a laptop webcam or a phone (D-030).
- Nod/shake is built but not yet checked 8 of 10 times on a worn phone; a fixed webcam can't see a nod, so Y/N is used there. Head tilt is planned (D-037).
- Pointing is built but not yet checked 8 of 10 times on real menus.
- Needs internet and a Gemini API key. On the free tier, Google may use the data to improve its products.
- English output only (D-020). No accounts. Not for medical or official use.

## Next steps (planned; no partner or funder has agreed yet)

1. **Pilot with 5 people:** adults with CP and their speech therapists, with written consent, through groups such as CPAS, ISAAC Singapore or hospital speech therapy (none has agreed yet). Same everyday tasks with Voca and with how they manage today; measure right first try, seconds until the listener has the message, number of Nos, and whether they'd use it again.
2. **Build the clip-on** (XIAO ESP32S3 Sense, ~US$50 in parts, an estimate); the server already accepts its API (D-051, D-052). Test battery, comfort and nods while worn.
3. **Funding route:** Singapore's Assistive Technology Fund (SG Enable) subsidises up to 90% of an assessed device, lifetime cap S$40,000, applied for by a therapist at a public hospital or social service agency; it doesn't cover consumables ([Enabling Guide](https://www.enablingguide.sg/im-looking-for-disability-support/assistive-technology/assistive-technology-fund)). With pilot evidence, ask SG Enable whether the clip-on qualifies. Pilot funding: the ELI Grant for disability innovation ([eli-grant.sg](https://www.eli-grant.sg/)).
4. Head-tilt Yes/No and a gesture-mode setting (D-037, D-038). Paid tier or Vertex AI, accounts and consent for real data. Local words and languages; an optional custom slurred-speech model in the hearing step (D-054).

**Running cost:** ~US$0.003 a turn × 50 turns a day × 30 days ≈ **US$4.50 (≈ S$5.80) a month**, on a phone the person already has (working in [QA-PREP.md](QA-PREP.md) Q1, Q12).

**Risks:** needs internet (works on phone data; offline phrases and on-device hearing later, not built); bystanders in the camera picture under PDPA (one picture per turn, only when the person speaks, never stored; pilot adds consent, a visible notice and the paid tier; see README → Privacy); severe speech is still hard (nothing is said without a Yes; helper fixes).

## How to run

No key needed to try it: without `GEMINI_API_KEY` it runs an offline mock (answers labelled **Mock**).

```bash
npm install
npm run build && npm start   # http://localhost:3000
```

Open `/` (dashboard) and `/glasses/test`, click **Order teh peng, less sweet**, then **Tap temple (capture)**, and press **Y** on the dashboard. With a key: `cp .env.example .env.local`, add `GEMINI_API_KEY`, then `npm run demo` (builds, starts on :3000, prints phone links over Tailscale).

Live demo: open `/` (dashboard) and `/glasses` (webcam) on the laptop. Hold **Space** to speak, **Y/N** to answer. Phones: `/glasses` worn as the camera, `/companion` as the wheelchair phone. No camera: `/glasses/test`. Recorded hawker-stall demo: `npm run demo:order -- <clip> <menu.jpg> "<what they meant>"`. Full details: [README.md](../README.md).
