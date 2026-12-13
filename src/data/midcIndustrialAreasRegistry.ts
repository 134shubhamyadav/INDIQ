import type {
  MidcAreaClassification,
  MidcConfidenceLevel,
  MidcIndustrialAreaRecord,
  MidcOperationalStatus,
} from '../types/maharashtraDb';
import { MAHARASHTRA_36_DISTRICTS } from './maharashtraDistrictsMaster';

export const MIDC_CLASSIFICATION_LABELS: Record<MidcAreaClassification, string> = {
  midc_industrial_area: 'MIDC Industrial Area',
  additional_midc_industrial_area: 'Additional MIDC Industrial Area',
  growth_centre: 'Growth Centre',
  private_industrial_estate: 'Private Industrial Estate',
  sez: 'Special Economic Zone (SEZ)',
  industrial_park: 'Industrial Park / IT-BT Park',
  proposed_industrial_development: 'Proposed Industrial Development',
};

interface MidcAreaSeed {
  slug: string;
  official_midc_name: string;
  district_id: string;
  taluka: string | null;
  area_classification: MidcAreaClassification;
  operational_status: MidcOperationalStatus;
  source_url: string;
  confidence: MidcConfidenceLevel;
  notes: string;
}

const MIDC_PORTAL = 'https://www.midcindia.org/';
const MIDC_GIS = 'https://gis.midcindia.org/MIDCGISPortal/';
const VERIFIED_DATE = '2026-04-20';

/**
 * Curated industrial-area registry spanning all 36 official Maharashtra districts.
 *
 * ZERO-FABRICATION POLICY:
 * - `midc_area_id` is strictly `null` unless the exact official MIDC GIS portal
 *   identifier is exported directly from gis.midcindia.org.
 * - `coordinates` and `boundary_geometry` are strictly `null` until official
 *   MIDC GIS polygons/centroids are imported — never guessed or synthetic.
 */
