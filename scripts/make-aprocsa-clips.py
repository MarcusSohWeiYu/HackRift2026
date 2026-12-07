"""Cuts a few short "question -> aphasic reply" audio clips from the APROCSA videos for testing Voca.

Usage: python3 scripts/make-aprocsa-clips.py   (needs ffmpeg and the .cha files, see docs/RESEARCH-speech.md)
Per participant it takes the first investigator question ("?") answered right away by a short reply,
cuts the audio from the question's start to the reply's end (streamed, no full video download),
and writes data/datasets/aprocsa/clips/<id>.m4a plus clips.json and review.html for checking by ear.
"""
import glob, html, json, os, re, subprocess, sys

sys.path.insert(0, os.path.dirname(__file__))
DIR = os.path.join(os.path.dirname(__file__), "..", "data", "datasets", "aprocsa")
OUT = os.path.join(DIR, "clips")
VIDEO = "https://lnl.app.vumc.org/aprocsa-dataset/{}.mp4"
MAX_Q_MS, MAX_R_MS, MIN_R_WORDS = 6000, 9000, 3
TIME = re.compile(r"\x15?(\d+)_(\d+)\x15?\s*$")


def load_clean():
    # Reuse the cleaner from parse-aprocsa.py without running its main code.
    src = open(os.path.join(os.path.dirname(__file__), "parse-aprocsa.py"), encoding="utf-8").read()
    ns = {"__file__": __file__}
    exec(src.split("utterances, errors = [], []")[0], ns)
    return ns["clean"], ns["turns"]


clean, turns = load_clean()
os.makedirs(OUT, exist_ok=True)
clips = []
for path in sorted(glob.glob(os.path.join(DIR, "*.cha"))):
    pid = re.search(r"aprocsa(\d+)", path).group(1)
    ts = []
    for speaker, text in turns(path):
        m = TIME.search(text)
        if m:
            ts.append((speaker, clean(text[: m.start()]), text[: m.start()].strip(), int(m[1]), int(m[2])))
    for q, r in zip(ts, ts[1:]):
        if not (q[0].startswith("INV") and q[1].endswith("?") and r[0] == "PAR"):
            continue
        if q[4] - q[3] > MAX_Q_MS or r[4] - r[3] > MAX_R_MS or len(r[1].split()) < MIN_R_WORDS or r[3] < q[4]:
            continue
        start, end = q[3] / 1000 - 0.2, r[4] / 1000 + 0.3
        out = os.path.join(OUT, f"{pid}.wav")
        # -ss before -i seeks over HTTP range requests, so only this bit of the video is fetched.
        subprocess.run(["ffmpeg", "-y", "-loglevel", "error", "-ss", f"{start:.2f}", "-i", VIDEO.format(pid),
                        "-t", f"{end - start:.2f}", "-vn", "-ac", "1", "-ar", "16000", "-c:a", "pcm_s16le", out], check=True)
        clips.append({"id": pid, "file": f"clips/{pid}.wav", "video": VIDEO.format(pid), "startSec": round(start, 2), "endSec": round(end, 2),
                      "partner": q[1], "wearer": r[1], "wearerRaw": r[2]})
        print(f"{pid}: {q[1]!r} -> {r[1]!r}")
        break

json.dump(clips, open(os.path.join(DIR, "clips.json"), "w"), indent=1, ensure_ascii=False)
rows = "".join(
    f"<tr><td>{c['id']}<br><small>{c['startSec']}–{c['endSec']} s</small></td><td><audio controls src='{c['file']}'></audio></td>"
    f"<td><b>Partner:</b> {html.escape(c['partner'])}<br><b>Wearer:</b> {html.escape(c['wearer'])}"
    f"<br><small>CHAT: {html.escape(c['wearerRaw'])}</small></td></tr>"
    for c in clips
)
open(os.path.join(DIR, "review.html"), "w").write(
    "<meta charset=utf-8><title>APROCSA clips</title><style>body{font:15px system-ui;margin:24px}td{padding:10px;border-bottom:1px solid #ddd;vertical-align:top}small{color:#777}</style>"
    f"<h1>APROCSA test clips</h1><p>Listen to each clip and check the transcript matches.</p><table>{rows}</table>"
)
print(f"{len(clips)} clips -> {OUT}")
