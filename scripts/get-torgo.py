#!/usr/bin/env python3
"""Real dysarthric speech for testing: 30 read sentences from TORGO (CP/ALS speakers), via the Hugging Face
mirror charleslwang/torgo-dysarthric. Spread across the set, so several speakers: t01-t15 are mostly
severe male speakers, t16-t30 milder. Output: data/datasets/torgo/clips/*.webm + cases.json (git-ignored;
research use only, don't redistribute). Then: node scripts/eval-speech.mjs data/datasets/torgo"""
import json, os, subprocess, urllib.request, concurrent.futures as cf
D, OUT = "charleslwang/torgo-dysarthric", "data/datasets/torgo"
os.makedirs(f"{OUT}/clips", exist_ok=True)
def page(o):
    u = f"https://datasets-server.huggingface.co/rows?dataset={D}&config=default&split=train&offset={o}&length=100"
    for _ in range(3):
        try: return json.load(urllib.request.urlopen(u, timeout=60))["rows"]
        except Exception: pass
    return []
with cf.ThreadPoolExecutor(8) as ex: rows = [r["row"] | {"i": r["row_idx"]} for rs in ex.map(page, range(0, 5574, 100)) for r in rs]
s = [r for r in rows if len(r["transcription"].split()) >= 4 and not r["transcription"].startswith("[") and r["duration"] < 14]
seen, pick, step = set(), [], len(s) / 30
for n in range(30):
    j = int(n * step)
    while s[j]["transcription"].lower() in seen and j < len(s) - 1: j += 1
    seen.add(s[j]["transcription"].lower()); pick.append(s[j])
cases = []
for n, r in enumerate(pick):
    cid = f"t{n + 1:02d}"; tmp = f"{OUT}/clips/{cid}.wav"
    urllib.request.urlretrieve(r["audio"][0]["src"], tmp)
    subprocess.run(["ffmpeg", "-nostdin", "-y", "-loglevel", "error", "-i", tmp, "-ar", "16000", "-ac", "1", "-c:a", "libopus", "-b:a", "32k", f"{OUT}/clips/{cid}.webm"], check=True)
    os.remove(tmp)
    truth = "He will allow a rare lie" if r["transcription"].startswith("He will allow a rare lily") else r["transcription"]  # one bad label
    cases.append({"id": cid, "row": r["i"], "gender": r["gender"], "dur": r["duration"], "truth": truth})
json.dump(cases, open(f"{OUT}/cases.json", "w"), indent=1)
print(f"{len(cases)} clips -> {OUT}")