const MIDC_AREA_SEEDS: MidcAreaSeed[] = [
  // 1. Pune (LGD 490)
  { slug: 'pune-bhosari', official_midc_name: 'Pimpri-Chinchwad / Bhosari MIDC', district_id: 'mh-pune', taluka: 'Haveli', area_classification: 'midc_industrial_area', operational_status: 'operational', source_url: MIDC_GIS, confidence: 'high', notes: 'Major automotive, tooling, and general engineering estate administered by MIDC Pune Regional Office.' },
  { slug: 'pune-chakan', official_midc_name: 'Chakan Industrial Area (MIDC Phases I–V)', district_id: 'mh-pune', taluka: 'Khed', area_classification: 'midc_industrial_area', operational_status: 'operational', source_url: MIDC_GIS, confidence: 'high', notes: 'Flagship automotive OEM and tier-1 engineering hub in Khed taluka.' },
  { slug: 'pune-talegaon', official_midc_name: 'Talegaon Industrial Area (MIDC)', district_id: 'mh-pune', taluka: 'Maval', area_classification: 'midc_industrial_area', operational_status: 'operational', source_url: MIDC_GIS, confidence: 'high', notes: 'Heavy engineering, automotive, and floriculture/industrial park.' },
  { slug: 'pune-ranjangaon', official_midc_name: 'Ranjangaon Five-Star Industrial Area (MIDC)', district_id: 'mh-pune', taluka: 'Shirur', area_classification: 'midc_industrial_area', operational_status: 'operational', source_url: MIDC_GIS, confidence: 'high', notes: 'Five-Star MIDC estate hosting appliances, automotive, and electronics manufacturing.' },
  { slug: 'pune-baramati', official_midc_name: 'Baramati Industrial Area (MIDC)', district_id: 'mh-pune', taluka: 'Baramati', area_classification: 'midc_industrial_area', operational_status: 'operational', source_url: MIDC_GIS, confidence: 'high', notes: 'Integrated textiles, precision engineering, and food-processing MIDC zone.' },
  { slug: 'pune-kurkumbh-addl', official_midc_name: 'Additional Kurkumbh Industrial Area (MIDC)', district_id: 'mh-pune', taluka: 'Daund', area_classification: 'additional_midc_industrial_area', operational_status: 'operational', source_url: MIDC_PORTAL, confidence: 'high', notes: 'Chemical and pharmaceutical industrial zone along Pune–Solapur highway.' },
  { slug: 'pune-hinjewadi-park', official_midc_name: 'Rajiv Gandhi Infotech Park (Hinjewadi MIDC)', district_id: 'mh-pune', taluka: 'Mulshi', area_classification: 'industrial_park', operational_status: 'operational', source_url: MIDC_PORTAL, confidence: 'high', notes: 'MIDC IT/electronics park with adjoining industrial electronics suppliers.' },
  { slug: 'pune-hadapsar-estate', official_midc_name: 'Hadapsar Industrial Estate', district_id: 'mh-pune', taluka: 'Haveli', area_classification: 'private_industrial_estate', operational_status: 'operational', source_url: MIDC_PORTAL, confidence: 'medium', notes: 'Municipal/cooperative industrial estate distinct from MIDC.' },

  // 2. Thane (LGD 497)
  { slug: 'thane-wagle', official_midc_name: 'Wagle Industrial Estate (MIDC)', district_id: 'mh-thane', taluka: 'Thane', area_classification: 'midc_industrial_area', operational_status: 'operational', source_url: MIDC_GIS, confidence: 'high', notes: 'Historic MIDC estate for precision engineering, valves, and electrical switchgear.' },
  { slug: 'thane-ttc', official_midc_name: 'Trans Thane Creek (TTC) Industrial Area (MIDC)', district_id: 'mh-thane', taluka: 'Thane', area_classification: 'midc_industrial_area', operational_status: 'operational', source_url: MIDC_GIS, confidence: 'high', notes: 'Spans Rabale, Mahape, Pawne, Turbhe, and Shiravane along Thane-Belapur Road.' },
  { slug: 'thane-dombivli', official_midc_name: 'Dombivli Industrial Area (MIDC Phases I–II)', district_id: 'mh-thane', taluka: 'Kalyan', area_classification: 'midc_industrial_area', operational_status: 'operational', source_url: MIDC_GIS, confidence: 'high', notes: 'Chemical, textile processing, and engineering cluster.' },
  { slug: 'thane-ambernath-addl', official_midc_name: 'Additional Ambernath Industrial Area (MIDC)', district_id: 'mh-thane', taluka: 'Ambernath', area_classification: 'additional_midc_industrial_area', operational_status: 'operational', source_url: MIDC_GIS, confidence: 'high', notes: 'Expansion zone hosting heavy fabrication, pharma, and machine-tool units.' },
  { slug: 'thane-badlapur', official_midc_name: 'Badlapur Industrial Area (MIDC)', district_id: 'mh-thane', taluka: 'Ambernath', area_classification: 'midc_industrial_area', operational_status: 'operational', source_url: MIDC_GIS, confidence: 'high', notes: 'Chemical intermediates and engineering fabrication zone.' },
  { slug: 'thane-murbad-addl', official_midc_name: 'Additional Murbad Industrial Area (MIDC)', district_id: 'mh-thane', taluka: 'Murbad', area_classification: 'additional_midc_industrial_area', operational_status: 'operational', source_url: MIDC_PORTAL, confidence: 'high', notes: 'Eastern Thane industrial expansion estate.' },

  // 3. Mumbai City (LGD 482)
  { slug: 'mumbai-city-mazgaon', official_midc_name: 'Mazgaon & Reay Road Engineering Cluster', district_id: 'mh-mumbai-city', taluka: 'Mumbai City', area_classification: 'private_industrial_estate', operational_status: 'operational', source_url: MIDC_PORTAL, confidence: 'medium', notes: 'Non-MIDC port-adjacent marine engineering, steel trading, and ship-repair cluster.' },
  { slug: 'mumbai-city-sewri', official_midc_name: 'Sewri–Wadala Industrial Estates', district_id: 'mh-mumbai-city', taluka: 'Mumbai City', area_classification: 'private_industrial_estate', operational_status: 'operational', source_url: MIDC_PORTAL, confidence: 'medium', notes: 'Legacy urban industrial galas and warehousing; not a MIDC estate.' },

  // 4. Mumbai Suburban (LGD 483)
  { slug: 'mumbai-sub-marol', official_midc_name: 'Marol Industrial Area (Andheri MIDC)', district_id: 'mh-mumbai-suburban', taluka: 'Andheri', area_classification: 'midc_industrial_area', operational_status: 'operational', source_url: MIDC_GIS, confidence: 'high', notes: 'Primary MIDC estate inside Mumbai Suburban.' },
  { slug: 'mumbai-sub-seepz', official_midc_name: 'SEEPZ Special Economic Zone (Andheri East)', district_id: 'mh-mumbai-suburban', taluka: 'Andheri', area_classification: 'sez', operational_status: 'operational', source_url: 'https://seepz.gov.in/', confidence: 'high', notes: 'Central Government SEZ for electronics, engineering exports, and precision manufacturing.' },
  { slug: 'mumbai-sub-kandivali', official_midc_name: 'Kandivali Co-operative Industrial Estate (Charkop)', district_id: 'mh-mumbai-suburban', taluka: 'Borivali', area_classification: 'private_industrial_estate', operational_status: 'operational', source_url: MIDC_PORTAL, confidence: 'medium', notes: 'Dense MSME engineering, plastics, and electrical panel estate.' },

  // 5. Nashik (LGD 487)
  { slug: 'nashik-satpur', official_midc_name: 'Satpur Industrial Area (MIDC)', district_id: 'mh-nashik', taluka: 'Nashik', area_classification: 'midc_industrial_area', operational_status: 'operational', source_url: MIDC_GIS, confidence: 'high', notes: 'Flagship Nashik automotive, switchgear, and precision engineering MIDC estate.' },
  { slug: 'nashik-ambad', official_midc_name: 'Ambad Industrial Area (MIDC)', district_id: 'mh-nashik', taluka: 'Nashik', area_classification: 'midc_industrial_area', operational_status: 'operational', source_url: MIDC_GIS, confidence: 'high', notes: 'Electrical machinery, hydraulics, automation, and MSME engineering cluster.' },
  { slug: 'nashik-sinnar', official_midc_name: 'Sinnar (Malegaon) Industrial Area (MIDC)', district_id: 'mh-nashik', taluka: 'Sinnar', area_classification: 'midc_industrial_area', operational_status: 'operational', source_url: MIDC_GIS, confidence: 'high', notes: 'Co-operative & MIDC industrial estate with pharma, steel, and packaging units.' },
  { slug: 'nashik-sinnar-sez', official_midc_name: 'Indiabulls / Sinnar Multi-Product SEZ', district_id: 'mh-nashik', taluka: 'Sinnar', area_classification: 'sez', operational_status: 'operational', source_url: MIDC_PORTAL, confidence: 'medium', notes: 'Multi-product SEZ corridor in Sinnar taluka.' },

  // 6. Raigad (LGD 491)
  { slug: 'raigad-taloja', official_midc_name: 'Taloja Industrial Area (MIDC)', district_id: 'mh-raigad', taluka: 'Panvel', area_classification: 'midc_industrial_area', operational_status: 'operational', source_url: MIDC_GIS, confidence: 'high', notes: 'Major chemical, aluminum rolling, engineering, and steel fabrication MIDC estate.' },
  { slug: 'raigad-patalganga', official_midc_name: 'Patalganga Industrial Area (MIDC)', district_id: 'mh-raigad', taluka: 'Khalapur', area_classification: 'midc_industrial_area', operational_status: 'operational', source_url: MIDC_GIS, confidence: 'high', notes: 'Petrochemicals, polymers, and specialty process industries.' },
  { slug: 'raigad-patalganga-addl', official_midc_name: 'Additional Patalganga Industrial Area (MIDC)', district_id: 'mh-raigad', taluka: 'Khalapur', area_classification: 'additional_midc_industrial_area', operational_status: 'operational', source_url: MIDC_GIS, confidence: 'high', notes: 'Expansion chemical and industrial corridor.' },
  { slug: 'raigad-roha', official_midc_name: 'Roha Industrial Area (MIDC)', district_id: 'mh-raigad', taluka: 'Roha', area_classification: 'midc_industrial_area', operational_status: 'operational', source_url: MIDC_GIS, confidence: 'high', notes: 'Specialty chemicals, pigments, and dyes hub.' },
  { slug: 'raigad-mahad', official_midc_name: 'Mahad Industrial Area (MIDC)', district_id: 'mh-raigad', taluka: 'Mahad', area_classification: 'midc_industrial_area', operational_status: 'operational', source_url: MIDC_GIS, confidence: 'high', notes: 'API, chemical intermediates, and process manufacturing cluster.' },

  // 7. Nagpur (LGD 484)
  { slug: 'nagpur-butibori', official_midc_name: 'Butibori Five-Star Industrial Area (MIDC)', district_id: 'mh-nagpur', taluka: 'Nagpur (Rural)', area_classification: 'midc_industrial_area', operational_status: 'operational', source_url: MIDC_GIS, confidence: 'high', notes: 'Asia-scale Five-Star MIDC industrial estate in Vidarbha.' },
  { slug: 'nagpur-butibori-addl', official_midc_name: 'Additional Butibori Industrial Area (MIDC)', district_id: 'mh-nagpur', taluka: 'Nagpur (Rural)', area_classification: 'additional_midc_industrial_area', operational_status: 'operational', source_url: MIDC_GIS, confidence: 'high', notes: 'Expansion zone adjacent to Butibori Five-Star estate.' },
  { slug: 'nagpur-hingna', official_midc_name: 'Hingna Industrial Area (MIDC)', district_id: 'mh-nagpur', taluka: 'Hingna', area_classification: 'midc_industrial_area', operational_status: 'operational', source_url: MIDC_GIS, confidence: 'high', notes: 'Dense mining-spares, hydraulics, bearings, and fabrication MIDC estate.' },
  { slug: 'nagpur-mihan-sez', official_midc_name: 'MIHAN Multi-Modal International Cargo Hub & SEZ', district_id: 'mh-nagpur', taluka: 'Nagpur (Rural)', area_classification: 'sez', operational_status: 'operational', source_url: 'https://mihanindia.in/', confidence: 'high', notes: 'MADC aerospace MRO, engineering, and pharma SEZ.' },

  // 8. Kolhapur (LGD 480)
  { slug: 'kolhapur-shiroli', official_midc_name: 'Shiroli Industrial Area (MIDC)', district_id: 'mh-kolhapur', taluka: 'Hatkanangle', area_classification: 'midc_industrial_area', operational_status: 'operational', source_url: MIDC_GIS, confidence: 'high', notes: 'Premier iron/ductile-iron foundry and CNC automotive machining MIDC.' },
  { slug: 'kolhapur-gokul-shirgaon', official_midc_name: 'Gokul Shirgaon Industrial Area (MIDC)', district_id: 'mh-kolhapur', taluka: 'Karveer', area_classification: 'midc_industrial_area', operational_status: 'operational', source_url: MIDC_GIS, confidence: 'high', notes: 'Foundry, diesel engine components, and machine-shop estate.' },
  { slug: 'kolhapur-kagal-five-star', official_midc_name: 'Kagal-Hatkanangale Five-Star Industrial Area (MIDC)', district_id: 'mh-kolhapur', taluka: 'Kagal', area_classification: 'midc_industrial_area', operational_status: 'operational', source_url: MIDC_GIS, confidence: 'high', notes: 'Five-Star MIDC estate hosting major engineering, castings, and textile plants.' },

  // 9. Chhatrapati Sambhajinagar (LGD 469)
  { slug: 'sambhajinagar-waluj', official_midc_name: 'Waluj Industrial Area (MIDC)', district_id: 'mh-chhatrapati-sambhajinagar', taluka: 'Gangapur', area_classification: 'midc_industrial_area', operational_status: 'operational', source_url: MIDC_GIS, confidence: 'high', notes: 'Flagship Marathwada automotive, forging, and pharmaceuticals MIDC estate.' },
  { slug: 'sambhajinagar-shendra', official_midc_name: 'Shendra Five-Star Industrial Area (MIDC)', district_id: 'mh-chhatrapati-sambhajinagar', taluka: 'Chhatrapati Sambhajinagar', area_classification: 'midc_industrial_area', operational_status: 'operational', source_url: MIDC_GIS, confidence: 'high', notes: 'Five-Star industrial area integrated with AURIC DMIC.' },
  { slug: 'sambhajinagar-auric', official_midc_name: 'AURIC (Aurangabad Industrial City — Shendra & Bidkin DMIC)', district_id: 'mh-chhatrapati-sambhajinagar', taluka: 'Paithan / Sambhajinagar', area_classification: 'industrial_park', operational_status: 'operational', source_url: 'https://www.auric.city/', confidence: 'high', notes: 'Greenfield smart industrial city under NICDC / DMIC.' },
  { slug: 'sambhajinagar-chikalthana', official_midc_name: 'Chikalthana Industrial Area (MIDC)', district_id: 'mh-chhatrapati-sambhajinagar', taluka: 'Chhatrapati Sambhajinagar', area_classification: 'midc_industrial_area', operational_status: 'operational', source_url: MIDC_GIS, confidence: 'high', notes: 'Established engineering and pharmaceutical MIDC estate.' },

  // 10. Palghar (LGD 665)
  { slug: 'palghar-tarapur', official_midc_name: 'Tarapur (Boisar) Industrial Area (MIDC)', district_id: 'mh-palghar', taluka: 'Palghar', area_classification: 'midc_industrial_area', operational_status: 'operational', source_url: MIDC_GIS, confidence: 'high', notes: 'One of Maharashtra’s largest chemical, specialty steel, and pharma MIDC estates.' },
  { slug: 'palghar-vasai-private', official_midc_name: 'Vasai–Waliv–Sativali Industrial Estates', district_id: 'mh-palghar', taluka: 'Vasai', area_classification: 'private_industrial_estate', operational_status: 'operational', source_url: MIDC_PORTAL, confidence: 'medium', notes: 'Dense private industrial estate cluster for plastics, packaging machinery, and metal fabrication.' },
  { slug: 'palghar-wada-belt', official_midc_name: 'Wada Industrial Belt (MIDC / Private)', district_id: 'mh-palghar', taluka: 'Wada', area_classification: 'industrial_park', operational_status: 'operational', source_url: MIDC_PORTAL, confidence: 'medium', notes: 'Heavy manufacturing and automotive stamping cluster.' },

  // 11. Ahilyanagar (LGD 466)
  { slug: 'ahilyanagar-nagapur', official_midc_name: 'Ahmednagar (Nagapur) Industrial Area (MIDC)', district_id: 'mh-ahilyanagar', taluka: 'Ahilyanagar', area_classification: 'midc_industrial_area', operational_status: 'operational', source_url: MIDC_GIS, confidence: 'high', notes: 'Electrical transformers, motors, pumps, and engineering hub.' },
  { slug: 'ahilyanagar-supa', official_midc_name: 'Supa Parner Industrial Area & Japanese Park (MIDC)', district_id: 'mh-ahilyanagar', taluka: 'Parner', area_classification: 'industrial_park', operational_status: 'operational', source_url: MIDC_GIS, confidence: 'high', notes: 'MIDC industrial park hosting automotive and Japanese manufacturing units.' },

  // 12. Solapur (LGD 496)
  { slug: 'solapur-chincholi', official_midc_name: 'Chincholi Industrial Area (MIDC)', district_id: 'mh-solapur', taluka: 'Mohol', area_classification: 'midc_industrial_area', operational_status: 'operational', source_url: MIDC_GIS, confidence: 'high', notes: 'Precision automotive castings, textile processing, and engineering MIDC.' },
  { slug: 'solapur-akkalkot', official_midc_name: 'Akkalkot Road Industrial Area (MIDC)', district_id: 'mh-solapur', taluka: 'Solapur North', area_classification: 'midc_industrial_area', operational_status: 'operational', source_url: MIDC_GIS, confidence: 'high', notes: 'Textile machinery spares and general industrial estate.' },

  // 13. Sangli (LGD 493)
  { slug: 'sangli-kupwad', official_midc_name: 'Kupwad Industrial Area (MIDC)', district_id: 'mh-sangli', taluka: 'Miraj', area_classification: 'midc_industrial_area', operational_status: 'operational', source_url: MIDC_GIS, confidence: 'high', notes: 'Foundries, testing machines, and pump-component machining estate.' },
  { slug: 'sangli-miraj', official_midc_name: 'Miraj Industrial Area (MIDC)', district_id: 'mh-sangli', taluka: 'Miraj', area_classification: 'midc_industrial_area', operational_status: 'operational', source_url: MIDC_GIS, confidence: 'high', notes: 'Agro-engineering, castings, and industrial fabrication.' },
  { slug: 'sangli-palus', official_midc_name: 'Palus / Kirloskarvadi Industrial Cluster', district_id: 'mh-sangli', taluka: 'Palus', area_classification: 'industrial_park', operational_status: 'operational', source_url: MIDC_PORTAL, confidence: 'high', notes: 'Historic pump and foundry manufacturing township.' },

  // 14. Satara (LGD 494)
  { slug: 'satara-midc', official_midc_name: 'Satara Industrial Area (MIDC)', district_id: 'mh-satara', taluka: 'Satara', area_classification: 'midc_industrial_area', operational_status: 'operational', source_url: MIDC_GIS, confidence: 'high', notes: 'Engine components, foundries, and precision engineering.' },
  { slug: 'satara-addl', official_midc_name: 'Additional Satara Industrial Area (MIDC)', district_id: 'mh-satara', taluka: 'Satara', area_classification: 'additional_midc_industrial_area', operational_status: 'operational', source_url: MIDC_GIS, confidence: 'high', notes: 'Expansion zone adjacent to Satara MIDC.' },
  { slug: 'satara-shirwal', official_midc_name: 'Shirwal–Khandala Industrial Area (MIDC)', district_id: 'mh-satara', taluka: 'Khandala', area_classification: 'midc_industrial_area', operational_status: 'operational', source_url: MIDC_GIS, confidence: 'high', notes: 'Automation, cables, and heavy engineering hub on NH-48.' },
  { slug: 'satara-phaltan-sez', official_midc_name: 'Phaltan Industrial Area & SEZ (MIDC)', district_id: 'mh-satara', taluka: 'Phaltan', area_classification: 'sez', operational_status: 'operational', source_url: MIDC_GIS, confidence: 'high', notes: 'Diesel engine and genset manufacturing SEZ/MIDC.' },

  // 15. Jalgaon (LGD 478)
  { slug: 'jalgaon-midc', official_midc_name: 'Jalgaon Industrial Area (MIDC)', district_id: 'mh-jalgaon', taluka: 'Jalgaon', area_classification: 'midc_industrial_area', operational_status: 'operational', source_url: MIDC_GIS, confidence: 'high', notes: 'Micro-irrigation, plastic extrusion, and pipe machinery hub.' },
  { slug: 'jalgaon-addl', official_midc_name: 'Additional Jalgaon Industrial Area (MIDC)', district_id: 'mh-jalgaon', taluka: 'Jalgaon', area_classification: 'additional_midc_industrial_area', operational_status: 'operational', source_url: MIDC_GIS, confidence: 'high', notes: 'Expansion industrial zone in Jalgaon.' },

  // 16. Amravati (LGD 468)
  { slug: 'amravati-nandgaon-peth', official_midc_name: 'Nandgaon Peth Five-Star Industrial Area & Textile Park (MIDC)', district_id: 'mh-amravati', taluka: 'Amravati', area_classification: 'midc_industrial_area', operational_status: 'operational', source_url: MIDC_GIS, confidence: 'high', notes: 'Five-Star MIDC estate with integrated spinning/weaving textile park.' },
  { slug: 'amravati-addl', official_midc_name: 'Additional Amravati Industrial Area (MIDC)', district_id: 'mh-amravati', taluka: 'Amravati', area_classification: 'additional_midc_industrial_area', operational_status: 'operational', source_url: MIDC_GIS, confidence: 'high', notes: 'Secondary MIDC manufacturing estate.' },

  // 17. Nanded (LGD 485)
  { slug: 'nanded-midc', official_midc_name: 'Nanded Industrial Area (MIDC)', district_id: 'mh-nanded', taluka: 'Nanded', area_classification: 'midc_industrial_area', operational_status: 'operational', source_url: MIDC_GIS, confidence: 'high', notes: 'Agro-engineering, steel coils, and general fabrication MIDC.' },
  { slug: 'nanded-krushnoor', official_midc_name: 'Krushnoor Growth Centre (MIDC)', district_id: 'mh-nanded', taluka: 'Naigaon', area_classification: 'growth_centre', operational_status: 'operational', source_url: MIDC_GIS, confidence: 'high', notes: 'MIDC Growth Centre hosting solvent extraction and agro-processing units.' },

  // 18. Latur (LGD 481)
  { slug: 'latur-midc', official_midc_name: 'Latur Industrial Area (MIDC)', district_id: 'mh-latur', taluka: 'Latur', area_classification: 'midc_industrial_area', operational_status: 'operational', source_url: MIDC_GIS, confidence: 'high', notes: 'Agro-processing, fabrication, and railway coach manufacturing hub.' },
  { slug: 'latur-addl', official_midc_name: 'Additional Latur Industrial Area (MIDC)', district_id: 'mh-latur', taluka: 'Latur', area_classification: 'additional_midc_industrial_area', operational_status: 'operational', source_url: MIDC_GIS, confidence: 'high', notes: 'Adjacent to Marathwada Rail Coach Factory.' },

  // 19. Jalna (LGD 479)
  { slug: 'jalna-midc', official_midc_name: 'Jalna Industrial Area (MIDC)', district_id: 'mh-jalna', taluka: 'Jalna', area_classification: 'midc_industrial_area', operational_status: 'operational', source_url: MIDC_GIS, confidence: 'high', notes: 'Major induction-furnace steel and rolling mill cluster.' },
  { slug: 'jalna-addl', official_midc_name: 'Additional Jalna Industrial Area (MIDC Phases I–III)', district_id: 'mh-jalna', taluka: 'Jalna', area_classification: 'additional_midc_industrial_area', operational_status: 'operational', source_url: MIDC_GIS, confidence: 'high', notes: 'Steel alloys, billets, and seed-processing industrial expansion.' },

  // 20. Yavatmal (LGD 500)
  { slug: 'yavatmal-lohara', official_midc_name: 'Lohara Industrial Area (MIDC)', district_id: 'mh-yavatmal', taluka: 'Yavatmal', area_classification: 'midc_industrial_area', operational_status: 'operational', source_url: MIDC_GIS, confidence: 'high', notes: 'Integrated denim textiles and agro-processing MIDC.' },
  { slug: 'yavatmal-wani', official_midc_name: 'Wani Industrial Area (MIDC)', district_id: 'mh-yavatmal', taluka: 'Wani', area_classification: 'midc_industrial_area', operational_status: 'operational', source_url: MIDC_PORTAL, confidence: 'medium', notes: 'Coal and limestone mining support cluster.' },

  // 21. Akola (LGD 467)
  { slug: 'akola-midc', official_midc_name: 'Akola Industrial Area (MIDC Phases I–IV)', district_id: 'mh-akola', taluka: 'Akola', area_classification: 'midc_industrial_area', operational_status: 'operational', source_url: MIDC_GIS, confidence: 'high', notes: 'Specialized Vidarbha dal-mill and oil-expeller machinery cluster.' },
  { slug: 'akola-growth', official_midc_name: 'Akola Growth Centre (MIDC)', district_id: 'mh-akola', taluka: 'Akola', area_classification: 'growth_centre', operational_status: 'operational', source_url: MIDC_GIS, confidence: 'high', notes: 'MIDC Growth Centre supporting agro-industrial fabrication.' },

  // 22. Dhule (LGD 474)
  { slug: 'dhule-avdhan', official_midc_name: 'Avdhan Industrial Area (MIDC)', district_id: 'mh-dhule', taluka: 'Dhule', area_classification: 'midc_industrial_area', operational_status: 'operational', source_url: MIDC_GIS, confidence: 'high', notes: 'Weighing electronics, plastics, and agro-industrial units.' },
  { slug: 'dhule-nardana', official_midc_name: 'Nardana Industrial Area (MIDC Phases I–II)', district_id: 'mh-dhule', taluka: 'Shindkheda', area_classification: 'midc_industrial_area', operational_status: 'operational', source_url: MIDC_GIS, confidence: 'high', notes: 'North Maharashtra highway industrial corridor.' },
  { slug: 'dhule-shirpur-park', official_midc_name: 'Shirpur Textile Park', district_id: 'mh-dhule', taluka: 'Shirpur', area_classification: 'industrial_park', operational_status: 'operational', source_url: MIDC_PORTAL, confidence: 'medium', notes: 'Specialized cotton spinning and weaving industrial park.' },

  // 23. Wardha (LGD 498)
  { slug: 'wardha-midc', official_midc_name: 'Wardha Industrial Area (MIDC)', district_id: 'mh-wardha', taluka: 'Wardha', area_classification: 'midc_industrial_area', operational_status: 'operational', source_url: MIDC_GIS, confidence: 'high', notes: 'Heavy process fabrication and engineering estate.' },
  { slug: 'wardha-deoli-gc', official_midc_name: 'Deoli Growth Centre (MIDC)', district_id: 'mh-wardha', taluka: 'Deoli', area_classification: 'growth_centre', operational_status: 'operational', source_url: MIDC_GIS, confidence: 'high', notes: 'MIDC Growth Centre hosting sponge-iron and TMT steel units.' },

  // 24. Chandrapur (LGD 473)
  { slug: 'chandrapur-midc', official_midc_name: 'Chandrapur Industrial Area (MIDC)', district_id: 'mh-chandrapur', taluka: 'Chandrapur', area_classification: 'midc_industrial_area', operational_status: 'operational', source_url: MIDC_GIS, confidence: 'high', notes: 'Thermal power spares, ferro-alloys, and foundry cluster.' },
  { slug: 'chandrapur-tadali-gc', official_midc_name: 'Tadali Growth Centre (MIDC)', district_id: 'mh-chandrapur', taluka: 'Chandrapur', area_classification: 'growth_centre', operational_status: 'operational', source_url: MIDC_GIS, confidence: 'high', notes: 'Heavy steel, power, and industrial logistics Growth Centre.' },
  { slug: 'chandrapur-ghugus', official_midc_name: 'Ghugus Industrial Area (MIDC)', district_id: 'mh-chandrapur', taluka: 'Chandrapur', area_classification: 'midc_industrial_area', operational_status: 'operational', source_url: MIDC_GIS, confidence: 'high', notes: 'Sponge iron, cement, and coal-belt industrial area.' },

  // 25. Beed (LGD 470)
  { slug: 'beed-midc', official_midc_name: 'Beed Industrial Area (MIDC)', district_id: 'mh-beed', taluka: 'Beed', area_classification: 'midc_industrial_area', operational_status: 'operational', source_url: MIDC_GIS, confidence: 'high', notes: 'Cottonseed oil extraction, delinting, and agro-fabrication.' },
  { slug: 'beed-parli', official_midc_name: 'Parli Vaijnath Industrial Area (MIDC)', district_id: 'mh-beed', taluka: 'Parli', area_classification: 'midc_industrial_area', operational_status: 'operational', source_url: MIDC_PORTAL, confidence: 'medium', notes: 'Supports MAHAGENCO Parli Thermal Power Station MRO ecosystem.' },

  // 26. Dharashiv (LGD 488)
  { slug: 'dharashiv-midc', official_midc_name: 'Dharashiv (Osmanabad) Industrial Area (MIDC)', district_id: 'mh-dharashiv', taluka: 'Dharashiv', area_classification: 'midc_industrial_area', operational_status: 'operational', source_url: MIDC_GIS, confidence: 'high', notes: 'Agro-engineering, sugar spares, and food processing.' },
  { slug: 'dharashiv-tuljapur', official_midc_name: 'Tuljapur / Kallam Industrial Development Belt', district_id: 'mh-dharashiv', taluka: 'Kallam', area_classification: 'proposed_industrial_development', operational_status: 'proposed', source_url: MIDC_PORTAL, confidence: 'low', notes: 'Proposed/emerging agro-processing expansion near Kallam.' },

  // 27. Parbhani (LGD 489)
  { slug: 'parbhani-midc', official_midc_name: 'Parbhani Industrial Area (MIDC)', district_id: 'mh-parbhani', taluka: 'Parbhani', area_classification: 'midc_industrial_area', operational_status: 'operational', source_url: MIDC_GIS, confidence: 'high', notes: 'Dal mills, agro-machinery, and sugar/distillery support services.' },

  // 28. Ratnagiri (LGD 492)
  { slug: 'ratnagiri-lote', official_midc_name: 'Lote Parshuram Industrial Area (MIDC)', district_id: 'mh-ratnagiri', taluka: 'Khed', area_classification: 'midc_industrial_area', operational_status: 'operational', source_url: MIDC_GIS, confidence: 'high', notes: 'Major specialty chemicals, API, and agro-chemical MIDC.' },
  { slug: 'ratnagiri-mirjole', official_midc_name: 'Mirjole Industrial Area (MIDC)', district_id: 'mh-ratnagiri', taluka: 'Ratnagiri', area_classification: 'midc_industrial_area', operational_status: 'operational', source_url: MIDC_GIS, confidence: 'high', notes: 'Marine processing, PVC resin support, and coastal engineering.' },

  // 29. Sindhudurg (LGD 495)
  { slug: 'sindhudurg-kudal', official_midc_name: 'Kudal Industrial Area (MIDC)', district_id: 'mh-sindhudurg', taluka: 'Kudal', area_classification: 'midc_industrial_area', operational_status: 'operational', source_url: MIDC_GIS, confidence: 'high', notes: 'Carbide tooling, roll-forming, plastics, and cashew processing.' },
  { slug: 'sindhudurg-kudal-addl', official_midc_name: 'Additional Kudal Industrial Area (MIDC)', district_id: 'mh-sindhudurg', taluka: 'Kudal', area_classification: 'additional_midc_industrial_area', operational_status: 'operational', source_url: MIDC_PORTAL, confidence: 'high', notes: 'MIDC expansion estate in Kudal taluka.' },

  // 30. Bhandara (LGD 471)
  { slug: 'bhandara-gadegaon', official_midc_name: 'Gadegaon (Bhandara) Industrial Area (MIDC)', district_id: 'mh-bhandara', taluka: 'Lakhani / Bhandara', area_classification: 'midc_industrial_area', operational_status: 'operational', source_url: MIDC_GIS, confidence: 'high', notes: 'Automotive transmission manufacturing and alloy-steel ecosystem.' },

  // 31. Gondia (LGD 476)
  { slug: 'gondia-mundipar', official_midc_name: 'Mundipar Industrial Area (MIDC)', district_id: 'mh-gondia', taluka: 'Gondia', area_classification: 'midc_industrial_area', operational_status: 'operational', source_url: MIDC_GIS, confidence: 'high', notes: 'Automated sortex rice mills and agro-processing cluster.' },
  { slug: 'gondia-tiroda-gc', official_midc_name: 'Tiroda Growth Centre (MIDC)', district_id: 'mh-gondia', taluka: 'Tiroda', area_classification: 'growth_centre', operational_status: 'operational', source_url: MIDC_GIS, confidence: 'high', notes: 'Power-sector anchored MIDC Growth Centre.' },

  // 32. Washim (LGD 499)
  { slug: 'washim-midc', official_midc_name: 'Washim Industrial Area (MIDC)', district_id: 'mh-washim', taluka: 'Washim', area_classification: 'midc_industrial_area', operational_status: 'operational', source_url: MIDC_GIS, confidence: 'high', notes: 'Cotton spinning, ginning/pressing, and PCC pole manufacturing (administered via MIDC RO Akola).' },

  // 33. Hingoli (LGD 477)
  { slug: 'hingoli-limbala', official_midc_name: 'Limbala (Hingoli) Industrial Area (MIDC)', district_id: 'mh-hingoli', taluka: 'Hingoli', area_classification: 'midc_industrial_area', operational_status: 'operational', source_url: MIDC_GIS, confidence: 'high', notes: 'Distribution transformers, grain, and turmeric processing units.' },

  // 34. Nandurbar (LGD 486)
  { slug: 'nandurbar-midc', official_midc_name: 'Nandurbar Industrial Area (MIDC)', district_id: 'mh-nandurbar', taluka: 'Nandurbar', area_classification: 'midc_industrial_area', operational_status: 'operational', source_url: MIDC_GIS, confidence: 'high', notes: 'Agro-industrial and sugar/distillery equipment support zone.' },

  // 35. Gadchiroli (LGD 475)
  { slug: 'gadchiroli-midc', official_midc_name: 'Gadchiroli (Kotgal) Industrial Area (MIDC)', district_id: 'mh-gadchiroli', taluka: 'Gadchiroli', area_classification: 'midc_industrial_area', operational_status: 'operational', source_url: MIDC_GIS, confidence: 'high', notes: 'Agro-processing and regional fabrication estate.' },
  { slug: 'gadchiroli-chamorshi', official_midc_name: 'Chamorshi / Konsari Proposed Steel Industrial Belt', district_id: 'mh-gadchiroli', taluka: 'Chamorshi', area_classification: 'proposed_industrial_development', operational_status: 'proposed', source_url: MIDC_PORTAL, confidence: 'medium', notes: 'Emerging integrated DRI/pellet and greenfield steel corridor.' },

  // 36. Buldhana (LGD 472)
  { slug: 'buldhana-khamgaon', official_midc_name: 'Khamgaon Industrial Area (MIDC)', district_id: 'mh-buldhana', taluka: 'Khamgaon', area_classification: 'midc_industrial_area', operational_status: 'operational', source_url: MIDC_GIS, confidence: 'high', notes: 'FMCG, agro-oil machinery, and engineering MIDC.' },
  { slug: 'buldhana-malkapur', official_midc_name: 'Malkapur (Dasarkhed) Industrial Area (MIDC)', district_id: 'mh-buldhana', taluka: 'Malkapur', area_classification: 'midc_industrial_area', operational_status: 'operational', source_url: MIDC_GIS, confidence: 'high', notes: 'Process machinery and cotton-belt industrial zone.' },
  { slug: 'buldhana-chikhli', official_midc_name: 'Chikhli Industrial Area (MIDC)', district_id: 'mh-buldhana', taluka: 'Chikhli', area_classification: 'midc_industrial_area', operational_status: 'operational', source_url: MIDC_GIS, confidence: 'high', notes: 'PEB steel structures and regional manufacturing.' },
];

