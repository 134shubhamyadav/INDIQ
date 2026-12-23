import type { SupplierProfile } from '../types/indiq';
import type { IndustrialCompanyRecord } from '../types/maharashtraDb';
import type {
  CompanyResourceProfile,
  TrustMeshEvidenceField,
  TrustMeshProfile,
} from '../types/network';

function buildBaseLocationField(district: string, area: string, provenanceNote: string): TrustMeshEvidenceField {
  return {
    key: 'industrial_location',
    label: 'District & MIDC Zone',
    value: `${area}, ${district}, Maharashtra`,
    bucket: 'verified_fact',
    sourceNote: provenanceNote,
  };
}

export function buildTrustMeshFromResource(
  provider: CompanyResourceProfile,
  completedOrderCount = 0
): TrustMeshProfile {
  const verifiedFacts: TrustMeshEvidenceField[] = [];
  const supplierDeclared: TrustMeshEvidenceField[] = [];
  const platformDerived: TrustMeshEvidenceField[] = [];
  const aiEstimates: TrustMeshEvidenceField[] = [];
  const unavailableData: TrustMeshEvidenceField[] = [];

  if (provider.isDemo) {
    supplierDeclared.push({
      key: 'demo_notice',
      label: 'Sandbox Record Classification',
      value: 'Demo Capability Sandbox Entry (not a real verified company)',
      bucket: 'supplier_declared',
      sourceNote: provider.sourceName,
      observedAt: provider.lastUpdatedAt,
    });
  } else {
    verifiedFacts.push(
      buildBaseLocationField(provider.district, provider.industrialArea, provider.sourceName)
    );
  }

  if (provider.gstVerified && provider.gstNumberMasked) {
    verifiedFacts.push({
      key: 'gstin',
      label: 'GSTIN Registration',
      value: provider.gstNumberMasked,
      bucket: 'verified_fact',
      sourceNote: 'Verified against uploaded organization registration record',
      observedAt: provider.lastUpdatedAt,
    });
  } else {
    unavailableData.push({
      key: 'gstin',
      label: 'GSTIN Verification',
      value: 'Not yet verified on INDIQ',
      bucket: 'unavailable',
      sourceNote: 'Supplier has not submitted GST certificate evidence for admin review',
    });
  }

  supplierDeclared.push({
    key: 'processes',
    label: 'Declared Machining / Job-Work Processes',
    value: provider.processes.length > 0 ? provider.processes.join(', ') : 'None listed',
    bucket: 'supplier_declared',
    sourceNote: 'Self-declared by facility profile; audit physical job samples before critical runs',
    observedAt: provider.lastUpdatedAt,
  });

  supplierDeclared.push({
    key: 'envelope_tolerance',
    label: 'Declared Envelope & Tightest Tolerance',
    value: `${provider.maxEnvelopeMm.length}×${provider.maxEnvelopeMm.width}×${provider.maxEnvelopeMm.height} mm · ±${provider.tightestToleranceMm} mm`,
    bucket: 'supplier_declared',
    sourceNote: 'Derived from machine list declared by workshop',
    observedAt: provider.lastUpdatedAt,
  });

  if (provider.certifications.length > 0) {
    supplierDeclared.push({
      key: 'certifications',
      label: 'Claimed Quality Certifications',
      value: provider.certifications.join(', '),
      bucket: 'supplier_declared',
      sourceNote: 'Claimed in profile; physical ISO audit certificate verification pending unless flagged Verified',
    });
  } else {
    unavailableData.push({
      key: 'certifications',
      label: 'ISO / Quality Certificates',
      value: 'No ISO certificate uploaded',
      bucket: 'unavailable',
      sourceNote: 'No certificate record attached — absence does not imply poor workmanship',
    });
  }

  if (provider.weeklyAvailableMachineHours !== null) {
    supplierDeclared.push({
      key: 'weekly_hours',
      label: 'Self-Reported Weekly Open Hours',
      value: `${provider.weeklyAvailableMachineHours} hrs/week`,
      bucket: 'supplier_declared',
      sourceNote: 'Reported by plant scheduler; confirm slot availability before PO issue',
    });
  } else {
    unavailableData.push({
      key: 'weekly_hours',
      label: 'Weekly Open Machine Hours',
      value: 'Not reported',
      bucket: 'unavailable',
      sourceNote: 'Confirm idle slot availability via RFQ',
    });
  }

  const isNewSupplier = completedOrderCount <= 0;
  if (isNewSupplier) {
    platformDerived.push({
      key: 'order_history',
      label: 'INDIQ Platform Order History',
      value: 'No completed transactions yet (New/Unrated neutral baseline)',
      bucket: 'platform_derived',
      sourceNote: 'New suppliers are NOT penalized for zero transaction history',
    });
  } else {
    platformDerived.push({
      key: 'order_history',
      label: 'INDIQ Completed Orders',
      value: `${completedOrderCount} fulfilled workflow(s)`,
      bucket: 'platform_derived',
      sourceNote: 'Derived from server-recorded INDIQ order completion timestamps',
    });
  }

  aiEstimates.push({
    key: 'geo_proximity',
    label: 'Cluster Coordinate Reference',
    value: `${provider.lat.toFixed(4)}, ${provider.lng.toFixed(4)} (MIDC anchor)`,
    bucket: 'ai_estimate',
    sourceNote: 'Used for straight-line distance estimation only; not real-time GPS fleet telemetry',
  });

  return {
    entityId: provider.id,
    entityName: provider.companyName,
    entityType: provider.supportsCapacityX && provider.supportsJobBridge
      ? 'Manufacturing & Job-Work Provider'
      : provider.supportsServiceGraph
      ? 'Industrial Repair Workshop'
      : 'Industrial Partner',
    district: provider.district,
    industrialArea: provider.industrialArea,
    isDemo: provider.isDemo,
    isNewSupplierWithoutHistory: isNewSupplier,
    fairnessNotice: isNewSupplier
      ? 'No completed INDIQ orders yet. Ranked strictly on capability fit, distance, and verified identity — zero history penalty.'
      : 'Platform metrics reflect only recorded INDIQ transactions; verify physical part samples prior to production batches.',
    verifiedFacts,
    supplierDeclared,
    platformDerived,
    aiEstimates,
    unavailableData,
  };
}

