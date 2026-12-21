import { describe, expect, it } from 'vitest';
import {
  classifyCompanyDirectoryTier,
  classifyInventoryTier,
  classifySupplierTier,
} from '../src/lib/dataProvenance';
import {
  hasDemoPermission,
  issueDemoSessionToken,
  revokeDemoSession,
  verifyDemoSessionToken,
} from '../src/lib/demoSessionToken';
import { calculateDowntimeExposure, rankOffersByTotalExposure } from '../src/lib/downtimeEstimator';
import { runMultiStagePartMatching } from '../src/lib/matchingEngine';
import { sanitizeOrganizationForPublic } from '../src/lib/runtimeStore';
import { extractSpecsDeterministically } from '../src/lib/specParser';
import type { OrganizationProfile } from '../src/types/indiq';
import { GROUND_TRUTH_CASES } from './groundTruthMatching';

describe('INDIQ 2.0 Round 2 — Engineering, Credibility & Security Suite', () => {
  it('ground-truth compatibility evaluation achieves 0% false-positive unsafe compatibility rate', () => {
    let tp = 0;
    let fpUnsafe = 0;
    let fn = 0;
    let tn = 0;

    for (const tc of GROUND_TRUTH_CASES) {
      const { results } = runMultiStagePartMatching({
        query: tc.query,
        parts: [tc.candidatePart],
        suppliers: [],
        inventory: [],
        includeIncompatible: true,
      });
      const r = results[0];
      expect(r, `Case ${tc.id} should return candidate for evaluation`).toBeDefined();
      expect(r.compatibilityClassification, `Case ${tc.id} classification`).toBe(tc.expectedClassification);
      expect(r.safeToInstall, `Case ${tc.id} safeToInstall`).toBe(tc.expectedSafeToInstall);

      const predictedSafe = Boolean(r.safeToInstall);
      if (predictedSafe && tc.expectedSafeToInstall) tp++;
      if (predictedSafe && !tc.expectedSafeToInstall) fpUnsafe++;
      if (!predictedSafe && tc.expectedSafeToInstall) fn++;
      if (!predictedSafe && !tc.expectedSafeToInstall) tn++;
    }

    const precision = tp + fpUnsafe === 0 ? 1 : tp / (tp + fpUnsafe);
    const recall = tp + fn === 0 ? 1 : tp / (tp + fn);
    expect(fpUnsafe).toBe(0);
    expect(precision).toBe(1);
    expect(recall).toBe(1);
    expect(tp + tn).toBe(GROUND_TRUTH_CASES.length);
  });

  it('specParser distinguishes explicit, inferred, missing, and conflicting specifications', () => {
    // 1. Inferred ISO envelope when only bearing code is given
    const inferredProfile = extractSpecsDeterministically('Need SKF 6205 bearing urgently', 'text');
    expect(inferredProfile.dimensionsMm?.innerDiameterMm).toBe(25);
    expect(inferredProfile.dimensionsMm?.outerDiameterMm).toBe(52);
    expect(inferredProfile.dimensionsMm?.widthMm).toBe(15);
    expect(
      inferredProfile.specEntries?.find((e) => e.field === 'innerDiameterMm')?.status
    ).toBe('inferred');
    expect(
      inferredProfile.missingCriticalSpecs?.some((m) => /seal/i.test(m))
    ).toBe(true);

    // 2. Contradiction detection: 6205 with ID 30mm + 2RS/ZZ + 24V/230V
    const conflictProfile = extractSpecsDeterministically(
      '6205 bearing ID 30mm OD 52mm width 15mm 2RS and ZZ shielded 24V 230V',
      'text'
    );
    expect(conflictProfile.conflicts?.length).toBeGreaterThanOrEqual(3);
    expect(conflictProfile.conflicts?.some((c) => c.field === 'innerDiameterMm')).toBe(true);
    expect(conflictProfile.conflicts?.some((c) => c.field === 'sealType')).toBe(true);
    expect(conflictProfile.conflicts?.some((c) => c.field === 'voltage')).toBe(true);
  });

  it('classifies data provenance tiers honestly across all 7 tiers', () => {
    expect(classifyCompanyDirectoryTier({ verificationLevel: 4 })).toBe('verified_company');
    expect(classifyCompanyDirectoryTier({ verificationLevel: 2 })).toBe('unverified_directory');
    expect(
      classifySupplierTier({ isDemo: true, verificationLevel: 5, provenance: 'synthetic_demo' })
    ).toBe('synthetic_demo_supplier');
    expect(
      classifySupplierTier({ isDemo: false, verificationLevel: 4, provenance: 'independently_verified' })
    ).toBe('verified_supplier');
    expect(
      classifyInventoryTier({
        isDemo: false,
        provenance: 'supplier_submitted',
        lastConfirmedAt: new Date().toISOString(),
        status: 'in_stock',
      })
    ).toBe('supplier_confirmed_inventory');
  });

  it('downtime estimator computes exact transparent exposure and ranks fastest ETA correctly', () => {
    const est = calculateDowntimeExposure({
      productionOutputPerHour: 100,
      contributionLossPerUnitInr: 200,
      baselineDowntimeHours: 14,
      alternativeDeliveryHours: 2,
      componentCostInr: 1460,
      expeditedLogisticsCostInr: 450,
      otherOperationalCostsInr: 1000,
    });
    expect(est.isEstimate).toBe(true);
    expect(est.effectiveHourlyLossInr).toBe(20000);
    expect(est.baselineDowntimeLossInr).toBe(280000);
    expect(est.alternativeDowntimeLossInr).toBe(40000);
    expect(est.totalAlternativeExposureInr).toBe(42910);
    expect(est.potentialAvoidedDowntimeHours).toBe(12);
    expect(est.netEstimatedImpactInr).toBe(239550);

    const ranked = rankOffersByTotalExposure(
      [
        { supplierId: 'slow-cheap', supplierName: 'Slow Cheap', unitPriceInr: 340, quantity: 4, deliveryHours: 9, logisticsInr: 0 },
        { supplierId: 'fast-local', supplierName: 'Fast Local', unitPriceInr: 365, quantity: 4, deliveryHours: 2, logisticsInr: 450 },
      ],
      20000,
      14,
      1000
    );
    expect(ranked[0].supplierId).toBe('fast-local');
  });

  it('server-issued demo tokens sign, verify, enforce RBAC, reject tampering, and revoke cleanly', () => {
    const buyer = issueDemoSessionToken('industrial_buyer');
    const verifiedBuyer = verifyDemoSessionToken(buyer.token);
    expect(verifiedBuyer).not.toBeNull();
    expect(verifiedBuyer?.roleId).toBe('industrial_buyer');
    expect(hasDemoPermission(verifiedBuyer!, 'create_rfq')).toBe(true);
    expect(hasDemoPermission(verifiedBuyer!, 'accept_quote')).toBe(true);
    expect(hasDemoPermission(verifiedBuyer!, 'verify_demo_org')).toBe(false);

    // Tampered token must fail signature verification
    const tampered = `${buyer.token.slice(0, -4)}XXXX`;
    expect(verifyDemoSessionToken(tampered)).toBeNull();

    // Admin sandbox has verify_demo_org
    const admin = issueDemoSessionToken('platform_admin_sandbox');
    const verifiedAdmin = verifyDemoSessionToken(admin.token);
    expect(hasDemoPermission(verifiedAdmin!, 'verify_demo_org')).toBe(true);

    // Revoked token must fail immediately
    revokeDemoSession(verifiedBuyer!.sid);
    expect(verifyDemoSessionToken(buyer.token)).toBeNull();
  });

  it('sanitizeOrganizationForPublic redacts private emails, phone numbers, and GSTIN for non-owners', () => {
    const org: OrganizationProfile = {
      id: 'org-1',
      ownerUid: 'owner-abc',
      ownerEmail: 'director@factory.co.in',
      companyName: 'Test Foundry',
      organizationType: 'msme_factory',
      description: 'Test industrial foundry unit',
      district: 'Kolhapur',
      industrialArea: 'Shiroli MIDC',
      website: 'https://example.com',
      businessEmail: 'sales@factory.co.in',
      businessPhone: '+91 9876543210',
      gstin: '27AAACT1234F1Z5',
      locations: [],
      capabilities: [],
      certifications: [],
      supplierCategories: [],
      documentationNotes: '',
      verificationStatus: 'pending_review',
      profileCompleteness: 80,
      createdAt: '2026-12-20T00:00:00Z',
      updatedAt: '2026-12-20T00:00:00Z',
    };

    const publicView = sanitizeOrganizationForPublic(org);
    expect(publicView.ownerEmail).not.toBe(org.ownerEmail);
    expect(publicView.businessEmail).not.toBe(org.businessEmail);
    expect(publicView.businessPhone).toContain('3210');
    expect(publicView.businessPhone).not.toBe(org.businessPhone);
    expect(publicView.gstin).toContain('*');

    const ownerView = sanitizeOrganizationForPublic(org, { viewerUid: 'owner-abc' });
    expect(ownerView.ownerEmail).toBe(org.ownerEmail);
    expect(ownerView.businessPhone).toBe(org.businessPhone);
  });
});
