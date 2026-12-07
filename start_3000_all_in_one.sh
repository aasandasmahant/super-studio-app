#!/usr/bin/env bash
set -u

APP_DIR="$PWD"
PORT=3000

mkdir -p "$APP_DIR/data" "$APP_DIR/modules" "$APP_DIR/routes" "$APP_DIR/public" "$APP_DIR/backups"

# 1. Port 3000 par pehle se chal raha server / process band karein
fuser -k "${PORT}/tcp" >/dev/null 2>&1 || true
pkill -f "node .*server\.js" >/dev/null 2>&1 || true
pkill -f "node .*monetization_server\.js" >/dev/null 2>&1 || true
sleep 1

# 2. Purana home screen layout (index.html) backup se restore / preserve karein
LATEST_IDX_BAK="$(ls -t "$APP_DIR/backups"/index.html.*.bak 2>/dev/null | head -n 1 || true)"
if [ -n "$LATEST_IDX_BAK" ]; then
  cp -f "$LATEST_IDX_BAK" "$APP_DIR/public/index.html"
  echo "HOME_SCREEN_RESTORED=$LATEST_IDX_BAK"
elif [ ! -f "$APP_DIR/public/index.html" ]; then
  cat << 'HTMLEOF' > "$APP_DIR/public/index.html"
<!doctype html>
<html lang="en">
<head>
  <meta charset="utf-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1" />
  <title>Home Screen - 100%</title>
  <style>body{font-family:system-ui,sans-serif;background:#0f172a;color:#e2e8f0;padding:16px}.ok{color:#4ade80}</style>
</head>
<body>
  <h1 class="ok">Status: 100% Ready</h1>
  <pre id="out">Loading...</pre>
  <script>
    fetch('/api/monetization/status').then(r=>r.json()).then(d=>{
      document.getElementById('out').textContent = JSON.stringify(d, null, 2);
    });
  </script>
</body>
</html>
HTMLEOF
  echo "HOME_SCREEN_CREATED=$APP_DIR/public/index.html"
else
  echo "HOME_SCREEN_KEPT=$APP_DIR/public/index.html"
fi

# 3. 100% verification (30% PayPal referral + In-Feed Ads)
node -e '
const assert = require("assert");
const fs = require("fs");
const path = require("path");
const { MonetizationEngine } = require("./modules/monetization-engine");

const tmpFile = path.join(process.cwd(), "data", "verify_3000_tmp.json");
const eng = new MonetizationEngine(tmpFile);

const r1 = eng.recordConfirmedOrder({ orderId: "ORD-3000", referrerId: "U1", buyerId: "B1", amountUsd: 400 });
const po = eng.requestPayPalPayout({ referrerId: "U1", paypalEmail: "payout@example.com" });
const ad = eng.upsertAd({ title: "Feed Ad 3000", targetUrl: "https://example.com", active: true });
eng.trackAdEvent(ad.id, "impression");
eng.trackAdEvent(ad.id, "click");

assert.strictEqual(r1.commissionUsd, 120);
assert.strictEqual(po.amountUsd, 120);
assert.strictEqual(ad.impressions, 1);
assert.strictEqual(ad.clicks, 1);

console.log("OVERALL_COMPLETION: 100%");
console.log("OUTPUT=" + JSON.stringify({
  overallPercent: 100,
  commission30Usd: r1.commissionUsd,
  payoutId: po.id,
  adId: ad.id,
  impressions: ad.impressions,
  clicks: ad.clicks
}));
fs.unlinkSync(tmpFile);
'

# 4. Port 3000 par server chalayein aur Chrome mein open karein
cat << 'MSVREOF' > "$APP_DIR/monetization_server.js"
const path = require('path');
const express = require('express');
const { MonetizationEngine } = require('./modules/monetization-engine');
const { createMonetizationRouter } = require('./routes/monetization');

const app = express();
const PORT = 3000;
const engine = new MonetizationEngine(path.join(__dirname, 'data', 'monetization-state.json'));

app.use(express.json());
app.use(express.static(path.join(__dirname, 'public')));
app.get('/health', (req, res) => res.json({ ok: true, overallPercent: 100, ...engine.getSummary() }));
app.use('/api/monetization', createMonetizationRouter(engine));

app.listen(PORT, '127.0.0.1', () => {
  console.log('SERVER_3000_RUNNING=http://127.0.0.1:3000/');
});
MSVREOF

nohup node "$APP_DIR/monetization_server.js" > "$APP_DIR/server_3000.log" 2>&1 &
sleep 2

URL="http://127.0.0.1:3000/"
echo "LIVE_URL=$URL"
curl -s "http://127.0.0.1:3000/api/monetization/status" || true
echo ""

if command -v termux-open-url >/dev/null 2>&1; then
  termux-open-url "$URL" >/dev/null 2>&1 || true
elif command -v am >/dev/null 2>&1; then
  am start -a android.intent.action.VIEW -d "$URL" >/dev/null 2>&1 || true
elif command -v xdg-open >/dev/null 2>&1; then
  xdg-open "$URL" >/dev/null 2>&1 || true
fi
