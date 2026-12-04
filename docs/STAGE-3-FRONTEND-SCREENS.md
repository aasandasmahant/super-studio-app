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

## Stage 3 implementation update

Implemented on `stage-3/frontend-screens`:
- Added a dedicated Discover screen with live-catalog-only results, text search, category and price filters.
- Added a Notifications screen with an explicit unavailable/empty state; no fake alerts or unread counts.
- Replaced the Settings information-only dialog route with a real settings screen containing language and appearance controls. The current preference apply is session-only; durable preference storage and full translation are not claimed.
- Added Discover and Notifications to the navigation and menu while preserving the existing Home product feed.
- Added a light appearance preview.
- Removed the name-only login UI path from the profile and removed the client fallback that treated a typed name containing "admin" as an administrator. Secure authentication is clearly marked unavailable until a real server session flow is connected.
- Did not add video feed or audio/video calling.

## Remaining Stage 3 work
- Build and connect secure registration/login/OTP/password reset with server-side sessions and role authorization.
- Persist bookmarks and preferences to the authenticated account.
- Connect real-time/persistent chat and server-backed profile/referral/commission data.
- Add notification API integration, delivery/error states and accessibility review.
- Complete responsive testing at 360px, 390px, 412px and desktop.
- Run Node syntax checks, browser tests and Android device tests.

## Stage 3 status
**Audit and work breakdown:** complete.  
**Initial screen implementation:** partial; Discover, Notifications and Settings shells added.  
**Security improvement:** name-only login/admin shortcut removed from the profile flow; server auth is not yet complete.  
**Runtime verification:** pending; no claim of production readiness.



## Stage 3 follow-up: local persistence

Implemented on the same branch:
- Saved product IDs now persist in browser localStorage and are restored on page load.
- Bookmark removal updates local storage; storage failures show a clear message.
- Theme (dark/light) and language preference values persist locally and are restored on page load.
- Saved product price display uses the catalog currency field.
- The UI explicitly states that bookmarks/preferences are device/browser-local only; account/cloud synchronization is not implemented.
- Language selection stores the preference only; full interface translation is still pending.

Validation performed: source-level checks confirmed persistence helpers, save handlers, initialization order, theme CSS, currency display, and navigation entries exist. Runtime browser/Android testing remains pending.
