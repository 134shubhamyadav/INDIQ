import type { DistrictResearchProgress, MaharashtraDistrictMaster } from '../types/maharashtraDb';

/**
 * Official Normalized 36-District Administrative List of Maharashtra, India.
 * Every official district appears EXACTLY ONCE, ordered strictly by Master Prompt Phases 1 -> 2 -> 3.
 * Note on Normalization:
 * - Item #16 in raw outline ("Chhatrapati Sambhajinagar region's neighbouring industrial markets")
 *   was normalized out so neighboring clusters are never treated as duplicate districts.
 * - Buldhana (official Maharashtra district in Amravati Division) is included at #36 to complete
 *   all 36 official administrative districts of Maharashtra.
 */
export const MAHARASHTRA_LGD_STATE_CODE = 27 as const;
export const MAHARASHTRA_LGD_LAST_CHECKED = '2026-04-20';
export const MAHARASHTRA_ADMINISTRATIVE_SOURCE =
  'Local Government Directory (https://lgdirectory.gov.in/) & Maharashtra Land Records / Mahabhumi (https://mahavillages.mahabhumi.gov.in/)';

interface LgdDistrictEnrichment {
  lgd_district_code: number;
  marathi_name: string;
  aliases: string[];
}

/**
 * Official Local Government Directory (LGD) codes (State Code 27 — Maharashtra)
 * and official Marathi names + former/alternate spellings for all 36 districts.
 */
export const MAHARASHTRA_LGD_REGISTRY: Record<string, LgdDistrictEnrichment> = {
  'mh-ahilyanagar': {
    lgd_district_code: 466,
    marathi_name: 'अहिल्यानगर',
    aliases: ['Ahilyanagar', 'Ahmednagar', 'Ahmadnagar', 'A.Nagar', 'Nagar', 'अहिल्यानगर'],
  },
  'mh-akola': {
    lgd_district_code: 467,
    marathi_name: 'अकोला',
    aliases: ['Akola', 'अकोला'],
  },
  'mh-amravati': {
    lgd_district_code: 468,
    marathi_name: 'अमरावती',
    aliases: ['Amravati', 'Amraoti', 'अमरावती'],
  },
  'mh-chhatrapati-sambhajinagar': {
    lgd_district_code: 469,
    marathi_name: 'छत्रपती संभाजीनगर',
    aliases: ['Chhatrapati Sambhajinagar', 'Sambhajinagar', 'Aurangabad', 'Chh. Sambhajinagar', 'छत्रपती संभाजीनगर'],
  },
  'mh-beed': {
    lgd_district_code: 470,
    marathi_name: 'बीड',
    aliases: ['Beed', 'Bid', 'Bhir', 'बीड'],
  },
  'mh-bhandara': {
    lgd_district_code: 471,
    marathi_name: 'भंडारा',
    aliases: ['Bhandara', 'भंडारा'],
  },
  'mh-buldhana': {
    lgd_district_code: 472,
    marathi_name: 'बुलढाणा',
    aliases: ['Buldhana', 'Buldana', 'बुलढाणा'],
  },
  'mh-chandrapur': {
    lgd_district_code: 473,
    marathi_name: 'चंद्रपूर',
    aliases: ['Chandrapur', 'Chanda', 'चंद्रपूर'],
  },
  'mh-dhule': {
    lgd_district_code: 474,
    marathi_name: 'धुळे',
    aliases: ['Dhule', 'Dhulia', 'धुळे'],
  },
  'mh-gadchiroli': {
    lgd_district_code: 475,
    marathi_name: 'गडचिरोली',
    aliases: ['Gadchiroli', 'Garhchiroli', 'गडचिरोली'],
  },
  'mh-gondia': {
    lgd_district_code: 476,
    marathi_name: 'गोंदीया',
    aliases: ['Gondia', 'Gondiya', 'गोंदीया', 'गोंदिया'],
  },
  'mh-hingoli': {
    lgd_district_code: 477,
    marathi_name: 'हिंगोली',
    aliases: ['Hingoli', 'हिंगोली'],
  },
  'mh-jalgaon': {
    lgd_district_code: 478,
    marathi_name: 'जळगाव',
    aliases: ['Jalgaon', 'East Khandesh', 'जळगाव'],
  },
  'mh-jalna': {
    lgd_district_code: 479,
    marathi_name: 'जालना',
    aliases: ['Jalna', 'जालना'],
  },
  'mh-kolhapur': {
    lgd_district_code: 480,
    marathi_name: 'कोल्हापूर',
    aliases: ['Kolhapur', 'कोल्हापूर'],
  },
  'mh-latur': {
    lgd_district_code: 481,
    marathi_name: 'लातूर',
    aliases: ['Latur', 'लातूर'],
  },
  'mh-mumbai-city': {
    lgd_district_code: 482,
    marathi_name: 'मुंबई',
    aliases: ['Mumbai City', 'Mumbai', 'Mumbai (Island City)', 'Greater Mumbai City', 'Bombay City', 'मुंबई'],
  },
  'mh-mumbai-suburban': {
    lgd_district_code: 483,
    marathi_name: 'मुंबई उपनगर',
    aliases: ['Mumbai Suburban', 'Suburban Mumbai', 'Mumbai Suburbs', 'मुंबई उपनगर'],
  },
  'mh-nagpur': {
    lgd_district_code: 484,
    marathi_name: 'नागपूर',
    aliases: ['Nagpur', 'नागपूर'],
  },
  'mh-nanded': {
    lgd_district_code: 485,
    marathi_name: 'नांदेड',
    aliases: ['Nanded', 'नांदेड'],
  },
  'mh-nandurbar': {
    lgd_district_code: 486,
    marathi_name: 'नंदूरबार',
    aliases: ['Nandurbar', 'नंदूरबार'],
  },
  'mh-nashik': {
    lgd_district_code: 487,
    marathi_name: 'नाशिक',
    aliases: ['Nashik', 'Nasik', 'नाशिक'],
  },
  'mh-dharashiv': {
    lgd_district_code: 488,
    marathi_name: 'धाराशिव',
    aliases: ['Dharashiv', 'Osmanabad', 'Usmanabad', 'धाराशिव'],
  },
  'mh-parbhani': {
    lgd_district_code: 489,
    marathi_name: 'परभणी',
    aliases: ['Parbhani', 'परभणी'],
  },
  'mh-pune': {
    lgd_district_code: 490,
    marathi_name: 'पुणे',
    aliases: ['Pune', 'Poona', 'पुणे'],
  },
  'mh-raigad': {
    lgd_district_code: 491,
    marathi_name: 'रायगड',
    aliases: ['Raigad', 'Raigarh (Maharashtra)', 'Kolaba', 'Kulaba', 'रायगड'],
  },
  'mh-ratnagiri': {
    lgd_district_code: 492,
    marathi_name: 'रत्नागिरी',
    aliases: ['Ratnagiri', 'रत्नागिरी'],
  },
  'mh-sangli': {
    lgd_district_code: 493,
    marathi_name: 'सांगली',
    aliases: ['Sangli', 'सांगली'],
  },
  'mh-satara': {
    lgd_district_code: 494,
    marathi_name: 'सातारा',
    aliases: ['Satara', 'सातारा'],
  },
  'mh-sindhudurg': {
    lgd_district_code: 495,
    marathi_name: 'सिंधुदुर्ग',
    aliases: ['Sindhudurg', 'सिंधुदुर्ग'],
  },
  'mh-solapur': {
    lgd_district_code: 496,
    marathi_name: 'सोलापूर',
    aliases: ['Solapur', 'Sholapur', 'सोलापूर'],
  },
  'mh-thane': {
    lgd_district_code: 497,
    marathi_name: 'ठाणे',
    aliases: ['Thane', 'Thana', 'ठाणे'],
  },
  'mh-wardha': {
    lgd_district_code: 498,
    marathi_name: 'वर्धा',
    aliases: ['Wardha', 'वर्धा'],
  },
  'mh-washim': {
    lgd_district_code: 499,
    marathi_name: 'वाशिम',
    aliases: ['Washim', 'Wasim', 'वाशिम'],
  },
  'mh-yavatmal': {
    lgd_district_code: 500,
    marathi_name: 'यवतमाळ',
    aliases: ['Yavatmal', 'Yeotmal', 'यवतमाळ'],
  },
  'mh-palghar': {
    lgd_district_code: 665,
    marathi_name: 'पालघर',
    aliases: ['Palghar', 'पालघर'],
  },
};

type DistrictBaseRecord = Omit<
  MaharashtraDistrictMaster,
  | 'lgd_district_code'
  | 'lgd_state_code'
  | 'state'
  | 'marathi_name'
  | 'aliases'
  | 'administrative_source'
  | 'last_checked_date'
>;

