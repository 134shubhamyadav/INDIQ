import type { InventoryStatus, ProvenanceType, SupplierVerificationLevel } from '../types/indiq';

/**
 * 7-tier industrial data credibility classification.
 * Ensures buyers and evaluators never confuse directory listings, reference
 * catalogs, or synthetic demo data with verified suppliers or confirmed stock.
 */
export type DataClassificationTier =
  | 'verified_company'
  | 'verified_supplier'
  | 'supplier_confirmed_inventory'
  | 'unverified_directory'
  | 'synthetic_demo_supplier'
  | 'synthetic_demo_inventory'
  | 'reference_catalog';

export interface DataClassificationMeta {
  tier: DataClassificationTier;
  shortLabel: string;
  fullLabel: string;
  description: string;
  trustRank: number; // higher = stronger real-world verification
  isSimulated: boolean;
  toneClass: string;
}

export const DATA_CLASSIFICATION_META: Record<DataClassificationTier, DataClassificationMeta> = {
  supplier_confirmed_inventory: {
    tier: 'supplier_confirmed_inventory',
    shortLabel: 'Supplier-Confirmed Stock',
    fullLabel: 'Supplier-Confirmed Live Inventory',
    description:
      'Stock quantity, unit price, and dispatch estimate were explicitly confirmed by the supplier account with a timestamp.',
    trustRank: 7,
    isSimulated: false,
    toneClass: 'text-emerald-800 dark:text-[#B8F34A] border-emerald-300/70 dark:border-[#B8F34A]/40 bg-emerald-50 dark:bg-[#B8F34A]/10',
  },
  verified_supplier: {
    tier: 'verified_supplier',
    shortLabel: 'Verified Supplier',
    fullLabel: 'Verified Active Supplier',
    description:
      'Business identity and supply capability reviewed via platform verification (Level 4–5). Stock still requires confirmation before dispatch.',
    trustRank: 6,
    isSimulated: false,
    toneClass: 'text-sky-800 dark:text-sky-300 border-sky-300/70 dark:border-sky-500/40 bg-sky-50 dark:bg-sky-950/40',
  },
  verified_company: {
    tier: 'verified_company',
    shortLabel: 'Verified Company',
    fullLabel: 'Verified Industrial Company Profile',
    description:
      'Company profile sourced from official industrial registries or direct verification (Level 4+). Not a guarantee of spare-part stock.',
    trustRank: 5,
    isSimulated: false,
    toneClass: 'text-blue-800 dark:text-blue-300 border-blue-300/70 dark:border-blue-500/40 bg-blue-50 dark:bg-blue-950/40',
  },
  reference_catalog: {
    tier: 'reference_catalog',
    shortLabel: 'Reference Catalog',
    fullLabel: 'Reference Engineering Catalog Data',
    description:
      'Standard engineering part specification compiled from public dimensional standards and manufacturer catalogs for matching & comparison.',
    trustRank: 4,
    isSimulated: false,
    toneClass: 'text-zinc-700 dark:text-zinc-300 border-zinc-300 dark:border-zinc-700 bg-zinc-100 dark:bg-zinc-900',
  },
  unverified_directory: {
    tier: 'unverified_directory',
    shortLabel: 'Unverified Directory',
    fullLabel: 'Unverified Industrial Directory Listing',
    description:
      'Public directory or website listing (Level 1–3). Neither contact readiness nor live stock availability has been independently confirmed.',
    trustRank: 3,
    isSimulated: false,
    toneClass: 'text-amber-800 dark:text-amber-300 border-amber-300/80 dark:border-amber-600/40 bg-amber-50 dark:bg-amber-950/40',
  },
  synthetic_demo_supplier: {
    tier: 'synthetic_demo_supplier',
    shortLabel: 'Simulated Demo Supplier',
    fullLabel: 'Synthetic Demonstration Supplier',
    description:
      'Placeholder supplier record anchored to a real MIDC cluster coordinate for workflow demonstration only. Ratings, ISO labels, and contacts are simulated.',
    trustRank: 2,
    isSimulated: true,
    toneClass: 'text-purple-800 dark:text-purple-300 border-purple-300/80 dark:border-purple-500/40 bg-purple-50 dark:bg-purple-950/40',
  },
  synthetic_demo_inventory: {
    tier: 'synthetic_demo_inventory',
    shortLabel: 'Simulated Demo Stock',
    fullLabel: 'Synthetic Demonstration Inventory',
    description:
      'Simulated stock quantities, unit prices, and freshness timestamps generated solely for testing and demonstration. Never treat as real availability.',
    trustRank: 1,
    isSimulated: true,
    toneClass: 'text-fuchsia-800 dark:text-fuchsia-300 border-fuchsia-300/80 dark:border-fuchsia-500/40 bg-fuchsia-50 dark:bg-fuchsia-950/40',
  },
};

export interface RecordProvenanceMetadata {
  classification: DataClassificationTier;
  provenance: ProvenanceType;
  sourceName: string;
  sourceUrl?: string;
  verificationStatus: 'verified' | 'supplier_confirmed' | 'unverified' | 'simulated' | 'reference';
  verifiedAt?: string | null;
  lastConfirmedAt?: string | null;
  isDemo: boolean;
  confidence: number; // 0 to 1
  dataUpdatedAt: string;
}

export function classifySupplierTier(input: {
  isDemo: boolean;
  verificationLevel: SupplierVerificationLevel;
  provenance?: ProvenanceType;
}): DataClassificationTier {
  if (input.isDemo || input.provenance === 'synthetic_demo') {
    return 'synthetic_demo_supplier';
  }
  if (input.verificationLevel >= 4) {
    return 'verified_supplier';
  }
  return 'unverified_directory';
}

export function classifyInventoryTier(input: {
  isDemo: boolean;
  status: InventoryStatus;
  lastConfirmedAt?: string | null;
  provenance?: ProvenanceType;
  confirmedBySupplier?: boolean;
}): DataClassificationTier {
  if (input.isDemo || input.provenance === 'synthetic_demo') {
    return 'synthetic_demo_inventory';
  }
  if (
    input.confirmedBySupplier ||
    (input.provenance === 'supplier_submitted' &&
      input.status !== 'availability_unknown' &&
      Boolean(input.lastConfirmedAt))
  ) {
    return 'supplier_confirmed_inventory';
  }
  return 'unverified_directory';
}

export function classifyCompanyDirectoryTier(input: {
  verificationLevel: number;
  stockAvailability?: string;
}): DataClassificationTier {
  if (input.verificationLevel >= 4) {
    return 'verified_company';
  }
  return 'unverified_directory';
}

export function isIsoTimestampRecent(iso: string | null | undefined, maxAgeHours: number): boolean {
  if (!iso) return false;
  const ms = new Date(iso).getTime();
  if (Number.isNaN(ms)) return false;
  return Date.now() - ms <= maxAgeHours * 3_600_000;
}
