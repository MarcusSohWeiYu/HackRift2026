import type { Lang } from "@/lib/types";

const PREFERRED: Record<Lang, string[]> = { en: ["en-SG", "en-GB", "en"], zh: ["zh-CN", "zh"] };

function voices(): Promise<SpeechSynthesisVoice[]> {
  const now = speechSynthesis.getVoices();
  if (now.length) return Promise.resolve(now);
  // Chrome loads voices async; don't wait more than 1 s.
  return new Promise((resolve) => {
    const done = () => resolve(speechSynthesis.getVoices());
    speechSynthesis.addEventListener("voiceschanged", done, { once: true });
    setTimeout(done, 1000);
  });
}

function pickVoice(all: SpeechSynthesisVoice[], lang: Lang) {
  for (const tag of PREFERRED[lang]) {
    const v = all.find((v) => v.lang.replace("_", "-").toLowerCase().startsWith(tag.toLowerCase()));
    if (v) return v;
  }
  return undefined;
}

/** Speak `text` aloud; resolves when speech ends. No-op on the server or without speechSynthesis. */
export async function speak(text: string, lang: Lang): Promise<void> {
  if (typeof window === "undefined" || !("speechSynthesis" in window) || !text) return;
  const voice = pickVoice(await voices(), lang);
  speechSynthesis.cancel();

  return new Promise((resolve, reject) => {
    const u = new SpeechSynthesisUtterance(text);
    u.lang = voice?.lang ?? PREFERRED[lang][0];
    if (voice) u.voice = voice;
    u.rate = 0.95;
    // Chrome sometimes never fires "end"; don't hang the pipeline.
    const guard = setTimeout(resolve, 3000 + text.length * 150);
    u.onend = () => {
      clearTimeout(guard);
      resolve();
    };
    u.onerror = (e) => {
      clearTimeout(guard);
      if (e.error === "interrupted" || e.error === "canceled") resolve();
      else {
        const err = new Error(`Speech failed: ${e.error}`);
        // Autoplay policy: speech needs a user gesture first, same as audio.
        if (e.error === "not-allowed") err.name = "NotAllowedError";
        reject(err);
      }
    };
    speechSynthesis.speak(u);
  });
}
