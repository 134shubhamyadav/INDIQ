import { INITIAL_CATALOG_PARTS } from '../data/catalogParts';
import { INITIAL_DEMO_INVENTORY, INITIAL_DEMO_SUPPLIERS } from '../data/demoSuppliersAndInventory';
import { haversineDistanceKm, MAHARASHTRA_INDUSTRIAL_AREAS } from '../data/maharashtraAreas';
import { classifyInventoryTier } from './dataProvenance';
import type {
  CatalogPart,
  CompatibilityClassification,
  CompatibilityConfidence,
  InventoryRecord,
  InventoryStatus,
  MatchBreakdownItem,
  NearbySupplierOffer,
  OemEquivalenceLink,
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

export const OEM_CROSS_BRAND_GRAPH: OemEquivalenceLink[] = [
  {
    id: 'oem-brg-6205-skf-fag',
    familyLabel: 'ISO 6205-2RS (25x52x15mm)',
    sourceBrand: 'SKF',
    sourceCode: '6205-2RSH',
    targetBrand: 'FAG / Schaeffler',
    targetCode: '6205-2RSR',
    category: 'Bearings',
    equivalenceLevel: 'exact_drop_in',
    equivalenceNote: 'Identical ISO 15 boundary dimensions (25x52x15mm), nitrile lip seal, CN clearance.',
  },
  {
    id: 'oem-brg-6205-timken-nbc',
    familyLabel: 'ISO 6205-2RS (25x52x15mm)',
    sourceBrand: 'SKF',
    sourceCode: '6205-2RSH',
    targetBrand: 'NBC / Timken',
    targetCode: '6205-2RS',
    category: 'Bearings',
    equivalenceLevel: 'exact_drop_in',
    equivalenceNote: 'Direct domestic & global drop-in with matching P0 tolerance and dynamic load rating.',
  },
  {
    id: 'oem-brg-6206-c3',
    familyLabel: 'ISO 6206-2RS C3 (30x62x16mm)',
    sourceBrand: 'SKF',
    sourceCode: '6206-2RSH/C3',
    targetBrand: 'FAG / NSK',
    targetCode: '6206-2RSR-C3 / 6206DDU-C3',
    category: 'Bearings',
    equivalenceLevel: 'exact_drop_in',
    equivalenceNote: 'Matches C3 radial internal clearance for elevated motor/fan shaft operating temperatures.',
  },
  {
    id: 'oem-brg-22210-c3',
    familyLabel: 'Spherical Roller 22210 (50x90x23mm)',
    sourceBrand: 'SKF',
    sourceCode: '22210 E/C3',
    targetBrand: 'FAG / Timken',
    targetCode: '22210-E1-XL-C3',
    category: 'Bearings',
    equivalenceLevel: 'exact_drop_in',
    equivalenceNote: 'W33 lubrication groove + E1 heavy-load cage drop-in equivalent.',
  },
  {
    id: 'oem-ahp-dv200-clyde-mb',
    familyLabel: 'DN200 Ash Dome Valve Internals',
    sourceBrand: 'Clyde Bergemann',
    sourceCode: 'DV-200 OEM Internals',
    targetBrand: 'Macawber Beekay / AshTech OEM',
    targetCode: 'MB-DV200-KIT (Shaft + 2" & 1.5" Guides)',
    category: 'Ash Handling Spares',
    equivalenceLevel: 'minor_mod_required',
    equivalenceNote: 'Check shaft keyway width (12mm vs 14mm) and stuffing-box gland follower clearance on retrofit.',
  },
  {
    id: 'oem-ahp-dv200-seal',
    familyLabel: 'DN200 Dome Valve Inflatable Seal',
    sourceBrand: 'Clyde Bergemann',
    sourceCode: 'DN200-EPDM-SEAL',
    targetBrand: 'Macawber / UCC Pneumatic',
    targetCode: 'DV200-INF-EPDM-350',
    category: 'Ash Handling Spares',
    equivalenceLevel: 'exact_drop_in',
    equivalenceNote: 'Matches DN200 groove profile and 6 bar inflation pressure rating (EPDM 180C / Silicone 230C option).',
  },
  {
    id: 'oem-vlv-audco-lt',
    familyLabel: 'DN150/DN200 Flanged Process Valve',
    sourceBrand: 'Audco (L&T Valves)',
    sourceCode: 'ASME B16.5 #150',
    targetBrand: 'KSB Valves / Dembla',
    targetCode: 'BOA-W / Class 150 Equivalent',
    category: 'Industrial Valves',
    equivalenceLevel: 'minor_mod_required',
    equivalenceNote: 'Face-to-face ASME B16.10 matches; verify ISO 5211 top-flange drilling if re-using existing actuator.',
  },
  {
    id: 'oem-mtr-siemens-abb-cg',
    familyLabel: 'IE3 415V 1440 RPM Induction Motor',
    sourceBrand: 'Siemens',
    sourceCode: '1LE1 / 1LA7 IEC Frame',
    targetBrand: 'ABB / Crompton Greaves / Kirloskar',
    targetCode: 'M2BAX / Apex IE3 Matched IEC',
    category: 'Motors',
    equivalenceLevel: 'exact_drop_in',
    equivalenceNote: 'Standardized IEC 60072 foot/flange mounting, shaft extension, and 415V 50Hz IE3 efficiency.',
  },
  {
    id: 'oem-hyd-rexroth-yuken',
    familyLabel: 'CETOP-3 (NG6) 24V DC Directional Valve',
    sourceBrand: 'Bosch Rexroth',
    sourceCode: '4WE6D6X/EG24N9K4',
    targetBrand: 'Yuken / Eaton Vickers',
    targetCode: 'DSG-01-3C2-D24 / DG4V-3-2C',
    category: 'Hydraulic Components',
    equivalenceLevel: 'exact_drop_in',
    equivalenceNote: 'ISO 4401-03 (CETOP-3) subplate porting and 24V DC DIN connector match; verify spool center code.',
  },
];

export function findOemCrossBrandEquivalents(part: CatalogPart): OemEquivalenceLink[] {
  const blob = `${part.sku} ${part.mpn} ${part.altMpns.join(' ')} ${part.name} ${part.subType} ${part.manufacturer}`.toLowerCase();
  const baseBearing = part.mpn.match(/(6004|6005|6203|6204|6205|6206|6207|6208|6304|6305|6306|6308|22210|30206)/)?.[1];
  return OEM_CROSS_BRAND_GRAPH.filter((link) => {
    if (link.category !== part.category) return false;
    if (baseBearing && link.familyLabel.includes(baseBearing)) return true;
    if (link.category === 'Ash Handling Spares' && (blob.includes('dome') || blob.includes('dv-200') || blob.includes('dn200') || blob.includes('guide') || blob.includes('operating shaft'))) {
      return link.id.includes('dv200');
    }
    if (link.category === 'Industrial Valves' && (blob.includes('dn200') || blob.includes('dn150') || blob.includes('body') || blob.includes('bonnet') || blob.includes('valve'))) {
      return true;
    }
    if (link.category === 'Motors' && (blob.includes('ie3') || blob.includes('415v') || blob.includes('motor'))) {
      return true;
    }
    if (link.category === 'Hydraulic Components' && (blob.includes('4we') || blob.includes('dsg') || blob.includes('cetop') || blob.includes('24v'))) {
      return true;
    }
    return false;
  });
}

const LOCATION_ALIASES: Array<{ keywords: string[]; label: string; lat: number; lng: number }> = [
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
  { category: 'Bearings', terms: ['bearing', '6004', '6005', '6203', '6204', '6205', '6206', '6207', '6208', '6304', '6305', '6306', '6308', '22210', '30206', 'nu207', 'ucp', 'pillow block', 'roller'] },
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
    return { state: 'out_of_stock', label: 'Out of stock', ageDays: null, rankPenalty: 4 };
  }
  if (status === 'availability_unknown' || !isoDate) {
    return { state: 'unknown', label: 'Availability unverified', ageDays: null, rankPenalty: 2 };
  }
  const then = new Date(isoDate).getTime();
  if (Number.isNaN(then)) {
    return { state: 'unknown', label: 'Availability unverified', ageDays: null, rankPenalty: 2 };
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

function extractFirstNumber(value: unknown): number | null {
  if (typeof value === 'number' && !Number.isNaN(value)) return value;
  if (typeof value !== 'string') return null;
  const m = value.match(/(\d+(?:\.\d+)?)/);
  if (!m) return null;
  const num = parseFloat(m[1]);
  return Number.isNaN(num) ? null : num;
}

function normalizeVoltage(value: string): string | null {
  const m = value.toUpperCase().match(/\b(12|24|110|220|230|415|440)\s*V/);
  if (!m) return null;
  return `${m[1]}V`;
}

function normalizeMaterialToken(value: string): string | null {
  const lower = value.toLowerCase();
  if (/viton|fkm/.test(lower)) return 'FKM';
  if (/epdm/.test(lower)) return 'EPDM';
  if (/\bnbr\b|nitrile/.test(lower)) return 'NBR';
  if (/ss\s*316|316l/.test(lower)) return 'SS316';
  if (/ss\s*304/.test(lower)) return 'SS304';
  if (/cr\s*27|high[\s-]*chrome/.test(lower)) return 'CR27';
  if (/cast\s*iron|\bci\b|gg25/.test(lower)) return 'CI';
  return null;
}

function normalizeRatio(value: string): string | null {
  const m = value.match(/(\d+(?:\.\d+)?)\s*:\s*1/);
  if (m) return `${parseFloat(m[1])}:1`;
  const solo = value.match(/\b(\d+(?:\.\d+)?)\b/);
  return solo ? `${parseFloat(solo[1])}:1` : null;
}

export function parseQueryDeterministically(rawQuery: string): ParsedSearchIntent {
  const q = rawQuery.trim();
  const lower = q.toLowerCase();

  let detectedDimensionsMm: { id?: number; od?: number; width?: number } | null = null;
  const dimMatch = lower.match(/(\d+(?:\.\d+)?)\s*[x×*]\s*(\d+(?:\.\d+)?)\s*[x×*]\s*(\d+(?:\.\d+)?)/);
  if (dimMatch) {
    detectedDimensionsMm = {
      id: parseFloat(dimMatch[1]),
      od: parseFloat(dimMatch[2]),
      width: parseFloat(dimMatch[3]),
    };
  }

  let detectedMpnOrSku: string | null = null;
  const mpnMatch = q.match(
    /\b(INDQ-[A-Z0-9-]+|6[023]\d{2}(?:-[A-Z0-9/]+)?|222\d{2}\s?[A-Z]*|302\d{2}|NU\s?207|7208|UCP\s?205|4WE\d+[A-Z0-9/]*|DSG-01[A-Z0-9-]*|NMRV\s?0?\d{2}(?:-\d{1,3})?|LC1D\d+[A-Z0-9]*|HGH\d{2}CA|SFU\d{4}|SPB[-\s]?\d{4}|L100|L110|0160\s?R\s?010|CR\s?5-10|PV2R1)\b/i
  );
  if (mpnMatch) {
    detectedMpnOrSku = mpnMatch[1].toUpperCase();
  }

  let detectedLocation: { label: string; lat: number; lng: number } | null = null;
  for (const loc of LOCATION_ALIASES) {
    if (loc.keywords.some((kw) => kw.length >= 3 && lower.includes(kw))) {
      detectedLocation = { label: loc.label, lat: loc.lat, lng: loc.lng };
      break;
    }
  }

  const detectedUrgency = /\b(urgent|urgently|breakdown|stopped|immediately|today|asap|critical|emergency|linedown|line\s*down)\b/i.test(lower);

  let detectedCategory: PartCategory | null = null;
  let bestCatHits = 0;
  for (const ch of CATEGORY_HINTS) {
    const hits = ch.terms.filter((t) => lower.includes(t)).length;
    if (hits > bestCatHits) {
      bestCatHits = hits;
      detectedCategory = ch.category;
    }
  }

  const detectedSpecs: Record<string, string> = {};
  if (detectedDimensionsMm?.id) detectedSpecs.innerDiameterMm = `${detectedDimensionsMm.id} mm`;
  if (detectedDimensionsMm?.od) detectedSpecs.outerDiameterMm = `${detectedDimensionsMm.od} mm`;
  if (detectedDimensionsMm?.width) detectedSpecs.widthMm = `${detectedDimensionsMm.width} mm`;

  const kwMatch = lower.match(/(\d+(?:\.\d+)?)\s*kw\b/);
  if (kwMatch) detectedSpecs.powerKw = `${kwMatch[1]} kW`;

  const barMatch = lower.match(/(\d+(?:\.\d+)?)\s*bar\b/);
  if (barMatch) detectedSpecs.pressureBar = `${barMatch[1]} bar`;

  const voltMatch = lower.match(/\b(12v|24v|110v|220v|230v|415v|440v)\b/i);
  if (voltMatch) detectedSpecs.voltage = voltMatch[1].toUpperCase();

  const ratioMatch = lower.match(/\b(?:ratio|i\s*=)\s*[:=]?\s*(\d+(?:\.\d+)?\s*:\s*1|\d+)\b/i);
  if (ratioMatch) {
    detectedSpecs.ratio = ratioMatch[1].includes(':')
      ? ratioMatch[1].replace(/\s+/g, '')
      : `${ratioMatch[1]}:1`;
  }

  const dnMatch = q.match(/\b(DN\s?\d{2,4})\b/i);
  if (dnMatch) detectedSpecs.nominalSize = dnMatch[1].replace(/\s+/g, '').toUpperCase();

  if (/(?:\b|[-_\d])2rs[h]?\b|\brubber\s*seal\b/i.test(lower)) detectedSpecs.sealType = '2RS';
  if (/(?:\b|[-_\d])(?:zz|2z)\b|\bmetal\s*shield|\bshielded\b/i.test(lower)) detectedSpecs.sealType = 'ZZ';
  if (/\bc3\b/i.test(lower)) detectedSpecs.clearance = 'C3';
  else if (/\bcn\b|normal\s*clearance/i.test(lower)) detectedSpecs.clearance = 'CN';
  if (/\bviton\b|\bfkm\b/i.test(lower)) detectedSpecs.material = 'FKM (Viton)';
  else if (/\bepdm\b/i.test(lower)) detectedSpecs.material = 'EPDM';
  else if (/\bnbr\b|\bnitrile\b/i.test(lower)) detectedSpecs.material = 'NBR';
  else if (/\bss316\b|\bss\s*316\b/i.test(lower)) detectedSpecs.material = 'SS316';
  else if (/\bcr27\b/i.test(lower)) detectedSpecs.material = 'CR27';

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
    aiNote: 'Deterministic explainable engineering matcher (hard-constraint gate + trigram + spec + vector engine).',
  };
}

/**
 * Computes transparent 0–100 supplier ranking score for emergency breakdown sourcing.
 * Never treats unverified directory listings as confirmed stock.
 */
function computeSupplierRanking(offer: {
  distanceKm: number | null;
  verificationLevel: number;
  freshnessState: StockFreshnessState;
  status: InventoryStatus;
  quantity: number;
  unitPriceInr: number;
  referencePriceInr: number;
  qualityRating: number;
  onTimeDeliveryRate: number;
  isIsoCertified: boolean;
  isDemo: boolean;
}): { score: number; reasons: string[] } {
  const reasons: string[] = [];
  let score = 0;

  // Stock & freshness (up to 38 pts)
  if (offer.status === 'in_stock' && offer.quantity > 0) {
    if (offer.freshnessState === 'confirmed_recently') {
      score += 38;
      reasons.push('+38 freshly confirmed in stock');
    } else if (offer.freshnessState === 'needs_confirmation') {
      score += 24;
      reasons.push('+24 in stock (needs confirmation)');
    } else if (offer.freshnessState === 'stale') {
      score += 12;
      reasons.push('+12 stale stock record');
    } else {
      score += 6;
      reasons.push('+6 unverified stock status');
    }
  } else if (offer.status === 'low_stock' && offer.quantity > 0) {
    score += offer.freshnessState === 'confirmed_recently' ? 28 : 16;
    reasons.push('low stock quantity');
  } else if (offer.status === 'on_request') {
    score += 8;
    reasons.push('on request only');
  } else {
    reasons.push('out of stock / unavailable');
  }

  // Distance (up to 25 pts)
  if (offer.distanceKm !== null) {
    if (offer.distanceKm <= 15) {
      score += 25;
      reasons.push(`+25 nearby (${offer.distanceKm} km)`);
    } else if (offer.distanceKm <= 50) {
      score += 20;
      reasons.push(`+20 regional (${offer.distanceKm} km)`);
    } else if (offer.distanceKm <= 150) {
      score += 12;
      reasons.push(`+12 intra-state (${offer.distanceKm} km)`);
    } else {
      score += 5;
      reasons.push(`+5 long-haul (${offer.distanceKm} km)`);
    }
  } else {
    score += 6;
  }

  // Verification tier (up to 15 pts)
  const verPts = Math.min(15, offer.verificationLevel * 3);
  score += verPts;
  reasons.push(`+${verPts} verification L${offer.verificationLevel}`);

  // Reliability & ISO (up to 12 pts) — labeled clearly if demo-simulated
  const relPts = Math.min(12, Math.round((offer.qualityRating / 5) * 8) + (offer.isIsoCertified ? 4 : 0));
  score += relPts;
  if (offer.isIsoCertified) {
    reasons.push(offer.isDemo ? `+${relPts} ISO/rating (demo metric)` : `+${relPts} ISO/rating`);
  }

  // Price competitiveness vs reference (up to 10 pts)
  if (offer.unitPriceInr > 0 && offer.referencePriceInr > 0) {
    const ratio = offer.unitPriceInr / offer.referencePriceInr;
    if (ratio <= 1.0) {
      score += 10;
      reasons.push('+10 at/below ref price');
    } else if (ratio <= 1.15) {
      score += 7;
    } else if (ratio <= 1.35) {
      score += 4;
    }
  }

  return { score: Math.min(100, Math.round(score)), reasons };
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
  isoCertifiedOnly?: boolean;
  minQualityRating?: number;
  includeIncompatible?: boolean;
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
  const includeIncompatible = options.includeIncompatible ?? true;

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
    const rejectionReasons: string[] = [];
    const conflictingSpecs: string[] = [];

    let engineeringScore = 0;
    let exactSkuHit = false;
    let exactMpnHit = false;
    let altMpnHit = false;
    let exactDim3dHit = false;
    let hasHardRejection = false;
    let hasReviewWarning = false;
    let stage = 'Semantic & Full-Text Match';
    let confidence: CompatibilityConfidence = 'partial_spec_match';

    const skuCompact = part.sku.toLowerCase().replace(/[^a-z0-9]/g, '');
    const mpnCompact = part.mpn.toLowerCase().replace(/[^a-z0-9]/g, '');
    const altCompacts = part.altMpns.map((a) => a.toLowerCase().replace(/[^a-z0-9]/g, ''));

    // Stage 1: Exact SKU Match
    if (qCompact.length >= 4 && (skuCompact === qCompact || qCompact.includes(skuCompact))) {
      exactSkuHit = true;
      engineeringScore = 100;
      stage = 'Stage 1 · Exact SKU Match';
      confidence = 'exact_verified';
      matchingSpecs.push({ attribute: 'SKU', requested: intent.rawQuery, actual: part.sku, status: 'match' });
    }

    // Stage 2: MPN & Alternative MPN Match
    const mpnToken = (intent.detectedMpnOrSku ?? '').toLowerCase().replace(/[^a-z0-9]/g, '');
    const mpnBaseDigits = mpnToken.match(/^(6[023]\d{2}|222\d{2}|302\d{2}|4we\d+|nmrv0?\d{2}|lc1d\d+)/)?.[1] ?? '';
    const partBaseMatch = mpnBaseDigits !== '' && mpnCompact.includes(mpnBaseDigits);
    if (!exactSkuHit && mpnToken.length >= 3) {
      if (mpnCompact === mpnToken) {
        exactMpnHit = true;
        engineeringScore = Math.max(engineeringScore, 96);
        stage = 'Stage 2 · Exact Manufacturer Part Number Match';
        confidence = 'exact_verified';
        matchingSpecs.push({ attribute: 'MPN', requested: intent.detectedMpnOrSku!, actual: part.mpn, status: 'match' });
      } else if (altCompacts.some((a) => a === mpnToken)) {
        altMpnHit = true;
        engineeringScore = Math.max(engineeringScore, 86);
        stage = 'Stage 2 · Cross-Reference Alternative MPN Match';
        confidence = 'functional_alternative_review';
        matchingSpecs.push({
          attribute: 'Alternative MPN',
          requested: intent.detectedMpnOrSku!,
          actual: part.altMpns.join(', '),
          status: 'match',
        });
      } else if (mpnCompact.startsWith(mpnToken) || mpnToken.startsWith(mpnCompact) || partBaseMatch) {
        engineeringScore = Math.max(engineeringScore, 88);
        stage = 'Stage 2 · Base Model Series Match (Verify Suffixes)';
        confidence = 'dimensional_match_verify_seal';
        matchingSpecs.push({ attribute: 'MPN Series', requested: intent.detectedMpnOrSku!, actual: part.mpn, status: 'match' });
      }
    }

    // General boundary-safe exact MPN match for OEM codes not covered by prefix regexes
    if (!exactSkuHit && !exactMpnHit && part.mpn.trim().length >= 5) {
      const escapedMpn = part.mpn.trim().toLowerCase().replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
      const mpnBoundaryRe = new RegExp(`(?:^|[^a-z0-9-])${escapedMpn}(?:$|[^a-z0-9-])`, 'i');
      if (mpnBoundaryRe.test(qNorm)) {
        exactMpnHit = true;
        engineeringScore = Math.max(engineeringScore, 96);
        stage = 'Stage 2 · Exact Manufacturer Part Number Match';
        confidence = 'exact_verified';
        matchingSpecs.push({ attribute: 'MPN', requested: part.mpn, actual: part.mpn, status: 'match' });
      }
    }

    // Stage 3: HARD CONSTRAINT — Dimensional checks
    const specs = part.specifications;
    const reqId = intent.detectedDimensionsMm?.id ?? extractFirstNumber(intent.detectedSpecs.innerDiameterMm) ?? undefined;
    const reqOd = intent.detectedDimensionsMm?.od ?? extractFirstNumber(intent.detectedSpecs.outerDiameterMm) ?? undefined;
    const reqW = intent.detectedDimensionsMm?.width ?? extractFirstNumber(intent.detectedSpecs.widthMm) ?? undefined;

    if (reqId !== undefined || reqOd !== undefined || reqW !== undefined) {
      const pId = Number(specs.innerDiameterMm ?? specs.boreMm ?? specs.shaftDiameterMm ?? NaN);
      const pOd = Number(specs.outerDiameterMm ?? NaN);
      const pW = Number(specs.widthMm ?? NaN);

      let dimMatches = 0;
      let dimMismatches = 0;

      if (reqId !== undefined) {
        if (!Number.isNaN(pId) && Math.abs(pId - reqId) < 0.05) {
          dimMatches++;
          matchingSpecs.push({ attribute: 'Inner Diameter / Bore', requested: `${reqId} mm`, actual: `${pId} mm`, status: 'match' });
        } else if (!Number.isNaN(pId)) {
          dimMismatches++;
          hasHardRejection = true;
          conflictingSpecs.push('innerDiameterMm');
          rejectionReasons.push(`Bore/ID mismatch: requested ${reqId} mm vs candidate ${pId} mm.`);
          differences.push({ attribute: 'Inner Diameter / Bore', requested: `${reqId} mm`, actual: `${pId} mm`, status: 'difference' });
        } else {
          missingInfo.push(`Inner diameter (${reqId} mm requested) not listed on candidate.`);
        }
      }
      if (reqOd !== undefined) {
        if (!Number.isNaN(pOd) && Math.abs(pOd - reqOd) < 0.05) {
          dimMatches++;
          matchingSpecs.push({ attribute: 'Outer Diameter', requested: `${reqOd} mm`, actual: `${pOd} mm`, status: 'match' });
        } else if (!Number.isNaN(pOd)) {
          dimMismatches++;
          hasHardRejection = true;
          conflictingSpecs.push('outerDiameterMm');
          rejectionReasons.push(`Outer diameter mismatch: requested ${reqOd} mm vs candidate ${pOd} mm.`);
          differences.push({ attribute: 'Outer Diameter', requested: `${reqOd} mm`, actual: `${pOd} mm`, status: 'difference' });
        }
      }
      if (reqW !== undefined) {
        if (!Number.isNaN(pW) && Math.abs(pW - reqW) < 0.25) {
          dimMatches++;
          matchingSpecs.push({ attribute: 'Width / Thickness', requested: `${reqW} mm`, actual: `${pW} mm`, status: 'match' });
        } else if (!Number.isNaN(pW)) {
          dimMismatches++;
          hasHardRejection = true;
          conflictingSpecs.push('widthMm');
          rejectionReasons.push(`Width mismatch: requested ${reqW} mm vs candidate ${pW} mm.`);
          differences.push({ attribute: 'Width / Thickness', requested: `${reqW} mm`, actual: `${pW} mm`, status: 'difference' });
        }
      }

      if (dimMatches === 3 && dimMismatches === 0) {
        exactDim3dHit = true;
        engineeringScore = Math.max(engineeringScore, 93);
        stage = 'Stage 5 · Exact 3D Dimensional Match';
        if (confidence === 'partial_spec_match') {
          confidence = intent.detectedSpecs.sealType ? 'exact_verified' : 'dimensional_match_verify_seal';
        }
      } else if (dimMatches >= 2 && dimMismatches === 0) {
        engineeringScore = Math.max(engineeringScore, 78);
        stage = 'Stage 5 · Partial Dimensional Match (Verify Missing Dimension)';
        hasReviewWarning = true;
      }
    }

    // HARD CONSTRAINT — Seal / Shield conflict (2RS rubber vs ZZ steel shield)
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
        engineeringScore = Math.min(100, engineeringScore + 6);
        matchingSpecs.push({
          attribute: 'Seal / Shield',
          requested: intent.detectedSpecs.sealType,
          actual: actualSeal || intent.detectedSpecs.sealType,
          status: 'match',
        });
      } else if (explicitSealConflict) {
        hasHardRejection = true;
        conflictingSpecs.push('sealType');
        const actualLabel = actualSeal || (actualIsZz ? 'ZZ (Metal Shield)' : actualIs2rs ? '2RS (Rubber Seal)' : 'Different seal');
        rejectionReasons.push(`Seal/shield conflict: requested ${intent.detectedSpecs.sealType} vs candidate ${actualLabel}. Not safe as a direct drop-in.`);
        differences.push({
          attribute: 'Seal / Shield',
          requested: intent.detectedSpecs.sealType,
          actual: actualLabel,
          status: 'difference',
        });
        confidence = 'dimensional_match_verify_seal';
      }
    } else if (part.category === 'Bearings' && specs.sealType) {
      missingInfo.push(`Seal preference (2RS rubber vs ZZ metal shield) not specified — catalog item is ${specs.sealType}.`);
      hasReviewWarning = true;
    }

    // REVIEW GATE — Radial clearance mismatch (C3 vs CN)
    if (intent.detectedSpecs.clearance) {
      const actualClr = String(specs.clearance ?? '');
      if (actualClr.toLowerCase().includes(intent.detectedSpecs.clearance.toLowerCase())) {
        engineeringScore = Math.min(100, engineeringScore + 5);
        matchingSpecs.push({ attribute: 'Radial Clearance', requested: intent.detectedSpecs.clearance, actual: actualClr, status: 'match' });
      } else if (actualClr) {
        hasReviewWarning = true;
        conflictingSpecs.push('clearance');
        differences.push({ attribute: 'Radial Clearance', requested: intent.detectedSpecs.clearance, actual: actualClr, status: 'difference' });
        confidence = 'functional_alternative_review';
      }
    } else if (part.category === 'Bearings' && specs.clearance) {
      missingInfo.push('Radial clearance (CN vs C3) not specified — verify motor operating temperature.');
    }

    // HARD CONSTRAINT — Voltage conflict
    if (intent.detectedSpecs.voltage) {
      const reqV = normalizeVoltage(intent.detectedSpecs.voltage);
      const actRaw = String(specs.coilVoltage ?? specs.voltageV ?? specs.voltage ?? specs.supplyVoltage ?? '');
      const actV = normalizeVoltage(actRaw);
      if (reqV && actV) {
        if (reqV === actV) {
          engineeringScore = Math.max(engineeringScore, 80);
          matchingSpecs.push({ attribute: 'Voltage', requested: reqV, actual: actV, status: 'match' });
        } else {
          hasHardRejection = true;
          conflictingSpecs.push('voltage');
          rejectionReasons.push(`Voltage mismatch: requested ${reqV} vs candidate ${actV}. Energizing mismatched coil/motor risks immediate failure.`);
          differences.push({ attribute: 'Voltage', requested: reqV, actual: actV, status: 'difference' });
        }
      }
    }

    // HARD CONSTRAINT — Power kW mismatch (>5% difference)
    if (intent.detectedSpecs.powerKw) {
      const reqKw = parseFloat(intent.detectedSpecs.powerKw);
      const actKw = Number(specs.powerKw ?? specs.motorPowerKw ?? NaN);
      if (!Number.isNaN(actKw) && reqKw > 0) {
        if (Math.abs(actKw - reqKw) / reqKw <= 0.05) {
          engineeringScore = Math.max(engineeringScore, 84);
          matchingSpecs.push({ attribute: 'Power Rating', requested: `${reqKw} kW`, actual: `${actKw} kW`, status: 'match' });
        } else {
          hasHardRejection = true;
          conflictingSpecs.push('powerKw');
          rejectionReasons.push(`Power mismatch: requested ${reqKw} kW vs candidate ${actKw} kW.`);
          differences.push({ attribute: 'Power Rating', requested: `${reqKw} kW`, actual: `${actKw} kW`, status: 'difference' });
        }
      }
    }

    // HARD CONSTRAINT — Pressure rating shortfall
    if (intent.detectedSpecs.pressureBar) {
      const reqBar = parseFloat(intent.detectedSpecs.pressureBar);
      const actBar = extractFirstNumber(specs.maxPressureBar ?? specs.pressureBar ?? specs.pressureRating ?? specs.workingPressureBar);
      if (actBar !== null && !Number.isNaN(reqBar)) {
        if (actBar >= reqBar) {
          engineeringScore = Math.max(engineeringScore, 78);
          matchingSpecs.push({ attribute: 'Pressure Rating', requested: `≥ ${reqBar} bar`, actual: `${actBar} bar`, status: 'match' });
        } else {
          hasHardRejection = true;
          conflictingSpecs.push('pressureBar');
          rejectionReasons.push(`Insufficient pressure rating: requested ${reqBar} bar vs candidate rated only ${actBar} bar.`);
          differences.push({ attribute: 'Pressure Rating', requested: `≥ ${reqBar} bar`, actual: `${actBar} bar`, status: 'difference' });
        }
      }
    }

    // HARD CONSTRAINT — Gearbox ratio mismatch
    if (intent.detectedSpecs.ratio) {
      const reqRatio = normalizeRatio(intent.detectedSpecs.ratio);
      const actRatio = normalizeRatio(String(specs.ratio ?? specs.reductionRatio ?? ''));
      if (reqRatio && actRatio) {
        if (reqRatio === actRatio) {
          engineeringScore = Math.max(engineeringScore, 84);
          matchingSpecs.push({ attribute: 'Gear Ratio', requested: reqRatio, actual: actRatio, status: 'match' });
        } else {
          hasHardRejection = true;
          conflictingSpecs.push('ratio');
          rejectionReasons.push(`Gearbox ratio conflict: requested ${reqRatio} vs candidate ${actRatio}.`);
          differences.push({ attribute: 'Gear Ratio', requested: reqRatio, actual: actRatio, status: 'difference' });
        }
      }
    }

    // HARD CONSTRAINT — Nominal DN size conflict
    if (intent.detectedSpecs.nominalSize) {
      const reqDn = intent.detectedSpecs.nominalSize.replace(/\s+/g, '').toUpperCase();
      const actDnRaw = String(specs.nominalSize ?? specs.size ?? part.name).match(/\bDN\s?(\d{2,4})\b/i);
      if (actDnRaw) {
        const actDn = `DN${actDnRaw[1]}`;
        if (actDn === reqDn) {
          engineeringScore = Math.max(engineeringScore, 82);
          matchingSpecs.push({ attribute: 'Nominal Size', requested: reqDn, actual: actDn, status: 'match' });
        } else {
          hasHardRejection = true;
          conflictingSpecs.push('nominalSize');
          rejectionReasons.push(`Flange/nominal size mismatch: requested ${reqDn} vs candidate ${actDn}.`);
          differences.push({ attribute: 'Nominal Size', requested: reqDn, actual: actDn, status: 'difference' });
        }
      }
    }

    // HARD CONSTRAINT — Explicit material conflict (e.g. Viton/FKM vs NBR)
    if (intent.detectedSpecs.material) {
      const reqMat = normalizeMaterialToken(intent.detectedSpecs.material);
      const specBlob = `${JSON.stringify(specs)} ${part.name}`;
      const actMat = normalizeMaterialToken(String(specs.sealMaterial ?? specs.material ?? specs.bodyMaterial ?? specBlob));
      if (reqMat && actMat) {
        if (reqMat === actMat || specBlob.toLowerCase().includes(reqMat.toLowerCase())) {
          engineeringScore = Math.min(100, engineeringScore + 6);
          matchingSpecs.push({ attribute: 'Material', requested: intent.detectedSpecs.material, actual: actMat, status: 'match' });
        } else if (
          (reqMat === 'FKM' && actMat === 'NBR') ||
          (reqMat === 'EPDM' && actMat === 'NBR') ||
          (reqMat === 'SS316' && (actMat === 'SS304' || actMat === 'CI'))
        ) {
          hasHardRejection = true;
          conflictingSpecs.push('material');
          rejectionReasons.push(`Material compatibility conflict: requested ${reqMat} vs candidate ${actMat}.`);
          differences.push({ attribute: 'Material', requested: reqMat, actual: actMat, status: 'difference' });
        }
      }
    }

    // HARD CONSTRAINT — Category mismatch when user explicitly targets category + MPN or dimensions
    if (
      intent.detectedCategory &&
      part.category !== intent.detectedCategory &&
      (intent.detectedMpnOrSku || intent.detectedDimensionsMm) &&
      !exactSkuHit &&
      !exactMpnHit &&
      !altMpnHit
    ) {
      hasHardRejection = true;
      rejectionReasons.push(`Category mismatch: requested ${intent.detectedCategory} vs candidate ${part.category}.`);
    }

    // Lexical / trigram / local vector score kept strictly SEPARATE from engineeringScore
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

    const textSimilarityScore = Math.round(
      Math.min(88, tokenRatio * 55 + vecSim * 32 + trgm * 25 + (intent.detectedCategory === part.category ? 12 : 0))
    );

    // Final compatibility classification & safeToInstall gate
    let classification: CompatibilityClassification;
    let safeToInstall = false;
    let requiresHumanVerification = false;
    let confidenceBasis = '';
    let finalScore = 0;

    if (!qNorm) {
      classification = 'exact_match';
      safeToInstall = false;
      requiresHumanVerification = true;
      finalScore = 100;
      stage = 'Catalog Browse';
      confidence = 'exact_verified';
      confidenceBasis = 'Reference catalog browse (no query constraints provided).';
    } else if (hasHardRejection) {
      // NEVER allow text similarity to override a hard engineering rejection
      classification = 'incompatible';
      safeToInstall = false;
      requiresHumanVerification = true;
      finalScore = Math.min(35, Math.max(5, Math.round(textSimilarityScore * 0.35)));
      stage = 'Rejected · Hard Engineering Constraint Failed';
      confidence = 'partial_spec_match';
      confidenceBasis = `Blocked by ${rejectionReasons.length} critical engineering mismatch(es): ${conflictingSpecs.join(', ') || 'category'}.`;
    } else if (exactSkuHit || exactMpnHit) {
      if (hasReviewWarning || differences.length > 0) {
        classification = 'partial_review_required';
        safeToInstall = false;
        requiresHumanVerification = true;
        finalScore = Math.min(86, engineeringScore);
        confidenceBasis = 'Exact model/SKU matched, but missing or differing secondary specs require engineer review.';
      } else {
        classification = exactSkuHit ? 'exact_match' : 'exact_model_match';
        safeToInstall = true;
        requiresHumanVerification = false;
        finalScore = Math.min(100, Math.round(engineeringScore * 0.86 + textSimilarityScore * 0.16));
        confidence = 'exact_verified';
        confidenceBasis = exactSkuHit ? 'Exact catalog SKU match with zero conflicting specs.' : 'Exact manufacturer part number match with zero conflicting specs.';
      }
    } else if (exactDim3dHit && !altMpnHit && !hasReviewWarning && differences.length === 0) {
      classification = 'compatible_dimensional_match';
      safeToInstall = true;
      requiresHumanVerification = false;
      finalScore = Math.min(96, Math.round(engineeringScore * 0.84 + textSimilarityScore * 0.18));
      confidence = 'exact_verified';
      confidenceBasis = 'All 3 boundary dimensions (ID/OD/Width) and requested specs match exactly.';
    } else if (altMpnHit) {
      classification = 'functional_alternative';
      safeToInstall = false;
      requiresHumanVerification = true;
      finalScore = Math.min(85, Math.round(engineeringScore * 0.82 + textSimilarityScore * 0.16));
      confidence = 'functional_alternative_review';
      confidenceBasis = 'Cross-reference alternative MPN; verify tolerances, lubrication, and mounting before installation.';
    } else if (engineeringScore >= 75) {
      classification = 'partial_review_required';
      safeToInstall = false;
      requiresHumanVerification = true;
      finalScore = Math.min(82, Math.round(engineeringScore * 0.78 + textSimilarityScore * 0.2));
      confidenceBasis = 'Partial engineering spec match; confirm missing specifications against OEM drawing.';
    } else {
      classification = 'partial_review_required';
      safeToInstall = false;
      requiresHumanVerification = true;
      finalScore = textSimilarityScore;
      stage = tokenRatio >= 0.7 ? 'Stage 4 · Full-Text & Trigram Match' : 'Stage 6 · Semantic & Category Match';
      confidenceBasis = 'Text/category similarity only — no verified MPN or 3D dimensional match.';
    }

    // Drop pure noise candidates; KEEP hard-rejected MPN/dimension look-alikes when includeIncompatible is true
    const isRejectedLookalike = hasHardRejection && (exactMpnHit || partBaseMatch || (intent.detectedDimensionsMm !== null && textSimilarityScore >= 25));
    if (qNorm && !isRejectedLookalike && finalScore < 24) continue;
    if (hasHardRejection && !includeIncompatible) continue;
    if (hasHardRejection && !isRejectedLookalike && finalScore < 18) continue;

    // Build nearby Maharashtra supplier offers with transparent ranking breakdown
    const partInv = inventory.filter((i) => i.partId === part.id);
    const offers: NearbySupplierOffer[] = partInv
      .map((inv) => {
        const sup = suppliers.find((s) => s.id === inv.supplierId);
        const dist =
          refLat !== undefined && refLng !== undefined && sup
            ? haversineDistanceKm(refLat, refLng, sup.lat, sup.lng)
            : null;
        const freshness = computeStockFreshness(inv.lastConfirmedAt, inv.status, inv.quantity);
        const isDemoRecord = Boolean(inv.isDemo || sup?.isDemo);
        const isoCertifications = sup?.isoCertifications ?? (sup?.verificationLevel && sup.verificationLevel >= 4 ? ['ISO 9001:2015'] : []);
        const isIsoCertified = sup?.isIsoCertified ?? isoCertifications.length > 0;
        const qualityRating = sup?.qualityRating ?? (sup?.verificationLevel ? Number((3.6 + sup.verificationLevel * 0.25).toFixed(1)) : 4.5);
        const ratingCount = sup?.ratingCount ?? (sup?.verificationLevel ? sup.verificationLevel * 14 : 32);
        const onTimeDeliveryRate = sup?.onTimeDeliveryRate ?? (sup?.verificationLevel ? 85 + sup.verificationLevel * 2 : 94);
        const ranking = computeSupplierRanking({
          distanceKm: dist,
          verificationLevel: sup?.verificationLevel ?? 2,
          freshnessState: freshness.state,
          status: inv.status,
          quantity: inv.quantity,
          unitPriceInr: inv.unitPriceInr,
          referencePriceInr: part.referencePriceInr,
          qualityRating,
          onTimeDeliveryRate,
          isIsoCertified,
          isDemo: isDemoRecord,
        });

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
          qualityRating,
          ratingCount,
          onTimeDeliveryRate,
          isoCertifications,
          isIsoCertified,
          isDemoSimulatedMetric: isDemoRecord,
          provenanceTier: classifyInventoryTier(inv),
          rankingScore: ranking.score,
          rankingReasons: ranking.reasons,
          isDemo: isDemoRecord,
        };
      })
      .filter((o) => {
        if (options.districtFilter && options.districtFilter !== 'All' && o.district !== options.districtFilter) return false;
        if (options.isoCertifiedOnly && !o.isIsoCertified) return false;
        if (options.minQualityRating && options.minQualityRating > 0 && o.qualityRating < options.minQualityRating) return false;
        return true;
      })
      .sort((a, b) => {
        if (options.isoCertifiedOnly || (options.minQualityRating && options.minQualityRating > 0)) {
          if (a.isIsoCertified !== b.isIsoCertified) return a.isIsoCertified ? -1 : 1;
          if (b.qualityRating !== a.qualityRating) return b.qualityRating - a.qualityRating;
        }
        const aFresh = computeStockFreshness(a.lastConfirmedAt, a.status, a.quantity).rankPenalty;
        const bFresh = computeStockFreshness(b.lastConfirmedAt, b.status, b.quantity).rankPenalty;
        const aStock = a.status === 'in_stock' ? 0 : a.status === 'low_stock' ? 1 : a.status === 'on_request' ? 2 : 3;
        const bStock = b.status === 'in_stock' ? 0 : b.status === 'low_stock' ? 1 : b.status === 'on_request' ? 2 : 3;
        const aTier = aFresh * 10 + aStock;
        const bTier = bFresh * 10 + bStock;
        if (aTier !== bTier) return aTier - bTier;
        if (a.distanceKm !== null && b.distanceKm !== null) return a.distanceKm - b.distanceKm;
        return (b.rankingScore ?? 0) - (a.rankingScore ?? 0);
      });

    if ((options.isoCertifiedOnly || (options.minQualityRating && options.minQualityRating > 0)) && offers.length === 0) {
      continue;
    }

    if (matchingSpecs.length === 0 && intent.detectedCategory === part.category) {
      matchingSpecs.push({ attribute: 'Category', requested: intent.detectedCategory, actual: part.category, status: 'match' });
    }

    const explanationParts: string[] = [];
    if (rejectionReasons.length > 0) {
      explanationParts.push(`INCOMPATIBLE: ${rejectionReasons.join(' ')}`);
    } else if (matchingSpecs.length > 0) {
      explanationParts.push(`Matched ${matchingSpecs.map((m) => `${m.attribute} (${m.actual})`).slice(0, 3).join(', ')}.`);
    }
    if (differences.length > 0 && rejectionReasons.length === 0) {
      explanationParts.push(`Review differences: ${differences.map((d) => `${d.attribute}: ${d.actual} vs requested ${d.requested}`).join('; ')}.`);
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
      matchPercentage: Math.min(100, Math.max(1, finalScore)),
      matchStage: stage,
      compatibilityConfidence: hasHardRejection
        ? 'partial_spec_match'
        : differences.length > 0 && confidence === 'exact_verified'
          ? 'dimensional_match_verify_seal'
          : confidence,
      compatibilityClassification: classification,
      safeToInstall,
      requiresHumanVerification,
      confidenceBasis,
      rejectionReasons,
      conflictingSpecs,
      textSimilarityScore,
      engineeringScore,
      matchingSpecs,
      differences,
      missingInfo,
      explanation: explanationParts.join(' '),
      nearbySuppliers: offers,
      oemEquivalents: findOemCrossBrandEquivalents(part),
    });
  }

  // Sort: compatible & exact first, review-required next, hard-rejected incompatible LAST
  const classOrder: Record<CompatibilityClassification, number> = {
    exact_match: 0,
    exact_model_match: 1,
    compatible_dimensional_match: 2,
    functional_alternative: 3,
    partial_review_required: 4,
    incompatible: 5,
  };

  scored.sort((a, b) => {
    const aOrder = classOrder[a.compatibilityClassification ?? 'partial_review_required'];
    const bOrder = classOrder[b.compatibilityClassification ?? 'partial_review_required'];
    if (aOrder !== bOrder && Math.min(aOrder, bOrder) <= 2 && Math.max(aOrder, bOrder) >= 5) {
      return aOrder - bOrder;
    }
    if ((a.compatibilityClassification === 'incompatible') !== (b.compatibilityClassification === 'incompatible')) {
      return a.compatibilityClassification === 'incompatible' ? 1 : -1;
    }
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
  'sealType',
  'pressureBar',
  'maxPressureBar',
]);

export function compareCatalogParts(parts: CatalogPart[]): PartComparisonMatrix {
  const allKeys = Array.from(new Set(parts.flatMap((p) => Object.keys(p.specifications))));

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
