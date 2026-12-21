import type { CatalogPart } from '../src/types/indiq';

export interface GroundTruthCase {
  id: string;
  query: string;
  candidatePart: CatalogPart;
  expectedSafeToInstall: boolean;
  expectedClassification:
    | 'exact_match'
    | 'exact_model_match'
    | 'compatible_dimensional_match'
    | 'functional_alternative'
    | 'partial_review_required'
    | 'incompatible';
  notes: string;
}

const baseMeta = {
  department: 'Rotating Equipment' as const,
  referencePriceInr: 350,
  moq: 1,
  unit: 'pcs',
  imageKey: 'bearing' as const,
  provenance: 'officially_sourced' as const,
  sourceName: 'Ground-Truth Engineering Test Fixture',
  lastUpdated: '2026-12-20',
  isDemo: false,
  compatiblePartIds: [],
  compatibilityNotes: 'Test fixture',
};

export const FIXTURE_6205_2RSH: CatalogPart = {
  ...baseMeta,
  id: 'gt-6205-2rsh',
  name: 'Deep Groove Ball Bearing 6205-2RSH',
  sku: 'GT-BRG-6205-2RSH',
  manufacturer: 'SKF',
  mpn: '6205-2RSH',
  altMpns: ['6205-2RS', '6205-2RSR'],
  category: 'Bearings',
  subType: 'Deep Groove Ball Bearing',
  description: '25x52x15mm deep groove ball bearing with double rubber contact seals',
  dimensionsSummary: '25 × 52 × 15 mm',
  specifications: {
    innerDiameterMm: 25,
    outerDiameterMm: 52,
    widthMm: 15,
    sealType: '2RS (Rubber Contact Seal)',
    clearance: 'CN',
  },
};

export const FIXTURE_6205_ZZ: CatalogPart = {
  ...baseMeta,
  id: 'gt-6205-zz',
  name: 'Deep Groove Ball Bearing 6205-ZZ',
  sku: 'GT-BRG-6205-ZZ',
  manufacturer: 'SKF',
  mpn: '6205-ZZ',
  altMpns: ['6205-2Z'],
  category: 'Bearings',
  subType: 'Deep Groove Ball Bearing',
  description: '25x52x15mm deep groove ball bearing with double metal shields',
  dimensionsSummary: '25 × 52 × 15 mm',
  specifications: {
    innerDiameterMm: 25,
    outerDiameterMm: 52,
    widthMm: 15,
    sealType: 'ZZ (Metal Shield)',
    clearance: 'CN',
  },
};

export const FIXTURE_6206_2RS: CatalogPart = {
  ...baseMeta,
  id: 'gt-6206-2rs',
  name: 'Deep Groove Ball Bearing 6206-2RS',
  sku: 'GT-BRG-6206-2RS',
  manufacturer: 'FAG',
  mpn: '6206-2RS',
  altMpns: [],
  category: 'Bearings',
  subType: 'Deep Groove Ball Bearing',
  description: '30x62x16mm deep groove ball bearing with rubber seals',
  dimensionsSummary: '30 × 62 × 16 mm',
  specifications: {
    innerDiameterMm: 30,
    outerDiameterMm: 62,
    widthMm: 16,
    sealType: '2RS (Rubber Contact Seal)',
    clearance: 'CN',
  },
};

export const FIXTURE_6205_2RS_C3: CatalogPart = {
  ...baseMeta,
  id: 'gt-6205-2rs-c3',
  name: 'Deep Groove Ball Bearing 6205-2RS-C3',
  sku: 'GT-BRG-6205-2RS-C3',
  manufacturer: 'NSK',
  mpn: '6205-2RS-C3',
  altMpns: [],
  category: 'Bearings',
  subType: 'Deep Groove Ball Bearing',
  description: '25x52x15mm deep groove ball bearing rubber seal C3 clearance',
  dimensionsSummary: '25 × 52 × 15 mm',
  specifications: {
    innerDiameterMm: 25,
    outerDiameterMm: 52,
    widthMm: 15,
    sealType: '2RS (Rubber Contact Seal)',
    clearance: 'C3',
  },
};

