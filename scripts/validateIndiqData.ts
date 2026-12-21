import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import { INITIAL_CATALOG_PARTS } from '../src/data/catalogParts.ts';
import { INITIAL_DEMO_SUPPLIERS } from '../src/data/demoSuppliersAndInventory.ts';
import {
  buildInitialDistrictProgress,
  getDistrictByLgdCode,
  MAHARASHTRA_36_DISTRICTS,
  normalizeMaharashtraDistrictName,
} from '../src/data/maharashtraDistrictsMaster.ts';
import { MIDC_INDUSTRIAL_AREAS_REGISTRY } from '../src/data/midcIndustrialAreasRegistry.ts';
import { MAHARASHTRA_UDYAM_AGGREGATES } from '../src/data/maharashtraUdyamAggregates.ts';
import { INITIAL_PUNE_VERIFIED_COMPANIES } from '../src/data/puneVerifiedCompanies.ts';
import { INITIAL_THANE_VERIFIED_COMPANIES } from '../src/data/thaneVerifiedCompanies.ts';
import {
  INITIAL_MUMBAI_CITY_VERIFIED_COMPANIES,
  INITIAL_MUMBAI_SUBURBAN_VERIFIED_COMPANIES,
} from '../src/data/mumbaiVerifiedCompanies.ts';
import {
  INITIAL_NASHIK_VERIFIED_COMPANIES,
  INITIAL_RAIGAD_VERIFIED_COMPANIES,
} from '../src/data/nashikRaigadVerifiedCompanies.ts';
import {
  INITIAL_KOLHAPUR_VERIFIED_COMPANIES,
  INITIAL_NAGPUR_VERIFIED_COMPANIES,
} from '../src/data/nagpurKolhapurVerifiedCompanies.ts';
import {
  INITIAL_PALGHAR_VERIFIED_COMPANIES,
  INITIAL_SAMBHAJINAGAR_VERIFIED_COMPANIES,
} from '../src/data/sambhajinagarPalgharVerifiedCompanies.ts';
import {
  INITIAL_AHILYANAGAR_VERIFIED_COMPANIES,
  INITIAL_SOLAPUR_VERIFIED_COMPANIES,
} from '../src/data/ahilyanagarSolapurVerifiedCompanies.ts';
import {
  INITIAL_AMRAVATI_VERIFIED_COMPANIES,
  INITIAL_JALGAON_VERIFIED_COMPANIES,
  INITIAL_SANGLI_VERIFIED_COMPANIES,
  INITIAL_SATARA_VERIFIED_COMPANIES,
} from '../src/data/batchA_SangliSataraJalgaonAmravati.ts';
import {
  INITIAL_JALNA_VERIFIED_COMPANIES,
  INITIAL_LATUR_VERIFIED_COMPANIES,
  INITIAL_NANDED_VERIFIED_COMPANIES,
  INITIAL_YAVATMAL_VERIFIED_COMPANIES,
} from '../src/data/batchB_NandedLaturJalnaYavatmal.ts';
import {
  INITIAL_AKOLA_VERIFIED_COMPANIES,
  INITIAL_CHANDRAPUR_VERIFIED_COMPANIES,
  INITIAL_DHULE_VERIFIED_COMPANIES,
  INITIAL_WARDHA_VERIFIED_COMPANIES,
} from '../src/data/batchC_AkolaDhuleWardhaChandrapur.ts';
import {
  INITIAL_BEED_VERIFIED_COMPANIES,
  INITIAL_DHARASHIV_VERIFIED_COMPANIES,
  INITIAL_PARBHANI_VERIFIED_COMPANIES,
  INITIAL_RATNAGIRI_VERIFIED_COMPANIES,
} from '../src/data/batchD_BeedDharashivParbhaniRatnagiri.ts';
import {
  INITIAL_BHANDARA_VERIFIED_COMPANIES,
  INITIAL_GONDIA_VERIFIED_COMPANIES,
  INITIAL_SINDHUDURG_VERIFIED_COMPANIES,
  INITIAL_WASHIM_VERIFIED_COMPANIES,
} from '../src/data/batchE_SindhudurgBhandaraGondiaWashim.ts';
import {
  INITIAL_BULDHANA_VERIFIED_COMPANIES,
  INITIAL_GADCHIROLI_VERIFIED_COMPANIES,
  INITIAL_HINGOLI_VERIFIED_COMPANIES,
  INITIAL_NANDURBAR_VERIFIED_COMPANIES,
} from '../src/data/batchF_HingoliNandurbarGadchiroliBuldhana.ts';
import {
  computeMaharashtraQualitySummary,
  normalizeCompanyName,
} from '../src/lib/districtResearchEngine.ts';
import {
  INDUSTRIAL_MODEL_REGISTRY,
  matchCatalogPartsForModel,
  PROCEDURAL_MODEL_DISCLAIMER,
} from '../src/components/three/modelRegistry.ts';
import { loadIndustrialModel } from '../src/components/three/industrialModels.ts';
import { disposeObject3D } from '../src/components/three/builders/sharedMaterials.ts';
import type {
  IndustrialCompanyRecord,
  MidcAreaClassification,
} from '../src/types/maharashtraDb.ts';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const ROOT = path.resolve(__dirname, '..');

