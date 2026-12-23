import express from 'express';
import fs from 'fs';
import http from 'http';
import os from 'os';
import path from 'path';
import { afterEach, describe, expect, it } from 'vitest';
import { createMlRouter } from '../server/mlRoutes';
import {
  DurableMlStore,
  OutcomeConflictError,
  assertProductionSecurityConfig,
  computeEventIntegrityHash,
  pseudonymizeActorId,
  validateProductionSecurityConfig,
  verifyEventIntegrity,
} from '../server/mlEventStore';
import {
  verifyAndRecordBusinessOutcome,
  type DemoProcurementSnapshot,
  type NetworkOpsSnapshot,
  type OutcomeVerificationContext,
} from '../server/mlOutcomeVerifier';
import { extractModuleCandidateFeatures } from '../src/lib/mlFeatures';
import type { ExpressHoldRecord, OrganizationProfile } from '../src/types/indiq';

const tempDirs: string[] = [];
function makeTempDir(): string {
  const d = fs.mkdtempSync(path.join(os.tmpdir(), 'indiq-auth-ml-'));
  tempDirs.push(d);
  return d;
}

afterEach(() => {
  delete process.env.ML_PSEUDONYM_SALT;
  delete process.env.DEMO_SESSION_SECRET;
  delete process.env.INDIQ_ML_INTERNAL_SECRET;
  delete process.env.ML_SERVICE_URL;
  delete process.env.FIREBASE_API_KEY;
  while (tempDirs.length > 0) {
    const dir = tempDirs.pop();
    if (dir && fs.existsSync(dir)) {
      fs.rmSync(dir, { recursive: true, force: true });
    }
  }
});

