# INDIQ System Architecture

## 1. High-Level Stack

| Layer | Technology | Purpose |
|---|---|---|
| Frontend SPA | React 19, TypeScript, Vite 8, Tailwind CSS v4 | Responsive dual-theme (light/dark) B2B UI |
| Geospatial Map | MapLibre GL JS (`maplibre-gl`) + CARTO/OSM tiles | Interactive Maharashtra MIDC & supplier proximity map |
| Analytics Charts | Recharts | Supply distribution and category inventory charts |
| Backend Server | Node.js + Express (`server.ts` + Vite middleware) | REST APIs, rate limiting, Zod validation, server-side Gemini proxy |
| Database & Auth | Firebase Authentication + Cloud Firestore | Real-time RBAC-enforced persistence for users, inventory, RFQs, quotes, orders, surplus, verifications, and audit logs |
| Self-Hosted Option | PostgreSQL 16 + `pg_trgm` + `pgvector` (`docker-compose.yml`) | Reference relational + vector SQL deployment |

---

## 2. Backend API Surface (`server.ts`)

All endpoints run behind an in-memory per-IP sliding-window rate limiter (`120 req/min`) and strict Zod schema validation:

- `GET /api/health` — Returns service health and whether optional server-side AI query parsing is configured.
- `GET /api/industrial-areas` — Returns the 16 officially referenced Maharashtra MIDC industrial corridors.
- `POST /api/parts/match` — Executes the 8-stage spare-part matching pipeline. If `GEMINI_API_KEY` is present in server `process.env`, uses `@google/genai` (`gemini-4-hydrogen`) with strict JSON schema output to extract natural-language technical intent (category, MPN, dimensions, district, urgency) without ever inventing catalog specs; falls back seamlessly to deterministic regex + synonym parsing.
- `POST /api/parts/compare` — Evaluates 2–4 parts side by side, flagging critical dimensional/electrical mismatches and returning an engineering verdict.
- `POST /api/inventory/parse-csv` — Parses and validates supplier CSV stock uploads against catalog SKUs before client persistence to Firestore.

---

## 3. 8-Stage Part Matching Engine (`src/lib/matchingEngine.ts`)

1. **Stage 1 · Exact SKU Match** (`100%`)
2. **Stage 2 · Manufacturer Part Number & Cross-Reference Alternative MPN Match** (`89–94%`)
3. **Stage 3 · Industrial Domain Synonym Expansion** (`dgbb`, `nrv`, `vfd`, `frl`, `smps`, `shcs`, etc.)
4. **Stage 4 · Full-Text & `pg_trgm`-Equivalent Trigram Dice Similarity**
5. **Stage 5 · Dimensional & Technical Specification Matching** (parses `ID × OD × Width` mm, kW, bar, voltage, seal type `2RS`/`ZZ`, radial clearance `C3`, material `FKM`/`SS316`)
6. **Stage 6 · Local 96-Dim Hashed Semantic Vector Cosine Similarity**
7. **Stage 7 · Compatibility Validation** (surfaces matching specs, differences, and missing attributes explicitly—never fabricates drop-in compatibility)
8. **Stage 8 · Geographic Proximity & Stock Freshness Ranking** (Haversine km distance to Maharashtra MIDC zones + stock confirmation recency)

---

## 4. Security & Access Control

- **Server-Side Secrets**: `GEMINI_API_KEY` is accessed strictly inside `server.ts` and never exposed to the browser bundle.
- **Firestore Rules (`firestore.rules`)**: Enforces fail-closed RBAC, PII isolation on `/users/{uid}`, explicit `isShared` flag on `/inventoryItems`, two-party isolation (`buyerUid` / `supplierUid`) on `/quotations` and `/orders`, terminal state locking, admin-only `/supplierVerifications`, and immutable `/auditLogs`.
- **Rules Verification**: Validated via `@firebase/eslint-plugin-security-rules` (`npm run lint:rules`) and deployed to Firestore.
