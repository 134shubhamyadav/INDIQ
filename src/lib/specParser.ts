import { MAHARASHTRA_INDUSTRIAL_AREAS } from '../data/maharashtraAreas';
import {
  ALL_PART_CATEGORIES,
  type ExtractedSpecProfile,
  type PartCategory,
} from '../types/indiq';
import { parseQueryDeterministically } from './matchingEngine';

const KNOWN_MANUFACTURERS = [
  'SKF',
  'FAG',
  'NSK',
  'NTN',
  'TIMKEN',
  'INA',
  'NBC',
  'SIEMENS',
  'ABB',
  'CROMPTON',
  'KIRLOSKAR',
  'BHARAT BIJLEE',
  'BONFIGLIOLI',
  'ELECON',
  'SEW',
  'NORD',
  'BOSCH REXROTH',
  'REXROTH',
  'YUKEN',
  'PARKER',
  'EATON',
  'VICKERS',
  'FESTO',
  'SMC',
  'JANATICS',
  'SCHNEIDER',
  'L&T',
  'OMRON',
  'IFM',
  'SICK',
  'AUTONICS',
  'PEPPERL+FUCHS',
  'GRUNDFOS',
  'KSB',
  'ROTO',
  'HYDAC',
  'DONALDSON',
  'FENNER',
  'GATES',
  'OPTIBELT',
  'UNBRAKO',
  'HIWIN',
  'THK',
  'LOVEJOY',
  'ATLAS COPCO',
  'ELGI',
  'AUDCO',
  'L&T VALVES',
  'FORBES MARSHALL',
  'SPIRAX SARCO',
];

function extractNumericField(text: string, patterns: RegExp[]): number | undefined {
  for (const rx of patterns) {
    const m = text.match(rx);
    if (m && m[1]) {
      const val = parseFloat(m[1]);
      if (!Number.isNaN(val) && val > 0 && val < 100000) {
        return val;
      }
    }
  }
  return undefined;
}

/**
 * 100% free local deterministic technical specification extractor for messy
 * maintenance notes and extracted PDF datasheet text. Never invents attributes
 * that are not explicitly present in the source text.
 */
