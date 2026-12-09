# Pitch text

Wording for the slides, the submission form and the demo. Keep it honest: only claim what's in the repo.

## The line

**Voca helps people with CP be understood, and never speaks a guess they haven't approved.**

Never say "Voca understands people with CP." It doesn't always: it proposes a sentence, and the person decides.

## Core value: independence

People speak for themselves with strangers when no carer is there to interpret, or when they don't want someone speaking for them.

## Lead with everyday errands

Ordering food at a hawker stall is the main story: the person looks at the menu, says what they want as well as they can, checks Voca's sentence, and Voca says it to the stall owner.

**Future uses, not now:** clinics, government counters and workplaces. Our accuracy and privacy aren't ready for medical or official use yet.

## Why a glasses camera

- Many users can't hold up a phone.
- A phone propped up facing the user points its back camera the wrong way. Glasses see what the person is looking at.
- **Planned, not built:** a clip-on for the person's own glasses, about US$50 in parts (possible price about $100). Today the camera is a laptop webcam or a phone.
- Head movement may shake the image. A phone on a wheelchair mount is an alternative camera.

## Safety

- By default every sentence waits for a Yes (a head movement or a button) before it's spoken. "Auto-speak clear speech" is an opt-in setting on the companion phone (D-042).
- Audio and images go to Google Gemini to work out the sentence. What we keep is in the README's Privacy section.

## Honest limits (say these)

- 4–5 of 12 right first try in an early informal test with the default model (clips of a speaker with CP from a public interview, D-040).
- Real dysarthric speech + a board (TORGO, 8 speakers with CP or ALS, 24 single words, one run): right first time 19/24 with an 8-word board vs 7/24 audio only; severe 8/12 vs 0/12. Say "with the choices in view, Voca picked the right word for 8 of 12 severe clips, up from 0", and always add "single words, one run". Never "Voca understands severe CP speech".
- Context (menu + conversation), 30 synthetic café orders, one run: 15/30 right first try with context vs 10/30 audio only; severe 3/10 vs 1/10. Within noise (n = 10 per level). Say "context changes the guesses, but doesn't yet reliably fix severe speech; that's why every sentence is confirmed."
- Learns with use, synthetic speech, one run: after a helper fixed each of 12 wrong sentences once, 7 of 12 new recordings were right first try, up from 1 of 12 (top 3: 2 → 8); 5 unrelated sentences unchanged. Best case: the fixes cover exactly the sentences tested. Say "after one fix per sentence", never "it learns your voice".
- The hearing step now uses a fixed seed (D-056): the same recording is heard the same way (10/10 vs 4/10). That's repeatability, not accuracy.
- Not yet tested with a real user with CP.
- User research so far: two speech therapy students (9 Dec), not people with CP. Quote them only as "a speech therapy student", and only after they agree.
- Running cost is Gemini API calls, about US$0.002–0.004 a turn (docs/QA-PREP.md Q1); "no subscription" doesn't mean free.
- Needs an internet connection and a Gemini API key; each turn takes a few seconds.

## Demo: ordering at a hawker stall

Run with `npm run demo:order -- <clip> <menu.jpg> "<what they meant>"`. It uses a **recorded** clip (the dashboard says "Recorded clip (not live)") through the real pipeline: panel ② shows what was heard without context, panel ③ the guess made with the menu, then a nod or Yes speaks it. **Reset** on the dashboard (or re-running the script) starts again. See README → Ways to demo.