export function buildTrustMeshFromDirectoryCompany(company: IndustrialCompanyRecord): TrustMeshProfile {
  const areaLabel = company.industrial_area || company.MIDC_name || company.city;
  const verifiedFacts: TrustMeshEvidenceField[] = [
    buildBaseLocationField(
      company.district,
      areaLabel,
      'Maharashtra 36-District Official Registry & Research Ledger'
    ),
    {
      key: 'verification_tier',
      label: '6-Level Governance Tier',
      value: `Level ${company.verification_level} · ${company.verification_level >= 3 ? 'Corroborated / Website Verified' : 'Directory Listed'}`,
      bucket: company.verification_level >= 3 ? 'verified_fact' : 'platform_derived',
      sourceNote: `${company.source_evidence?.length || 0} cited evidence source(s)`,
      observedAt: company.last_verified_at,
    },
  ];

  if (company.website) {
    verifiedFacts.push({
      key: 'website',
      label: 'Official Corporate Website',
      value: company.website,
      bucket: 'verified_fact',
      sourceNote: 'Recorded in Maharashtra verified company registry',
      observedAt: company.last_verified_at,
    });
  }

  const productList = [
    ...(company.manufactured_products || []),
    ...(company.spare_parts_categories || []),
    ...(company.manufacturing_capabilities || []),
  ];
  const supplierDeclared: TrustMeshEvidenceField[] = [];
  if (productList.length > 0) {
    supplierDeclared.push({
      key: 'products',
      label: 'Listed Industrial Products / Capabilities',
      value: Array.from(new Set(productList)).slice(0, 6).join(', '),
      bucket: 'supplier_declared',
      sourceNote: 'Extracted from public company catalog / registry description',
    });
  }

  const platformDerived: TrustMeshEvidenceField[] = [
    {
      key: 'stock_status',
      label: 'Live Spare Stock Status',
      value: company.stock_availability.replace(/_/g, ' '),
      bucket: company.stock_availability === 'unconfirmed' ? 'unavailable' : 'platform_derived',
      sourceNote: 'INDIQ never assumes directory companies hold spare stock without explicit confirmation',
    },
  ];

  const unavailableData: TrustMeshEvidenceField[] = [];
  if (company.stock_availability === 'unconfirmed') {
    unavailableData.push({
      key: 'live_stock',
      label: 'Real-Time Inventory Quantities',
      value: 'Unavailable (requires supplier onboarding or RFQ confirmation)',
      bucket: 'unavailable',
      sourceNote: 'Public registry companies have not synced shelf inventory yet',
    });
  }
  if (!company.registration_identifiers?.gstin) {
    unavailableData.push({
      key: 'gst_doc',
      label: 'Verified GST Certificate',
      value: 'Not stored in public directory record',
      bucket: 'unavailable',
      sourceNote: 'Request GST invoice details directly via RFQ before PO award',
    });
  }

  return {
    entityId: company.company_id,
    entityName: company.company_name,
    entityType: company.manufacturing_or_trading || 'Industrial Enterprise',
    district: company.district,
    industrialArea: areaLabel,
    isDemo: false,
    isNewSupplierWithoutHistory: true,
    fairnessNotice:
      'Public Maharashtra industrial registry record. Absence of live platform ratings or stock feeds does not imply negative reliability.',
    verifiedFacts,
    supplierDeclared,
    platformDerived,
    aiEstimates: [
      {
        key: 'pin_geocode',
        label: 'District / MIDC Coordinate Anchor',
        value:
          company.latitude !== null && company.longitude !== null
            ? `${company.latitude.toFixed(4)}, ${company.longitude.toFixed(4)}`
            : 'District cluster pending street-level geocode',
        bucket: 'ai_estimate',
        sourceNote: `Geocode tier: ${company.location_verification_status}`,
      },
    ],
    unavailableData,
  };
}

