# INDIQ — ML Outcome Authenticity & Data Integrity Hardening Walkthrough

# Security Summary

## Overview & Threat Model
INDIQ's 7-module supervised ML intelligence pipeline (`PARTDNA`, `CAPACITYX`, `SURPLUSX`, `JOBBRIDGE`, `SERVICEGRAPH`, `LOADMESH`, `TRUSTMESH`) relies on production transaction telemetry stored in `data/ml-events.ndjson` and consumed by `ml_service/datasets/pipeline.py`. Prior to hardening, client-facing outcome endpoints allowed unverified label injection, identity spoofing, and silent training-data corruption.

## Key Audit Findings & Remediations

| Risk Area | Before Hardening | Remediation Implemented |
| :--- | :--- | :--- |
| **Unverified Client Feedback & Feature/Group Spoofing** | `POST /api/ml/feedback` accepted client-supplied `groupId`, `supplierId`, `actorId`, `features`, and arbitrary labels without verifying against any backend transaction. | Replaced with `VerifiedOutcomeClaimSchema` (`.strict()`) in `server/mlOutcomeVerifier.ts` and `server/mlRoutes.ts`. Clients submit only `entityType`, `entityId`, `outcome` (`positive` \| `negative`), and `outcomeReason`; feature arrays, `groupId`, `supplierId`, `buyerOrganizationId`, and label provenance are derived server-side (`HTTP 400` on extra/tampered fields, `HTTP 404` on unknown entity). |
| **Cross-Organization / Non-Participant Forgery** | Any authenticated account (or Demo session) could submit feedback naming another organization's RFQ or supplier. | Enforced server-side buyer/provider/admin authorization in `verifyAndRecordBusinessOutcome()`, `canCallerDisputeEvent()`, and network workflow routes (`server/networkOpsRoutes.ts`). Non-participants receive `HTTP 403`; buyers cannot quote their own RFQs (`HTTP 403`). |
| **Duplicate, Contradictory & Fake Negative Labels** | Repeated requests or unanswered RFQs could poison training sets with inflated counts or contradictory `positive`/`negative` labels. | Implemented transaction-key & `eventId` uniqueness checks (`OutcomeConflictError` -> `HTTP 409`), idempotent quote acceptance (`quote.status !== 'submitted'` -> `HTTP 409`), and strict label policy rejecting negative feedback against open/unanswered RFQs (`HTTP 409`). |
| **Cancelled, Disputed & Unverified Entities Polluting Labels** | Cancelled RFQs/orders or unknown free-text suppliers could mix into supervised binary `1`/`0` labels. | Strictly quarantined `cancelled`, `disputed`, `manual_verification_required`, `pending_outcome`, and `unknown` outcomes (`trainingEligible: false`). Added participant dispute endpoint (`POST /api/ml/outcomes/:eventId/dispute`), non-overwrite `outcome_dispute`/`outcome_correction` reconciliation, and strict-admin review queue (`GET /api/ml/outcomes/review-queue`). |
| **Tampered / Corrupt Ledger Rows & Race Conditions** | NDJSON rows lacked cryptographic integrity hashes and relied on unguarded concurrent file writes. | Added deterministic cross-language SHA-256 `integrityHash` verification (`server/mlEventStore.ts` & `ml_service/datasets/pipeline.py`), quarantined tampered/malformed records (`tampered_excluded`), and added exclusive `wx` lockfile + atomic write safety via `NdjsonFileLedgerStorage` (`MlLedgerStorage` interface). |
| **FastAPI Feedback Side-Door & Secret Fallbacks** | FastAPI exposed `POST /feedback` without business verification, and production boots could silently use ephemeral CSPRNG salts/secrets (breaking actor pseudonym stability across restarts). | Disabled FastAPI `POST /feedback` (`HTTP 403`, `direct_feedback_disabled`), enforced `INDIQ_ML_INTERNAL_SECRET` (`>= 16` chars, fail-closed `HTTP 503`) in production, and added fail-fast startup guards (`assertProductionSecurityConfig()`) requiring `ML_PSEUDONYM_SALT`, `DEMO_SESSION_SECRET`, and internal secrets in `NODE_ENV=production`. |