const ALL_COMPANIES: IndustrialCompanyRecord[] = [
  ...INITIAL_PUNE_VERIFIED_COMPANIES,
  ...INITIAL_THANE_VERIFIED_COMPANIES,
  ...INITIAL_MUMBAI_CITY_VERIFIED_COMPANIES,
  ...INITIAL_MUMBAI_SUBURBAN_VERIFIED_COMPANIES,
  ...INITIAL_NASHIK_VERIFIED_COMPANIES,
  ...INITIAL_RAIGAD_VERIFIED_COMPANIES,
  ...INITIAL_NAGPUR_VERIFIED_COMPANIES,
  ...INITIAL_KOLHAPUR_VERIFIED_COMPANIES,
  ...INITIAL_SAMBHAJINAGAR_VERIFIED_COMPANIES,
  ...INITIAL_PALGHAR_VERIFIED_COMPANIES,
  ...INITIAL_AHILYANAGAR_VERIFIED_COMPANIES,
  ...INITIAL_SOLAPUR_VERIFIED_COMPANIES,
  ...INITIAL_SANGLI_VERIFIED_COMPANIES,
  ...INITIAL_SATARA_VERIFIED_COMPANIES,
  ...INITIAL_JALGAON_VERIFIED_COMPANIES,
  ...INITIAL_AMRAVATI_VERIFIED_COMPANIES,
  ...INITIAL_NANDED_VERIFIED_COMPANIES,
  ...INITIAL_LATUR_VERIFIED_COMPANIES,
  ...INITIAL_JALNA_VERIFIED_COMPANIES,
  ...INITIAL_YAVATMAL_VERIFIED_COMPANIES,
  ...INITIAL_AKOLA_VERIFIED_COMPANIES,
  ...INITIAL_DHULE_VERIFIED_COMPANIES,
  ...INITIAL_WARDHA_VERIFIED_COMPANIES,
  ...INITIAL_CHANDRAPUR_VERIFIED_COMPANIES,
  ...INITIAL_BEED_VERIFIED_COMPANIES,
  ...INITIAL_DHARASHIV_VERIFIED_COMPANIES,
  ...INITIAL_PARBHANI_VERIFIED_COMPANIES,
  ...INITIAL_RATNAGIRI_VERIFIED_COMPANIES,
  ...INITIAL_SINDHUDURG_VERIFIED_COMPANIES,
  ...INITIAL_BHANDARA_VERIFIED_COMPANIES,
  ...INITIAL_GONDIA_VERIFIED_COMPANIES,
  ...INITIAL_WASHIM_VERIFIED_COMPANIES,
  ...INITIAL_HINGOLI_VERIFIED_COMPANIES,
  ...INITIAL_NANDURBAR_VERIFIED_COMPANIES,
  ...INITIAL_GADCHIROLI_VERIFIED_COMPANIES,
  ...INITIAL_BULDHANA_VERIFIED_COMPANIES,
];

