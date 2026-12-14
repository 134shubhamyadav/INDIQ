import { INITIAL_CATALOG_PARTS } from '../data/catalogParts';
import { INITIAL_DEMO_INVENTORY, INITIAL_DEMO_SUPPLIERS } from '../data/demoSuppliersAndInventory';
import { haversineDistanceKm, MAHARASHTRA_INDUSTRIAL_AREAS } from '../data/maharashtraAreas';
import type {
  CatalogPart,
  CompatibilityConfidence,
  InventoryRecord,
  InventoryStatus,
  MatchBreakdownItem,
  NearbySupplierOffer,
  ParsedSearchIntent,
  PartCategory,
  PartMatchResult,
  PlantDepartment,
  StockFreshnessState,
  SupplierProfile,
} from '../types/indiq';

const SYNONYM_MAP: Record<string, string[]> = {
  dgbb: ['deep groove ball bearing', 'ball bearing'],
  bearing: ['bearings', 'ball bearing', 'roller bearing', 'pillow block'],
  nrv: ['non-return', 'check valve'],
  vfd: ['variable frequency drive', 'ac drive', 'inverter'],
  smps: ['power supply', '24v dc'],
  frl: ['filter regulator lubricator', 'air preparation'],
  hyd: ['hydraulic'],
  pnm: ['pneumatic'],
  seal: ['oil seal', 'mechanical seal', 'viton', 'seal kit'],
  motor: ['induction motor', 'tefc', 'servo motor', 'brake motor'],
  gearbox: ['reducer', 'nmrv', 'helical', 'planetary', 'worm'],
  pump: ['gear pump', 'vane pump', 'centrifugal', 'aodd', 'coolant pump'],
  bolt: ['fastener', 'socket head cap screw', 'hex bolt', 'stud'],
  screw: ['socket head cap screw', 'din 912', 'allen'],
  sensor: ['proximity', 'pt100', 'rtd', 'encoder', 'transmitter', 'photoelectric'],
  coupling: ['jaw coupling', 'spider', 'tyre coupling', 'gear coupling'],
  ahp: ['ash handling', 'dome valve', 'inflatable seal', 'knife gate', 'slurry', 'airlock', 'basalt'],
  ash: ['ash handling', 'dome valve', 'slurry impeller', 'basalt elbow', 'scraper chain'],
  valve: ['dome valve', 'knife gate', 'gate valve', 'butterfly valve', 'globe valve', 'check valve', 'pulse valve'],
  boiler: ['steam trap', 'safety relief', 'sight glass', 'pulse-jet', 'baghouse'],
};

