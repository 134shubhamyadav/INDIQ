import type { CatalogPart } from '../types/indiq';
import { CORE_PARTS_SEED } from './catalogPartsCore';
import { EXTENDED_PARTS_SEED, buildStandardSeriesVariants } from './catalogPartsExtended';

export const INITIAL_CATALOG_PARTS: CatalogPart[] = [
  ...CORE_PARTS_SEED,
  ...EXTENDED_PARTS_SEED,
  ...buildStandardSeriesVariants(),
].map((p) => ({
  ...p,
  provenance: 'synthetic_demo',
  sourceName: 'ISO/DIN Engineering Spec Reference · Synthetic Demo Catalog',
  lastUpdated: '2026-12-01',
  isDemo: true,
}));