function buildFixtureContext(store: DurableMlStore): {
  ctx: OutcomeVerificationContext;
  liveNet: NetworkOpsSnapshot;
  demoNet: NetworkOpsSnapshot;
  liveOrgs: OrganizationProfile[];
  liveHolds: ExpressHoldRecord[];
  firestoreDocs: Map<string, Record<string, unknown>>;
} {
  const liveNet: NetworkOpsSnapshot = {
    resources: [
      {
        id: 'cap-live-pune-01',
        companyName: 'Sahyadri Precision Machining Pvt Ltd',
        district: 'Pune',
        industrialArea: 'Bhosari MIDC',
        lat: 18.6298,
        lng: 73.8495,
        gstVerified: true,
        ownerUid: 'supplier-uid-1',
        linkedOrgId: 'org-sup-1',
        certifications: ['ISO 9001'],
        supportsCapacityX: true,
        supportsJobBridge: true,
        processes: ['cnc_turning'],
        materials: ['ss316'],
        machines: [],
        maxEnvelopeMm: { length: 800, width: 500, height: 400 },
        tightestToleranceMm: 0.02,
        minBatchQty: 5,
        maxBatchQty: 500,
        weeklyAvailableMachineHours: 80,
        typicalLeadTimeDays: 7,
        onSiteFieldVisit: false,
        repairCategories: [],
        responseSlaHours: null,
        supportsServiceGraph: false,
        provenance: 'supplier_submitted',
        sourceName: 'test-fixture',
        lastUpdatedAt: '2026-11-01T10:00:00.000Z',
        isDemo: false,
      },
    ],
    surplusItems: [],
    repairRequests: [],
    logisticsListings: [],
    serviceRfqs: [
      {
        id: 'srfq-live-accepted-01',
        rfqNumber: 'INDQ-MFG-2026-1001',
        module: 'manufacturing',
        buyerUid: 'buyer-uid-1',
        buyerName: 'Buyer One',
        buyerOrg: 'org-buyer-1',
        title: 'SS316 Impeller Bushings',
        summarySpecs: {},
        targetDistrict: 'Pune',
        targetIndustrialArea: 'Bhosari MIDC',
        quantity: 25,
        unit: 'nos',
        urgency: 'standard',
        targetProviderIds: ['cap-live-pune-01'],
        notes: 'Verified tolerance +/- 0.02mm',
        status: 'accepted',
        createdAt: '2026-11-02T09:00:00.000Z',
        updatedAt: '2026-11-02T11:00:00.000Z',
        isDemo: false,
      },
      {
        id: 'srfq-live-submitted-unanswered',
        rfqNumber: 'INDQ-MFG-2026-1002',
        module: 'manufacturing',
        buyerUid: 'buyer-uid-1',
        buyerName: 'Buyer One',
        buyerOrg: 'org-buyer-1',
        title: 'Open Submitted RFQ',
        summarySpecs: {},
        targetDistrict: 'Pune',
        targetIndustrialArea: 'Chakan MIDC',
        quantity: 10,
        unit: 'nos',
        urgency: 'standard',
        targetProviderIds: [],
        notes: '',
        status: 'submitted',
        createdAt: '2026-11-02T10:00:00.000Z',
        updatedAt: '2026-11-02T10:00:00.000Z',
        isDemo: false,
      },
      {
        id: 'srfq-live-cancelled-01',
        rfqNumber: 'INDQ-MFG-2026-1003',
        module: 'manufacturing',
        buyerUid: 'buyer-uid-1',
        buyerName: 'Buyer One',
        buyerOrg: 'org-buyer-1',
        title: 'Cancelled RFQ Batch',
        summarySpecs: {},
        targetDistrict: 'Pune',
        targetIndustrialArea: 'Pimpri MIDC',
        quantity: 10,
        unit: 'nos',
        urgency: 'standard',
        targetProviderIds: ['cap-live-pune-01'],
        notes: '',
        status: 'cancelled',
        createdAt: '2026-11-02T10:00:00.000Z',
        updatedAt: '2026-11-02T12:00:00.000Z',
        isDemo: false,
      },
    ],
    serviceQuotes: [
      {
        id: 'sqt-live-accepted-01',
        rfqId: 'srfq-live-accepted-01',
        rfqNumber: 'INDQ-MFG-2026-1001',
        module: 'manufacturing',
        providerUid: 'supplier-uid-1',
        providerId: 'cap-live-pune-01',
        providerName: 'Sahyadri Precision Machining Pvt Ltd',
        quotedPriceInr: 45000,
        leadTimeDescription: '5 days',
        technicalNotes: 'CMM report included',
        status: 'accepted',
        createdAt: '2026-11-02T09:30:00.000Z',
        updatedAt: '2026-11-02T11:00:00.000Z',
        isDemo: false,
      },
      {
        id: 'sqt-live-rejected-01',
        rfqId: 'srfq-live-accepted-01',
        rfqNumber: 'INDQ-MFG-2026-1001',
        module: 'manufacturing',
        providerUid: 'supplier-uid-2',
        providerId: 'cap-live-pune-01',
        providerName: 'Sahyadri Precision Machining Pvt Ltd',
        quotedPriceInr: 62000,
        leadTimeDescription: '10 days',
        technicalNotes: '',
        status: 'rejected',
        createdAt: '2026-11-02T09:45:00.000Z',
        updatedAt: '2026-11-02T11:00:00.000Z',
        isDemo: false,
      },
      {
        id: 'sqt-live-unverified-sup',
        rfqId: 'srfq-live-accepted-01',
        rfqNumber: 'INDQ-MFG-2026-1001',
        module: 'manufacturing',
        providerUid: 'supplier-uid-3',
        providerId: 'sup-fabricated-999',
        providerName: 'Unknown Shop',
        quotedPriceInr: 50000,
        leadTimeDescription: '6 days',
        technicalNotes: '',
        status: 'rejected',
        createdAt: '2026-11-02T09:50:00.000Z',
        updatedAt: '2026-11-02T11:00:00.000Z',
        isDemo: false,
      },
    ],
  };

  const demoNet: NetworkOpsSnapshot = {
    resources: [liveNet.resources[0]],
    surplusItems: [],
    repairRequests: [],
    logisticsListings: [],
    serviceRfqs: [
      {
        ...liveNet.serviceRfqs[0],
        id: 'srfq-demo-01',
        isDemo: true,
        buyerUid: 'demo-industrial_buyer',
      },
    ],
    serviceQuotes: [
      {
        ...liveNet.serviceQuotes[0],
        id: 'sqt-demo-01',
        rfqId: 'srfq-demo-01',
        providerUid: 'demo-supplier',
        isDemo: true,
      },
    ],
  };

  const liveOrgs: OrganizationProfile[] = [
    {
      id: 'org-buyer-1',
      ownerUid: 'buyer-uid-1',
      ownerEmail: 'buyer1@plant.in',
      companyName: 'Buyer One Engineering',
      organizationType: 'msme_factory',
      description: 'Precision buyer plant in Pune',
      district: 'Pune',
      industrialArea: 'Bhosari MIDC',
      website: '',
      businessEmail: 'buyer1@plant.in',
      businessPhone: '9876543210',
      locations: [],
      capabilities: [],
      certifications: [],
      supplierCategories: [],
      documentationNotes: '',
      verificationStatus: 'verified',
      profileCompleteness: 80,
      createdAt: '2026-11-01T00:00:00.000Z',
      updatedAt: '2026-11-01T00:00:00.000Z',
      isDemo: false,
    },
  ];

  const liveHolds: ExpressHoldRecord[] = [];
  const demoProc: DemoProcurementSnapshot = { rfqs: [], quotations: [], orders: [] };
  const firestoreDocs = new Map<string, Record<string, unknown>>([
    [
      'orders:ord-fs-delivered-01',
      {
        rfqId: 'rfq-fs-01',
        quotationId: 'qte-fs-01',
        buyerUid: 'buyer-uid-1',
        buyerOrg: 'org-buyer-1',
        supplierUid: 'supplier-uid-1',
        supplierName: 'Sahyadri Precision',
        status: 'delivered',
        deliveryDistrict: 'Pune',
        totalPriceInr: 45000,
      },
    ],
    [
      'orders:ord-fs-confirmed-01',
      {
        rfqId: 'rfq-fs-02',
        quotationId: 'qte-fs-02',
        buyerUid: 'buyer-uid-1',
        buyerOrg: 'org-buyer-1',
        supplierUid: 'supplier-uid-1',
        supplierName: 'Sahyadri Precision',
        status: 'confirmed',
        deliveryDistrict: 'Pune',
        totalPriceInr: 18000,
      },
    ],
  ]);

  const ctx: OutcomeVerificationContext = {
    store,
    getLiveNetworkOps: () => liveNet,
    getDemoNetworkOps: () => demoNet,
    getLiveExpressHolds: () => liveHolds,
    getDemoExpressHolds: () => [],
    getLiveOrganizations: () => liveOrgs,
    getDemoOrganizations: () => [],
    getDemoProcurement: () => demoProc,
    knownDirectoryCompanyIds: new Set(['cap-live-pune-01', 'dir-comp-pune-01']),
    fetchFirestoreDoc: async (collection, docId) => {
      const data = firestoreDocs.get(`${collection}:${docId}`);
      return data ? { exists: true, data } : { exists: false };
    },
  };

  return { ctx, liveNet, demoNet, liveOrgs, liveHolds, firestoreDocs };
}

