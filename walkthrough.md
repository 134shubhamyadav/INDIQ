# INDIQ 2.0 Transformation Walkthrough

## Overview

This walkthrough summarizes the Round 2 engineering, data-credibility, security hardening, and flagship LineDown Intelligence workflow upgrades implemented on top of the existing INDIQ 2.0 repository.

### What Was Delivered

1. **Data Credibility & Provenance Taxonomy**: Added `src/lib/dataProvenance.ts` and `src/components/DataProvenanceBadge.tsx` distinguishing 7 explicit tiers. Marked seeded demo network posts with `authorVerified: false`, visibly tagged synthetic demo supplier ratings and ISO badges as **Simulated demo metrics**, and updated `README.md` with honest counts (397 directory company profiles, 16 direct contacts, 306 website-only, 0 geocoded, 70 search anchor hubs vs 95 MIDC registry entries).
2. **INDIQ LineDown Intelligence (6-Step Workflow)**: Added `src/components/LineDownIntelligenceView.tsx` wired into primary navigation and the command palette, plus `POST /api/linedown/identify`.
3. **Hard-Constraint Compatibility & Spec Parser**: Upgraded `src/lib/specParser.ts` (explicit / inferred / missing / conflicting fields, ISO 15 bearing envelopes, contradiction detection) and `src/lib/matchingEngine.ts` (non-negotiable hard rejections for bore/OD/width, `2RS` vs `ZZ`, voltage, kW, pressure shortfall, gearbox ratio, DN size, and material mismatches; separate engineering vs text similarity scores; transparent supplier ranking breakdown).
4. **Downtime Cost Intelligence**: Added `src/lib/downtimeEstimator.ts` with transparent formula steps, editable assumptions, ETA sensitivity ranking, and explicit `ESTIMATE` labeling.
5. **End-to-End Demo Procurement & Express Hold**: Added isolated `/api/procurement/*` routes seeded with the deterministic **Kolhapur Shiroli MIDC 6205-2RSH Bearing Failure** scenario (including expired-quote blocking and strict order fulfillment transitions) resettable via `POST /api/demo/reset`.
6. **Ground-Truth Evaluation & Documentation**: Created `tests/groundTruthMatching.ts` (16 labeled cases), `tests/indiqRound2.test.ts`, `docs/ARCHITECTURE.md`, and `docs/DATA_PROVENANCE.md`.

---

# Security Summary

Key protections strengthened across client and server:

- **Signed Demo Sandbox Sessions**: Replaced client-supplied role/session identity headers with short-lived, HMAC-SHA256 signed Bearer tokens issued by `POST /api/demo/session`. Tokens are stored strictly in JavaScript memory (never in `localStorage` or `sessionStorage`), verified with timing-safe checks, revocable on sign-out, and enforce server-derived role permissions.
- **Removal of Client-Side Passcodes**: Removed hardcoded demo passcodes from browser code; optional passcode checks run strictly on the server via `DEMO_SESSION_PASSCODE`.
- **Public Contact Redaction**: Added `sanitizeOrganizationForPublic()` so non-owner/non-admin callers receive masked emails, phone numbers, and GSTIN values from `GET /api/organizations`.
- **Upload File Header Validation**: Enforced magic-byte checks for JPEG, PNG, WEBP, and PDF uploads on `/api/inventory/parse-messy` and `/api/linedown/identify`.
- **Server-Derived Audit Attribution**: District status updates record the verified administrator identity from the authenticated token rather than trusting client-supplied email fields.
- **Same-Origin / Allowlist Request Policy**: Added origin checks on `/api/*` endpoints without wildcard CORS permissions.

## PoC Verification

Live regression checks in `scripts/verifyApiAndSecurity.ts` exercise and verify:

1. **Forged Session Header Rejection**: Calling `/api/demo/reset` or `/api/organizations/:id/verify` with legacy `X-INDIQ-Demo-Session: true` / `X-INDIQ-Demo-Role: platform_admin_sandbox` headers returns `401`.
2. **Token Tampering Rejection**: Modifying a signed demo Bearer token causes protected routes to return `401`.
3. **Role Boundary Enforcement**: A buyer demo token calling `/api/procurement/inventory/confirm` or `/api/organizations/:id/verify` returns `403`, while the appropriate sandbox role succeeds.
4. **Contact Masking Check**: A second user reading `GET /api/organizations` receives masked contact fields containing `***`.
5. **Upload Validation Check**: Sending plain text disguised with `imageMimeType: 'image/jpeg'` to both `/api/linedown/identify` and `/api/inventory/parse-messy` returns `400`.
6. **Procurement State Guards**: Accepting the expired demo quotation returns `409`, and skipping an order transition (`confirmed → delivered`) returns `409`.
7. **Webhook Destination Guard**: Internal, loopback, metadata, and non-allowlisted outbound webhook targets are rejected prior to network dispatch.