const LOCATION_ALIASES: Array<{ keywords: string[]; label: string; lat: number; lng: number }> = [
  // Specific sub-corridors checked BEFORE broad district names so "Nagdevi Mumbai" matches South Mumbai precisely
  { keywords: ['lohar chawl', 'kalbadevi'], label: 'Lohar Chawl & Kalbadevi (South Mumbai)', lat: 18.9475, lng: 72.8331 },
  { keywords: ['nagdevi', 'masjid bunder', 'south mumbai'], label: 'Nagdevi Street Industrial Hub (South Mumbai)', lat: 18.9522, lng: 72.8364 },
  { keywords: ['mazgaon', 'byculla', 'dockyard'], label: 'Mazgaon & Byculla Heavy Engg Belt (Mumbai)', lat: 18.969, lng: 72.8428 },
  { keywords: ['lower parel', 'worli', 'sewri'], label: 'Lower Parel & Sewri Industrial Estates (Mumbai)', lat: 18.9977, lng: 72.8376 },
  { keywords: ['saki naka', 'sakinaka', 'kurla', 'ghatkopar'], label: 'Saki Naka & Kurla Corridor (Mumbai)', lat: 19.0968, lng: 72.8884 },
  { keywords: ['andheri', 'marol', 'seepz'], label: 'Andheri MIDC, Marol & SEEPZ (Mumbai)', lat: 19.1243, lng: 72.8742 },
  { keywords: ['vikhroli', 'kanjurmarg', 'bhandup'], label: 'Vikhroli & Bhandup LBS Belt (Mumbai)', lat: 19.1465, lng: 72.9378 },
  { keywords: ['goregaon', 'malad'], label: 'Goregaon & Malad Industrial Estates (Mumbai)', lat: 19.1765, lng: 72.8492 },
  { keywords: ['kandivali', 'charkop', 'borivali', 'dahisar', 'north mumbai'], label: 'Kandivali Charkop & Dahisar Zone (North Mumbai)', lat: 19.2128, lng: 72.8368 },
  { keywords: ['badlapur'], label: 'Badlapur MIDC (Thane)', lat: 19.1668, lng: 73.2355 },
  { keywords: ['ambernath'], label: 'Ambernath MIDC (Thane)', lat: 19.1885, lng: 73.1912 },
  { keywords: ['wagle'], label: 'Wagle Industrial Estate (Thane)', lat: 19.1943, lng: 72.9488 },
  { keywords: ['dombivli', 'dombivali'], label: 'Dombivli MIDC (Thane)', lat: 19.2112, lng: 73.0958 },
  { keywords: ['kolshet', 'ghodbunder', 'mira bhayandar', 'bhayandar'], label: 'Kolshet & Ghodbunder Belt (Thane)', lat: 19.248, lng: 72.9765 },
  { keywords: ['murbad'], label: 'Murbad MIDC (Thane)', lat: 19.2545, lng: 73.3955 },
  { keywords: ['bhiwandi', 'kalyan'], label: 'Bhiwandi & Kalyan-Shil Hub (Thane)', lat: 19.2813, lng: 73.0631 },
  { keywords: ['belapur', 'nerul', 'juinagar'], label: 'CBD Belapur & Nerul Nodes (Navi Mumbai)', lat: 19.0238, lng: 73.0308 },
  { keywords: ['turbhe', 'shiravane'], label: 'Turbhe TTC Industrial Area (Navi Mumbai)', lat: 19.0762, lng: 73.0185 },
  { keywords: ['pawne', 'mahape', 'ttc'], label: 'Pawne & Mahape TTC (Navi Mumbai)', lat: 19.1197, lng: 73.0145 },
  { keywords: ['rabale', 'ghansoli', 'airoli'], label: 'Rabale & Airoli TTC North (Navi Mumbai)', lat: 19.1445, lng: 73.0052 },
  { keywords: ['navi mumbai', 'navimumbai'], label: 'TTC Industrial Belt (Navi Mumbai)', lat: 19.1197, lng: 73.0145 },
  { keywords: ['mahad'], label: 'Mahad MIDC (Raigad)', lat: 18.1012, lng: 73.4895 },
  { keywords: ['roha'], label: 'Roha MIDC (Raigad)', lat: 18.4368, lng: 73.1285 },
  { keywords: ['patalganga', 'khopoli'], label: 'Patalganga & Khopoli Corridor (Raigad)', lat: 18.878, lng: 73.1845 },
  { keywords: ['taloja', 'panvel'], label: 'Taloja MIDC (Raigad)', lat: 19.052, lng: 73.112 },
  { keywords: ['vasai', 'waliv', 'sativali'], label: 'Vasai East & Waliv Belt (Palghar)', lat: 19.4025, lng: 72.862 },
  { keywords: ['boisar', 'tarapur'], label: 'Boisar / Tarapur MIDC (Palghar)', lat: 19.8035, lng: 72.7425 },
  { keywords: ['hadapsar', 'pirangut', 'jejuri'], label: 'Hadapsar & Jejuri MIDC (Pune)', lat: 18.5018, lng: 73.9382 },
  { keywords: ['pcmc', 'bhosari', 'pimpri', 'chinchwad'], label: 'Pimpri-Chinchwad / Bhosari MIDC (Pune)', lat: 18.6298, lng: 73.7997 },
  { keywords: ['ambad'], label: 'Ambad MIDC (Nashik)', lat: 19.9562, lng: 73.7485 },
  { keywords: ['chikalthana'], label: 'Chikalthana MIDC (Chhatrapati Sambhajinagar)', lat: 19.8732, lng: 75.382 },
  { keywords: ['aurangabad', 'sambhajinagar', 'waluj'], label: 'Waluj MIDC (Chhatrapati Sambhajinagar)', lat: 19.8075, lng: 75.2334 },
  { keywords: ['kalmeshwar'], label: 'Kalmeshwar MIDC (Nagpur)', lat: 21.2335, lng: 78.9125 },
  { keywords: ['kagal'], label: 'Kagal Five-Star MIDC (Kolhapur)', lat: 16.592, lng: 74.326 },
  { keywords: ['gokul shirgaon', 'shiroli', 'kolhapur'], label: 'Shiroli & Gokul Shirgaon MIDC (Kolhapur)', lat: 16.7425, lng: 74.2741 },
  { keywords: ['kupwad', 'miraj', 'sangli'], label: 'Kupwad & Miraj MIDC (Sangli)', lat: 16.8542, lng: 74.6145 },
  { keywords: ['satara', 'wai'], label: 'Satara & Wai MIDC (Satara)', lat: 17.6914, lng: 74.0185 },
  { keywords: ['chincholi', 'solapur'], label: 'Chincholi MIDC (Solapur)', lat: 17.734, lng: 75.8142 },
  { keywords: ['supa', 'ahilyanagar', 'ahmednagar'], label: 'Supa & Ahilyanagar MIDC (Ahilyanagar)', lat: 19.1245, lng: 74.738 },
  ...MAHARASHTRA_INDUSTRIAL_AREAS.map((a) => ({
    keywords: [a.city.toLowerCase(), a.district.toLowerCase(), a.name.toLowerCase().split(' ')[0]],
    label: `${a.name} (${a.district})`,
    lat: a.lat,
    lng: a.lng,
  })),
  { keywords: ['pune'], label: 'Pune Industrial Belt', lat: 18.6298, lng: 73.7997 },
  { keywords: ['mumbai'], label: 'Mumbai Industrial Corridor (South→North)', lat: 19.0968, lng: 72.8742 },
];

