// Deterministic stand-in for Gemini when GEMINI_API_KEY is unset.
// Keyword-matches speechText against the lexicon and profile. Pure: no I/O.
// Relative imports so scripts/check-mock.ts can run it outside Next.
import lexicon from "../../../data/lexicon.json";
import type { Candidate, InterpretResult, Profile, Urgency } from "../types";

type Entry = { term: string; zh: string; aliases: string[] };
type Modifier = (typeof lexicon.modifiers)[number];
type Drink = (typeof lexicon.drinks)[number];
type Draft = Omit<Candidate, "confidence">;

const MATCHED_CONFIDENCE = [0.78, 0.12, 0.05];
const FALLBACK_CONFIDENCE = [0.4, 0.3, 0.2];

// Sibling drink for the third candidate (the usual mix-up).
const SIBLING: Record<string, string> = { kopi: "kopi O", "kopi O": "kopi", "kopi C": "kopi", teh: "teh O", "teh O": "teh", "teh C": "teh", "teh tarik": "teh", Milo: "Milo dinosaur", "Milo dinosaur": "Milo" };

const NEED_SENTENCES: Record<string, [string, string][]> = {
  water: [["Can I have some water, please?", "可以给我一些水吗？"], ["I'm thirsty.", "我口渴。"], ["Can I have a cup of warm water, please?", "可以给我一杯温水吗？"]],
  hungry: [["I'm hungry.", "我饿了。"], ["Can I have something to eat, please?", "可以给我一点吃的吗？"], ["What's for lunch?", "午餐吃什么？"]],
  toilet: [["I need to go to the toilet.", "我要上厕所。"], ["Can you help me to the toilet, please?", "可以扶我去厕所吗？"], ["Where is the toilet?", "厕所在哪里？"]],
  cold: [["I'm cold.", "我觉得冷。"], ["Can I have a blanket, please?", "可以给我一条毯子吗？"], ["Please turn off the fan.", "请关掉风扇。"]],
  hot: [["I'm hot.", "我觉得热。"], ["Please turn on the fan.", "请开风扇。"], ["Can I have some cold water, please?", "可以给我一些冷水吗？"]],
  "fan / aircon": [["Please turn on the fan.", "请开风扇。"], ["Please turn off the aircon.", "请关冷气。"], ["Please make it cooler.", "请调凉一点。"]],
  "TV / remote": [["Can you pass me the TV remote, please?", "可以把电视遥控器给我吗？"], ["Please turn on the TV.", "请打开电视。"], ["Please change the channel.", "请换台。"]],
  "phone / call someone": [["Please call my daughter.", "请打电话给我女儿。"], ["Can you pass me my phone, please?", "可以把我的手机给我吗？"], ["I want to make a call.", "我想打电话。"]],
  medicine: [["I need my medicine.", "我要吃药。"], ["Is it time for my medicine?", "是吃药的时间了吗？"], ["Can you pass me my pills, please?", "可以把我的药给我吗？"]],
  "tired / sleep": [["I'm tired.", "我累了。"], ["I want to sleep.", "我想睡觉。"], ["I want to rest for a while.", "我想休息一下。"]],
  "go out": [["I want to go out.", "我想出去。"], ["Can we go for a walk?", "我们可以去散步吗？"], ["I want to go home.", "我想回家。"]],
  help: [["Please help me.", "请帮帮我。"], ["I need help now.", "我现在需要帮忙。"], ["Please call someone.", "请叫人来。"]],
};

function normalise(text: string, substitutions: Record<string, string>): string {
  const words = text.toLowerCase().replace(/[^\p{L}\p{N}]+/gu, " ").trim().split(" ");
  return ` ${words.map((w) => substitutions[w] ?? w).join(" ")} `;
}

// ASCII aliases match whole words; CJK aliases match anywhere (no spaces in Chinese).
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
  const zhName = (nameMods.some((m) => m.term === "peng") ? "冰" : "") + drink.zh;
  const zhExtras = mods.filter((m) => m.term !== "peng").map((m) => m.zh);
  return {
    text: `One ${name}${extras.map((m) => `, ${m.en}`).join("")}, please.`,
    text_zh: ["一杯" + zhName, ...zhExtras, "谢谢。"].join("，"),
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
  const lines = NEED_SENTENCES[need.term] ?? [[`I need the ${need.term}, please.`, `我需要${need.zh}。`]];
  return lines.map(([text, text_zh]) => ({ text, text_zh, icon: need.icon }));
}

function painDrafts(text: string, pointing: boolean): Draft[] {
  const part = longestMatch(text, lexicon.bodyParts);
  if (part)
    return [
      { text: `My ${part.term} hurts.`, text_zh: `我的${part.zh}痛。`, icon: "🤕" },
      { text: `My ${part.term} is very painful. Please help me.`, text_zh: `我的${part.zh}很痛，请帮我。`, icon: "🤕" },
      { text: `I'm not feeling well.`, text_zh: "我不舒服。", icon: "🤒" },
    ];
  return [
    { text: pointing ? "It hurts here." : "I'm in pain.", text_zh: pointing ? "这里痛。" : "我很痛。", icon: "🤕" },
    { text: "I'm not feeling well.", text_zh: "我不舒服。", icon: "🤒" },
    { text: "Please help me.", text_zh: "请帮帮我。", icon: "🆘" },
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
      { text: `One ${food.term}, please.`, text_zh: `一份${food.zh}，谢谢。`, icon: food.icon },
      { text: `One ${food.term}, to take away, please.`, text_zh: `一份${food.zh}，打包，谢谢。`, icon: food.icon },
      { text: `Two ${food.term}, please.`, text_zh: `两份${food.zh}，谢谢。`, icon: food.icon },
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
