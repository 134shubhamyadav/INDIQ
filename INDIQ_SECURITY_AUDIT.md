# INDIQ 2.0 — Security Audit & Verification Report

## 1. Executive Security Summary
INDIQ 2.0 enforces server-side authentication, strict role-based access control, isolated demo sandbox execution, SSRF-protected outbound alerting, masked counter-pickup OTP handling, spreadsheet formula neutralization on exports, and 20-collection Cloud Firestore security rules deployed directly to the project database.

All 9 live security and API regression checks (`npm run test:api`), 7 automated unit/invariant tests (`npm test`), Firestore rules static analysis (`npm run lint:rules`), and dependency auditing (`bun audit`) passed with zero errors or vulnerabilities.

## 2. Key Security Controls Implemented & Verified
1. **Strict Server-Side Authentication on All Mutating Endpoints:**
   - `POST /api/express-holds`, `PATCH /api/express-holds/:id`, `POST /api/alerts/broadcast`, `POST /api/network/posts`, `POST /api/network/posts/:id/like|comments|report`, and `POST /api/organizations` require either a verified Firebase Bearer ID token (validated via Firebase Identity Toolkit) or an explicit Demo Sandbox session header (`X-INDIQ-Demo-Session: true`).
   - Unauthenticated requests to all 5 primary mutation routes return `401 Unauthorized` (verified live in check `#02`).
   - Forged Bearer JWT tokens on admin governance routes return `401 Unauthorized`.
2. **Zero Raw OTP Exposure on Read Endpoints + Finite State Machine:**
   - `POST /api/express-holds` returns the one-time Gate-Pass OTP only in the creation response.
   - `GET /api/express-holds` passes every record through `sanitizeHoldForList()`, stripping `pickupOtp` completely and returning `pickupOtpMasked: "INDQ-****"` (verified in both Vitest and live check `#04`).
   - State skipping (`requested` -> `picked_up_line_restored`) returns `409 Conflict`; blank or wrong OTP returns `400 Bad Request`; terminal states are locked (`409 Conflict`).
3. **SSRF & Outbound Webhook Hardening:**
   - Custom webhook URLs on `POST /api/alerts/broadcast` require `https://`, reject direct IP literals, resolve DNS and block loopback/link-local/private IPv4 & IPv6 ranges (`127.0.0.0/8`, `169.254.0.0/16`, `10.0.0.0/8`, `172.16.0.0/12`, `192.168.0.0/16`, `::1`, `fc00::/7`), and enforce an explicit hostname allowlist.
   - Verified live in check `#05`: cloud metadata (`169.254.169.254`), loopback (`127.0.0.1`), and untrusted hosts are blocked before any outbound HTTP call is made, even inside Demo Sandbox sessions.
4. **Anti-Spoofing Organization Verification:**
   - `POST /api/organizations` ignores any client-supplied `verificationStatus` and unconditionally stores `pending_review`.
   - Non-admin callers attempting `PATCH /api/organizations/:id/verify` receive `403 Forbidden` (verified live in check `#07`).
5. **Isolated Demo Sandbox Architecture:**
   - Demo accounts write strictly to in-memory `demoSandboxState` and cannot read or mutate production `data/indiq-runtime-state.json` or production Firestore admin governance records.
   - `POST /api/demo/reset` clears only `demoSandboxState` and rejects non-demo calls with `403`.
6. **Cloud Firestore Rules Hardening (`firestore.rules`):**
   - Default deny-all fallback (`allow read, write: if false`).
   - Explicit ownership checks, field-level schema & length validation, immutable creator/timestamp fields, and server-side admin verification on all 20 collections (`organizations`, `procurementCarts`, `networkPosts`, `comments`, `networkFollows`, `notifications`, plus all 14 core & Maharashtra registry collections).
   - Passed `npm run lint:rules` with 0 warnings/errors and deployed live to Firestore.
7. **HTTP Security Headers & Export Hygiene:**
   - `X-Powered-By` disabled; `X-Content-Type-Options: nosniff` and `Referrer-Policy: strict-origin-when-cross-origin` enforced; `X-Frame-Options` intentionally omitted for embedded iframe preview compatibility.
   - CSV district exports neutralize spreadsheet formula prefixes (`=`, `+`, `-`, `@`, `\t`, `\r`).

## 3. Dependency & Known Residual Security Notes
- **Dependency Audit:** `bun audit` verified **0 vulnerabilities across 541 packages**.
- **Residual Operational Recommendations for Full Cloud Production:**
  - Replace in-memory express rate-limiter store with Redis when scaling horizontally across multiple server replicas.
  - Configure `FIREBASE_SERVICE_ACCOUNT_JSON` / Firebase Admin SDK with explicit `ALLOWED_ADMIN_EMAILS` and `ALLOWED_WEBHOOK_HOSTS` in production secrets management.
  - Execute `firestore.rules.test.ts` against the Firebase Local Emulator Suite in a CI runner with JVM installed to complement deployed rules linting.