export function buildTrustMeshFromSupplier(supplier: SupplierProfile): TrustMeshProfile {
  const verifiedFacts: TrustMeshEvidenceField[] = [];
  const supplierDeclared: TrustMeshEvidenceField[] = [];
  const platformDerived: TrustMeshEvidenceField[] = [];
  const unavailableData: TrustMeshEvidenceField[] = [];

  if (!supplier.isDemo) {
    verifiedFacts.push(
      buildBaseLocationField(supplier.district, supplier.industrialAreaName, supplier.dataSource)
    );
  } else {
    supplierDeclared.push({
      key: 'demo_marker',
      label: 'Sandbox Record Notice',
      value: 'Synthetic demonstration supplier (ratings/metrics are simulated for demo)',
      bucket: 'supplier_declared',
      sourceNote: supplier.dataSource,
      observedAt: supplier.lastVerifiedDate,
    });
  }

  supplierDeclared.push({
    key: 'categories',
    label: 'Declared Supply Categories',
    value: supplier.categoriesSupplied.join(', '),
    bucket: 'supplier_declared',
    sourceNote: supplier.dataSource,
    observedAt: supplier.lastVerifiedDate,
  });

  if (supplier.isoCertifications.length > 0) {
    supplierDeclared.push({
      key: 'iso',
      label: 'Listed ISO Standards',
      value: supplier.isoCertifications.join(', '),
      bucket: 'supplier_declared',
      sourceNote: supplier.isDemo ? 'Simulated demo tag' : 'Self-declared by supplier profile',
    });
  } else {
    unavailableData.push({
      key: 'iso',
      label: 'ISO Certification',
      value: 'Not provided',
      bucket: 'unavailable',
      sourceNote: 'No ISO certification uploaded on profile',
    });
  }

  if (supplier.ratingCount > 0 && !supplier.isDemo) {
    platformDerived.push({
      key: 'rating',
      label: 'Recorded Buyer Feedback',
      value: `${supplier.qualityRating.toFixed(1)} / 5 (${supplier.ratingCount} ratings)`,
      bucket: 'platform_derived',
      sourceNote: 'Calculated from verified order completions',
    });
  } else {
    platformDerived.push({
      key: 'rating',
      label: 'Verified Platform Ratings',
      value: supplier.isDemo ? 'Demo placeholder only (not real feedback)' : '0 ratings yet (new profile — neutral baseline)',
      bucket: 'platform_derived',
      sourceNote: 'INDIQ never penalizes new suppliers for zero rating history',
    });
  }

  return {
    entityId: supplier.id,
    entityName: supplier.businessName,
    entityType: supplier.entityType.replace(/_/g, ' '),
    district: supplier.district,
    industrialArea: supplier.industrialAreaName,
    isDemo: supplier.isDemo,
    isNewSupplierWithoutHistory: supplier.ratingCount === 0 || supplier.isDemo,
    fairnessNotice: supplier.isDemo
      ? 'Synthetic Demo Supplier record anchored to a real MIDC coordinate for workflow testing.'
      : 'Verified facts are separated from supplier-declared fields. Unrated new suppliers retain full eligibility.',
    verifiedFacts,
    supplierDeclared,
    platformDerived,
    aiEstimates: [
      {
        key: 'cluster_anchor',
        label: 'MIDC Cluster Anchor',
        value: `${supplier.lat.toFixed(4)}, ${supplier.lng.toFixed(4)}`,
        bucket: 'ai_estimate',
        sourceNote: 'Used only for straight-line distance estimation',
      },
    ],
    unavailableData,
  };
}
