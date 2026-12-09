# Interview summary: SIT speech therapy students (Wed 9 Dec 2026)

AI summary notes (Wispr Flow) of the call with two Year 4 SIT Speech and Language Therapy students. Full transcript: [2026-12-09-slt-students-transcript.md](2026-12-09-slt-students-transcript.md).

**Read with care:**
- They are speech therapy **students**, not people with CP. Their experience comes from placements, including a CP school.
- The patient story (gestures, crying) is about a **stroke patient with aphasia**, not CP.
- We did **not** ask for permission to quote them or use clips. Ask before using names, quotes or video.

---

**In one line:** speech therapy students validated the CP smart-glasses idea for users with slurred but intact speech, flagged eye gaze devices as costly (10 to 20k), and pointed the team to ISAAC Singapore.

## Communication challenges and AAC

- People with speech impairments use AAC (alternative and augmentative communication): low tech like communication books, high tech like iPads or eye gaze devices.
- CP affects motor movement too, so pressing buttons or using equipment is harder for children with CP.
- High-tech AAC is less intuitive for older users unfamiliar with technology, and children may not understand what the device is for.
- A post-stroke patient with aphasia relied on gestures. His wife understood simple requests (food, water) but not emotions, which made him cry.
- Losing speech hits adults especially hard, because they used to be able to talk.

## Existing eye gaze devices

- Eye gaze works even if only the eyes can move. It's an iPad with an eye-tracking sensor that must be calibrated before every use.
- Devices cost a minimum of 10 to 20k, so CP schools loan them and children often can only use them in school.
- A sentence of about ten words can take a new user a few minutes to build.

## Smart glasses pitch and feedback

- **Concept:** Meta Ray-Ban style glasses combine a point-of-view camera (what the user points at) with slurred speech input to predict three sentence options.
  - Nod to confirm; the speaker on the glasses says the sentence.
  - Shake the head to rerun and get new options.
  - Free speech, not predefined phrases. Pitched as cheaper and hands-free.
- The students said **it can work for people whose speech is intact but unclear**. A similar app (possibly Google's) interprets slurred speech from recorded phrases.
- **Concerns:** only the wearer sees the glasses display; teaching children and elderly users; none of the three options being right.
- People with aphasia may still use their own voice, so an **on-off function for the speaker** was suggested.
- A **companion caregiver app** was proposed: add common phrases, store vision recordings for model training, and let caregivers monitor.
- Users who can only move their eyes are not the target. One idea was predicting options after a 1 to 2 second gaze on an object.

## Advice on target users and research

- Define the target audience and severity level first, since it determines which device functions are needed.
- Keep researching AAC devices already on the market to find gaps.
- Speak to people with CP who currently use devices. **ISAAC Singapore**, a volunteer-run AAC organisation, can be contacted by Instagram DM or email.

## Team debrief

- The caregiver app could log AI mistakes and corrections, so future predictions check past fixes first (a RAG approach).
- Interview snippets could go into the demo video to show the idea was validated (with permission). The team hopes to reach the top twelve.

## Next steps

- (Caitlyn) Think about supporting users who can only communicate through eye gaze.

## Decisions made

- **Target users:** limited motor ability but can move a bit, with a speech impairment yet able to mumble small words.
- **Glasses use a forward-facing camera only**, with no eye tracking.
