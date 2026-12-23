import { MAHARASHTRA_INDUSTRIAL_AREAS } from '../data/maharashtraAreas';
import {
  ALL_PART_CATEGORIES,
  type ExtractedSpecProfile,
  type PartCategory,
  type SpecConflictItem,
  type SpecFieldEntry,
  type SpecFieldSource,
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

/**
 * ISO 15 / DIN 625 standard boundary dimensions for common industrial bearings.
 * Used strictly as labeled "inferred" specs when the exact series code is present
 * and explicit dimensions are missing — and to flag contradictions when explicit
 * dimensions conflict with the stated bearing code.
 */
const ISO_BEARING_ENVELOPES: Record<string, { id: number; od: number; width: number }> = {
  '6004': { id: 20, od: 42, width: 12 },
  '6005': { id: 25, od: 47, width: 12 },
  '6203': { id: 17, od: 40, width: 12 },
  '6204': { id: 20, od: 47, width: 14 },
  '6205': { id: 25, od: 52, width: 15 },
  '6206': { id: 30, od: 62, width: 16 },
  '6207': { id: 35, od: 72, width: 17 },
  '6208': { id: 40, od: 80, width: 18 },
  '6304': { id: 20, od: 52, width: 15 },
  '6305': { id: 25, od: 62, width: 17 },
  '6306': { id: 30, od: 72, width: 19 },
  '6308': { id: 40, od: 90, width: 23 },
  '22210': { id: 50, od: 90, width: 23 },
  '30206': { id: 30, od: 62, width: 17.25 },
};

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

function getSourceEnum(sourceType: 'pdf' | 'text' | 'image'): SpecFieldSource {
  if (sourceType === 'pdf') return 'pdf_parser';
  if (sourceType === 'image') return 'image_parser';
  return 'text_parser';
}

const HINGLISH_REPLACEMENTS: Array<{ rx: RegExp; english: string; label: string }> = [
  { rx: /\b(?:toot|tut)\s+gaya\b|\btuta\s+hai\b|\btut\s+gayi\b/gi, english: 'broken breakdown urgent', label: 'toot gaya -> broken (urgent)' },
  { rx: /\b(?:band\s+pad\s+gaya|band\s+hai|chal\s+nahi\s+raha)\b/gi, english: 'stopped breakdown urgent', label: 'band / chal nahi raha -> breakdown' },
  { rx: /\b(?:jaam|jam\s+ho\s+gaya|stuck\s+ho\s+gaya)\b/gi, english: 'seized jammed urgent', label: 'jaam -> seized' },
  { rx: /\b(?:phat\s+gaya|leak\s+ho\s+raha|kat\s+gaya|ghis\s+gaya)\b/gi, english: 'damaged worn leaking urgent', label: 'phat/ghis gaya -> damaged/worn' },
  { rx: /\b(?:awaaz|awaz|sound)\s+(?:kar\s+raha|aa\s+rahi)\b/gi, english: 'noise vibration fault', label: 'awaaz -> vibration/wear' },
  { rx: /\b(?:turant|jaldi|abhi|foran)\s+chahiye\b/gi, english: 'urgently required asap', label: 'turant chahiye -> urgent' },
  { rx: /\b(?:peetal|pital)\b/gi, english: 'bronze brass guide bush', label: 'peetal -> bronze' },
  { rx: /\b(?:loha|cast\s*iron)\b/gi, english: 'cast iron body', label: 'loha -> cast iron' },
  { rx: /\b(?:rabar|rubber)\b/gi, english: 'rubber EPDM', label: 'rubber/rabar -> elastomer' },
  { rx: /\b(?:dhuri|danda)\b/gi, english: 'operating shaft spindle', label: 'dhuri -> shaft' },
  { rx: /\b(?:pankha)\b/gi, english: 'impeller fan', label: 'pankha -> impeller' },
  { rx: /\b(?:ba[ie]ring)\b/gi, english: 'bearing', label: 'bairing -> bearing' },
  { rx: /\b(?:motar)\b/gi, english: 'motor', label: 'motar -> motor' },
  { rx: /\b(?:dedh|1\.5|1-1\/2)\s*inch\b/gi, english: '1.5" 38mm DN40 Guide', label: '1.5 inch -> 1.5" (38mm)' },
  { rx: /\b2\s*inch\b/gi, english: '2" 50mm DN50 Guide', label: '2 inch -> 2" (50mm)' },
  { rx: /\b200\s*mm\b/gi, english: '200mm DN200', label: '200mm -> DN200' },
  { rx: /\b150\s*mm\b/gi, english: '150mm DN150', label: '150mm -> DN150' },
  { rx: /\b(?:ka|ki|ke|aur|mein|se|hai|chahiye|lagta|wala|wali)\b/gi, english: ' ', label: 'Hinglish connector' },
];

export function normalizeHinglishMaintenanceText(raw: string): {
  normalizedText: string;
  detectedHinglishTerms: string[];
  normalizedHints: string[];
  isHinglish: boolean;
} {
  let working = raw;
  const detectedHinglishTerms: string[] = [];
  const normalizedHints: string[] = [];

  for (const rule of HINGLISH_REPLACEMENTS) {
    const match = working.match(rule.rx);
    if (match && match.length > 0) {
      detectedHinglishTerms.push(match[0]);
      if (rule.label !== 'Hinglish connector') {
        normalizedHints.push(rule.label);
      }
      working = working.replace(rule.rx, ` ${rule.english} `);
    }
  }

  const normalizedText = working.replace(/\s+/g, ' ').trim();
  const isHinglish = normalizedHints.length > 0 || /\b(?:toot|gaya|chahiye|peetal|dhuri|turant|awaaz)\b/i.test(raw);
  return {
    normalizedText,
    detectedHinglishTerms: Array.from(new Set(detectedHinglishTerms)),
    normalizedHints: Array.from(new Set(normalizedHints)),
    isHinglish,
  };
}

/**
 * Free local deterministic technical specification extractor for maintenance notes,
 * part numbers, PDF text extracts, and OCR/image notes (with Hinglish shop-floor support).
 * Distinguishes: explicit, inferred (labeled engineering rule), missing, and conflicting specs.
 * Never silently fabricates unknown values.
 */
export function extractSpecsDeterministically(
  rawText: string,
  sourceType: 'pdf' | 'text' | 'image'
): ExtractedSpecProfile {
  const hinglish = normalizeHinglishMaintenanceText(rawText);
  const cleaned = (hinglish.isHinglish ? hinglish.normalizedText : rawText).replace(/\s+/g, ' ').trim();
  const upper = cleaned.toUpperCase();
  const baseIntent = parseQueryDeterministically(cleaned);
  const defaultSource = getSourceEnum(sourceType);
  const specEntries: SpecFieldEntry[] = [];
  const conflicts: SpecConflictItem[] = [];
  const warnings: string[] = [];
  if (hinglish.isHinglish && hinglish.normalizedHints.length > 0) {
    warnings.push(`Shop-floor Hinglish parsed: ${hinglish.normalizedHints.join(', ')}.`);
  }

  // 1. Manufacturer detection
  let manufacturer: string | null = null;
  for (const brand of KNOWN_MANUFACTURERS) {
    const escaped = brand.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    if (new RegExp(`\\b${escaped}\\b`, 'i').test(upper)) {
      manufacturer = brand === 'REXROTH' ? 'Bosch Rexroth' : brand;
      break;
    }
  }

  // 2. Explicit dimensions extraction
  let innerDiameterMm = baseIntent.detectedDimensionsMm?.id;
  let outerDiameterMm = baseIntent.detectedDimensionsMm?.od;
  let widthMm = baseIntent.detectedDimensionsMm?.width;
  let lengthMm: number | undefined;

  if (innerDiameterMm === undefined) {
    innerDiameterMm = extractNumericField(cleaned, [
      /(?:inner\s*diameter|bore\s*diameter|bore|i\.?d\.?|shaft\s*dia(?:meter)?|\bd)\s*[:=]?\s*(\d+(?:\.\d+)?)\s*mm/i,
    ]);
  }
  if (outerDiameterMm === undefined) {
    outerDiameterMm = extractNumericField(cleaned, [
      /(?:outer\s*diameter|outside\s*diameter|o\.?d\.?|\bD)\s*[:=]?\s*(\d+(?:\.\d+)?)\s*mm/i,
    ]);
  }
  if (widthMm === undefined) {
    widthMm = extractNumericField(cleaned, [
      /(?:width|thickness|height|\bB)\s*[:=]?\s*(\d+(?:\.\d+)?)\s*mm/i,
    ]);
  }
  lengthMm = extractNumericField(cleaned, [
    /(?:length|stroke|pitch\s*length|overall\s*length|\bL)\s*[:=]?\s*(\d+(?:\.\d+)?)\s*mm/i,
  ]);

  const explicitId = innerDiameterMm;
  const explicitOd = outerDiameterMm;
  const explicitWidth = widthMm;

  // 3. Check ISO bearing envelope inference & contradiction detection
  const baseBearingCode = baseIntent.detectedMpnOrSku?.match(/\b(6004|6005|6203|6204|6205|6206|6207|6208|6304|6305|6306|6308|22210|30206)\b/)?.[1];
  const isoEnv = baseBearingCode ? ISO_BEARING_ENVELOPES[baseBearingCode] : undefined;

  let idStatus: SpecFieldEntry['status'] = explicitId !== undefined ? 'explicit' : 'missing';
  let odStatus: SpecFieldEntry['status'] = explicitOd !== undefined ? 'explicit' : 'missing';
  let wStatus: SpecFieldEntry['status'] = explicitWidth !== undefined ? 'explicit' : 'missing';
  let idSource: SpecFieldSource = defaultSource;
  let odSource: SpecFieldSource = defaultSource;
  let wSource: SpecFieldSource = defaultSource;

  if (isoEnv && baseBearingCode) {
    if (explicitId === undefined) {
      innerDiameterMm = isoEnv.id;
      idStatus = 'inferred';
      idSource = 'engineering_rule';
    } else if (Math.abs(explicitId - isoEnv.id) > 0.1) {
      idStatus = 'conflicting';
      conflicts.push({
        field: 'innerDiameterMm',
        label: 'Inner Diameter / Bore',
        values: [`${explicitId} mm (input)`, `${isoEnv.id} mm (ISO ${baseBearingCode})`],
        reason: `Explicit bore ${explicitId} mm disagrees with standard ISO ${baseBearingCode} bore (${isoEnv.id} mm).`,
      });
    }

    if (explicitOd === undefined) {
      outerDiameterMm = isoEnv.od;
      odStatus = 'inferred';
      odSource = 'engineering_rule';
    } else if (Math.abs(explicitOd - isoEnv.od) > 0.1) {
      odStatus = 'conflicting';
      conflicts.push({
        field: 'outerDiameterMm',
        label: 'Outer Diameter',
        values: [`${explicitOd} mm (input)`, `${isoEnv.od} mm (ISO ${baseBearingCode})`],
        reason: `Explicit OD ${explicitOd} mm disagrees with standard ISO ${baseBearingCode} OD (${isoEnv.od} mm).`,
      });
    }

    if (explicitWidth === undefined) {
      widthMm = isoEnv.width;
      wStatus = 'inferred';
      wSource = 'engineering_rule';
    } else if (Math.abs(explicitWidth - isoEnv.width) > 0.3) {
      wStatus = 'conflicting';
      conflicts.push({
        field: 'widthMm',
        label: 'Width',
        values: [`${explicitWidth} mm (input)`, `${isoEnv.width} mm (ISO ${baseBearingCode})`],
        reason: `Explicit width ${explicitWidth} mm disagrees with standard ISO ${baseBearingCode} width (${isoEnv.width} mm).`,
      });
    }
  }

  const dimensionsMm =
    innerDiameterMm || outerDiameterMm || widthMm || lengthMm
      ? {
          ...(innerDiameterMm ? { innerDiameterMm } : {}),
          ...(outerDiameterMm ? { outerDiameterMm } : {}),
          ...(widthMm ? { widthMm } : {}),
          ...(lengthMm ? { lengthMm } : {}),
        }
      : null;

  // 4. Rich technical attributes from datasheet/notes
  const specs: Record<string, string> = { ...baseIntent.detectedSpecs };
  if (innerDiameterMm) specs.innerDiameterMm = `${innerDiameterMm} mm`;
  if (outerDiameterMm) specs.outerDiameterMm = `${outerDiameterMm} mm`;
  if (widthMm) specs.widthMm = `${widthMm} mm`;
  if (lengthMm) specs.lengthMm = `${lengthMm} mm`;

  const rpmMatch = cleaned.match(/(\d{3,5})\s*rpm\b/i);
  if (rpmMatch) specs.speedRpm = `${rpmMatch[1]} RPM`;

  const ratioMatch = cleaned.match(/\b(?:ratio|i\s*=)\s*[:=]?\s*(\d+(?:\.\d+)?\s*:\s*1|\d+)\b/i);
  if (ratioMatch) {
    specs.ratio = ratioMatch[1].includes(':')
      ? ratioMatch[1].replace(/\s+/g, '')
      : `${ratioMatch[1]}:1`;
  }

  const micronMatch = cleaned.match(/(\d+(?:\.\d+)?)\s*(?:micron|µm|um)\b/i);
  if (micronMatch) specs.filtrationMicron = `${micronMatch[1]} micron`;

  const currentMatch = cleaned.match(/(\d+(?:\.\d+)?)\s*(?:amp|amps|a)\b/i);
  if (currentMatch && Number(currentMatch[1]) <= 2000) {
    specs.currentRating = `${currentMatch[1]} A`;
  }

  const ipMatch = cleaned.match(/\b(IP\s?\d{2})\b/i);
  if (ipMatch) specs.ingressProtection = ipMatch[1].replace(/\s+/g, '').toUpperCase();

  const frameMatch = cleaned.match(/\b(IEC\s?\d{2,3}[A-Z]?|frame\s*\d{2,3}[A-Z]?)\b/i);
  if (frameMatch) specs.frameSize = frameMatch[1].toUpperCase();

  const threadMatch = cleaned.match(/\b(M\d{1,2}\s*[x×]\s*\d{1,3}|BSP\s*\d\/\d["']?|NPT\s*\d\/\d["']?|G\d\/\d)\b/i);
  if (threadMatch) specs.threadOrPort = threadMatch[1].toUpperCase();

  const dnMatch = cleaned.match(/\b(DN\s?\d{2,4})\b/i);
  if (dnMatch) specs.nominalSize = dnMatch[1].replace(/\s+/g, '').toUpperCase();

  const tempMatch = cleaned.match(/(-?\d+\s*(?:to|–|-)\s*\+?\d+\s*°?\s*C)/i);
  if (tempMatch) specs.temperatureRange = tempMatch[1];

  const loadMatch = cleaned.match(/\b(C\s*=\s*\d+(?:\.\d+)?\s*kN|\d+(?:\.\d+)?\s*kN)\b/i);
  if (loadMatch) specs.dynamicLoadRating = loadMatch[1].replace(/\s+/g, ' ');

  const mountMatch = cleaned.match(/\b(CETOP[-\s]?3|NG6|NG10|B3|B5|B35|wafer|lugged|flanged|DIN\s*rail|pillow\s*block)\b/i);
  if (mountMatch) specs.mountingType = mountMatch[1].toUpperCase();

  const tolMatch = cleaned.match(/\b(P[0-6]|ABEC[-\s]?[1-9]|ISO\s*492|IT\d{1,2})\b/i);
  if (tolMatch) specs.tolerance = tolMatch[1].toUpperCase();

  // 5. Internal contradiction checks (seal, voltage, clearance)
  const has2rs = /(?:\b|[-_\d])2rs[h]?\b|\brubber\s*seal\b/i.test(cleaned);
  const hasZz = /(?:\b|[-_\d])(?:zz|2z)\b|\bmetal\s*shield|\bshielded\b/i.test(cleaned);
  if (has2rs && hasZz) {
    conflicts.push({
      field: 'sealType',
      label: 'Seal / Shield Type',
      values: ['2RS (Rubber Seal)', 'ZZ (Metal Shield)'],
      reason: 'Both rubber contact seal (2RS) and metal shield (ZZ) appear in the input — verify housing contamination conditions.',
    });
  }

  const voltMatches = Array.from(new Set((cleaned.match(/\b(12v|24v|110v|220v|230v|415v|440v)\b/gi) || []).map((v) => v.toUpperCase())));
  if (voltMatches.length > 1) {
    conflicts.push({
      field: 'voltage',
      label: 'Voltage Rating',
      values: voltMatches,
      reason: `Multiple voltage values (${voltMatches.join(', ')}) detected — confirm coil vs supply voltage before sourcing.`,
    });
  }

  const hasC3 = /\bc3\b/i.test(cleaned);
  const hasCn = /\bcn\b|normal\s*clearance/i.test(cleaned);
  if (hasC3 && hasCn) {
    conflicts.push({
      field: 'clearance',
      label: 'Radial Clearance',
      values: ['C3', 'CN'],
      reason: 'Both C3 and CN radial clearance appear in the input — verify thermal expansion allowance.',
    });
  }

  // 6. Populate structured specEntries
  const pushEntry = (
    field: string,
    label: string,
    value: string | null,
    status: SpecFieldEntry['status'],
    source: SpecFieldSource,
    confidence: number,
    note?: string
  ) => {
    specEntries.push({ field, label, value, status, source, confidence, ...(note ? { note } : {}) });
  };

  pushEntry('category', 'Component Category', baseIntent.detectedCategory, baseIntent.detectedCategory ? 'explicit' : 'missing', defaultSource, baseIntent.detectedCategory ? 0.9 : 0);
  pushEntry('manufacturer', 'Manufacturer', manufacturer, manufacturer ? 'explicit' : 'missing', defaultSource, manufacturer ? 0.95 : 0);
  pushEntry('mpn', 'Part Number (MPN)', baseIntent.detectedMpnOrSku, baseIntent.detectedMpnOrSku ? 'explicit' : 'missing', defaultSource, baseIntent.detectedMpnOrSku ? 0.96 : 0);
  pushEntry(
    'innerDiameterMm',
    'Inner Diameter / Bore',
    innerDiameterMm ? `${innerDiameterMm} mm` : null,
    idStatus,
    idSource,
    idStatus === 'explicit' ? 0.96 : idStatus === 'inferred' ? 0.92 : idStatus === 'conflicting' ? 0.3 : 0,
    idStatus === 'inferred' ? `Inferred from ISO ${baseBearingCode} standard envelope` : undefined
  );
  pushEntry(
    'outerDiameterMm',
    'Outer Diameter',
    outerDiameterMm ? `${outerDiameterMm} mm` : null,
    odStatus,
    odSource,
    odStatus === 'explicit' ? 0.96 : odStatus === 'inferred' ? 0.92 : odStatus === 'conflicting' ? 0.3 : 0,
    odStatus === 'inferred' ? `Inferred from ISO ${baseBearingCode} standard envelope` : undefined
  );
  pushEntry(
    'widthMm',
    'Width / Thickness',
    widthMm ? `${widthMm} mm` : null,
    wStatus,
    wSource,
    wStatus === 'explicit' ? 0.95 : wStatus === 'inferred' ? 0.92 : wStatus === 'conflicting' ? 0.3 : 0,
    wStatus === 'inferred' ? `Inferred from ISO ${baseBearingCode} standard envelope` : undefined
  );

  const extraFieldLabels: Array<[string, string]> = [
    ['sealType', 'Seal / Shield Type'],
    ['clearance', 'Radial Clearance'],
    ['powerKw', 'Power Rating'],
    ['voltage', 'Voltage'],
    ['pressureBar', 'Pressure Rating'],
    ['nominalSize', 'Nominal Size (DN)'],
    ['ratio', 'Gear Ratio'],
    ['speedRpm', 'Operating Speed'],
    ['material', 'Material'],
    ['tolerance', 'Tolerance Class'],
    ['dynamicLoadRating', 'Dynamic Load Rating'],
    ['temperatureRange', 'Operating Temperature'],
    ['mountingType', 'Mounting Interface'],
    ['frameSize', 'Frame Size'],
    ['ingressProtection', 'Ingress Protection'],
    ['threadOrPort', 'Thread / Port'],
    ['filtrationMicron', 'Filtration Rating'],
    ['currentRating', 'Current Rating'],
  ];

  for (const [key, label] of extraFieldLabels) {
    const val = specs[key];
    const hasConflict = conflicts.some((c) => c.field === key);
    if (val || hasConflict) {
      pushEntry(
        key,
        label,
        val ?? null,
        hasConflict ? 'conflicting' : 'explicit',
        defaultSource,
        hasConflict ? 0.3 : 0.92
      );
    }
  }

  // 7. Missing critical specs checklist per category
  const missingCriticalSpecs: string[] = [];
  if (baseIntent.detectedCategory === 'Bearings') {
    if (!specs.sealType) {
      missingCriticalSpecs.push('Seal / shield configuration (2RS rubber vs ZZ steel vs open)');
      pushEntry('sealType', 'Seal / Shield Type', null, 'missing', defaultSource, 0, 'Verify dust/washdown exposure before ordering');
    }
    if (!specs.clearance) {
      missingCriticalSpecs.push('Radial internal clearance (CN vs C3)');
      pushEntry('clearance', 'Radial Clearance', null, 'missing', defaultSource, 0, 'C3 recommended for elevated thermal expansion');
    }
  } else if (baseIntent.detectedCategory === 'Motors') {
    if (!specs.powerKw) missingCriticalSpecs.push('Motor power rating (kW)');
    if (!specs.voltage) missingCriticalSpecs.push('Supply voltage (e.g., 415V 3-phase)');
    if (!specs.frameSize) missingCriticalSpecs.push('IEC frame size / mounting (B3 / B5 / B35)');
  } else if (baseIntent.detectedCategory === 'Hydraulic Components' || baseIntent.detectedCategory === 'Electrical Components') {
    if (!specs.voltage) missingCriticalSpecs.push('Coil / supply voltage (e.g., 24V DC / 230V AC)');
    if (!specs.pressureBar && baseIntent.detectedCategory === 'Hydraulic Components') {
      missingCriticalSpecs.push('Maximum operating pressure (bar)');
    }
  } else if (baseIntent.detectedCategory === 'Industrial Valves' || baseIntent.detectedCategory === 'Ash Handling Spares') {
    if (!specs.nominalSize) missingCriticalSpecs.push('Nominal size (DN / NB)');
    if (!specs.pressureBar) missingCriticalSpecs.push('Pressure class / rating (bar / PN)');
    if (!specs.material) missingCriticalSpecs.push('Body / seal material (e.g., EPDM, SS316, Cr27)');
  } else if (baseIntent.detectedCategory === 'Gearboxes') {
    if (!specs.ratio) missingCriticalSpecs.push('Reduction ratio (e.g., 20:1)');
    if (!specs.powerKw) missingCriticalSpecs.push('Input power rating (kW)');
  }

  // 8. Alternative MPNs / cross references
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

  // 9. Location check
  let detectedLocation = baseIntent.detectedLocation?.label ?? null;
  if (!detectedLocation) {
    const foundArea = MAHARASHTRA_INDUSTRIAL_AREAS.find(
      (a) =>
        cleaned.toLowerCase().includes(a.city.toLowerCase()) ||
        cleaned.toLowerCase().includes(a.district.toLowerCase())
    );
    if (foundArea) detectedLocation = `${foundArea.name} (${foundArea.district})`;
  }

  // 10. Synthesize clean matching query from extracted fields
  const queryBits: string[] = [];
  if (baseIntent.detectedMpnOrSku) queryBits.push(baseIntent.detectedMpnOrSku);
  if (innerDiameterMm && outerDiameterMm && widthMm) {
    queryBits.push(`${innerDiameterMm}x${outerDiameterMm}x${widthMm}`);
  }
  if (manufacturer) queryBits.push(manufacturer);
  if (baseIntent.detectedCategory) queryBits.push(baseIntent.detectedCategory);
  if (specs.sealType && !conflicts.some((c) => c.field === 'sealType')) queryBits.push(specs.sealType);
  if (specs.clearance && !conflicts.some((c) => c.field === 'clearance')) queryBits.push(specs.clearance);
  if (specs.powerKw) queryBits.push(specs.powerKw);
  if (specs.voltage && !conflicts.some((c) => c.field === 'voltage')) queryBits.push(specs.voltage);
  if (specs.pressureBar) queryBits.push(specs.pressureBar);
  if (specs.nominalSize) queryBits.push(specs.nominalSize);
  if (specs.ratio) queryBits.push(`ratio ${specs.ratio}`);
  if (specs.material) queryBits.push(specs.material);
  if (detectedLocation) queryBits.push(detectedLocation.split('(')[0].trim());

  const synthesizedQuery =
    queryBits.length > 0 ? queryBits.join(' ') : cleaned.slice(0, 120);

  if (!baseIntent.detectedMpnOrSku && !dimensionsMm) {
    warnings.push('No explicit MPN or 3D mm dimensions detected — verify datasheet drawing before ordering.');
  }
  for (const m of missingCriticalSpecs) {
    warnings.push(`Missing critical specification: ${m}.`);
  }
  for (const c of conflicts) {
    warnings.push(`Conflict detected (${c.label}): ${c.reason}`);
  }

  const explicitCount = specEntries.filter((e) => e.status === 'explicit').length;
  const inferredCount = specEntries.filter((e) => e.status === 'inferred').length;
  const extractionConfidence = Math.max(
    0.15,
    Math.min(
      0.98,
      Number(
        (
          0.35 +
          explicitCount * 0.1 +
          inferredCount * 0.05 -
          conflicts.length * 0.18 -
          missingCriticalSpecs.length * 0.06
        ).toFixed(2)
      )
    )
  );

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
    summary: `Extracted ${explicitCount} explicit, ${inferredCount} inferred, ${missingCriticalSpecs.length} missing critical, and ${conflicts.length} conflicting spec(s) via local zero-cost engineering parser.`,
    warnings,
    extractionMethod:
      sourceType === 'pdf'
        ? 'local-pdf-deterministic'
        : sourceType === 'image'
          ? 'local-image-deterministic'
          : 'local-text-deterministic',
    rawExcerpt: cleaned.slice(0, 420),
    synthesizedQuery,
    specEntries,
    conflicts,
    missingCriticalSpecs,
    extractionConfidence,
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