const CATEGORY_HINTS: Array<{ category: PartCategory; terms: string[] }> = [
  { category: 'Ash Handling Spares', terms: ['ash', 'ahp', 'dome valve', 'inflatable seal', 'knife gate', 'slurry', 'cr27', 'impeller', 'volute liner', 'rotary airlock', 'basalt', 'wear elbow', 'esp hopper'] },
  { category: 'Industrial Valves', terms: ['gate valve', 'ball valve', 'butterfly', 'globe valve', 'check valve', 'nrv', 'actuator', 'flange gasket', 'spiral wound', 'needle valve', 'dn150', 'dn200'] },
  { category: 'Material Handling', terms: ['idler', 'troughing', 'return roller', 'conveyor', 'scraper chain', 'drag chain', 'crusher hammer', 'clinker'] },
  { category: 'Boiler & Steam Spares', terms: ['boiler', 'baghouse', 'pulse valve', 'pulse-jet', 'diaphragm kit', 'steam trap', 'safety relief', 'sight glass', 'oil separator', 'ibr'] },
  { category: 'Bearings', terms: ['bearing', '6205', '6206', '6305', '6308', '6004', '22210', '30206', 'nu207', 'ucp', 'pillow block', 'roller'] },
  { category: 'Motors', terms: ['motor', 'ie3', 'ie2', 'induction', 'tefc', 'servo', 'brake motor', '1440 rpm', '2900 rpm'] },
  { category: 'Pumps', terms: ['pump', 'centrifugal', 'gear pump', 'vane pump', 'multistage', 'aodd', 'diaphragm', 'coolant pump', 'mechanical seal'] },
  { category: 'Gearboxes', terms: ['gearbox', 'reducer', 'nmrv', 'worm', 'helical', 'planetary', 'bevel'] },
  { category: 'Belts & Pulleys', terms: ['belt', 'v-belt', 'spb', 'spa', 'xpa', 'htd', 'timing belt', 'pulley', 'taper-lock', 'bush'] },
  { category: 'Hydraulic Components', terms: ['hydraulic', '4we6', '4we10', 'dsg', 'cetop', 'hose', 'sae 100r2', 'relief valve', 'accumulator', 'viton', 'pump seal'] },
  { category: 'Pneumatic Components', terms: ['pneumatic', 'iso 15552', 'frl', '5/2', 'air tube', 'push-in', 'silencer', 'cylinder'] },
  { category: 'Electrical Components', terms: ['contactor', 'vfd', 'mccb', 'smps', 'overload', 'ssr', 'relay', '24v dc', 'switchgear'] },
  { category: 'Sensors', terms: ['sensor', 'proximity', 'm18', 'm12', 'photoelectric', 'pt100', 'rtd', 'thermocouple', 'transmitter', 'encoder'] },
  { category: 'Filters', terms: ['filter', 'micron', 'coalescing', 'strainer', 'spin-on', 'hydac', 'return line'] },
  { category: 'Fasteners', terms: ['bolt', 'screw', 'nut', 'washer', 'din 912', 'shcs', 'unbrako', 'nord-lock', 'nyloc', 'stud', 'grade 12.9'] },
  { category: 'Couplings', terms: ['coupling', 'jaw', 'l100', 'l110', 'spider', 'tyre coupling', 'gear coupling', 'lovejoy'] },
  { category: 'Compressors', terms: ['compressor', 'separator', 'unloader', 'mpv', 'condensate', 'screw compressor', 'ga22'] },
  { category: 'Machine Accessories', terms: ['hiwin', 'hgh20', 'hgh25', 'ballscrew', 'sfu1605', 'er32', 'bt40', 'collet', 'rotary union', 'vibration mount'] },
];

export interface StockFreshnessInfo {
  state: StockFreshnessState;
  label: string;
  ageDays: number | null;
  rankPenalty: number;
}

export function computeStockFreshness(
  isoDate: string | undefined | null,
  status?: InventoryStatus,
  quantity?: number
): StockFreshnessInfo {
  if (status === 'out_of_stock' || (typeof quantity === 'number' && quantity <= 0)) {
    return {
      state: 'out_of_stock',
      label: 'Out of stock',
      ageDays: null,
      rankPenalty: 4,
    };
  }
  if (status === 'availability_unknown' || !isoDate) {
    return {
      state: 'unknown',
      label: 'Availability unverified',
      ageDays: null,
      rankPenalty: 2,
    };
  }
  const then = new Date(isoDate).getTime();
  if (Number.isNaN(then)) {
    return {
      state: 'unknown',
      label: 'Availability unverified',
      ageDays: null,
      rankPenalty: 2,
    };
  }
  const diffDays = Math.max(0, Math.round((Date.now() - then) / (1000 * 60 * 60 * 24)));
  if (diffDays <= 3) {
    return {
      state: 'confirmed_recently',
      label: diffDays === 0 ? 'Confirmed today' : `Confirmed ${diffDays}d ago`,
      ageDays: diffDays,
      rankPenalty: 0,
    };
  }
  if (diffDays <= 14) {
    return {
      state: 'needs_confirmation',
      label: `Needs confirmation (${diffDays}d ago)`,
      ageDays: diffDays,
      rankPenalty: 1,
    };
  }
  return {
    state: 'stale',
    label: `Stale (${diffDays}d ago — confirm before pickup)`,
    ageDays: diffDays,
    rankPenalty: 2,
  };
}

export function computeFreshnessLabel(
  isoDate: string,
  status?: InventoryStatus,
  quantity?: number
): string {
  return computeStockFreshness(isoDate, status, quantity).label;
}

function getTrigrams(text: string): Set<string> {
  const clean = `  ${text.toLowerCase().replace(/[^a-z0-9]/g, ' ').replace(/\s+/g, ' ').trim()}  `;
  const set = new Set<string>();
  for (let i = 0; i <= clean.length - 3; i++) {
    set.add(clean.slice(i, i + 3));
  }
  return set;
}

