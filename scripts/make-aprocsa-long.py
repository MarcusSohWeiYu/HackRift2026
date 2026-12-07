"""Cuts longer (25-40 s) multi-turn conversation clips from the APROCSA videos, one per participant.

Usage: python3 scripts/make-aprocsa-long.py   (run make-aprocsa-clips.py's prerequisites first)
Each clip starts at an investigator question after the first 2 minutes, runs through several turns,
and ends on a participant reply. That last reply is what Voca should work out.
Writes data/datasets/aprocsa/clips/long-<id>.wav, clips-long.json and review-long.html.
"""
import html, json, os, re, subprocess, glob

HERE = os.path.dirname(os.path.abspath(__file__))
ns = {"__file__": os.path.join(HERE, "parse-aprocsa.py")}
src = open(ns["__file__"], encoding="utf-8").read()
exec(src.split("utterances, errors = [], []")[0], ns)  # reuse clean() and turns()
clean, turns = ns["clean"], ns["turns"]

DIR = os.path.join(HERE, "..", "data", "datasets", "aprocsa")
OUT = os.path.join(DIR, "clips")
VIDEO = "https://lnl.app.vumc.org/aprocsa-dataset/{}.mp4"
TIME = re.compile(r"\x15?(\d+)_(\d+)\x15?\s*$")
MIN_MS, MAX_MS, SKIP_MS, MAX_GAP_MS = 25_000, 40_000, 120_000, 4_000


def timed(path):
    out = []
    for speaker, text in turns(path):
        m = TIME.search(text)
        body = clean(text[: m.start()]) if m else ""
        if m and body not in {"", ".", "?", "!"}:
            out.append({"speaker": "Partner" if speaker.startswith("INV") else "Wearer" if speaker == "PAR" else speaker,
                        "text": body, "start": int(m[1]), "end": int(m[2])})
    return out


def window(ts):
    """First run of contiguous turns: starts on a partner question, 25-40 s, >= 3 wearer turns, ends on a wearer reply."""
    for i, t in enumerate(ts):
        if t["start"] < SKIP_MS or t["speaker"] != "Partner" or not t["text"].endswith("?"):
            continue
        for j in range(i + 1, len(ts)):
            if ts[j]["start"] - ts[j - 1]["end"] > MAX_GAP_MS or ts[j]["end"] - t["start"] > MAX_MS:
                break
            w = ts[i : j + 1]
            if (ts[j]["end"] - t["start"] >= MIN_MS and ts[j]["speaker"] == "Wearer" and len(ts[j]["text"].split()) >= 3
                    and sum(x["speaker"] == "Wearer" for x in w) >= 3):
                return w
    return None


clips = []
for path in sorted(glob.glob(os.path.join(DIR, "*.cha"))):
    pid = re.search(r"aprocsa(\d+)", path).group(1)
    w = window(timed(path))
    if not w:
        print(f"{pid}: no window found")
        continue
    start, end = w[0]["start"] / 1000 - 0.2, w[-1]["end"] / 1000 + 0.3
    subprocess.run(["ffmpeg", "-y", "-loglevel", "error", "-ss", f"{start:.2f}", "-i", VIDEO.format(pid), "-t", f"{end - start:.2f}",
                    "-vn", "-ac", "1", "-ar", "16000", "-c:a", "pcm_s16le", os.path.join(OUT, f"long-{pid}.wav")], check=True)
    last_partner = next(x["text"] for x in reversed(w) if x["speaker"] == "Partner")
    clips.append({"id": f"long-{pid}", "file": f"clips/long-{pid}.wav", "startSec": round(start, 2), "endSec": round(end, 2),
                  "partner": last_partner, "wearer": w[-1]["text"], "turns": [{**x, "start": x["start"] / 1000, "end": x["end"] / 1000} for x in w]})
    print(f"{pid}: {end - start:.0f}s, {len(w)} turns, ends: {w[-1]['text']!r}")

json.dump(clips, open(os.path.join(DIR, "clips-long.json"), "w"), indent=1, ensure_ascii=False)
rows = "".join(
    f"<h2>{c['id']} <small>{c['startSec']}–{c['endSec']} s in the video</small></h2><audio controls src='{c['file']}'></audio><ol>"
    + "".join(f"<li><b>{x['speaker']}:</b> {html.escape(x['text'])}</li>" for x in c["turns"])
    + "</ol>"
    for c in clips
)
open(os.path.join(DIR, "review-long.html"), "w").write(
    "<meta charset=utf-8><title>APROCSA long clips</title><style>body{font:15px system-ui;margin:24px;max-width:860px}small{color:#777;font-weight:400}li{margin:4px 0}</style>"
    f"<h1>APROCSA conversation clips</h1><p>The last wearer line is what Voca should work out.</p>{rows}"
)
print(f"{len(clips)} long clips")
