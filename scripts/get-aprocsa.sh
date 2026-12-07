#!/bin/sh
# Downloads the APROCSA transcripts and cuts the test clips into data/datasets/aprocsa/ (git-ignored).
# The dataset license forbids redistribution, so the audio stays out of the repo; this rebuilds it in ~1 min.
# Needs: curl, ffmpeg, python3.
set -e
cd "$(dirname "$0")/.."
mkdir -p data/datasets/aprocsa/clips
for id in 1554 1713 1731 1738 1833 1944; do
  curl -sfL "https://langneurosci.org/files/aprocsa/dataset/aprocsa${id}a.cha" -o "data/datasets/aprocsa/aprocsa${id}a.cha"
done
python3 scripts/parse-aprocsa.py
python3 scripts/make-aprocsa-clips.py
python3 scripts/make-aprocsa-long.py
echo "Samples ready. Review: open data/datasets/aprocsa/review-long.html"