export const FIXTURE_VALVE_24V: CatalogPart = {
  ...baseMeta,
  id: 'gt-4we6-24v',
  name: 'Hydraulic Directional Solenoid Valve 4WE6 24V DC',
  sku: 'GT-HYD-4WE6-24V',
  manufacturer: 'Bosch Rexroth',
  mpn: '4WE6D6X/EG24N9K4',
  altMpns: ['DSG-01-3C4-D24'],
  category: 'Hydraulic Components',
  subType: 'Directional Valve',
  description: 'CETOP-3 NG6 solenoid valve 24V DC 315 bar',
  dimensionsSummary: 'NG6 / CETOP-3',
  specifications: {
    coilVoltage: '24V DC',
    maxPressureBar: 315,
    mountingInterface: 'CETOP-3 / NG6',
  },
};

export const FIXTURE_VALVE_230V: CatalogPart = {
  ...baseMeta,
  id: 'gt-4we6-230v',
  name: 'Hydraulic Directional Solenoid Valve 4WE6 230V AC',
  sku: 'GT-HYD-4WE6-230V',
  manufacturer: 'Bosch Rexroth',
  mpn: '4WE6D6X/EW230N9K4',
  altMpns: [],
  category: 'Hydraulic Components',
  subType: 'Directional Valve',
  description: 'CETOP-3 NG6 solenoid valve 230V AC 315 bar',
  dimensionsSummary: 'NG6 / CETOP-3',
  specifications: {
    coilVoltage: '230V AC',
    maxPressureBar: 315,
    mountingInterface: 'CETOP-3 / NG6',
  },
};

export const FIXTURE_VALVE_LOW_BAR: CatalogPart = {
  ...baseMeta,
  id: 'gt-4we6-lowbar',
  name: 'Low Pressure Hydraulic Valve 4WE6 24V DC 160 bar',
  sku: 'GT-HYD-4WE6-160B',
  manufacturer: 'Generic',
  mpn: '4WE6-160B-24V',
  altMpns: [],
  category: 'Hydraulic Components',
  subType: 'Directional Valve',
  description: 'CETOP-3 solenoid valve 24V DC rated 160 bar only',
  dimensionsSummary: 'NG6 / CETOP-3',
  specifications: {
    coilVoltage: '24V DC',
    maxPressureBar: 160,
  },
};

export const FIXTURE_MOTOR_7_5KW: CatalogPart = {
  ...baseMeta,
  id: 'gt-mot-75',
  name: 'IE3 Induction Motor 7.5 kW 415V',
  sku: 'GT-MOT-7.5KW',
  manufacturer: 'Siemens',
  mpn: '1LE7-7.5KW-4P',
  altMpns: [],
  category: 'Motors',
  subType: 'Induction Motor',
  description: '7.5 kW 415V 3-phase IE3 induction motor',
  dimensionsSummary: 'IEC 132M',
  specifications: {
    powerKw: 7.5,
    voltage: '415V',
    frameSize: 'IEC 132M',
  },
};

export const FIXTURE_MOTOR_11KW: CatalogPart = {
  ...baseMeta,
  id: 'gt-mot-11',
  name: 'IE3 Induction Motor 11 kW 415V',
  sku: 'GT-MOT-11KW',
  manufacturer: 'Siemens',
  mpn: '1LE7-11KW-4P',
  altMpns: [],
  category: 'Motors',
  subType: 'Induction Motor',
  description: '11 kW 415V 3-phase IE3 induction motor',
  dimensionsSummary: 'IEC 160M',
  specifications: {
    powerKw: 11,
    voltage: '415V',
    frameSize: 'IEC 160M',
  },
};

export const FIXTURE_GEARBOX_20: CatalogPart = {
  ...baseMeta,
  id: 'gt-gbx-20',
  name: 'NMRV050 Worm Gearbox 20:1',
  sku: 'GT-GBX-050-20',
  manufacturer: 'Bonfiglioli',
  mpn: 'NMRV050-20',
  altMpns: [],
  category: 'Gearboxes',
  subType: 'Worm Gearbox',
  description: 'NMRV050 worm gear reducer ratio 20:1',
  dimensionsSummary: 'NMRV050',
  specifications: {
    ratio: '20:1',
  },
};

