# Research: aphasic / dysarthric speech data and recognition (2026-12-07)

## APROCSA dataset (langneurosci.org/aprocsa-dataset)
Vanderbilt Language Neuroscience Lab. 6 stroke survivors with aphasia (ages 46–72), long conversations with an investigator, rated by experts on 27 speech features (anomia, pauses, apraxia, dysarthria...).
- **Transcripts:** 6 CHAT files (`/files/aprocsa/dataset/aprocsa<ID>a.cha`), word-level timestamps, coded word errors (`said [: target] [* code]`).
- **Videos:** `https://lnl.app.vumc.org/aprocsa-dataset/<ID>.mp4` for IDs 1554, 1713, 1731, 1738, 1833, 1944. 0.5–1.2 GB each (4.5 GB total), not downloaded.
- **Local copy (git-ignored, not redistributed):** `data/datasets/aprocsa/`. Rebuild with the curl lines below, then `python3 scripts/parse-aprocsa.py`.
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
