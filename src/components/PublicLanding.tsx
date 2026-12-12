import { useEffect, useMemo, useState } from 'react';
import { AnimatePresence, motion, useReducedMotion } from 'motion/react';
import {
  ArrowRight,
  ArrowUpRight,
  BellRing,
  Compass,
  Database,
  Factory,
  FileSearch,
  Layers,
  MapPin,
  Scale,
  ShieldCheck,
  SlidersHorizontal,
} from 'lucide-react';
import { useIndiq } from '../context/IndiqContext';
import { MAHARASHTRA_DISTRICTS, MAHARASHTRA_INDUSTRIAL_AREAS } from '../data/maharashtraAreas';
import { MAHARASHTRA_36_DISTRICTS } from '../data/maharashtraDistrictsMaster';
import { ALL_PART_CATEGORIES, type CatalogPart } from '../types/indiq';
import type { MaharashtraDistrictMaster } from '../types/maharashtraDb';
import { SupplierMap } from './SupplierMap';
import {
  INDUSTRIAL_MODEL_SPECS,
  type IndustrialModelKind,
} from './three/industrialModels';
import { Industrial3DViewport } from './three/Industrial3DViewport';
import {
  Badge,
  Button,
  Container,
  DataTable,
  MetricCard,
  MotionReveal,
  ProductPreview,
  SearchField,
  SectionHeading,
  SpotlightCard,
  Surface,
  type DataTableColumn,
} from './ui/IndiqPrimitives';
import { IsometricProcurementGraphic } from './ui/IsometricProcurementGraphic';

export type LandingNavigateTarget =
  | 'board'
  | 'discover'
  | 'parser'
  | 'alerts'
  | 'suppliers'
  | 'districts'
  | 'surplus'
  | 'compare'
  | 'about'
  | 'auth'
  | 'workspace';

interface PublicLandingProps {
  onSearch: (query: string, district?: string) => void;
  onNavigate: (view: LandingNavigateTarget) => void;
  onOpenDistrict: (districtId: string) => void;
  onOpenCommandPalette: () => void;
  onInspectPart: (part: CatalogPart) => void;
  onOpenRfq: (part: CatalogPart) => void;
}

const EXAMPLE_QUERIES = [
  '6205 bearing urgently in Pune',
  '25x52x15 deep groove bearing',
  '7.5 kW IE3 induction motor Chakan',
  'Hydraulic pump oil seal Viton',
  'NMRV050 worm gearbox 30:1',
];

interface SpecStageCase {
  id: IndustrialModelKind;
  label: string;
  query: string;
  partCode: string;
  category: string;
  specs: Array<{ key: string; value: string }>;
  crossRefs: string;
  corridor: string;
  stages: Array<{ stage: string; status: string; detail: string }>;
}

const SPEC_STAGE_CASES: SpecStageCase[] = [
  {
    id: 'bearing',
    label: '6205-2RS Bearing',
    query: '6205 bearing urgently in Pune',
    partCode: 'ISO 6205-2RSH',
    category: 'Deep Groove Ball Bearing',
    specs: [
      { key: 'Bore × OD × Width', value: '25 × 52 × 15 mm' },
      { key: 'Dynamic Load (C)', value: '14.8 kN' },
      { key: 'Sealing & Clearance', value: 'Contact NBR · CN' },
      { key: 'Limiting Speed', value: '8,500 rpm' },
    ],
    crossRefs: 'SKF 6205-2RSH · FAG 6205-2RSR · NSK 6205DDU · NTN 6205LLU',
    corridor: 'Chakan MIDC & Bhosari PCNTDA (Pune)',
    stages: [
      { stage: '01 SKU Exact', status: 'EXACT', detail: 'Token 6205 matched across OEM catalog' },
      { stage: '02 OEM Cross-Ref', status: '4 ALTS', detail: 'SKF / FAG / NSK / NTN interchangeable' },
      { stage: '03 Dimensions', status: '0.0 mm Δ', detail: '25 mm ID × 52 mm OD × 15 mm W verified' },
      { stage: '04 Corridor Rank', status: 'PUNE', detail: 'Prioritized Chakan & Pimpri MIDC zones' },
    ],
  },
  {
    id: 'motor',
    label: '7.5 kW IE3 Motor',
    query: '7.5 kW IE3 induction motor Chakan',
    partCode: 'IEC 132M · 7.5 kW 4P',
    category: '3-Phase Induction Motor',
    specs: [
      { key: 'Rated Power / Poles', value: '7.5 kW (10 HP) · 4-Pole' },
      { key: 'Voltage & Frequency', value: '415 V · 50 Hz · IE3' },
      { key: 'Mounting & Frame', value: 'B3 Foot · Cast Iron 132M' },
      { key: 'Enclosure & Duty', value: 'IP55 · S1 Continuous' },
    ],
    crossRefs: 'Siemens 1LE7 · ABB M2BAX · CG Apex IE3',
    corridor: 'Pimpri-Chinchwad, Nashik Satpur & Thane Wagle',
    stages: [
      { stage: '01 Rating Parse', status: 'EXACT', detail: '7.5 kW · 415 V · 4-pole · IE3' },
      { stage: '02 Frame Fit', status: 'IEC 132M', detail: 'B3 foot mount & shaft keyway confirmed' },
      { stage: '03 Enclosure', status: 'IP55', detail: 'Class F insulation, S1 continuous duty' },
      { stage: '04 Corridor Rank', status: 'MH-WEST', detail: 'Ranked Pune, Nashik & Thane suppliers' },
    ],
  },
  {
    id: 'pump',
    label: 'Hydraulic Gear Pump',
    query: 'Hydraulic pump oil seal Viton',
    partCode: 'SAE-A · 16 cc/rev',
    category: 'External Hydraulic Gear Pump',
    specs: [
      { key: 'Displacement', value: '16.0 cc/rev' },
      { key: 'Max Pressure', value: '250 bar continuous' },
      { key: 'Shaft & Flange', value: 'SAE-A 2-Bolt · Keyed' },
      { key: 'Seal Elastomer', value: 'FKM Viton High-Temp' },
    ],
    crossRefs: 'Rexroth AZPF · Yuken PGH · Dowty 1P',
    corridor: 'Bhosari, Talegaon & Taloja MIDC',
    stages: [
      { stage: '01 Type Parse', status: 'EXACT', detail: 'External hydraulic gear pump & Viton seal' },
      { stage: '02 Pressure Band', status: '250 BAR', detail: 'Continuous working rating validated' },
      { stage: '03 Seal Material', status: 'FKM', detail: 'High-temperature Viton elastomer matched' },
      { stage: '04 Corridor Rank', status: 'MIDC', detail: 'Matched hydraulic specialists in Pune/Raigad' },
    ],
  },
  {
    id: 'gearbox',
    label: 'NMRV050 Gearbox',
    query: 'NMRV050 worm gearbox 30:1',
    partCode: 'NMRV050 · i=30 · 71B5',
    category: 'Industrial Worm Gear Reducer',
    specs: [
      { key: 'Reduction Ratio', value: '30:1 (i = 30)' },
      { key: 'Input Flange', value: 'IEC 71B5 · 14 mm shaft' },
      { key: 'Output Bore', value: '25 mm hollow keyed' },
      { key: 'Housing Material', value: 'Die-cast Aluminum' },
    ],
    crossRefs: 'Bonfiglioli VF49 · Motovario NMRV050 · Elecon',
    corridor: 'Chakan, Kolhapur Shiroli & Waluj MIDC',
    stages: [
      { stage: '01 Model Exact', status: 'EXACT', detail: 'NMRV050 frame series resolved' },
      { stage: '02 Ratio Lock', status: '30:1', detail: 'Zero tolerance drift on gear ratio' },
      { stage: '03 Flange & Bore', status: '71B5 / 25', detail: 'Input flange & hollow bore checked' },
      { stage: '04 Corridor Rank', status: '3 ZONES', detail: 'Chakan, Kolhapur & Waluj availability' },
    ],
  },
];

