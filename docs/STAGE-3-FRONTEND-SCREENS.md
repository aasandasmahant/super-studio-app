# Stage 3 — Frontend Screens Audit and Build Plan

**Branch:** `stage-3/frontend-screens`  
**Base:** `stage-2/home-screen`  
**Goal:** Complete the real Super Studio product-discovery app screens without reintroducing the removed B2 prototype.

## Existing screens confirmed in the active Home
- Home / Product Feed: exists; reads the read-only catalog endpoint and has loading, disconnected and empty states.
- Product Details: exists as a modal with product image, description, buy link when present, comments and share action.
- Chat: exists as a basic client-side conversation; persistence and real-time delivery are not connected.
- Saved Bookmarks: exists but currently stored in client memory and uses the current product list.
- Profile / Earnings: exists as a screen, but account and payout actions require backend/security verification.
- Login: currently has a front-end name-based fallback; this is not secure authentication and must be replaced with real session-backed auth before production.
- Settings / Privacy / Terms / About / Disclaimer: currently information dialogs/menu items, not a complete settings screen.

## Stage 3 work packages
1. Discover screen: dedicated product discovery/search/filter view, preserving the Home feed.
2. Product Details screen: accessible responsive detail view, safe external links, product source and honest unavailable-data states.
3. Community / Chat screen: clear conversation UI and backend-ready loading/empty/error states; do not claim realtime delivery until connected.
4. Notifications screen: UI shell with honest empty state until notification API exists.
5. Saved Items screen: empty/loading/error states and persistent storage integration contract.
6. User Profile screen: profile, referral and commission summaries only from server-confirmed session data.
7. Authentication screens: login, registration, OTP/reset UI only when backed by secure server endpoints; remove any name-based admin shortcut.
8. Settings screen: language, theme, privacy and account controls with clear save/error states.
9. Shared UI: mobile-first responsive layouts, keyboard accessibility, loading skeletons, empty states, error states and consistent navigation.

## Acceptance criteria
- One active Home only; the duplicate B2 prototype stays removed.
- No fake products, fake users, fake notification counts, fake commission amounts or pretend chat delivery.
- All user-specific values come from authenticated server responses; client-side name entry cannot grant admin access.
- No audio/video calling and no video-streaming feed.
- Test widths: 360px, 390px, 412px and desktop.
- Run JavaScript syntax checks and browser/device tests before marking the stage complete.

## Stage 3 status
**Audit and work breakdown:** committed.  
**Screen implementation:** not yet complete.  
**Runtime verification:** pending.  