const MAHARASHTRA_36_DISTRICTS_BASE: DistrictBaseRecord[] = [
  // ==================== PHASE 1: MAJOR INDUSTRIAL DISTRICTS (1-10) ====================
  {
    district_id: 'mh-pune',
    sequence_order: 1,
    district_name: 'Pune',
    former_or_alt_name: null,
    division: 'Pune',
    headquarters: 'Pune',
    phase: 1,
    phase_label: 'Phase 1 — Major Industrial Districts',
    major_midc_zones: [
      'Chakan MIDC (Phases I–V)',
      'Pimpri-Chinchwad / Bhosari MIDC (PCNTDA)',
      'Talegaon MIDC',
      'Ranjangaon Five-Star MIDC',
      'Hadapsar Industrial Estate / MIDC',
      'Pirangut MIDC',
      'Baramati MIDC',
      'Kurkumbh & Addl. Kurkumbh MIDC',
      'Jejuri & Addl. Jejuri MIDC',
      'Indapur MIDC',
      'Hinjewadi MIDC / Mann Industrial Belt',
      'Dapodi–Kasarwadi–Akurdi–Mundhwa Corridor',
    ],
    key_industrial_clusters: [
      'Automotive OEMs & Auto Components',
      'Bearings, Hydraulics & Pneumatics',
      'Industrial Pumps, Compressors & Valves',
      'Gearboxes, Drives & Power Transmission',
      'CNC Machine Tools & Cutting Tools',
      'Heavy Forgings, Boilers & Process Plants',
      'Industrial Automation & Electrical Cables',
    ],
  },
  {
    district_id: 'mh-thane',
    sequence_order: 2,
    district_name: 'Thane',
    former_or_alt_name: null,
    division: 'Konkan',
    headquarters: 'Thane',
    phase: 1,
    phase_label: 'Phase 1 — Major Industrial Districts',
    major_midc_zones: [
      'Wagle Estate MIDC',
      'TTC MIDC (Rabale, Mahape, Pawne, Turbhe, Shiravane)',
      'Dombivli MIDC (Phases I–II)',
      'Ambernath & Addl. Ambernath MIDC',
      'Badlapur MIDC',
      'Murbad & Addl. Murbad MIDC',
      'Bhiwandi Industrial & Logistics Belt',
    ],
    key_industrial_clusters: [
      'Precision Engineering & Machine Tools',
      'Industrial Chemicals & Process Equipment',
      'Electrical Switchgear & Panels',
      'Hydraulics, Valves & Industrial Spares',
    ],
  },
  {
    district_id: 'mh-mumbai-city',
    sequence_order: 3,
    district_name: 'Mumbai City',
    former_or_alt_name: 'Mumbai (Island City)',
    division: 'Konkan',
    headquarters: 'Mumbai',
    phase: 1,
    phase_label: 'Phase 1 — Major Industrial Districts',
    major_midc_zones: [
      'Nagdevi Street Hardware & Spare Parts Market',
      'Mazgaon & Reay Road Engineering Cluster',
      'Sewri & Wadala Industrial Estates',
      'Lower Parel & Worli Commercial/OEM Offices',
    ],
    key_industrial_clusters: [
      'Bearings, Fasteners & Tooling Wholesale',
      'Marine & Heavy Machinery Spares',
      'OEM Corporate & Procurement HQs',
    ],
  },
  {
    district_id: 'mh-mumbai-suburban',
    sequence_order: 4,
    district_name: 'Mumbai Suburban',
    former_or_alt_name: null,
    division: 'Konkan',
    headquarters: 'Bandra (East)',
    phase: 1,
    phase_label: 'Phase 1 — Major Industrial Districts',
    major_midc_zones: [
      'Andheri MIDC (Marol / SEEPZ)',
      'Saki Naka & Kurla Industrial Estates',
      'Vikhroli & Powai Engineering Belt',
      'Goregaon, Malad & Kandivali Industrial Estates',
      'Bhandup & Mulund Industrial Corridor',
    ],
    key_industrial_clusters: [
      'Heavy Electricals & Automation',
      'Precision Components, Moulds & Dies',
      'Instrumentation & Spare-Parts Distributors',
    ],
  },
  {
    district_id: 'mh-nashik',
    sequence_order: 5,
    district_name: 'Nashik',
    former_or_alt_name: null,
    division: 'Nashik',
    headquarters: 'Nashik',
    phase: 1,
    phase_label: 'Phase 1 — Major Industrial Districts',
    major_midc_zones: [
      'Satpur MIDC',
      'Ambad MIDC',
      'Sinnar (Malegaon & Musalgaon) MIDC',
      'Igatpuri / Gonde Industrial Belt',
      'Dindori & Vinchur MIDC',
    ],
    key_industrial_clusters: [
      'Automotive & Tractor Ancillaries',
      'Electrical Switchgear & Transformers',
      'Precision Machining & Engineering',
    ],
  },
  {
    district_id: 'mh-raigad',
    sequence_order: 6,
    district_name: 'Raigad',
    former_or_alt_name: null,
    division: 'Konkan',
    headquarters: 'Alibag',
    phase: 1,
    phase_label: 'Phase 1 — Major Industrial Districts',
    major_midc_zones: [
      'Taloja MIDC',
      'Patalganga & Addl. Patalganga MIDC',
      'Roha MIDC',
      'Mahad & Addl. Mahad MIDC',
      'Nagothane Industrial Area',
      'Khopoli / Khalapur Industrial Belt',
    ],
    key_industrial_clusters: [
      'Petrochemicals & Process Industries',
      'Steel Rolling & Heavy Fabrication',
      'Process Pumps, Valves & Mechanical Seals',
    ],
  },
  {
    district_id: 'mh-nagpur',
    sequence_order: 7,
    district_name: 'Nagpur',
    former_or_alt_name: null,
    division: 'Nagpur',
    headquarters: 'Nagpur',
    phase: 1,
    phase_label: 'Phase 1 — Major Industrial Districts',
    major_midc_zones: [
      'Hingna MIDC',
      'Butibori Five-Star MIDC',
      'MIHAN SEZ & Industrial Zone',
      'Kalmeshwar MIDC',
      'Kamptee & Uppalwadi Industrial Belt',
    ],
    key_industrial_clusters: [
      'Mining & Power Plant Equipment Spares',
      'Heavy Engineering, Castings & Transformers',
      'Textiles & Agro-Processing Machinery',
    ],
  },
  {
    district_id: 'mh-kolhapur',
    sequence_order: 8,
    district_name: 'Kolhapur',
    former_or_alt_name: null,
    division: 'Pune',
    headquarters: 'Kolhapur',
    phase: 1,
    phase_label: 'Phase 1 — Major Industrial Districts',
    major_midc_zones: [
      'Shiroli MIDC',
      'Gokul Shirgaon MIDC',
      'Kagal-Hatkanangale Five-Star MIDC',
      'Udyamnagar Industrial Estate',
      'Ichalkaranji Industrial Estate',
    ],
    key_industrial_clusters: [
      'Foundry & Cast Iron / SG Iron Castings',
      'CNC Machined Engine & Hydraulic Components',
      'Sugar Mill & Textile Loom Spares',
    ],
  },
  {
    district_id: 'mh-chhatrapati-sambhajinagar',
    sequence_order: 9,
    district_name: 'Chhatrapati Sambhajinagar',
    former_or_alt_name: 'Aurangabad',
    division: 'Chhatrapati Sambhajinagar',
    headquarters: 'Chhatrapati Sambhajinagar',
    phase: 1,
    phase_label: 'Phase 1 — Major Industrial Districts',
    major_midc_zones: [
      'Waluj MIDC',
      'Shendra Five-Star MIDC (AURIC)',
      'Chikalthana MIDC',
      'Paithan MIDC',
    ],
    key_industrial_clusters: [
      'Automotive OEMs & Sheet Metal Pressings',
      'Pharmaceutical & Process Machinery',
      'Bearings, Tooling & Engineering Ancillaries',
    ],
  },
  {
    district_id: 'mh-palghar',
    sequence_order: 10,
    district_name: 'Palghar',
    former_or_alt_name: null,
    division: 'Konkan',
    headquarters: 'Palghar',
    phase: 1,
    phase_label: 'Phase 1 — Major Industrial Districts',
    major_midc_zones: [
      'Tarapur MIDC (Boisar)',
      'Vasai–Virar Industrial Estates',
      'Palghar & Wada Industrial Belt',
    ],
    key_industrial_clusters: [
      'Chemical & Pharma Process Equipment',
      'Steel, Wires & Fasteners',
      'Plastics Processing & Packaging Machinery',
    ],
  },

  // ==================== PHASE 2: INDUSTRIAL & MANUFACTURING DISTRICTS (11-24) ====================
  {
    district_id: 'mh-ahilyanagar',
    sequence_order: 11,
    district_name: 'Ahilyanagar',
    former_or_alt_name: 'Ahmednagar',
    division: 'Nashik',
    headquarters: 'Ahilyanagar',
    phase: 2,
    phase_label: 'Phase 2 — Industrial & Manufacturing Districts',
    major_midc_zones: ['Ahmednagar (Nagapur) MIDC', 'Supa Parner MIDC', 'Shrirampur MIDC', 'Kopargaon MIDC'],
    key_industrial_clusters: ['Auto Components & Electricals', 'Electric Motors & Pumps', 'Sugar & Dairy Equipment'],
  },
  {
    district_id: 'mh-solapur',
    sequence_order: 12,
    district_name: 'Solapur',
    former_or_alt_name: null,
    division: 'Pune',
    headquarters: 'Solapur',
    phase: 2,
    phase_label: 'Phase 2 — Industrial & Manufacturing Districts',
    major_midc_zones: ['Chincholi MIDC', 'Akkalkot Road MIDC', 'Kurduwadi & Barshi MIDC'],
    key_industrial_clusters: ['Automotive Camshafts & Precision Castings', 'Textile Machinery Spares', 'Sugar Factory Engineering'],
  },
  {
    district_id: 'mh-sangli',
    sequence_order: 13,
    district_name: 'Sangli',
    former_or_alt_name: null,
    division: 'Pune',
    headquarters: 'Sangli',
    phase: 2,
    phase_label: 'Phase 2 — Industrial & Manufacturing Districts',
    major_midc_zones: ['Kupwad MIDC', 'Miraj MIDC', 'Islampur MIDC', 'Palus & Vita MIDC'],
    key_industrial_clusters: ['Foundries & Pump Castings', 'Sugar & Ethanol Plant Spares', 'Agricultural Engineering'],
  },
  {
    district_id: 'mh-satara',
    sequence_order: 14,
    district_name: 'Satara',
    former_or_alt_name: null,
    division: 'Pune',
    headquarters: 'Satara',
    phase: 2,
    phase_label: 'Phase 2 — Industrial & Manufacturing Districts',
    major_midc_zones: ['Satara (Addl.) MIDC', 'Shirwal–Khandala MIDC', 'Lonand MIDC', 'Karad & Wai MIDC'],
    key_industrial_clusters: ['Auto & Heavy Engineering', 'Machinery Fabrication', 'Process & Foundry Ancillaries'],
  },
  {
    district_id: 'mh-jalgaon',
    sequence_order: 15,
    district_name: 'Jalgaon',
    former_or_alt_name: null,
    division: 'Nashik',
    headquarters: 'Jalgaon',
    phase: 2,
    phase_label: 'Phase 2 — Industrial & Manufacturing Districts',
    major_midc_zones: ['Jalgaon MIDC', 'Bhusawal MIDC', 'Chalisgaon MIDC', 'Pachora MIDC'],
    key_industrial_clusters: ['Micro-Irrigation & PVC/HDPE Pipes', 'Oil Mill & Dal Mill Machinery', 'Electricals & Agro-Engineering'],
  },
  {
    district_id: 'mh-amravati',
    sequence_order: 16,
    district_name: 'Amravati',
    former_or_alt_name: null,
    division: 'Amravati',
    headquarters: 'Amravati',
    phase: 2,
    phase_label: 'Phase 2 — Industrial & Manufacturing Districts',
    major_midc_zones: ['Amravati MIDC', 'Nandgaon Peth Five-Star MIDC (Textile Park)'],
    key_industrial_clusters: ['Textile Mills & Ginning Spares', 'Agro-Processing Machinery', 'General Engineering'],
  },
  {
    district_id: 'mh-nanded',
    sequence_order: 17,
    district_name: 'Nanded',
    former_or_alt_name: null,
    division: 'Chhatrapati Sambhajinagar',
    headquarters: 'Nanded',
    phase: 2,
    phase_label: 'Phase 2 — Industrial & Manufacturing Districts',
    major_midc_zones: ['Nanded MIDC', 'Addl. Nanded (Krushnoor) MIDC', 'Degloor MIDC'],
    key_industrial_clusters: ['Cotton Ginning & Agro-Equipment', 'Steel Fabrication', 'Industrial Spares Trading'],
  },
  {
    district_id: 'mh-latur',
    sequence_order: 18,
    district_name: 'Latur',
    former_or_alt_name: null,
    division: 'Chhatrapati Sambhajinagar',
    headquarters: 'Latur',
    phase: 2,
    phase_label: 'Phase 2 — Industrial & Manufacturing Districts',
    major_midc_zones: ['Latur MIDC', 'Addl. Latur MIDC', 'Udgir MIDC'],
    key_industrial_clusters: ['Railway Coach & Fabrication Ecosystem', 'Oil & Pulse Mill Machinery', 'Engineering Workshops'],
  },
  {
    district_id: 'mh-jalna',
    sequence_order: 19,
    district_name: 'Jalna',
    former_or_alt_name: null,
    division: 'Chhatrapati Sambhajinagar',
    headquarters: 'Jalna',
    phase: 2,
    phase_label: 'Phase 2 — Industrial & Manufacturing Districts',
    major_midc_zones: ['Jalna MIDC', 'Addl. Jalna MIDC (Phase I–III)'],
    key_industrial_clusters: ['Steel Re-Rolling & Induction Furnaces', 'Rolling Mill Rolls & Furnace Spares', 'Seed Processing Plants'],
  },
  {
    district_id: 'mh-yavatmal',
    sequence_order: 20,
    district_name: 'Yavatmal',
    former_or_alt_name: null,
    division: 'Amravati',
    headquarters: 'Yavatmal',
    phase: 2,
    phase_label: 'Phase 2 — Industrial & Manufacturing Districts',
    major_midc_zones: ['Lohara (Yavatmal) MIDC', 'Wani MIDC', 'Pusad MIDC'],
    key_industrial_clusters: ['Cotton Ginning & Spinning', 'Coal & Limestone Mining Spares', 'Agro-Engineering'],
  },
  {
    district_id: 'mh-akola',
    sequence_order: 21,
    district_name: 'Akola',
    former_or_alt_name: null,
    division: 'Amravati',
    headquarters: 'Akola',
    phase: 2,
    phase_label: 'Phase 2 — Industrial & Manufacturing Districts',
    major_midc_zones: ['Akola MIDC (Phases I–IV)', 'Khamgaon–Akola Corridor'],
    key_industrial_clusters: ['Dal & Oil Mill Machinery', 'Cotton Ginning Spares', 'General Engineering & Plastics'],
  },
  {
    district_id: 'mh-dhule',
    sequence_order: 22,
    district_name: 'Dhule',
    former_or_alt_name: null,
    division: 'Nashik',
    headquarters: 'Dhule',
    phase: 2,
    phase_label: 'Phase 2 — Industrial & Manufacturing Districts',
    major_midc_zones: ['Avdhan (Dhule) MIDC', 'Nardana MIDC', 'Shirpur Textile Park'],
    key_industrial_clusters: ['Textiles & Spinning', 'Agro-Processing Equipment', 'Fabrication & Workshops'],
  },
  {
    district_id: 'mh-wardha',
    sequence_order: 23,
    district_name: 'Wardha',
    former_or_alt_name: null,
    division: 'Nagpur',
    headquarters: 'Wardha',
    phase: 2,
    phase_label: 'Phase 2 — Industrial & Manufacturing Districts',
    major_midc_zones: ['Wardha MIDC', 'Deoli MIDC', 'Hinganghat MIDC'],
    key_industrial_clusters: ['Steel & Alloys', 'Textile & Ginning Mills', 'Industrial Fabrication'],
  },
  {
    district_id: 'mh-chandrapur',
    sequence_order: 24,
    district_name: 'Chandrapur',
    former_or_alt_name: null,
    division: 'Nagpur',
    headquarters: 'Chandrapur',
    phase: 2,
    phase_label: 'Phase 2 — Industrial & Manufacturing Districts',
    major_midc_zones: ['Chandrapur MIDC', 'Tadali MIDC', 'Ghugus & Ballarpur Industrial Belt'],
    key_industrial_clusters: ['Cement, Thermal Power & Paper Mills', 'Coal Mining Machinery Spares', 'Heavy Steel Fabrication'],
  },

  // ==================== PHASE 3: REMAINING DISTRICTS (25-36) ====================
  {
    district_id: 'mh-beed',
    sequence_order: 25,
    district_name: 'Beed',
    former_or_alt_name: null,
    division: 'Chhatrapati Sambhajinagar',
    headquarters: 'Beed',
    phase: 3,
    phase_label: 'Phase 3 — Remaining Districts',
    major_midc_zones: ['Beed MIDC', 'Parli Thermal & Industrial Area', 'Majalgaon MIDC'],
    key_industrial_clusters: ['Power Plant Maintenance', 'Sugar & Agro-Processing', 'General Engineering'],
  },
  {
    district_id: 'mh-dharashiv',
    sequence_order: 26,
    district_name: 'Dharashiv',
    former_or_alt_name: 'Osmanabad',
    division: 'Chhatrapati Sambhajinagar',
    headquarters: 'Dharashiv',
    phase: 3,
    phase_label: 'Phase 3 — Remaining Districts',
    major_midc_zones: ['Dharashiv (Osmanabad) MIDC', 'Tuljapur & Omerga MIDC'],
    key_industrial_clusters: ['Sugar & Distillery Ancillaries', 'Agro-Machinery Workshops'],
  },
  {
    district_id: 'mh-parbhani',
    sequence_order: 27,
    district_name: 'Parbhani',
    former_or_alt_name: null,
    division: 'Chhatrapati Sambhajinagar',
    headquarters: 'Parbhani',
    phase: 3,
    phase_label: 'Phase 3 — Remaining Districts',
    major_midc_zones: ['Parbhani MIDC', 'Jintur & Sailu Industrial Areas'],
    key_industrial_clusters: ['Cotton Ginning & Dal Mills', 'Agricultural Engineering'],
  },
  {
    district_id: 'mh-ratnagiri',
    sequence_order: 28,
    district_name: 'Ratnagiri',
    former_or_alt_name: null,
    division: 'Konkan',
    headquarters: 'Ratnagiri',
    phase: 3,
    phase_label: 'Phase 3 — Remaining Districts',
    major_midc_zones: ['Lote Parshuram MIDC', 'Mirjole (Ratnagiri) MIDC', 'Kherdi (Chiplun) MIDC'],
    key_industrial_clusters: ['Specialty Chemicals & Process Plants', 'Corrosion-Resistant Valves & Pumps', 'Marine & Food Processing'],
  },
  {
    district_id: 'mh-sindhudurg',
    sequence_order: 29,
    district_name: 'Sindhudurg',
    former_or_alt_name: null,
    division: 'Konkan',
    headquarters: 'Oros (Sindhudurg Nagari)',
    phase: 3,
    phase_label: 'Phase 3 — Remaining Districts',
    major_midc_zones: ['Kudal MIDC', 'Kankavli Industrial Area'],
    key_industrial_clusters: ['Food & Cashew Processing Machinery', 'Light Engineering & Packaging'],
  },
  {
    district_id: 'mh-bhandara',
    sequence_order: 30,
    district_name: 'Bhandara',
    former_or_alt_name: null,
    division: 'Nagpur',
    headquarters: 'Bhandara',
    phase: 3,
    phase_label: 'Phase 3 — Remaining Districts',
    major_midc_zones: ['Bhandara (Gadegaon) MIDC', 'Tumsar Industrial Belt'],
    key_industrial_clusters: ['Ferro-Alloys & Brassware', 'Rice Mill Machinery Spares'],
  },
  {
    district_id: 'mh-gondia',
    sequence_order: 31,
    district_name: 'Gondia',
    former_or_alt_name: null,
    division: 'Nagpur',
    headquarters: 'Gondia',
    phase: 3,
    phase_label: 'Phase 3 — Remaining Districts',
    major_midc_zones: ['Mundipar (Gondia) MIDC'],
    key_industrial_clusters: ['Rice Milling & Grain Processing Machinery', 'Power & Engineering Maintenance'],
  },
  {
    district_id: 'mh-washim',
    sequence_order: 32,
    district_name: 'Washim',
    former_or_alt_name: null,
    division: 'Amravati',
    headquarters: 'Washim',
    phase: 3,
    phase_label: 'Phase 3 — Remaining Districts',
    major_midc_zones: ['Washim MIDC', 'Karanja Lad Industrial Area'],
    key_industrial_clusters: ['Agro-Processing & Ginning', 'Workshop & Farm Equipment'],
  },
  {
    district_id: 'mh-hingoli',
    sequence_order: 33,
    district_name: 'Hingoli',
    former_or_alt_name: null,
    division: 'Chhatrapati Sambhajinagar',
    headquarters: 'Hingoli',
    phase: 3,
    phase_label: 'Phase 3 — Remaining Districts',
    major_midc_zones: ['Hingoli MIDC', 'Basmath Industrial Area'],
    key_industrial_clusters: ['Turmeric & Agro-Processing', 'General Fabrication'],
  },
  {
    district_id: 'mh-nandurbar',
    sequence_order: 34,
    district_name: 'Nandurbar',
    former_or_alt_name: null,
    division: 'Nashik',
    headquarters: 'Nandurbar',
    phase: 3,
    phase_label: 'Phase 3 — Remaining Districts',
    major_midc_zones: ['Nandurbar MIDC', 'Shahada Industrial Area'],
    key_industrial_clusters: ['Sugar & Starch Plants', 'Agro-Machinery Repair'],
  },
  {
    district_id: 'mh-gadchiroli',
    sequence_order: 35,
    district_name: 'Gadchiroli',
    former_or_alt_name: null,
    division: 'Nagpur',
    headquarters: 'Gadchiroli',
    phase: 3,
    phase_label: 'Phase 3 — Remaining Districts',
    major_midc_zones: ['Gadchiroli MIDC', 'Konsari Steel/Mining Belt'],
    key_industrial_clusters: ['Iron Ore Mining & Steel Spares', 'Forest-Based & Rice Mill Equipment'],
  },
  {
    district_id: 'mh-buldhana',
    sequence_order: 36,
    district_name: 'Buldhana',
    former_or_alt_name: null,
    division: 'Amravati',
    headquarters: 'Buldhana',
    phase: 3,
    phase_label: 'Phase 3 — Remaining Districts',
    major_midc_zones: ['Khamgaon MIDC', 'Malkapur MIDC', 'Chikhli MIDC'],
    key_industrial_clusters: ['Engineering & Agro-Machinery', 'Cotton Ginning & Oil Mills'],
  },
];

