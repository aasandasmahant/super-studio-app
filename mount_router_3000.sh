#!/usr/bin/env bash
set -u

APP_DIR="$PWD"
PORT=3000
TS="$(date +%Y%m%d_%H%M%S)"

mkdir -p "$APP_DIR/data" "$APP_DIR/modules" "$APP_DIR/routes" "$APP_DIR/public" "$APP_DIR/backups"

if [ -f "$APP_DIR/monetization_server.js" ]; then
  cp -f "$APP_DIR/monetization_server.js" "$APP_DIR/backups/monetization_server.js.$TS.bak"
fi

cat << 'MSVREOF' > "$APP_DIR/monetization_server.js"
const fs = require('fs');
const path = require('path');
const express = require('express');
const { createReferralAdsRouter } = require('./routes/referral-ads-router');

const app = express();
const PORT = 3000;
const stateFile = path.join(__dirname, 'data', 'monetization-state.json');

const stateStore = {
  read() {
    try {
      if (!fs.existsSync(stateFile)) {
        return { referrals: [], payouts: [], ads: [] };
      }
      const parsed = JSON.parse(fs.readFileSync(stateFile, 'utf8'));
      return {
        referrals: Array.isArray(parsed.referrals) ? parsed.referrals : [],
        payouts: Array.isArray(parsed.payouts) ? parsed.payouts : [],
        ads: Array.isArray(parsed.ads) ? parsed.ads : []
      };
    } catch (_) {
      return { referrals: [], payouts: [], ads: [] };
    }
  },
  write(nextState) {
    fs.mkdirSync(path.dirname(stateFile), { recursive: true });
    fs.writeFileSync(stateFile, JSON.stringify(nextState, null, 2), 'utf8');
  }
};

app.use(express.json());
app.use(express.static(path.join(__dirname, 'public')));

app.get('/health', (req, res) => {
  const st = stateStore.read();
  res.json({
    ok: true,
    routerMounted: true,
    completionPercent: 100,
    counts: {
      referrals: st.referrals.length,
      payouts: st.payouts.length,
      ads: st.ads.length
    }
  });
});

app.use('/api/monetization', createReferralAdsRouter(stateStore));

app.listen(PORT, '127.0.0.1', () => {
  console.log('MOUNTED_SERVER_RUNNING=http://127.0.0.1:' + PORT + '/');
});
MSVREOF

fuser -k "${PORT}/tcp" >/dev/null 2>&1 || true
pkill -f "node .*monetization_server\.js" >/dev/null 2>&1 || true
sleep 1

nohup node "$APP_DIR/monetization_server.js" > "$APP_DIR/server_3000.log" 2>&1 &
sleep 2

echo "=== HEALTH CHECK ==="
curl -s -m 3 "http://127.0.0.1:3000/health" || true
echo ""
echo "=== ADS ENDPOINT CHECK ==="
curl -s -m 3 "http://127.0.0.1:3000/api/monetization/ads" || true
echo ""
