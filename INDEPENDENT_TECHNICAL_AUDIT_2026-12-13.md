# INDIQ — Independent GitHub Repository Audit

**Audit date:** 13 December 2026  
**Repository:** https://github.com/134shubhamyadav/INDIQ-2  
**Branch reviewed:** `main`  
**Reviewed commit:** `c824c78e8a9517808503281bd31d995d60efb7c9`  
**Scope:** GitHub-hosted source, configuration, documentation, repository tree and commit metadata. This was a static repository review through GitHub; no code was executed and no live Firebase/deployment environment was accessed.

---

## 1. Executive assessment

INDIQ is a substantial React + TypeScript + Vite + Express + Firebase application for industrial spare-parts discovery, sourcing, RFQs, supplier workflows and Maharashtra industrial data governance. The repository has meaningful domain-specific functionality, a substantial UI, data validation scripts, server-side input schemas, Firestore rules, and useful documentation.

**Verdict: promising MVP / controlled pilot candidate; not yet proven enterprise-production-ready.**

The previous report's broad direction is plausible, but its test and production claims should not be treated as independently confirmed by this review. In particular, repository contents show that the Firestore test file is a declarative case catalogue, process-local state remains in the Express server, preview hold endpoints expose sensitive fields, and production startup/dependency configuration deserves correction.

### Repository facts observed

- Public repository; default branch: `main`.
- Latest reviewed commit: `c824c78e8a9517808503281bd31d995d60efb7c9` (13 December 2026).
- Repository tree contains 137 entries at the reviewed commit.
- Main backend: `server.ts` (1,856 lines; approximately 68.6 KB).
- React entry: `src/App.tsx` (approximately 42 KB).
- Firestore rules: approximately 37 KB.
- Dataset validation script and API/security verification script are present.
- Only one file matching a conventional test/spec filename pattern was found: `firestore.rules.test.ts`.
- No `.github/workflows/` paths were present in the reviewed repository tree.

---

## 2. Findings and priorities

### AUD-NEW-01 — Express Hold API exposes OTP and PII
**Severity: Critical for real-user production**

Evidence:
- `server.ts` lines 1712–1718: `GET /api/express-holds` returns the hold records directly.
- The record model includes `pickupOtp`, requester contact, organization and operational notes.
- `server.ts` lines 1720–1770: creation returns the complete record, including the OTP.
- Demo records include fixed, readable OTP values.

Impact:
Anyone able to call these endpoints may obtain pickup credentials and business/contact details. Constant-time OTP comparison does not compensate for disclosing the expected OTP through the same API.

Required remediation:
1. Separate public/list DTOs from internal records.
2. Never return OTPs from GET/list endpoints.
3. Deliver OTP only to the authenticated, authorized party through a verified channel.
4. Store a hash or otherwise protect the OTP at rest.
5. Enforce authenticated ownership and tenant authorization for read, create and update operations.
6. Mask personal contact details unless a caller has a legitimate workflow need.
7. Remove static demo OTPs from any production response and ensure demo data is clearly isolated.

### AUD-NEW-02 — Hold endpoints are unauthenticated and not tenant-scoped
**Severity: Critical for multi-tenant production**

Evidence:
- `GET /api/express-holds`, `POST /api/express-holds` and `PATCH /api/express-holds/:holdId` are registered without authentication middleware.
- The PATCH handler validates lifecycle transitions and OTP, but does not establish the caller's identity, hold ownership, organization membership or supplier authorization.

Impact:
A caller can create holds, enumerate holds and attempt lifecycle changes without proving they are a participating buyer, supplier or authorized operator.

Required remediation:
Implement server-side Firebase ID-token verification (prefer Firebase Admin SDK), tenant-aware authorization, ownership checks on every object access, explicit permissions for each transition, and audit logging. Keep public preview behavior on separate, non-sensitive demo endpoints.

### AUD-NEW-03 — Server-side state is volatile and bounded
**Severity: High**

Evidence:
- `server.ts` uses in-memory arrays for Express Holds (around line 1677) and Maharashtra research state (around lines 990 onward).
- Hold records are truncated to the latest 40 records at line 1769.
- README explicitly documents that hold and district edit state resets on restart.