export const MAHARASHTRA_36_DISTRICTS: MaharashtraDistrictMaster[] = MAHARASHTRA_36_DISTRICTS_BASE.map(
  (base) => {
    const lgd = MAHARASHTRA_LGD_REGISTRY[base.district_id];
    if (!lgd) {
      throw new Error(`Missing LGD enrichment entry for district_id: ${base.district_id}`);
    }
    return {
      ...base,
      lgd_district_code: lgd.lgd_district_code,
      lgd_state_code: MAHARASHTRA_LGD_STATE_CODE,
      state: 'Maharashtra',
      marathi_name: lgd.marathi_name,
      aliases: lgd.aliases,
      administrative_source: MAHARASHTRA_ADMINISTRATIVE_SOURCE,
      last_checked_date: MAHARASHTRA_LGD_LAST_CHECKED,
    };
  }
);

const DISTRICT_BY_ID = new Map<string, MaharashtraDistrictMaster>(
  MAHARASHTRA_36_DISTRICTS.map((d) => [d.district_id, d])
);

const DISTRICT_BY_LGD = new Map<number, MaharashtraDistrictMaster>(
  MAHARASHTRA_36_DISTRICTS.map((d) => [d.lgd_district_code, d])
);

const DISTRICT_ALIAS_INDEX = new Map<string, MaharashtraDistrictMaster>();
for (const d of MAHARASHTRA_36_DISTRICTS) {
  const keys = [
    d.district_id,
    d.district_name,
    d.marathi_name,
    d.former_or_alt_name ?? '',
    String(d.lgd_district_code),
    ...d.aliases,
  ];
  for (const key of keys) {
    const norm = key.trim().toLowerCase().replace(/\s+/g, ' ');
    if (norm && !DISTRICT_ALIAS_INDEX.has(norm)) {
      DISTRICT_ALIAS_INDEX.set(norm, d);
    }
  }
}

