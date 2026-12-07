// Deterministic stand-in for Gemini when GEMINI_API_KEY is unset.
// Keyword-matches speechText against the lexicon and profile. Pure: no I/O.
// Relative imports so scripts/check-mock.ts can run it outside Next.
import lexicon from "../../../data/lexicon.json";
import type { Candidate, InterpretResult, Profile, Urgency } from "../types";

type Entry = { term: string; aliases: string[] };
type Modifier = (typeof lexicon.modifiers)[number];
type Drink = (typeof lexicon.drinks)[number];
type Draft = Omit<Candidate, "confidence">;

const MATCHED_CONFIDENCE = [0.78, 0.12, 0.05];
const FALLBACK_CONFIDENCE = [0.4, 0.3, 0.2];

// Sibling drink for the third candidate (the usual mix-up).
const SIBLING: Record<string, string> = { kopi: "kopi O", "kopi O": "kopi", "kopi C": "kopi", teh: "teh O", "teh O": "teh", "teh C": "teh", "teh tarik": "teh", Milo: "Milo dinosaur", "Milo dinosaur": "Milo" };

const NEED_SENTENCES: Record<string, string[]> = {
  water: ["Can I have some water, please?", "I'm thirsty.", "Can I have a cup of warm water, please?"],
  hungry: ["I'm hungry.", "Can I have something to eat, please?", "What's for lunch?"],
  toilet: ["I need to go to the toilet.", "Can you help me to the toilet, please?", "Where is the toilet?"],
  cold: ["I'm cold.", "Can I have a blanket, please?", "Please turn off the fan."],
  hot: ["I'm hot.", "Please turn on the fan.", "Can I have some cold water, please?"],
  "fan / aircon": ["Please turn on the fan.", "Please turn off the aircon.", "Please make it cooler."],
  "TV / remote": ["Can you pass me the TV remote, please?", "Please turn on the TV.", "Please change the channel."],
  "phone / call someone": ["Please call my daughter.", "Can you pass me my phone, please?", "I want to make a call."],
  medicine: ["I need my medicine.", "Is it time for my medicine?", "Can you pass me my pills, please?"],
  "tired / sleep": ["I'm tired.", "I want to sleep.", "I want to rest for a while."],
  "go out": ["I want to go out.", "Can we go for a walk?", "I want to go home."],
  help: ["Please help me.", "I need help now.", "Please call someone."],
};

function normalise(text: string, substitutions: Record<string, string>): string {
  const words = text.toLowerCase().replace(/[^\p{L}\p{N}]+/gu, " ").trim().split(" ");
  return ` ${words.map((w) => substitutions[w] ?? w).join(" ")} `;
}

// ASCII aliases match whole words; others (e.g. CJK input terms) match anywhere.
function has(text: string, alias: string): boolean {
  return /^[\x00-\x7f]+$/.test(alias) ? text.includes(` ${alias} `) : text.includes(alias);
}

function longestMatch<T extends { aliases: string[] }>(text: string, entries: T[]): T | undefined {
  let best: T | undefined;
  let bestLen = 0;
  for (const e of entries)
    for (const a of e.aliases) if (has(text, a) && a.length > bestLen) [best, bestLen] = [e, a.length];
  return best;
}

function drinkDraft(drink: Drink, mods: Modifier[], icon = drink.icon): Draft {
  const nameMods = mods.filter((m) => m.partOfName);
  const extras = mods.filter((m) => !m.partOfName);
  const name = [drink.term, ...nameMods.map((m) => m.term)].join(" ");
  return {
    text: `One ${name}${extras.map((m) => `, ${m.en}`).join("")}, please.`,
    icon,
  };
}

function drinkDrafts(text: string): Draft[] | undefined {
  const drink = longestMatch(text, lexicon.drinks);
  if (!drink) return;
  const mods = lexicon.modifiers.filter((m) => m.aliases.some((a) => has(text, a)));
  const nameMods = mods.filter((m) => m.partOfName);
  const sibling = lexicon.drinks.find((d) => d.term === SIBLING[drink.term]) ?? drink;
  return [
    drinkDraft(drink, mods),
    drinkDraft(drink, mods.length > nameMods.length ? nameMods : []),
    drinkDraft(sibling, nameMods),
  ];
}

