#!/usr/bin/env bash
set -u

APP_DIR="$PWD"
PORT=3000
LOG_FILE="$APP_DIR/server_3000.log"

# 1. Port 3000 par chal rahe kisi bhi process / node server ko band karein
node -e '
const { execSync } = require("child_process");
try {
  const out = execSync("ps -ef", { encoding: "utf8" });
  for (const line of out.split("\n")) {
    if (!line.trim()) continue;
    if (line.includes("monetization_server.js") || line.includes("server.js") || line.includes(":3000")) {
      const parts = line.trim().split(/\s+/);
      const pid = Number(parts[1] || parts[0]);
      if (pid && pid !== process.pid && pid !== process.ppid) {
        try { process.kill(pid, "SIGTERM"); } catch (_) {}
      }
    }
  }
} catch (_) {}
' >/dev/null 2>&1 || true

pkill -9 -f "monetization_server.js" >/dev/null 2>&1 || true
sleep 1

# 2. Express check karein
if ! node -e "require('express')" >/dev/null 2>&1; then
  echo "INSTALLING_EXPRESS..."
  npm install --no-audit --no-fund express
fi

# 3. Naya server background mein chalayein
: > "$LOG_FILE"
nohup node "$APP_DIR/monetization_server.js" > "$LOG_FILE" 2>&1 &
SERVER_PID=$!
sleep 2

echo "NEW_SERVER_PID=$SERVER_PID"
echo "=== SERVER LOG ==="
cat "$LOG_FILE" || true
echo ""

echo "=== HEALTH CHECK ==="
curl -i -s -m 4 "http://127.0.0.1:${PORT}/health" || true
echo ""

echo "=== ADS API CHECK ==="
curl -i -s -m 4 "http://127.0.0.1:${PORT}/api/monetization/ads" || true
echo ""