Impact:
Restarting the process loses operational changes; multiple instances do not share a consistent source of truth; a fixed-size in-memory list is not a durable audit or transaction store.

Required remediation:
Move business-critical holds and mutable governance data to Firestore or PostgreSQL. Use atomic transactions, concurrency-safe state transitions, indexes, pagination and durable audit history. Test restart recovery and simultaneous updates.

### AUD-NEW-04 — Production start command depends on a dev dependency
**Severity: High for containerized production**

Evidence:
- `package.json`: `"start": "tsx server.ts"`.
- `tsx` is declared under `devDependencies`.
- A production install using `npm ci --omit=dev` will omit `tsx`.
- Docker Compose invokes `npm ci && npm run build && npm run start` inside a bind-mounted Node container rather than building a reproducible production image.

Impact:
A production install that omits development dependencies can fail to start. The Compose setup performs dependency installation and build at container runtime, has no immutable image build, and mounts the working tree into the application container.

Required remediation:
Compile the server to JavaScript during the build and run Node on the emitted artifact, or move the runtime loader to production dependencies. Prefer a multi-stage Dockerfile with a locked install, build stage, minimal runtime stage, non-root user and health check. Do not install/build from a mutable bind mount in production.

### AUD-NEW-05 — Admin API verification uses Identity Toolkit lookup rather than Admin SDK
**Severity: High**

Evidence:
- `server.ts` lines 1155 onward parse a bearer token and call Google's Identity Toolkit `accounts:lookup` endpoint using a public Firebase API key.
- Admin authorization is implemented in application code and tied to a bootstrapped email, as documented in repository files.

Impact:
This introduces a network dependency on every protected admin request, requires explicit timeout/error handling, and makes robust role/tenant authorization harder to centralize. A single bootstrapped email is not a sustainable multi-admin policy.

Required remediation:
Use Firebase Admin SDK `verifyIdToken` server-side; apply role and organization membership checks using trusted claims or server-owned membership records; support multiple admins; fail closed; add bounded timeouts and structured security logs. Never trust frontend-provided role/email fields.

### AUD-NEW-06 — Broadcast API permits unauthenticated outbound actions
**Severity: High**

Evidence:
- `server.ts` line 821 registers `POST /api/alerts/broadcast` with a rate limiter but no visible authentication/authorization middleware.
- Payload schema includes provider configuration fields such as phone numbers, API keys and webhook URL.

Impact:
IP rate limiting limits volume per process but does not establish who is permitted to trigger operational notifications. The route may be abused to send messages or trigger third-party integrations, and process-local rate limiting does not coordinate across replicas.

Required remediation:
Require authenticated, tenant-authorized callers; validate allowed destinations and provider configuration on the server; apply tenant/user quotas and global spend/abuse controls; redact credentials from logs; use a distributed limiter where multiple instances are deployed; and add idempotency and delivery audit records.

### AUD-NEW-07 — Firestore rules tests are specifications, not executable tests
**Severity: High for release assurance**

Evidence:
- `firestore.rules.test.ts` exports a `DIRTY_DOZEN_CASES` array of 12 test descriptions.
- It does not import or invoke Firebase Rules Unit Testing APIs, initialize an emulator, execute reads/writes, or assert actual `PERMISSION_DENIED` outcomes.
- No `.github/workflows/` directory was found.

Impact:
The presence of a test-case catalogue is not evidence that the deployed rules reject adversarial operations. Static linting does not establish runtime authorization behavior.

Required remediation:
Implement executable tests using `@firebase/rules-unit-testing` against Firestore Emulator. Cover positive and negative cases, including query/list behavior, cross-tenant access, privilege escalation, immutable audit logs, timestamps and all commercial collections. Add CI to run the emulator suite on pull requests and pushes.

### AUD-NEW-08 — Trust proxy is configured broadly
**Severity: Medium; deployment-dependent**

Evidence:
- `server.ts` line 161 sets `app.set('trust proxy', 1)`.
- Rate limiting uses `req.ip` (lines 195–200).

