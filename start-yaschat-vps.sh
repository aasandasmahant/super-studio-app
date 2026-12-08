#!/usr/bin/env bash
set -e
cd "$(dirname "$0")"

if [ -f ".env" ]; then
  set -a
  . ./.env
  set +a
fi

export NODE_ENV="${NODE_ENV:-production}"
export PORT="${PORT:-3000}"

pkill -f "node.*server\.js" 2>/dev/null || true
fuser -k "${PORT}/tcp" 2>/dev/null || true
sleep 1

nohup node server.js > "$PWD/yaschat-vps.log" 2>&1 &
sleep 2
pgrep -af "node.*server\.js" || true