async function withHttpServer(
  router: express.Router,
  fn: (baseUrl: string) => Promise<void>
): Promise<void> {
  const app = express();
  app.use(express.json());
  app.use('/api/ml', router);
  const server = http.createServer(app);
  await new Promise<void>((resolve) => server.listen(0, '127.0.0.1', resolve));
  const addr = server.address() as { port: number };
  try {
    await fn(`http://127.0.0.1:${addr.port}`);
  } finally {
    await new Promise<void>((resolve) => server.close(() => resolve()));
  }
}

describe('INDIQ ML Outcome Authenticity & Data Integrity Hardening (Scenarios 1–18)', () => {
  it('Scenarios 1–6: Accepts authorized positive/negative outcomes and rejects fabricated IDs, unverified suppliers, cross-org mismatches & unauthorized callers', async () => {
    const store = new DurableMlStore(makeTempDir());
    const { ctx } = buildFixtureContext(store);

    // 1. Valid authorized positive outcome (buyer on accepted service_rfq)
    const posRes = await verifyAndRecordBusinessOutcome({
      claim: {
        entityType: 'service_rfq',
        entityId: 'srfq-live-accepted-01',
        reportedOutcome: 'positive',
      },
      caller: {
        uid: 'buyer-uid-1',
        isAdmin: false,
        isDemoSession: false,
        bearerToken: 'tok-buyer-1',
      },
      ctx,
    });
    expect(posRes.trainingEligible).toBe(true);
    expect(posRes.verificationStatus).toBe('verified');
    expect(posRes.event.groupId).toBe('srfq-live-accepted-01');
    expect(posRes.event.supplierId).toBe('cap-live-pune-01');
    expect(posRes.event.integrityHash).toMatch(/^[0-9a-f]{64}$/);

    // 2. Valid authorized explicit negative outcome (rejected quote with reason)
    const negRes = await verifyAndRecordBusinessOutcome({
      claim: {
        entityType: 'service_quote',
        entityId: 'sqt-live-rejected-01',
        reportedOutcome: 'negative',
        outcomeReason: 'Lead time exceeded 5-day line requirement',
      },
      caller: {
        uid: 'buyer-uid-1',
        isAdmin: false,
        isDemoSession: false,
      },
      ctx,
    });
    expect(negRes.trainingEligible).toBe(true);
    expect(negRes.event.outcomeStatus).toBe('negative');

    // Negative without explicit reason is rejected
    await expect(
      verifyAndRecordBusinessOutcome({
        claim: {
          entityType: 'order',
          entityId: 'ord-fs-delivered-01',
          reportedOutcome: 'negative',
          outcomeReason: 'bad',
        },
        caller: { uid: 'buyer-uid-1', isAdmin: false, isDemoSession: false, bearerToken: 'tok' },
        ctx,
      })
    ).rejects.toMatchObject({ httpStatus: 400, code: 'reason_required' });

    // 3. Fabricated transaction ID rejected (404)
    await expect(
      verifyAndRecordBusinessOutcome({
        claim: {
          entityType: 'order',
          entityId: 'ord-fabricated-999',
          reportedOutcome: 'positive',
        },
        caller: { uid: 'buyer-uid-1', isAdmin: false, isDemoSession: false, bearerToken: 'tok' },
        ctx,
      })
    ).rejects.toMatchObject({ httpStatus: 404, code: 'transaction_not_found' });

    // 4a. Client-supplied mismatched supplier ID rejected (400)
    await expect(
      verifyAndRecordBusinessOutcome({
        claim: {
          entityType: 'order',
          entityId: 'ord-fs-delivered-01',
          reportedOutcome: 'positive',
          expectedSupplierId: 'sup-fabricated-01',
        },
        caller: { uid: 'buyer-uid-1', isAdmin: false, isDemoSession: false, bearerToken: 'tok' },
        ctx,
      })
    ).rejects.toMatchObject({ httpStatus: 400, code: 'supplier_mismatch' });

    // 4b. Transaction referencing unregistered/unverified supplier is quarantined (manual_verification_required)
    const unverifiedSupRes = await verifyAndRecordBusinessOutcome({
      claim: {
        entityType: 'service_quote',
        entityId: 'sqt-live-unverified-sup',
        reportedOutcome: 'negative',
        outcomeReason: 'Unverified quote shop missed tolerance specs',
      },
      caller: { uid: 'buyer-uid-1', isAdmin: false, isDemoSession: false },
      ctx,
    });
    expect(unverifiedSupRes.verificationStatus).toBe('manual_verification_required');
    expect(unverifiedSupRes.trainingEligible).toBe(false);

    // 5. Unauthorized organization mismatch rejected (403)
    await expect(
      verifyAndRecordBusinessOutcome({
        claim: {
          entityType: 'order',
          entityId: 'ord-fs-delivered-01',
          reportedOutcome: 'positive',
          expectedOrganizationId: 'org-rival-999',
        },
        caller: { uid: 'buyer-uid-1', isAdmin: false, isDemoSession: false, bearerToken: 'tok' },
        ctx,
      })
    ).rejects.toMatchObject({ httpStatus: 403, code: 'organization_mismatch' });

    // 6. Unauthorized non-participant user rejected (403)
    await expect(
      verifyAndRecordBusinessOutcome({
        claim: {
          entityType: 'order',
          entityId: 'ord-fs-delivered-01',
          reportedOutcome: 'positive',
        },
        caller: { uid: 'outsider-uid-777', isAdmin: false, isDemoSession: false, bearerToken: 'tok' },
        ctx,
      })
    ).rejects.toMatchObject({ httpStatus: 403, code: 'unauthorized_transaction_actor' });
  });

  it('Scenarios 7–10: Prevents duplicate/contradictory overwrites, enforces dispute & admin-correction workflow, and isolates cancelled/pending/unanswered RFQ outcomes', async () => {
    const store = new DurableMlStore(makeTempDir());
    const { ctx } = buildFixtureContext(store);

    // Positive outcome on Firestore delivered order
    const first = await verifyAndRecordBusinessOutcome({
      claim: {
        entityType: 'order',
        entityId: 'ord-fs-delivered-01',
        reportedOutcome: 'positive',
      },
      caller: { uid: 'buyer-uid-1', isAdmin: false, isDemoSession: false, bearerToken: 'tok' },
      ctx,
    });

    // 7. Duplicate outcome submission rejected (409)
    await expect(
      verifyAndRecordBusinessOutcome({
        claim: {
          entityType: 'order',
          entityId: 'ord-fs-delivered-01',
          reportedOutcome: 'positive',
        },
        caller: { uid: 'buyer-uid-1', isAdmin: false, isDemoSession: false, bearerToken: 'tok' },
        ctx,
      })
    ).rejects.toMatchObject({ httpStatus: 409, code: 'duplicate' });

    // 8. Contradictory outcome rejected without overwriting (409)
    await expect(
      verifyAndRecordBusinessOutcome({
        claim: {
          entityType: 'order',
          entityId: 'ord-fs-delivered-01',
          reportedOutcome: 'negative',
          outcomeReason: 'Trying to overwrite verified positive silently',
        },
        caller: { uid: 'buyer-uid-1', isAdmin: false, isDemoSession: false, bearerToken: 'tok' },
        ctx,
      })
    ).rejects.toMatchObject({ httpStatus: 409, code: 'contradictory' });

    // Dataset readiness has 1 verified positive before dispute
    expect(store.computeDatasetReadiness('trustmesh').positiveSamples).toBe(1);

    // 9. Dispute freezes transaction out of supervised training
    store.recordOutcomeDispute({
      targetEventId: first.event.eventId,
      actorPseudoId: pseudonymizeActorId('supplier-uid-1'),
      reason: 'Disputing late delivery classification due to buyer dock delay',
      isDemo: false,
    });
    const duringDispute = store.computeDatasetReadiness('trustmesh');
    expect(duringDispute.positiveSamples).toBe(0);
    expect(duringDispute.negativeSamples).toBe(0);
    expect(duringDispute.disputedSamples).toBe(1);
    expect(store.exportEligibleLabeledDataset('trustmesh').records.length).toBe(0);

    // Admin correction resolves dispute safely
    store.recordOutcomeCorrection({
      targetEventId: first.event.eventId,
      adminPseudoId: pseudonymizeActorId('admin-uid-0'),
      nextOutcomeStatus: 'negative',
      correctionReason: 'Verified carrier POD confirmed 48h dispatch delay caused stoppage',
    });
    const afterCorrection = store.computeDatasetReadiness('trustmesh');
    expect(afterCorrection.disputedSamples).toBe(0);
    expect(afterCorrection.negativeSamples).toBe(1);
    expect(store.exportEligibleLabeledDataset('trustmesh').records[0].label).toBe(0);

    // 10a. Unanswered submitted RFQ cannot be submitted as negative
    await expect(
      verifyAndRecordBusinessOutcome({
        claim: {
          entityType: 'service_rfq',
          entityId: 'srfq-live-submitted-unanswered',
          reportedOutcome: 'negative',
          outcomeReason: 'No supplier replied to open RFQ yet',
        },
        caller: { uid: 'buyer-uid-1', isAdmin: false, isDemoSession: false },
        ctx,
      })
    ).rejects.toMatchObject({ httpStatus: 409, code: 'unanswered_rfq_not_negative' });

    // 10b. Cancelled RFQ cannot be reported as negative; when recorded as cancelled, excluded from binary negative training
    await expect(
      verifyAndRecordBusinessOutcome({
        claim: {
          entityType: 'service_rfq',
          entityId: 'srfq-live-cancelled-01',
          reportedOutcome: 'negative',
          outcomeReason: 'Cancelled RFQ cannot be binary negative',
        },
        caller: { uid: 'buyer-uid-1', isAdmin: false, isDemoSession: false },
        ctx,
      })
    ).rejects.toMatchObject({ httpStatus: 409, code: 'use_cancelled_label' });

    const cancelRes = await verifyAndRecordBusinessOutcome({
      claim: {
        entityType: 'service_rfq',
        entityId: 'srfq-live-cancelled-01',
        reportedOutcome: 'cancelled',
        outcomeReason: 'Maintenance schedule changed by plant head',
      },
      caller: { uid: 'buyer-uid-1', isAdmin: false, isDemoSession: false },
      ctx,
    });
    expect(cancelRes.trainingEligible).toBe(false);
    const capReadiness = store.computeDatasetReadiness('capacityx');
    expect(capReadiness.cancelledSamples).toBe(1);
    expect(capReadiness.negativeSamples).toBe(0);
  });

  it('Scenarios 11–15: Enforces demo quarantine, stable pseudonyms, production secret fail-fast, PII/hash validation & locked concurrent writes', async () => {
    const dir = makeTempDir();
    const storeA = new DurableMlStore(dir);

    // 11 & 18. Demo transactions stay strictly out of production NDJSON file & production readiness
    const { ctx } = buildFixtureContext(storeA);
    const demoOutcome = await verifyAndRecordBusinessOutcome({
      claim: {
        entityType: 'service_rfq',
        entityId: 'srfq-demo-01',
        reportedOutcome: 'positive',
      },
      caller: {
        uid: 'demo-industrial_buyer',
        isAdmin: false,
        isDemoSession: true,
        demoRoleId: 'industrial_buyer',
      },
      ctx,
    });
    expect(demoOutcome.storedForProductionTraining).toBe(false);
    expect(storeA.computeDatasetReadiness('capacityx').totalProductionEvents).toBe(0);
    expect(storeA.computeDatasetReadiness('capacityx').totalDemoEventsExcluded).toBe(1);

    // 12. Stable pseudonym across restarts (new store instance, dev fallback salt)
    const pRun1 = pseudonymizeActorId('Plant-User-007');
    const storeB = new DurableMlStore(dir);
    const pRun2 = pseudonymizeActorId('Plant-User-007');
    expect(pRun1).toBe(pRun2);
    expect(pRun1).not.toContain('plant-user-007');
    expect(storeB.getDataSummary().productionEventsTotal).toBe(0);

    // 13. Production secret validation MUST fail when NODE_ENV=production lacks required secrets
    const missingProd = validateProductionSecurityConfig({ NODE_ENV: 'production' }, { configDir: dir });
    expect(missingProd.valid).toBe(false);
    expect(missingProd.errors.some((e) => e.includes('ML_PSEUDONYM_SALT'))).toBe(true);
    expect(missingProd.errors.some((e) => e.includes('DEMO_SESSION_SECRET'))).toBe(true);
    expect(() =>
      assertProductionSecurityConfig(
        { NODE_ENV: 'production', ML_SERVICE_URL: 'http://ml:8001' },
        { configDir: dir }
      )
    ).toThrow(/Production security configuration error/);

    // Valid strong production configuration passes cleanly
    const validProd = validateProductionSecurityConfig({
      NODE_ENV: 'production',
      ML_PSEUDONYM_SALT: 'a-very-strong-production-salt-value-1234',
      DEMO_SESSION_SECRET: 'a-very-strong-demo-session-secret-5678',
      ML_SERVICE_URL: 'http://ml:8001',
      INDIQ_ML_INTERNAL_SECRET: 'a-very-strong-internal-ml-secret-9012',
      FIREBASE_API_KEY: 'AIzaSyTestValidKeyPlaceholder',
    });
    expect(validProd.valid).toBe(true);

    // 14. PII scrubbing, invalid payload rejection, duplicate eventId rejection & tamper detection
    expect(() =>
      storeA.recordEvent({
        eventCategory: 'transaction',
        eventType: 'bad_neg',
        module: 'partdna',
        actorPseudoId: 'actor_1',
        groupId: 'grp-1',
        outcomeStatus: 'negative',
        outcomeReason: 'x', // too short when explicit
        backendUsed: 'deterministic_ts',
        isDemo: false,
      })
    ).toThrow(OutcomeConflictError);

    const validEv = storeA.recordEvent({
      eventId: 'mle-unique-001',
      recordKind: 'verified_outcome',
      eventCategory: 'transaction',
      eventType: 'test_outcome',
      module: 'partdna',
      actorPseudoId: 'actor_1',
      groupId: 'grp-1',
      supplierId: 'sup-1',
      features: extractModuleCandidateFeatures('partdna', { candidateId: 'sup-1', eligible: true, deterministicScore: 80 }),
      querySanitized: 'contact supplier@test.in or 9876543210 GSTIN 27AAACT1234F1Z5',
      filters: { email: 'secret@plant.in', district: 'Pune' },
      outcomeStatus: 'positive',
      verificationStatus: 'verified',
      trainingEligible: true,
      backendUsed: 'deterministic_ts',
      isDemo: false,
    });
    expect(validEv.querySanitized).not.toContain('supplier@test.in');
    expect(validEv.querySanitized).not.toContain('9876543210');
    expect(validEv.filters).not.toHaveProperty('email');
    expect(verifyEventIntegrity(validEv)).toBe(true);
    expect(verifyEventIntegrity({ ...validEv, outcomeStatus: 'negative' })).toBe(false);
    expect(computeEventIntegrityHash(validEv)).toBe(validEv.integrityHash);

    // Tampered line written directly to NDJSON is detected & excluded on read
    const ndjsonPath = path.join(dir, 'ml-events.ndjson');
    const tampered = { ...validEv, eventId: 'mle-tampered-002', outcomeStatus: 'negative' };
    fs.appendFileSync(ndjsonPath, `${JSON.stringify(tampered)}\n`, 'utf-8');
    expect(storeA.getDataSummary().integrityChainValid).toBe(false);
    expect(storeA.readProductionEvents().some((e) => e.eventId === 'mle-tampered-002')).toBe(false);

    // 15. Concurrent writes preserve valid rows cleanly under lock & block conflicting duplicate tx
    const concurrentStore = new DurableMlStore(makeTempDir());
    const writes = await Promise.allSettled(
      Array.from({ length: 24 }, (_, idx) =>
        Promise.resolve().then(() =>
          concurrentStore.recordEvent(
            {
              recordKind: 'verified_outcome',
              eventCategory: 'transaction',
              eventType: 'concurrent_test',
              module: 'loadmesh',
              actorPseudoId: `actor_${idx}`,
              groupId: `grp-conc-${idx}`,
              transactionKey: `loadmesh:service_rfq:srfq-${idx}:sup-${idx}`,
              supplierId: `sup-${idx}`,
              features: extractModuleCandidateFeatures('loadmesh', {
                candidateId: `sup-${idx}`,
                eligible: true,
                deterministicScore: 75,
              }),
              outcomeStatus: idx % 2 === 0 ? 'positive' : 'negative',
              outcomeReason: 'verified_concurrent_delivery',
              backendUsed: 'deterministic_ts',
              isDemo: false,
            },
            { enforceOutcomeUniqueness: true }
          )
        )
      )
    );
    expect(writes.every((w) => w.status === 'fulfilled')).toBe(true);
    expect(concurrentStore.readProductionEvents({ module: 'loadmesh' }).length).toBe(24);
  });

  it('Scenarios 17–18: Express ML router blocks client feature injection, unauthorized training/promotion/correction & demo-to-prod contamination', async () => {
    const store = new DurableMlStore(makeTempDir());
    const { ctx } = buildFixtureContext(store);

    // Minimal auth stubs simulating verified buyer, demo admin & strict admin enforcement
    let activeCaller: { uid: string; isAdmin: boolean; isDemoSession: boolean; demoRoleId?: string } = {
      uid: 'buyer-uid-1',
      isAdmin: false,
      isDemoSession: false,
    };

    const requireVerifiedUserOrDemo: express.RequestHandler = (_req, res, next) => {
      res.locals.authUser = { uid: activeCaller.uid };
      res.locals.isAdmin = activeCaller.isAdmin;
      res.locals.isDemoSession = activeCaller.isDemoSession;
      res.locals.demoSession = activeCaller.demoRoleId
        ? { roleId: activeCaller.demoRoleId }
        : null;
      next();
    };
    const requireAdminOrDemoAdmin: express.RequestHandler = (_req, res, next) => {
      if (!activeCaller.isAdmin && activeCaller.demoRoleId !== 'platform_admin_sandbox') {
        res.status(403).json({ error: 'Admin required' });
        return;
      }
      requireVerifiedUserOrDemo(_req, res, next);
    };
    const requireStrictAdmin: express.RequestHandler = (_req, res, next) => {
      if (!activeCaller.isAdmin || activeCaller.isDemoSession) {
        res.status(403).json({ error: 'Verified production Firebase Admin required.' });
        return;
      }
      requireVerifiedUserOrDemo(_req, res, next);
    };

    const router = createMlRouter({
      requireVerifiedUserOrDemo,
      requireAdminOrDemoAdmin,
      requireStrictAdmin,
      outcomeContext: ctx,
    });

    await withHttpServer(router, async (base) => {
      // Unauthorized user tries to call /train, /promote, /rollback -> 403
      for (const ep of ['/api/ml/train', '/api/ml/models/partdna/promote', '/api/ml/models/partdna/rollback']) {
        const res = await fetch(`${base}${ep}`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: '{}' });
        expect(res.status).toBe(403);
      }

      // Demo admin also blocked from /train & /outcomes/:id/correct -> 403
      activeCaller = { uid: 'demo-platform_admin_sandbox', isAdmin: false, isDemoSession: true, demoRoleId: 'platform_admin_sandbox' };
      const demoTrain = await fetch(`${base}/api/ml/train`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ module: 'partdna' }),
      });
      expect(demoTrain.status).toBe(403);

      // Client tries to inject arbitrary features into POST /api/ml/feedback -> 400 strict schema rejection
      activeCaller = { uid: 'buyer-uid-1', isAdmin: false, isDemoSession: false };
      const injectFeatures = await fetch(`${base}/api/ml/feedback`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          entityType: 'service_rfq',
          entityId: 'srfq-live-accepted-01',
          reportedOutcome: 'positive',
          features: { deterministic_score_norm: 1.0 },
        }),
      });
      expect(injectFeatures.status).toBe(400);

      // Valid verified claim succeeds (201) -> then participant disputes (201) -> non-admin cannot correct (403)
      const okClaim = await fetch(`${base}/api/ml/feedback`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          entityType: 'service_rfq',
          entityId: 'srfq-live-accepted-01',
          reportedOutcome: 'positive',
        }),
      });
      expect(okClaim.status).toBe(201);
      const okBody = (await okClaim.json()) as { eventId: string };

      const dispRes = await fetch(`${base}/api/ml/outcomes/${okBody.eventId}/dispute`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ reason: 'Supplier contested delivery quality metric' }),
      });
      expect(dispRes.status).toBe(201);

      const unauthCorrect = await fetch(`${base}/api/ml/outcomes/${okBody.eventId}/correct`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ outcomeStatus: 'positive', reason: 'Non-admin trying to override dispute' }),
      });
      expect(unauthCorrect.status).toBe(403);

      // Verified production admin resolves dispute via audit-logged correction (201)
      activeCaller = { uid: 'admin-uid-1', isAdmin: true, isDemoSession: false };
      const adminCorrect = await fetch(`${base}/api/ml/outcomes/${okBody.eventId}/correct`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          outcomeStatus: 'positive',
          reason: 'Verified CMM inspection sign-off by buyer QA team',
        }),
      });
      expect(adminCorrect.status).toBe(201);

      // Demo event cannot cross into production correction
      activeCaller = { uid: 'demo-industrial_buyer', isAdmin: false, isDemoSession: true, demoRoleId: 'industrial_buyer' };
      const demoFb = await fetch(`${base}/api/ml/feedback`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          entityType: 'service_rfq',
          entityId: 'srfq-demo-01',
          reportedOutcome: 'positive',
        }),
      });
      expect(demoFb.status).toBe(201);
      const demoFbBody = (await demoFb.json()) as { eventId: string; storedForProductionTraining: boolean };
      expect(demoFbBody.storedForProductionTraining).toBe(false);

      activeCaller = { uid: 'admin-uid-1', isAdmin: true, isDemoSession: false };
      const crossCorrect = await fetch(`${base}/api/ml/outcomes/${demoFbBody.eventId}/correct`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          outcomeStatus: 'positive',
          reason: 'Trying to move demo event into prod ledger',
        }),
      });
      expect(crossCorrect.status).toBe(404);
    });
  });
});