---

## PoC Verification

All verification scenarios below map directly to executable assertions in `tests/mlAuthenticity.test.ts`, `ml_service/tests/test_ml_pipeline.py`, and `scripts/verifyApiAndSecurity.ts`:

1. **Rejected Feature / Identity Injection (`HTTP 400`)**:
   - Submitting `POST /api/ml/feedback` with `features`, `groupId`, or raw `supplierId` fails strict schema validation (`VerifiedOutcomeClaimSchema.strict()`) with `400 Bad Request`.
2. **Fabricated Entity / Transaction Rejected (`HTTP 404`)**:
   - Submitting `POST /api/ml/feedback` with a non-existent `entityId` (e.g. `rfq-does-not-exist-999`) returns `404 Not Found` without writing to the event ledger or demo buffer.
3. **Cross-Organization / Unrelated Participant Blocked (`HTTP 403`)**:
   - Authenticated user `buyer-other` attempting to rate `buyer-owner`'s verified `service_rfq` or submit an outcome dispute on another organization's transaction receives `403 Forbidden`.
   - Buyer attempting to self-quote their own RFQ on `POST /api/network-ops/rfqs/:rfqId/quotes` receives `403 Forbidden`.
4. **Unanswered RFQ Fake Negative Rejected (`HTTP 409`)**:
   - Attempting `POST /api/ml/feedback` with `outcome: 'negative'` on an open `service_rfq` that has zero quotes/responses is rejected with `409 Conflict` (`unanswered_rfq_cannot_be_negative`).
5. **Duplicate & Contradictory Outcomes Rejected (`HTTP 409`)**:
   - Re-submitting an outcome for an already accepted `service_quote` or `PATCH /api/network-ops/quotes/:quoteId/accept` twice returns `409 Conflict` rather than creating conflicting training rows.
6. **Cancelled & Disputed Outcomes Quarantined (`trainingEligible: false`)**:
   - Cancelling an RFQ (`PATCH /api/network-ops/rfqs/:rfqId/status`) or disputing an outcome (`POST /api/ml/outcomes/:eventId/dispute` -> `201`) records an audit event quarantined from `exportEligibleLabeledDataset()` and `ml_service/datasets/pipeline.py` binary training matrices.
7. **Admin-Only Corrections (`HTTP 403` for Demo Admin, `HTTP 201` for Strict Admin)**:
   - Demo Admin attempting `POST /api/ml/outcomes/:eventId/correct` or `GET /api/ml/outcomes/review-queue` is blocked (`403`); verified Firebase Admin succeeds (`201`/`200`), appending an immutable `outcome_correction` event without overwriting the original record.
8. **Tampered NDJSON Row & Unknown Supplier Quarantine**:
   - Modifying `outcome` or `supplierId` on disk invalidates `integrityHash`; Python `load_eligible_events()` detects the mismatch and excludes the row (`tampered_excluded`), while quotes for unknown suppliers receive `verificationStatus: 'manual_verification_required'` and are withheld from training.
9. **Production Secret Fail-Closed Guard**:
   - Calling `assertProductionSecurityConfig({ NODE_ENV: 'production' })` throws and prevents server startup when `ML_PSEUDONYM_SALT` or `DEMO_SESSION_SECRET` are unset or placeholders. FastAPI rejects requests (`503`) in `NODE_ENV=production` without `INDIQ_ML_INTERNAL_SECRET`, and always blocks `POST /feedback` (`403`).

---

## Operational Assumptions & Scaling Boundary
- The default storage backend (`NdjsonFileLedgerStorage`) provides single-node concurrency safety via exclusive lockfiles (`wx`) and atomic replacement, which assumes a single Express writer process per `INDIQ_DATA_DIR`.
- Horizontal multi-replica deployments should implement `MlLedgerStorage` (`server/mlEventStore.ts`) against a transactional database (PostgreSQL / Cloud SQL) enforcing unique `transactionKey` constraints.
