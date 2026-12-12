import { useEffect, useMemo, useState } from 'react';
import { AnimatePresence, motion, useReducedMotion } from 'motion/react';
import {
  ArrowRight,
  ArrowUpRight,
  BellRing,
  Command,
  Compass,
  Database,
  Factory,
  FileSearch,
  Layers,
  Search,
  ShieldCheck,
} from 'lucide-react';
import { useIndiq } from '../context/IndiqContext';
import { MAHARASHTRA_INDUSTRIAL_AREAS } from '../data/maharashtraAreas';
import { MAHARASHTRA_36_DISTRICTS } from '../data/maharashtraDistrictsMaster';
import type { MaharashtraDistrictMaster } from '../types/maharashtraDb';
import { ALL_PART_CATEGORIES } from '../types/indiq';
import {
  MaharashtraCorridorSchematic,
  MotionReveal,
  SpotlightSurface,
} from './ui/MotionPrimitives';

export type LandingNavigateTarget =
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
}

const EXAMPLE_QUERIES = [
  '6205 bearing urgently in Pune',
  '25x52x15 deep groove bearing',
  'Hydraulic pump oil seal Viton',
  '7.5 kW IE3 induction motor Chakan',
  'NMRV050 worm gearbox 30:1',
];

interface SpecPreviewCase {
  id: string;
  label: string;
  query: string;
  partCode: string;
  category: string;
  specs: Array<{ key: string; value: string }>;
  crossRefs: string;
  corridor: string;
  stages: string;
}

