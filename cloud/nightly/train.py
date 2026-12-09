# Nightly training job on Kaggle's GPU (D-061). OUTLINE, NOT RUN YET: the demo simulates this step.
# Inputs (private Kaggle datasets): /kaggle/input/voca-adapters (current LoRA adapter)
#                                   /kaggle/input/voca-clips (tonight's batch: <id>.audio + <id>.json, keep=true only)
# Output: /kaggle/working/metrics.json, and a new adapter version only if it beats the old one.
#
# 1. Split: hold back ~20% of ALL clips ever sent (fixed by clip id), never trained on.
# 2. Load Whisper-medium + the current adapter (same LoRA settings as Dom's training notebook).
# 3. Fine-tune for a few minutes on tonight's kept clips (+ a replay sample of older ones, so it doesn't forget).
# 4. WER of old vs new adapter on the held-back clips.
# 5. new < old: `kaggle datasets version` the new adapter into voca-adapters; the ASR notebook loads the latest at start.
#    Otherwise: keep the old adapter (the model never gets worse).
import json

metrics = {"status": "outline only: not implemented", "old_wer": None, "new_wer": None, "accepted": False}
json.dump(metrics, open("/kaggle/working/metrics.json", "w"))
print(metrics)
