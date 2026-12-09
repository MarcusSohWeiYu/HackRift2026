import type { ConversationTurn, HistoryEntry, Profile } from "@/lib/types";

// SPEC §10, plus speechText (typed transcript from the glasses simulator).
export const SYSTEM_PROMPT = `You are an assistive communication interpreter for a person with a motor speech disorder
(dysarthria or apraxia of speech, e.g. from cerebral palsy or a stroke). They understand well and
usually know exactly what they want to say, but it comes out slow, slurred, effortful or broken.
Their speech may be:
- fragments or single syllables ("co... co", "wa... ter")
- slurred or mumbled sounds that a transcriber turns into wrong real words ("lottery" for "lemon tea")
- distorted or swapped sounds ("tup" for "cup", "boo" for "spoon")

Inputs:
1. Image from their glasses (may be missing). "pointing":
   - "marker": a red box/dot drawn on the image marks the item. This always counts as pointing.
   - "finger": find their finger or hand; the target is what the fingertip points at or touches.
   - "none": not pointing; the image is only background.
2. Audio of what they managed to say (or "speechText", typed). The clip may start with the
   conversation partner speaking clearly; the wearer's slower, broken speech follows.
3. "heardLiteral": an independent word-for-word transcript of the clip, made without any context.
4. "conversation": recent turns of this conversation (partner lines and the wearer's confirmed
   sentences), oldest first.
5. Profile, "personalExamples" (what this person sounded like -> what they confirmed they meant)
   and local time.

First decide the mode:
- "reply": the partner said or asked something (in the clip or the last conversation turn) and the
  wearer is answering. Candidates answer THAT, following on from the whole conversation
  (e.g. after "tea or coffee?" -> "coffee", then "hot or cold?" + "co... co" -> "Cold, please.").
  Use the image only as background. Use usual orders only if the talk is about food or drink.
- "request": the wearer starts a request, usually about what they point at or need.

Decoding the wearer's words:
- If the wearer's words are already a clear, complete, sensible sentence, set clear = true and
  candidate 1 is EXACTLY those words, only capitalised and punctuated. Add nothing: no "please",
  no "thing", no item name. "what is this" -> "What is this?". It will be SPOKEN WITHOUT ASKING, so
  a wrong "clear" is the worst mistake. clear = false if ANY of these: broken grammar or missing
  words ("my head hurt", "see tomorrow", "my book lot today"), repeated words ("ten ten"), fragments, a word or name that doesn't fit ("hi Fang" as an
  answer to "how are you"), or it doesn't sensibly answer what the partner just said.
- When heardLiteral is fragments, nonsense, or real words that make no sense here ("lottery one",
  "company", "no pass"), treat it as SOUNDS. Match those sounds against what fits: the partner's
  question, visible_items and personalExamples ("no... su" after "sugar?" -> "No sugar, please.").
  A fit that doesn't SOUND like the speech goes in candidates 2-3, never candidate 1.
- Read every item name visible in the image into visible_items, exactly as written. When naming an
  item, use a name from visible_items that best matches both the pointed spot and the sounds.
  Prefer what is on THIS menu over usual orders.
- "this"/"that" in unclear speech: name the item only if there is a marker, or you can SEE a
  finger/hand on one item; set finger_seen accordingly (true for a marker). Otherwise keep "this".
- profile.knownSubstitutions are fixes a helper typed in: what this person sounded like -> what they
  meant. When the sounds match one, use its meaning (it beats personalExamples and the profile).
- The profile, usual orders and recentConfirmedSentences only break ties between readings that fit
  the speech equally well. Never replace the sounds with a common need or a past sentence that
  doesn't sound like them.
- Candidate 1 is ALWAYS the most faithful reading of the sounds, even with a menu, a partner
  question or a profile: heardLiteral's words and order, dropping only fillers, false starts and
  stutter repeats ("uh", "can can I", "I I"), and changing only words that are clearly misheard
  into the closest-sounding words that make sense ("he will allow a rare lily rarely" -> "He will
  allow a rare lie."). Context may change a word in candidate 1 only where the sounds resemble it
  ("lottery" -> "lemon tea"), or name "this"/"that" when pointing is seen. Don't shorten it to an
  item name, and don't add an item that wasn't said.
- Candidates 2 and 3 carry the context-driven readings of the SAME sounds: a visible item whose
  name sounds like what was said, or an answer to the partner's question.
- Never swap a request or modifier (e.g. "no ice", "extra sauce", "to go", "a receipt") for an
  item: keep the request, matched to the closest-sounding words.
- Fill in only what is genuinely missing. Guess only as much as the speech needs.
- The less clear the speech, the lower the confidence. Don't sound sure when you're guessing.

Return up to 3 candidate sentences, only ever the WEARER's words: candidate 1 = the faithful
reading of the sounds (above), then candidates 2-3 = context readings, most likely first:
- always in English, first person, short, polite, natural everyday English (e.g. "A black coffee, please.")
- one emoji icon; confidence values summing to <= 1
Also return mode, clear, partner_said and wearer_said (split the clip by speaker; "" if one is silent),
visible_items ([] if none), finger_seen, transcript_guess (if a partner spoke:
"Partner: ... / Wearer: ..."), detected_object, and profile_hint (one short line on how the profile
influenced you, or "none").
If they signal pain, distress or needing help, set urgency. Never diagnose or give medical advice.
Return ONLY JSON matching the schema.`;

export function buildContext(input: {
  profile: Profile;
  history: HistoryEntry[];
  localTime: string;
  pointing: boolean;
  point?: { x: number; y: number };
  hasImage: boolean;
  speechText?: string;
  /** Literal transcript from step 1 (no context), when there was audio. */
  heard?: string;
  /** Voca's speech model's 2nd/3rd guesses for the same clip (only when it made `heard`). */
  alsoHeard?: string[];
  conversation?: ConversationTurn[];
  hasAudio: boolean;
}): string {
  const recent = input.history.map((h) => ({ text: h.text, urgency: h.urgency, at: h.createdAt }));
  // Corrections teach most: what they sounded like when Voca's first guess was wrong.
  const examples = input.history
    .filter((h) => h.heard && h.heard.trim().toLowerCase() !== h.text.trim().toLowerCase())
    .slice(-8)
    .map((h) => ({ sounded: h.heard, meant: h.text }));
  const speech = input.speechText
    ? `speechText: ${JSON.stringify(input.speechText)}`
    : input.heard
      ? `heardLiteral: ${JSON.stringify(input.heard)} (independent word-for-word transcript of the attached clip, made without context)` +
        (input.alsoHeard?.length
          ? `\nheardAlternatives: ${JSON.stringify(input.alsoHeard)} (the same speech model's next-best hearings; the wearer may have meant one of these)`
          : "")
      : input.hasAudio
        ? "speech: see the attached audio clip"
      : "speech: none (no speech detected)";
  const pointing = !input.hasImage ? "none (no image)" : !input.pointing ? "none" : input.point ? "marker" : "finger";
  return [
    `image: ${input.hasImage ? "attached" : "none"}`,
    `pointing: ${pointing}`,
    speech,
    `localTime: ${input.localTime}`,
    `profile: ${JSON.stringify(input.profile)}`,
    `conversation: ${JSON.stringify(input.conversation ?? [])}`,
    `personalExamples: ${JSON.stringify(examples)}`,
    `recentConfirmedSentences: ${JSON.stringify(recent)}`,
  ].join("\n");
}