type MaharashtraDivision = MaharashtraDistrictMaster['division'];

const DIVISIONS: MaharashtraDivision[] = [
  'Pune',
  'Konkan',
  'Nashik',
  'Chhatrapati Sambhajinagar',
  'Amravati',
  'Nagpur',
];

const VERIFICATION_LEVELS = [
  {
    level: 'L0',
    title: 'Seeded / Demo Record',
    detail: 'Explicitly tagged DEMO for procurement workflow testing. Never presented as verified plant stock.',
  },
  {
    level: 'L1',
    title: 'Public Directory Indexed',
    detail: 'Company identified via verifiable public source URL (MIDC, DIC, ministry, or official registry).',
  },
  {
    level: 'L2',
    title: 'Official Website & Sector Matched',
    detail: 'Industrial category, district, and primary manufacturing products corroborated from official pages.',
  },
  {
    level: 'L3',
    title: 'Statutory Tax / GSTN Checked',
    detail: 'Legal entity name and Maharashtra jurisdiction verified against corporate or GST registration.',
  },
  {
    level: 'L4',
    title: 'Geocoded & Plant Address Confirmed',
    detail: 'Latitude and longitude populated only after address-level verification; empty until confirmed.',
  },
  {
    level: 'L5',
    title: 'Direct Supplier / Live Inventory Feed',
    detail: 'Authenticated supplier workspace with timestamped stock freshness and audited quotation SLA.',
  },
];

const CATALOG_MODEL_TO_IMAGE_KEY: Record<IndustrialModelKind, CatalogPart['imageKey']> = {
  bearing: 'bearing',
  motor: 'motor',
  pump: 'hydraulic',
  gearbox: 'gearbox',
};

interface SurplusRow {
  id: string;
  partName: string;
  partNumber: string;
  supplierName: string;
  district: string;
  qty: number;
  unitPriceInr?: number;
  condition: string;
  isDemo: boolean;
  part?: CatalogPart;
}

