# /// script
# requires-python = ">=3.11,<3.13"
# dependencies = ["torch", "transformers<4.57", "peft==0.22.0", "ctranslate2", "fastapi", "uvicorn", "numpy"]
# ///
"""Voca's speech model on this computer, no Colab, Kaggle or ngrok (D-063).

Same API as colab/Voca_ASR_Server.ipynb: GET /health, POST /transcribe?model_name=<name> (raw audio body)
-> {text, alternatives, model, ms}. Run: npm run asr   (then VOCA_ASR_URL=http://127.0.0.1:8000)

Put each LoRA adapter folder (adapter_config.json + adapter_model.safetensors) in models/asr/adapters/<name>/.
On first run each one is merged into Whisper-medium and saved as an int8 CPU model in models/asr/ct2/<name>
(~2 min, needs ~4 GB free RAM once). "base" = plain Whisper-medium, no adapter.
"""
import gc, os, shutil, subprocess, sys, tempfile, threading, time
from pathlib import Path

import ctranslate2, numpy as np, uvicorn
from fastapi import FastAPI, HTTPException, Request
from transformers import WhisperProcessor

BASE = "openai/whisper-medium"
ROOT = Path(__file__).resolve().parent.parent / "models" / "asr"
CHAINS = {"r1_personal": ["r1_general", "r1_personal"]}  # adapters trained on top of another one
SR, MAX_SEC, MAX_BYTES = 16000, 30, 8_000_000
# Models to load: argv, else VOCA_ASR_MODEL from the env or .env.local (the app's choice); ~1 GB of RAM each.
ENV = Path(__file__).resolve().parent.parent / ".env.local"
LOCAL = dict(l.split("=", 1) for l in ENV.read_text().splitlines() if l.startswith("VOCA_ASR_MODEL=")) if ENV.is_file() else {}
NAMES = sys.argv[1:] or [(os.environ.get("VOCA_ASR_MODEL") or LOCAL.get("VOCA_ASR_MODEL") or "base").strip()]


def build(name: str) -> Path:
    out = ROOT / "ct2" / name
    if (out / "model.bin").is_file():
        return out
    import torch
    from ctranslate2.converters import TransformersConverter
    from peft import PeftModel
    from transformers import WhisperForConditionalGeneration

    chain = [] if name == "base" else CHAINS.get(name, [name])
    for a in chain:
        if not (ROOT / "adapters" / a / "adapter_config.json").is_file():
            sys.exit(f"Missing adapter: put the '{a}' folder in {ROOT / 'adapters'}/")
    print(f"{name}: building the int8 model (one time, ~5 min)...", flush=True)
    m = WhisperForConditionalGeneration.from_pretrained(BASE, torch_dtype=torch.float32)
    for a in chain:
        m = PeftModel.from_pretrained(m, str(ROOT / "adapters" / a)).merge_and_unload()
    with tempfile.TemporaryDirectory() as tmp:
        m.save_pretrained(tmp)
        WhisperProcessor.from_pretrained(BASE).save_pretrained(tmp)
        del m; gc.collect()
        TransformersConverter(tmp).convert(str(out), quantization="int8", force=True)
    return out


processor = WhisperProcessor.from_pretrained(BASE)
PROMPT = processor.tokenizer.convert_tokens_to_ids(["<|startoftranscript|>", "<|en|>", "<|transcribe|>", "<|notimestamps|>"])
MODELS = {}
for n in NAMES:
    t = time.time()
    path, dev = str(build(n)), "mps"
    try:  # Apple GPU: ~2.3 s a sentence on an M1 vs ~3.3 s on the CPU (2026-12-10)
        MODELS[n] = ctranslate2.models.Whisper(path, device="mps", compute_type="int8_float16")
    except Exception:
        dev = "cpu"
        MODELS[n] = ctranslate2.models.Whisper(path, device="cpu", compute_type="int8", intra_threads=os.cpu_count())
    print(f"{n}: ready on {dev} in {time.time() - t:.0f}s", flush=True)

lock = threading.Lock()
app = FastAPI()


def decode(raw: bytes) -> np.ndarray:
    # any format the browser sends (webm/opus, wav, mp3, m4a) -> 16 kHz mono float32
    out = subprocess.run(["ffmpeg", "-v", "error", "-i", "pipe:0", "-t", str(MAX_SEC), "-ac", "1", "-ar", str(SR), "-f", "f32le", "-"],
                         input=raw, capture_output=True)
    if out.returncode != 0:
        raise HTTPException(400, "could not decode audio: " + out.stderr.decode()[:200])
    return np.frombuffer(out.stdout, dtype=np.float32)


def hear(audio: np.ndarray, name: str) -> list[str]:
    if audio.size < SR * 0.3 or float(np.sqrt(np.mean(audio ** 2))) < 0.003:
        return []  # too short or silent
    feats = np.ascontiguousarray(processor(audio, sampling_rate=SR, return_tensors="np").input_features, dtype=np.float32)
    with lock:
        res = MODELS[name].generate(ctranslate2.StorageView.from_array(feats), [PROMPT], beam_size=5,
                                    num_hypotheses=3, no_repeat_ngram_size=4, max_length=224)
    guesses: list[str] = []
    for t in processor.batch_decode(res[0].sequences_ids, skip_special_tokens=True):
        t = t.strip()
        if t and t.lower() not in [g.lower() for g in guesses]:
            guesses.append(t)
    return guesses


@app.get("/health")
def health():
    return {"ok": True, "models": list(MODELS)}


@app.post("/transcribe")
async def transcribe(request: Request, model_name: str = NAMES[0]):
    if model_name not in MODELS:
        raise HTTPException(400, f"model_name must be one of {list(MODELS)}")
    raw = await request.body()
    if not raw or len(raw) > MAX_BYTES:
        raise HTTPException(413 if raw else 400, "send 1 byte to 8 MB of audio as the request body")
    t = time.time()
    guesses = hear(decode(raw), model_name)
    return {"text": guesses[0] if guesses else "", "alternatives": guesses[1:3], "model": model_name, "ms": int((time.time() - t) * 1000)}


if __name__ == "__main__":
    print("Voca speech model on http://127.0.0.1:8000  (VOCA_ASR_URL=http://127.0.0.1:8000)", flush=True)
    uvicorn.run(app, host="127.0.0.1", port=8000, log_level="warning")
