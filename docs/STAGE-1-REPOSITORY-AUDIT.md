# Stage 1 — Repository Audit Report

**Project:** Super Studio  
**Repository:** `aasandasmahant/super-studio-app`  
**Audited branch:** `main`  
**Audited HEAD:** `9a9a51267a53b187d6680efba5d2d4ba090c78d0`  
**Audit date:** 2026-12-04  
**Audit type:** GitHub source/tree inspection. No source-code changes were made during the audit.

## 1. Executive result

The repository exists and contains a substantial prototype, but it is **not production-ready**. The 126-entry recursive tree was inspected and key application, authentication, payment, database, product, frontend, test and deployment files were reviewed.

The current main branch must be treated as the source of truth until reviewed pull requests are deliberately merged. The YouTube-style product Home screen must be preserved. Do not replace it with the separate `frontend_v2` prototype.

## 2. Repository inventory

- Default branch: `main`
- Recursive tree entries: 126 (tree response not truncated)
- Repository size reported by GitHub: 345 KB
- Latest main commit at audit: `9a9a512` — 2026-12-03
- Branches observed: `main`, `fix/stage-1-server-hardening`, `feature/unified-product-home-mongodb-ready`
- Open pull requests: #1 and #2
- `.github/workflows` directory: not found on main
- Branch protection: main reports unprotected
- Root package: `package.json` has only a `start` script; no root test, lint, typecheck or build script.
- `smoke-test.js` exists but is not wired to an npm script.
- Product Discovery package has separate `test` and `typecheck` scripts.

Major areas found: `server.js`, `public/`, `routes/`, `models/`, `config/`, `db/`, `security/`, `utils/`, `modules/product-discovery/`, `essential_parts/`, `frontend_v2/`, `backups/`, and `merged_sources/`.

## 3. Critical findings

### P0 — Must fix before any public deployment

1. **Admin route authorization is incomplete.** `routes/ownerAdmin.js` exposes dashboard, user/admin listing, admin creation, settings changes and ad controls without a route-level authentication middleware. `routes/admin.js` contains a fallback `ChangeMe123` admin key. `routes/chatAdmin.js` also has a fallback admin key. These are not safe for production.
2. **OTP development leak.** `routes/adminAuth.js` returns `otpPreviewForDev` in the login OTP response. A production OTP must only be delivered through a configured verified channel and must never be returned in the API response.
3. **Public password reset code.** `routes/user-auth-routes.js` returns `resetCode` in the API response and stores users in an in-memory Map. This is development-only behavior, not a production account system.
4. **Server bind address.** Main-branch `server.js` listens on `127.0.0.1`. This prevents typical external hosting/container ingress from reaching the service. Deployment binding must be reviewed and changed to the host-provided interface (normally `0.0.0.0`) before hosting.

### P1 — Core feature integration blockers

5. **Product Discovery endpoint has no provider wired.** The route in `server.js` calls `handleProductDiscoveryRequest(req, res)` without a provider callback. The handler explicitly returns HTTP 503 when no provider function is supplied. ClickBank/ShareASale are not live integrations.
6. **MongoDB is not proven to be active on main.** `config/db.js` can connect using `MONGO_URI`, but the audited main server does not call `connectDatabase()`. `mongo-admin-store.js` is an in-memory object store, not a MongoDB persistence adapter. Its URI check uses `MONGODB_URI`, while `config/db.js` uses `MONGO_URI`; configuration names are inconsistent.
7. **PayPal route mounting is unverified/absent.** `routes/paypal.js` contains order/capture handlers, but the audited main `server.js` does not mount that router. The separate `/api/paypal` handler only saves a PayPal email; it does not prove a completed payment or payout workflow.
8. **User auth route prefix mismatch.** Main mounts `user-auth-routes` at `/api/user-auth`, while that router declares paths beginning `/api/user/...`. Confirm and correct the effective URLs before frontend integration.
9. **State persistence is inconsistent.** Multiple admin modules rely on process-memory state or fallback objects. Restart-safe persistence and shared state ownership are not proven.
10. **Owner-only control is not enforced consistently.** The current owner admin route code permits direct unauthenticated admin creation and settings mutation; a single-owner model must be enforced server-side, not only in the UI.

