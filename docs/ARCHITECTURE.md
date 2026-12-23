# INDIQ Architecture

## Overview

INDIQ is a full-stack TypeScript application running **React 19 + Vite** on the client and **Express (`server.ts`)** on the server, backed by **Firebase Authentication / Cloud Firestore** for authenticated production workspaces and an isolated in-memory **Demo Sandbox** for evaluator walkthroughs.

```
Client (React 19 + Tailwind CSS + MapLibre GL + Three.js)
  ├── Flagship Workflow: LineDownIntelligenceView (6 steps)
  ├── Core Modules: PartDiscoveryView, SpecParserView, SupplierDirectoryView,
  │                 TechnicalCompareView, BuyerDashboard, SupplierDashboard,
  │                 IndiqNetworkView, UrgentAlertCenter, Catalog3DExplorerView
  └── apiClient.ts (attaches Firebase ID Token OR in-memory server-signed Demo Token)
          │
          ▼
Express Server (server.ts, Port 3000)
  ├── Origin validation + rate limiting + file magic-byte validation
  ├── /api/demo/session (HMAC-SHA256 signed 2h tokens, RBAC permissions, revocation)
  ├── /api/linedown/identify (text / PDF / image → deterministic + optional Gemini)
  ├── /api/parts/match (hard-constraint compatibility gate + supplier ranking)
  ├── /api/procurement/* (isolated demo RFQ → Quote → Order state machine)
  ├── /api/express-holds (OTP stripped from list GET, timing-safe pickup verification)
  ├── /api/organizations (public contact PII masking, pending_review anti-spoofing)
  ├── /api/network/posts (authenticated CRUD, reporting, moderation)
  └── /api/alerts/broadcast (destination allowlist & private IP blocking)
```

## Key Engineering Modules (`src/lib/`)

- **`specParser.ts`**: Local deterministic technical extractor distinguishing `explicit`, `inferred` (ISO 15 bearing boundary dimensions), `missing`, and `conflicting` attributes with per-field confidence and source attribution.
- **`matchingEngine.ts`**: Multi-stage compatibility engine with non-negotiable hard constraints (bore/OD/width, `2RS` vs `ZZ` seal/shield, voltage, kW, pressure rating shortfall, gearbox ratio, DN size, material). Lexical/trigram/vector similarity is tracked separately (`textSimilarityScore`) and can never override a hard engineering rejection (`compatibilityClassification: 'incompatible'`).
- **`dataProvenance.ts`**: 7-tier data classification taxonomy (`verified_company`, `verified_supplier`, `supplier_confirmed_inventory`, `unverified_directory`, `synthetic_demo_supplier`, `synthetic_demo_inventory`, `reference_catalog`).
- **`downtimeEstimator.ts`**: Transparent, editable downtime exposure calculator with formula steps and ETA sensitivity ranking. Every output carries `isEstimate: true` and an explicit disclaimer.
- **`demoSessionToken.ts`**: Server-only HMAC-SHA256 token issuer/verifier with random startup secret (or `DEMO_SESSION_SECRET`), 2-hour TTL, revocation map, timing-safe signature verification, and server-derived role permissions.
- **`runtimeStore.ts`**: Atomic file-backed persistence for non-Firestore runtime state plus `sanitizeHoldForList()` and `sanitizeOrganizationForPublic()`.
- **`mlFeatures.ts` & `server/mlEventStore.ts`**: Shared 7-module feature vector specification (`indiq-features-v1`), HMAC-SHA256 actor pseudonymization, regex PII stripping, NDJSON durable production ledger (`data/ml-events.ndjson`), strict in-memory demo quarantine, and monitoring telemetry.
- **`server/mlGateway.ts` & `server/mlRoutes.ts`**: Zod-validated FastAPI reranking gateway with 1600ms timeout, hard eligibility boundary enforcement, truthful `fastapi_ml` vs `deterministic_ts` attribution, and admin-governed `/api/ml/*` lifecycle routes. See [`docs/ML_PLATFORM.md`](ML_PLATFORM.md).

## Authentication & Isolation Model

- **Production Users**: Authenticate with Firebase Auth (Google or Email/Password). Server verifies ID tokens and enforces email ownership and admin checks.
- **Demo Evaluators**: Receive a short-lived signed token (`indq_demo_*`) from `POST /api/demo/session`. The token is stored **strictly in JS memory** (never `localStorage` or `sessionStorage`). Legacy `X-INDIQ-Demo-*` identity headers are rejected (`401`). All demo mutations stay in `demoSandboxState` and reset cleanly via `POST /api/demo/reset`.

