#!/usr/bin/env sh
set -eu
PORT="${PORT:-4173}"
DIR="$(cd "$(dirname "$0")" && pwd)"
cd "$DIR"

if [ ! -f "dist/index.html" ]; then
  npm run build
fi

node server/index.mjs &
SERVER_PID=$!
sleep 1.5
URL="http://localhost:${PORT}"

if command -v google-chrome >/dev/null 2>&1; then
  google-chrome --app="$URL" --window-size=1360,820 >/dev/null 2>&1 &
elif command -v chromium >/dev/null 2>&1; then
  chromium --app="$URL" --window-size=1360,820 >/dev/null 2>&1 &
elif command -v open >/dev/null 2>&1; then
  open "$URL"
elif command -v xdg-open >/dev/null 2>&1; then
  xdg-open "$URL"
fi

echo "PomoDora (by NRMT) running at $URL (Ctrl+C to stop)"
wait "$SERVER_PID"