export const FIXTURE_GEARBOX_40: CatalogPart = {
  ...baseMeta,
  id: 'gt-gbx-40',
  name: 'NMRV050 Worm Gearbox 40:1',
  sku: 'GT-GBX-050-40',
  manufacturer: 'Bonfiglioli',
  mpn: 'NMRV050-40',
  altMpns: [],
  category: 'Gearboxes',
  subType: 'Worm Gearbox',
  description: 'NMRV050 worm gear reducer ratio 40:1',
  dimensionsSummary: 'NMRV050',
  specifications: {
    ratio: '40:1',
  },
};

export const FIXTURE_SEAL_NBR: CatalogPart = {
  ...baseMeta,
  id: 'gt-seal-nbr',
  name: 'Oil Seal 25x52x15 NBR',
  sku: 'GT-SEAL-NBR',
  manufacturer: 'Generic',
  mpn: 'OS-25x52x15-NBR',
  altMpns: [],
  category: 'Industrial Valves',
  subType: 'Seal',
  description: 'NBR nitrile elastomer seal 25x52x15mm',
  dimensionsSummary: '25 × 52 × 15 mm',
  specifications: {
    innerDiameterMm: 25,
    outerDiameterMm: 52,
    widthMm: 15,
    sealMaterial: 'NBR',
  },
};

export const FIXTURE_VALVE_DN200: CatalogPart = {
  ...baseMeta,
  id: 'gt-val-dn200',
  name: 'DN200 Dome Valve Inflatable Seal',
  sku: 'GT-VAL-DN200',
  manufacturer: 'Generic',
  mpn: 'ASH-DV-200',
  altMpns: [],
  category: 'Ash Handling Spares',
  subType: 'Seal',
  description: 'DN200 pneumatic dome valve inflatable EPDM seal',
  dimensionsSummary: 'DN200',
  specifications: {
    nominalSize: 'DN200',
    sealMaterial: 'EPDM',
  },
};

export const FIXTURE_VALVE_DN150: CatalogPart = {
  ...baseMeta,
  id: 'gt-val-dn150',
  name: 'DN150 Dome Valve Inflatable Seal',
  sku: 'GT-VAL-DN150',
  manufacturer: 'Generic',
  mpn: 'ASH-DV-150',
  altMpns: [],
  category: 'Ash Handling Spares',
  subType: 'Seal',
  description: 'DN150 pneumatic dome valve inflatable EPDM seal',
  dimensionsSummary: 'DN150',
  specifications: {
    nominalSize: 'DN150',
    sealMaterial: 'EPDM',
  },
};