export function extractSpecsDeterministically(
  rawText: string,
  sourceType: 'pdf' | 'text'
): ExtractedSpecProfile {
  const cleaned = rawText.replace(/\s+/g, ' ').trim();
  const upper = cleaned.toUpperCase();
  const baseIntent = parseQueryDeterministically(cleaned);

  // 1. Manufacturer detection
  let manufacturer: string | null = null;
  for (const brand of KNOWN_MANUFACTURERS) {
    const escaped = brand.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    if (new RegExp(`\\b${escaped}\\b`, 'i').test(upper)) {
      manufacturer = brand === 'REXROTH' ? 'Bosch Rexroth' : brand;
      break;
    }
  }

  // 2. Dimensions extraction (either 25x52x15 shorthand OR labeled ID/OD/Width from datasheets)
  let innerDiameterMm = baseIntent.detectedDimensionsMm?.id;
  let outerDiameterMm = baseIntent.detectedDimensionsMm?.od;
  let widthMm = baseIntent.detectedDimensionsMm?.width;
  let lengthMm: number | undefined;

  if (innerDiameterMm === undefined) {
    innerDiameterMm = extractNumericField(cleaned, [
      /(?:inner\s*diameter|bore\s*diameter|bore|i\.?d\.?|shaft\s*dia(?:meter)?|d)\s*[:=]?\s*(\d+(?:\.\d+)?)\s*mm/i,
    ]);
  }
  if (outerDiameterMm === undefined) {
    outerDiameterMm = extractNumericField(cleaned, [
      /(?:outer\s*diameter|outside\s*diameter|o\.?d\.?|D)\s*[:=]?\s*(\d+(?:\.\d+)?)\s*mm/i,
    ]);
  }
  if (widthMm === undefined) {
    widthMm = extractNumericField(cleaned, [
      /(?:width|thickness|height|B)\s*[:=]?\s*(\d+(?:\.\d+)?)\s*mm/i,
    ]);
  }
  lengthMm = extractNumericField(cleaned, [
    /(?:length|stroke|pitch\s*length|overall\s*length|L)\s*[:=]?\s*(\d+(?:\.\d+)?)\s*mm/i,
  ]);

  const dimensionsMm =
    innerDiameterMm || outerDiameterMm || widthMm || lengthMm
      ? {
          ...(innerDiameterMm ? { innerDiameterMm } : {}),
          ...(outerDiameterMm ? { outerDiameterMm } : {}),
          ...(widthMm ? { widthMm } : {}),
          ...(lengthMm ? { lengthMm } : {}),
        }
      : null;

  // 3. Rich technical attributes from datasheet/notes
  const specs: Record<string, string> = { ...baseIntent.detectedSpecs };
  if (innerDiameterMm) specs.innerDiameterMm = `${innerDiameterMm} mm`;
  if (outerDiameterMm) specs.outerDiameterMm = `${outerDiameterMm} mm`;
  if (widthMm) specs.widthMm = `${widthMm} mm`;
  if (lengthMm) specs.lengthMm = `${lengthMm} mm`;

  const rpmMatch = cleaned.match(/(\d{3,5})\s*rpm\b/i);
  if (rpmMatch) specs.speedRpm = `${rpmMatch[1]} RPM`;

  const ratioMatch = cleaned.match(/\b(?:ratio|i\s*=)\s*[:=]?\s*(\d+(?:\.\d+)?\s*:\s*1|\d+)\b/i);
  if (ratioMatch) specs.ratio = ratioMatch[1].includes(':') ? ratioMatch[1].replace(/\s+/g, '') : `${ratioMatch[1]}:1`;

  const micronMatch = cleaned.match(/(\d+(?:\.\d+)?)\s*(?:micron|µm|um)\b/i);
  if (micronMatch) specs.filtrationMicron = `${micronMatch[1]} micron`;

  const currentMatch = cleaned.match(/(\d+(?:\.\d+)?)\s*(?:amp|amps|a)\b/i);
  if (currentMatch && Number(currentMatch[1]) <= 2000) specs.currentRating = `${currentMatch[1]} A`;

  const ipMatch = cleaned.match(/\b(IP\s?\d{2})\b/i);
  if (ipMatch) specs.ingressProtection = ipMatch[1].replace(/\s+/g, '').toUpperCase();

  const frameMatch = cleaned.match(/\b(IEC\s?\d{2,3}[A-Z]?|frame\s*\d{2,3}[A-Z]?)\b/i);
  if (frameMatch) specs.frameSize = frameMatch[1].toUpperCase();

  const threadMatch = cleaned.match(/\b(M\d{1,2}\s*[x×]\s*\d{1,3}|BSP\s*\d\/\d["']?|NPT\s*\d\/\d["']?|G\d\/\d)\b/i);
  if (threadMatch) specs.threadOrPort = threadMatch[1].toUpperCase();

  const tempMatch = cleaned.match(/(-?\d+\s*(?:to|–|-)\s*\+?\d+\s*°?\s*C)/i);
  if (tempMatch) specs.temperatureRange = tempMatch[1];

  // 4. Alternative MPNs / cross references
  const altMpns: string[] = [];
  const allCodeMatches = cleaned.match(
    /\b(6[023]\d{2}(?:-[A-Z0-9/]+)?|222\d{2}\s?[A-Z]*|302\d{2}|NU\s?207|UCP\s?205|4WE\d+[A-Z0-9/]*|DSG-01[A-Z0-9-]*|NMRV\s?0?\d{2}|LC1D\d+[A-Z0-9]*|HGH\d{2}CA|SFU\d{4}|SPB[-\s]?\d{4}|L100|L110|CR\s?5-10|PV2R1)\b/gi
  );
  if (allCodeMatches) {
    const uniq = Array.from(new Set(allCodeMatches.map((c) => c.toUpperCase())));
    for (const code of uniq) {
      if (code !== baseIntent.detectedMpnOrSku) altMpns.push(code);
    }
  }

  // 5. Location check
  let detectedLocation = baseIntent.detectedLocation?.label ?? null;
  if (!detectedLocation) {
    const foundArea = MAHARASHTRA_INDUSTRIAL_AREAS.find(
      (a) =>
        cleaned.toLowerCase().includes(a.city.toLowerCase()) ||
        cleaned.toLowerCase().includes(a.district.toLowerCase())
    );
    if (foundArea) detectedLocation = `${foundArea.name} (${foundArea.district})`;
  }

  // 6. Synthesize clean matching query from extracted fields
  const queryBits: string[] = [];
  if (baseIntent.detectedMpnOrSku) queryBits.push(baseIntent.detectedMpnOrSku);
  if (innerDiameterMm && outerDiameterMm && widthMm) {
    queryBits.push(`${innerDiameterMm}x${outerDiameterMm}x${widthMm}`);
  }
  if (manufacturer) queryBits.push(manufacturer);
  if (baseIntent.detectedCategory) queryBits.push(baseIntent.detectedCategory);
  if (specs.sealType) queryBits.push(specs.sealType);
  if (specs.clearance) queryBits.push(specs.clearance);
  if (specs.powerKw) queryBits.push(specs.powerKw);
  if (specs.voltage) queryBits.push(specs.voltage);
  if (specs.material) queryBits.push(specs.material);
  if (detectedLocation) queryBits.push(detectedLocation.split('(')[0].trim());

  const synthesizedQuery =
    queryBits.length > 0 ? queryBits.join(' ') : cleaned.slice(0, 120);

  const warnings: string[] = [];
  if (!baseIntent.detectedMpnOrSku && !dimensionsMm) {
    warnings.push('No explicit MPN or 3D mm dimensions detected — verify datasheet drawing before ordering.');
  }
  if (baseIntent.detectedCategory === 'Bearings' && !specs.sealType) {
    warnings.push('Seal configuration (2RS rubber vs ZZ steel shield vs open) not found in input.');
  }

  const partName =
    baseIntent.detectedMpnOrSku && baseIntent.detectedCategory
      ? `${manufacturer ? `${manufacturer} ` : ''}${baseIntent.detectedMpnOrSku} (${baseIntent.detectedCategory})`
      : baseIntent.detectedCategory
        ? `${manufacturer ? `${manufacturer} ` : ''}${baseIntent.detectedCategory} Component`
        : null;

  return {
    partName,
    category: baseIntent.detectedCategory,
    manufacturer,
    mpn: baseIntent.detectedMpnOrSku,
    altMpns: altMpns.slice(0, 5),
    dimensionsMm,
    specs,
    detectedLocation,
    detectedUrgency: baseIntent.detectedUrgency,
    summary: `Extracted ${Object.keys(specs).length} technical attribute(s) via local zero-cost engineering parser.`,
    warnings,
    extractionMethod:
      sourceType === 'pdf' ? 'local-pdf-deterministic' : 'local-text-deterministic',
    rawExcerpt: cleaned.slice(0, 420),
    synthesizedQuery,
  };
}

export function normalizeCategoryValue(raw?: string | null): PartCategory | null {
  if (!raw) return null;
  const exact = ALL_PART_CATEGORIES.find(
    (c) => c.toLowerCase() === raw.trim().toLowerCase()
  );
  if (exact) return exact;
  const partial = ALL_PART_CATEGORIES.find((c) =>
    c.toLowerCase().includes(raw.trim().toLowerCase())
  );
  return partial ?? null;
}