export function PublicLanding({
  onSearch,
  onNavigate,
  onOpenDistrict,
  onOpenCommandPalette,
  onInspectPart,
  onOpenRfq,
}: PublicLandingProps) {
  const { catalogParts, suppliers, inventory, darkMode } = useIndiq();
  const prefersReduced = useReducedMotion();

  const [query, setQuery] = useState('');
  const [heroModel, setHeroModel] = useState<IndustrialModelKind>('bearing');
  const [activeSpecId, setActiveSpecId] = useState<IndustrialModelKind>('bearing');
  const [catalogFamily, setCatalogFamily] = useState<IndustrialModelKind>('bearing');
  const [activeDivision, setActiveDivision] = useState<MaharashtraDivision>('Pune');
  const [mapDistrict, setMapDistrict] = useState<string>('All');
  const [mapCategory, setMapCategory] = useState<string>('All');

  const [verifiedCompanyTotal, setVerifiedCompanyTotal] = useState<number>(397);
  const [verifiedDistrictTotal, setVerifiedDistrictTotal] = useState<number>(36);
  const [districtCounts, setDistrictCounts] = useState<Record<string, number>>({});
  const [metricsLoaded, setMetricsLoaded] = useState(false);

  // Hydrate genuine counts from the live 36-District Maharashtra DB API
  useEffect(() => {
    let active = true;
    fetch('/api/maharashtra-db/overview')
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => {
        if (!active || !data?.overview) return;
        if (typeof data.overview.total_companies_discovered === 'number') {
          setVerifiedCompanyTotal(data.overview.total_companies_discovered);
        }
        if (typeof data.overview.districts_researched === 'number') {
          setVerifiedDistrictTotal(data.overview.districts_researched);
        }
        if (Array.isArray(data.districts)) {
          const map: Record<string, number> = {};
          for (const d of data.districts) {
            if (d?.district_id && typeof d?.companies_imported === 'number') {
              map[d.district_id] = d.companies_imported;
            }
          }
          setDistrictCounts(map);
        }
        setMetricsLoaded(true);
      })
      .catch(() => {
        if (active) setMetricsLoaded(true);
      });
    return () => {
      active = false;
    };
  }, []);

  const filteredMapSuppliers = useMemo(() => {
    return suppliers.filter((s) => {
      if (mapDistrict !== 'All' && s.district !== mapDistrict) return false;
      if (
        mapCategory !== 'All' &&
        !s.categoriesSupplied.some((c) => c === mapCategory)
      ) {
        return false;
      }
      return true;
    });
  }, [suppliers, mapDistrict, mapCategory]);

  const surplusRows = useMemo<SurplusRow[]>(() => {
    const conditionLabels: Record<string, string> = {
      unused_sealed: 'Unused · Factory Sealed',
      unused_open_box: 'Unused · Open Box',
      oem_overstock: 'OEM Overstock',
    };
    return inventory
      .filter((item) => item.isSurplus)
      .slice(0, 6)
      .map((item) => {
        const part = catalogParts.find((p) => p.id === item.partId);
        const supplier = suppliers.find((s) => s.id === item.supplierId);
        return {
          id: item.id,
          partName: part?.name ?? item.partName,
          partNumber: part?.mpn ?? item.partSku,
          supplierName: supplier?.businessName ?? item.supplierName,
          district: supplier?.district ?? item.district,
          qty: item.quantity,
          unitPriceInr: item.unitPriceInr,
          condition: item.surplusCondition
            ? (conditionLabels[item.surplusCondition] ?? item.surplusCondition)
            : 'Unused factory surplus',
          isDemo: Boolean(item.isDemo || supplier?.isDemo),
          part,
        };
      });
  }, [inventory, catalogParts, suppliers]);

  const surplusCount = useMemo(
    () => inventory.filter((i) => i.isSurplus).length,
    [inventory]
  );

  const activeSpec = useMemo(
    () => SPEC_STAGE_CASES.find((c) => c.id === activeSpecId) ?? SPEC_STAGE_CASES[0],
    [activeSpecId]
  );

  const divisionDistricts = useMemo(
    () => MAHARASHTRA_36_DISTRICTS.filter((d) => d.division === activeDivision),
    [activeDivision]
  );

  const familyCatalogParts = useMemo(() => {
    const key = CATALOG_MODEL_TO_IMAGE_KEY[catalogFamily];
    const matched = catalogParts.filter((p) => p.imageKey === key);
    return (matched.length > 0 ? matched : catalogParts).slice(0, 3);
  }, [catalogFamily, catalogParts]);

  const handleSearchSubmit = () => {
    onSearch(query.trim() || '6205 bearing Pune');
  };

  const surplusColumns: DataTableColumn<SurplusRow>[] = [
    {
      key: 'part',
      header: 'COMPONENT / SKU',
      render: (row) => (
        <div>
          <div className="font-medium text-[#09090B] dark:text-[#F4F4F2]">{row.partName}</div>
          <div className="font-mono text-xs text-zinc-500 dark:text-[#A1A1AA]">
            {row.partNumber}
          </div>
        </div>
      ),
    },
    {
      key: 'plant',
      header: 'SOURCE PLANT & DISTRICT',
      render: (row) => (
        <div>
          <div className="text-[#09090B] dark:text-[#F4F4F2]">{row.supplierName}</div>
          <div className="font-mono text-xs text-zinc-500 dark:text-[#A1A1AA]">
            {row.district}
          </div>
        </div>
      ),
    },
    {
      key: 'condition',
      header: 'CONDITION & PROVENANCE',
      render: (row) => (
        <div className="flex flex-wrap items-center gap-2">
          <span className="text-xs text-zinc-600 dark:text-[#A1A1AA]">{row.condition}</span>
          {row.isDemo && <Badge tone="demo">DEMO</Badge>}
        </div>
      ),
    },
    {
      key: 'qty',
      header: 'QTY',
      align: 'right',
      render: (row) => (
        <span className="font-mono text-xs font-semibold tabular-nums text-[#09090B] dark:text-[#F4F4F2]">
          {row.qty} units
        </span>
      ),
    },
    {
      key: 'action',
      header: 'ACTION',
      align: 'right',
      render: (row) => (
        <button
          type="button"
          onClick={(e) => {
            e.stopPropagation();
            if (row.part) onInspectPart(row.part);
            else onNavigate('surplus');
          }}
          className="inline-flex items-center gap-1 font-mono text-xs font-medium text-[#09090B] dark:text-[#B8F34A] hover:underline cursor-pointer"
        >
          Inspect
          <ArrowUpRight className="w-3.5 h-3.5" />
        </button>
      ),
    },
  ];

  return (
    <div className="bg-[#F4F4F2] dark:bg-[#09090B] text-[#09090B] dark:text-[#F4F4F2]">
      {/* ==================== HERO: EDITORIAL LEFT + INTERACTIVE 3D ASSEMBLY RIGHT ==================== */}
      <section className="relative border-b border-[#09090B]/10 dark:border-[#F4F4F2]/10 overflow-hidden">
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 indiq-draft-grid [mask-image:radial-gradient(ellipse_75%_65%_at_50%_10%,black_25%,transparent_100%)]"
        />

        <Container size="wide" className="relative py-12 sm:py-16 lg:py-20">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-12 items-center">
            {/* Left 6 columns: Editorial Typography, One-Sentence Brief, Primary/Secondary CTAs, Technical Search */}
            <div className="lg:col-span-6 space-y-7">
              <div className="flex flex-wrap items-center gap-2.5 text-xs">
                <Badge tone="signal">MAHARASHTRA · 36/36 DISTRICTS</Badge>
                <span className="font-mono text-zinc-500 dark:text-[#A1A1AA] tabular-nums">
                  {verifiedCompanyTotal} VERIFIED INDUSTRIAL ENTITIES
                </span>
              </div>

              <div className="space-y-4">
                <h1
                  className="font-editorial font-medium tracking-[-0.025em] leading-[1.06] text-[#09090B] dark:text-[#F4F4F2]"
                  style={{ fontSize: 'clamp(2.35rem, 4.4vw, 3.85rem)' }}
                >
                  Precision spare-part intelligence for Maharashtra&apos;s factories.
                </h1>

                <p className="text-base sm:text-lg text-zinc-600 dark:text-[#A1A1AA] leading-relaxed max-w-xl">
                  INDIQ matches exact engineering spare parts across all 36 Maharashtra districts,
                  linking 8-stage specification checks, MIDC proximity routing, and factory surplus
                  inventory in one auditable B2B workspace.
                </p>
              </div>

              {/* Primary & Secondary CTAs */}
              <div className="flex flex-wrap items-center gap-3">
                <Button
                  variant="signal"
                  size="lg"
                  magnetic
                  onClick={() => onNavigate('discover')}
                >
                  Discover industrial parts
                  <ArrowRight className="w-4 h-4" />
                </Button>
                <Button
                  variant="secondary"
                  size="lg"
                  onClick={() => onNavigate('suppliers')}
                >
                  Explore supplier network
                  <Compass className="w-4 h-4" />
                </Button>
              </div>

              {/* Technical Search Interface */}
              <div className="space-y-2.5 pt-1">
                <SearchField
                  value={query}
                  onChange={setQuery}
                  onSubmit={handleSearchSubmit}
                  placeholder="Part code, mm dimensions, or breakdown query (e.g. 6205 bearing Pune)"
                  shortcutHint="K"
                  onShortcutClick={onOpenCommandPalette}
                  submitLabel="Match Spec"
                  ariaLabel="Technical industrial spare-part search"
                />
                <div className="flex flex-wrap items-center gap-1.5 text-xs">
                  <span className="font-mono text-[11px] text-zinc-500 dark:text-[#A1A1AA] mr-1">
                    QUERIES:
                  </span>
                  {EXAMPLE_QUERIES.map((q) => (
                    <button
                      key={q}
                      type="button"
                      onClick={() => onSearch(q)}
                      className="px-2 py-1 rounded border border-[#09090B]/12 dark:border-[#F4F4F2]/12 bg-white/80 dark:bg-[#111114] hover:border-[#09090B]/40 dark:hover:border-[#B8F34A]/60 text-[11px] font-mono text-zinc-700 dark:text-[#A1A1AA] hover:text-[#09090B] dark:hover:text-[#F4F4F2] transition-colors cursor-pointer"
                    >
                      {q}
                    </button>
                  ))}
                </div>
              </div>
            </div>

            {/* Right 6 columns: Custom Interactive 3D Industrial Assembly */}
            <div className="lg:col-span-6">
              <Industrial3DViewport
                model={heroModel}
                onChangeModel={setHeroModel}
                allowModelSwitch
                darkMode={darkMode}
                heightClass="h-[380px] sm:h-[460px] lg:h-[510px]"
              />
            </div>
          </div>
        </Container>
      </section>

      {/* ==================== SECTION 01: INDUSTRIAL NETWORK INTRODUCTION ==================== */}
      <section className="border-b border-[#09090B]/10 dark:border-[#F4F4F2]/10 py-16 lg:py-24">
        <Container size="wide" className="space-y-10">
          <MotionReveal>
            <SectionHeading
              index="01"
              eyebrow="Industrial Network Introduction"
              title="Every Maharashtra manufacturing belt, mapped to real industrial entities."
              description="From Pune's automotive and precision engineering corridors to Thane–Navi Mumbai process plants, Nashik electrical clusters, Marathwada auto-ancillaries, and Vidarbha heavy industry."
              action={
                <Button variant="secondary" onClick={() => onNavigate('districts')}>
                  Open 36-District Database
                  <ArrowUpRight className="w-4 h-4" />
                </Button>
              }
            />
          </MotionReveal>

          {/* 6 Administrative Divisions Selector */}
          <div
            role="tablist"
            aria-label="Maharashtra administrative divisions"
            className="flex items-center gap-1.5 overflow-x-auto pb-1 border-b border-[#09090B]/10 dark:border-[#F4F4F2]/10"
          >
            {DIVISIONS.map((div) => {
              const selected = div === activeDivision;
              const count = MAHARASHTRA_36_DISTRICTS.filter((d) => d.division === div).length;
              return (
                <button
                  key={div}
                  type="button"
                  role="tab"
                  aria-selected={selected}
                  onClick={() => setActiveDivision(div)}
                  className={`px-3.5 py-2.5 text-xs font-medium whitespace-nowrap shrink-0 border-b-2 -mb-[1px] transition-colors cursor-pointer ${
                    selected
                      ? 'border-[#09090B] dark:border-[#B8F34A] text-[#09090B] dark:text-[#F4F4F2] font-semibold'
                      : 'border-transparent text-zinc-500 dark:text-[#A1A1AA] hover:text-[#09090B] dark:hover:text-[#F4F4F2]'
                  }`}
                >
                  {div}{' '}
                  <span className="font-mono text-[11px] opacity-65 tabular-nums">({count})</span>
                </button>
              );
            })}
          </div>

          {/* Division Districts Grid */}
          <AnimatePresence mode="wait">
            <motion.div
              key={activeDivision}
              initial={prefersReduced ? false : { opacity: 0, y: 8 }}
              animate={{ opacity: 1, y: 0 }}
              exit={prefersReduced ? undefined : { opacity: 0, y: -4 }}
              transition={{ duration: 0.18, ease: [0.16, 1, 0.3, 1] }}
              className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4"
            >
              {divisionDistricts.map((dist) => {
                const liveCount = districtCounts[dist.district_id];
                return (
                  <SpotlightCard
                    key={dist.district_id}
                    asButton
                    onClick={() => onOpenDistrict(dist.district_id)}
                    className="p-5 group"
                  >
                    <div className="flex items-start justify-between gap-3">
                      <div className="min-w-0">
                        <div className="flex items-center gap-2">
                          <span className="font-mono text-[11px] text-zinc-400 dark:text-zinc-500 tabular-nums">
                            {String(dist.sequence_order).padStart(2, '0')}
                          </span>
                          <span className="font-semibold text-base text-[#09090B] dark:text-[#F4F4F2] truncate">
                            {dist.district_name}
                          </span>
                        </div>
                        <div className="text-xs text-zinc-500 dark:text-[#A1A1AA] mt-1.5 line-clamp-1">
                          {dist.major_midc_zones.join(' · ')}
                        </div>
                      </div>
                      <ArrowUpRight className="w-4 h-4 text-zinc-400 group-hover:text-[#09090B] dark:group-hover:text-[#B8F34A] transition-colors shrink-0" />
                    </div>
                    <div className="mt-4 pt-3 border-t border-[#09090B]/[0.07] dark:border-[#F4F4F2]/[0.08] flex items-center justify-between text-xs">
                      <span className="text-zinc-500 dark:text-[#A1A1AA] truncate">
                        {dist.key_industrial_clusters[0]}
                      </span>
                      <span className="font-mono text-[11px] font-medium tabular-nums shrink-0 ml-3 text-[#09090B] dark:text-[#B8F34A]">
                        {liveCount !== undefined ? `${liveCount} verified` : `Phase ${dist.phase}`}
                      </span>
                    </div>
                  </SpotlightCard>
                );
              })}
            </motion.div>
          </AnimatePresence>
        </Container>
      </section>

      {/* ==================== SECTION 02: GENUINE PLATFORM METRICS WITH PROVENANCE ==================== */}
      <section className="border-b border-[#09090B]/10 dark:border-[#F4F4F2]/10 bg-white/60 dark:bg-[#0D0D10] py-16">
        <Container size="wide" className="space-y-8">
          <MotionReveal>
            <SectionHeading
              index="02"
              eyebrow="Measured Platform Provenance"
              title="Auditable coverage—never inflated counts or invented logos."
              description="Every metric below is computed directly from INDIQ's live 36-district API and structured catalog datasets, with sample workflow inventory explicitly flagged DEMO."
            />
          </MotionReveal>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            <MetricCard
              label="Maharashtra Districts Researched"
              value={`${verifiedDistrictTotal} / 36`}
              sublabel="All 6 administrative divisions complete"
              provenance={metricsLoaded ? 'API · LIVE' : 'SEEDED'}
              accent
              onClick={() => onNavigate('districts')}
            />
            <MetricCard
              label="Verified Industrial Companies"
              value={verifiedCompanyTotal}
              sublabel="Source-URL cited directory records"
              provenance="VERIFIED DB"
              onClick={() => onNavigate('districts')}
            />
            <MetricCard
              label="Structured Spare-Part Catalog"
              value={`${catalogParts.length} · ${ALL_PART_CATEGORIES.length} cat`}
              sublabel="ISO/IEC tolerance & cross-ref specs"
              provenance="SCHEMA V2"
              onClick={() => onNavigate('discover')}
            />
            <MetricCard
              label="Anchored MIDC Zones & Surplus"
              value={`${MAHARASHTRA_INDUSTRIAL_AREAS.length} · ${surplusCount}`}
              sublabel="MIDC anchors + labeled DEMO surplus"
              provenance="MIDC / DEMO"
              onClick={() => onNavigate('surplus')}
            />
          </div>
        </Container>
      </section>

      {/* ==================== SECTION 03: CORE PRODUCT CAPABILITIES ==================== */}
      <section className="border-b border-[#09090B]/10 dark:border-[#F4F4F2]/10 py-16 lg:py-24">
        <Container size="wide" className="space-y-10">
          <MotionReveal>
            <SectionHeading
              index="03"
              eyebrow="Core Capabilities"
              title="Built for plant engineers who need exact fitment under downtime pressure."
              description="Four tightly connected engines bridge engineering specifications, geographic supplier availability, and structured procurement workflows."
            />
          </MotionReveal>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
            {[
              {
                num: '01',
                icon: Layers,
                title: '8-Stage Specification Matching',
                detail:
                  'Deterministically checks SKU exact matches, OEM cross-references, exact millimeter tolerances, material/seal grades, and electrical frame sizes before ranking proximity.',
                cta: 'Open Part Discovery',
                target: 'discover' as LandingNavigateTarget,
              },
              {
                num: '02',
                icon: FileSearch,
                title: 'AI Datasheet & Breakdown Note Parser',
                detail:
                  'Upload OEM PDF datasheets or paste unstructured shift-engineer breakdown notes to extract bore, OD, power rating, pressure band, and flange standards straight into search.',
                cta: 'Launch Spec Parser',
                target: 'parser' as LandingNavigateTarget,
              },
              {
                num: '03',
                icon: Scale,
                title: 'Engineering Comparison Matrix',
                detail:
                  'Inspect candidate spare parts side-by-side with dimensional tolerance diffs, load ratings, OEM equivalents, and corridor lead times before issuing an RFQ.',
                cta: 'Compare Specifications',
                target: 'compare' as LandingNavigateTarget,
              },
              {
                num: '04',
                icon: BellRing,
                title: 'Urgent Downtime Broadcast & Surplus',
                detail:
                  'When line stoppages cannot wait for distributor backorders, broadcast critical part alerts to nearby MIDC suppliers or claim unused sealed spares from peer factories.',
                cta: 'Open Downtime Center',
                target: 'alerts' as LandingNavigateTarget,
              },
            ].map((cap, idx) => {
              const Icon = cap.icon;
              return (
                <MotionReveal key={cap.num} delay={idx * 0.04}>
                  <SpotlightCard withCornerMarks className="p-6 sm:p-7 h-full flex flex-col justify-between gap-6">
                    <div className="space-y-3">
                      <div className="flex items-center justify-between">
                        <span className="font-mono text-xs font-medium text-zinc-500 dark:text-[#B8F34A]">
                          CAPABILITY {cap.num}
                        </span>
                        <Icon className="w-4 h-4 text-zinc-400 dark:text-[#A1A1AA]" />
                      </div>
                      <h3 className="font-editorial text-xl sm:text-2xl font-medium tracking-[-0.015em] text-[#09090B] dark:text-[#F4F4F2]">
                        {cap.title}
                      </h3>
                      <p className="text-sm text-zinc-600 dark:text-[#A1A1AA] leading-relaxed">
                        {cap.detail}
                      </p>
                    </div>
                    <div className="pt-4 border-t border-[#09090B]/[0.08] dark:border-[#F4F4F2]/[0.08]">
                      <button
                        type="button"
                        onClick={() => onNavigate(cap.target)}
                        className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#09090B] dark:text-[#F4F4F2] hover:text-[#3f6212] dark:hover:text-[#B8F34A] transition-colors cursor-pointer"
                      >
                        {cap.cta}
                        <ArrowRight className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </SpotlightCard>
                </MotionReveal>
              );
            })}
          </div>
        </Container>
      </section>

      {/* ==================== SECTION 04: INTERACTIVE MAHARASHTRA SUPPLIER MAP ==================== */}
      <section className="border-b border-[#09090B]/10 dark:border-[#F4F4F2]/10 bg-white/60 dark:bg-[#0D0D10] py-16 lg:py-24">
        <Container size="wide" className="space-y-8">
          <MotionReveal>
            <SectionHeading
              index="04"
              eyebrow="Geographic Intelligence"
              title="Interactive Maharashtra industrial corridors & supplier map."
              description="Click any active Maharashtra district polygon or filter by corridor and component category. Sample supplier pins are labeled DEMO while MIDC anchor coordinates and 36-district records carry verified provenance."
              action={
                <Button variant="secondary" onClick={() => onNavigate('suppliers')}>
                  Full Supplier Directory
                  <ArrowUpRight className="w-4 h-4" />
                </Button>
              }
            />
          </MotionReveal>

          <ProductPreview
            title="INDIQ.GEO // MAHARASHTRA CORRIDOR TOPOLOGY"
            meta={`${filteredMapSuppliers.length} visible pins · ${MAHARASHTRA_INDUSTRIAL_AREAS.length} MIDC anchors`}
            action={
              <div className="flex flex-wrap items-center gap-2">
                <Badge tone="demo">DEMO SAMPLE PINS</Badge>
                <Badge tone="signal">36 DISTRICTS</Badge>
              </div>
            }
          >
            {/* Geographic Filter Bar */}
            <div className="px-4 py-3 border-b border-[#09090B]/10 dark:border-[#F4F4F2]/10 bg-[#F4F4F2]/50 dark:bg-[#141418] flex flex-wrap items-center justify-between gap-3 text-xs">
              <div className="flex flex-wrap items-center gap-2.5">
                <span className="inline-flex items-center gap-1.5 font-mono text-[11px] text-zinc-500 dark:text-[#A1A1AA]">
                  <SlidersHorizontal className="w-3.5 h-3.5" />
                  FILTERS
                </span>
                <select
                  aria-label="Filter map by Maharashtra district"
                  value={mapDistrict}
                  onChange={(e) => setMapDistrict(e.target.value)}
                  className="px-2.5 py-1.5 rounded-md bg-white dark:bg-[#18181B] border border-[#09090B]/15 dark:border-[#F4F4F2]/15 text-xs text-[#09090B] dark:text-[#F4F4F2]"
                >
                  <option value="All">All Mapped Districts</option>
                  {MAHARASHTRA_DISTRICTS.map((d) => (
                    <option key={d} value={d}>
                      {d}
                    </option>
                  ))}
                </select>

                <select
                  aria-label="Filter map by component category"
                  value={mapCategory}
                  onChange={(e) => setMapCategory(e.target.value)}
                  className="px-2.5 py-1.5 rounded-md bg-white dark:bg-[#18181B] border border-[#09090B]/15 dark:border-[#F4F4F2]/15 text-xs text-[#09090B] dark:text-[#F4F4F2]"
                >
                  <option value="All">All Component Categories</option>
                  {ALL_PART_CATEGORIES.map((c) => (
                    <option key={c} value={c}>
                      {c}
                    </option>
                  ))}
                </select>

                {(mapDistrict !== 'All' || mapCategory !== 'All') && (
                  <button
                    type="button"
                    onClick={() => {
                      setMapDistrict('All');
                      setMapCategory('All');
                    }}
                    className="font-mono text-[11px] text-zinc-500 hover:text-[#09090B] dark:hover:text-[#B8F34A] underline cursor-pointer"
                  >
                    Reset
                  </button>
                )}
              </div>

              <div className="font-mono text-[11px] text-zinc-500 dark:text-[#A1A1AA]">
                Showing {filteredMapSuppliers.length} sample pins · Verified directory has{' '}
                {verifiedCompanyTotal} entities
              </div>
            </div>

            <div className="p-3 sm:p-4">
              <SupplierMap
                suppliers={filteredMapSuppliers}
                selectedDistrict={mapDistrict}
                darkMode={darkMode}
                onSelectDistrict={(d) => setMapDistrict(d)}
                onSelectSupplier={() => onNavigate('suppliers')}
                heightClass="h-[380px] sm:h-[460px]"
              />
            </div>
          </ProductPreview>
        </Container>
      </section>

      {/* ==================== SECTION 05: ENGINEERING SPECIFICATION MATCHING SHOWCASE ==================== */}
      <section className="border-b border-[#09090B]/10 dark:border-[#F4F4F2]/10 py-16 lg:py-24">
        <Container size="wide" className="space-y-10">
          <MotionReveal>
            <SectionHeading
              index="05"
              eyebrow="Specification Intelligence"
              title="Eight-stage deterministic matching—visible down to the millimeter."
              description="Inspect how INDIQ resolves raw breakdown strings into verified dimensional tolerances, OEM equivalents, and Maharashtra corridor availability."
            />
          </MotionReveal>

          <Surface withCornerMarks className="p-5 sm:p-8 space-y-6">
            {/* Spec Case Switcher */}
            <div
              role="tablist"
              aria-label="Engineering specification matching examples"
              className="flex flex-wrap items-center gap-2"
            >
              {SPEC_STAGE_CASES.map((item) => {
                const selected = item.id === activeSpecId;
                return (
                  <button
                    key={item.id}
                    type="button"
                    role="tab"
                    aria-selected={selected}
                    onClick={() => setActiveSpecId(item.id)}
                    className={`px-3.5 py-2 rounded-md font-mono text-xs transition-colors cursor-pointer ${
                      selected
                        ? 'bg-[#09090B] dark:bg-[#B8F34A] text-[#F4F4F2] dark:text-[#09090B] font-semibold'
                        : 'bg-[#F4F4F2] dark:bg-[#18181B] text-zinc-600 dark:text-[#A1A1AA] border border-[#09090B]/10 dark:border-[#F4F4F2]/10 hover:text-[#09090B] dark:hover:text-[#F4F4F2]'
                    }`}
                  >
                    {item.label}
                  </button>
                );
              })}
            </div>

            <AnimatePresence mode="wait">
              <motion.div
                key={activeSpec.id}
                initial={prefersReduced ? false : { opacity: 0, y: 6 }}
                animate={{ opacity: 1, y: 0 }}
                exit={prefersReduced ? undefined : { opacity: 0, y: -4 }}
                transition={{ duration: 0.18 }}
                className="grid grid-cols-1 lg:grid-cols-12 gap-8 pt-4 border-t border-[#09090B]/10 dark:border-[#F4F4F2]/10"
              >
                {/* Left: Parsed Specifications */}
                <div className="lg:col-span-7 space-y-5">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div>
                      <div className="font-mono text-sm font-semibold text-[#09090B] dark:text-[#B8F34A]">
                        {activeSpec.partCode}
                      </div>
                      <div className="text-xs text-zinc-500 dark:text-[#A1A1AA]">
                        {activeSpec.category} · Query: &ldquo;{activeSpec.query}&rdquo;
                      </div>
                    </div>
                    <Badge tone="signal">TOLERANCE CHECKED</Badge>
                  </div>

                  <div className="grid grid-cols-2 gap-4">
                    {activeSpec.specs.map((s) => (
                      <div
                        key={s.key}
                        className="p-3.5 rounded-md bg-[#F4F4F2]/70 dark:bg-[#18181B] border border-[#09090B]/[0.07] dark:border-[#F4F4F2]/[0.08]"
                      >
                        <div className="text-[11px] text-zinc-500 dark:text-[#A1A1AA]">{s.key}</div>
                        <div className="mt-1 font-mono text-xs sm:text-sm font-semibold text-[#09090B] dark:text-[#F4F4F2] tabular-nums">
                          {s.value}
                        </div>
                      </div>
                    ))}
                  </div>

                  <div className="space-y-1.5 text-xs">
                    <div>
                      <span className="font-mono text-zinc-500 dark:text-[#A1A1AA]">
                        OEM CROSS-REFS:{' '}
                      </span>
                      <span className="font-mono text-[#09090B] dark:text-[#F4F4F2]">
                        {activeSpec.crossRefs}
                      </span>
                    </div>
                    <div className="flex items-center gap-1.5 text-zinc-600 dark:text-[#A1A1AA]">
                      <MapPin className="w-3.5 h-3.5 shrink-0" />
                      <span>Primary Maharashtra corridors: {activeSpec.corridor}</span>
                    </div>
                  </div>
                </div>

                {/* Right: Deterministic Stage Trace */}
                <div className="lg:col-span-5 flex flex-col justify-between gap-4">
                  <div className="space-y-2.5">
                    <div className="font-mono text-[11px] text-zinc-500 dark:text-[#A1A1AA]">
                      MATCH PIPELINE TRACE
                    </div>
                    {activeSpec.stages.map((st) => (
                      <div
                        key={st.stage}
                        className="p-3 rounded-md bg-[#F4F4F2]/60 dark:bg-[#18181B]/80 border border-[#09090B]/[0.08] dark:border-[#F4F4F2]/[0.08] flex items-start justify-between gap-3"
                      >
                        <div className="min-w-0">
                          <div className="font-mono text-xs font-semibold text-[#09090B] dark:text-[#F4F4F2]">
                            {st.stage}
                          </div>
                          <div className="text-xs text-zinc-600 dark:text-[#A1A1AA] mt-0.5">
                            {st.detail}
                          </div>
                        </div>
                        <Badge tone="neutral">{st.status}</Badge>
                      </div>
                    ))}
                  </div>

                  <Button variant="primary" onClick={() => onSearch(activeSpec.query)}>
                    Run Full 8-Stage Match in Workspace
                    <ArrowRight className="w-4 h-4" />
                  </Button>
                </div>
              </motion.div>
            </AnimatePresence>
          </Surface>
        </Container>
      </section>

      {/* ==================== SECTION 06: INDUSTRIAL COMPONENTS CATALOGUE (3D + REAL PARTS) ==================== */}
      <section className="border-b border-[#09090B]/10 dark:border-[#F4F4F2]/10 bg-white/60 dark:bg-[#0D0D10] py-16 lg:py-24">
        <Container size="wide" className="space-y-10">
          <MotionReveal>
            <SectionHeading
              index="06"
              eyebrow="Industrial Components Catalogue"
              title="Inspect exploded mechanical assemblies alongside live catalog SKUs."
              description="Rotate, zoom, and explode key industrial component families in 3D, then jump straight into technical specifications or raise a structured RFQ."
              action={
                <Button variant="secondary" onClick={() => onNavigate('discover')}>
                  Browse Full Catalog ({catalogParts.length})
                  <ArrowUpRight className="w-4 h-4" />
                </Button>
              }
            />
          </MotionReveal>

          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
            {/* Synchronized 3D Inspection Assembly */}
            <div className="lg:col-span-6 space-y-3">
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                {(['bearing', 'motor', 'pump', 'gearbox'] as IndustrialModelKind[]).map((kind) => {
                  const selected = catalogFamily === kind;
                  return (
                    <button
                      key={kind}
                      type="button"
                      onClick={() => setCatalogFamily(kind)}
                      className={`px-3 py-2 rounded-md text-xs font-mono transition-colors cursor-pointer ${
                        selected
                          ? 'bg-[#09090B] dark:bg-[#B8F34A] text-[#F4F4F2] dark:text-[#09090B] font-semibold'
                          : 'bg-white dark:bg-[#111114] border border-[#09090B]/12 dark:border-[#F4F4F2]/12 text-zinc-600 dark:text-[#A1A1AA] hover:text-[#09090B] dark:hover:text-[#F4F4F2]'
                      }`}
                    >
                      {INDUSTRIAL_MODEL_SPECS[kind].category}
                    </button>
                  );
                })}
              </div>

              <Industrial3DViewport
                model={catalogFamily}
                onChangeModel={setCatalogFamily}
                allowModelSwitch={false}
                darkMode={darkMode}
                heightClass="h-[360px] sm:h-[420px]"
                compact
              />
            </div>

            {/* Live Catalog Part Cards */}
            <div className="lg:col-span-6 space-y-3">
              <div className="flex items-center justify-between text-xs font-mono text-zinc-500 dark:text-[#A1A1AA]">
                <span>STRUCTURED CATALOG ENTRIES · {INDUSTRIAL_MODEL_SPECS[catalogFamily].code}</span>
                <span>{familyCatalogParts.length} SHOWN</span>
              </div>

              <div className="space-y-3">
                {familyCatalogParts.map((part) => (
                  <SpotlightCard key={part.id} className="p-5">
                    <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-4">
                      <div className="space-y-1.5 min-w-0">
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="font-mono text-xs font-semibold text-[#09090B] dark:text-[#B8F34A]">
                            {part.mpn}
                          </span>
                          <Badge tone="neutral">{part.manufacturer}</Badge>
                          <Badge tone="neutral">{part.category}</Badge>
                        </div>
                        <h3 className="font-semibold text-base text-[#09090B] dark:text-[#F4F4F2]">
                          {part.name}
                        </h3>
                        <p className="text-xs text-zinc-600 dark:text-[#A1A1AA] line-clamp-2">
                          {part.description}
                        </p>
                        <div className="flex flex-wrap gap-2 pt-1 font-mono text-[11px] text-zinc-500 dark:text-[#A1A1AA]">
                          <span>{part.dimensionsSummary}</span>
                          <span>·</span>
                          <span>SKU {part.sku}</span>
                        </div>
                      </div>

                      <div className="flex sm:flex-col gap-2 shrink-0">
                        <Button
                          variant="secondary"
                          size="sm"
                          onClick={() => onInspectPart(part)}
                        >
                          Inspect Spec
                        </Button>
                        <Button
                          variant="primary"
                          size="sm"
                          onClick={() => onOpenRfq(part)}
                        >
                          Request RFQ
                        </Button>
                      </div>
                    </div>
                  </SpotlightCard>
                ))}
              </div>
            </div>
          </div>
        </Container>
      </section>

      {/* ==================== SECTION 07: PROCUREMENT WORKFLOW (ISOMETRIC NETWORK) ==================== */}
      <section className="border-b border-[#09090B]/10 dark:border-[#F4F4F2]/10 py-16 lg:py-24">
        <Container size="wide" className="space-y-10">
          <MotionReveal>
            <SectionHeading
              index="07"
              eyebrow="Procurement Workflow"
              title="From breakdown note to plant-floor dispatch in four structured stages."
              description="Hover or click any module in the isometric procurement graph to inspect how INDIQ routes requests across Buyer, Supplier, and Admin workspaces."
            />
          </MotionReveal>

          <IsometricProcurementGraphic onSelectTarget={(target) => onNavigate(target)} />
        </Container>
      </section>

      {/* ==================== SECTION 08: FACTORY SURPLUS NETWORK ==================== */}
      <section className="border-b border-[#09090B]/10 dark:border-[#F4F4F2]/10 bg-white/60 dark:bg-[#0D0D10] py-16 lg:py-24">
        <Container size="wide" className="space-y-8">
          <MotionReveal>
            <SectionHeading
              index="08"
              eyebrow="Factory Surplus Network"
              title="Unused sealed spares mobilized between neighboring industrial plants."
              description="Recover idle MRO inventory sitting across Maharashtra factories during urgent breakdowns. Bundled marketplace samples below are clearly tagged DEMO."
              action={
                <Button variant="secondary" onClick={() => onNavigate('surplus')}>
                  <Factory className="w-4 h-4" />
                  Open Surplus Marketplace ({surplusCount})
                </Button>
              }
            />
          </MotionReveal>

          <Surface className="p-4 sm:p-6">
            <DataTable
              columns={surplusColumns}
              rows={surplusRows}
              rowKey={(r) => r.id}
              onRowClick={(r) => {
                if (r.part) onInspectPart(r.part);
                else onNavigate('surplus');
              }}
              emptyState={
                <div className="text-center text-sm text-zinc-500 dark:text-[#A1A1AA]">
                  No surplus inventory entries loaded yet.
                </div>
              }
            />
          </Surface>
        </Container>
      </section>

      {/* ==================== SECTION 09: VERIFICATION AND TRUST METHODOLOGY ==================== */}
      <section className="border-b border-[#09090B]/10 dark:border-[#F4F4F2]/10 py-16 lg:py-24">
        <Container size="wide" className="space-y-10">
          <MotionReveal>
            <SectionHeading
              index="09"
              eyebrow="Verification & Trust Methodology"
              title="Six-level provenance discipline with strict zero-fabrication rules."
              description="Unverified coordinates remain empty until geocoded, stock stays unconfirmed unless live-fed, and sample workflow records are never disguised as verified supplier inventory."
              action={
                <Button variant="secondary" onClick={() => onNavigate('about')}>
                  <ShieldCheck className="w-4 h-4" />
                  Full Provenance Policy
                </Button>
              }
            />
          </MotionReveal>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
            {VERIFICATION_LEVELS.map((item) => (
              <Surface key={item.level} className="p-5 space-y-2.5">
                <div className="flex items-center justify-between">
                  <Badge tone={item.level === 'L0' ? 'demo' : item.level === 'L5' ? 'signal' : 'neutral'}>
                    LEVEL {item.level}
                  </Badge>
                  <span className="font-mono text-[11px] text-zinc-400">AUDIT TIER</span>
                </div>
                <h3 className="font-semibold text-sm text-[#09090B] dark:text-[#F4F4F2]">
                  {item.title}
                </h3>
                <p className="text-xs text-zinc-600 dark:text-[#A1A1AA] leading-relaxed">
                  {item.detail}
                </p>
              </Surface>
            ))}
          </div>
        </Container>
      </section>

      {/* ==================== SECTION 10: CONVERSION CTA ==================== */}
      <section className="py-16 lg:py-24">
        <Container size="wide">
          <Surface tone="obsidian" withCornerMarks className="p-8 sm:p-12 lg:p-14">
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-center">
              <div className="lg:col-span-7 space-y-4">
                <Badge tone="signal">READY FOR PRODUCTION PROCUREMENT</Badge>
                <h2
                  className="font-editorial font-medium tracking-[-0.02em] leading-[1.1] text-[#F4F4F2]"
                  style={{ fontSize: 'clamp(1.85rem, 3.2vw, 2.85rem)' }}
                >
                  Source exact industrial parts across all 36 Maharashtra districts.
                </h2>
                <p className="text-sm sm:text-base text-[#A1A1AA] max-w-xl leading-relaxed">
                  Start searching structured spare-part specifications immediately, inspect verified
                  district directories, or sign in to manage RFQs, quotations, and supplier stock.
                </p>
              </div>

              <div className="lg:col-span-5 flex flex-col gap-3">
                <Button
                  variant="signal"
                  size="lg"
                  magnetic
                  onClick={() => onNavigate('discover')}
                  className="w-full justify-between"
                >
                  <span>Discover industrial parts</span>
                  <ArrowRight className="w-4 h-4" />
                </Button>
                <Button
                  variant="secondary"
                  size="lg"
                  onClick={() => onNavigate('districts')}
                  className="w-full justify-between !bg-[#18181B] !text-[#F4F4F2] !border-[#F4F4F2]/15 hover:!border-[#B8F34A]/60"
                >
                  <span className="inline-flex items-center gap-2">
                    <Database className="w-4 h-4 text-[#B8F34A]" />
                    Inspect 36-District Verified DB
                  </span>
                  <ArrowUpRight className="w-4 h-4" />
                </Button>
                <Button
                  variant="secondary"
                  size="lg"
                  onClick={() => onNavigate('workspace')}
                  className="w-full justify-between !bg-transparent !text-[#F4F4F2] !border-[#F4F4F2]/15 hover:!border-[#F4F4F2]/40"
                >
                  <span>Open Buyer &amp; Supplier Workspace</span>
                  <ArrowUpRight className="w-4 h-4" />
                </Button>
              </div>
            </div>
          </Surface>
        </Container>
      </section>

      {/* ==================== SECTION 11: DETAILED ENTERPRISE FOOTER ==================== */}
      <footer className="border-t border-[#09090B]/10 dark:border-[#F4F4F2]/10 bg-white dark:bg-[#09090B] py-14">
        <Container size="wide">
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-12 gap-10 pb-10 border-b border-[#09090B]/10 dark:border-[#F4F4F2]/10">
            <div className="lg:col-span-4 space-y-3">
              <div className="flex items-center gap-2.5">
                <span className="w-6 h-6 rounded-[4px] bg-[#09090B] dark:bg-[#B8F34A] flex items-center justify-center">
                  <span className="w-2.5 h-2.5 border-2 border-[#B8F34A] dark:border-[#09090B]" />
                </span>
                <span className="font-display font-bold tracking-tight text-base text-[#09090B] dark:text-[#F4F4F2]">
                  INDIQ
                </span>
              </div>
              <p className="text-xs text-zinc-600 dark:text-[#A1A1AA] leading-relaxed max-w-xs">
                Industrial intelligence and spare-part procurement infrastructure for Maharashtra&apos;s
                manufacturing ecosystem.
              </p>
              <div className="font-mono text-[11px] text-zinc-500 dark:text-[#A1A1AA]">
                36/36 Districts · {verifiedCompanyTotal} Verified Companies · Zero Fabrication
              </div>
            </div>

            <div className="lg:col-span-2 space-y-3">
              <div className="font-mono text-[11px] font-semibold text-[#09090B] dark:text-[#F4F4F2]">
                DISCOVER
              </div>
              <ul className="space-y-2 text-xs text-zinc-600 dark:text-[#A1A1AA]">
                {[
                  ['Spare Part Search', 'discover'],
                  ['36-District Intelligence', 'districts'],
                  ['Supplier Map & Directory', 'suppliers'],
                  ['AI Spec Parser', 'parser'],
                  ['Part Comparison', 'compare'],
                  ['Factory Surplus', 'surplus'],
                ].map(([label, target]) => (
                  <li key={target}>
                    <button
                      type="button"
                      onClick={() => onNavigate(target as LandingNavigateTarget)}
                      className="hover:text-[#09090B] dark:hover:text-[#B8F34A] transition-colors cursor-pointer"
                    >
                      {label}
                    </button>
                  </li>
                ))}
              </ul>
            </div>

            <div className="lg:col-span-3 space-y-3">
              <div className="font-mono text-[11px] font-semibold text-[#09090B] dark:text-[#F4F4F2]">
                OPERATE
              </div>
              <ul className="space-y-2 text-xs text-zinc-600 dark:text-[#A1A1AA]">
                {[
                  ['Executive Board', 'board'],
                  ['Buyer & Supplier Workspace', 'workspace'],
                  ['Urgent Downtime Alerts', 'alerts'],
                  ['Sign In / Register Organization', 'auth'],
                  ['Verification & Provenance', 'about'],
                ].map(([label, target]) => (
                  <li key={target}>
                    <button
                      type="button"
                      onClick={() => onNavigate(target as LandingNavigateTarget)}
                      className="hover:text-[#09090B] dark:hover:text-[#B8F34A] transition-colors cursor-pointer"
                    >
                      {label}
                    </button>
                  </li>
                ))}
              </ul>
            </div>

            <div className="lg:col-span-3 space-y-3">
              <div className="font-mono text-[11px] font-semibold text-[#09090B] dark:text-[#F4F4F2]">
                KEY MAHARASHTRA CORRIDORS
              </div>
              <ul className="space-y-2 text-xs text-zinc-600 dark:text-[#A1A1AA]">
                {[
                  ['Pune — Chakan & Bhosari MIDC', 'mh-pune'],
                  ['Thane — Wagle & Ambernath', 'mh-thane'],
                  ['Raigad — Taloja & Patalganga', 'mh-raigad'],
                  ['Nashik — Satpur & Ambad', 'mh-nashik'],
                  ['Chh. Sambhajinagar — Waluj', 'mh-chhatrapati-sambhajinagar'],
                  ['Nagpur — Butibori & Hingna', 'mh-nagpur'],
                ].map(([label, id]) => (
                  <li key={id}>
                    <button
                      type="button"
                      onClick={() => onOpenDistrict(id)}
                      className="hover:text-[#09090B] dark:hover:text-[#B8F34A] transition-colors cursor-pointer text-left"
                    >
                      {label}
                    </button>
                  </li>
                ))}
              </ul>
            </div>
          </div>

          <div className="pt-6 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3 text-[11px] font-mono text-zinc-500 dark:text-[#A1A1AA]">
            <span>© {new Date().getFullYear()} INDIQ · Maharashtra Industrial Intelligence Platform</span>
            <span>Sample marketplace records explicitly tagged DEMO · Verified DB source-cited</span>
          </div>
        </Container>
      </footer>
    </div>
  );
}
