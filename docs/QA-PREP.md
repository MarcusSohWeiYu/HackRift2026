# Q&A prep (finals, Fri 11 Dec)

The 13 questions we're most likely to get from this panel (see [past-hackrift-research.md → 2026 judges](past-hackrift-research.md)), with short, honest answers. Rule: only say what's in the repo. If it isn't built, say "planned".

Checked against the code on 2026-12-09. Numbers come from DECISIONS.md, WORKLOG.md and RESEARCH-speech.md unless a link is given.

---

## 1. What does one turn cost to run? (AWS, founders)

**About US$0.002–0.004 per turn (under half a Singapore cent), all Gemini API.** No other paid service.

What a turn does, from the code:
- **Call 1, hear** (`transcribeAudio` in `src/lib/ai/gemini.ts`): `gemini-3.5-flash-lite`, the audio clip + a short prompt, returns a JSON transcript.
- **Call 2, interpret** (`interpretWithGemini`): same model, the audio again + one camera picture (≤768 px, `frameMaxPx` in `src/config.ts`) + the system prompt (`src/lib/ai/prompt.ts`, 6.7 KB) + context (profile, up to 20 past examples, the conversation). Returns a JSON answer with 3 sentences. Retried once if it fails.
- **Voice** (`src/lib/server/tts.ts`): `gemini-3.8-flash-lite-tts`, one call per sentence card shown (1–3 per turn, usually 1).

| Part | Our token estimate | Price (paid tier, per 1M tokens) | Cost |
| --- | --- | --- | --- |
| Call 1 | ~300–400 in (audio 32 tokens/s × 3–6 s + prompt), ~20–60 out | $0.30 in / $2.50 out | ~US$0.0001–0.0003 |
| Call 2 | ~2,400–3,700 in (prompt ~1,700, context 300–1,500, picture 258, audio ~100–200), ~250–500 out | $0.30 in / $2.50 out | ~US$0.0013–0.0024 |
| Voice | ~2–4 s of audio per card | $0.0015 per 10 s audio (to 31 Dec 2026; $0.003 from 1 Jan 2027) | ~US$0.0003–0.0006 per card |
| **Turn** | | | **~US$0.002–0.003** (to ~0.004 with 3 cards or from 2027) |

At 50 turns a day: 50 × 30 = 1,500 turns a month × ~US$0.003 = **about US$4.50 (≈ S$5.80) a month** (US$3–6 across the US$0.002–0.004 range), against Voiceitt at US$49.99 a month. That's 150 Gemini calls a day, well under the 600-call daily cap. Plus the person's own phone and mobile data.

**Be honest about:** these token counts are estimates from the prompt sizes and Google's token rules (audio 32 tokens/s, an image up to 768×768 = 258 tokens). We haven't logged Gemini's `usageMetadata` yet, and if the model uses thinking tokens by default, output cost goes up. A daily cap of 600 Gemini calls (`config.geminiDailyCalls`, D-043) stops a stuck mic from draining the account. Hosting on Render's starter plan costs extra (D-031).

