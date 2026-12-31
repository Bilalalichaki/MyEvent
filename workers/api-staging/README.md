# MyEvent Staging Backend API (`myevent-api-staging`)

Zero-dependency Cloudflare Worker (Free Plan) + Cloudflare D1 (Free Plan) staging API for **MyEvent** with **Firebase Auth** (`RS256` JWT verification) and **Owner / Admin / Monitor** role-based permissions.

- Does **not** modify `myevent-push.bilalalichaki.workers.dev`.
- Does **not** modify production `firestore.rules` or production Firebase data (`myevent-209ee`).
- Zero npm runtime dependencies (`dist/worker.js` is a single self-contained ES module file).

## Files

- `dist/worker.js` — Single-file deployable Cloudflare Worker bundle (copy-pasteable in Cloudflare Dashboard or deployed via Wrangler).
- `src/index.js` — Worker HTTP router and handlers.
- `src/auth.js` — Web Crypto (`crypto.subtle`) Firebase Auth ID token verifier with Google JWKS caching.
- `src/rbac.js` — Owner / Admin / Monitor RBAC rules, event validators, phone-number scrubber, and strict `toMonitorEventView` projection.
- `src/khata.js` — Server-side ledger/payment calculations (blocked for Monitors).
- `src/storage-d1.js` — Cloudflare D1 storage adapter with automatic cold-start schema creation (`CREATE TABLE IF NOT EXISTS`).
- `src/storage-memory.js` — Isolated in-memory adapter for automated tests.
- `src/seed.js` — Synthetic isolated test fixtures (non-production only).
- `schema.sql` — Reference D1 SQL schema.
- `wrangler.toml` — Cloudflare Worker Free Plan configuration.
- `tests/worker.test.mjs` — Automated verification suite using Node 22 `node:test` + `node:sqlite`.

## Permissions Summary

| Capability | Admin | Owner / Partner | Monitor |
|---|---|---|---|
| Read assigned events (`monitors`) | All events | Own studio + crossings | **Assigned non-deleted only** |
| Read payments (`total`, `advance`, `payments`, `hires.fee`) | Yes | Own studio | **No (omitted)** |
| Read phone numbers (`clientPhone`, `assignedPhone`, `hires.phone`) | Yes | Own studio | **No (omitted + text scrubbed)** |
| Read private notes (`notes`) | Yes | Own studio | **No (omitted)** |
| Create / edit / delete events & payments | Yes | Own studio | **No (`403 Forbidden`)** |
| Manage monitors (`PUT /api/events/:id/monitors`, `/api/monitors`) | Yes | Own studio | **No (`403 Forbidden`)** |
| Khata & studios directory (`/api/khata`, `/api/studios`) | Yes | Own studio | **No (`403 Forbidden`)** |
| User approvals, plans, roles, config, error logs (`/api/admin/*`) | Yes | **No (`403`)** | **No (`403`)** |

## Environment Variables (Cloudflare Dashboard -> Settings -> Variables and Secrets)

| Variable | Required | Description |
|---|---|---|
| `DB` (D1 Binding) | Yes | Free Cloudflare D1 database bound as `DB`. Tables auto-initialize on first request. |
| `FIREBASE_PROJECT_ID` | Yes | **Staging** Firebase Project ID (public ID, e.g. `myevent-staging-...`). |
| `ADMIN_EMAILS` | Yes | Comma-separated staging admin emails (lowercase). |
| `ENVIRONMENT` | No | Defaults to `staging`. |
| `REQUIRE_VERIFIED_EMAIL` | No | `false` (default for staging) or `true`. |
| `ALLOW_STAGING_SEED` | No | `false` (default). Temporarily set `true` only if an Admin wants to seed isolated test data via `POST /api/staging/seed`. |
| `ALLOWED_ORIGINS` | No | `*` (default) or comma-separated allowed origins. |

## Local Verification Commands

```bash
cd workers/api-staging
node scripts/build-bundle.mjs
npm run check
npm test
```
