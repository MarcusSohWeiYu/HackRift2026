#!/bin/sh
# One command to try Voca: npm run demo
# Stops any old server on port 3000, builds, shares it to your phone over Tailscale,
# prints the links, and runs the server here. Ctrl+C stops the server and the phone link.
set -e
cd "$(dirname "$0")/.."
TS="${TAILSCALE:-/Applications/Tailscale.app/Contents/MacOS/Tailscale}"

[ -f .env.local ] && grep -q '^GEMINI_API_KEY=.' .env.local || echo "⚠ No GEMINI_API_KEY in .env.local: answers will be labelled mock and the device's built-in voice speaks."

old=$(lsof -tiTCP:3000 -sTCP:LISTEN 2>/dev/null || true)
if [ -n "$old" ]; then
  echo "Stopping the old server on port 3000 (pid $old)…"
  kill $old 2>/dev/null || true
  sleep 1
fi

asr=""
if grep -q '^VOCA_ASR_URL=http://127.0.0.1:8000' .env.local 2>/dev/null && ! lsof -tiTCP:8000 -sTCP:LISTEN >/dev/null 2>&1; then
  echo "Starting Voca's speech model on this laptop (log: /tmp/voca-asr.log)…"
  uv run scripts/asr_server.py >/tmp/voca-asr.log 2>&1 &
  asr=$!
  trap 'kill $asr 2>/dev/null; exit 0' INT TERM
fi

echo "Building…"
npm run build --silent >/tmp/voca-build.log 2>&1 || { tail -30 /tmp/voca-build.log; echo "Build failed (full log: /tmp/voca-build.log)"; exit 1; }

phone=""
if [ -x "$TS" ] && "$TS" serve --bg --https=8443 http://localhost:3000 >/dev/null 2>&1; then
  host=$("$TS" status --json 2>/dev/null | python3 -c "import sys,json;print(json.load(sys.stdin)['Self']['DNSName'].rstrip('.'))" 2>/dev/null || true)
  [ -n "$host" ] && phone="https://$host:8443"
  # Only on Ctrl+C: if a newer `npm run demo` replaced this server, it owns the phone link now.
  trap '"$TS" serve --https=8443 off >/dev/null 2>&1 || true; [ -n "$asr" ] && kill $asr 2>/dev/null; exit 0' INT TERM
fi

echo ""
echo "  Dashboard (this laptop):  http://localhost:3000"
if [ -n "$phone" ]; then
  echo "  Two phones (Tailscale on both):"
  echo "    Glasses phone (camera only):     $phone/glasses"
  echo "    Wheelchair phone (mic + voice):  $phone/companion"
  echo "    One phone does everything:       $phone/glasses?solo"
  echo "    Helper phone (fixes, people):    $phone/helper"
else
  echo "  Phones: Tailscale isn't running, so phones can't connect. Open the Tailscale app and rerun."
fi
[ -n "$asr" ] && { for i in $(seq 1 60); do grep -q "ready on" /tmp/voca-asr.log && break; sleep 1; done; echo "  Speech model: $(grep -m1 'ready on' /tmp/voca-asr.log || echo 'not ready, see /tmp/voca-asr.log (Gemini hears meanwhile)')"; }
echo "  Laptop webcam instead:    http://localhost:3000/glasses"
echo ""
echo "  Point with the glasses phone, HOLD to speak on the wheelchair phone. Yes/No there, or nod the glasses."
echo "  Ctrl+C to stop."
echo ""
(sleep 2 && open http://localhost:3000) &
npx next start