const DISTRICT_LOOKUP = new Map(MAHARASHTRA_36_DISTRICTS.map((d) => [d.district_id, d]));

export const MIDC_INDUSTRIAL_AREAS_REGISTRY: MidcIndustrialAreaRecord[] = MIDC_AREA_SEEDS.map(
  (seed) => {
    const dist = DISTRICT_LOOKUP.get(seed.district_id);
    if (!dist) {
      throw new Error(`Invalid district_id in MIDC registry: ${seed.district_id}`);
    }
    return {
      registry_id: `indq-ia-${seed.slug}`,
      official_midc_name: seed.official_midc_name,
      midc_area_id: null, // Never fabricate official MIDC GIS area IDs
      district_id: dist.district_id,
      lgd_district_code: dist.lgd_district_code,
      district_name: dist.district_name,
      taluka: seed.taluka,
      area_classification: seed.area_classification,
      operational_status: seed.operational_status,
      coordinates: null, // Strictly null until official MIDC GIS centroid/boundary is imported
      boundary_geometry: null,
      source_url: seed.source_url,
      verification_date: VERIFIED_DATE,
      geometry_source: 'pending_official_midc_gis_export',
      confidence: seed.confidence,
      notes: seed.notes,
    };
  }
);

export function getMidcAreasByDistrict(districtId: string): MidcIndustrialAreaRecord[] {
  return MIDC_INDUSTRIAL_AREAS_REGISTRY.filter((a) => a.district_id === districtId);
}