Sources: [Gemini API pricing](https://aistudio.google.com/docs/pricing) (Gemini 3.5 Flash-Lite and Gemini 3.8 Flash-Lite TTS, checked 2026-12-09); [token rules](https://aistudio.google.com/docs/tokens).

## 2. How fast is it? (AWS, Google)

- Words heard (call 1): ~1.4 s. First sentence on screen: ~3.3–3.9 s. All three: ~3.4–4.2 s after the clip ends (WORKLOG D-042 baseline and D-049 live log).
- Voice after Yes: Gemini TTS takes ~3–4 s; if it fails or is slow, the phone's built-in voice speaks instead (D-042, D-050).
- So from the end of speaking to the sentence spoken: roughly 7–9 s including the person's Yes. That's slow for a chat, fine for ordering. Faster cloud voice is a next step.

## 3. How accurate is it? (Google, all)

Say the real numbers, and that they are small tests:
- **12 clips of a real speaker with CP** (public interview, audio only, no picture): 4–5 of 12 right first try (D-040). Bigger models weren't better on short clips and took 11–15 s.
- **30 real TORGO sentences** (speakers with CP/ALS, audio only): mild 11/15, severe 2/15 (RESEARCH-speech.md).
- **Real speech + a board** (24 TORGO single words, 8 speakers with CP or ALS, one run): with an 8-word board in view **19/24** right first time vs **7/24** audio only; severe **8/12 vs 0/12**. Guessing would get ~3/24; the odds of 8+/12 severe by chance are about 2 in 100,000. Caveats: single words on a closed board are easier than open sentences; read speech in a lab; TORGO doesn't say which speakers have CP vs ALS; 2 of the 8 severe wins are loose matches ("Yeah" → Chair), so part of the gain is the board narrowing the choice (RESEARCH-speech.md).
- **19 synthetic ordering/chat cases** (stand-in voices, with picture + conversation): 13–15 of 19 right first try (STATUS F12).
- **With vs without context** (F12, 30 synthetic café orders, v2 run after the D-055 prompt fix, one run): with menu + conversation **15/30** right first try (17/30 in the top 3) vs audio only **10/30**. Severe: 3/10 with context vs 1/10 audio only. n = 10 per level, one run, synthetic speech: these differences are within run-to-run noise. The prompt fix stopped the menu overwriting what was said in several cases (v1 had 14/30 both ways). Say: "context changes the guesses, but doesn't yet reliably fix severe speech; that's why every sentence is confirmed." <!-- NUMBERS FROM F12 -->
- **Not tested with a real user with CP yet.** That's why every sentence waits for a Yes.
- **Is the same clip heard the same way twice?** It wasn't: step 1 gave a different transcript for the same clip on 23 of 39 clips between runs. A fixed seed (D-056) now makes it 10/10 identical on 10 clips. That makes tests and replayed clips repeatable; it doesn't make new live speech better heard.

## 3b. Does it learn? (all)

Yes, from a helper's fixes, in one small test. A helper fixed each of 12 sentences Voca got wrong once on `/helper` (the same way the page saves a fix). Then a **different recording** of each sentence was tried: **7 of 12 right first try, up from 1 of 12** (in the top 3: 2 → 8 of 12). 5 unrelated sentences were 4/5 before and after, and none turned into a fixed sentence (`scripts/learn-ab.mjs`, RESEARCH-speech.md "Learns with use").

**Be honest about:** synthetic speech, one run, n = 12. It's a best case: the 12 fixes cover exactly the 12 sentences tested, so part of the gain is likely "the profile now lists what this person says", not matching the sounds. Not tested: a long list of fixes, or fixes made weeks ago. Confirmed sentences also go back into the prompt as examples; that part wasn't measured separately.

## 4. What if it guesses wrong? Isn't that dangerous? (GovTech)

By default **nothing is spoken until the person says Yes** (D-026, D-042). A No shows the next guess; after 3 No's it says "None of these. Try again." A wrong guess costs a retry, not a wrong sentence said aloud. Auto-speak for clear speech exists but is **off by default**, and only applies when two separate checks agree the speech was clear (D-034, D-042). A helper can **Fix** a wrong guess on `/helper`, and that fix is used next time (D-045). Not for medical or official use yet.

## 5. What data goes to Google, and what do you keep? (GovTech, NHB)

From the README Privacy section:
- **To Gemini, per turn:** the speech clip (twice: once to transcribe, once to interpret), one camera picture, recent conversation text and past confirmed sentences. For the voice: the approved sentence text.
- **Never written to disk on our server:** audio and pictures. Logs hold only error messages and step times.
- **Saved:** `data/history.json` (approved sentences with what was heard), `data/patients.json` (profile and helper fixes). One file per server; `npm run reset-history` empties it.
- **PDPA and bystanders:** Singapore's PDPC says consent is generally needed for photos of identifiable people, including people in the background; someone too small or blurred to identify isn't personal data ([PDPC Advisory Guidelines on Selected Topics, rev. 17 May 2022](https://www.pdpc.gov.sg/-/media/files/pdpc/pdf-files/advisory-guidelines/ag-on-selected-topics/advisory-guidelines-on-the-pdpa-for-selected-topics-17-may-2022.pdf), 4.5 and 4.15). What limits our exposure today, from the code: one picture (≤768 px) per turn goes to Gemini, only when the person speaks; pictures and audio are never written to disk (`src/lib/store/Store.ts` only writes JSON text; the only logs are error messages, connection counts and step times). **Not yet handled:** the `/glasses` page streams ~4 preview pictures a second to our server for the dashboard's live view (kept in memory, replaced each time); a real-use build should send only the turn's picture. For a pilot: written consent from the user, a visible notice on the device, paid tier, and a check of PDPA rules on sending data overseas to Google.
- **Gap to admit:** on the free tier, Google may use the data to improve its products; the paid tier says it doesn't ([pricing page](https://aistudio.google.com/docs/pricing), "Used to improve our products"). No login or per-user access control yet; on Render one shared password protects the app (D-031). For real use: paid tier or Vertex AI, accounts, consent flow, data retention rules (PDPA).

## 6. How is this different from Google Project Relate? (Google)

Project Relate learns one person's speech from **up to 500 recorded phrases**, runs on Android, and is **not accepting new sign-ups** ([Relate help](https://sites.research.google/relate/help/), checked 2026-12-09). It works from audio. Voca needs **no recording session** (D-040): it uses what the person is looking at and the conversation to guess, and it **asks before speaking**. It learns from use instead (confirmed sentences and helper fixes). Relate's personal model is probably better at the raw words for a trained user; Voca's bet is that context fills gaps. The hearing step is one swappable function (D-054), so a personal speech model could plug in later.

## 7. And Voiceitt? (founders)

Voiceitt is speech recognition for non-standard speech: US$49.99/month or US$499.99/year, and new users record sample phrases first ([Futurum, 2023](https://futurumgroup.com/insights/voiceitt-launches-accessible-and-inclusive-voice-enabled-experience-app/); [Voiceitt Chrome onboarding](https://voiceitt.com/goto/chrome)). It's audio only and has no "check before speaking" step. Voca: no subscription (pay per API call, Q1), no enrolment, uses the camera view, always asks first. Voiceitt is more mature and has been tested with users; we haven't.

## 8. Why not eye-gaze AAC? (Build Learning, NCS)

Different users. Eye gaze is for people who can't speak. Voca is for people who **can** speak but are hard to understand (D-035). The speech therapy students we interviewed described eye-gaze devices as costing about $10–20k, often loaned by schools, needing calibration before each use and taking a new user minutes to build a sentence. That's their account, not a price we checked.

## 9. Did you talk to real users? (all)

We interviewed **two Year 4 speech and language therapy students** on 9 Dec (placements included a CP school). They are students, not people with CP. Their view: it can work for people whose language is intact but speech is unclear. Their caregiver-app idea became `/helper` (built, D-045). Their concerns: what if none of the 3 is right, teaching children and older users, and a speaker on/off switch. **We haven't spoken to a person with CP yet.** Our ask is a pilot through CPAS or ISAAC Singapore.

Quotes: only anonymous ("a speech therapy student"), and **we still need their permission** before quoting them at all.

## 10. Does the hardware exist? (NHB/MISUMI, AWS)

**No. The clip-on is planned.** Today the glasses camera is a laptop webcam (`/glasses` or `npm run glasses`) or a phone worn as the glasses; a second phone is the companion (D-030, D-033). Planned parts: Seeed XIAO ESP32S3 Sense (camera, mic, Wi-Fi, ~US$15), speaker, battery, 3D-printed case: ~US$50 total, an estimate. The server already accepts the board's API: frames to `/api/frame`, small grey frames to `/api/motion` for nods worked out on the server (D-051, D-052). Head nod/shake is built but not yet checked 8 of 10 times on a worn phone; head tilt is planned (D-037).

## 11. Is it reliable enough for a demo / for daily use? (AWS)

- Demo: every part has a fallback. Yes/No buttons and Y/N keys if a nod isn't seen; `/glasses/test` and recorded clips (`npm run demo:order`, labelled "Recorded clip (not live)") if the camera or venue fails; the phone voice if Gemini TTS fails.
- Daily use: not yet. Needs internet and a Gemini key; one Node server keeps state in memory; no accounts. Gemini TTS is limited to 10 requests a minute on Tier 1.

## 12. What happens after HackRift? Who pays? (founders, NCS, GovTech)

All of this is **planned**. No partner, pilot site or funder has agreed yet. We contacted organisations during the hackathon, but in the time we had we only interviewed two speech therapy students. That's why our ask is for introductions.

1. **Pilot, 5 people.** Adults with CP and dysarthria who can confirm a guess, each with their own speech therapist, with written consent. Same everyday tasks (order from a menu, answer a question) with Voca and with how they manage today. Measure: right first try (and in the top 3), seconds from starting to speak until the listener has the message, how many Nos, and whether they'd use it again. Success = Voca beats their current way for some people; report it even if it doesn't.
2. **Clip-on.** Build the ~US$50 XIAO ESP32S3 camera (the server already accepts its API, D-051, D-052); test battery, comfort and nods while worn.
3. **Funding route.** The Assistive Technology Fund (ATF, run by SG Enable) gives a means-tested subsidy of **up to 90% of a device's cost, lifetime cap S$40,000**, for Singapore citizens and PRs with a permanent disability (for physical disability: needs some help with at least 1 of 6 activities of daily living) and per-capita household income ≤ S$4,800. A therapist or social worker at a public hospital or social service agency assesses the person and applies for them; you can't apply directly, and it doesn't cover consumables ([Enabling Guide: ATF](https://www.enablingguide.sg/im-looking-for-disability-support/assistive-technology/assistive-technology-fund); [ATF FAQ, updated 4 Oct 2026](https://www.enablingguide.sg/docs/default-source/default-document-library/assistive-technology-fund--website-faqs_may2025.pdf)). There's no product "listing" to apply for: SG Enable says it doesn't endorse vendors or devices; vendors register only to be paid. So the route is: pilot evidence → therapists who'd recommend it → ask SG Enable whether the clip-on qualifies. **Open question:** whether the monthly API cost counts (likely not, as "consumables" aren't covered); at ~S$6 a month it's small enough for the person, a charity or the agency to pay. For the pilot itself, the **ELI Grant** funds disability innovation in Singapore and has funded AiSee, an AI camera wearable for people with visual impairment ([eli-grant.sg](https://www.eli-grant.sg/funded_projects/aisee-ai-driven-wearable-visual-assistant/)).

**What it costs the person, compared:** Voca software ~US$4.50 (≈ S$5.80) a month at 50 turns a day (Q1) on a phone they already have, plus the planned ~US$50 clip-on. A symbol AAC app, Proloquo2Go, is S$349.98 on the Singapore App Store and needs an iPad ([App Store](https://apps.apple.com/sg/app/proloquo2go/id308368164), checked 9 Dec 2026); the speech therapy students told us eye-gaze devices cost $10–20k (their account). These serve different users (Q8), so it's a price comparison, not a like-for-like one.

**Risks and what we'd do:**
- *Needs internet.* Works on phone data today (Render, D-031). Later: a few saved phrases that work offline, and an on-device hearing model (the hearing step is swappable, D-054). Not built.
- *Bystanders in the camera (PDPA).* Q5: one picture per turn, only when the person speaks, never stored; pilot adds consent, a visible notice, paid tier.
- *Severe speech is still hard* (TORGO severe sentences 2/15 audio only; synthetic context A/B severe 3/10). With the choices in view it improves (TORGO severe single words 0/12 → 8/12 with a board). Nothing is said without a Yes; a helper's fix is used next time (Q3b). The pilot will show who it helps and who it doesn't.

**Who it reaches first:** CPAS serves close to 200 adults with CP ([CPAS Adult Services](https://cpas.org.sg/adult-services/)); TTSH's adult Speech Therapy department also provides paediatric services to CPAS ([NHG Health](https://www.nhghealth.com.sg/find-care/Service/ttsh-speech-therapy)); ISAAC Singapore is the Singapore chapter of the international AAC society and connects AAC users, families and therapists ([isaac-singapore.org](https://isaac-singapore.org/)).

**Sustainability angle (NCS):** the software path needs no new device: it runs in the browser of a phone the person already has, against one hosted server. The planned clip-on is a ~US$50 add-on to glasses they already own, not a separate S$10k+ device. The inclusion angle (#LeaveNoOneBehind) is the main one. We haven't measured energy or e-waste; don't claim numbers.

---

## Sources used for the deck numbers

| Claim | Source |
| --- | --- |
| 6,720 (2013) and 10,664 (2023) stroke episodes; +59% | NRDO Singapore Stroke Registry Annual Report 2023 ([infographic](https://isomer-user-content.by.gov.sg/737/928d2db7-6232-423c-a9e3-5b8a700b3cc4/Singapore%20Stroke%20Registry%20Infographic%202023.pdf); [Straits Times](https://www.straitstimes.com/singapore/health/more-stroke-cases-in-ageing-singapore-cases-also-climbing-among-the-young-due-to-poor-diet-lifestyle)) |
| 6,100 (2011) and 9,600 (2021); nearly 1 in 4 strokes under 60; up to 60% of survivors with long-term disabilities affecting walking, talking, swallowing | [MOH, SMS Janil Puthucheary, 4 Oct 2024](https://www.moh.gov.sg/newsroom/speech-by-dr-janil-puthucheary--senior-minister-of-state--ministry-of-health--at-the-20th-singapore-international-stroke-conference--4-october-2024/) |
| 60 of 147 people in the Singapore CP registry with inconsistent or limited communication even with familiar partners (CFCS IV–V) | [Ng et al., Ann Acad Med Singap 2021;50:111-8](https://annals.edu.sg/pdf/50VolNo2Feb2021/V50N2p111.pdf) (people with CP born after 1994; CFCS IV–V includes people who don't speak, who aren't Voca's users) |
| Voiceitt US$49.99/month, US$499.99/year, records phrases first | [Futurum 2023](https://futurumgroup.com/insights/voiceitt-launches-accessible-and-inclusive-voice-enabled-experience-app/), [Voiceitt](https://voiceitt.com/goto/chrome) |
| Meta Glasses from S$349, Ray-Ban Meta Gen 3 from S$669 (Singapore) | [The Tech Revolutionist, Sep 2026](https://thetechrevolutionist.com/2026/09/meta-ai-glasses-singapore-ray-ban-gen-3-pricing.html), [tech360.tv](https://www.tech360.tv/meta-ai-glasses-singapore-ray-ban-gen-3-muse) |
| Project Relate: 500 phrases, closed to new sign-ups | [Relate help](https://sites.research.google/relate/help/) |
| XIAO ESP32S3 Sense ~US$15 | [Seeed / distributor listings](https://jp.seeedstudio.com/XIAO-ESP32S3-Sense-p-5639.html) (US$14.90–19.99) |
| US$1 ≈ S$1.29 | [Wise, late Nov–early Dec 2026](https://wise.com/us/currency-converter/usd-to-sgd-rate/history) (1.289–1.296) |
| Eye-gaze $10–20k, calibration every use, minutes per sentence | Interview with two SLT students, 9 Dec 2026 (their account; not checked) |
| Gemini prices and token rules | [Gemini API pricing](https://aistudio.google.com/docs/pricing), [tokens](https://aistudio.google.com/docs/tokens) |
| ATF: up to 90%, lifetime cap S$40,000, PCHI ≤ S$4,800, therapist at a hospital/SSA applies, no consumables | [Enabling Guide: ATF](https://www.enablingguide.sg/im-looking-for-disability-support/assistive-technology/assistive-technology-fund), [ATF FAQ (4 Oct 2026)](https://www.enablingguide.sg/docs/default-source/default-document-library/assistive-technology-fund--website-faqs_may2025.pdf), checked 9 Dec 2026 |
| ELI Grant funds disability innovation; funded AiSee | [eli-grant.sg](https://www.eli-grant.sg/funded_projects/aisee-ai-driven-wearable-visual-assistant/) |
| Proloquo2Go S$349.98 | [Singapore App Store](https://apps.apple.com/sg/app/proloquo2go/id308368164), checked 9 Dec 2026 |
| ~US$4.50 a month | US$0.003 a turn (Q1) × 50 turns × 30 days |
| PDPA: consent for photos of identifiable people, incl. background | [PDPC Advisory Guidelines on Selected Topics, rev. 17 May 2022](https://www.pdpc.gov.sg/-/media/files/pdpc/pdf-files/advisory-guidelines/ag-on-selected-topics/advisory-guidelines-on-the-pdpa-for-selected-topics-17-may-2022.pdf), 4.5, 4.15 |
