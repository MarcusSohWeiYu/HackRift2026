"""Turns the APROCSA CHAT transcripts into JSON the team can use (eval cases, prompt examples).

Usage: python3 scripts/parse-aprocsa.py  (reads/writes data/datasets/aprocsa/)
Output:
  utterances.json  every participant (PAR) utterance: raw CHAT line, cleaned text, start/end ms
  errors.json      utterances with a coded word error, as {said, target, utterance} pairs
"""
import glob, json, os, re

DIR = os.path.join(os.path.dirname(__file__), "..", "data", "datasets", "aprocsa")
WORD_ERR = re.compile(r"(\S+) \[: ([^\]]+)\] \[\*[^\]]*\]")  # "said [: target] [* code]"


def clean(line: str) -> str:
    s = WORD_ERR.sub(r"\1", line)  # keep what was actually said
    s = re.sub(r"\[[^\]]*\]", "", s)  # other CHAT codes: [/] retrace, [//], [+ gram] ...
    s = re.sub(r"&[-+=~]?\S+", lambda m: m.group(0).lstrip("&-+=~"), s)  # fillers/fragments: &-uh -> uh
    s = re.sub(r"[<>‡„]|\(\.+\)|\+\S*|@\S*|\x15\d+_\d+\x15", " ", s)
    s = re.sub(r"\(([^)]*)\)", r"\1", s)  # incomplete words: (be)cause -> because
    return re.sub(r"\s+", " ", s).strip()


def turns(path):
    """Yields (speaker, text) with CHAT continuation lines joined."""
    cur = None
    for raw in open(path, encoding="utf-8"):
        line = raw.rstrip("\n")
        if line.startswith("\t") and cur:
            cur[1] += " " + line.strip()
        else:
            if cur:
                yield cur
            cur = [line[1:line.index(":")], line.split(":", 1)[1].strip()] if line.startswith("*") else None
    if cur:
        yield cur


utterances, errors = [], []
for path in sorted(glob.glob(os.path.join(DIR, "*.cha"))):
    pid = re.search(r"aprocsa(\d+)", path).group(1)
    for speaker, text in turns(path):
        if speaker != "PAR":
            continue
        t = re.search(r"\x15?(\d+)_(\d+)\x15?\s*$", text) or re.search(r"(\d+)_(\d+)\s*$", text)
        body = text[: t.start()].strip() if t else text
        u = {"participant": pid, "raw": body, "text": clean(body), "startMs": int(t[1]) if t else None, "endMs": int(t[2]) if t else None}
        if u["text"] and u["text"] not in {".", "?", "!"}:
            utterances.append(u)
            for said, target in WORD_ERR.findall(body):
                errors.append({"participant": pid, "said": said, "target": target, "utterance": u["text"]})

json.dump(utterances, open(os.path.join(DIR, "utterances.json"), "w"), indent=1, ensure_ascii=False)
json.dump(errors, open(os.path.join(DIR, "errors.json"), "w"), indent=1, ensure_ascii=False)
print(f"{len(utterances)} participant utterances, {len(errors)} coded word errors")
assert clean("I want the [: a] [* m:+art] tea (be)cause &-uh <I> [/] I like .") == "I want the tea because uh I I like ."