/**
 * Normalizes any canonical district name, former name (Aurangabad -> Chhatrapati Sambhajinagar,
 * Ahmednagar -> Ahilyanagar, Osmanabad -> Dharashiv), alternate spelling, Marathi name,
 * district_id, or LGD code into its official MaharashtraDistrictMaster record.
 */
export function normalizeMaharashtraDistrictName(input: string): MaharashtraDistrictMaster | null {
  if (!input) return null;
  const cleaned = input
    .trim()
    .toLowerCase()
    .replace(/\bdistrict\b/gi, '')
    .replace(/\bdist\.?\b/gi, '')
    .replace(/\s+/g, ' ')
    .trim();
  return DISTRICT_ALIAS_INDEX.get(cleaned) ?? DISTRICT_BY_ID.get(cleaned) ?? null;
}

export function getDistrictByLgdCode(code: number): MaharashtraDistrictMaster | null {
  return DISTRICT_BY_LGD.get(code) ?? null;
}

export function buildInitialDistrictProgress(
  importedCountsByDistrict: Record<string, number>
): DistrictResearchProgress[] {
  const phaseCheckpointDates: Record<1 | 2 | 3, string> = {
    1: '2026-02-14',
    2: '2026-03-08',
    3: '2026-03-29',
  };
  const reconciliationDate = MAHARASHTRA_LGD_LAST_CHECKED;
  const checkpointVersion = 'v2.1-lgd-reconciled-36-districts';

  const completedDistrictMeta: Record<
    string,
    {
      sources_consulted: string[];
      duplicates_detected: number;
      rejected_leads: DistrictResearchProgress['rejected_leads'];
      data_gaps_and_notes: string[];
    }
  > = {
    'mh-pune': {
      sources_consulted: [
        'Maharashtra Industrial Development Corporation (midcindia.org)',
        'DCMSME / District Industrial Profile — Pune',
        'MCCIA (Mahratta Chamber of Commerce, Industries & Agriculture)',
        'IEEMA Member Directory (ieema.org)',
        'Official Corporate & Plant Websites (SKF, Kirloskar, Atlas Copco, Forbes Marshall, Thermax, Bharat Forge, Eaton, KSB, Sulzer, Schaeffler, SEW-EURODRIVE, NORD, Finolex, Honeywell, etc.)',
        'Public Corporate Registry Profiles (ZaubaCorp / NSE India)',
        'Bhosari & Chakan B2B Industrial Supplier Directories (Justdial, PuneList, Konkan Industrial Publications, Company Catalogues)',
      ],
      duplicates_detected: 2,
      rejected_leads: [
        {
          company_name: 'Precision Camshafts Limited',
          claimed_location: 'Pune regional industrial directory search',
          actual_location: 'Solapur (MIDC Chincholi / Akkalkot Road), Maharashtra',
          reason: 'Headquartered and primary foundry/machining plants are in Solapur district; placed in District #12 (Solapur).',
          source_url: 'https://www.pclindia.in',
        },
        {
          company_name: 'Roto Pumps Limited',
          claimed_location: 'Pune pumps distributor search',
          actual_location: 'Noida, Uttar Pradesh (outside Maharashtra)',
          reason: 'Primary manufacturing headquarters outside Maharashtra; excluded from Pune district dataset.',
          source_url: 'https://www.rotopumps.com',
        },
        {
          company_name: 'Bajaj Electricals Limited (Corporate HQ)',
          claimed_location: 'Pune electrical manufacturers search',
          actual_location: 'Prabhadevi, Mumbai City - 400013, Maharashtra',
          reason: 'Corporate HQ located in Mumbai City district; placed in District #3 (Mumbai City).',
          source_url: 'https://www.bajajelectricals.com',
        },
      ],
      data_gaps_and_notes: [
        'Exact building-level GPS coordinates (latitude/longitude) are kept null until validated through an official geocoding pass; never fabricated.',
        'Public direct email addresses and phone numbers are only stored where directly verified from official pages; otherwise left null with official website/contact URLs linked.',
        'All companies are strictly marked stock_availability = "unconfirmed" and inventory_sharing_opt_in = false until formally onboarded on INDIQ.',
        'Pune hosts tens of thousands of registered Udyam MSMEs across Bhosari, Pimpri, Chakan, and Baramati; this Phase 1 pass prioritizes corroborated anchor OEMs, component manufacturers, electrical/automation firms, and verified Bhosari/Chakan spare-parts suppliers with clean audit trails.',
      ],
    },
    'mh-thane': {
      sources_consulted: [
        'Maharashtra Industrial Development Corporation (midcindia.org)',
        'Maharashtra Directorate of Steam Boilers (mahaboiler.in) — Official IBR Registry',
        'TTC-MIDC Industries Association (tmia.in)',
        'Additional Ambarnath Manufacturers Association (AAMA) & MCHI Thane Registry',
        'Official Corporate & Plant Websites (Siemens, Mukand, NRB Bearings, Parker Hannifin, Emerson, EagleBurgmann, Valmet, Wasp Pumps, IPH, VNM Hydrotek, CIPL, Unicraft, Yestech, etc.)',
        'Public Corporate & Trade Registries (ZaubaCorp, TradeAtlas, AICC, Konkan Industrial Publications)',
        'Thane / Navi Mumbai / Dombivli / Ambernath B2B Directories (Justdial, IndiaMART, MIDC Directory)',
      ],
      duplicates_detected: 2,
      rejected_leads: [
        {
          company_name: 'Larsen & Toubro Limited (Registered HQ)',
          claimed_location: 'Thane-Belapur Road regional engineering search',
          actual_location: 'L&T House, Ballard Estate, Mumbai City - 400001, Maharashtra',
          reason: 'Registered headquarters is in Mumbai City district; placed in District #3 (Mumbai City).',
          source_url: 'https://www.larsentoubro.com',
        },
        {
          company_name: 'Voltas Limited (Corporate HQ)',
          claimed_location: 'Thane / Navi Mumbai engineering search',
          actual_location: 'Voltas House B, Chinchpokli, Mumbai City - 400033, Maharashtra',
          reason: 'Corporate headquarters is in Mumbai City district; placed in District #3 (Mumbai City).',
          source_url: 'https://www.voltas.com',
        },
        {
          company_name: 'John Crane Sealing Systems India (Mumbai Office)',
          claimed_location: 'Thane / Mumbai mechanical seals search',
          actual_location: 'Ghatkopar East, Mumbai Suburban - 400075, Maharashtra',
          reason: 'Office located in Mumbai Suburban district; placed in District #4 (Mumbai Suburban).',
          source_url: 'https://www.johncrane.com',
        },
        {
          company_name: 'Chemtech Industrial Valves Ltd. (Wada Factory Unit)',
          claimed_location: 'Wagle Estate / Wada Thane valves search',
          actual_location: 'Taluka Wada, Palghar District, Maharashtra (post-2014 bifurcation)',
          reason: 'Wada taluka belongs administratively to Palghar district; Wagle Estate Corporate Office kept in Thane while Wada factory is placed in District #10 (Palghar).',
          source_url: 'https://www.chemtechvalves.com',
        },
      ],
      data_gaps_and_notes: [
        'Badlapur MIDC hosts hundreds of chemical, polymer, and ancillary engineering MSMEs represented by AAMA; individual company-level plot verification for Badlapur MIDC is queued for a Phase 1B enrichment pass.',
        'Exact building-level GPS coordinates (latitude/longitude) remain null until validated via geocoding; never fabricated.',
        'Strict administrative boundary discipline enforced: Taloja/Panvel belong to Raigad (#6), Wada/Vasai/Tarapur belong to Palghar (#10), and Mumbai nodes belong to Mumbai City (#3) / Mumbai Suburban (#4).',
        'All Thane companies strictly maintain stock_availability = "unconfirmed" and inventory_sharing_opt_in = false until formally onboarded on INDIQ.',
      ],
    },
    'mh-mumbai-city': {
      sources_consulted: [
        'Official Corporate & Registered Office Websites (L&T, Voltas, Bajaj Electricals, Siemens India, Blue Star, Mazagon Dock Shipbuilders, KEC International, Greaves Cotton, Ion Exchange, Audco/L&T Valves, etc.)',
        'Nagdevi Street / Masjid Bunder / Kalbadevi Industrial Hardware, Bearings & Valve Stockist Catalogues',
        'IEEMA & Bombay Chamber of Commerce Member Registries',
        'Public Corporate Filing Registries (NSE India / BSE / ZaubaCorp)',
      ],
      duplicates_detected: 1,
      rejected_leads: [
        {
          company_name: 'Crompton Greaves Consumer Electricals Ltd.',
          claimed_location: 'Mumbai electrical manufacturers search',
          actual_location: 'Equinox Business Park, Kurla West, Mumbai Suburban - 400070',
          reason: 'PIN 400070 belongs administratively to Mumbai Suburban district; placed in District #4 (Mumbai Suburban).',
          source_url: 'https://www.crompton.co.in',
        },
        {
          company_name: 'Greaves Cotton Limited (Corporate HQ)',
          claimed_location: 'Mumbai City engineering headquarters search',
          actual_location: 'Unit 1A, 5th Floor, Tower 3, Equinox Business Park, Kurla West, Mumbai Suburban - 400070',
          reason: 'Corporate HQ PIN 400070 is in Mumbai Suburban district; placed in District #4 (Mumbai Suburban).',
          source_url: 'https://www.greavescotton.com',
        },
      ],
      data_gaps_and_notes: [
        'Mumbai City (Island City, PINs 400001–400037) primarily hosts industrial corporate headquarters, maritime/shipbuilding yards (Mazagon), and dense Nagdevi Street / Masjid Bunder spare-parts wholesale stockists rather than large greenfield MIDC plots.',
        'Exact GPS coordinates remain null until geocoded; all stock_availability values remain "unconfirmed".',
      ],
    },
    'mh-mumbai-suburban': {
      sources_consulted: [
        'Maharashtra Industrial Development Corporation — Marol MIDC & SEEPZ Andheri (midcindia.org)',
        'Official Corporate & Plant Websites (Godrej & Boyce Vikhroli, Mahindra & Mahindra Kandivali, Larsen & Toubro Powai, Crompton Greaves, Greaves Cotton, John Crane Ghatkopar, Apar Industries, Jyoti Structures, etc.)',
        'Andheri East / Saki Naka / Goregaon / Kandivali Industrial Estate Directories',
        'Public Corporate Registries (NSE / BSE / ZaubaCorp)',
      ],
      duplicates_detected: 1,
      rejected_leads: [
        {
          company_name: 'Siemens Limited (Registered Corporate HQ)',
          claimed_location: 'Mumbai industrial automation HQ search',
          actual_location: 'Birla Aurora, Dr. Annie Besant Road, Worli, Mumbai City - 400030',
          reason: 'Worli (400030) belongs to Mumbai City district; placed in District #3 (Mumbai City).',
          source_url: 'https://www.siemens.com/in/en.html',
        },
      ],
      data_gaps_and_notes: [
        'Mumbai Suburban (Bandra–Dahisar & Kurla–Mulund, PINs 400049–400104) contains dense MSME gala clusters across Saki Naka, Marol MIDC, Goregaon, and Kandivali Charkop alongside major OEM campuses (Vikhroli, Powai, Kandivali).',
        'Exact GPS coordinates remain null until geocoded; all stock_availability values remain "unconfirmed".',
      ],
    },
    'mh-nashik': {
      sources_consulted: [
        'Maharashtra Industrial Development Corporation — Satpur, Ambad, Sinnar (Malegaon) & Igatpuri MIDC (midcindia.org)',
        'Nashik Industries & Manufacturers Association (NIMA) & AIMA Ambad Directory',
        'Official Corporate & Plant Websites (Bosch Nashik, Mahindra & Mahindra Satpur, CEAT, Crompton Greaves/CG Power, ABB India, Siemens, Jindal Poly Films, Armstrong Machine Builders, Rishabh Instruments, EPC Industrie, etc.)',
        'Public Corporate Registries & Nashik Industrial Estate Directories',
      ],
      duplicates_detected: 1,
      rejected_leads: [
        {
          company_name: 'Mahindra & Mahindra Limited (Kandivali Automotive Plant)',
          claimed_location: 'Mahindra Maharashtra manufacturing search',
          actual_location: 'Akurli Road, Kandivali East, Mumbai Suburban - 400101',
          reason: 'Kandivali plant belongs to Mumbai Suburban (#4); only the Satpur MIDC Nashik plant is retained in District #5 (Nashik).',
          source_url: 'https://www.mahindra.com',
        },
      ],
      data_gaps_and_notes: [
        'Nashik hosts thousands of automotive tier-1/tier-2 and electrical MSMEs across Satpur, Ambad, and Sinnar MIDC; this Phase 1 pass captures corroborated anchor OEMs, switchgear/metering manufacturers, and industrial engineering/automation firms.',
        'Exact GPS coordinates remain null until geocoded; all stock_availability values remain "unconfirmed".',
      ],
    },
    'mh-raigad': {
      sources_consulted: [
        'Maharashtra Industrial Development Corporation — Taloja, Patalganga, Roha, Mahad & Nagothane MIDC (midcindia.org)',
        'Taloja Manufacturers Association (tmataloja.com) & Taloja Industries Association (talojaindustriesassociation.com)',
        'Maharashtra Pollution Control Board (mpcb.gov.in) & Ministry of Chemicals Industrial Estate Profiles',
        'Official Corporate & Plant Websites (JSW Steel Dolvi, Deepak Nitrite, Deepak Fertilisers, Reliance Industries Patalganga/Nagothane, Hindustan Organic Chemicals, Sudarshan Chemical Roha/Mahad, Laxmi Organic, Excel Industries, Hindalco Taloja, etc.)',
      ],
      duplicates_detected: 1,
      rejected_leads: [
        {
          company_name: 'Sudarshan Chemical Industries Ltd. (Corporate HQ)',
          claimed_location: 'Sudarshan Chemical Maharashtra search',
          actual_location: 'Eleven West Panchshil, Baner Road, Pune - 411045',
          reason: 'Corporate HQ belongs to Pune (#1); only the Roha MIDC & Mahad MIDC manufacturing units are recorded in District #6 (Raigad).',
          source_url: 'https://www.sudarshan.com',
        },
        {
          company_name: 'Laxmi Organic Industries Ltd. (Corporate Office)',
          claimed_location: 'Laxmi Organic Mahad search',
          actual_location: 'Chandermukhi Building, Nariman Point, Mumbai City - 400021',
          reason: 'Corporate office is in Mumbai City (#3); only the Mahad MIDC plant record is retained in District #6 (Raigad).',
          source_url: 'https://www.laxmi.com',
        },
      ],
      data_gaps_and_notes: [
        'Raigad is Maharashtra’s premier heavy chemical, petrochemical, steel, and process-equipment belt (Taloja, Patalganga, Roha, Mahad, Nagothane, Dolvi).',
        'Exact GPS coordinates remain null until geocoded; all stock_availability values remain "unconfirmed".',
      ],
    },
    'mh-nagpur': {
      sources_consulted: [
        'Maharashtra Industrial Development Corporation — Hingna MIDC, Butibori Five-Star MIDC, Kalmeshwar MIDC & MIHAN SEZ (midcindia.org)',
        'Butibori Manufacturers Association (bmaassociation.com) & Vidarbha Industries Association (VIA)',
        'Official Corporate & Plant Websites (Mahindra & Mahindra Hingna, Solar Industries India, Pix Transmissions, Plasto Group, Indorama Synthetics, KEC International Butibori, Calderys India, Vicco, Eros Group, etc.)',
        'Public Corporate & Trade Registries (NSE / BSE / ZaubaCorp)',
      ],
      duplicates_detected: 1,
      rejected_leads: [
        {
          company_name: 'Vidarbha Neighboring District Steel & Cement Plants (Wardha / Chandrapur)',
          claimed_location: 'Nagpur Vidarbha regional industrial search',
          actual_location: 'Wardha District (#23) & Chandrapur District (#24)',
          reason: 'Cross-district Vidarbha plants outside Nagpur administrative boundaries are deferred strictly to District #23 (Wardha) and District #24 (Chandrapur).',
          source_url: 'https://www.midcindia.org',
        },
      ],
      data_gaps_and_notes: [
        'Hingna MIDC and Butibori Five-Star MIDC form the core Vidarbha heavy engineering, power transmission, conveyor/V-belt, and tractor/ancillary cluster.',
        'Exact GPS coordinates remain null until geocoded; all stock_availability values remain "unconfirmed".',
      ],
    },
    'mh-kolhapur': {
      sources_consulted: [
        'Maharashtra Industrial Development Corporation — Shiroli, Gokul Shirgaon, Kagal Five-Star & Hatkanangale MIDC (midcindia.org)',
        'Kolhapur Engineering Association (KEA) & Shiroli Manufacturers Association (SMAC)',
        'Official Corporate & Plant Websites (Menon Bearings, Menon Pistons, Ghatge Patil Industries, Kirloskar Oil Engines Kagal, Cooper/Zanvar Group, Sound Castings, Marvelous Machinists, Indo Count, Kulkarni Power Tools, etc.)',
        'Foundry & Auto-Component Exporter Registries',
      ],
      duplicates_detected: 1,
      rejected_leads: [
        {
          company_name: 'Kupwad MIDC Foundry & Machining Cross-Listings',
          claimed_location: 'Kolhapur-Sangli foundry cluster search',
          actual_location: 'Kupwad MIDC, Sangli District, Maharashtra',
          reason: 'Kupwad & Miraj MIDC belong administratively to Sangli district; strictly deferred to District #13 (Sangli).',
          source_url: 'https://www.midcindia.org',
        },
      ],
      data_gaps_and_notes: [
        'Kolhapur (Shiroli, Gokul Shirgaon, Kagal Five-Star, Udyamnagar) is one of India’s densest iron/SG-iron foundry, CNC machining, diesel engine component, and textile machinery clusters.',
        'Exact GPS coordinates remain null until geocoded; all stock_availability values remain "unconfirmed".',
      ],
    },
    'mh-chhatrapati-sambhajinagar': {
      sources_consulted: [
        'Maharashtra Industrial Development Corporation — Waluj, Chikalthana, Shendra Five-Star & AURIC DMIC (midcindia.org)',
        'Chamber of Marathwada Industries and Agriculture (CMIA) & MASSIA Waluj Directory',
        'Official Corporate & Plant Websites (Bajaj Auto Waluj, Endurance Technologies, Varroc Engineering, Skoda Auto Volkswagen India Shendra, Garware Hi-Tech Films, Greaves Cotton Chikalthana, Grind Master Machines, Cosmo First, Goodyear/NRB Bearings, etc.)',
        'Public Corporate Registries (NSE / BSE / ZaubaCorp)',
      ],
      duplicates_detected: 1,
      rejected_leads: [
        {
          company_name: 'Jalna MIDC Steel Re-Rolling & Sponge Iron Mills',
          claimed_location: 'Aurangabad-Jalna regional industrial corridor search',
          actual_location: 'Jalna MIDC, Jalna District, Maharashtra',
          reason: 'Master Prompt normalization strictly forbids folding neighboring Jalna industrial markets into Chhatrapati Sambhajinagar; deferred to District #19 (Jalna).',
          source_url: 'https://www.midcindia.org',
        },
      ],
      data_gaps_and_notes: [
        'Waluj, Chikalthana, Shendra, and AURIC form Marathwada’s largest automotive OEM, die-casting, machine-tool, and industrial bearings hub.',
        'Exact GPS coordinates remain null until geocoded; all stock_availability values remain "unconfirmed".',
      ],
    },
    'mh-palghar': {
      sources_consulted: [
        'Maharashtra Industrial Development Corporation — Tarapur MIDC (Boisar) & Wada Industrial Belt (midcindia.org)',
        'Boisar Palghar & Tarapur Industries Association (TIMA) & Vasai-Virar Industrial Estates',
        'Maharashtra Pollution Control Board (mpcb.gov.in) & Environmental Clearance Portal (environmentclearance.nic.in)',
        'Official Corporate & Plant Websites (Tata Steel Wire Division Tarapur, JSW Steel Coated Products Boisar, Viraj Profiles, Aarti Industries, Camlin Fine Sciences, Galaxy Surfactants, Chemtech Industrial Valves Wada, Precision Wires, etc.)',
      ],
      duplicates_detected: 1,
      rejected_leads: [
        {
          company_name: 'Navin Fluorine International Limited',
          claimed_location: 'Boisar / Thane-Palghar chemical manufacturers search',
          actual_location: 'Surat / Dahej (Gujarat) & Dewas (Madhya Pradesh)',
          reason: 'Primary fluorochemical manufacturing plants are located outside Maharashtra; excluded from Palghar district dataset.',
          source_url: 'https://www.nfil.in',
        },
      ],
      data_gaps_and_notes: [
        'Post-2014 Palghar administrative boundaries strictly enforced (Tarapur/Boisar, Palghar, Wada, Vasai, Virar, Dahanu separated cleanly from Thane #2).',
        'Exact GPS coordinates remain null until geocoded; all stock_availability values remain "unconfirmed".',
      ],
    },
    'mh-ahilyanagar': {
      sources_consulted: [
        'Maharashtra Industrial Development Corporation — Ahmednagar (Nagapur) MIDC, Supa Parner MIDC, Shrirampur & Kopargaon MIDC (midcindia.org)',
        'Ahmednagar Auto & Engineering Association (AAEA) & MIDC Industrial Profiles',
        'Official Corporate & Plant Websites (Larsen & Toubro Electrical & Automation Ahmednagar, Crompton Greaves/CG Power Ahmednagar, Kinetic Engineering, Bridgestone/Motherson/Epitome Components, Hindustan Composites, etc.)',
        'Public Corporate Registries (NSE / BSE / ZaubaCorp)',
      ],
      duplicates_detected: 1,
      rejected_leads: [
        {
          company_name: 'Kinetic Engineering Limited (Corporate Innovation Office)',
          claimed_location: 'Kinetic Ahmednagar automotive search',
          actual_location: 'D1 Block, Plot No. 18/2, Chinchwad, Pune - 411019',
          reason: 'Corporate office is in Pune (#1); only the Ahmednagar Nagapur MIDC manufacturing plant is retained in District #11 (Ahilyanagar).',
          source_url: 'https://www.kineticindia.com',
        },
      ],
      data_gaps_and_notes: [
        'Official district name Ahilyanagar (formerly Ahmednagar) normalized as single administrative district #11 with Nagapur MIDC and Supa Parner MIDC mapped.',
        'Exact GPS coordinates remain null until geocoded; all stock_availability values remain "unconfirmed".',
      ],
    },
    'mh-solapur': {
      sources_consulted: [
        'Maharashtra Industrial Development Corporation — Chincholi MIDC, Akkalkot Road MIDC, Kurduwadi & Barshi MIDC (midcindia.org)',
        'Solapur Industries Association (solapurindustriesassociation.org) & Chincholi MIDC Profiles',
        'Official Corporate & Plant Websites (Precision Camshafts Limited, Balaji Amines Limited, Laxmi Hydraulics Pvt. Ltd., Smruthi Organics, Katare Spinning/Textile Engineering, Chetan Foundry, etc.)',
        'Public Corporate Registries (NSE / BSE / ZaubaCorp)',
      ],
      duplicates_detected: 1,
      rejected_leads: [
        {
          company_name: 'Balaji Amines Limited (Telangana Unit II)',
          claimed_location: 'Balaji Amines chemical plants search',
          actual_location: 'Medak / Sangareddy District, Telangana',
          reason: 'Out-of-state Telangana plant excluded; only Solapur Chincholi MIDC & Tamalwadi/Akkalkot Road units are retained in District #12 (Solapur).',
          source_url: 'https://www.balajiamines.com',
        },
      ],
      data_gaps_and_notes: [
        'Solapur hosts globally significant precision automotive camshaft foundries (Chincholi/Akkalkot Road MIDC), specialty amines/chemicals, industrial electric motors (Laxmi Hydraulics), and textile machinery clusters.',
        'Exact GPS coordinates remain null until geocoded; all stock_availability values remain "unconfirmed".',
      ],
    },
    'mh-sangli': {
      sources_consulted: [
        'Maharashtra Industrial Development Corporation — Kupwad, Miraj, Islampur & Palus MIDC (midcindia.org)',
        'Sangli Miraj MIDC Manufacturers Association (SMMMA / smmma.com) & MPCB Consent Portal (ecmpcb.in)',
        'Official Corporate & Plant Websites (Kirloskar Brothers Kirloskarvadi, Omkar Foundries, Suyesh Group, Phadke Group / Alpha Founders, Fine Manufacturing, Digvijay Industries)',
        'Public Corporate Registries (ZaubaCorp, InsiderBiz, TradeIndia)',
      ],
      duplicates_detected: 1,
      rejected_leads: [
        {
          company_name: 'Kolhapur Shiroli / Gokul Shirgaon Foundry Cross-Listings',
          claimed_location: 'Sangli-Kolhapur foundry belt search',
          actual_location: 'Shiroli & Gokul Shirgaon MIDC, Kolhapur District',
          reason: 'Administrative boundary enforced: Kolhapur foundries remain strictly in District #8 (Kolhapur), while Kupwad/Miraj/Kirloskarvadi are recorded in Sangli (#13).',
          source_url: 'https://www.midcindia.org',
        },
      ],
      data_gaps_and_notes: [
        'Sangli (Kupwad, Miraj, Kirloskarvadi) is a premier pump-casting, ductile-iron foundry, and material-testing-machine cluster.',
        'Exact GPS coordinates remain null until geocoded; all stock_availability values remain "unconfirmed".',
      ],
    },
    'mh-satara': {
      sources_consulted: [
        'Maharashtra Industrial Development Corporation — Satara, Addl. Satara, Shirwal-Khandala, Phaltan, Lonand, Karad & Wai MIDC (midcindia.org)',
        'Maharashtra DISH Registered Factories Portal (mahadish.in)',
        'Official Corporate & Plant Websites (Cummins Phaltan, Cooper Corp, Kay Bouvet, Wipro PARI, Finolex J-Power, Rieter, Asian Paints, Mukand Lonand, Copeland Karad, KPML, Utopia Automation)',
      ],
      duplicates_detected: 1,
      rejected_leads: [
        {
          company_name: 'Pune Bhor / Jejuri Highway Cross-Listings',
          claimed_location: 'Pune-Satara highway industrial search',
          actual_location: 'Bhor / Jejuri Taluka, Pune District',
          reason: 'Northern highway estates belonging to Pune district are excluded from Satara (#14); Shirwal-Khandala (412801/412802) verified inside Satara.',
          source_url: 'https://www.midcindia.org',
        },
      ],
      data_gaps_and_notes: [
        'Satara spans five distinct industrial corridors (Satara City, Shirwal-Khandala, Phaltan SEZ, Lonand, Karad Tasawade) anchored by major heavy engineering and engine/automation OEMs.',
        'Exact GPS coordinates remain null until geocoded; all stock_availability values remain "unconfirmed".',
      ],
    },
    'mh-jalgaon': {
      sources_consulted: [
        'Maharashtra Industrial Development Corporation — Jalgaon MIDC & Addl. Jalgaon MIDC (midcindia.org)',
        'Maharashtra Government MJP Vendor Registry (maharashtra.gov.in)',
        'Official Corporate & Plant Websites (Jain Irrigation Systems, Supreme Industries Gadegaon, Vikram Industries, Tulsi Extrusions, Kiran Pipe Industries, Automatic Systems)',
      ],
      duplicates_detected: 1,
      rejected_leads: [
        {
          company_name: 'Dhule Avdhan / Shirpur Highway Listings',
          claimed_location: 'North Maharashtra Khandesh industrial search',
          actual_location: 'Dhule District (PINs 424006 / 425405)',
          reason: 'Khandesh cross-district listings strictly separated into District #22 (Dhule) and District #34 (Nandurbar).',
          source_url: 'https://www.midcindia.org',
        },
      ],
      data_gaps_and_notes: [
        'Jalgaon is India’s flagship micro-irrigation, HDPE/PVC industrial pipe extrusion, and pipe-machinery manufacturing hub.',
        'Exact GPS coordinates remain null until geocoded; all stock_availability values remain "unconfirmed".',
      ],
    },
    'mh-amravati': {
      sources_consulted: [
        'Maharashtra Industrial Development Corporation — Nandgaon Peth Five-Star MIDC Textile Park & Sawardi MIDC (midcindia.org)',
        'Official Corporate & Plant Websites (Raymond Luxury Cottons, Siyaram Silk Mills, RattanIndia Power, Amravati CETP)',
        'Public Corporate Registries (ZaubaCorp, TradeIndia, MAITRI Portal)',
      ],
      duplicates_detected: 1,
      rejected_leads: [
        {
          company_name: 'Akola Shivni / MIDC Phase 4 Machinery Listings',
          claimed_location: 'Amravati Division agro-engineering search',
          actual_location: 'Akola District (PIN 444101 / 444104)',
          reason: 'Amravati Division listings located in Akola district are strictly assigned to District #21 (Akola).',
          source_url: 'https://www.midcindia.org',
        },
      ],
      data_gaps_and_notes: [
        'Nandgaon Peth Five-Star MIDC Textile Park and RattanIndia 1,350 MW Thermal Power Plant anchor Amravati’s industrial MRO demand.',
        'Exact GPS coordinates remain null until geocoded; all stock_availability values remain "unconfirmed".',
      ],
    },
    'mh-nanded': {
      sources_consulted: [
        'Maharashtra Industrial Development Corporation — Nanded MIDC & Krushnoor MIDC (midcindia.org)',
        'Official Corporate Websites (Jai Corp Limited, Kirti Group)',
        'Public Corporate Registries (ZaubaCorp, FalconeBiz, CompanyDetails)',
      ],
      duplicates_detected: 1,
      rejected_leads: [
        {
          company_name: 'Kirti Group Corporate Headquarters',
          claimed_location: 'Kirti Oil Mills regional search',
          actual_location: 'Market Yard, Latur - 413512, Maharashtra',
          reason: 'Corporate headquarters belongs to Latur (#18); only the Krushnoor MIDC factory unit is retained in District #17 (Nanded).',
          source_url: 'https://www.kirtigroup.com',
        },
      ],
      data_gaps_and_notes: [
        'Nanded MIDC and Krushnoor MIDC host steel coil processing, solvent extraction, and agro-industrial units.',
        'Exact GPS coordinates remain null until geocoded; all stock_availability values remain "unconfirmed".',
      ],
    },
    'mh-latur': {
      sources_consulted: [
        'Maharashtra Industrial Development Corporation — Latur MIDC & Additional Latur MIDC (midcindia.org)',
        'Official Corporate & PSU Websites (RVNL Marathwada Rail Coach Factory, Kinet Railway Solutions, Kirti Group)',
        'Public Corporate Registries (ZaubaCorp)',
      ],
      duplicates_detected: 1,
      rejected_leads: [
        {
          company_name: 'Natural Sugar & Allied Industries (Ranjani Factory)',
          claimed_location: 'Latur MIDC Textile Complex office search',
          actual_location: 'Sainagar, Ranjani, Taluka Kallam, Dharashiv - 413528',
          reason: 'Manufacturing plant is located in Dharashiv district; recorded in District #26 (Dharashiv) rather than duplicating in Latur.',
          source_url: 'https://naturalsugar.in',
        },
      ],
      data_gaps_and_notes: [
        'Latur’s industrial base is anchored by the RVNL/Kinet Marathwada Rail Coach Factory ecosystem alongside agro-refining and galvanizing/metal works.',
        'Exact GPS coordinates remain null until geocoded; all stock_availability values remain "unconfirmed".',
      ],
    },
    'mh-jalna': {
      sources_consulted: [
        'Maharashtra Industrial Development Corporation — Jalna MIDC & Additional MIDC Phase I–III (midcindia.org)',
        'Jalna District Administration Portal (jalna.gov.in), MPCB (mpcb.gov.in), MoEF (environmentclearance.nic.in)',
        'Official Corporate Websites (SRJ Peety Steels, Metarolls Ispat, Kalika Steel Alloys, Mahyco)',
      ],
      duplicates_detected: 1,
      rejected_leads: [
        {
          company_name: 'Bhagwati Steel Cast Pvt. Ltd.',
          claimed_location: 'Maharashtra steel rolling mills search',
          actual_location: 'Sinnar MIDC, Nashik / Corporate Office Borivali East, Mumbai',
          reason: 'Primary plants are in Nashik (#5) and corporate office in Mumbai Suburban (#4); excluded from Jalna (#19).',
          source_url: 'https://bhagwatisteel.co.in',
        },
      ],
      data_gaps_and_notes: [
        'Jalna is Marathwada’s primary induction-furnace and steel re-rolling cluster alongside India’s hybrid seed-conditioning hub.',
        'Exact GPS coordinates remain null until geocoded; all stock_availability values remain "unconfirmed".',
      ],
    },
    'mh-yavatmal': {
      sources_consulted: [
        'Maharashtra Industrial Development Corporation — Lohara MIDC & Wani MIDC (midcindia.org)',
        'Yavatmal District Official Portal (yavatmal.gov.in)',
        'Official Corporate & PSU Websites (Raymond UCO Denim, ACC Limited Sindola Mines, Western Coalfields Limited)',
      ],
      duplicates_detected: 1,
      rejected_leads: [
        {
          company_name: 'Gimatex Industries Pvt. Ltd. (Village Wani, Hinganghat)',
          claimed_location: 'Wani spinning & textiles search',
          actual_location: 'Village Wani, Tehsil Hinganghat, Dist. Wardha - 442301',
          reason: 'Village Wani in Hinganghat tehsil belongs to Wardha district (442301), not Wani taluka of Yavatmal (445304); placed strictly in District #23 (Wardha).',
          source_url: 'https://gimatex.co.in',
        },
      ],
      data_gaps_and_notes: [
        'Yavatmal combines Lohara MIDC integrated denim manufacturing with heavy coal (WCL) and limestone (ACC) mining operations in Wani taluka.',
        'Exact GPS coordinates remain null until geocoded; all stock_availability values remain "unconfirmed".',
      ],
    },
    'mh-akola': {
      sources_consulted: [
        'Maharashtra Industrial Development Corporation — Akola MIDC Phases I–IV (midcindia.org)',
        'Official Machinery Maker & Stockist Websites (A.K. Engineering Akola, S.K. Engineering Works, Kothari Mill Stores)',
        'Regional Industrial Directories (IndiaMART, IndianYellowPages, Justdial)',
      ],
      duplicates_detected: 1,
      rejected_leads: [
        {
          company_name: 'Khamgaon MIDC Industrial Units',
          claimed_location: 'Akola-Khamgaon corridor search',
          actual_location: 'Khamgaon MIDC, Buldhana District - 444303',
          reason: 'Khamgaon MIDC belongs administratively to Buldhana district; placed strictly in District #36 (Buldhana).',
          source_url: 'https://www.midcindia.org',
        },
      ],
      data_gaps_and_notes: [
        'Akola MIDC Phase 4 is Vidarbha’s specialized hub for dal mill, grain-cleaning, and oil-expeller machinery builders and spares stockists.',
        'Exact GPS coordinates remain null until geocoded; all stock_availability values remain "unconfirmed".',
      ],
    },
    'mh-dhule': {
      sources_consulted: [
        'Maharashtra Industrial Development Corporation — Avdhan MIDC, Nardana MIDC Phase I–II & Shirpur Textile Park (midcindia.org)',
        'Official Websites & Registries (Nitiraj Engineers, Samta Plastic, Maharashtra Directory, ZaubaCorp, TradeIndia)',
      ],
      duplicates_detected: 1,
      rejected_leads: [
        {
          company_name: 'Jalgaon Bambhori / Chalisgaon Corridor Listings',
          claimed_location: 'North Maharashtra NH-53 industrial search',
          actual_location: 'Jalgaon District (PIN 425001 / 425003)',
          reason: 'Jalgaon highway units are placed strictly in District #15 (Jalgaon).',
          source_url: 'https://www.midcindia.org',
        },
      ],
      data_gaps_and_notes: [
        'Dhule spans Avdhan MIDC (weighing electronics & plastics), Nardana MIDC Phase II (pigments & AAC blocks), and Shirpur Textile Park.',
        'Exact GPS coordinates remain null until geocoded; all stock_availability values remain "unconfirmed".',
      ],
    },
    'mh-wardha': {
      sources_consulted: [
        'Maharashtra Industrial Development Corporation — Wardha MIDC, Deoli Growth Centre MIDC & Hinganghat Belt (midcindia.org)',
        'MoEF Environmental Clearance Portal (environmentclearance.nic.in)',
        'Official Corporate & PSU Websites (Lloyds Engineering Works, Gimatex Industries, POWERGRID)',
      ],
      duplicates_detected: 1,
      rejected_leads: [
        {
          company_name: 'Lloyds Metals & Energy (Ghugus / Konsari Plants)',
          claimed_location: 'Lloyds Vidarbha steel search',
          actual_location: 'Ghugus (Chandrapur #24) & Konsari (Gadchiroli #35)',
          reason: 'Separated strictly by district: Lloyds Engineering Wardha in #23, LMEL Ghugus in #24 Chandrapur, and LMEL Konsari in #35 Gadchiroli.',
          source_url: 'https://lloyds.in',
        },
      ],
      data_gaps_and_notes: [
        'Wardha combines heavy steel/process fabrication, Deoli DRI/TMT steelmaking, Hinganghat composite textiles, and national HVDC grid infrastructure.',
        'Exact GPS coordinates remain null until geocoded; all stock_availability values remain "unconfirmed".',
      ],
    },
    'mh-chandrapur': {
      sources_consulted: [
        'Maharashtra Industrial Development Corporation — Chandrapur, Tadali Growth Centre, Ghugus & Warora MIDC (midcindia.org)',
        'MIDC Industries Association Chandrapur (miachandrapur.org) & MPCB Portal (ecmpcb.in)',
        'Official Corporate & PSU Websites (Lloyds Metals, MAHAGENCO CSTPS, UltraTech Cement, Ambuja Cements, Dhariwal Infrastructure, BILT Ballarpur, Sanvijay Alloys, GMR)',
      ],
      duplicates_detected: 1,
      rejected_leads: [
        {
          company_name: 'ACC Sindola Mines (Wani)',
          claimed_location: 'Chandrapur-Wani cement & limestone belt search',
          actual_location: 'Taluka Wani, Yavatmal District - 445307',
          reason: 'Wani taluka limestone mines belong to Yavatmal (#20), while Korpana cement plants (Awarpur, Upparwahi) belong to Chandrapur (#24).',
          source_url: 'https://www.acclimited.com',
        },
      ],
      data_gaps_and_notes: [
        'Chandrapur is Maharashtra’s heaviest thermal power, cement, pulp-and-paper, and sponge-iron industrial cluster.',
        'Exact GPS coordinates remain null until geocoded; all stock_availability values remain "unconfirmed".',
      ],
    },
    'mh-beed': {
      sources_consulted: [
        'Maharashtra Industrial Development Corporation — Beed MIDC (midcindia.org) & DCMSME District Profile (dcmsme.gov.in)',
        'MAHAGENCO Official Portal (mahagenco.in)',
        'MCA Corporate Registry (ZaubaCorp)',
      ],
      duplicates_detected: 1,
      rejected_leads: [
        {
          company_name: 'Parbhani / Sailu Regional Agro Listings',
          claimed_location: 'Marathwada Beed-Parbhani belt search',
          actual_location: 'Parbhani District (PIN 431507 / 431514)',
          reason: 'Neighboring Parbhani agro-industrial mills placed strictly in District #27 (Parbhani).',
          source_url: 'https://www.midcindia.org',
        },
      ],
      data_gaps_and_notes: [
        'Beed industrial demand is anchored by MAHAGENCO Parli Thermal Power Station and Beed MIDC cottonseed oil/delinting mills.',
        'Exact GPS coordinates remain null until geocoded; all stock_availability values remain "unconfirmed".',
      ],
    },
    'mh-dharashiv': {
      sources_consulted: [
        'Official Corporate & PSU Websites (Natural Sugar & Allied Industries, MAIDC Maharashtra)',
        'Maharashtra Sugar Industry Registries & B2B Trade Directories',
      ],
      duplicates_detected: 1,
      rejected_leads: [
        {
          company_name: 'Natural Sugar — Latur MIDC Corporate Office (A-70/3)',
          claimed_location: 'Natural Sugar office listing',
          actual_location: 'MIDC Latur - 413531',
          reason: 'Only the Ranjani Kallam Dharashiv manufacturing complex (413528) is recorded in District #26 (Dharashiv).',
          source_url: 'https://naturalsugar.in',
        },
      ],
      data_gaps_and_notes: [
        'Official district name Dharashiv (formerly Osmanabad) normalized; industrial base consists primarily of integrated sugar, distillery, co-gen, and agro-engineering units.',
        'Exact GPS coordinates remain null until geocoded; all stock_availability values remain "unconfirmed".',
      ],
    },
    'mh-parbhani': {
      sources_consulted: [
        'Official Corporate Websites (Shree Tuljabhavani Sugar, G7 Sugar Limited)',
        'Maharashtra Sugar & Distillery Industry Directory (Anekant Prakashan)',
      ],
      duplicates_detected: 1,
      rejected_leads: [
        {
          company_name: 'Purna Sahakari Sakhar Karkhana (Basmathnagar)',
          claimed_location: 'Purna Parbhani sugar search',
          actual_location: 'Basmathnagar, Dist. Hingoli - 431512',
          reason: 'Despite the name "Purna", Purna Sahakari Sakhar is administratively in Basmath taluka of Hingoli district (#33); Baliraja Sakhar Purna is retained in Parbhani (#27).',
          source_url: 'https://www.purnasakhar.com',
        },
      ],
      data_gaps_and_notes: [
        'Parbhani features multiple integrated sugar, grain/molasses distillery, co-generation, and CBG process complexes across Sailu, Gangakhed, Pathri, and Purna.',
        'Exact GPS coordinates remain null until geocoded; all stock_availability values remain "unconfirmed".',
      ],
    },
    'mh-ratnagiri': {
      sources_consulted: [
        'Maharashtra Industrial Development Corporation — Lote Parshuram MIDC, Mirjole MIDC & Kherdi MIDC (midcindia.org)',
        'Konkan Industrial Publications Directory',
        'Official Corporate Websites (Vinati Organics, Gharda Chemicals, Finolex Industries, Supriya Lifescience, Gadre Marine, JSW Energy, Excel Industries)',
      ],
      duplicates_detected: 1,
      rejected_leads: [
        {
          company_name: 'Supriya Lifescience Limited (Corporate Office, Goregaon East)',
          claimed_location: 'Supriya Lifescience contact listing',
          actual_location: 'Goregaon East, Mumbai Suburban - 400063',
          reason: 'Corporate office is in Mumbai Suburban (#4); only the Lote Parshuram MIDC API plant (415722) is retained in District #28 (Ratnagiri).',
          source_url: 'https://www.supriyalifescience.com',
        },
      ],
      data_gaps_and_notes: [
        'Ratnagiri (Lote Parshuram MIDC, Ranpar, Mirjole, Jaigad) is a major specialty chemicals, API, PVC resin, marine processing, and coastal power cluster.',
        'Exact GPS coordinates remain null until geocoded; all stock_availability values remain "unconfirmed".',
      ],
    },
    'mh-sindhudurg': {
      sources_consulted: [
        'Maharashtra Industrial Development Corporation — Kudal MIDC & Additional MIDC Kudal (midcindia.org)',
        'Konkan Industrial Publications Directory & MCA Corporate Registry (ZaubaCorp)',
      ],
      duplicates_detected: 1,
      rejected_leads: [
        {
          company_name: 'Ratnagiri / Chiplun Konkan Listings',
          claimed_location: 'Konkan MIDC industrial search',
          actual_location: 'Ratnagiri District (PIN 415612 / 415722)',
          reason: 'Separated strictly along district boundaries between Ratnagiri (#28) and Sindhudurg (#29).',
          source_url: 'https://www.midcindia.org',
        },
      ],
      data_gaps_and_notes: [
        'Kudal MIDC & Additional MIDC anchor Sindhudurg’s precision carbide tooling, metal roll-forming, plastics, and food/cashew processing cluster.',
        'Exact GPS coordinates remain null until geocoded; all stock_availability values remain "unconfirmed".',
      ],
    },
    'mh-bhandara': {
      sources_consulted: [
        'Maharashtra Industrial Development Corporation — Gadegaon MIDC (midcindia.org) & MoEF Forest Clearance Portal',
        'Official Corporate & PSU Websites (Ashok Leyland, Sunflag Steel, Munitions India / Ordnance Factory Bhandara, FACOR Alloys, MOIL Limited)',
      ],
      duplicates_detected: 1,
      rejected_leads: [
        {
          company_name: 'Sunflag Iron & Steel / MOIL Corporate Headquarters',
          claimed_location: 'Bhandara steel & manganese corporate office search',
          actual_location: 'Sadar / Katol Road, Nagpur - 440001 / 440013',
          reason: 'Nagpur headquarters belong to District #7 (Nagpur); only Warthi steel plant and Tumsar manganese mines are retained in Bhandara (#30).',
          source_url: 'https://sunflagsteel.com',
        },
        {
          company_name: 'Maharashtra Elektrosmelt Limited (SAIL MEL)',
          claimed_location: 'Vidarbha ferro-alloys search',
          actual_location: 'Chandrapur District, Maharashtra',
          reason: 'SAIL MEL ferro-alloy plant is located in Chandrapur district, not Bhandara.',
          source_url: 'https://www.midcindia.org',
        },
      ],
      data_gaps_and_notes: [
        'Bhandara features high-value automotive gearbox manufacturing (Ashok Leyland), special alloy steel (Sunflag), defence chemicals (OFBa), and ferro-alloys/mining (FACOR, MOIL).',
        'Exact GPS coordinates remain null until geocoded; all stock_availability values remain "unconfirmed".',
      ],
    },
    'mh-gondia': {
      sources_consulted: [
        'Maharashtra Industrial Development Corporation — Mundipar MIDC & Tiroda Growth Centre (midcindia.org)',
        'Official Corporate & PSU Websites (Adani Power Tiroda, Venkatesh Sortex, Central Warehousing Corporation)',
        'MCA Corporate Registry (ZaubaCorp) & Regional Grain Milling Registries',
      ],
      duplicates_detected: 1,
      rejected_leads: [
        {
          company_name: 'Bhandara / Tumsar Highway Mills',
          claimed_location: 'Bhandara-Gondia SH-249 corridor search',
          actual_location: 'Bhandara District (PIN 441904 / 441912)',
          reason: 'Units on the Bhandara side of SH-249 are strictly retained in District #30 (Bhandara).',
          source_url: 'https://www.midcindia.org',
        },
      ],
      data_gaps_and_notes: [
        'Gondia combines Maharashtra’s largest private thermal power station (3,300 MW Adani Power Tiroda) with dense Mundipar MIDC automated sortex rice mills.',
        'Exact GPS coordinates remain null until geocoded; all stock_availability values remain "unconfirmed".',
      ],
    },
    'mh-washim': {
      sources_consulted: [
        'Maharashtra Directorate of Industrial Safety & Health Registered Factories Portal (mahadish.in)',
        'Maharashtra Industrial Development Corporation — Akola Regional Office / Washim MIDC (midcindia.org)',
        'MCA Corporate Registry (ZaubaCorp)',
      ],
      duplicates_detected: 1,
      rejected_leads: [
        {
          company_name: 'Akola Regional Office Administrative Cross-Listings',
          claimed_location: 'Washim MIDC regional office search',
          actual_location: 'Akola District - 444104',
          reason: 'Washim MIDC is administered by MIDC Regional Office Akola; Akola-based factories are strictly separated into District #21 (Akola).',
          source_url: 'https://www.midcindia.org',
        },
      ],
      data_gaps_and_notes: [
        'Washim’s verified factories (via Maharashtra DISH & MCA) center on cotton spinning, hydraulic ginning/pressing, MSEDCL PCC pole casting, and agro-milling.',
        'Exact GPS coordinates remain null until geocoded; all stock_availability values remain "unconfirmed".',
      ],
    },
    'mh-hingoli': {
      sources_consulted: [
        'Maharashtra Industrial Development Corporation — Limbala (Hingoli) MIDC & Basmath Industrial Area (midcindia.org)',
        'Official Website & MoEF Clearance (Purna Sahakari Sakhar Karkhana)',
        'MCA Corporate Registry (ZaubaCorp)',
      ],
      duplicates_detected: 1,
      rejected_leads: [
        {
          company_name: 'Parbhani Purna Taluka Mills',
          claimed_location: 'Basmath-Purna sugar belt search',
          actual_location: 'Purna Taluka, Parbhani District',
          reason: 'Separated strictly along Hingoli/Parbhani administrative boundary.',
          source_url: 'https://www.purnasakhar.com',
        },
      ],
      data_gaps_and_notes: [
        'Hingoli combines Purna Sahakari Sakhar & Distillery (Basmath) with Limbala MIDC transformer manufacturing and grain/turmeric processing units.',
        'Exact GPS coordinates remain null until geocoded; all stock_availability values remain "unconfirmed".',
      ],
    },
    'mh-nandurbar': {
      sources_consulted: [
        'Maharashtra State Cooperative Sugar Factories Federation (mahasugarfed.org)',
        'Maharashtra Sugar Industry Directory (Anekant Prakashan) & MCA Corporate Registry (ZaubaCorp)',
      ],
      duplicates_detected: 1,
      rejected_leads: [
        {
          company_name: 'Universal Starch-Chem Allied Limited (Dondaicha)',
          claimed_location: 'Nandurbar-Shahada-Dondaicha starch search',
          actual_location: 'Dondaicha, Taluka Shindkheda, Dist. Dhule - 425408',
          reason: 'Dondaicha (425408) belongs administratively to Shindkheda taluka of Dhule district, not Nandurbar; strictly excluded from District #34 (Nandurbar).',
          source_url: 'https://www.universalstarch.com',
        },
      ],
      data_gaps_and_notes: [
        'Nandurbar’s heavy industrial base is anchored by major cooperative and private sugar, co-generation, and distillery complexes across Shahada, Samsherpur, and Navapur.',
        'Exact GPS coordinates remain null until geocoded; all stock_availability values remain "unconfirmed".',
      ],
    },
    'mh-gadchiroli': {
      sources_consulted: [
        'Maharashtra Industrial Development Corporation — Gadchiroli MIDC & Chamorshi (Konsari) Industrial Area (midcindia.org)',
        'MPCB Consent Portal (mpcb.gov.in) & Official Corporate Website (Lloyds Metals & Energy)',
        'MCA Corporate Registry (ZaubaCorp)',
      ],
      duplicates_detected: 1,
      rejected_leads: [
        {
          company_name: 'JSW Steel Gadchiroli Proposed Greenfield Site (Pre-Commissioning)',
          claimed_location: 'Gadchiroli Chamorshi steel search',
          actual_location: 'Chamorshi Tehsil, Gadchiroli - 442603 (Upcoming Greenfield Allocation)',
          reason: 'Excluded from active operational factories until plant commissioning is confirmed; tracked separately in project notes to preserve active-status accuracy.',
          source_url: 'https://www.midcindia.org',
        },
      ],
      data_gaps_and_notes: [
        'Gadchiroli is anchored by Lloyds Metals’ Konsari integrated DRI/pellet complex and Surjagarh iron ore mining hub alongside Gadchiroli/Kotgal MIDC agro-processing units.',
        'Exact GPS coordinates remain null until geocoded; all stock_availability values remain "unconfirmed".',
      ],
    },
    'mh-buldhana': {
      sources_consulted: [
        'Maharashtra Industrial Development Corporation — Khamgaon MIDC, Malkapur (Dasarkhed) MIDC & Chikhli MIDC (midcindia.org)',
        'Official Corporate Websites (Hindustan Unilever, Ferro Oiltek, Shri Satiji PEB Infrastructure)',
        'Corporate Registries & Industrial Directories (Tofler, FalconeBiz, IndiaMART)',
      ],
      duplicates_detected: 1,
      rejected_leads: [
        {
          company_name: 'Akola Dal Mill Machinery Units',
          claimed_location: 'Khamgaon-Akola NH-53 corridor search',
          actual_location: 'Akola MIDC Phase 4, Akola District - 444104',
          reason: 'Akola corridor units belong strictly to District #21 (Akola); Khamgaon, Malkapur, and Chikhli MIDCs are retained in Buldhana (#36).',
          source_url: 'https://www.midcindia.org',
        },
      ],
      data_gaps_and_notes: [
        'Buldhana completes all 36 official Maharashtra districts with HUL Khamgaon, Ferro Oiltek process machinery (Malkapur), PEB steel fabrication (Chikhli), and agro-processing units.',
        'Exact GPS coordinates remain null until geocoded; all stock_availability values remain "unconfirmed".',
      ],
    },
  };

  return MAHARASHTRA_36_DISTRICTS.map((d, idx) => {
    const nextDistrict = MAHARASHTRA_36_DISTRICTS[idx + 1] ?? null;
    const completedMeta = completedDistrictMeta[d.district_id];
    const phaseDate = phaseCheckpointDates[d.phase];

    if (completedMeta) {
      const importedCount = importedCountsByDistrict[d.district_id] ?? 0;
      const outOfDistrictCount = completedMeta.rejected_leads.length;
      return {
        district_id: d.district_id,
        district_name: d.district_name,
        sequence_order: d.sequence_order,
        phase: d.phase,
        status: 'completed',
        started_at: phaseDate,
        completed_at: phaseDate,
        last_updated_at: reconciliationDate,
        sources_consulted: completedMeta.sources_consulted,
        industrial_areas_mapped: d.major_midc_zones,
        total_raw_leads_reviewed:
          importedCount + completedMeta.duplicates_detected + outOfDistrictCount,
        companies_imported: importedCount,
        duplicates_detected: completedMeta.duplicates_detected,
        out_of_district_rejected: outOfDistrictCount,
        rejected_leads: completedMeta.rejected_leads,
        data_gaps_and_notes: completedMeta.data_gaps_and_notes,
        next_recommended_district_id: nextDistrict?.district_id ?? null,
        checkpoint_version: checkpointVersion,
      };
    }

    return {
      district_id: d.district_id,
      district_name: d.district_name,
      sequence_order: d.sequence_order,
      phase: d.phase,
      status: 'pending',
      started_at: null,
      completed_at: null,
      last_updated_at: reconciliationDate,
      sources_consulted: [],
      industrial_areas_mapped: d.major_midc_zones,
      total_raw_leads_reviewed: 0,
      companies_imported: 0,
      duplicates_detected: 0,
      out_of_district_rejected: 0,
      rejected_leads: [],
      data_gaps_and_notes: [
        'Queued under strict one-district-at-a-time execution policy. Will begin only after preceding districts complete.',
      ],
      next_recommended_district_id: nextDistrict?.district_id ?? null,
      checkpoint_version: checkpointVersion,
    };
  });
}

