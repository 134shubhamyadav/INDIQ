# INDIQ — Industrial Intelligence Network

> **"Find. Match. Manufacture. Repair. Move."**

INDIQ is an integrated industrial intelligence and procurement network built for Maharashtra's 36-district manufacturing ecosystem. It connects component discovery, manufacturing capacity, job work, factory surplus, repair technicians, corridor logistics, and evidence-backed supplier verification on one shared infrastructure.

---

## Seven Integrated Modules

1. **PARTDNA** — Intelligent spare-part identification (text, PDF, nameplate photo), hard-constraint dimensional/seal/voltage compatibility, 3D assemblies, and MIDC stock lookup.
2. **CAPACITYX** — Manufacturing capacity matching using machine envelopes, tightest tolerance (±mm), supported alloys, and weekly open hours.
3. **JOBBRIDGE** — Custom CNC/VMC, laser/plasma cutting, welding, sheet metal, moulding, and grinding sharing the exact same non-duplicated capability graph as CAPACITYX.
4. **SURPLUSX** — Unused sealed spares, excess raw materials (SS316L/EN19), and dead-stock batch recovery with structured negotiation RFQs.
5. **SERVICEGRAPH** — Advisory-labeled symptom triage (never presented as confirmed diagnosis) and specialist workshop dispatch.
6. **LOADMESH** — Vehicle bed envelope, tonnage, and return-load corridor matching with transparent straight-line distance disclaimers (no fake GPS).
7. **TRUSTMESH** — Evidence ledger explicitly separating Verified Facts, Supplier-Declared capabilities, Platform-Derived metrics, Estimates, and Unavailable data without penalizing new unrated suppliers.

Plus a full 7-module supervised ML lifecycle (`ml_service/`, `server/mlEventStore.ts`, `server/mlOutcomeVerifier.ts`, `server/mlGateway.ts`) governed from the Admin ML Intelligence console. Only server-verified, tamper-checked business outcomes become supervised training labels; until real labeled production outcomes satisfy per-module thresholds, INDIQ honestly reports `awaiting_real_training_data` (`model_weights_loaded: false`) and executes cleanly on its deterministic TypeScript engineering fallback.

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

For complete provenance definitions, see [`docs/DATA_PROVENANCE.md`](docs/DATA_PROVENANCE.md). For system architecture, see [`docs/ARCHITECTURE.md`](docs/ARCHITECTURE.md) and [`docs/ML_PLATFORM.md`](docs/ML_PLATFORM.md).

---

## Quick Start

```bash
npm install
cp .env.example .env
# Optional: set APP_URL, FIREBASE_API_KEY, GEMINI_API_KEY (optional), ML_SERVICE_URL
npm run dev
```

The server starts on `http://localhost:3000` (Express API + Vite middleware in dev). All 7 ML modules (`scikit-learn`, `pandas`, `numpy`, `FastAPI` + deterministic TypeScript fallback) train and serve **100% locally without paid AI API keys**. Optional keys (`GEMINI_API_KEY` for stock-register photo OCR, `FIREBASE_API_KEY` override) are documented in [`.env.example`](.env.example) and [`docs/ML_PLATFORM.md`](docs/ML_PLATFORM.md).

---

## Verification & Quality Scripts

| Command | Purpose |
| :--- | :--- |
| `npm run lint` | TypeScript strict typecheck (`tsc --noEmit`) |
| `npm test` | Vitest unit, security, ML safety, and ground-truth compatibility suite |
| `python3 -m unittest discover -s ml_service/tests -v` | Python ML dataset, training, evaluation, checksum & inference tests |
| `npm run validate` | 12-point dataset & 3D catalog integrity suite |
| `npm run lint:rules` | Firestore security rules linting |
| `npm run test:api` | Live HTTP API & security verification against `http://127.0.0.1:3000` |
| `npm run build` | Production build (`vite build`) |