export const GROUND_TRUTH_CASES: GroundTruthCase[] = [
  {
    id: 'gt-01-exact-sku',
    query: 'GT-BRG-6205-2RSH',
    candidatePart: FIXTURE_6205_2RSH,
    expectedSafeToInstall: true,
    expectedClassification: 'exact_match',
    notes: 'Exact SKU must be safe direct match',
  },
  {
    id: 'gt-02-exact-mpn-seal-match',
    query: '6205-2RSH 25x52x15 2RS CN',
    candidatePart: FIXTURE_6205_2RSH,
    expectedSafeToInstall: true,
    expectedClassification: 'exact_model_match',
    notes: 'Exact MPN + matching dims + seal + clearance',
  },
  {
    id: 'gt-03-seal-conflict-2rs-vs-zz',
    query: '6205-2RSH 25x52x15 2RS rubber seal',
    candidatePart: FIXTURE_6205_ZZ,
    expectedSafeToInstall: false,
    expectedClassification: 'incompatible',
    notes: 'Critical: 2RS rubber seal vs ZZ metal shield must be blocked as incompatible',
  },
  {
    id: 'gt-04-bore-dimension-mismatch',
    query: '6205-2RS 25x52x15 2RS bearing',
    candidatePart: FIXTURE_6206_2RS,
    expectedSafeToInstall: false,
    expectedClassification: 'incompatible',
    notes: 'Critical: 30x62x16 bearing must never be marked compatible for 25x52x15 query',
  },
  {
    id: 'gt-05-clearance-review-c3-vs-cn',
    query: '6205-2RSH 25x52x15 2RS C3',
    candidatePart: FIXTURE_6205_2RSH,
    expectedSafeToInstall: false,
    expectedClassification: 'partial_review_required',
    notes: 'CN vs C3 clearance mismatch must require engineer review, not auto safe-to-install',
  },
  {
    id: 'gt-06-3d-dim-exact',
    query: '25x52x15 2RS C3 bearing',
    candidatePart: FIXTURE_6205_2RS_C3,
    expectedSafeToInstall: true,
    expectedClassification: 'compatible_dimensional_match',
    notes: '3D boundary dims + seal + clearance align identically',
  },
  {
    id: 'gt-07-voltage-conflict-24v-vs-230v',
    query: '4WE6 hydraulic solenoid valve 24V DC 250 bar',
    candidatePart: FIXTURE_VALVE_230V,
    expectedSafeToInstall: false,
    expectedClassification: 'incompatible',
    notes: 'Critical: 230V AC coil must be rejected for 24V DC request',
  },
  {
    id: 'gt-08-pressure-shortfall',
    query: '4WE6 hydraulic solenoid valve 24V DC 250 bar',
    candidatePart: FIXTURE_VALVE_LOW_BAR,
    expectedSafeToInstall: false,
    expectedClassification: 'incompatible',
    notes: 'Critical: 160 bar rated valve must be rejected for 250 bar system',
  },
  {
    id: 'gt-09-hydraulic-exact-pass',
    query: '4WE6D6X/EG24N9K4 24V DC 250 bar',
    candidatePart: FIXTURE_VALVE_24V,
    expectedSafeToInstall: true,
    expectedClassification: 'exact_model_match',
    notes: 'Exact model with >= 250 bar rating passes',
  },
  {
    id: 'gt-10-motor-kw-mismatch',
    query: '7.5 kW 415V induction motor',
    candidatePart: FIXTURE_MOTOR_11KW,
    expectedSafeToInstall: false,
    expectedClassification: 'incompatible',
    notes: 'Critical: 11 kW motor rejected for 7.5 kW specification',
  },
  {
    id: 'gt-11-gearbox-ratio-mismatch',
    query: 'NMRV050 worm gearbox ratio 20:1',
    candidatePart: FIXTURE_GEARBOX_40,
    expectedSafeToInstall: false,
    expectedClassification: 'incompatible',
    notes: 'Critical: 40:1 ratio rejected for 20:1 requirement',
  },
  {
    id: 'gt-12-gearbox-ratio-exact',
    query: 'NMRV050-20 ratio 20:1',
    candidatePart: FIXTURE_GEARBOX_20,
    expectedSafeToInstall: true,
    expectedClassification: 'exact_model_match',
    notes: 'Exact gearbox model and ratio match',
  },
  {
    id: 'gt-13-material-fkm-vs-nbr',
    query: '25x52x15 Viton FKM oil seal',
    candidatePart: FIXTURE_SEAL_NBR,
    expectedSafeToInstall: false,
    expectedClassification: 'incompatible',
    notes: 'Critical: NBR seal must be rejected when Viton/FKM is explicitly required',
  },
  {
    id: 'gt-14-dn-size-mismatch',
    query: 'DN200 dome valve inflatable seal EPDM',
    candidatePart: FIXTURE_VALVE_DN150,
    expectedSafeToInstall: false,
    expectedClassification: 'incompatible',
    notes: 'Critical: DN150 seal must be rejected for DN200 flange',
  },
  {
    id: 'gt-15-dn-size-exact',
    query: 'ASH-DV-200 DN200 EPDM dome valve seal',
    candidatePart: FIXTURE_VALVE_DN200,
    expectedSafeToInstall: true,
    expectedClassification: 'exact_model_match',
    notes: 'Exact DN200 EPDM dome valve seal matches',
  },
  {
    id: 'gt-16-missing-seal-requires-review',
    query: '6205 bearing',
    candidatePart: FIXTURE_6205_2RSH,
    expectedSafeToInstall: false,
    expectedClassification: 'partial_review_required',
    notes: 'When seal/clearance not explicitly specified, require human verification',
  },
  {
    id: 'gt-17-oem-xref-skf-to-fag-2rsr',
    query: '6205-2RSR 25x52x15 2RS',
    candidatePart: FIXTURE_6205_2RSH,
    expectedSafeToInstall: false,
    expectedClassification: 'functional_alternative',
    notes: 'OEM cross-reference FAG 6205-2RSR mapped to SKF 6205-2RSH requires engineer verification',
  },
  {
    id: 'gt-18-oem-xref-yuken-to-rexroth',
    query: 'DSG-01-3C4-D24 24V DC 250 bar',
    candidatePart: FIXTURE_VALVE_24V,
    expectedSafeToInstall: false,
    expectedClassification: 'functional_alternative',
    notes: 'OEM cross-reference Yuken DSG-01-3C4-D24 mapped to Bosch Rexroth 4WE6D6X/EG24N9K4',
  },
  {
    id: 'gt-19-outer-diameter-mismatch',
    query: '25x55x15 2RS bearing',
    candidatePart: FIXTURE_6205_2RSH,
    expectedSafeToInstall: false,
    expectedClassification: 'incompatible',
    notes: 'Critical: 52mm OD must be rejected for 55mm housing bore requirement',
  },
  {
    id: 'gt-20-width-mismatch',
    query: '25x52x18 2RS bearing',
    candidatePart: FIXTURE_6205_2RSH,
    expectedSafeToInstall: false,
    expectedClassification: 'incompatible',
    notes: 'Critical: 15mm width must be rejected for 18mm shaft shoulder requirement',
  },
  {
    id: 'gt-21-motor-voltage-mismatch',
    query: '7.5 kW 230V induction motor',
    candidatePart: FIXTURE_MOTOR_7_5KW,
    expectedSafeToInstall: false,
    expectedClassification: 'incompatible',
    notes: 'Critical: 415V motor must be rejected for 230V supply requirement',
  },
  {
    id: 'gt-22-pressure-headroom-pass',
    query: '4WE6D6X/EG24N9K4 24V DC 200 bar',
    candidatePart: FIXTURE_VALVE_24V,
    expectedSafeToInstall: true,
    expectedClassification: 'exact_model_match',
    notes: '315 bar rated valve safely exceeds 200 bar system requirement',
  },
  {
    id: 'gt-23-material-ss316-vs-ss304',
    query: 'SS316 process valve DN100',
    candidatePart: {
      ...baseMeta,
      id: 'gt-val-ss304',
      name: 'Process Ball Valve DN100 SS304',
      sku: 'GT-VAL-DN100-304',
      manufacturer: 'Generic',
      mpn: 'BV-DN100-SS304',
      altMpns: [],
      category: 'Industrial Valves',
      subType: 'Ball Valve',
      description: 'DN100 flanged ball valve SS304 body',
      dimensionsSummary: 'DN100',
      specifications: { nominalSize: 'DN100', bodyMaterial: 'SS304' },
    },
    expectedSafeToInstall: false,
    expectedClassification: 'incompatible',
    notes: 'Critical: SS304 body must be rejected when SS316 corrosion grade is required',
  },
  {
    id: 'gt-24-material-epdm-vs-nbr',
    query: '25x52x15 EPDM oil seal',
    candidatePart: FIXTURE_SEAL_NBR,
    expectedSafeToInstall: false,
    expectedClassification: 'incompatible',
    notes: 'Critical: NBR elastomer must be rejected when EPDM is explicitly required',
  },
  {
    id: 'gt-25-3d-dim-missing-seal-review',
    query: '25x52x15 bearing',
    candidatePart: FIXTURE_6205_2RSH,
    expectedSafeToInstall: false,
    expectedClassification: 'partial_review_required',
    notes: 'Matching ID/OD/width without specifying seal type must require human review',
  },
  {
    id: 'gt-26-dn100-vs-dn150-flange-conflict',
    query: 'DN100 dome valve seal EPDM',
    candidatePart: FIXTURE_VALVE_DN150,
    expectedSafeToInstall: false,
    expectedClassification: 'incompatible',
    notes: 'Critical: DN150 seal must be rejected for DN100 flange size',
  },
];
