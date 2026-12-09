# Research: aphasic / dysarthric speech data and recognition (2026-12-07)

## APROCSA dataset (langneurosci.org/aprocsa-dataset)
Vanderbilt Language Neuroscience Lab. 6 stroke survivors with aphasia (ages 46–72), long conversations with an investigator, rated by experts on 27 speech features (anomia, pauses, apraxia, dysarthria...).
- **Transcripts:** 6 CHAT files (`/files/aprocsa/dataset/aprocsa<ID>a.cha`), word-level timestamps, coded word errors (`said [: target] [* code]`).
- **Videos:** `https://lnl.app.vumc.org/aprocsa-dataset/<ID>.mp4` for IDs 1554, 1713, 1731, 1738, 1833, 1944. 0.5–1.2 GB each (4.5 GB total), not downloaded.
- **License:** free for research, clinical and educational use with credit; **no commercial use and no redistribution** ([Ezzes et al. 2022](https://www.mdpi.com/2306-5729/7/11/148)). So the audio and transcripts are not committed. `npm run samples` rebuilds everything in `data/datasets/aprocsa/` (git-ignored) in about a minute.
  - `utterances.json`: 1,486 participant utterances with start/end ms.
  - `errors.json`: 177 coded word errors, e.g. "ʌnbrɛlə → umbrella", "he → she", "catched → caught".
- **Limits for Voca:** American English, chronic aphasia, mostly word-finding and grammar problems. Only 1 of 6 has (mild) dysarthria, so it under-represents Grandpa's mumbled speech. The participants gesture (`points:picture` in transcripts), which supports the pointing idea.

```bash
for id in 1554 1713 1731 1738 1833 1944; do
  curl -sL "https://langneurosci.org/files/aprocsa/dataset/aprocsa${id}a.cha" -o "data/datasets/aprocsa/aprocsa${id}a.cha"
done
```

## Other datasets
| Dataset | What | Access |
| --- | --- | --- |
| [AphasiaBank](https://aphasia.talkbank.org) | Largest aphasia corpus (video + CHAT); APROCSA is part of it | Free, but needs a TalkBank membership request (days) |
| [Speech Accessibility Project](https://speechaccessibilityproject.beckman.illinois.edu) | 400+ h impaired English speech, 524 speakers (Parkinson's, ALS, stroke...) | Data-use agreement; too slow for this week |
| [TORGO](https://www.cs.toronto.edu/~complingweb/data/TORGO/torgo.html) | Dysarthric speech (CP, ALS) + controls | Direct download |
| [UA-Speech](https://huggingface.co/datasets/resproj007/uaspeech_female) | Dysarthric single words; HF subsets exist | HF download |

## Recognising mumbled speech: existing solutions
| Option | Fit for Voca |
| --- | --- |
| **Gemini audio in (current)** | Already wired. It reasons over audio + image + profile together, which is what a mumble needs. Untested on real dysarthric audio. |
| [Voiceitt](https://voiceitt.com) | Commercial ASR built for non-standard speech, has an API; learns each user's speech (needs enrollment recordings). Best "existing product" match, access unknown in time. |
| Google Project Relate | Same idea from Google, consumer app, Android only, English; no API. |
| [Whisper LoRA for dysarthria](https://huggingface.co/jojo007unfi/whisper-moderate) | Open weights (mild / moderate / severe). Could run as a first pass, then Gemini interprets. Needs a GPU or slow on CPU. |
| Whisper + LLM correction ([arXiv 2410.12867](https://arxiv.org/abs/2410.12867)) | Same pattern as Voca: rough transcript → LLM predicts the intended sentence. Validates our design. |

**Recommendation:** keep Gemini as the interpreter (speech + pointing + scene + profile). Use APROCSA errors as eval cases and prompt examples. Stretch: try Voiceitt's API or the Whisper dysarthria LoRA as a transcript hint.

Output voice (text-to-speech) is not the hard part: the patient doesn't speak the output, Voca does (D-019). Personal-voice cloning is a later option.

## Test clips: conversation context (2026-12-08)
`python3 scripts/make-aprocsa-clips.py` cuts 6 short clips (one per participant, 5–9 s): the investigator asks "How do you think your speech is these days?" and the participant answers. Only those seconds are streamed from the videos. Output in `data/datasets/aprocsa/clips/` (WAV), `clips.json`, and `review.html` to check them by ear. A local Whisper pass matched all 6 cuts to their transcripts.

`node scripts/eval-clips.mjs` sends each clip (audio only, no image) to `/api/interpret` and prints what Voca heard and suggested. It needs `GEMINI_API_KEY`; it stops if it gets the mock.

The prompt now treats a clear second voice in the clip as the conversation partner and ranks the wearer's likely answers to what they said.

## Longer conversations + live demo (2026-12-08)
`scripts/make-aprocsa-long.py` cuts 6 clips of 25–40 s (5–16 turns), each ending on a participant reply. Review them in `data/datasets/aprocsa/review-long.html`.

Watch it run: `npm start`, then `npm run demo:clips -- 1731 --open` (any ids, none = all, `--short` for the 6 s clips). It plays the clip aloud, sends it to the server as a capture, and the dashboard fills in live; the terminal prints the real reply next to Voca's suggestion.

Results with Gemini (audio only, no picture):
| Clip | Real last reply | Voca's top suggestion |
| --- | --- | --- |
| 1554 | so that's great (after "I can drive now") | I can drive now. (0.95) |
| 1713 | well the main thing is my speech | The main thing I want to improve is my speech. (0.95) |
| 1731 | it's good (severe aphasia, gestures "wheelchair") | I do not need a wheelchair now. (0.85) on the second run; first run guessed "I need my wheelchair" |
| 1738 | I couldn't walk for three or four months | I feel very blessed by my recovery and I can walk now. (0.7) |
| 1833 | not spelling... word phrase (struggles to text) | It is harder for me to type and spell words. (0.85) |
| 1944 | p uh Pi Beta (name of a clinic) | I came here for therapy after my stroke. (0.65) |

Partner vs wearer was separated correctly in all 6. Meaning: 1713 and 1833 right; 1554 and 1944 fit the conversation but summarise earlier turns instead of the last reply; 1731 unstable between runs; 1738 got "couldn't walk" backwards.

## Real vs fake dysarthric speech (2026-12-08)
Two test sets, audio only (no picture, no conversation, so the hardest case), scored by word error rate (≤ 25% = understood):
- **Real:** `python3 scripts/get-torgo.py` downloads 30 read sentences from TORGO (people with CP/ALS) into `data/datasets/torgo/`. t01–t15 are mostly severe, t16–t30 milder. The sentences are odd read-aloud lines ("Alimony harms a divorced man's wealth"), so nothing can be guessed from meaning.
- **Fake:** `node scripts/make-fake-dysarthric.mjs` makes 24 everyday sentences × mild/moderate/severe with macOS voices: slow, pauses, slurred spelling ("watew", "pleashe"), broken starts, muffled. Gemini TTS was tried first and dropped: it read the style instructions aloud and smoothed out the slurring.
- Run: `node scripts/eval-speech.mjs data/datasets/torgo [label] [base url]` (or `data/datasets/fake`).

| Set | Understood (top-1) | Notes |
| --- | --- | --- |
| TORGO mild (15) | 11/15 | transcript alone 10/15 |
| TORGO severe (15) | 2/15 | no model hears these well without context |
| Fake mild / moderate / severe | 21/24 · 22/24 · 19/24 | fakes are much easier than real speech |

Hearing model (step 1 only, 30 TORGO clips, transcript ≤ 25% WER): flash-lite 13/30 at 1.2 s; gemini-4-hydrogen 16/30 at 4.9 s; gemini-4-carbon 14/30 at 5.8 s; gemini-3.8-flash 10/30 at 7.5 s. Severe speakers stay at 2–4/15 for every model.

## More realistic fake speech with Kokoro (2026-12-09)
`uv run --python 3.12 --with kokoro-onnx --with soundfile python scripts/make-fake-kokoro.py` makes 32 sentences (24 everyday + 8 ordering) × mild/moderate/severe in `data/datasets/fake-kokoro/` in about 2.5 min (the model, ~350 MB, downloads once). Listen in `review.html`. Changes from the macOS set: exact phonemes (dropped/glottal final stops, b→m and d→n, distorted s, weak k/g, drawn-out and nasal vowels, flat stress), short breath groups at uneven speeds with audible breaths instead of dead silence, and a nasal, breathy, shaky voice with room noise. `--from me.m4a severe` gives a real recording (e.g. a teammate speaking slowly) the same voice quality.

Realism check with local Whisper (small.en, free, no Gemini), share understood (WER ≤ 25%):
| Set | Mild | Moderate | Severe |
| --- | --- | --- | --- |
| Real TORGO | 14/15 | – | 3/15 |
| Old fake (macOS `say`) | 23/24 | 17/24 | 13/24 |
| New fake (Kokoro) | 28/32 | 9/32 | 2/32 |

The new severe and mild clips are about as hard as real ones; the old severe ones were far too easy. Spectrograms also match better (background noise and breaths in the gaps instead of digital silence). Still synthetic: not checked by a speech therapist, and not yet run through Gemini.

## Does context help? Menu + conversation A/B (2026-12-09)
Question: does the picture of the menu plus the partner's last line ("What would you like?") help Gemini understand slurred speech? **On this set, no.** Same server, same model, each clip run twice: audio only, then audio + menu image + conversation.

- **Clips:** synthetic dysarthric speech (Kokoro TTS with dysarthria-like distortion, `make-fake-kokoro.py`), **not real patients**. 10 café sentences × mild/moderate/severe = 30 (ordering: coffee with milk, iced lemon tea, chicken not fish, chicken rice, "I want this one"; partner "What would you like?"; follow-ups: less sugar, bill, takeaway, pay by card, no chilli; partner "Anything else?"). Plus 3 everyday sentences × 3 levels = 9 with a conversation turn only (no image).
- **Menus:** two drawn boards with 8 items each (drinks; rice & noodles), footer "Takeaway +$0.20 · Cards accepted". `node scripts/make-order-ab.mjs` builds `data/datasets/order-ab/` (git-ignored); `node scripts/context-ab.mjs data/datasets/order-ab <url>` runs it.
- **Run:** Gemini 3.5 Flash-Lite (default, `gemini-3.5-flash-lite`), one run, 156 Gemini API calls, isolated server with empty history. Correct = WER ≤ 25% against the intended sentence. Raw results: [eval-context-ab-2026-12-09.json](eval-context-ab-2026-12-09.json). Chart: [eval-context-chart.svg](eval-context-chart.svg).

Café set (n = 10 per level), top-1 / top-3 correct, average time per turn:
| Level | Audio only top-1 | top-3 | time | With menu + conversation top-1 | top-3 | time |
| --- | --- | --- | --- | --- | --- | --- |
| Mild | 8/10 | 8/10 | 3.3 s | 9/10 | 9/10 | 3.3 s |
| Moderate | 3/10 | 5/10 | 3.5 s | 4/10 | 5/10 | 3.3 s |
| Severe | 3/10 | 3/10 | 3.4 s | 1/10 | 2/10 | 3.4 s |
| **All 30** | **14/30** | **16/30** | 3.4 s | **14/30** | **16/30** | 3.3 s |

Everyday set (conversation only, n = 3 per level): audio only 6/9 top-1, with conversation 5/9.

What we saw:
- No overall gain: 14/30 both ways. Mild and moderate +1 each, severe −2. With n = 10 and one run these differences are noise, not a trend: even the context-free hearing step gave different transcripts for the same clip in the two passes (k12-mod: "oat milk light. A coffee with soy milk" vs "Our red light. A coffee with skim milk").
- With the menu, the model often **swaps what was said for a menu item**: "I want the chicken, not the fish" → "Chicken rice, please."; "I want this one" → "I would like the chicken rice"; severe "Less sugar, please" → "An iced lemon tea, please." This is the main way context hurt. It helped where the words were close to a menu line ("coffee with skim milk no sugar" → "Coffee with milk, no sugar, please."; "Can I pay is my card" → "Can I pay by card?" in top-3).
- The WER rule is strict: "No chili, please", "Take away, please" and "I am cold. Can I have a blanket?" count as wrong. With spelling and contractions normalised (chili/chilli, take away/takeaway, I'm/I am), top-1 is 18/30 audio only vs 16/30 with context. Same conclusion.
- Context did not slow it down (3.3–3.4 s either way).

Takeaway for the pitch: on synthetic clips, the image and conversation don't yet raise first-try accuracy; the prompt lets the menu override the words. Honest claim: "context changes the guesses, and the user confirms every sentence", not "context makes slurred speech understood". Next: tell the interpreter to keep the heard words and use the menu only to fix unclear ones, then re-run this set once (≈156 calls).

### Re-run after the prompt fix (2026-12-09, prompt v2, D-055)
Fix: candidate 1 is always the most faithful reading of the sounds (heard words and order, only clearly misheard words changed to the closest-sounding sensible words, fillers and stutter repeats dropped). The menu, conversation and profile may change a word in candidate 1 only where the sounds resemble it, or name "this" when pointing is seen. Readings driven by context (a menu item that sounds like the speech, an answer to the partner) go in candidates 2–3. Requests and modifiers are never swapped for an item.

- **Tuning:** 2 prompt drafts, each tried on the same 10 clips with context only (40 Gemini calls): k12-mod, k12-sev, k18-mod, k18-sev, k25-mod, k26-sev, k27-mod, k28-sev, k30-sev, k32-mil. These 10 are part of the 39-case set below, so the re-run is not a clean held-out test for them.
- **Re-run:** the same 39 cases, same model (Gemini 3.5 Flash-Lite), same scripts, one run, 156 calls. Raw results: [eval-context-ab-2026-12-09-v2.json](eval-context-ab-2026-12-09-v2.json). Chart (now v2): [eval-context-chart.svg](eval-context-chart.svg); the old chart is [eval-context-chart-v1.svg](eval-context-chart-v1.svg).

Café set (n = 10 per level), top-1 / top-3 correct (WER ≤ 25%):
| Level | Audio only v1 | Audio only v2 | With context v1 | With context v2 |
| --- | --- | --- | --- | --- |
| Mild | 8 / 8 | 7 / 7 | 9 / 9 | 9 / 9 |
| Moderate | 3 / 5 | 2 / 2 | 4 / 5 | 3 / 4 |
| Severe | 3 / 3 | 1 / 2 | 1 / 2 | 3 / 4 |
| **All 30** | **14 / 16** | **10 / 11** | **14 / 16** | **15 / 17** |

With spelling normalised (chili/chilli, take away/takeaway, I'm/I am), café top-1: audio only 18 → 12, with context 16 → 19. Everyday set (n = 9): audio only 6 → 6, with conversation 5 → 6. Average time per turn 2.8–3.7 s, no errors.

What changed:
- With context, the swap of the request for a menu item happened less often. Fixed: "Takeaway, please" (severe, heard "latte e coway please") was "Chicken rice, takeaway, please" and is now "Take away, please." (still wrong only on spelling); severe "Can I have the bill?" and "I want this one" are now right first time; severe "iced lemon tea" keeps "Can I have…".
- Still failing: severe "Less sugar, please" (heard "huge sugar on peas") → "Hot chocolate, please."; moderate "I want this one" (heard "I want the Shuan") → "I want the fish soup."; severe "Can I pay by card?" → "Chicken rice, please."; "I want the chicken, not the fish" → "I want the chicken rice, not the fish soup." (keeps the sentence now, but adds the item). With garbled severe speech the small model still falls back to menu items in candidate 1.
- Audio only got worse (14 → 10), although that condition has no menu or partner line. Most of the change is the hearing step: step 1 runs before the interpreter and is unchanged, yet its transcript differed between the two runs on 23 of 39 clips. Some losses do look like candidate 1 being too literal ("I went there. Or chicken not? Or the fish.", "And I want uh this one.").

Honest reading: in the same run, context now helps (15 vs 10 top-1; severe 3 vs 1), where v1 showed no gain. Against v1, with context moved only +1 top-1 (+3 normalised), which is within the run-to-run noise of a single run with n = 10 per level. Synthetic speech, one run, small n. Kept the prompt because it removes the failure that hurt most in v1 (context replacing the request) and the with-context condition is what the demo uses. Claim for the pitch: "with the menu and conversation, more of the hardest clips were understood first time in this run", not a general accuracy gain.

### Is the hearing step stable? (2026-12-09, D-056)
Step 1 (`transcribeAudio`, context-free transcript) gave a different transcript for the same clip in the two v2 passes on 23 of 39 clips. Test: 10 order-ab clips (k12-mod, k12-sev, k18-mod, k18-sev, k26-mod, k27-mod, k28-sev, k30-sev, k31-mod, k03-sev), step 1 called twice per clip per config, 60 calls, `node --env-file=.env.local scripts/hear-ab.mjs data/datasets/order-ab <ids>`. Raw: [eval-hear-ab-2026-12-09.json](eval-hear-ab-2026-12-09.json).

| Config | Same transcript both times | Mean WER vs truth | Median WER |
| --- | --- | --- | --- |
| Current (no sampling settings) | 4/10 | 115% | 90% |
| `temperature: 0` | 2/10 | 109% | 93% |
| `seed: 42` | **10/10** | 127% | 123% |

Google's notes for Gemini 3.6 Flash / 3.5 Flash-Lite say temperature, top_p and top_k are deprecated and ignored, which matches temperature 0 being no more stable. A fixed seed makes the same recording heard the same way. Accuracy: these are mostly moderate/severe clips and none of the 60 transcripts is within 25% WER, so the WER gap is the luck of one draw per clip (seed better on 2 clips, worse on 4, equal on 4), not a real loss. Kept the seed for step 1 only (D-056). It makes evals and replayed clips repeatable; it doesn't make new live speech any better heard.

## Learns with use: one helper fix (2026-12-09)
Question: after a helper corrects a wrong guess once on `/helper` ("sounds like → means", stored in the person's `knownSubstitutions`, D-045), is a **different recording** of the same sentence understood next time? Checked with live Gemini for the first time (before: offline mock only).

- **Clips:** the 12 sentences with a clip that failed top-1 with context in the v2 run above. For each, one clip made the fix and another level of the same sentence was tested: fix from moderate → test severe for k12, k18, k26, k28, k30, k31, k32, k03, k07; fix from severe → test moderate for k27, k29, k22.
- **How:** `node scripts/learn-ab.mjs data/datasets/order-ab <url>`. With no fixes stored, it runs each fix clip and each test clip ("before") and 5 no-harm clips, all with menu + partner line. It then saves 12 fixes through `POST /api/patients`, exactly as `/helper` does: the key is what Voca heard on the fix clip (`wearer_said`, as shown on `/helper`), the value is the intended sentence. Then it runs the test clips and the no-harm clips again ("after") and restores the patient. Isolated server (APFS clone, port 3220, empty history, `GEMINI_DAILY_CALLS=120`), Gemini 3.5 Flash-Lite with the step-1 seed (D-056), one run, 92 calls. Raw: [eval-learn-ab-2026-12-09.json](eval-learn-ab-2026-12-09.json). Chart: [eval-learning-chart.svg](eval-learning-chart.svg).

| Test clips (n = 12) | Before the fix | After one fix |
| --- | --- | --- |
| Top-1 (first try) | 1/12 | **7/12** |
| Top-3 (in the 3 choices) | 2/12 | **8/12** |

| Fix clip → test clip | Before (candidate 1) | After (candidate 1) |
| --- | --- | --- |
| k12-mod → k12-sev | Iced lemon tea, please. ✗ | I'd like a coffee with milk, no sugar, please. ✓ |
| k18-mod → k18-sev | I want chicken, not the veggie. ✗ | I want chicken rice, not the vegetable rice. ✗ |
| k26-mod → k26-sev | I want a one African rice, please. (top-3) | Chicken rice, please. ✓ |
| k27-sev → k27-mod | I want this one. ✓ | I want this one, please. ✓ |
| k28-mod → k28-sev | Two sugar, please. ✗ | Two sugars, please. ✗ |
| k29-sev → k29-mod | Just the bill, please. ✗ | Can I have the bill? ✓ |
| k30-mod → k30-sev | Fried noodles, please. ✗ | Chicken rice, please. ✗ |
| k31-mod → k31-sev | Chicken rice, please. ✗ | Can I pay by card? ✓ |
| k32-mod → k32-sev | No chili, please. ✗ (spelling) | No chili, please. ✗ (spelling) |
| k03-mod → k03-sev | Lean her back, please. ✗ | My back hurts a lot today. ✓ |
| k07-mod → k07-sev | I'm cold. A blanket, please. ✗ | I'm cold, can I have a blanket? ✓ |
| k22-sev → k22-mod | I want to lie down, please. ✗ | I want to lie down. (right one is #2) |

**No-harm:** 5 clips of sentences with no fix (k25-mod, k25-sev "Can I have an iced lemon tea, please?"; k04-mod "Can you open the window?", k09-mod "What time is it?", k19-mod "How much is this one?" from the fake-kokoro set, given the food menu + "Anything else?"), run before and after the fixes were stored. Top-1 4/5 both times, and **none of the 10 answers turned into a fixed sentence** (k19 "How much is this one?" stayed, next to the fix for "I want this one").

Caveats, read before quoting:
- **Synthetic speech** (Kokoro + distortion), not real patients; one run; n = 12. The interpreter isn't seeded, so a single clip can flip between runs.
- **Best case for the fixes:** the 12 stored fixes are exactly the 12 sentences tested, so the model had a short list of this person's sentences to pick from. Part of the gain is likely "the profile now lists what this person says", not matching the sounds. 3 fixes even map a clean transcript to itself ("My back hurts a lot today." → same) because the fix clip was heard well this time; a real helper wouldn't type those, yet k03-sev still came right.
- No test clip was heard exactly like a fix, so the server's exact-match rule (`applyFix`) never fired; every gain came from the prompt reading the fixes.
- The fix was made whether or not the fix clip itself was wrong in this run (5 of 12 were wrong).
- WER ≤ 25% is strict on spelling: "No chili, please." counts as wrong although the fix said "No chilli, please."
- Not tested: many fixes for many different sentences (does a long list start pulling unrelated speech?), and fixes made weeks earlier for a voice that changed.

Honest claim: "In a test with synthetic slurred speech, after a helper corrected each sentence once, Voca got 7 of 12 new recordings of those sentences right first time, up from 1 of 12, without changing unrelated sentences."

## Real CP speech + a board (2026-12-09)
Every context result above is on synthetic speech. This is the first context test on **real** dysarthric speech: single words read by TORGO speakers, with and without a word board in view (like a simple AAC board or menu).

- **Clips:** 24 single-word recordings (head-worn mic) from all 8 TORGO dysarthric speakers, picked at random (fixed seed) among the words that fit a board, no word repeated within a speaker and at most one per board per speaker. Severity per speaker as used in TORGO ASR papers (Mengistu & Rudzicz 2011; Joy & Umesh 2017), not our own rating: severe F01, M01, M02, M04 (3 words each, 12); moderate-severe M05 (4); moderate F03 (4); mild F04, M03 (2 each, 4). TORGO's speakers have CP or ALS; it read the words off a screen.
- **Boards:** 9 drawn boards of 8 words, white tiles in a 2 × 4 grid with a title: WHICH WAY? (up, down, left, right, forward, back, stop, home), ANSWERS (yes, no, maybe, later, help, wait, more, done), FOOD (meat, fruit, cake, bread, corn, ham, jam, steak), CLOTHES (jacket, hat, suit, boot, dress, coat, sock, scarf), PLACES (park, farm, store, hotel, city, hill, lake, bank), HOME (chair, bed, floor, light, sheet, sink, door, stairs), ANIMALS (goat, bear, deer, bug, kitten, bird, snake, duck), WEATHER (warm, storm, rain, dark, cold, sun, wind, snow), BODY (feet, knee, hair, heart, hand, head, arm, neck); NUMBERS = the target digit + 7 random other digits, as words. Distractors are the same kind of thing as the target, several on purpose sound alike (hair/heart/hand/head, warm/storm, deer/bear, cake/steak, coat/boot, ham/jam). The order is shuffled per case, so position gives nothing away; all tiles look the same.
- **Run:** `uv run --with pyarrow python scripts/make-torgo-board.py` builds `data/datasets/torgo-board/` (git-ignored) from the Hugging Face mirror `neuronbit/torgo_full_dataset_with_id` (it keeps the speaker id; the mirror in `get-torgo.py` doesn't). Then `node scripts/context-ab.mjs data/datasets/torgo-board <url>`: each clip audio only, then audio + board image + partner line "Which one?". Gemini 3.5 Flash-Lite, step-1 seed (D-056), isolated APFS clone on port 3230, empty history, `GEMINI_DAILY_CALLS=100`, one run, **96 Gemini calls**, no errors. Cases (ids, source file, word, board): [eval-real-cases-2026-12-09.json](eval-real-cases-2026-12-09.json); raw results: [eval-real-ab-2026-12-09.json](eval-real-ab-2026-12-09.json); chart: [eval-real-chart.svg](eval-real-chart.svg).
- **Scoring:** a candidate is right if it contains the target word and no other word from that case's board (case and punctuation ignored, digits read as words, a plural "s" dropped), so "Bread, please." counts and "Bed or bread?" doesn't. Added to `context-ab.mjs` for cases with a `board`; other sets still use WER ≤ 25%.

| Speakers (severity) | n | Audio only top-1 | top-3 | With board top-1 | top-3 |
| --- | --- | --- | --- | --- | --- |
| F01, M01, M02, M04 (severe) | 12 | 0/12 | 0/12 | **8/12** | 9/12 |
| M05 (moderate-severe) | 4 | 1/4 | 1/4 | 4/4 | 4/4 |
| F03 (moderate) | 4 | 3/4 | 3/4 | 3/4 | 3/4 |
| F04, M03 (mild) | 4 | 3/4 | 3/4 | 4/4 | 4/4 |
| **All** | **24** | **7/24** | **7/24** | **19/24** | **20/24** |

Average time per turn: 3.3 s audio only, 4.1 s with the board.

What happened:
- The hearing step (seeded, no context) gave the same transcript in both passes for all 24 clips, so the gain comes from the interpreter reading the board. Severe wins, heard → chosen: "Well" → Left, "Dew" → Two, "Yeah" → Yes, "book" → Boot, "God" → Dark, "Yeah" → Chair, "Boy" → Four, "ni" → Knee. Most are close in sound; "Yeah" → Chair and "Boy" → Four are loose, so some of the gain is the board narrowing 8 options rather than hearing.
- Guessing one board word at random gets 1 in 8 (3/24 expected; 1.5/12 for severe). Severe 8/12 is far above that (chance of ≥ 8/12 by guessing ≈ 0.00002).
- Failures with the board: "goat" heard "go" → "Go" (Goat is #2), "feet" heard "three" → "Three", "city" heard "Yay" → "Lake / Park", "corn" heard "Roll" → "Roll / Bread / Ham", "down" heard "Go" → "Go." (D-055 keeps candidate 1 faithful to the sounds, so a heard word that isn't on the board can stay first).
- Audio only is scored strictly: "Dear." for deer and "Yeah." for yes count as wrong. Counting those, audio only is 9/24 (severe 1/12); the conclusion is the same.

Caveats, read before quoting:
- **Single words on an 8-word board are much easier than sentences.** It's a closed set of 8, like an AAC board or a short menu; the board title also names the category. This doesn't show that context fixes open, free sentences (the synthetic café test above found a small, noisy gain there).
- Read speech: each speaker read the word off a screen in a lab, not a real request in a conversation.
- One run, n = 24; moderate-severe, moderate and mild are 4 clips each from 1–2 speakers. Severity comes from the literature, not from our assessment.
- Board words were picked from words TORGO recorded, and one run per case; the interpreter isn't seeded, so single cases can flip.
- **Licence:** TORGO is "free for academic (non-profit) purposes", and publications must cite Rudzicz, Namasivayam & Wolff 2012 (Language Resources and Evaluation 46(4):523–541). The page gives no right to redistribute, so the audio stays in the git-ignored `data/datasets/torgo-board/`; the repo has only the build script, case ids/words and the results. This is a non-commercial hackathon evaluation; a commercial product would need permission.

Honest claim: "On real recordings of people with dysarthria from CP or ALS, with an 8-word board in view, Voca picked the right word first time for 8 of 12 severe clips, up from 0 of 12 with audio alone (24 clips, one run, single words)."