Impact:
This is correct only when the network topology has exactly one trusted proxy hop and the deployment prevents clients from bypassing that proxy. Incorrect proxy assumptions can permit IP spoofing or rate-limit identity confusion.

Required remediation:
Document the expected reverse-proxy chain and configure trust to exact known proxy addresses/hops. Verify that the app cannot be reached directly from untrusted networks in production.

### AUD-NEW-09 — Documentation and implementation drift
**Severity: Medium**

Evidence:
- `README.md` describes 6 departments and 18 categories.
- `ARCHITECTURE.md` refers to 16 industrial corridors.
- The README's scripts section describes a 12-check validation suite; this repository review did not execute it.
- The previous report cited an 18-category taxonomy while some prior project descriptions used different counts.

Impact:
Conflicting documentation makes operational claims and data coverage difficult to verify.

Required remediation:
Generate counts from the actual datasets/scripts where practical. State snapshot dates, source links, exact validation command and observed result. Clearly label current implementation, intended design and historical milestones.

### AUD-NEW-10 — Large image assets remain a delivery cost
**Severity: Medium / performance opportunity**

Evidence:
The recursive tree includes multiple source JPG assets in the approximate 0.58–1.08 MB range, including hero, bento and product images.

Impact:
These assets can add substantial transfer weight depending on which are loaded on the landing page and whether responsive/lazy loading is used.

Required remediation:
Measure actual network transfer and LCP on representative mobile profiles. Generate AVIF/WebP variants, responsive `srcset`, explicit dimensions and lazy loading for below-the-fold images. Retain an appropriate high-quality fallback.

### AUD-NEW-11 — `server.ts` is a large mixed-responsibility module
**Severity: Medium / maintainability**

Evidence:
`server.ts` is 1,856 lines and combines middleware, API schemas, district data state, admin auth, alert integrations and hold lifecycle logic.

Impact:
This increases change risk and makes unit-level testing and ownership boundaries harder to maintain.

Required remediation:
Incrementally extract route modules, domain services, validators, repositories and auth middleware. Keep behavior unchanged during refactoring and require route-level regression tests.

### AUD-NEW-12 — Environment and deployment contract needs consolidation
**Severity: Medium**

Evidence:
- `.env.example` documents `GEMINI_API_KEY` and `APP_URL`.
- `docker-compose.yml` defines `POSTGRES_PASSWORD` and application environment values but does not visibly pass the full application configuration contract into the app service.
- The README lists `WEBHOOK_SIGNING_SECRET`, while the provided example file does not document it.

Impact:
Local, container and hosted environments can behave differently, and operators may not know which variables are required, optional or injected externally.

Required remediation:
Create one authoritative environment reference with required/optional flags, validation at startup, safe defaults, secret handling and deployment-specific examples. Never commit actual credentials.

---

## 3. Test and evidence status

| Area | Repository evidence | Independent status |
|---|---|---|
| Repository metadata / commit history | GitHub API | Inspected |
| Package scripts and dependency placement | `package.json` | Inspected; not executed |
| Server routes and middleware | `server.ts` | Static inspection |
| Firestore rules | `firestore.rules` | File exists; not emulator-executed |
| Firestore adversarial cases | `firestore.rules.test.ts` | Declarative cases only |
| Dataset validator | `scripts/validateIndiqData.ts` | Present; not executed |
| API regression script | `scripts/verifyApiAndSecurity.ts` | Present; not executed |
| CI workflows | Recursive repository tree | No workflow files found |
| Production build | No local runtime in this review | Not run |
| TypeScript check | No local runtime in this review | Not run |
| Dependency vulnerability scan | No package audit executed | Not run |
| Live Firebase rules/deployment | No Firebase project access used | Not verified |
| Browser E2E / responsive tests | No browser session used | Not verified |

**Important:** The report does not repeat the previous 12/12, 6/6, zero-vulnerability or live-deployment claims as independently verified. Those may have been run by the project owner, but this review did not execute them.

---

## 4. Remediation plan

### P0 — Before real users or live industrial transactions
1. Remove OTP and sensitive contact data from list/create responses.
2. Require authentication, ownership and tenant authorization on all hold operations.
3. Protect and authorize alert broadcasts.
4. Replace demo credentials/OTP exposure in production paths.
5. Persist holds and critical mutable records.

