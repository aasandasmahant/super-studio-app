const express = require('express');
const router = express.Router();

// This endpoint reports configuration only. It does not scrape Quora or invent review data.
router.get('/status', (_req, res) => {
  const feeds = String(process.env.RSS_FEED_URLS || '')
    .split(',')
    .map(x => x.trim())
    .filter(x => /^https?:\/\//i.test(x));
  const quoraSource = String(process.env.QUORA_SOURCE_URL || '').trim();
  res.json({
    ok: true,
    decisionSupport: 'source-backed-only',
    sources: {
      quora: { configured: /^https?:\/\//i.test(quoraSource), mode: 'approved-public-source-or-manual-reference' },
      rss: { configured: feeds.length > 0, feedCount: feeds.length }
    },
    rule: 'No product verdict or accuracy percentage is claimed until verifiable source evidence is connected.'
  });
});
module.exports = router;
