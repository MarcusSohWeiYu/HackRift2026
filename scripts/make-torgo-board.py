#!/usr/bin/env python3
"""Real CP speech + a board, for scripts/context-ab.mjs. Picks 24 single-word TORGO recordings (people with
dysarthria from CP or ALS) by speaker severity, and draws for each a word board (8 words: the target + 7 of the
same kind, several sound-alike, shuffled) like a simple AAC board. Partner line: "Which one?".
Source: Hugging Face mirror neuronbit/torgo_full_dataset_with_id (it keeps the TORGO speaker id in the filename;
the mirror used by get-torgo.py doesn't). Severity per speaker as in TORGO ASR papers (Mengistu & Rudzicz 2011;
Joy & Umesh 2017). Boards are rendered with Google Chrome (headless) and converted to JPEG with sips. macOS only.
TORGO is free for academic, non-profit use and not for redistribution: everything goes to the git-ignored
data/datasets/torgo-board/. Usage: uv run --with pyarrow python scripts/make-torgo-board.py [parquet dir]"""
import io, json, os, random, subprocess, sys, urllib.request, wave
import pyarrow.parquet as pq

OUT = "data/datasets/torgo-board"
SRC = sys.argv[1] if len(sys.argv) > 1 else f"{OUT}/src"
CHROME = "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome"
URL = "https://huggingface.co/datasets/neuronbit/torgo_full_dataset_with_id/resolve/main/data/train-0000{}-of-00002.parquet"
SEVERITY = {"F01": "severe", "M01": "severe", "M02": "severe", "M04": "severe", "M05": "moderate-severe",
            "F03": "moderate", "F04": "mild", "M03": "mild"}
PER_SPEAKER = {"F01": 3, "M01": 3, "M02": 3, "M04": 3, "M05": 4, "F03": 4, "F04": 2, "M03": 2}
# 8 words per board, same kind; sound-alikes on purpose (hair/heart/hand/head, warm/storm, deer/bear, ...).
BOARDS = {
    "WHICH WAY?": ["Up", "Down", "Left", "Right", "Forward", "Back", "Stop", "Home"],
    "ANSWERS": ["Yes", "No", "Maybe", "Later", "Help", "Wait", "More", "Done"],
    "FOOD": ["Meat", "Fruit", "Cake", "Bread", "Corn", "Ham", "Jam", "Steak"],
    "CLOTHES": ["Jacket", "Hat", "Suit", "Boot", "Dress", "Coat", "Sock", "Scarf"],
    "PLACES": ["Park", "Farm", "Store", "Hotel", "City", "Hill", "Lake", "Bank"],
    "HOME": ["Chair", "Bed", "Floor", "Light", "Sheet", "Sink", "Door", "Stairs"],
    "ANIMALS": ["Goat", "Bear", "Deer", "Bug", "Kitten", "Bird", "Snake", "Duck"],
    "WEATHER": ["Warm", "Storm", "Rain", "Dark", "Cold", "Sun", "Wind", "Snow"],
    "BODY": ["Feet", "Knee", "Hair", "Heart", "Hand", "Head", "Arm", "Neck"],
}
DIGITS = ["Zero", "One", "Two", "Three", "Four", "Five", "Six", "Seven", "Eight", "Nine"]
TARGETS = {w.lower(): b for b, ws in BOARDS.items() for w in ws} | {d.lower(): "NUMBERS" for d in DIGITS}

os.makedirs(f"{OUT}/clips", exist_ok=True)
files = []
for i in (0, 1):
    p = f"{SRC}/{i}.parquet"
    if not os.path.exists(p):
        os.makedirs(SRC, exist_ok=True)
        print("downloading", p); urllib.request.urlretrieve(URL.format(i), p)
    files.append(p)
meta = [r | {"f": f} for f in files for r in pq.read_table(f, columns=["Filename", "Transcription"]).to_pylist()]