function needDrafts(need: Entry & { icon: string }): Draft[] {
  const lines = NEED_SENTENCES[need.term] ?? [`I need the ${need.term}, please.`];
  return lines.map((text) => ({ text, icon: need.icon }));
}

function painDrafts(text: string, pointing: boolean): Draft[] {
  const part = longestMatch(text, lexicon.bodyParts);
  if (part)
    return [
      { text: `My ${part.term} hurts.`, icon: "🤕" },
      { text: `My ${part.term} is very painful. Please help me.`, icon: "🤕" },
      { text: `I'm not feeling well.`, icon: "🤒" },
    ];
  return [
    { text: pointing ? "It hurts here." : "I'm in pain.", icon: "🤕" },
    { text: "I'm not feeling well.", icon: "🤒" },
    { text: "Please help me.", icon: "🆘" },
  ];
}

function withConfidence(drafts: Draft[], confidence: number[]): Candidate[] {
  const unique = drafts.filter((d, i) => drafts.findIndex((x) => x.text === d.text) === i);
  return unique.slice(0, 3).map((d, i) => ({ ...d, confidence: confidence[i] }));
}

/** Profile prior: the usual orders, then the first common need. */
function profileDrafts(profile: Profile): Draft[] {
  const subs = profile.knownSubstitutions;
  const orders = profile.usualOrders.flatMap((o) => drinkDrafts(normalise(o, subs))?.[0] ?? []);
  const need = longestMatch(normalise(profile.commonNeeds[0] ?? "", subs), lexicon.dailyNeeds);
  return [...orders, ...(need ? needDrafts(need) : [])];
}

export function mockInterpret(input: { speechText?: string; pointing: boolean; profile: Profile }): InterpretResult {
  const { profile, pointing } = input;
  const speech = input.speechText?.trim() ?? "";
  const text = normalise(speech, profile.knownSubstitutions);
  const base = { source: "mock" as const, detected_object: pointing ? "(mock: image not analysed)" : "none" };

  let drafts: Draft[] | undefined;
  let urgency: Urgency = "none";
  let why = "";
  const need = longestMatch(text, lexicon.dailyNeeds);
  const food = longestMatch(text, lexicon.foods);

  // Priority: help > pain > drink > food > other daily needs.
  if (need?.term === "help") [drafts, urgency, why] = [needDrafts(need), "help", "Heard 'help'."];
  else if (need?.term === "pain" || (!need && longestMatch(text, lexicon.bodyParts)))
    [drafts, urgency, why] = [painDrafts(text, pointing), "discomfort", "Heard pain words."];
  else if ((drafts = drinkDrafts(text))) why = "Matched hawker drink terms.";
  else if (food) {
    drafts = [
      { text: `One ${food.term}, please.`, icon: food.icon },
      { text: `One ${food.term}, to take away, please.`, icon: food.icon },
      { text: `Two ${food.term}, please.`, icon: food.icon },
    ];
    why = "Matched a hawker food.";
  } else if (need) [drafts, why] = [needDrafts(need), `Matched daily need '${need.term}'.`];

  if (drafts) {
    const top = drafts[0].text;
    const usual = profile.usualOrders.find((o) => drinkDrafts(normalise(o, profile.knownSubstitutions))?.[0].text === top);
    return {
      ...base,
      transcript_guess: speech,
      profile_hint: usual ? `Usually orders ${usual}` : "none",
      candidates: withConfidence([...drafts, ...profileDrafts(profile)], MATCHED_CONFIDENCE),
      urgency,
      reasoning_short: `(mock) ${why}`,
    };
  }

  return {
    ...base,
    transcript_guess: speech || "(mock: audio not transcribed without GEMINI_API_KEY)",
    profile_hint: `Usual orders: ${profile.usualOrders.join(", ")}`,
    candidates: withConfidence(profileDrafts(profile), FALLBACK_CONFIDENCE),
    urgency: "none",
    reasoning_short: speech ? "(mock) No keyword matched; using profile prior." : "(mock) No speech text; using profile prior.",
  };
}