### P2 — Product/frontend quality and delivery

11. Main `public/index.html` still brands the app as YasChat, contains `example.com` sample product/program URLs and hard-coded sample content. These must not be represented as live affiliate offers.
12. Main contains a separate `frontend_v2/` prototype with 10 placeholder screens. It is not the active public Home screen. Keep the existing YouTube-style Home screen; only remove the duplicate prototype after checking the relevant reviewed branch and preserving backups.
13. The main branch contains both `essential_parts/product-discovery` and `modules/product-discovery` copies. Their tree SHAs match at audit time, but future edits could cause drift. Choose one canonical module path.
14. `backups/stage10-manifest.json` says `localhostVerified: true` and `readyForHosting: true`, but the source audit found unresolved route, security, database and hosting blockers. Treat this manifest as historical metadata, not current deployment proof.
15. No CI workflow was found on main. Root smoke tests are not wired into npm scripts and no runtime test execution was performed in this GitHub-only audit.

## 4. Pull request review

### PR #1 — Stage 1: fix server stability and harden admin/payment routes

- State: OPEN; not merged.
- Branch: `fix/stage-1-server-hardening`.
- It contains a separate server implementation and raw-body webhook verification changes.
- The branch removes the default owner secret and fails closed when `ADMIN_SECRET` is missing.
- However, it still binds the listener to `127.0.0.1`, so hosting ingress remains unresolved.
- It is not automatically safe to merge into the current Express main branch. Review architecture and all changed routes against current main before accepting it.

### PR #2 — Unify Super Studio product home and prepare MangoTV catalog deployment

- State: OPEN; not merged.
- Branch: `feature/unified-product-home-mongodb-ready`.
- It is directionally closer to the requested product-only Super Studio: retains one product-feed Home, removes the duplicate `frontend_v2` prototype, replaces hard-coded product cards with a read-only MangoTV product catalog adapter, and changes server binding to `0.0.0.0`.
- It also adds catalog/research status routes and deployment documentation.
- Runtime MongoDB connectivity is explicitly untested because credentials were not supplied.
- Do not merge without a separate security review: the branch still contains a development fallback password hash in `server.js`, and the unauthenticated owner routes from main remain a concern. Verify that no sample/fake offers or unintended UI changes remain before merge.

## 5. What was preserved

- No application source files were modified by this audit.
- No Home Screen, product cards, chat features, or backups were deleted.
- The main branch and all open pull requests were left unchanged.
- The existing YouTube-style product Home is designated as the Home screen to preserve during subsequent stages.

## 6. Validation status

| Check | Result |
|---|---|
| GitHub repository and main branch | PASS |
| Full recursive tree retrieval | PASS — 126 entries, not truncated |
| Key source/config/security route inspection | PASS |
| Open PR and branch inventory | PASS |
| CI workflow presence check | FAIL — no workflow directory found on main |
| Root npm test/build scripts | FAIL — not configured |
| Node syntax/runtime tests | NOT RUN — no checked-out runtime in this audit |
| Live HTTP endpoint tests | NOT RUN |
| MongoDB connectivity | NOT RUN — credentials unavailable |
| PayPal sandbox transaction | NOT RUN — credentials unavailable |
| Production deployment verification | NOT RUN |

## 7. Stage 1 exit decision

**Static repository audit: COMPLETE.**  
**Runtime validation: PENDING.**  
**Production readiness: NOT APPROVED.**

Stage 2 may begin with frontend/home-screen preservation and a branch/PR reconciliation plan. Do not mark the whole project ready for hosting until the P0/P1 findings are fixed and runtime tests pass.