/**
 * pg_trgm-equivalent trigram Dice similarity (0.0 to 1.0).
 */
export function trigramSimilarity(a: string, b: string): number {
  const ta = getTrigrams(a);
  const tb = getTrigrams(b);
  if (ta.size === 0 || tb.size === 0) return 0;
  let overlap = 0;
  for (const t of ta) {
    if (tb.has(t)) overlap++;
  }
  return (2 * overlap) / (ta.size + tb.size);
}

/**
 * Deterministic local hashed semantic embedding (96-dim bag of normalized
 * word + domain-synonym + char-ngram features) so semantic matching works
 * 100% locally with zero paid API dependency.
 */
function embedTextLocally(text: string): Float32Array {
  const dim = 96;
  const vec = new Float32Array(dim);
  const tokens = text
    .toLowerCase()
    .replace(/[^a-z0-9./x-]+/g, ' ')
    .split(/\s+/)
    .filter((t) => t.length >= 2);

  const expanded: string[] = [...tokens];
  for (const t of tokens) {
    if (SYNONYM_MAP[t]) {
      for (const syn of SYNONYM_MAP[t]) {
        expanded.push(...syn.split(' '));
      }
    }
  }

  for (const tok of expanded) {
    let h = 2166136261;
    for (let i = 0; i < tok.length; i++) {
      h ^= tok.charCodeAt(i);
      h = Math.imul(h, 16777619);
    }
    const idx = Math.abs(h) % dim;
    vec[idx] += 1;
  }

  let norm = 0;
  for (let i = 0; i < dim; i++) norm += vec[i] * vec[i];
  norm = Math.sqrt(norm);
  if (norm > 0) {
    for (let i = 0; i < dim; i++) vec[i] /= norm;
  }
  return vec;
}

function cosineSim(a: Float32Array, b: Float32Array): number {
  let dot = 0;
  for (let i = 0; i < a.length; i++) dot += a[i] * b[i];
  return dot;
}

export function parseQueryDeterministically(rawQuery: string): ParsedSearchIntent {
  const q = rawQuery.trim();
  const lower = q.toLowerCase();

  // 1. Detect 3D bearing/seal dimensions like 25x52x15 or 20*35*7
  let detectedDimensionsMm: { id?: number; od?: number; width?: number } | null = null;
  const dimMatch = lower.match(/(\d+(?:\.\d+)?)\s*[x×*]\s*(\d+(?:\.\d+)?)\s*[x×*]\s*(\d+(?:\.\d+)?)/);
  if (dimMatch) {
    detectedDimensionsMm = {
      id: parseFloat(dimMatch[1]),
      od: parseFloat(dimMatch[2]),
      width: parseFloat(dimMatch[3]),
    };
  }

  // 2. Detect MPN / SKU patterns (e.g., 6205, 6205-2RS, 4WE6, NMRV050, LC1D32, HGH20CA, INDQ-...)
  let detectedMpnOrSku: string | null = null;
  const mpnMatch = q.match(
    /\b(INDQ-[A-Z0-9-]+|6[023]\d{2}(?:-[A-Z0-9/]+)?|222\d{2}\s?[A-Z]*|302\d{2}|NU\s?207|7208|UCP\s?205|4WE\d+[A-Z0-9/]*|DSG-01[A-Z0-9-]*|NMRV\s?0?\d{2}|LC1D\d+[A-Z0-9]*|HGH\d{2}CA|SFU\d{4}|SPB[-\s]?\d{4}|L100|L110|0160\s?R\s?010|CR\s?5-10|PV2R1)\b/i
  );
  if (mpnMatch) {
    detectedMpnOrSku = mpnMatch[1].toUpperCase();
  }

  // 3. Detect Maharashtra location
  let detectedLocation: { label: string; lat: number; lng: number } | null = null;
  for (const loc of LOCATION_ALIASES) {
    if (loc.keywords.some((kw) => kw.length >= 3 && lower.includes(kw))) {
      detectedLocation = { label: loc.label, lat: loc.lat, lng: loc.lng };
      break;
    }
  }

  // 4. Detect urgency
  const detectedUrgency = /\b(urgent|urgently|breakdown|stopped|immediately|today|asap|critical|emergency)\b/i.test(lower);

  // 5. Detect category
  let detectedCategory: PartCategory | null = null;
  let bestCatHits = 0;
  for (const ch of CATEGORY_HINTS) {
    const hits = ch.terms.filter((t) => lower.includes(t)).length;
    if (hits > bestCatHits) {
      bestCatHits = hits;
      detectedCategory = ch.category;
    }
  }

  // 6. Detect explicit technical specs (kW, HP, bar, V, mm bore, seal)
  const detectedSpecs: Record<string, string> = {};
  if (detectedDimensionsMm?.id) detectedSpecs.innerDiameterMm = `${detectedDimensionsMm.id} mm`;
  if (detectedDimensionsMm?.od) detectedSpecs.outerDiameterMm = `${detectedDimensionsMm.od} mm`;
  if (detectedDimensionsMm?.width) detectedSpecs.widthMm = `${detectedDimensionsMm.width} mm`;

  const kwMatch = lower.match(/(\d+(?:\.\d+)?)\s*kw\b/);
  if (kwMatch) detectedSpecs.powerKw = `${kwMatch[1]} kW`;

  const barMatch = lower.match(/(\d+)\s*bar\b/);
  if (barMatch) detectedSpecs.pressureBar = `${barMatch[1]} bar`;

  const voltMatch = lower.match(/\b(24v|230v|415v|220v)\b/i);
  if (voltMatch) detectedSpecs.voltage = voltMatch[1].toUpperCase();

  if (/(?:\b|[-_\d])2rs[h]?\b|\brubber\s*seal\b/i.test(lower)) detectedSpecs.sealType = '2RS';
  if (/(?:\b|[-_\d])(?:zz|2z)\b|\bmetal\s*shield|\bshielded\b/i.test(lower)) detectedSpecs.sealType = 'ZZ';
  if (/\bc3\b/i.test(lower)) detectedSpecs.clearance = 'C3';
  if (/\bviton\b|\bfkm\b/i.test(lower)) detectedSpecs.material = 'FKM (Viton)';
  if (/\bss316\b/i.test(lower)) detectedSpecs.material = 'SS316';

  return {
    rawQuery: q,
    normalizedQuery: lower,
    detectedCategory,
    detectedMpnOrSku,
    detectedDimensionsMm,
    detectedLocation,
    detectedUrgency,
    detectedSpecs,
    aiEnhanced: false,
    aiNote: 'Deterministic multi-stage engineering matcher (local trigram + spec + vector engine).',
  };
}

