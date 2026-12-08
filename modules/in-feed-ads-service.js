const crypto = require('crypto');

class InFeedAdsService {
  constructor(stateStore, { inFeedInterval = 5 } = {}) {
    this.stateStore = stateStore;
    this.inFeedInterval = Number(inFeedInterval);
  }

  listAds({ activeOnly = false } = {}) {
    const state = this.stateStore.read();
    const ads = Array.isArray(state.ads) ? state.ads : [];
    return activeOnly ? ads.filter((a) => Boolean(a.active)) : ads;
  }

  saveAd({ id, title, targetUrl, slot = 'in_feed', active = true }) {
    const cleanTitle = String(title || '').trim();
    const cleanUrl = String(targetUrl || '').trim();
    if (!cleanTitle || !/^https?:\/\//i.test(cleanUrl)) {
      throw new Error('Title and valid http(s) targetUrl are required');
    }

    const state = this.stateStore.read();
    state.ads = Array.isArray(state.ads) ? state.ads : [];

    if (id) {
      const existing = state.ads.find((a) => a.id === id);
      if (existing) {
        existing.title = cleanTitle;
        existing.targetUrl = cleanUrl;
        existing.slot = slot || 'in_feed';
        existing.active = Boolean(active);
        existing.updatedAt = new Date().toISOString();
        this.stateStore.write(state);
        return existing;
      }
    }

    const created = {
      id: 'ad_' + crypto.randomBytes(4).toString('hex'),
      title: cleanTitle,
      targetUrl: cleanUrl,
      slot: slot || 'in_feed',
      active: Boolean(active),
      impressions: 0,
      clicks: 0,
      createdAt: new Date().toISOString()
    };
    state.ads.unshift(created);
    this.stateStore.write(state);
    return created;
  }

  recordEvent(adId, eventType) {
    if (!['impression', 'click'].includes(eventType)) {
      throw new Error('eventType must be "impression" or "click"');
    }
    const state = this.stateStore.read();
    state.ads = Array.isArray(state.ads) ? state.ads : [];
    const ad = state.ads.find((a) => a.id === adId);
    if (!ad) throw new Error('Ad not found');

    if (eventType === 'impression') ad.impressions = Number(ad.impressions || 0) + 1;
    if (eventType === 'click') ad.clicks = Number(ad.clicks || 0) + 1;
    ad.updatedAt = new Date().toISOString();

    this.stateStore.write(state);
    return ad;
  }
}

module.exports = { InFeedAdsService };
