# INDIQ Quality Assurance & Test Report

## 1. Automated Verification Summary

| Check | Command / Tool | Status | Notes |
|---|---|---|---|
| TypeScript Typecheck | `npm run lint` (`tsc --noEmit`) | Verified | Zero TypeScript errors across client, server, data, and matching engine. |
| Production Bundle Build | `npm run build` (`vite build`) | Verified | Clean Vite 8 production build + unbundled `src/assets/images/` asset copy. |
| Firestore Security Rules Audit | `npm run lint:rules` (`eslint firestore.rules`) | Verified | Zero errors/warnings with `@firebase/eslint-plugin-security-rules`. Rules deployed live via Firebase RPC. |
| Backend API Smoke Tests | `curl` against live port 3000 Express server | Verified | Tested `/api/health`, `/api/industrial-areas`, `/api/parts/match` (natural language + dimensions + MPN), `/api/parts/compare`, and `/api/inventory/parse-csv`. |

---

## 2. Core Functional Test Matrix

1. **8-Stage Part Matching (`POST /api/parts/match`)**:
   - Query `"Need a 6205 bearing urgently in Pune"` -> Detects MPN `6205`, Pune proximity origin, urgency flag; ranks `INDQ-BRG-6205-2RS` and `6205-ZZ` at top with Haversine distance to Pune MIDC suppliers and stock freshness labels.
   - Query `"25x52x15 deep groove bearing"` -> Extracts `id=25, od=52, width=15 mm`, highlights matching dimensional attributes, and warns engineer to confirm seal (`2RS` vs `ZZ`) and radial clearance (`CN` vs `C3`).
   - Fallback resilience: Works 100% locally via deterministic trigram + spec + 96-dim vector engine even when `GEMINI_API_KEY` is absent.
2. **Technical Specification Comparator (`POST /api/parts/compare` & UI)**:
   - Compares 2–4 catalog parts side-by-side and flags critical mismatches (`innerDiameterMm`, `voltageV`, `mountingInterface`, etc.) with a clear engineering verdict.
3. **CSV Inventory Upload (`POST /api/inventory/parse-csv`)**:
   - Validates SKU lookup, numeric quantities/prices, status enums, and Maharashtra districts; returns structured `validRows` and row-level `errors`.
4. **Role-Based Workspaces & Firestore Security Rules**:
   - Buyer/Factory: Create Draft/Submitted RFQ, compare quotations, accept quotation (auto-creates Procurement Order), confirm delivery, and request Factory-to-Factory Surplus transfers.
   - Supplier: Add/re-confirm/delete inventory, bulk CSV upload, add custom catalog part, quote open RFQs, update order dispatch status.
   - Admin: Restricted via Firestore rules to bootstrapped verified admin account (`134shubhamyadav@gmail.com`); manages Supplier Verification Levels 1–5 and inspects stale stock (>14d) + immutable audit logs.

---

## 3. Known Limitations & Honest Notes

- Bundled suppliers, inventory quantities, prices, RFQs, and quotations are clearly marked `DEMO` for safe evaluation; real Maharashtra supplier onboarding happens live through Google Sign-In and Supplier/Admin workflows.
- MapLibre raster tiles require outbound HTTPS access to `basemaps.cartocdn.com`.
