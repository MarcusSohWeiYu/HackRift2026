# Fake dysarthric speech, more realistic than make-fake-dysarthric.mjs (NOT real patients).
# Kokoro (open TTS, runs locally, free) is given exact phonemes, so the slurring is said as written
# instead of being "fixed" by the voice. Mimics spastic dysarthria (CP): slow, uneven pace in short
# breath groups with audible breaths, weak or dropped consonants, nasal b->m / d->n, distorted s,
# drawn-out vowels, flat pitch (stress removed), broken starts; then a nasal, breathy, shaky voice in a room.
#
#   uv run --with kokoro-onnx --with soundfile python scripts/make-fake-kokoro.py            # all sentences
#   uv run --with kokoro-onnx --with soundfile python scripts/make-fake-kokoro.py --from me.m4a severe
# The second form skips TTS and gives a real recording (e.g. a teammate speaking slowly) the same voice quality.
# Output: data/datasets/fake-kokoro/<id>.webm + .wav + cases.json. Model (~350 MB) downloads once to data/datasets/kokoro/.
import json, random, re, subprocess, sys, urllib.request
from pathlib import Path
import numpy as np, soundfile as sf

OUT, MODEL = Path("data/datasets/fake-kokoro"), Path("data/datasets/kokoro")
SR = 24000
S = ["Can I have some water, please?", "I need to go to the toilet.", "My back hurts a lot today.", "Can you open the window?",
     "I want to go home now.", "Please call my mum.", "I'm cold, can I have a blanket?", "Turn on the TV, please.", "What time is it?",
     "I'm hungry, can we eat soon?", "Can you help me with my jacket?", "I'd like a coffee with milk, no sugar.", "Thank you very much.",
     "Where is the bathroom?", "I don't feel well.", "Can you charge my phone?", "Let's go to the park.", "I want the chicken, not the fish.",
     "How much is this one?", "See you tomorrow.", "Can you move my chair closer to the table?", "I'm tired, I want to lie down.",
     "Is my sister coming today?", "Please don't rush me.",
     # ordering (demo)
     "Can I have an iced lemon tea, please?", "One chicken rice, please.", "I want this one.", "Less sugar, please.",
     "Can I have the bill?", "Takeaway, please.", "Can I pay by card?", "No chilli, please."]
LEVELS = {  # p = how often each sound change happens; group = words per breath; speed = Kokoro speed range
    "mild":     dict(p=0.2,  group=(3, 4), speed=(0.8, 0.95),  gap=(0.15, 0.35), breath=0.3,
                     af="equalizer=f=350:t=q:w=1:g=3,equalizer=f=3000:t=q:w=1.5:g=-4,vibrato=f=5:d=0.04", air=0.008),
    "moderate": dict(p=0.45, group=(2, 3), speed=(0.65, 0.85), gap=(0.3, 0.6),  breath=0.6,
                     af="equalizer=f=350:t=q:w=1:g=5,equalizer=f=2800:t=q:w=1.5:g=-8,lowpass=f=3800,vibrato=f=5:d=0.1,tremolo=f=4:d=0.15", air=0.015),
    "severe":   dict(p=0.7,  group=(1, 2), speed=(0.5, 0.7),   gap=(0.45, 0.9), breath=0.9,
                     af="equalizer=f=350:t=q:w=1:g=7,equalizer=f=2600:t=q:w=1.5:g=-10,lowpass=f=3000,vibrato=f=6:d=0.18,tremolo=f=4:d=0.25", air=0.025),
}
VOICES = ["am_adam", "bm_george", "af_sarah", "am_michael", "bf_emma", "bm_lewis", "af_nicole", "am_eric"]
VOWEL = "aeiouæɐɑɒɔəɚɛɜɪʊʌᵻ"
rnd = random.Random(11)


def slur(ph: str, p: float) -> str:
    """One word's phonemes -> slurred phonemes (every symbol used is in Kokoro's vocab)."""
    ch = lambda q: rnd.random() < q
    if ch(p): ph = re.sub(r"^([ptkbdɡsf])[lɹ]", r"\1", ph)          # cluster reduced: please -> pease
    if ch(p): ph = re.sub(r"^s([ptkmn])", r"\1", ph)                # st -> t
    if ch(p * 0.6): ph = re.sub(r"[tdkɡpb]$", rnd.choice(["", "ʔ"]), ph)  # final stop dropped or glottal
    if ch(p * 0.4): ph = ph.replace("b", "m").replace("d", "n")    # hypernasal
    if ch(p * 0.5): ph = ph.replace("s", rnd.choice(["ʃ", "θ"])).replace("z", "ð")  # distorted s
    if ch(p * 0.5): ph = ph.replace("ɹ", "w")
    if ch(p * 0.3): ph = ph.replace("k", "x").replace("ɡ", "ɣ")    # weak closure
    if ch(p * 0.4): ph = ph.replace("t", "ɾ")
    if ch(p): ph = ph.replace("ˈ", "").replace("ˌ", "")            # flat pitch
    out = ""
    for c in ph:                                                   # drawn-out / nasal / central vowels
        out += "ə" if c in VOWEL and ch(p * 0.15) else c
        if c in VOWEL and ch(p * 0.4): out += "ː"
        if c in VOWEL and ch(p * 0.2): out += "̃"
    return out


