const fs = require('fs');
const path = require('path');
const express = require('express');
const { createReferralAdsRouter } = require('./routes/referral-ads-router');

const app = express();
const PORT = Number(process.env.MONETIZATION_PORT || 3001);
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
    readiness: 'prototype',
    counts: {
      referrals: st.referrals.length,
      payouts: st.payouts.length,
      ads: st.ads.length
    }
  });
});

app.use('/api/monetization', createReferralAdsRouter(stateStore));

app.listen(PORT, process.env.MONETIZATION_HOST || '127.0.0.1', () => {
  console.log('MOUNTED_SERVER_RUNNING=http://127.0.0.1:' + PORT + '/');
});
