# INDIQ 2.0 — Deployment & Operations Guide

## 1. Prerequisites
- **Node.js 22 LTS** (or Docker 24+ using the included multi-stage `/Dockerfile`)
- **Firebase Project** with Cloud Firestore database (`ai-studio-19ddee8b-5d54-49c3-b417-44b75aae121d`) and Authentication enabled (Google + Email/Password sign-in providers)
- Optional: `GEMINI_API_KEY` for multimodal PDF specification parsing (deterministic zero-cost fallback operates automatically if omitted)

## 2. Environment Variables (`.env.example`)
| Variable | Required | Purpose |
|---|---|---|
| `PORT` | No (default `3000`) | HTTP listen port for Express server |
| `NODE_ENV` | Production: `production` | Serves prebuilt `dist/` assets instead of Vite dev middleware |
| `GEMINI_API_KEY` | Optional | Server-side Gemini API key for PDF/datasheet parsing (never exposed to browser) |
| `INDIQ_DATA_DIR` | Optional (default `./data`) | Directory for atomic runtime state (`indiq-runtime-state.json`); mount a persistent volume in container deployments |
| `ALLOWED_WEBHOOK_HOSTS` | Optional | Comma-separated allowlist of trusted HTTPS webhook domains for urgent downtime alerts |
| `ALLOWED_ADMIN_EMAILS` | Optional | Comma-separated verified Platform Admin emails (bootstrapped default: `134shubhamyadav@gmail.com`) |

## 3. Local Development & Verification Commands
```bash
# Install dependencies
npm install

# Run full verification suite
npm run lint          # TypeScript strict typecheck (tsc --noEmit)
npm run lint:rules    # Firestore security rules static analysis
npm run validate      # 36-district dataset & 24-model 3D integrity checks (12 checks)
npm test              # Vitest unit & security invariant suite (7 tests)
npm run build         # Production Vite bundle into dist/

# Start production server and verify live HTTP security/API suite
npm start
npm run test:api      # 9 live HTTP API & security checks against http://127.0.0.1:3000
```

## 4. Docker Container Deployment
A production-ready multi-stage `/Dockerfile` is included with a non-root `node` user and built-in `/api/health` healthcheck:
```bash
docker build -t indiq-2.0:latest .
docker run -d \
  --name indiq-2 \
  -p 3000:3000 \
  -e NODE_ENV=production \
  -e INDIQ_DATA_DIR=/app/data \
  -v indiq_runtime_data:/app/data \
  indiq-2.0:latest
```

## 5. Health, Readiness & Graceful Shutdown
- **Liveness Probe:** `GET /api/health` -> returns `200 OK` with `{ status: "ok", version: "2.0.0", catalogCount, districtCount, industrialAreaCount }`.
- **Readiness Probe:** `GET /api/ready` -> returns `200 OK` with `{ ready: true }` once datasets and runtime store are loaded.
- **Shutdown:** Express listens for `SIGTERM` and `SIGINT` and drains active HTTP connections cleanly before exiting.

## 6. CI/CD Pipeline (`/.github/workflows/ci.yml`)
Every push and pull request to `main`/`master` executes:
1. `npm ci` (Node 22)
2. `npm run lint` (`tsc --noEmit`)
3. `npm run lint:rules` (`eslint firestore.rules`)
4. `npm run validate` (`validateIndiqData.ts`)
5. `npm test` (`vitest run tests`)
6. `npm run build` (`vite build`)
7. `npm audit --omit=dev --audit-level=high`

## 7. Firestore Security Rules Deployment
`firestore.rules` (covering all 20 collections in `firebase-blueprint.json`) has already been linted (`0` errors) and deployed to Firebase project database `ai-studio-19ddee8b-5d54-49c3-b417-44b75aae121d`. For subsequent edits:
```bash
npm run lint:rules
firebase deploy --only firestore:rules
```
