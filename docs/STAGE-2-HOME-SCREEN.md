# Stage 2 — Super Studio Home Screen

**Branch:** `stage-2/home-screen`  
**Base:** `main` at Stage 1 audit commit `3087df8f4dc160edff580ffd02ce01aa4824a09c`  
**Scope:** Public Home screen and the minimum read-only catalog connection required by that screen.

## Preservation rules
- Keep one mobile-first, vertical product-discovery feed as the public Home.
- Preserve the existing Home navigation model: menu, search, category chips, trending filters, price filters, product details, chat, bookmarks, profile, and bottom navigation.
- Do not replace the Home with `frontend_v2`; do not delete `frontend_v2` in this Stage 2 branch.
- This is a product discovery platform, not a video-streaming or video-upload feed. No audio/video calling is added.
- Do not show invented demo products, sample affiliate buy URLs, or fake sponsor cards.

## Implemented in this branch
1. Replaced the hard-coded demo product list with a catalog-backed feed. Empty or disconnected catalog states are displayed instead of fake offers.
2. Rebranded the public Home title/header to **Super Studio**.
3. Preserved the mobile responsive stylesheet and the existing one-column feed experience.
4. Kept the existing interaction surfaces: categories, search, trending, price tier, product detail, likes, bookmarks, sharing, chat, profile and PayPal profile area.
5. Added a read-only `GET /api/catalog` endpoint backed by the configured MongoDB product collection.
6. Added `GET /api/catalog/status` and `GET /api/research/status` for connection/source readiness.
7. MongoDB settings accept `MONGO_URI` or `MONGODB_URI`; database defaults to `MangoTV`, collection defaults to `products`.
8. Catalog reads are limited to 100 active records and project product fields only. No video collection is queried or modified.
9. Server now binds to `0.0.0.0` for typical hosting ingress; database connection failure does not stop the health/server process.
10. Removed both duplicate B2 prototype copies (`frontend_v2/` and `essential_parts/frontend_v2/`) from this branch after confirming their two files were byte-identical mirrors and not used by the active Home. The active `public/index.html` Home was retained.
11. Added blank environment placeholders; no API keys or database credentials were committed.

## Validation still required
- Run `node --check server.js`, `node --check routes/catalog.js`, and `node --check routes/researchSources.js` in Termux.
- Run `npm start` with no MongoDB URI and verify the Home loads with a clear disconnected/empty state and `/health` responds.
- Configure a read-only MongoDB user and test `/api/catalog/status`, product cards, category/search/price/trending filters.
- Confirm that a product without a real buy URL has no Buy action and no demo/sponsor data appears.
- Test Android widths (360px, 390px, 412px) and desktop width.
- Security review of owner/admin routes and default admin hash remains a separate P0 task from Stage 1; this Stage 2 change does not claim production security approval.

## Stage 2 exit status
**Frontend implementation:** committed on this review branch.  
**Runtime/device verification:** pending.  
**Main branch:** unchanged; no PR merged. The duplicate B2 prototype deletion exists only in this review branch; active Home remains.