const SPEC_PREVIEW_CASES: SpecPreviewCase[] = [
  {
    id: 'bearing',
    label: '6205-2RS Bearing',
    query: '6205 bearing urgently in Pune',
    partCode: 'SKF 6205-2RSH',
    category: 'Deep Groove Ball Bearing',
    specs: [
      { key: 'Bore × OD × Width', value: '25 × 52 × 15 mm' },
      { key: 'Dynamic Load (C)', value: '14.8 kN' },
      { key: 'Sealing & Clearance', value: 'Contact NBR · CN' },
      { key: 'Limiting Speed', value: '8,500 rpm' },
    ],
    crossRefs: 'FAG 6205-2RSR · NSK 6205DDU · NTN 6205LLU',
    corridor: 'Chakan MIDC & Bhosari PCNTDA (Pune)',
    stages: 'SKU Exact · Dimensional Tolerance · OEM Cross-Ref',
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
    stages: 'Electrical Rating · Frame Match · Proximity Rank',
  },
  {
    id: 'gearbox',
    label: 'NMRV050 Gearbox',
    query: 'NMRV050 worm gearbox 30:1',
    partCode: 'NMRV050 · i=30 · 71B5',
    category: 'Industrial Worm Gear Reducer',
    specs: [
      { key: 'Reduction Ratio', value: '30:1' },
      { key: 'Input Flange', value: 'IEC 71B5 · 14 mm shaft' },
      { key: 'Output Bore', value: '25 mm hollow keyed' },
      { key: 'Housing Material', value: 'Die-cast Aluminum' },
    ],
    crossRefs: 'Bonfiglioli VF49 · Motovario NMRV050 · Elecon',
    corridor: 'Chakan, Kolhapur Shiroli & Waluj MIDC',
    stages: 'Model Exact · Ratio Match · Mounting Fit',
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

export function PublicLanding({
  onSearch,
  onNavigate,
  onOpenDistrict,
  onOpenCommandPalette,
}: PublicLandingProps) {
  const { catalogParts, suppliers, inventory } = useIndiq();
  const prefersReduced = useReducedMotion();

  const [query, setQuery] = useState('');
  const [activeSpecId, setActiveSpecId] = useState<string>(SPEC_PREVIEW_CASES[0].id);
  const [activeDivision, setActiveDivision] = useState<MaharashtraDivision>('Pune');
  const [verifiedCompanyTotal, setVerifiedCompanyTotal] = useState<number>(397);
  const [verifiedDistrictTotal, setVerifiedDistrictTotal] = useState<number>(36);
  const [districtCounts, setDistrictCounts] = useState<Record<string, number>>({});

  // Hydrate live verified counts from the 36-District Maharashtra DB API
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
      })
      .catch(() => {
        // Fallback counts already seeded from verified state
      });
    return () => {
      active = false;
    };
  }, []);

  const surplusCount = useMemo(
    () => inventory.filter((i) => i.isSurplus).length,
    [inventory]
  );

  const activeSpec = useMemo(
    () => SPEC_PREVIEW_CASES.find((c) => c.id === activeSpecId) ?? SPEC_PREVIEW_CASES[0],
    [activeSpecId]
  );

  const divisionDistricts = useMemo(
    () => MAHARASHTRA_36_DISTRICTS.filter((d) => d.division === activeDivision),
    [activeDivision]
  );

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    onSearch(query.trim() || '6205 bearing Pune');
  };

  return (
    <div className="bg-[#F8FAFC] dark:bg-[#070D19] text-[#0F172A] dark:text-[#F8FAFC]">
      {/* ==================== 1. ARCHITECTURAL HERO SECTION ==================== */}
      <section className="relative overflow-hidden border-b border-slate-200/80 dark:border-slate-800/80">
        {/* Subtle blueprint hairline grid fading radially */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 indiq-grid-bg [mask-image:radial-gradient(ellipse_75%_65%_at_50%_15%,black_30%,transparent_100%)]"
        />

        <div className="relative max-w-7xl mx-auto px-6 lg:px-8 pt-12 pb-16 lg:pt-16 lg:pb-20">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-12 items-stretch">
            {/* Left Proposition & Omnibar */}
            <div className="lg:col-span-7 flex flex-col justify-between space-y-8">
              <div className="space-y-6">
                <div className="flex flex-wrap items-center gap-2 text-xs font-medium text-slate-600 dark:text-slate-400">
                  <span className="font-semibold text-[#0284C7] dark:text-[#38BDF8]">
                    Maharashtra Industrial Intelligence Network
                  </span>
                  <span aria-hidden="true">·</span>
                  <span className="font-mono tabular-nums">
                    {verifiedDistrictTotal} of 36 Districts Indexed
                  </span>
                  <span aria-hidden="true">·</span>
                  <span>Find. Match. Source.</span>
                </div>

                <h1
                  className="font-display font-extrabold tracking-tight leading-[1.06] text-[#0F172A] dark:text-white"
                  style={{ fontSize: 'clamp(2.3rem, 4.1vw, 3.65rem)' }}
                >
                  Stop machine downtime. Match exact spare parts nearby.
                </h1>

                <p className="text-base sm:text-lg text-slate-600 dark:text-slate-300 leading-relaxed max-w-2xl">
                  INDIQ connects Maharashtra plants, maintenance engineers, and verified industrial
                  manufacturers through specification-checked spare-part matching, MIDC proximity
                  routing, and factory-to-factory surplus discovery.
                </p>

                {/* Primary B2B Search Omnibar */}
                <form onSubmit={handleSubmit} className="space-y-3 pt-1">
                  <div className="flex flex-col sm:flex-row gap-2 p-2 rounded-xl bg-white dark:bg-[#0E172A] border border-slate-200 dark:border-slate-800 shadow-xs focus-within:border-[#0284C7] dark:focus-within:border-[#38BDF8] transition-colors">
                    <div className="relative flex-1 flex items-center min-w-0">
                      <Search className="w-4 h-4 text-slate-400 ml-3 shrink-0" />
                      <input
                        type="text"
                        value={query}
                        onChange={(e) => setQuery(e.target.value)}
                        placeholder="Part number, mm dimensions, or breakdown query (e.g. 6205 bearing Pune)"
                        className="w-full px-3 py-2.5 bg-transparent text-sm text-[#0F172A] dark:text-white placeholder:text-slate-400 focus:outline-none"
                        aria-label="Search industrial spare parts by part number, dimensions, or natural language"
                      />
                      <button
                        type="button"
                        onClick={onOpenCommandPalette}
                        title="Open global navigation palette"
                        className="hidden md:inline-flex items-center gap-1 mr-2 px-2 py-1 rounded border border-slate-200 dark:border-slate-700 text-[11px] font-mono text-slate-500 dark:text-slate-400 hover:text-[#0F172A] dark:hover:text-white transition-colors shrink-0 cursor-pointer"
                      >
                        <Command className="w-3 h-3" />K
                      </button>
                    </div>
                    <button
                      type="submit"
                      className="inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded-lg bg-[#0F2C59] hover:bg-[#173D7A] dark:bg-[#0284C7] dark:hover:bg-[#0369A1] text-white text-sm font-semibold whitespace-nowrap shrink-0 transition-colors cursor-pointer"
                    >
                      Match Spare Part
                      <ArrowRight className="w-4 h-4" />
                    </button>
                  </div>

                  {/* Interactive Query Buttons */}
                  <div className="flex flex-wrap items-center gap-1.5 text-xs">
                    <span className="text-slate-500 dark:text-slate-400 mr-1">Try queries:</span>
                    {EXAMPLE_QUERIES.map((example) => (
                      <button
                        key={example}
                        type="button"
                        onClick={() => onSearch(example)}
                        className="px-2.5 py-1.5 rounded-md border border-slate-200/90 dark:border-slate-800 bg-white/80 dark:bg-[#0E172A]/80 hover:border-[#0284C7] dark:hover:border-[#38BDF8] text-slate-700 dark:text-slate-300 transition-colors whitespace-nowrap cursor-pointer"
                      >
                        {example}
                      </button>
                    ))}
                  </div>
                </form>
              </div>

              {/* Clean Direct Action Secondary Links */}
              <div className="flex flex-wrap items-center gap-6 pt-2 text-sm font-medium text-slate-700 dark:text-slate-300">
                <button
                  type="button"
                  onClick={() => onNavigate('districts')}
                  className="inline-flex items-center gap-1.5 hover:text-[#0284C7] dark:hover:text-[#38BDF8] transition-colors whitespace-nowrap cursor-pointer"
                >
                  <Database className="w-4 h-4 text-[#0284C7] dark:text-[#38BDF8]" />
                  Explore 36-District Database
                  <ArrowUpRight className="w-3.5 h-3.5 opacity-70" />
                </button>
                <button
                  type="button"
                  onClick={() => onNavigate('parser')}
                  className="inline-flex items-center gap-1.5 hover:text-[#0284C7] dark:hover:text-[#38BDF8] transition-colors whitespace-nowrap cursor-pointer"
                >
                  <FileSearch className="w-4 h-4 text-slate-400" />
                  Parse PDF Datasheet
                </button>
                <button
                  type="button"
                  onClick={() => onNavigate('alerts')}
                  className="inline-flex items-center gap-1.5 hover:text-amber-600 dark:hover:text-amber-400 transition-colors whitespace-nowrap cursor-pointer"
                >
                  <BellRing className="w-4 h-4 text-amber-600 dark:text-amber-400" />
                  Urgent Downtime Alert
                </button>
              </div>
            </div>

            {/* Right Dominant Architectural Media Frame */}
            <div className="lg:col-span-5 flex">
              <div className="relative w-full rounded-2xl overflow-hidden border border-slate-200 dark:border-slate-800 bg-slate-900 min-h-[320px] lg:h-full flex flex-col justify-end">
                <img
                  src="/src/assets/images/hero_precision_engineering_1797096127037.jpg"
                  alt="Precision CNC-milled deep-groove ball bearing and helical industrial gear assembly"
                  referrerPolicy="no-referrer"
                  className="absolute inset-0 w-full h-full object-cover"
                />
                {/* Measured high-contrast bottom scrim */}
                <div
                  aria-hidden="true"
                  className="absolute inset-0 bg-gradient-to-t from-slate-950/90 via-slate-950/35 to-transparent"
                />
                <div className="relative z-10 p-6 space-y-3 text-white">
                  <div className="text-xs font-mono text-sky-300 tabular-nums">
                    Pune · Thane · Mumbai · Nashik · Raigad · Nagpur
                  </div>
                  <div className="font-display text-lg font-bold leading-snug">
                    Engineering-grade industrial sourcing across all 36 Maharashtra districts.
                  </div>
                  <div className="flex items-center justify-between gap-4 pt-2 border-t border-white/15 text-xs text-slate-300">
                    <span>Official MIDC anchors · Sample stock labeled DEMO</span>
                    <button
                      type="button"
                      onClick={() => onNavigate('suppliers')}
                      className="inline-flex items-center gap-1 font-semibold text-white hover:text-sky-300 whitespace-nowrap shrink-0 transition-colors cursor-pointer"
                    >
                      Open Map
                      <ArrowRight className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
              </div>
            </div>
          </div>

          {/* Full-Width 4-Column Quantitative Proof Strip */}
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-6 lg:gap-8 mt-14 pt-8 border-t border-slate-200/90 dark:border-slate-800/90">
            <div>
              <div className="font-mono text-2xl sm:text-3xl font-bold text-[#0F172A] dark:text-white tabular-nums">
                {verifiedDistrictTotal} / 36
              </div>
              <div className="text-xs text-slate-600 dark:text-slate-400 mt-1">
                Official Maharashtra Districts Verified
              </div>
            </div>
            <div>
              <div className="font-mono text-2xl sm:text-3xl font-bold text-[#0F172A] dark:text-white tabular-nums">
                {verifiedCompanyTotal}
              </div>
              <div className="text-xs text-slate-600 dark:text-slate-400 mt-1">
                Verified Industrial Companies Indexed
              </div>
            </div>
            <div>
              <div className="font-mono text-2xl sm:text-3xl font-bold text-[#0F172A] dark:text-white tabular-nums">
                {catalogParts.length} · {ALL_PART_CATEGORIES.length}
              </div>
              <div className="text-xs text-slate-600 dark:text-slate-400 mt-1">
                Structured Parts Across Engineering Categories
              </div>
            </div>
            <div>
              <div className="font-mono text-2xl sm:text-3xl font-bold text-[#0F172A] dark:text-white tabular-nums">
                {MAHARASHTRA_INDUSTRIAL_AREAS.length} · {surplusCount}
              </div>
              <div className="text-xs text-slate-600 dark:text-slate-400 mt-1">
                Anchored MIDC Zones & Surplus Listings
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* ==================== 2. ASYMMETRIC B2B CAPABILITIES BENTO ==================== */}
      <section className="max-w-7xl mx-auto px-6 lg:px-8 py-20 lg:py-24">
        <MotionReveal>
          <div className="flex flex-col md:flex-row md:items-end justify-between gap-6 mb-12">
            <div className="max-w-2xl space-y-2.5">
              <div className="text-xs font-medium text-[#0284C7] dark:text-[#38BDF8]">
                Procurement Architecture
              </div>
              <h2 className="font-display text-3xl sm:text-4xl font-bold tracking-tight text-[#0F172A] dark:text-white">
                Built for maintenance teams that cannot afford wrong parts.
              </h2>
            </div>
            <p className="text-sm text-slate-600 dark:text-slate-400 max-w-md">
              Every module links engineering specifications directly to geographic Maharashtra
              availability—with transparent verification levels and zero fabricated stock.
            </p>
          </div>
        </MotionReveal>

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          {/* Bento 01 (Wide 7 cols): Interactive 8-Stage Spec Matching Workbench */}
          <MotionReveal className="lg:col-span-7">
            <SpotlightSurface className="p-6 sm:p-8 h-full flex flex-col justify-between gap-6">
              <div className="space-y-4">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div className="flex items-center gap-2 text-xs text-slate-500 dark:text-slate-400">
                    <span className="font-mono font-semibold text-[#0284C7] dark:text-[#38BDF8]">
                      01.
                    </span>
                    <span>8-Stage Deterministic Matching</span>
                  </div>
                  <Layers className="w-4 h-4 text-slate-400" />
                </div>

                <div>
                  <h3 className="font-display text-xl sm:text-2xl font-bold text-[#0F172A] dark:text-white">
                    Specification-verified spare-part resolution
                  </h3>
                  <p className="text-sm text-slate-600 dark:text-slate-400 mt-1.5 leading-relaxed">
                    Resolves SKUs, OEM cross-references, exact mm tolerances, and electrical frame
                    ratings while surfacing dimensional mismatches before an order is raised.
                  </p>
                </div>

                {/* Interactive Segmented Spec Preview Tabs */}
                <div
                  role="tablist"
                  aria-label="Live specification match previews"
                  className="inline-flex flex-wrap items-center gap-1 p-1 rounded-lg bg-slate-100 dark:bg-[#070D19] border border-slate-200/70 dark:border-slate-800"
                >
                  {SPEC_PREVIEW_CASES.map((item) => {
                    const selected = item.id === activeSpecId;
                    return (
                      <button
                        key={item.id}
                        type="button"
                        role="tab"
                        aria-selected={selected}
                        onClick={() => setActiveSpecId(item.id)}
                        className={`relative px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap cursor-pointer ${
                          selected
                            ? 'text-[#0F172A] dark:text-white'
                            : 'text-slate-600 dark:text-slate-400 hover:text-[#0F172A] dark:hover:text-white'
                        }`}
                      >
                        {selected && (
                          <motion.span
                            layoutId="spec-preview-pill"
                            transition={{ duration: prefersReduced ? 0 : 0.2, ease: [0.16, 1, 0.3, 1] }}
                            className="absolute inset-0 rounded-md bg-white dark:bg-[#15223B] shadow-xs"
                          />
                        )}
                        <span className="relative z-10">{item.label}</span>
                      </button>
                    );
                  })}
                </div>

                {/* Live Animated Spec Inspection Sheet */}
                <AnimatePresence mode="wait">
                  <motion.div
                    key={activeSpec.id}
                    initial={prefersReduced ? false : { opacity: 0, y: 6 }}
                    animate={{ opacity: 1, y: 0 }}
                    exit={prefersReduced ? undefined : { opacity: 0, y: -4 }}
                    transition={{ duration: 0.18, ease: [0.16, 1, 0.3, 1] }}
                    className="pt-4 border-t border-slate-200/80 dark:border-slate-800/80 space-y-4"
                  >
                    <div className="flex flex-wrap items-baseline justify-between gap-2">
                      <div>
                        <span className="font-mono text-sm font-semibold text-[#0F172A] dark:text-white">
                          {activeSpec.partCode}
                        </span>
                        <span className="text-xs text-slate-500 dark:text-slate-400 ml-2">
                          · {activeSpec.category}
                        </span>
                      </div>
                      <span className="text-xs font-mono text-[#0284C7] dark:text-[#38BDF8]">
                        {activeSpec.stages}
                      </span>
                    </div>

                    <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
                      {activeSpec.specs.map((spec) => (
                        <div key={spec.key} className="space-y-0.5">
                          <div className="text-[11px] text-slate-500 dark:text-slate-400">
                            {spec.key}
                          </div>
                          <div className="font-mono text-xs font-semibold text-[#0F172A] dark:text-slate-100 tabular-nums">
                            {spec.value}
                          </div>
                        </div>
                      ))}
                    </div>

                    <div className="flex flex-wrap items-center justify-between gap-3 pt-3 border-t border-slate-100 dark:border-slate-800/70 text-xs">
                      <div className="text-slate-600 dark:text-slate-400">
                        <span className="font-medium text-slate-700 dark:text-slate-300">
                          Cross-refs:
                        </span>{' '}
                        <span className="font-mono">{activeSpec.crossRefs}</span>
                      </div>
                      <button
                        type="button"
                        onClick={() => onSearch(activeSpec.query)}
                        className="inline-flex items-center gap-1.5 font-semibold text-[#0284C7] dark:text-[#38BDF8] hover:underline whitespace-nowrap shrink-0 cursor-pointer"
                      >
                        Run Full Match
                        <ArrowRight className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </motion.div>
                </AnimatePresence>
              </div>
            </SpotlightSurface>
          </MotionReveal>

          {/* Bento 02 (5 cols): AI Spec & PDF Datasheet Parser */}
          <MotionReveal delay={0.05} className="lg:col-span-5">
            <SpotlightSurface className="h-full flex flex-col justify-between overflow-hidden">
              <div className="p-6 sm:p-7 space-y-3">
                <div className="flex items-center justify-between text-xs text-slate-500 dark:text-slate-400">
                  <span className="font-mono font-semibold text-[#0284C7] dark:text-[#38BDF8]">
                    02. Multimodal Extraction
                  </span>
                  <FileSearch className="w-4 h-4 text-slate-400" />
                </div>
                <h3 className="font-display text-xl font-bold text-[#0F172A] dark:text-white">
                  AI PDF & breakdown note parser
                </h3>
                <p className="text-sm text-slate-600 dark:text-slate-400 leading-relaxed">
                  Drop OEM spec sheets or paste shift-engineer WhatsApp notes to extract tolerances,
                  frame sizes, and material grades straight into discovery.
                </p>
              </div>

              <div className="px-6 sm:px-7">
                <div className="rounded-lg overflow-hidden border border-slate-200/80 dark:border-slate-800 bg-slate-100 dark:bg-slate-900">
                  <img
                    src="/src/assets/images/bento_spec_cutaway_1797096126160.jpg"
                    alt="Isometric CAD cutaway of three-phase induction motor coupled to precision hydraulic valve manifold"
                    referrerPolicy="no-referrer"
                    className="w-full aspect-[4/3] object-cover"
                  />
                </div>
              </div>

              <div className="p-6 sm:p-7 pt-5 flex items-center justify-between text-xs">
                <span className="text-slate-500 dark:text-slate-400">
                  PDF datasheets · Free-text notes
                </span>
                <button
                  type="button"
                  onClick={() => onNavigate('parser')}
                  className="inline-flex items-center gap-1.5 font-semibold text-[#0284C7] dark:text-[#38BDF8] hover:underline whitespace-nowrap cursor-pointer"
                >
                  Open Spec Parser
                  <ArrowRight className="w-3.5 h-3.5" />
                </button>
              </div>
            </SpotlightSurface>
          </MotionReveal>

          {/* Bento 03 (5 cols): Factory-to-Factory Surplus Exchange */}
          <MotionReveal delay={0.08} className="lg:col-span-5">
            <SpotlightSurface className="h-full flex flex-col justify-between overflow-hidden">
              <div className="p-6 sm:p-7 space-y-3">
                <div className="flex items-center justify-between text-xs text-slate-500 dark:text-slate-400">
                  <span className="font-mono font-semibold text-[#0284C7] dark:text-[#38BDF8]">
                    03. Peer Plant Inventory
                  </span>
                  <Factory className="w-4 h-4 text-slate-400" />
                </div>
                <h3 className="font-display text-xl font-bold text-[#0F172A] dark:text-white">
                  Factory-to-factory surplus exchange
                </h3>
                <p className="text-sm text-slate-600 dark:text-slate-400 leading-relaxed">
                  Locate sealed, unused spares sitting in nearby industrial plants when regular
                  distributors quote multi-week OEM lead times.
                </p>
              </div>

              <div className="px-6 sm:px-7">
                <div className="rounded-lg overflow-hidden border border-slate-200/80 dark:border-slate-800 bg-slate-100 dark:bg-slate-900">
                  <img
                    src="/src/assets/images/bento_surplus_warehouse_1797096126539.jpg"
                    alt="Modern industrial spare parts inventory racks with sealed motors, valves, and couplings"
                    referrerPolicy="no-referrer"
                    className="w-full aspect-[4/3] object-cover"
                  />
                </div>
              </div>

              <div className="p-6 sm:p-7 pt-5 flex items-center justify-between text-xs">
                <span className="font-mono text-slate-500 dark:text-slate-400 tabular-nums">
                  {surplusCount} surplus listings · Timestamped freshness
                </span>
                <button
                  type="button"
                  onClick={() => onNavigate('surplus')}
                  className="inline-flex items-center gap-1.5 font-semibold text-[#0284C7] dark:text-[#38BDF8] hover:underline whitespace-nowrap cursor-pointer"
                >
                  Browse Surplus
                  <ArrowRight className="w-3.5 h-3.5" />
                </button>
              </div>
            </SpotlightSurface>
          </MotionReveal>

          {/* Bento 04 (Wide 7 cols): Maharashtra 36-District Industrial Corridor Schematic */}
          <MotionReveal delay={0.12} className="lg:col-span-7">
            <SpotlightSurface className="p-6 sm:p-8 h-full flex flex-col justify-between gap-5">
              <div className="flex flex-wrap items-start justify-between gap-4">
                <div className="space-y-1.5 max-w-xl">
                  <div className="text-xs font-mono font-semibold text-[#0284C7] dark:text-[#38BDF8]">
                    04. Statewide MIDC Topology
                  </div>
                  <h3 className="font-display text-xl sm:text-2xl font-bold text-[#0F172A] dark:text-white">
                    Complete 36-district Maharashtra industrial graph
                  </h3>
                  <p className="text-sm text-slate-600 dark:text-slate-400 leading-relaxed">
                    Researched district-by-district from Pune and Mumbai–Thane through Nashik,
                    Marathwada, Konkan, and Vidarbha with auditable public source links.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => onNavigate('districts')}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg border border-slate-200 dark:border-slate-700 hover:border-[#0284C7] dark:hover:border-[#38BDF8] text-xs font-semibold text-[#0F172A] dark:text-white whitespace-nowrap shrink-0 transition-colors cursor-pointer"
                >
                  Open 36-District DB
                  <ArrowUpRight className="w-3.5 h-3.5" />
                </button>
              </div>

              <MaharashtraCorridorSchematic
                onSelectDistrict={(districtId) => onOpenDistrict(districtId)}
              />
            </SpotlightSurface>
          </MotionReveal>
        </div>
      </section>

      {/* ==================== 3. DIVISION-GROUPED 36-DISTRICT EXPLORER ==================== */}
      <section className="border-t border-slate-200/80 dark:border-slate-800/80 bg-white dark:bg-[#0B1324]">
        <div className="max-w-7xl mx-auto px-6 lg:px-8 py-20">
          <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-6 mb-8">
            <div className="space-y-2">
              <div className="text-xs font-medium text-[#0284C7] dark:text-[#38BDF8]">
                All 36 Official Districts · Grouped by Administrative Division
              </div>
              <h2 className="font-display text-3xl font-bold tracking-tight text-[#0F172A] dark:text-white">
                Explore Maharashtra industrial corridors
              </h2>
            </div>

            <button
              type="button"
              onClick={() => onNavigate('suppliers')}
              className="inline-flex items-center gap-2 text-sm font-semibold text-[#0284C7] dark:text-[#38BDF8] hover:underline whitespace-nowrap shrink-0 cursor-pointer"
            >
              <Compass className="w-4 h-4" />
              Open Interactive Supplier Map ({suppliers.length} demo pins)
            </button>
          </div>

          {/* 6-Division Interactive Segmented Selector */}
          <div
            role="tablist"
            aria-label="Maharashtra administrative divisions"
            className="flex items-center gap-1 p-1 rounded-xl bg-slate-100 dark:bg-[#070D19] border border-slate-200/80 dark:border-slate-800 overflow-x-auto mb-8"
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
                  className={`relative px-4 py-2 text-xs font-semibold rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                    selected
                      ? 'text-[#0F172A] dark:text-white'
                      : 'text-slate-600 dark:text-slate-400 hover:text-[#0F172A] dark:hover:text-white'
                  }`}
                >
                  {selected && (
                    <motion.span
                      layoutId="division-tab-indicator"
                      transition={{ duration: prefersReduced ? 0 : 0.2, ease: [0.16, 1, 0.3, 1] }}
                      className="absolute inset-0 rounded-lg bg-white dark:bg-[#15223B] shadow-xs"
                    />
                  )}
                  <span className="relative z-10">
                    {div}{' '}
                    <span className="font-mono text-[11px] opacity-65 tabular-nums">({count})</span>
                  </span>
                </button>
              );
            })}
          </div>

          {/* District Grid for Selected Division */}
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
                  <SpotlightSurface
                    key={dist.district_id}
                    asButton
                    onClick={() => onOpenDistrict(dist.district_id)}
                    className="p-5 group"
                  >
                    <div className="flex items-start justify-between gap-3">
                      <div className="min-w-0">
                        <div className="flex items-center gap-2">
                          <span className="font-mono text-xs text-slate-400 tabular-nums">
                            {String(dist.sequence_order).padStart(2, '0')}
                          </span>
                          <span className="font-display font-bold text-base text-[#0F172A] dark:text-white group-hover:text-[#0284C7] dark:group-hover:text-[#38BDF8] transition-colors truncate">
                            {dist.district_name}
                          </span>
                        </div>
                        <div className="text-xs text-slate-500 dark:text-slate-400 mt-1.5 line-clamp-1">
                          {dist.major_midc_zones.join(' · ')}
                        </div>
                      </div>
                      <ArrowRight className="w-4 h-4 text-slate-400 group-hover:text-[#0284C7] group-hover:translate-x-0.5 transition-all shrink-0 mt-0.5" />
                    </div>

                    <div className="mt-4 pt-3 border-t border-slate-100 dark:border-slate-800/80 flex items-center justify-between text-xs text-slate-600 dark:text-slate-400">
                      <span className="truncate">{dist.key_industrial_clusters[0]}</span>
                      <span className="font-mono tabular-nums shrink-0 ml-3 text-[#0F172A] dark:text-slate-200">
                        {liveCount !== undefined ? `${liveCount} verified` : `Phase ${dist.phase}`}
                      </span>
                    </div>
                  </SpotlightSurface>
                );
              })}
            </motion.div>
          </AnimatePresence>
        </div>
      </section>

      {/* ==================== 4. DATA HONESTY & CONVERSION SPLIT ==================== */}
      <section className="border-t border-slate-200/80 dark:border-slate-800/80">
        <div className="max-w-7xl mx-auto px-6 lg:px-8 py-20">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 items-center">
            <div className="lg:col-span-7 space-y-4">
              <div className="inline-flex items-center gap-2 text-xs font-medium text-amber-700 dark:text-amber-400">
                <ShieldCheck className="w-4 h-4" />
                <span>Verification & Zero-Fabrication Standard</span>
              </div>
              <h2 className="font-display text-2xl sm:text-3xl font-bold tracking-tight text-[#0F172A] dark:text-white">
                Zero fabricated business claims. Traceable provenance on every record.
              </h2>
              <p className="text-sm sm:text-base text-slate-600 dark:text-slate-300 leading-relaxed max-w-2xl">
                Every company in the 36-district database cites a verified public source URL, leaves
                unverified coordinates empty until geocoded, and keeps stock unconfirmed unless
                explicitly verified. Sample marketplace listings bundled for workflow testing are
                clearly marked <span className="font-mono font-semibold">DEMO</span>.
              </p>
              <div className="pt-1">
                <button
                  type="button"
                  onClick={() => onNavigate('about')}
                  className="inline-flex items-center gap-1.5 text-sm font-semibold text-[#0284C7] dark:text-[#38BDF8] hover:underline cursor-pointer"
                >
                  Read 6-Level Verification Methodology
                  <ArrowRight className="w-4 h-4" />
                </button>
              </div>
            </div>

            <div className="lg:col-span-5 flex flex-col gap-3">
              <button
                type="button"
                onClick={() => onNavigate('districts')}
                className="w-full inline-flex items-center justify-between px-5 py-3.5 rounded-xl bg-[#0F2C59] hover:bg-[#173D7A] dark:bg-[#0284C7] dark:hover:bg-[#0369A1] text-white text-sm font-semibold transition-colors cursor-pointer"
              >
                <span>Inspect 36-District Verified Database</span>
                <ArrowRight className="w-4 h-4 shrink-0" />
              </button>
              <button
                type="button"
                onClick={() => onNavigate('alerts')}
                className="w-full inline-flex items-center justify-between px-5 py-3.5 rounded-xl border border-amber-500/60 bg-amber-50/60 dark:bg-amber-950/25 hover:bg-amber-50 dark:hover:bg-amber-950/40 text-sm font-semibold text-amber-900 dark:text-amber-300 transition-colors cursor-pointer"
              >
                <span>Broadcast Urgent Downtime Supplier Alert</span>
                <BellRing className="w-4 h-4 shrink-0" />
              </button>
              <button
                type="button"
                onClick={() => onNavigate('workspace')}
                className="w-full inline-flex items-center justify-between px-5 py-3.5 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-[#0E172A] hover:border-[#0284C7] dark:hover:border-[#38BDF8] text-sm font-semibold text-[#0F172A] dark:text-white transition-colors cursor-pointer"
              >
                <span>Open Buyer, Supplier & Admin Workspace</span>
                <ArrowUpRight className="w-4 h-4 shrink-0" />
              </button>
            </div>
          </div>
        </div>
      </section>
    </div>
  );
}
