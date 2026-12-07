#!/bin/bash
# Probe the glasses after the Mac has joined their WiFi network.
# Read-only: port scan + GET/DESCRIBE requests. Output: wifi-probe.txt
# Usage: ./wifi_probe.sh [ip]   (defaults to the en0 gateway)
set -u
cd "$(dirname "$0")"
OUT=wifi-probe.txt
IP="${1:-$(ipconfig getoption en0 router)}"
exec > >(tee "$OUT") 2>&1

echo "== $(date)  target=$IP"
echo "== Mac address on en0: $(ipconfig getifaddr en0)"
ping -c 2 -t 3 "$IP"

echo "== nmap all TCP ports"
nmap -Pn -sV -p- --min-rate 2000 -T4 "$IP"

echo "== nmap common UDP"
nmap -Pn -sU --top-ports 50 -T4 "$IP" 2>&1 | grep -E "open|PORT" || true

echo "== HTTP probes"
for port in 80 8080 8000 8081 8888 5000 443; do
  for path in / /index.html /api /list /files /DCIM /live /stream /video /snapshot /photo /mjpeg /cgi-bin/; do
    code=$(curl -s -m 3 -o /dev/null -w "%{http_code} %{content_type} %{size_download}" "http://$IP:$port$path")
    case "$code" in 000*) ;; *) echo "http://$IP:$port$path -> $code";; esac
  done
done

echo "== RTSP probes"
for port in 554 8554; do
  for path in "" /live /stream /ch0 /video /h264 /av0_0; do
    r=$(printf 'OPTIONS rtsp://%s:%s%s RTSP/1.0\r\nCSeq: 1\r\n\r\n' "$IP" "$port" "$path" | nc -w 2 "$IP" "$port" 2>/dev/null | head -3)
    [ -n "$r" ] && echo "rtsp://$IP:$port$path -> $r"
  done
done
echo "== done"