interface CheckResult {
  id: number;
  name: string;
  passed: boolean;
  details: string;
  failures: string[];
}

const results: CheckResult[] = [];

function recordCheck(id: number, name: string, failures: string[], details: string) {
  results.push({
    id,
    name,
    passed: failures.length === 0,
    details,
    failures,
  });
}

async function runValidationSuite() {
  // ── 1. Administrative master reconciliation (36 official districts) ──
  {
    const failures: string[] = [];
    if (MAHARASHTRA_36_DISTRICTS.length !== 36) {
      failures.push(`Expected exactly 36 districts, got ${MAHARASHTRA_36_DISTRICTS.length}.`);
    }
    for (const d of MAHARASHTRA_36_DISTRICTS) {
      if (d.state !== 'Maharashtra') failures.push(`${d.district_id}: state is not Maharashtra.`);
      if (d.lgd_state_code !== 27) failures.push(`${d.district_id}: lgd_state_code !== 27.`);
      if (!d.marathi_name || d.marathi_name.trim().length < 2) {
        failures.push(`${d.district_id}: missing marathi_name.`);
      }
      if (!d.aliases || d.aliases.length === 0) {
        failures.push(`${d.district_id}: missing aliases.`);
      }
      if (!d.administrative_source || !d.last_checked_date) {
        failures.push(`${d.district_id}: missing administrative_source or last_checked_date.`);
      }
    }
    recordCheck(
      1,
      'Administrative Master Reconciliation (36 Official Maharashtra Districts)',
      failures,
      `${MAHARASHTRA_36_DISTRICTS.length}/36 districts verified with LGD state code 27, Marathi names, aliases, and source dates.`
    );
  }

  // ── 2. Unique LGD codes, unique IDs, no duplicate names, alias normalization ──
  {
    const failures: string[] = [];
    const ids = new Set<string>();
    const lgds = new Set<number>();
    const names = new Set<string>();

    for (const d of MAHARASHTRA_36_DISTRICTS) {
      if (ids.has(d.district_id)) failures.push(`Duplicate district_id: ${d.district_id}`);
      ids.add(d.district_id);

      if (lgds.has(d.lgd_district_code)) {
        failures.push(`Duplicate lgd_district_code: ${d.lgd_district_code}`);
      }
      lgds.add(d.lgd_district_code);

      const norm = d.district_name.trim().toLowerCase();
      if (names.has(norm)) failures.push(`Duplicate canonical district_name: ${d.district_name}`);
      names.add(norm);
    }

    const aliasExpectations: Array<[string, string]> = [
      ['Aurangabad', 'mh-chhatrapati-sambhajinagar'],
      ['Ahmednagar', 'mh-ahilyanagar'],
      ['Osmanabad', 'mh-dharashiv'],
      ['Mumbai', 'mh-mumbai-city'],
      ['पुणे', 'mh-pune'],
      ['490', 'mh-pune'],
      ['665', 'mh-palghar'],
      ['Gondiya', 'mh-gondia'],
      ['Bid', 'mh-beed'],
    ];
    for (const [input, expectedId] of aliasExpectations) {
      const resolved = normalizeMaharashtraDistrictName(input);
      if (!resolved || resolved.district_id !== expectedId) {
        failures.push(`Alias "${input}" resolved to "${resolved?.district_id ?? 'null'}", expected "${expectedId}".`);
      }
    }
    if (getDistrictByLgdCode(490)?.district_id !== 'mh-pune') {
      failures.push('getDistrictByLgdCode(490) did not resolve to mh-pune.');
    }
    if (getDistrictByLgdCode(665)?.district_id !== 'mh-palghar') {
      failures.push('getDistrictByLgdCode(665) did not resolve to mh-palghar.');
    }

    recordCheck(
      2,
      'Unique LGD Codes, Unique IDs & Alias Normalization',
      failures,
      `${lgds.size} unique LGD codes, ${ids.size} unique IDs, ${aliasExpectations.length}/${aliasExpectations.length} alias cases passed.`
    );
  }

  // ── 3. Duplicate company detection & district-to-company integrity ──
  {
    const failures: string[] = [];
    const districtMap = new Map(MAHARASHTRA_36_DISTRICTS.map((d) => [d.district_id, d]));
    const companyIds = new Set<string>();
    const districtNormNames = new Set<string>();
    const districtsWithCompanies = new Set<string>();

    for (const c of ALL_COMPANIES) {
      if (companyIds.has(c.company_id)) failures.push(`Duplicate company_id: ${c.company_id}`);
      companyIds.add(c.company_id);

      const dMaster = districtMap.get(c.district_id);
      if (!dMaster) {
        failures.push(`${c.company_id}: invalid district_id "${c.district_id}".`);
      } else if (c.district !== dMaster.district_name) {
        failures.push(
          `${c.company_id}: district "${c.district}" != canonical "${dMaster.district_name}".`
        );
      }

      districtsWithCompanies.add(c.district_id);
      const normKey = `${c.district_id}::${normalizeCompanyName(c.company_name)}`;
      if (districtNormNames.has(normKey)) {
        failures.push(`Duplicate normalized company name in ${c.district_id}: ${c.company_name}`);
      }
      districtNormNames.add(normKey);
    }

    if (districtsWithCompanies.size !== 36) {
      failures.push(`Expected companies across all 36 districts, found ${districtsWithCompanies.size}.`);
    }

    recordCheck(
      3,
      'Company Uniqueness & District-to-Company Relationship Integrity',
      failures,
      `${ALL_COMPANIES.length} companies across ${districtsWithCompanies.size}/36 districts; 0 duplicate IDs or canonical name collisions.`
    );
  }

  // ── 4. Geographic boundary checks ──
  {
    const failures: string[] = [];
    let nonNullCompanyCoords = 0;
    for (const c of ALL_COMPANIES) {
      if (c.latitude !== null || c.longitude !== null) {
        nonNullCompanyCoords += 1;
        if (
          c.latitude === null ||
          c.longitude === null ||
          c.latitude < 15.5 ||
          c.latitude > 22.2 ||
          c.longitude < 72.5 ||
          c.longitude > 81.0
        ) {
          failures.push(`${c.company_id}: coordinates (${c.latitude}, ${c.longitude}) out of Maharashtra bounds.`);
        }
      }
    }
    for (const a of MIDC_INDUSTRIAL_AREAS_REGISTRY) {
      if (a.coordinates !== null) {
        if (
          a.coordinates.lat < 15.5 ||
          a.coordinates.lat > 22.2 ||
          a.coordinates.lng < 72.5 ||
          a.coordinates.lng > 81.0
        ) {
          failures.push(`${a.registry_id}: MIDC coordinates outside Maharashtra bounds.`);
        }
      }
    }
    recordCheck(
      4,
      'Geographic Boundary Validation (Maharashtra 15.5-22.2°N, 72.5-81.0°E)',
      failures,
      `Checked ${ALL_COMPANIES.length} companies (${nonNullCompanyCoords} geocoded) and ${MIDC_INDUSTRIAL_AREAS_REGISTRY.length} MIDC entries; 0 out-of-bounds points.`
    );
  }

  // ── 5. Maharashtra PIN format validation ──
  {
    const failures: string[] = [];
    const pinRegex = /^4[0-4]\d{4}$/;
    let validPins = 0;
    let nullPins = 0;

    for (const c of ALL_COMPANIES) {
      if (c.pincode === null) {
        nullPins += 1;
        if (c.data_quality_status !== 'needs_address_review') {
          failures.push(`${c.company_id}: null pincode but data_quality_status is "${c.data_quality_status}" instead of "needs_address_review".`);
        }
      } else if (!pinRegex.test(c.pincode)) {
        failures.push(`${c.company_id}: invalid Maharashtra pincode "${c.pincode}".`);
      } else {
        validPins += 1;
      }
    }

    recordCheck(
      5,
      'Maharashtra PIN Format Validation (^4[0-4]\\d{4}$)',
      failures,
      `${validPins} valid MH PINs, ${nullPins} null PINs honestly flagged needs_address_review, 0 malformed PINs.`
    );
  }

  // ── 6. Source URL format validation ──
  {
    const failures: string[] = [];
    const isValidHttpUrl = (val: string) => {
      try {
        const u = new URL(val);
        return u.protocol === 'http:' || u.protocol === 'https:';
      } catch {
        return false;
      }
    };

    for (const c of ALL_COMPANIES) {
      if (!isValidHttpUrl(c.source_url)) failures.push(`${c.company_id}: invalid source_url "${c.source_url}".`);
      if (c.website && !isValidHttpUrl(c.website)) {
        failures.push(`${c.company_id}: invalid website "${c.website}".`);
      }
      if (c.source_evidence.length === 0) {
        failures.push(`${c.company_id}: empty source_evidence array.`);
      }
      for (const ev of c.source_evidence) {
        if (!isValidHttpUrl(ev.source_url)) {
          failures.push(`${c.company_id}/${ev.evidence_id}: invalid evidence source_url.`);
        }
      }
    }
    for (const m of MIDC_INDUSTRIAL_AREAS_REGISTRY) {
      if (!isValidHttpUrl(m.source_url)) failures.push(`${m.registry_id}: invalid MIDC source_url.`);
    }
    for (const u of MAHARASHTRA_UDYAM_AGGREGATES) {
      if (!isValidHttpUrl(u.source_url)) failures.push(`${u.district_id}: invalid Udyam source_url.`);
    }

    recordCheck(
      6,
      'Source URL & Provenance Format Validation',
      failures,
      `Validated all URLs across ${ALL_COMPANIES.length} companies, ${MIDC_INDUSTRIAL_AREAS_REGISTRY.length} MIDC entries, and 36 Udyam records.`
    );
  }

  // ── 7. Verification-level, contact, operating-status & date honesty rules ──
  {
    const failures: string[] = [];
    const distinctDates = new Set<string>();

    for (const c of ALL_COMPANIES) {
      distinctDates.add(c.last_verified_at);

      if (c.verification_level > 3) {
        failures.push(`${c.company_id}: bundled seed exceeds public cap L3 (got L${c.verification_level}).`);
      }
      if (c.verification_level < 4 && c.operating_status === 'Active') {
        failures.push(`${c.company_id}: operating_status='Active' below Level 4.`);
      }
      const hasDirect = Boolean(c.public_business_email || c.public_business_phone);
      if (c.contact_verification_status === 'official_website_verified' && !hasDirect) {
        failures.push(`${c.company_id}: contact_verification_status='official_website_verified' without direct email/phone.`);
      }
      if (c.website && c.official_contact_page === c.website) {
        failures.push(`${c.company_id}: root website homepage copied into official_contact_page.`);
      }
      if (c.stock_availability === 'confirmed_available' && c.verification_level < 6) {
        failures.push(`${c.company_id}: confirmed_available stock below Level 6.`);
      }
      if (c.last_verified_at === '2026-12-12') {
        failures.push(`${c.company_id}: still stamped with shared future date 2026-12-12.`);
      }
    }

    if (distinctDates.size < 10) {
      failures.push(`Expected distinct per-district batch dates, only found ${distinctDates.size}.`);
    }

    recordCheck(
      7,
      'Verification-Level, Contact Honesty, Operating Status & Batch Date Rules',
      failures,
      `0 assumed Active records below L4, 0 false website-only verified contacts, ${distinctDates.size} distinct batch observation dates.`
    );
  }

  // ── 8. Coordinate & MIDC GIS provenance checks (zero fake IDs or coords) ──
  {
    const failures: string[] = [];
    for (const c of ALL_COMPANIES) {
      if (c.location_verification_status === 'address_verified_geocoded' && (c.latitude === null || c.longitude === null)) {
        failures.push(`${c.company_id}: marked geocoded while coordinates are null.`);
      }
      if ((c.latitude !== null || c.longitude !== null) && c.location_verification_status !== 'address_verified_geocoded') {
        failures.push(`${c.company_id}: non-null coordinates without address_verified_geocoded status.`);
      }
    }
    for (const m of MIDC_INDUSTRIAL_AREAS_REGISTRY) {
      if (m.midc_area_id !== null && m.geometry_source === 'pending_official_midc_gis_export') {
        failures.push(`${m.registry_id}: non-null midc_area_id while geometry_source is pending.`);
      }
      if (m.coordinates !== null && m.geometry_source === 'pending_official_midc_gis_export') {
        failures.push(`${m.registry_id}: non-null coordinates while geometry_source is pending.`);
      }
    }
    for (const u of MAHARASHTRA_UDYAM_AGGREGATES) {
      if (
        u.data_status === 'pending_official_ogd_import' &&
        (u.total_registered_msmes !== null || u.manufacturing_msmes !== null || u.services_msmes !== null)
      ) {
        failures.push(`${u.district_id}: fabricated non-null Udyam count while pending OGD import.`);
      }
    }

    recordCheck(
      8,
      'Coordinate, MIDC GIS ID & Udyam Zero-Fabrication Provenance',
      failures,
      `Verified zero fabricated coordinates, zero fake MIDC GIS IDs, and zero fabricated Udyam MSME numbers.`
    );
  }

  // ── 9. Synthetic-data isolation check ──
  {
    const failures: string[] = [];
    const syntheticPattern = /(\[demo\]|example\.com|dummy\s+company|test\s+factory)/i;
    for (const c of ALL_COMPANIES) {
      const hay = `${c.company_id} ${c.company_name} ${c.website ?? ''} ${c.source_url}`;
      if (syntheticPattern.test(hay)) {
        failures.push(`${c.company_id}: synthetic/demo marker leaked into verified company dataset.`);
      }
    }
    for (const s of INITIAL_DEMO_SUPPLIERS) {
      if (!s.isDemo) {
        failures.push(`Demo supplier ${s.id} is missing isDemo=true isolation flag.`);
      }
    }

    recordCheck(
      9,
      'Synthetic / DEMO Data Isolation',
      failures,
      `0 synthetic markers in ${ALL_COMPANIES.length} real company records; all ${INITIAL_DEMO_SUPPLIERS.length} demo suppliers isolated with isDemo=true.`
    );
  }

  // ── 10. MIDC Industrial-Area registry completeness & classifications ──
  {
    const failures: string[] = [];
    const validClassifications = new Set<MidcAreaClassification>([
      'midc_industrial_area',
      'additional_midc_industrial_area',
      'growth_centre',
      'private_industrial_estate',
      'sez',
      'industrial_park',
      'proposed_industrial_development',
    ]);
    const districtMap = new Map(MAHARASHTRA_36_DISTRICTS.map((d) => [d.district_id, d]));
    const coveredDistricts = new Set<string>();
    const seenClassifications = new Set<MidcAreaClassification>();
    const seenRegistryIds = new Set<string>();

    for (const m of MIDC_INDUSTRIAL_AREAS_REGISTRY) {
      if (seenRegistryIds.has(m.registry_id)) {
        failures.push(`Duplicate MIDC registry_id: ${m.registry_id}`);
      }
      seenRegistryIds.add(m.registry_id);

      const d = districtMap.get(m.district_id);
      if (!d) {
        failures.push(`${m.registry_id}: unknown district_id "${m.district_id}".`);
      } else {
        if (m.lgd_district_code !== d.lgd_district_code) {
          failures.push(`${m.registry_id}: lgd_district_code ${m.lgd_district_code} != ${d.lgd_district_code}.`);
        }
        if (m.district_name !== d.district_name) {
          failures.push(`${m.registry_id}: district_name "${m.district_name}" != "${d.district_name}".`);
        }
        coveredDistricts.add(m.district_id);
      }

      if (!validClassifications.has(m.area_classification)) {
        failures.push(`${m.registry_id}: invalid classification "${m.area_classification}".`);
      } else {
        seenClassifications.add(m.area_classification);
      }
    }

    if (coveredDistricts.size !== 36) {
      failures.push(`MIDC registry covers ${coveredDistricts.size}/36 districts; expected all 36.`);
    }
    if (seenClassifications.size < 7) {
      failures.push(`MIDC registry covers only ${seenClassifications.size}/7 industrial-area classifications.`);
    }

    recordCheck(
      10,
      'MIDC Industrial-Area Registry Coverage & Classification Integrity',
      failures,
      `${MIDC_INDUSTRIAL_AREAS_REGISTRY.length} areas across ${coveredDistricts.size}/36 districts spanning all ${seenClassifications.size}/7 classifications.`
    );
  }

  // ── 11. 3D Model Registry completeness, distinctness, non-OEM notice & catalog links ──
  {
    const failures: string[] = [];
    if (INDUSTRIAL_MODEL_REGISTRY.length < 24) {
      failures.push(`Expected >= 24 3D models, found ${INDUSTRIAL_MODEL_REGISTRY.length}.`);
    }

    const ids = new Set<string>();
    const codes = new Set<string>();
    const signatures = new Set<string>();
    let totalBuiltParts = 0;

    for (const meta of INDUSTRIAL_MODEL_REGISTRY) {
      if (ids.has(meta.id)) failures.push(`Duplicate 3D model id: ${meta.id}`);
      ids.add(meta.id);
      if (codes.has(meta.visualModelCode)) failures.push(`Duplicate visualModelCode: ${meta.visualModelCode}`);
      codes.add(meta.visualModelCode);
      if (signatures.has(meta.geometrySignature)) {
        failures.push(`Duplicate geometrySignature: ${meta.id}`);
      }
      signatures.add(meta.geometrySignature);

      if (!meta.proceduralDisclaimer || meta.proceduralDisclaimer !== PROCEDURAL_MODEL_DISCLAIMER) {
        failures.push(`${meta.id}: missing canonical non-OEM procedural disclaimer.`);
      }
      if (meta.parts.length < 4) {
        failures.push(`${meta.id}: expected >= 4 sub-components, found ${meta.parts.length}.`);
      }

      const linkedCatalog = matchCatalogPartsForModel(meta.id, INITIAL_CATALOG_PARTS);
      if (linkedCatalog.length === 0) {
        failures.push(`${meta.id}: linked to 0 real catalog parts.`);
      }

      // Actually execute lazy builder and verify distinct assembly geometry & disposal!
      try {
        const group = await loadIndustrialModel(meta.id);
        const taggedPartIds = new Set<string>();
        let meshCount = 0;
        group.traverse((obj) => {
          if (obj.userData && typeof obj.userData.partId === 'string') {
            taggedPartIds.add(obj.userData.partId);
          }
          if ((obj as { isMesh?: boolean }).isMesh) {
            meshCount += 1;
          }
        });
        if (taggedPartIds.size < 4) {
          failures.push(`${meta.id}: Three.js builder produced only ${taggedPartIds.size} tagged interactive parts (expected >= 4).`);
        }
        if (meshCount < 4) {
          failures.push(`${meta.id}: Three.js builder produced only ${meshCount} meshes.`);
        }
        totalBuiltParts += taggedPartIds.size;
        disposeObject3D(group);
      } catch (err) {
        failures.push(
          `${meta.id}: lazy builder failed — ${err instanceof Error ? err.message : String(err)}`
        );
      }
    }

    recordCheck(
      11,
      `${INDUSTRIAL_MODEL_REGISTRY.length}-Model 3D Registry, Distinct Procedural Geometry, Non-OEM Notice & Catalog Links`,
      failures,
      `All ${INDUSTRIAL_MODEL_REGISTRY.length} lazy-loaded 3D models built & disposed cleanly (${totalBuiltParts} total sub-components), all linked to real catalog parts.`
    );
  }

  // ── 12. 3D Canvas WebGL fallback, disposal & Quality Summary consistency ──
  {
    const failures: string[] = [];
    const canvasSource = fs.readFileSync(
      path.join(ROOT, 'src/components/three/Industrial3DCanvas.tsx'),
      'utf-8'
    );
    const loaderSource = fs.readFileSync(
      path.join(ROOT, 'src/components/three/industrialModels.ts'),
      'utf-8'
    );

    if (!canvasSource.includes('disposeObject3D')) {
      failures.push('Industrial3DCanvas.tsx does not call disposeObject3D for GPU cleanup.');
    }
    if (!canvasSource.includes('renderer.dispose()')) {
      failures.push('Industrial3DCanvas.tsx does not dispose WebGLRenderer on unmount.');
    }
    if (!canvasSource.includes('webglFailed')) {
      failures.push('Industrial3DCanvas.tsx is missing WebGL fallback state handling.');
    }
    if (!loaderSource.includes("import('./builders/")) {
      failures.push('industrialModels.ts is not lazy-loading builder modules via dynamic import().');
    }

    const counts: Record<string, number> = {};
    for (const c of ALL_COMPANIES) counts[c.district_id] = (counts[c.district_id] ?? 0) + 1;
    const progress = buildInitialDistrictProgress(counts);
    const quality = computeMaharashtraQualitySummary(
      ALL_COMPANIES,
      progress,
      [],
      MIDC_INDUSTRIAL_AREAS_REGISTRY,
      MAHARASHTRA_UDYAM_AGGREGATES
    );
    if (quality.districts_total !== 36 || quality.districts_reconciled !== 36) {
      failures.push(`Quality summary expected 36/36 reconciled districts, got ${quality.districts_reconciled}/${quality.districts_total}.`);
    }
    if (quality.total_companies !== ALL_COMPANIES.length) {
      failures.push(`Quality summary total_companies mismatch (${quality.total_companies} vs ${ALL_COMPANIES.length}).`);
    }

    recordCheck(
      12,
      '3D GPU Disposal, Lazy Loading, WebGL Fallback & Quality Dashboard Consistency',
      failures,
      `Verified dynamic builder imports, GPU disposal, WebGL fallback, and 36-district quality rollup (${quality.total_companies} companies, ${quality.total_with_direct_contact} direct contacts, ${quality.total_website_only_unverified_contact} website-only, ${quality.total_geocoded_companies} geocoded).`
    );
  }

  // Print structured report
  console.log('\n══════════════════════════════════════════════════════════════════');
  console.log(' INDIQ 2.0 AUTOMATED DATA & 3D CATALOGUE VALIDATION SUITE');
  console.log('══════════════════════════════════════════════════════════════════');

  let passedCount = 0;
  for (const r of results) {
    const badge = r.passed ? 'PASS' : 'FAIL';
    if (r.passed) passedCount += 1;
    console.log(`[${badge}] #${String(r.id).padStart(2, '0')} ${r.name}`);
    console.log(`       ${r.details}`);
    for (const f of r.failures.slice(0, 8)) {
      console.log(`       ↳ ERROR: ${f}`);
    }
    if (r.failures.length > 8) {
      console.log(`       ↳ ... and ${r.failures.length - 8} more error(s)`);
    }
  }

  console.log('──────────────────────────────────────────────────────────────────');
  console.log(`SUMMARY: ${passedCount}/${results.length} checks passed.`);
  console.log('══════════════════════════════════════════════════════════════════\n');

  if (passedCount !== results.length) {
    process.exit(1);
  }
}

runValidationSuite().catch((err) => {
  console.error('Validation suite crashed:', err);
  process.exit(1);
});