def breath(lv) -> np.ndarray:
    n = int(SR * rnd.uniform(0.25, 0.45))
    noise = np.convolve(np.random.default_rng(rnd.randint(0, 9999)).normal(size=n), np.ones(8) / 8, "same")
    return (noise * np.sin(np.linspace(0, np.pi, n)) * 0.04).astype(np.float32)


def speak(kokoro, text: str, lv, voice: str) -> np.ndarray:
    words = [w for w in kokoro.tokenizer.phonemize(text, lang="en-us").replace(",", "").replace(".", "").replace("?", "").split() if w]
    words = [slur(w, lv["p"]) for w in words]
    parts, i = [], 0
    while i < len(words):
        g = words[i:i + rnd.randint(*lv["group"])]
        i += len(g)
        if len(g[0]) > 3 and rnd.random() < lv["p"] * 0.4:        # broken start: "w… wɔːɾɚ"
            g = [g[0][:2] + "…"] + g
        audio, _ = kokoro.create(" ".join(g), voice=voice, speed=rnd.uniform(*lv["speed"]), is_phonemes=True)
        parts.append(audio)
        if i < len(words):
            if rnd.random() < lv["breath"]: parts.append(breath(lv))
            parts.append(np.zeros(int(SR * rnd.uniform(*lv["gap"])), np.float32))
    return np.concatenate(parts)


def voice_quality(src: Path, dst: Path, lv, slow=False):
    """Nasal, breathy, shaky voice, trailing off, in a room with a little noise."""
    tempo = "atempo=0.8," if slow else ""
    graph = (f"[0:a]aformat=sample_rates={SR}:channel_layouts=mono,{tempo}asplit[v][b];"
             f"anoisesrc=c=white:r={SR}:a=1[n];[b][n]amultiply,highpass=f=1200,volume={lv['air'] * 10}[air];"
             f"[v][air]amix=inputs=2:duration=first:normalize=0,{lv['af']},volume='max(0.55,1-0.05*t)':eval=frame[s];"
             f"anoisesrc=c=brown:r={SR}:a=0.004[room];[s][room]amix=inputs=2:duration=first:normalize=0,aecho=0.8:0.5:35:0.12,"
             "loudnorm=I=-20:TP=-2,aformat=sample_rates=16000:channel_layouts=mono[o]")
    run = lambda *a: subprocess.run(["ffmpeg", "-nostdin", "-y", "-loglevel", "error", "-i", str(src), "-filter_complex", graph, "-map", "[o]", *a], check=True)
    run(str(dst.with_suffix(".wav")))
    run("-c:a", "libopus", "-b:a", "32k", str(dst.with_suffix(".webm")))


def model():
    from kokoro_onnx import Kokoro
    MODEL.mkdir(parents=True, exist_ok=True)
    base = "https://github.com/thewh1teagle/kokoro-onnx/releases/download/model-files-v1.0/"
    for f in ["kokoro-v1.0.onnx", "voices-v1.0.bin"]:
        if not (MODEL / f).exists():
            print("downloading", f); urllib.request.urlretrieve(base + f, MODEL / f)
    return Kokoro(str(MODEL / "kokoro-v1.0.onnx"), str(MODEL / "voices-v1.0.bin"))


if __name__ == "__main__":
    OUT.mkdir(parents=True, exist_ok=True)
    if "--from" in sys.argv:
        src = Path(sys.argv[sys.argv.index("--from") + 1]); level = sys.argv[-1] if sys.argv[-1] in LEVELS else "moderate"
        voice_quality(src, OUT / f"{src.stem}-{level}", LEVELS[level], slow=True)
        print("->", OUT / f"{src.stem}-{level}.webm"); sys.exit()
    kokoro, cases, tmp = model(), [], OUT / "tmp.wav"
    for i, truth in enumerate(S):
        for name, lv in LEVELS.items():
            cid, voice = f"k{i + 1:02d}-{name[:3]}", VOICES[(i * 3 + len(name)) % len(VOICES)]
            sf.write(tmp, speak(kokoro, truth, lv, voice), SR)
            voice_quality(tmp, OUT / cid, lv)
            cases.append({"id": cid, "truth": truth, "voice": voice, "level": name})
    tmp.unlink()
    (OUT / "cases.json").write_text(json.dumps(cases, indent=1))
    (OUT / "review.html").write_text("<meta charset=utf-8><title>Fake dysarthric speech</title><body style='font:16px system-ui'>" + "".join(
        f"<p>{c['id']} · {c['level']} · {c['truth']}<br><audio controls preload=none src='{c['id']}.wav'></audio>" for c in cases))
    print(len(cases), "clips ->", OUT, "(listen: review.html)")