### P1 — Before multi-tenant production
1. Adopt Firebase Admin token verification and centralized RBAC.
2. Add organization membership and tenant isolation tests.
3. Implement executable Firestore Emulator tests.
4. Add GitHub Actions CI for typecheck, lint, dataset validation, rules tests and build.
5. Correct production runtime dependency and Docker build strategy.
6. Add operational logging, readiness checks, backups and recovery tests.

### P2 — Quality and scale
1. Extract the Express monolith incrementally.
2. Optimize large image assets after measuring LCP/network weight.
3. Reconcile documentation and data-count drift.
4. Add Playwright workflows for buyer, supplier and admin journeys.
5. Validate proxy trust, distributed rate limiting and external integration timeouts in the target deployment.

---

## 5. Scorecard

This is a provisional static-review assessment, not a benchmark or certification.

| Dimension | Score / 10 | Basis |
|---|---:|---|
| Product scope and domain implementation | 8.0 | Broad industrial workflows and domain-specific matching/data tooling are present |
| Architecture and maintainability | 6.5 | Clear client/domain separation in places; server remains large and mixed-responsibility |
| Security design | 5.5 | Useful Firestore rules and hardening present; hold and broadcast routes remain exposed |
| Persistence and multi-tenancy | 4.5 | User/commercial Firestore model exists, but important Express state remains process-local and tenant enforcement for hold routes is absent |
| Data quality and provenance process | 7.0 | Dedicated validation and provenance docs/scripts exist; execution and upstream evidence not independently checked |
| Frontend and UX implementation | 7.5 | Large responsive React UI and visual tooling present; browser behavior not tested here |
| API reliability | 5.5 | Zod validation and rate limiters present; sensitive endpoints lack auth and durable state |
| Automated testing and CI | 3.5 | Validation scripts exist, but rules test is declarative and no workflow directory was found |
| Performance | 6.5 | Lazy loading/chunking commit is present; significant JPG assets remain and runtime metrics not measured |
| Deployment readiness | 4.5 | Compose is a reference stack, not a reproducible hardened production image; start command uses dev dependency |

**Indicative overall: 5.9 / 10.** The score is intentionally more conservative than the previous 7.65/10 because this review inspected the current GitHub tree but did not reproduce runtime checks, and because exposed hold/broadcast APIs are material production risks.

---

## 6. Acceptance criteria for enterprise readiness

Do not call the platform enterprise-ready until all of the following are demonstrated:

- No hold list/read/create/update API reveals OTP or unnecessary PII.
- Every sensitive operation verifies Firebase ID token and server-authoritative role.
- Tenant A cannot read or mutate Tenant B's records, including through guessed IDs or query filters.
- Hold transitions are transactionally enforced and OTP verification is one-time, expiry-bound and rate-limited.
- State persists across restarts and works correctly with at least two application instances.
- Broadcast requests are authenticated, authorized, quota-controlled and auditable.
- Firestore Emulator tests execute in CI and include both allowed and denied cases.
- Clean production container starts after installing runtime dependencies only.
- Build, typecheck, lint, data validation, tests and security scan have recorded CI results.
- Backup and restore procedures are rehearsed.
- Buyer, supplier and admin end-to-end journeys pass in a browser.
- Data claims carry source provenance, snapshot date and reproducible validation results.

---

## 7. Scope limitations

This was a GitHub-hosted static repository audit. It did not:
- clone or execute the code;
- install dependencies;
- run `npm run build`, `npm run lint`, `npm run validate` or API scripts;
- run Firebase Emulator or inspect live Firestore configuration;
- access production secrets or infrastructure;
- perform penetration testing or load testing;
- visually test every browser route.

Therefore, findings above are either directly observed in repository files or explicitly identified as unverified. Runtime exploitability and deployed configuration must be confirmed in an authorized test environment.

**Final recommendation:** Treat INDIQ as a capable MVP suitable for controlled demos and carefully bounded pilots using non-sensitive/demo workflows. Do not process real gate-pass OTPs, confidential procurement data or multi-tenant industrial transactions until P0 controls and persistence are implemented and tested.