# Head-mic takes of the target words, per speaker; one random take per word, words not repeated within a speaker.
rng = random.Random(2026)
pool = {}
for r in meta:
    spk, word = r["Filename"][:3], r["Transcription"].strip().lower()
    if spk in SEVERITY and word in TARGETS and r["Filename"].endswith("headMic"):
        pool.setdefault(spk, {}).setdefault(word, []).append(r)
picks, used = [], {}
for spk, n in PER_SPEAKER.items():
    words = sorted(pool[spk]); rng.shuffle(words)
    # Spread over boards and over words: fewest uses first, then the shuffled order.
    words.sort(key=lambda w: used.get(w, 0) + used.get(TARGETS[w], 0))
    boards = set()
    for w in words:
        if len([p for p in picks if p["spk"] == spk]) == n: break
        if TARGETS[w] in boards: continue
        boards.add(TARGETS[w]); used[w] = used.get(w, 0) + 1; used[TARGETS[w]] = used.get(TARGETS[w], 0) + 1
        picks.append({"spk": spk, "word": w, "row": rng.choice(pool[spk][w])})

def render(cid, title, items):
    cells = "".join(f'<div style="background:#fff;color:#1d2a3a;border-radius:14px;padding:26px 0;text-align:center;font-size:40px;font-weight:700">{w}</div>' for w in items)
    html = f"""<!doctype html><html><body style="margin:0;background:#2b2b2b;font-family:Arial">
<div style="margin:30px auto;width:660px;background:#1d3b5a;border:12px solid #8a6a3b;padding:24px 34px">
<h1 style="text-align:center;color:#fff;font-size:44px;margin:0 0 20px">{title}</h1>
<div style="display:grid;grid-template-columns:1fr 1fr;gap:16px">{cells}</div></div></body></html>"""
    h, png, jpg = f"{OUT}/{cid}.html", f"{OUT}/{cid}.png", f"{OUT}/{cid}.jpg"
    open(h, "w").write(html)
    subprocess.run([CHROME, "--headless", "--disable-gpu", "--hide-scrollbars", f"--screenshot={png}", "--window-size=768,640", f"file://{os.getcwd()}/{h}"], check=True, capture_output=True)
    subprocess.run(["sips", "-s", "format", "jpeg", png, "--out", jpg], check=True, capture_output=True)
    os.remove(png); os.remove(h)

need = {p["row"]["Filename"]: p for p in picks}
for f in files:  # audio bytes for the picked rows only
    t = pq.read_table(f, columns=["Filename", "Audio"])
    for name, audio in zip(t.column("Filename").to_pylist(), t.column("Audio").to_pylist()):
        if name in need: need[name]["wav"] = audio["bytes"]

cases = []
for n, p in enumerate(picks):
    cid = f"w{n + 1:02d}"
    title = TARGETS[p["word"]]
    if title == "NUMBERS":
        others = [d for d in DIGITS if d.lower() != p["word"]]
        items = rng.sample(others, 7) + [p["word"].capitalize()]
    else:
        items = list(BOARDS[title])
    rng.shuffle(items)
    render(cid, title, items)
    with wave.open(io.BytesIO(p["wav"])) as w: dur = w.getnframes() / w.getframerate()
    subprocess.run(["ffmpeg", "-nostdin", "-y", "-loglevel", "error", "-i", "pipe:0", "-ar", "16000", "-ac", "1", "-c:a", "libopus", "-b:a", "32k", f"{OUT}/clips/{cid}.webm"], input=p["wav"], check=True)
    cases.append({"id": cid, "speaker": p["spk"], "severity": SEVERITY[p["spk"]], "source": p["row"]["Filename"], "dur": round(dur, 2),
                  "truth": p["word"], "board": [w.lower() for w in items], "audio": f"clips/{cid}.webm", "image": f"{cid}.jpg",
                  "pointing": False, "conversation": [{"who": "partner", "text": "Which one?"}]})
json.dump(cases, open(f"{OUT}/cases.json", "w"), indent=1)
print(f"{len(cases)} cases -> {OUT}/cases.json (≈{len(cases) * 4} Gemini calls for one A/B run)")
for c in cases: print(c["id"], c["speaker"], c["severity"], c["truth"], "|", " ".join(c["board"]))