export function runMultiStagePartMatching(options: {
  query: string;
  categoryFilter?: PartCategory | 'All';
  districtFilter?: string;
  departmentFilter?: PlantDepartment | 'All';
  originLat?: number;
  originLng?: number;
  parts?: CatalogPart[];
  suppliers?: SupplierProfile[];
  inventory?: InventoryRecord[];
  parsedIntentOverride?: Partial<ParsedSearchIntent>;
  maxResults?: number;
}): { intent: ParsedSearchIntent; results: PartMatchResult[] } {
  const parts = options.parts ?? INITIAL_CATALOG_PARTS;
  const suppliers = options.suppliers ?? INITIAL_DEMO_SUPPLIERS;
  const inventory = options.inventory ?? INITIAL_DEMO_INVENTORY;

  const baseIntent = parseQueryDeterministically(options.query);
  const intent: ParsedSearchIntent = {
    ...baseIntent,
    ...(options.parsedIntentOverride ?? {}),
    detectedSpecs: {
      ...baseIntent.detectedSpecs,
      ...(options.parsedIntentOverride?.detectedSpecs ?? {}),
    },
  };

  // Resolve origin coordinates for distance sorting
  let refLat = options.originLat ?? intent.detectedLocation?.lat;
  let refLng = options.originLng ?? intent.detectedLocation?.lng;
  if ((!refLat || !refLng) && options.districtFilter && options.districtFilter !== 'All') {
    const area = MAHARASHTRA_INDUSTRIAL_AREAS.find((a) => a.district === options.districtFilter);
    if (area) {
      refLat = area.lat;
      refLng = area.lng;
    }
  }

  const queryVec = embedTextLocally(
    `${intent.rawQuery} ${intent.detectedCategory ?? ''} ${intent.detectedMpnOrSku ?? ''}`
  );
  const qNorm = intent.rawQuery.toLowerCase().trim();
  const qCompact = qNorm.replace(/[^a-z0-9]/g, '');

  const scored: PartMatchResult[] = [];

  for (const part of parts) {
    if (options.departmentFilter && options.departmentFilter !== 'All' && part.department !== options.departmentFilter) {
      continue;
    }
    if (options.categoryFilter && options.categoryFilter !== 'All' && part.category !== options.categoryFilter) {
      continue;
    }

    const matchingSpecs: MatchBreakdownItem[] = [];
    const differences: MatchBreakdownItem[] = [];
    const missingInfo: string[] = [];

    let score = 0;
    let stage = 'Semantic & Full-Text Match';
    let confidence: CompatibilityConfidence = 'partial_spec_match';

    const skuCompact = part.sku.toLowerCase().replace(/[^a-z0-9]/g, '');
    const mpnCompact = part.mpn.toLowerCase().replace(/[^a-z0-9]/g, '');
    const altCompacts = part.altMpns.map((a) => a.toLowerCase().replace(/[^a-z0-9]/g, ''));

    // Stage 1: Exact SKU Match
    if (qCompact.length >= 4 && (skuCompact === qCompact || qCompact.includes(skuCompact))) {
      score = 100;
      stage = 'Stage 1 · Exact SKU Match';
      confidence = 'exact_verified';
      matchingSpecs.push({ attribute: 'SKU', requested: intent.rawQuery, actual: part.sku, status: 'match' });
    }

    // Stage 2: MPN & Alternative MPN Match
    const mpnToken = (intent.detectedMpnOrSku ?? '').toLowerCase().replace(/[^a-z0-9]/g, '');
    if (score < 95 && mpnToken.length >= 3) {
      if (mpnCompact === mpnToken || mpnCompact.startsWith(mpnToken) || mpnToken.startsWith(mpnCompact)) {
        score = Math.max(score, 94);
        stage = 'Stage 2 · Manufacturer Part Number Match';
        confidence = mpnCompact === mpnToken ? 'exact_verified' : 'dimensional_match_verify_seal';
        matchingSpecs.push({ attribute: 'MPN', requested: intent.detectedMpnOrSku!, actual: part.mpn, status: 'match' });
      } else if (altCompacts.some((a) => a === mpnToken || a.includes(mpnToken) || mpnToken.includes(a))) {
        score = Math.max(score, 89);
        stage = 'Stage 2 · Cross-Reference Alternative MPN Match';
        confidence = 'functional_alternative_review';
        matchingSpecs.push({
          attribute: 'Alternative MPN',
          requested: intent.detectedMpnOrSku!,
          actual: part.altMpns.join(', '),
          status: 'match',
        });
      }
    }

    // Stage 5: Dimensional & Technical Spec Matching
    const specs = part.specifications;
    if (intent.detectedDimensionsMm) {
      const { id, od, width } = intent.detectedDimensionsMm;
      const pId = Number(specs.innerDiameterMm ?? specs.boreMm ?? specs.shaftDiameterMm ?? NaN);
      const pOd = Number(specs.outerDiameterMm ?? NaN);
      const pW = Number(specs.widthMm ?? NaN);

      let dimMatches = 0;
      let dimMismatches = 0;

      if (id !== undefined) {
        if (!Number.isNaN(pId) && Math.abs(pId - id) < 0.05) {
          dimMatches++;
          matchingSpecs.push({ attribute: 'Inner Diameter / Bore', requested: `${id} mm`, actual: `${pId} mm`, status: 'match' });
        } else if (!Number.isNaN(pId)) {
          dimMismatches++;
          differences.push({ attribute: 'Inner Diameter / Bore', requested: `${id} mm`, actual: `${pId} mm`, status: 'difference' });
        } else {
          missingInfo.push(`Inner diameter (${id} mm requested) not applicable or not listed`);
        }
      }
      if (od !== undefined) {
        if (!Number.isNaN(pOd) && Math.abs(pOd - od) < 0.05) {
          dimMatches++;
          matchingSpecs.push({ attribute: 'Outer Diameter', requested: `${od} mm`, actual: `${pOd} mm`, status: 'match' });
        } else if (!Number.isNaN(pOd)) {
          dimMismatches++;
          differences.push({ attribute: 'Outer Diameter', requested: `${od} mm`, actual: `${pOd} mm`, status: 'difference' });
        }
      }
      if (width !== undefined) {
        if (!Number.isNaN(pW) && Math.abs(pW - width) < 0.2) {
          dimMatches++;
          matchingSpecs.push({ attribute: 'Width / Thickness', requested: `${width} mm`, actual: `${pW} mm`, status: 'match' });
        } else if (!Number.isNaN(pW)) {
          dimMismatches++;
          differences.push({ attribute: 'Width / Thickness', requested: `${width} mm`, actual: `${pW} mm`, status: 'difference' });
        }
      }

      if (dimMatches === 3 && dimMismatches === 0) {
        score = Math.max(score, 95);
        stage = 'Stage 5 · Exact 3D Dimensional Specification Match';
        confidence = intent.detectedSpecs.sealType ? 'exact_verified' : 'dimensional_match_verify_seal';
      } else if (dimMatches >= 2 && dimMismatches === 0) {
        score = Math.max(score, 80);
        stage = 'Stage 5 · Partial Dimensional Match';
      } else if (dimMismatches > 0) {
        score = Math.max(0, score - dimMismatches * 22);
      }
    }

    // Spec sub-checks: Seal Type, Clearance, kW, Voltage, Material
    if (intent.detectedSpecs.sealType) {
      const requestedSeal = intent.detectedSpecs.sealType.toLowerCase();
      const actualSeal = String(specs.sealType ?? '');
      const partSealText = `${actualSeal} ${part.mpn} ${part.name}`.toLowerCase();
      const actualIs2rs = /2rs|rubber\s*seal/.test(partSealText);
      const actualIsZz = /\bzz\b|2z|metal\s*shield/.test(partSealText);
      const sealMatches =
        (requestedSeal === '2rs' && actualIs2rs) ||
        (requestedSeal === 'zz' && actualIsZz) ||
        (actualSeal !== '' && actualSeal.toLowerCase().includes(requestedSeal));
      const explicitSealConflict =
        (requestedSeal === '2rs' && actualIsZz && !actualIs2rs) ||
        (requestedSeal === 'zz' && actualIs2rs && !actualIsZz) ||
        (actualSeal !== '' && !sealMatches);

      if (sealMatches) {
        score = Math.min(100, score + 6);
        matchingSpecs.push({
          attribute: 'Seal / Shield',
          requested: intent.detectedSpecs.sealType,
          actual: actualSeal || intent.detectedSpecs.sealType,
          status: 'match',
        });
      } else if (explicitSealConflict) {
        differences.push({
          attribute: 'Seal / Shield',
          requested: intent.detectedSpecs.sealType,
          actual: actualSeal || (actualIsZz ? 'ZZ (Metal Shield)' : actualIs2rs ? '2RS (Rubber Seal)' : 'Different seal'),
          status: 'difference',
        });
        confidence = 'dimensional_match_verify_seal';
        score = Math.min(score, 82);
        score = Math.max(score - 14, 0);
      }
    } else if (part.category === 'Bearings' && specs.sealType) {
      missingInfo.push(`Seal preference (2RS rubber vs ZZ metal shield) not specified — catalog item is ${specs.sealType}`);
    }

    if (intent.detectedSpecs.clearance) {
      const actualClr = String(specs.clearance ?? '');
      if (actualClr.toLowerCase().includes(intent.detectedSpecs.clearance.toLowerCase())) {
        score = Math.min(100, score + 6);
        matchingSpecs.push({ attribute: 'Radial Clearance', requested: intent.detectedSpecs.clearance, actual: actualClr, status: 'match' });
      } else if (actualClr) {
        differences.push({ attribute: 'Radial Clearance', requested: intent.detectedSpecs.clearance, actual: actualClr, status: 'difference' });
        confidence = 'functional_alternative_review';
        score = Math.max(score - 10, 0);
      }
    } else if (part.category === 'Bearings' && specs.clearance) {
      missingInfo.push(`Radial clearance (CN vs C3) not specified — verify motor operating temperature`);
    }

    if (intent.detectedSpecs.powerKw) {
      const reqKw = parseFloat(intent.detectedSpecs.powerKw);
      const actKw = Number(specs.powerKw ?? specs.motorPowerKw ?? NaN);
      if (!Number.isNaN(actKw)) {
        if (Math.abs(actKw - reqKw) < 0.05) {
          score = Math.max(score, 84);
          matchingSpecs.push({ attribute: 'Power Rating', requested: `${reqKw} kW`, actual: `${actKw} kW`, status: 'match' });
        } else {
          differences.push({ attribute: 'Power Rating', requested: `${reqKw} kW`, actual: `${actKw} kW`, status: 'difference' });
        }
      }
    }

    if (intent.detectedSpecs.material) {
      const specBlob = JSON.stringify(specs).toLowerCase() + ' ' + part.name.toLowerCase();
      if (specBlob.includes(intent.detectedSpecs.material.toLowerCase().split(' ')[0])) {
        score = Math.min(100, score + 8);
        matchingSpecs.push({ attribute: 'Material', requested: intent.detectedSpecs.material, actual: intent.detectedSpecs.material, status: 'match' });
      }
    }

    // Stage 3, 4 & 6: Full-Text, Trigram & Local Vector Semantic Scoring
    const searchableDoc = `${part.name} ${part.sku} ${part.mpn} ${part.altMpns.join(' ')} ${part.manufacturer} ${part.category} ${part.subType} ${part.dimensionsSummary} ${part.description} ${Object.entries(specs).map(([k, v]) => `${k} ${v}`).join(' ')}`;
    const trgm = trigramSimilarity(intent.rawQuery, `${part.name} ${part.mpn} ${part.subType} ${part.dimensionsSummary}`);
    const partVec = embedTextLocally(searchableDoc);
    const vecSim = cosineSim(queryVec, partVec);

    const queryTokens = qNorm
      .replace(/[^a-z0-9.]+/g, ' ')
      .split(/\s+/)
      .filter((t) => t.length >= 2 && !['need', 'find', 'looking', 'for', 'want', 'urgently', 'in', 'a', 'an', 'the', 'to', 'of', 'part', 'component', 'replacement', 'alternative', 'industrial'].includes(t));

    let tokenHits = 0;
    const docLower = searchableDoc.toLowerCase();
    for (const tok of queryTokens) {
      if (docLower.includes(tok)) {
        tokenHits++;
      } else if (SYNONYM_MAP[tok]?.some((syn) => docLower.includes(syn))) {
        tokenHits += 0.85;
      }
    }
    const tokenRatio = queryTokens.length > 0 ? tokenHits / queryTokens.length : 0;

    const lexicalSemanticScore = Math.round(
      Math.min(88, tokenRatio * 55 + vecSim * 32 + trgm * 25 + (intent.detectedCategory === part.category ? 12 : 0))
    );

    if (score === 0) {
      score = lexicalSemanticScore;
      if (tokenRatio >= 0.7) {
        stage = 'Stage 4 · Full-Text & Trigram Spec Match';
      } else {
        stage = 'Stage 6 · Semantic Similarity & Category Match';
      }
    } else {
      score = Math.min(100, Math.round(score * 0.82 + lexicalSemanticScore * 0.22));
    }

    // If user query is empty, return catalog items cleanly
    if (!qNorm) {
      score = 100;
      stage = 'Catalog Browse';
      confidence = 'exact_verified';
    }

    if (qNorm && score < 24) continue;

    // Build nearby Maharashtra supplier offers sorted by freshness/stock availability, then distance, then price
    const partInv = inventory.filter((i) => i.partId === part.id);
    const offers: NearbySupplierOffer[] = partInv
      .map((inv) => {
        const sup = suppliers.find((s) => s.id === inv.supplierId);
        const dist =
          refLat !== undefined && refLng !== undefined && sup
            ? haversineDistanceKm(refLat, refLng, sup.lat, sup.lng)
            : null;
        const freshness = computeStockFreshness(inv.lastConfirmedAt, inv.status, inv.quantity);
        return {
          inventoryId: inv.id,
          supplierId: inv.supplierId,
          supplierName: inv.supplierName,
          supplierType: inv.supplierType,
          district: inv.district,
          industrialAreaName: inv.industrialAreaName,
          distanceKm: dist,
          unitPriceInr: inv.unitPriceInr,
          quantity: inv.quantity,
          moq: inv.moq,
          leadTimeHours: inv.leadTimeHours,
          status: inv.status,
          isSurplus: inv.isSurplus,
          verificationLevel: sup?.verificationLevel ?? 2,
          lastConfirmedAt: inv.lastConfirmedAt,
          freshnessLabel: freshness.label,
          freshnessState: freshness.state,
          isDemo: inv.isDemo,
        };
      })
      .filter((o) => !options.districtFilter || options.districtFilter === 'All' || o.district === options.districtFilter)
      .sort((a, b) => {
        // Freshness & stock tier first so stale or out-of-stock records never outrank recently confirmed stock
        const aFresh = computeStockFreshness(a.lastConfirmedAt, a.status, a.quantity).rankPenalty;
        const bFresh = computeStockFreshness(b.lastConfirmedAt, b.status, b.quantity).rankPenalty;
        const aStock = a.status === 'in_stock' ? 0 : a.status === 'low_stock' ? 1 : a.status === 'on_request' ? 2 : 3;
        const bStock = b.status === 'in_stock' ? 0 : b.status === 'low_stock' ? 1 : b.status === 'on_request' ? 2 : 3;
        const aScore = aFresh * 10 + aStock;
        const bScore = bFresh * 10 + bStock;
        if (aScore !== bScore) return aScore - bScore;
        if (a.distanceKm !== null && b.distanceKm !== null) return a.distanceKm - b.distanceKm;
        return a.unitPriceInr - b.unitPriceInr;
      });

    if (matchingSpecs.length === 0 && intent.detectedCategory === part.category) {
      matchingSpecs.push({ attribute: 'Category', requested: intent.detectedCategory, actual: part.category, status: 'match' });
    }

    const explanationParts: string[] = [];
    if (matchingSpecs.length > 0) {
      explanationParts.push(`Matched ${matchingSpecs.map((m) => `${m.attribute} (${m.actual})`).slice(0, 3).join(', ')}.`);
    }
    if (differences.length > 0) {
      explanationParts.push(`Differences requiring review: ${differences.map((d) => `${d.attribute}: ${d.actual} vs requested ${d.requested}`).join('; ')}.`);
    }
    if (offers.length > 0) {
      const topOffer = offers[0];
      const distStr = topOffer.distanceKm !== null ? ` (~${topOffer.distanceKm} km away)` : '';
      explanationParts.push(`Closest listing in ${topOffer.district}${distStr} · ${topOffer.freshnessLabel}.`);
    } else {
      explanationParts.push('No confirmed supplier stock in selected district — request quotation across Maharashtra.');
    }

    scored.push({
      part,
      matchPercentage: Math.min(100, Math.max(1, score)),
      matchStage: stage,
      compatibilityConfidence: differences.length > 0 && confidence === 'exact_verified' ? 'dimensional_match_verify_seal' : confidence,
      matchingSpecs,
      differences,
      missingInfo,
      explanation: explanationParts.join(' '),
      nearbySuppliers: offers,
    });
  }

  scored.sort((a, b) => {
    if (b.matchPercentage !== a.matchPercentage) return b.matchPercentage - a.matchPercentage;
    const aDist = a.nearbySuppliers[0]?.distanceKm ?? 9999;
    const bDist = b.nearbySuppliers[0]?.distanceKm ?? 9999;
    return aDist - bDist;
  });

  return {
    intent,
    results: scored.slice(0, options.maxResults ?? 24),
  };
}

