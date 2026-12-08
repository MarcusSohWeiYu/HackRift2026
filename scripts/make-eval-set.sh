#!/bin/sh
# Builds the synthetic eval set from scripts/eval-cases.json into data/eval/ (git-ignored). macOS only.
# Partner: clear voice. Wearer: slow, muffled voice saying broken fragments (a rough stand-in for
# dysarthria, NOT real patient speech). Visual cases: the real menu photo with a red ring at `point`.
set -e
cd "$(dirname "$0")/.."
OUT=data/eval; mkdir -p "$OUT"; T=$(mktemp -d)
python3 -c "
import json
for c in json.load(open('scripts/eval-cases.json')):
    p=c.get('point',[0,0]); print('\t'.join([c['id'],c.get('partner','') or '-',c['wearer'],c.get('menu','') or '-',str(p[0]),str(p[1])]))
" > "$T/cases.tsv"
n=0
while IFS="$(printf '\t')" read -r id partner wearer menu px py; do
  [ "$partner" = "-" ] && partner=""; [ "$menu" = "-" ] && menu=""
  n=$((n+1))
  say -v Daniel -r 95 -o "$T/w.aiff" "$wearer"
  ffmpeg -nostdin -y -loglevel error -i "$T/w.aiff" -af "lowpass=f=1400,atempo=0.9,volume=0.8" -ar 16000 -ac 1 "$T/w.wav"
  if [ -n "$partner" ]; then
    say -v Samantha -r 185 -o "$T/p.aiff" "$partner"
    ffmpeg -nostdin -y -loglevel error -i "$T/p.aiff" -ar 16000 -ac 1 "$T/p.wav"
    ffmpeg -nostdin -y -loglevel error -f lavfi -t 0.7 -i anullsrc=r=16000:cl=mono "$T/gap.wav"
    ffmpeg -nostdin -y -loglevel error -i "$T/p.wav" -i "$T/gap.wav" -i "$T/w.wav" -filter_complex "[0:a][1:a][2:a]concat=n=3:v=0:a=1" "$T/all.wav"
  else
    cp "$T/w.wav" "$T/all.wav"
  fi
  ffmpeg -nostdin -y -loglevel error -i "$T/all.wav" -c:a libopus -b:a 32k "$OUT/$id.webm"
  if [ -n "$menu" ]; then
    ffmpeg -nostdin -y -loglevel error -i "public/menus/$menu" \
      -vf "drawbox=x=$((px-45)):y=$((py-45)):w=90:h=90:color=red@0.95:t=10,scale=768:-2" -q:v 4 "$OUT/$id.jpg"
  fi
done < "$T/cases.tsv"
rm -rf "$T"
echo "$n cases -> $OUT"
