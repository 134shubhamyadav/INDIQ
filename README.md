# INDIQ 2.0 — The Missing Spare Part

> **"From machine breakdown to technically validated spare-part sourcing."**

INDIQ 2.0 is an industrial sourcing and emergency breakdown procurement platform built for manufacturing clusters across Maharashtra's 36 districts. It combines deterministic engineering specification parsing, hard-constraint compatibility validation, data-provenance transparency, downtime exposure modeling, and end-to-end RFQ → Quotation → Order workflows.

---

## Core Capabilities

- **INDIQ LineDown Intelligence (6-Step Flagship Workflow)**:
  1. **Identify Component** via part number, natural-language description, PDF technical drawing, or nameplate photo (with file-header validation and strict zero-fabrication rules).
  2. **Verify Specifications** with explicit, inferred (labeled engineering rules), missing critical, and conflicting specification states, plus inline engineer override controls.
  3. **Explainable Compatibility Gate** separating engineering constraints from text similarity — hard mismatches (bore/OD/width, `2RS` vs `ZZ` seal/shield, voltage, kW, pressure shortfall, gearbox ratio, nominal DN size, material) are strictly rejected as **Incompatible**.
  4. **Supplier Discovery & Stock Freshness** with transparent 0–100 ranking breakdowns, stock confirmation timestamps, and clear 7-tier provenance labels.
  5. **Downtime Cost Intelligence** (transparent editable **Estimate** model with output/hr, margin/unit or hourly loss override, baseline vs emergency ETA comparison, and formula steps).
  6. **Emergency Procurement** end-to-end RFQ → competing quote comparison (including expired-quote rejection) → order confirmation → fulfillment state machine inside an isolated server-signed demo sandbox, plus 45-minute Express Hold gate-pass pickup.
- **36-District Maharashtra Industrial Intelligence**: MapLibre GL vector visualization, MIDC registry lookup, and district research coverage tracking.
- **Interactive 3D Industrial Assemblies**: 24 procedural Three.js mechanical component models for visual inspection.
- **Server-Signed Isolated Demo Sandbox**: 7 role-specific sandbox sessions issued as short-lived HMAC-signed Bearer tokens held strictly in memory, isolated from production state, and resettable in one click.

---

## Honest Dataset & Metrics Summary

INDIQ enforces strict separation between reference datasets, unverified directory listings, and synthetic demonstration records.

| Dataset | Count | Provenance Classification | Important Limitation |
| :--- | :---: | :--- | :--- |
| Reference Spare Parts Catalog | **174** parts | `reference_catalog` | Engineering reference metadata; verify OEM drawing before installation |
| Maharashtra Districts | **36** districts | `officially_sourced` | LGD State Code 27 |
| Operational Search Anchor Hubs | **70** areas | `officially_sourced` | Used for distance sorting (`MAHARASHTRA_INDUSTRIAL_AREAS`) |
| MIDC Industrial Area Registry | **95** entries | `officially_sourced` | Reference registry (`MIDC_INDUSTRIAL_AREAS_REGISTRY`) |
| Directory Company Profiles | **397** companies | `verified_company` / `unverified_directory` | **NOT confirmed stock-holding suppliers.** Only **16** have direct contacts, **306** are website-only, and **0** are geocoded |
| Synthetic Demo Suppliers | **117** suppliers | `synthetic_demo_supplier` | Simulated for evaluation; ratings and ISO tags are labeled **Simulated demo metrics** |
| Synthetic Demo Inventory Rows | **1,104** records | `synthetic_demo_inventory` | Sample stock only — never presented as live warehouse availability |

For complete provenance definitions, see [`docs/DATA_PROVENANCE.md`](docs/DATA_PROVENANCE.md). For system architecture, see [`docs/ARCHITECTURE.md`](docs/ARCHITECTURE.md).

---

## Quick Start

```bash
npm install
cp .env.example .env
# Optional: set GEMINI_API_KEY, APP_URL, and DEMO_SESSION_PASSCODE
npm run dev
```

The server starts on `http://localhost:3000` (Express API + Vite middleware in dev).

---

## Verification & Quality Scripts

| Command | Purpose |
| :--- | :--- |
| `npm run lint` | TypeScript strict typecheck (`tsc --noEmit`) |
| `npm test` | Vitest unit, security, and ground-truth compatibility evaluation (`tests/indiq.test.ts`, `tests/indiqRound2.test.ts`) |
| `npm run validate` | 12-point dataset & 3D catalog integrity suite |
| `npm run lint:rules` | Firestore security rules linting |
| `npm run test:api` | Live HTTP API & security verification against `http://127.0.0.1:3000` |
| `npm run build` | Production build (`vite build`) |