export interface PartComparisonMatrix {
  parts: CatalogPart[];
  rows: Array<{
    attribute: string;
    values: Array<string>;
    allEqual: boolean;
    criticalMismatch: boolean;
  }>;
  verdict: string;
  warnings: string[];
}

const CRITICAL_SPEC_KEYS = new Set([
  'innerDiameterMm',
  'outerDiameterMm',
  'widthMm',
  'boreMm',
  'shaftDiameterMm',
  'voltageV',
  'coilVoltage',
  'mountingInterface',
  'frameSize',
  'ratio',
  'threadSize',
  'nominalSize',
]);

export function compareCatalogParts(parts: CatalogPart[]): PartComparisonMatrix {
  const allKeys = Array.from(
    new Set(parts.flatMap((p) => Object.keys(p.specifications)))
  );

  const rows = allKeys.map((key) => {
    const values = parts.map((p) =>
      p.specifications[key] !== undefined ? String(p.specifications[key]) : 'Not specified'
    );
    const definedVals = values.filter((v) => v !== 'Not specified');
    const allEqual = definedVals.length === values.length && new Set(definedVals).size === 1;
    const criticalMismatch = CRITICAL_SPEC_KEYS.has(key) && new Set(definedVals).size > 1;
    return { attribute: key, values, allEqual, criticalMismatch };
  });

  const warnings: string[] = [];
  const categories = new Set(parts.map((p) => p.category));
  if (categories.size > 1) {
    warnings.push('Comparing parts from different categories — mechanical interchangeability is not applicable.');
  }
  for (const r of rows) {
    if (r.criticalMismatch) {
      warnings.push(`Critical specification mismatch on "${r.attribute}": ${r.values.join(' vs ')}.`);
    }
  }

  const verdict =
    warnings.length === 0 && parts.length >= 2
      ? 'Dimensional and primary technical attributes align. Verify OEM tolerances, lubrication, and seal materials before installation.'
      : warnings.length > 0
        ? 'Not directly drop-in interchangeable without engineering review due to critical attribute differences.'
        : 'Select at least two parts to evaluate technical compatibility.';

  return { parts, rows, verdict, warnings };
}
