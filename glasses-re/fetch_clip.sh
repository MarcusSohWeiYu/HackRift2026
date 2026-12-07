#!/bin/bash
# Fetch the newest clip from the glasses' HTTP server and grab a frame.
# Read-only: GET only, never DELETE. Run once the Mac is on the EchoEye network.
# Usage: ./fetch_clip.sh
set -u
cd "$(dirname "$0")"
GW="${1:-192.168.96.1}"
echo "== file list from http://$GW/api/glass/file-list"
json=$(curl -s -m 5 "http://$GW/api/glass/file-list") || { echo "no HTTP; not on the glasses network?"; exit 1; }
echo "$json"
name=$(echo "$json" | grep -oE '"name":"[^"]+"' | head -1 | sed 's/"name":"//;s/"//')
url=$(echo "$json"  | grep -oE '"url":"[^"]+"'  | head -1 | sed 's/"url":"//;s/"//')
[ -z "$url" ] && { echo "no files listed"; exit 1; }
echo "== downloading $name"
mkdir -p clips
curl -s -m 60 "http://$GW$url" -o "clips/$name"
ls -la "clips/$name"
echo "== first frame -> clips/${name%.mp4}.jpg"
ffmpeg -hide_banner -loglevel error -y -i "clips/$name" -frames:v 1 "clips/${name%.mp4}.jpg"
ls -la "clips/${name%.mp4}.jpg"
echo "== done (nothing deleted on the glasses)"
