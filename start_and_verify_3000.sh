#!/usr/bin/env bash
set -u

APP_DIR="$PWD"
PORT=3000

node -e "require('express')" >/dev/null 2>&1 || npm install --no-audit --no-fund express

fuser -k "${PORT}/tcp" >/dev/null 2>&1 || true
pkill -f "node .*monetization_server\.js" >/dev/null 2>&1 || true
sleep 1

nohup node "$APP_DIR/monetization_server.js" > "$APP_DIR/server_3000.log" 2>&1 &
sleep 2

echo "=== SERVER LOG ==="
cat "$APP_DIR/server_3000.log" || true
echo ""
echo "=== HEALTH OUTPUT ==="
curl -i -s -m 3 "http://127.0.0.1:3000/health" || true
echo ""
echo "=== ADS OUTPUT ==="
curl -i -s -m 3 "http://127.0.0.1:3000/api/monetization/ads" || true
echo ""
