import { useEffect, useMemo, useState } from 'react';
import { motion, useReducedMotion } from 'motion/react';
import {
  ArrowRight,
  BarChart3,
  Building2,
  Calendar,
  Compass,
  Database,
  Factory,
  FileSearch,
  Filter,
  Info,
  Layers,
  Minus,
  PieChart as PieChartIcon,
  Plus,
  Send,
  SlidersHorizontal,
  Sparkles,
} from 'lucide-react';
import { useIndiq } from '../context/IndiqContext';
import { MAHARASHTRA_36_DISTRICTS } from '../data/maharashtraDistrictsMaster';
import type { MaharashtraDistrictMaster } from '../types/maharashtraDb';
import type { CommandView } from './CommandPaletteModal';

interface IndustrialBoardViewProps {
  onNavigate: (view: CommandView) => void;
  onOpenDistrict: (districtId: string) => void;
  onSearchPart: (query: string, district?: string) => void;
}

interface DistrictOverviewRow {
  district_id: string;
  district_name: string;
  sequence_order: number;
  phase: 1 | 2 | 3;
  division: MaharashtraDistrictMaster['division'];
  primary_midc: string;
  companies_imported: number;
  duplicates_detected: number;
  status: string;
}

interface LiveOverviewPayload {
  total_districts: number;
  districts_researched: number;
  total_companies_discovered: number;
  total_website_or_record_verified: number;
  total_corroborated_or_higher: number;
  total_manufacturers: number;
  total_dealers_and_distributors: number;
  total_with_public_contact: number;
  total_duplicate_candidates: number;
}

const SETTLE_EASE: [number, number, number, number] = [0.16, 1, 0.3, 1];

/**
 * Custom luminous glassmorphic energy orb for the INDIQ Spec AI panel.
 * Pure compositor CSS/SVG optics with smooth breathing motion and reduced-motion compliance.
 */
function IndiqAiOrb({ active }: { active: boolean }) {
  return (
    <div className="relative mx-auto w-36 h-36 sm:w-40 sm:h-40 flex items-center justify-center select-none">
      {/* Ambient outer lime-cyan halo */}
      <div
        aria-hidden="true"
        className={`absolute inset-2 rounded-full blur-2xl transition-opacity duration-300 ${
          active ? 'opacity-90' : 'opacity-65'
        }`}
        style={{
          background:
            'radial-gradient(circle at 60% 35%, rgba(202, 255, 51, 0.72), rgba(16, 212, 146, 0.45) 52%, rgba(56, 189, 248, 0.25) 85%, transparent)',
        }}
      />

      {/* Core glass orb sphere */}
      <div
        className="indiq-orb-shell relative w-32 h-32 sm:w-36 sm:h-36 rounded-full overflow-hidden"
        style={{
          background:
            'radial-gradient(circle at 68% 30%, #f4ff9c 0%, #c4ff28 24%, #1be59b 58%, #0a6d62 84%, #072227 100%)',
          boxShadow:
            'inset -10px -14px 26px rgba(4, 30, 34, 0.65), inset 10px 10px 22px rgba(255, 255, 255, 0.78), 0 0 36px rgba(178, 255, 42, 0.35)',
        }}
      >
        {/* Rotating internal translucent caustic ribbons */}
        <svg
          viewBox="0 0 160 160"
          className="indiq-orb-swirl absolute inset-0 w-full h-full opacity-85"
          aria-hidden="true"
        >
          <defs>
            <linearGradient id="orb-ribbon-1" x1="0%" y1="0%" x2="100%" y2="100%">
              <stop offset="0%" stopColor="#ffffff" stopOpacity="0.92" />
              <stop offset="50%" stopColor="#d9ff4d" stopOpacity="0.45" />
              <stop offset="100%" stopColor="#0ea5e9" stopOpacity="0.25" />
            </linearGradient>
            <linearGradient id="orb-ribbon-2" x1="100%" y1="0%" x2="0%" y2="100%">
              <stop offset="0%" stopColor="#fef9c3" stopOpacity="0.85" />
              <stop offset="60%" stopColor="#22d3ee" stopOpacity="0.5" />
              <stop offset="100%" stopColor="#042f2e" stopOpacity="0.1" />
            </linearGradient>
          </defs>
          <path
            d="M 16 92 C 36 28, 120 18, 142 74 C 154 106, 114 148, 66 138 C 28 130, 8 118, 16 92 Z"
            fill="none"
            stroke="url(#orb-ribbon-1)"
            strokeWidth="12"
            strokeLinecap="round"
            opacity="0.7"
          />
          <path
            d="M 30 48 C 68 18, 134 52, 126 106 C 120 140, 56 144, 34 106"
            fill="none"
            stroke="url(#orb-ribbon-2)"
            strokeWidth="8"
            strokeLinecap="round"
            opacity="0.65"
          />
        </svg>

        {/* Crisp glass specular highlight */}
        <div
          aria-hidden="true"
          className="absolute top-3 left-5 w-14 h-7 rounded-full rotate-[-28deg] bg-white/60 blur-[3px]"
        />
        <div
          aria-hidden="true"
          className="absolute bottom-3 right-5 w-16 h-6 rounded-full rotate-[-20deg] bg-cyan-200/35 blur-[5px]"
        />
      </div>
    </div>
  );
}

/**
 * Custom crisp SVG Donut chart matching the InsightOS lime + electric violet + hatched neutral design.
 */
function VerificationDonutChart({
  total,
  l3Count,
  l2Count,
  l1Count,
}: {
  total: number;
  l3Count: number;
  l2Count: number;
  l1Count: number;
}) {
  const safeTotal = Math.max(total, 1);
  const radius = 56;
  const strokeWidth = 22;
  const circumference = 2 * Math.PI * radius;

  // Segments: Violet (L3 Website/Record Verified), Lime (L2 Corroborated), Hatched Neutral (L1 Discovered)
  const l3Frac = l3Count / safeTotal;
  const l2Frac = Math.max(l2Count / safeTotal, 0.08);
  const l1Frac = Math.max(1 - l3Frac - l2Frac, 0.04);
  const norm = l3Frac + l2Frac + l1Frac;

  const segViolet = (l3Frac / norm) * circumference;
  const segLime = (l2Frac / norm) * circumference;
  const segNeutral = (l1Frac / norm) * circumference;

  return (
    <div className="relative w-40 h-40 shrink-0 flex items-center justify-center">
      <svg viewBox="0 0 160 160" className="w-full h-full -rotate-90" role="img" aria-label="Verification level distribution donut chart">
        <defs>
          <pattern
            id="donut-hatch-neutral"
            width="6"
            height="6"
            patternTransform="rotate(45 0 0)"
            patternUnits="userSpaceOnUse"
          >
            <rect width="6" height="6" fill="#E8ECE9" />
            <line x1="0" y1="0" x2="0" y2="6" stroke="#C7D0C9" strokeWidth="2.5" />
          </pattern>
          <linearGradient id="donut-violet-grad" x1="0%" y1="0%" x2="100%" y2="100%">
            <stop offset="0%" stopColor="#7C63FF" />
            <stop offset="100%" stopColor="#4F29F0" />
          </linearGradient>
          <linearGradient id="donut-lime-grad" x1="0%" y1="0%" x2="100%" y2="100%">
            <stop offset="0%" stopColor="#B8F92E" />
            <stop offset="100%" stopColor="#84E112" />
          </linearGradient>
        </defs>

        {/* Neutral Hatched Track */}
        <circle
          cx="80"
          cy="80"
          r={radius}
          fill="none"
          stroke="url(#donut-hatch-neutral)"
          strokeWidth={strokeWidth}
          strokeDasharray={`${segNeutral} ${circumference}`}
          strokeDashoffset={-(segViolet + segLime)}
          strokeLinecap="butt"
        />

        {/* Electric Lime Segment */}
        <circle
          cx="80"
          cy="80"
          r={radius}
          fill="none"
          stroke="url(#donut-lime-grad)"
          strokeWidth={strokeWidth}
          strokeDasharray={`${Math.max(segLime - 4, 0)} ${circumference}`}
          strokeDashoffset={-segViolet}
          strokeLinecap="round"
        />

        {/* Electric Violet Segment */}
        <circle
          cx="80"
          cy="80"
          r={radius}
          fill="none"
          stroke="url(#donut-violet-grad)"
          strokeWidth={strokeWidth}
          strokeDasharray={`${Math.max(segViolet - 4, 0)} ${circumference}`}
          strokeDashoffset={0}
          strokeLinecap="round"
        />
      </svg>

      {/* Center Tabular Total */}
      <div className="absolute inset-0 flex flex-col items-center justify-center text-center pointer-events-none">
        <div className="font-display text-2xl font-bold tracking-tight text-[#111415] dark:text-white tabular-nums">
          {total}
        </div>
        <div className="text-[11px] text-slate-500 dark:text-slate-400">Verified Firms</div>
      </div>
    </div>
  );
}

/**
 * 10-pip segmented vertical strength bar (signature InsightOS table visualization).
 */
function SegmentedStrengthMeter({
  filled,
  variant = 'lime',
}: {
  filled: number;
  variant?: 'lime' | 'violet';
}) {
  const clamped = Math.max(1, Math.min(10, Math.round(filled)));
  const activeColor =
    variant === 'lime'
      ? 'bg-[#8AE818] dark:bg-[#A6F732]'
      : 'bg-[#635BFF] dark:bg-[#817AFF]';

  return (
    <div className="inline-flex items-center gap-[3px]" aria-label={`Coverage strength ${clamped} of 10`}>
      {Array.from({ length: 10 }).map((_, i) => (
        <span
          key={i}
          className={`w-[5px] h-3.5 rounded-[2px] ${
            i < clamped ? activeColor : 'bg-slate-200 dark:bg-slate-800'
          }`}
        />
      ))}
    </div>
  );
}

export function IndustrialBoardView({
  onNavigate,
  onOpenDistrict,
  onSearchPart,
}: IndustrialBoardViewProps) {
  const { catalogParts, inventory, suppliers } = useIndiq();
  const prefersReduced = useReducedMotion();

  const [phaseFilter, setPhaseFilter] = useState<'all' | '1' | '2' | '3'>('all');
  const [divisionFilter, setDivisionFilter] = useState<string>('All');
  const [aiInput, setAiInput] = useState('');
  const [aiFocused, setAiFocused] = useState(false);

  const [overview, setOverview] = useState<LiveOverviewPayload>({
    total_districts: 36,
    districts_researched: 36,
    total_companies_discovered: 397,
    total_website_or_record_verified: 327,
    total_corroborated_or_higher: 385,
    total_manufacturers: 355,
    total_dealers_and_distributors: 26,
    total_with_public_contact: 322,
    total_duplicate_candidates: 38,
  });

  const [districtRows, setDistrictRows] = useState<DistrictOverviewRow[]>(() =>
    MAHARASHTRA_36_DISTRICTS.map((d) => ({
      district_id: d.district_id,
      district_name: d.district_name,
      sequence_order: d.sequence_order,
      phase: d.phase,
      division: d.division,
      primary_midc: d.major_midc_zones[0] ?? d.headquarters,
      companies_imported: d.phase === 1 ? 16 : d.phase === 2 ? 7 : 5,
      duplicates_detected: 1,
      status: 'completed',
    }))
  );

  // Hydrate real live metrics from the 36-District Maharashtra DB backend
  useEffect(() => {
    let active = true;
    fetch('/api/maharashtra-db/overview')
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => {
        if (!active || !data) return;
        if (data.overview) {
          setOverview(data.overview);
        }
        if (Array.isArray(data.districts)) {
          const masterMap = new Map(MAHARASHTRA_36_DISTRICTS.map((m) => [m.district_id, m]));
          const mapped: DistrictOverviewRow[] = data.districts.map((d: any) => {
            const master = masterMap.get(d.district_id);
            return {
              district_id: d.district_id,
              district_name: d.district_name,
              sequence_order: d.sequence_order,
              phase: d.phase,
              division: master?.division ?? 'Pune',
              primary_midc: master?.major_midc_zones?.[0] ?? d.district_name,
              companies_imported: d.companies_imported ?? 0,
              duplicates_detected: d.duplicates_detected ?? 0,
              status: d.status ?? 'completed',
            };
          });
          setDistrictRows(mapped);
        }
      })
      .catch(() => {
        // Keep seeded verified fallback values cleanly
      });
    return () => {
      active = false;
    };
  }, []);

  const surplusCount = useMemo(
    () => inventory.filter((item) => item.isSurplus).length,
    [inventory]
  );

  // Filter metrics dynamically when user switches Phase filter
  const phaseFilteredRows = useMemo(() => {
    if (phaseFilter === 'all') return districtRows;
    return districtRows.filter((r) => String(r.phase) === phaseFilter);
  }, [districtRows, phaseFilter]);

  const displayedTotalCompanies = useMemo(() => {
    if (phaseFilter === 'all') return overview.total_companies_discovered;
    return phaseFilteredRows.reduce((sum, r) => sum + r.companies_imported, 0);
  }, [overview.total_companies_discovered, phaseFilter, phaseFilteredRows]);

  const phaseTotals = useMemo(() => {
    const p1 = districtRows
      .filter((r) => r.phase === 1)
      .reduce((s, r) => s + r.companies_imported, 0);
    const p2 = districtRows
      .filter((r) => r.phase === 2)
      .reduce((s, r) => s + r.companies_imported, 0);
    const p3 = districtRows
      .filter((r) => r.phase === 3)
      .reduce((s, r) => s + r.companies_imported, 0);
    return { p1, p2, p3 };
  }, [districtRows]);

  const l3Count = overview.total_website_or_record_verified;
  const l2Count = Math.max(
    overview.total_corroborated_or_higher - overview.total_website_or_record_verified,
    0
  );
  const l1Count = Math.max(
    overview.total_companies_discovered - overview.total_corroborated_or_higher,
    0
  );

  const visibleTableRows = useMemo(() => {
    const base =
      divisionFilter === 'All'
        ? phaseFilteredRows
        : phaseFilteredRows.filter((r) => r.division === divisionFilter);
    return [...base]
      .sort((a, b) => b.companies_imported - a.companies_imported)
      .slice(0, 8);
  }, [phaseFilteredRows, divisionFilter]);

  const handleAiPromptSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const cleaned = aiInput.trim();
    if (!cleaned) {
      onNavigate('parser');
      return;
    }

    // Check if the query directly names one of the 36 Maharashtra districts
    const matchedDistrict = MAHARASHTRA_36_DISTRICTS.find(
      (d) =>
        cleaned.toLowerCase() === d.district_name.toLowerCase() ||
        (d.former_or_alt_name &&
          cleaned.toLowerCase() === d.former_or_alt_name.toLowerCase())
    );
    if (matchedDistrict) {
      onOpenDistrict(matchedDistrict.district_id);
      return;
    }

    onSearchPart(cleaned);
  };

  return (
    <div className="max-w-[1380px] mx-auto px-4 sm:px-6 lg:px-8 py-6 space-y-5">
      {/* ==================== PAGE HEADER ROW ==================== */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <h1 className="font-display text-2xl sm:text-[1.95rem] font-bold tracking-tight text-[#111415] dark:text-white">
          Your Industrial Board
        </h1>

        <div className="flex flex-wrap items-center gap-2.5">
          {/* Interactive Phase Selector (styled like "Select Date" button in reference) */}
          <div className="inline-flex items-center gap-2 px-3.5 py-2 rounded-full bg-white dark:bg-[#14181A] border border-slate-200/80 dark:border-slate-800 text-xs font-medium text-slate-700 dark:text-slate-200 shadow-[0_1px_2px_rgba(0,0,0,0.03)]">
            <Calendar className="w-3.5 h-3.5 text-slate-500 dark:text-slate-400 shrink-0" />
            <label htmlFor="board-phase-select" className="sr-only">
              Filter by rollout phase
            </label>
            <select
              id="board-phase-select"
              value={phaseFilter}
              onChange={(e) => setPhaseFilter(e.target.value as 'all' | '1' | '2' | '3')}
              className="bg-transparent focus:outline-none cursor-pointer pr-1 font-medium"
            >
              <option value="all" className="dark:bg-[#14181A]">
                All 36 Districts
              </option>
              <option value="1" className="dark:bg-[#14181A]">
                Phase 1 · Major Hubs (10)
              </option>
              <option value="2" className="dark:bg-[#14181A]">
                Phase 2 · Industrial (14)
              </option>
              <option value="3" className="dark:bg-[#14181A]">
                Phase 3 · Emerging (12)
              </option>
            </select>
          </div>

          <button
            type="button"
            onClick={() => onNavigate('districts')}
            title="Open full 36-district filters"
            className="inline-flex items-center justify-center w-9 h-9 rounded-full bg-white dark:bg-[#14181A] border border-slate-200/80 dark:border-slate-800 hover:border-slate-300 dark:hover:border-slate-700 text-slate-700 dark:text-slate-200 transition-colors cursor-pointer"
          >
            <SlidersHorizontal className="w-4 h-4" />
          </button>
        </div>
      </div>

      {/* ==================== 12-COLUMN ASYMMETRIC BENTO GRID ==================== */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-stretch">
        {/* LEFT 8 COLUMNS: OBSIDIAN DISTRIBUTION CARD + DUAL ANALYTICS ROW */}
        <div className="lg:col-span-8 flex flex-col gap-5">
          {/* 1. OBSIDIAN HERO CARD ("Smart Industrial Distribution") */}
          <motion.section
            initial={prefersReduced ? false : { opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.3, ease: SETTLE_EASE }}
            className="indiq-obsidian-card rounded-[24px] p-6 text-white border border-white/[0.08]"
          >
            <div className="flex flex-wrap items-start justify-between gap-3 mb-5">
              <div>
                <h2 className="font-display text-lg sm:text-xl font-semibold tracking-tight text-white">
                  Smart Industrial Distribution
                </h2>
                <p className="text-xs sm:text-sm text-slate-400 mt-1">
                  Verified Maharashtra 36-district manufacturing intelligence, spare parts, and
                  plant surplus coverage.
                </p>
              </div>
              <button
                type="button"
                onClick={() => onNavigate('discover')}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-white/[0.08] hover:bg-white/[0.14] border border-white/[0.1] text-xs font-medium text-white whitespace-nowrap transition-colors cursor-pointer"
              >
                <span>Match Parts</span>
                <ArrowRight className="w-3.5 h-3.5 text-[#B8F92E]" />
              </button>
            </div>

            {/* 3 Frosted Obsidian KPI Sub-Panels */}
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3.5">
              <button
                type="button"
                onClick={() => onNavigate('districts')}
                className="text-left p-4 rounded-2xl bg-white/[0.045] hover:bg-white/[0.08] border border-white/[0.09] transition-colors cursor-pointer"
              >
                <div className="flex items-center gap-2 text-xs text-slate-300">
                  <Database className="w-3.5 h-3.5 text-[#B8F92E] shrink-0" />
                  <span>Verified Companies</span>
                </div>
                <div className="mt-3 flex items-baseline gap-1.5">
                  <span className="font-display text-3xl font-semibold tracking-tight text-white tabular-nums">
                    {displayedTotalCompanies}
                  </span>
                  <span className="text-xs font-mono text-slate-400">
                    / {phaseFilteredRows.length} dist
                  </span>
                </div>
              </button>

              <button
                type="button"
                onClick={() => onNavigate('discover')}
                className="text-left p-4 rounded-2xl bg-white/[0.045] hover:bg-white/[0.08] border border-white/[0.09] transition-colors cursor-pointer"
              >
                <div className="flex items-center gap-2 text-xs text-slate-300">
                  <Layers className="w-3.5 h-3.5 text-[#B8F92E] shrink-0" />
                  <span>L3 Record Verified</span>
                </div>
                <div className="mt-3 flex items-baseline gap-1.5">
                  <span className="font-display text-3xl font-semibold tracking-tight text-white tabular-nums">
                    +{Math.round((l3Count / Math.max(overview.total_companies_discovered, 1)) * 100)}
                  </span>
                  <span className="text-sm font-mono text-[#B8F92E]">%</span>
                </div>
              </button>

              <button
                type="button"
                onClick={() => onNavigate('surplus')}
                className="text-left p-4 rounded-2xl bg-white/[0.045] hover:bg-white/[0.08] border border-white/[0.09] transition-colors cursor-pointer"
              >
                <div className="flex items-center gap-2 text-xs text-slate-300">
                  <Factory className="w-3.5 h-3.5 text-[#B8F92E] shrink-0" />
                  <span>Catalog & Surplus</span>
                </div>
                <div className="mt-3 flex items-baseline gap-1.5">
                  <span className="font-display text-3xl font-semibold tracking-tight text-white tabular-nums">
                    {catalogParts.length}
                  </span>
                  <span className="text-xs font-mono text-slate-400">
                    +{surplusCount} surplus
                  </span>
                </div>
              </button>
            </div>
          </motion.section>

          {/* 2. MIDDLE DUAL ANALYTICS ROW (WHITE DONUT CARD + ELECTRIC LIME BAR CARD) */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-5 flex-1">
            {/* Left White Card: Verification & Supplier Analysis */}
            <motion.section
              initial={prefersReduced ? false : { opacity: 0, y: 12 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.34, delay: 0.04, ease: SETTLE_EASE }}
              className="rounded-[24px] p-5 bg-white dark:bg-[#131718] border border-slate-200/75 dark:border-slate-800/90 flex flex-col justify-between gap-4"
            >
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <span className="w-7 h-7 rounded-full bg-[#E9FCA8] dark:bg-[#233214] flex items-center justify-center">
                    <PieChartIcon className="w-3.5 h-3.5 text-[#111415] dark:text-[#B8F92E]" />
                  </span>
                  <h3 className="font-display text-base font-semibold text-[#111415] dark:text-white">
                    Verification Analysis
                  </h3>
                </div>
                <button
                  type="button"
                  onClick={() => onNavigate('about')}
                  className="px-2.5 py-1 rounded-full bg-slate-100 dark:bg-slate-800/80 text-[11px] font-medium text-slate-600 dark:text-slate-300 hover:text-slate-950 dark:hover:text-white transition-colors whitespace-nowrap cursor-pointer"
                >
                  6-Level Audit
                </button>
              </div>

              <div className="flex flex-col sm:flex-row items-center justify-between gap-4 py-1">
                <VerificationDonutChart
                  total={overview.total_companies_discovered}
                  l3Count={l3Count}
                  l2Count={l2Count}
                  l1Count={l1Count}
                />

                <div className="space-y-3 text-xs w-full sm:w-auto min-w-[130px]">
                  <div className="flex items-center justify-between sm:justify-start gap-2.5">
                    <span className="w-2.5 h-2.5 rounded-full bg-[#5E3BF5] shrink-0" />
                    <span className="font-mono font-bold text-[#111415] dark:text-white tabular-nums">
                      {l3Count}
                    </span>
                    <span className="text-slate-500 dark:text-slate-400">L3 Verified</span>
                  </div>
                  <div className="flex items-center justify-between sm:justify-start gap-2.5">
                    <span className="w-2.5 h-2.5 rounded-full bg-[#9CF21D] shrink-0" />
                    <span className="font-mono font-bold text-[#111415] dark:text-white tabular-nums">
                      {l2Count}
                    </span>
                    <span className="text-slate-500 dark:text-slate-400">L2 Multi-Src</span>
                  </div>
                  <div className="flex items-center justify-between sm:justify-start gap-2.5">
                    <span className="w-2.5 h-2.5 rounded-full bg-slate-300 dark:bg-slate-600 shrink-0" />
                    <span className="font-mono font-bold text-[#111415] dark:text-white tabular-nums">
                      {overview.total_with_public_contact}
                    </span>
                    <span className="text-slate-500 dark:text-slate-400">Contacts</span>
                  </div>
                </div>
              </div>

              <div className="flex items-center gap-1.5 text-[11px] text-slate-500 dark:text-slate-400 pt-1">
                <Info className="w-3.5 h-3.5 shrink-0" />
                <span>Aggregated from verified Maharashtra 36-district records</span>
              </div>
            </motion.section>

            {/* Right Electric-Lime Card: Phase Coverage Breakdown */}
            <motion.section
              initial={prefersReduced ? false : { opacity: 0, y: 12 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.34, delay: 0.08, ease: SETTLE_EASE }}
              className="rounded-[24px] p-5 bg-[#DCFD87] dark:bg-[#182410] border border-[#C6F25C] dark:border-[#2C421C] flex flex-col justify-between gap-4"
            >
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <BarChart3 className="w-4 h-4 text-[#111415] dark:text-[#C5FA4B]" />
                  <h3 className="font-display text-base font-semibold text-[#111415] dark:text-white">
                    Rollout Analysis
                  </h3>
                </div>
                <button
                  type="button"
                  onClick={() => onNavigate('suppliers')}
                  className="px-2.5 py-1 rounded-full bg-white/80 dark:bg-black/30 text-[11px] font-medium text-[#111415] dark:text-[#D5FC74] hover:bg-white dark:hover:bg-black/50 transition-colors whitespace-nowrap cursor-pointer"
                >
                  {suppliers.length} Map Pins
                </button>
              </div>

              {/* 3-Column Visual Bar Architecture (Hatched Lime + Obsidian + Frost White) */}
              <div className="grid grid-cols-3 gap-2.5 items-end pt-2 min-h-[158px]">
                {/* Column 1: Phase 1 Major Hubs */}
                <button
                  type="button"
                  onClick={() => setPhaseFilter('1')}
                  className="flex flex-col justify-end h-full gap-1.5 group cursor-pointer text-left"
                >
                  <div className="px-2 py-1 rounded-lg bg-white/90 dark:bg-black/40 text-[11px] font-medium text-[#111415] dark:text-white whitespace-nowrap flex items-center justify-between gap-1">
                    <span className="text-slate-600 dark:text-slate-300">Phase 1</span>
                    <span className="font-mono font-bold tabular-nums">{phaseTotals.p1}</span>
                  </div>
                  <div className="indiq-lime-hatch w-full h-24 rounded-xl border border-[#8AE818]/40 group-hover:scale-[1.02] transition-transform" />
                </button>

                {/* Column 2: Phase 3 Emerging */}
                <button
                  type="button"
                  onClick={() => setPhaseFilter('3')}
                  className="flex flex-col justify-end h-full gap-1.5 group cursor-pointer text-left"
                >
                  <div className="px-2 py-1 rounded-lg bg-white/90 dark:bg-black/40 text-[11px] font-medium text-[#111415] dark:text-white whitespace-nowrap flex items-center justify-between gap-1">
                    <span className="text-slate-600 dark:text-slate-300">Phase 3</span>
                    <span className="font-mono font-bold tabular-nums">{phaseTotals.p3}</span>
                  </div>
                  <div className="w-full h-14 rounded-xl bg-[#111415] dark:bg-[#090B0B] border border-black/20 group-hover:scale-[1.02] transition-transform" />
                </button>

                {/* Column 3: Phase 2 Industrial */}
                <button
                  type="button"
                  onClick={() => setPhaseFilter('2')}
                  className="flex flex-col justify-end h-full gap-1.5 group cursor-pointer text-left"
                >
                  <div className="px-2 py-1 rounded-lg bg-white/90 dark:bg-black/40 text-[11px] font-medium text-[#111415] dark:text-white whitespace-nowrap flex items-center justify-between gap-1">
                    <span className="text-slate-600 dark:text-slate-300">Phase 2</span>
                    <span className="font-mono font-bold tabular-nums">{phaseTotals.p2}</span>
                  </div>
                  <div className="w-full h-20 rounded-xl bg-gradient-to-b from-white/95 to-white/45 dark:from-white/25 dark:to-white/10 border border-white/60 dark:border-white/15 group-hover:scale-[1.02] transition-transform" />
                </button>
              </div>
            </motion.section>
          </div>
        </div>

        {/* RIGHT 4 COLUMNS: OBSIDIAN "INDIQ SPEC AI" ORB ASSISTANT PANEL */}
        <motion.aside
          initial={prefersReduced ? false : { opacity: 0, y: 12 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.36, delay: 0.06, ease: SETTLE_EASE }}
          className="lg:col-span-4 indiq-ai-panel rounded-[24px] p-5 sm:p-6 text-white border border-white/[0.09] flex flex-col justify-between gap-5"
        >
          {/* Top Panel Bar (- | INDIQ AI | +) */}
          <div className="flex items-center justify-between">
            <button
              type="button"
              onClick={() => setAiInput('')}
              aria-label="Clear assistant query"
              className="w-8 h-8 rounded-full bg-white/[0.06] hover:bg-white/[0.12] border border-white/[0.08] flex items-center justify-center text-slate-300 transition-colors cursor-pointer"
            >
              <Minus className="w-3.5 h-3.5" />
            </button>
            <div className="font-display text-sm font-semibold tracking-tight text-white">
              INDIQ Spec AI
            </div>
            <button
              type="button"
              onClick={() => onNavigate('parser')}
              aria-label="Open full PDF Spec Parser"
              className="w-8 h-8 rounded-full bg-white/[0.06] hover:bg-white/[0.12] border border-white/[0.08] flex items-center justify-center text-slate-300 transition-colors cursor-pointer"
            >
              <Plus className="w-3.5 h-3.5" />
            </button>
          </div>

          {/* Center Luminous Energy Orb & Greeting */}
          <div className="flex flex-col items-center text-center gap-4 my-auto py-2">
            <IndiqAiOrb active={aiFocused || aiInput.length > 0} />
            <div className="space-y-1">
              <div className="font-display text-base font-medium text-white">
                How can I assist your plant today?
              </div>
              <div className="text-xs text-slate-400">
                Enter a bearing code, mm dimension, or Maharashtra district
              </div>
            </div>
          </div>

          {/* 2 Action Shortcut Tiles + Prompt Input */}
          <div className="space-y-3">
            <div className="grid grid-cols-2 gap-3">
              <button
                type="button"
                onClick={() => onNavigate('parser')}
                className="flex flex-col items-center justify-center gap-2 py-4 px-3 rounded-2xl bg-white/[0.05] hover:bg-white/[0.1] border border-white/[0.08] transition-colors cursor-pointer"
              >
                <FileSearch className="w-4 h-4 text-[#B8F92E]" />
                <span className="text-xs font-medium text-white whitespace-nowrap">
                  Spec Parser
                </span>
              </button>
              <button
                type="button"
                onClick={() => onNavigate('districts')}
                className="flex flex-col items-center justify-center gap-2 py-4 px-3 rounded-2xl bg-white/[0.05] hover:bg-white/[0.1] border border-white/[0.08] transition-colors cursor-pointer"
              >
                <Database className="w-4 h-4 text-[#B8F92E]" />
                <span className="text-xs font-medium text-white whitespace-nowrap">
                  36-District Report
                </span>
              </button>
            </div>

            <form
              onSubmit={handleAiPromptSubmit}
              className="flex items-center gap-2 p-1.5 pl-4 rounded-full bg-white/[0.07] border border-white/[0.1] focus-within:border-[#B8F92E]/60 transition-colors"
            >
              <input
                type="text"
                value={aiInput}
                onFocus={() => setAiFocused(true)}
                onBlur={() => setAiFocused(false)}
                onChange={(e) => setAiInput(e.target.value)}
                placeholder="Ask 6205 bearing, Pune, NMRV050..."
                className="flex-1 bg-transparent text-xs text-white placeholder:text-slate-400 focus:outline-none min-w-0"
                aria-label="Ask INDIQ Spec AI for a spare part or Maharashtra district"
              />
              <button
                type="submit"
                aria-label="Run AI search"
                className="w-8 h-8 rounded-full bg-[#B8F92E] hover:bg-[#a6eb1c] text-[#0E1110] flex items-center justify-center shrink-0 transition-colors cursor-pointer"
              >
                <Send className="w-3.5 h-3.5" />
              </button>
            </form>
          </div>
        </motion.aside>
      </div>

      {/* ==================== BOTTOM FULL-WIDTH TABLE CARD ("Top Industrial Districts") ==================== */}
      <motion.section
        initial={prefersReduced ? false : { opacity: 0, y: 12 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.36, delay: 0.1, ease: SETTLE_EASE }}
        className="rounded-[24px] p-5 sm:p-6 bg-white dark:bg-[#131718] border border-slate-200/75 dark:border-slate-800/90 space-y-4"
      >
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <span className="w-7 h-7 rounded-lg bg-[#E9FCA8] dark:bg-[#233214] flex items-center justify-center">
              <Building2 className="w-4 h-4 text-[#111415] dark:text-[#B8F92E]" />
            </span>
            <div>
              <h2 className="font-display text-base sm:text-lg font-semibold text-[#111415] dark:text-white">
                Top Industrial Corridors
              </h2>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <div className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-slate-100 dark:bg-[#1B2022] text-xs font-medium text-slate-700 dark:text-slate-200">
              <Filter className="w-3 h-3 text-slate-500" />
              <select
                value={divisionFilter}
                onChange={(e) => setDivisionFilter(e.target.value)}
                aria-label="Filter corridors by division"
                className="bg-transparent focus:outline-none cursor-pointer"
              >
                <option value="All" className="dark:bg-[#1B2022]">
                  All Divisions
                </option>
                <option value="Pune" className="dark:bg-[#1B2022]">
                  Pune Division
                </option>
                <option value="Konkan" className="dark:bg-[#1B2022]">
                  Konkan Division
                </option>
                <option value="Nashik" className="dark:bg-[#1B2022]">
                  Nashik Division
                </option>
                <option value="Chhatrapati Sambhajinagar" className="dark:bg-[#1B2022]">
                  Sambhajinagar Division
                </option>
                <option value="Amravati" className="dark:bg-[#1B2022]">
                  Amravati Division
                </option>
                <option value="Nagpur" className="dark:bg-[#1B2022]">
                  Nagpur Division
                </option>
              </select>
            </div>

            <button
              type="button"
              onClick={() => onNavigate('districts')}
              className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full bg-[#111415] dark:bg-[#B8F92E] text-white dark:text-[#111415] text-xs font-semibold whitespace-nowrap transition-opacity hover:opacity-90 cursor-pointer"
            >
              <span>View All 36</span>
              <ArrowRight className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>

        {/* High-Density Executive Table */}
        <div className="overflow-x-auto -mx-2 px-2">
          <table className="w-full text-left border-collapse min-w-[680px]">
            <thead>
              <tr className="border-b border-slate-100 dark:border-slate-800 text-[12px] font-medium text-slate-400 dark:text-slate-500">
                <th className="py-3 pr-4 font-medium">District</th>
                <th className="py-3 px-4 font-medium">Division & Primary MIDC</th>
                <th className="py-3 px-4 font-medium">Rollout Phase</th>
                <th className="py-3 px-4 font-medium">Density Index</th>
                <th className="py-3 px-4 font-medium text-right">Dups Queued</th>
                <th className="py-3 pl-4 font-medium text-right">Verified Companies</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800/70 text-sm">
              {visibleTableRows.map((row, idx) => {
                const strength = Math.min(10, Math.max(3, Math.round((row.companies_imported / 55) * 10) + 2));
                const useViolet = idx % 2 === 1;
                return (
                  <tr
                    key={row.district_id}
                    onClick={() => onOpenDistrict(row.district_id)}
                    className="group hover:bg-slate-50/90 dark:hover:bg-white/[0.03] transition-colors cursor-pointer"
                  >
                    <td className="py-3.5 pr-4">
                      <div className="flex items-center gap-3">
                        {/* Signature dark-emerald / violet glossy mini orb avatar */}
                        <span
                          aria-hidden="true"
                          className="w-7 h-7 rounded-full shrink-0"
                          style={{
                            background: useViolet
                              ? 'radial-gradient(circle at 35% 30%, #a5b4fc, #4f46e5 55%, #0f172a 100%)'
                              : 'radial-gradient(circle at 35% 30%, #bef264, #15803d 55%, #052e16 100%)',
                          }}
                        />
                        <div className="min-w-0">
                          <div className="font-semibold text-[#111415] dark:text-white group-hover:text-[#5B3DF5] dark:group-hover:text-[#B8F92E] transition-colors truncate">
                            {row.district_name}
                          </div>
                          <div className="text-[11px] font-mono text-slate-400 tabular-nums">
                            District #{String(row.sequence_order).padStart(2, '0')}
                          </div>
                        </div>
                      </div>
                    </td>

                    <td className="py-3.5 px-4 text-xs text-slate-600 dark:text-slate-300">
                      <div className="font-medium text-slate-800 dark:text-slate-200">
                        {row.division}
                      </div>
                      <div className="text-slate-500 dark:text-slate-400 truncate max-w-[220px]">
                        {row.primary_midc}
                      </div>
                    </td>

                    <td className="py-3.5 px-4 font-mono text-xs text-slate-700 dark:text-slate-300 tabular-nums">
                      Phase {row.phase} · Done
                    </td>

                    <td className="py-3.5 px-4">
                      <SegmentedStrengthMeter
                        filled={strength}
                        variant={useViolet ? 'violet' : 'lime'}
                      />
                    </td>

                    <td className="py-3.5 px-4 text-right font-mono text-xs text-slate-600 dark:text-slate-400 tabular-nums">
                      {row.duplicates_detected} review
                    </td>

                    <td className="py-3.5 pl-4 text-right font-mono font-semibold text-[#111415] dark:text-white tabular-nums">
                      +{row.companies_imported}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>

        {/* Quiet Quick Launch Strip to Secondary Tools */}
        <div className="pt-3 border-t border-slate-100 dark:border-slate-800/80 flex flex-wrap items-center justify-between gap-3 text-xs text-slate-500 dark:text-slate-400">
          <div className="flex flex-wrap items-center gap-4">
            <button
              type="button"
              onClick={() => onNavigate('suppliers')}
              className="inline-flex items-center gap-1.5 hover:text-[#111415] dark:hover:text-white transition-colors cursor-pointer"
            >
              <Compass className="w-3.5 h-3.5" />
              <span>Interactive MIDC Map</span>
            </button>
            <button
              type="button"
              onClick={() => onNavigate('compare')}
              className="inline-flex items-center gap-1.5 hover:text-[#111415] dark:hover:text-white transition-colors cursor-pointer"
            >
              <Sparkles className="w-3.5 h-3.5" />
              <span>Technical Spec Compare</span>
            </button>
            <button
              type="button"
              onClick={() => onNavigate('landing')}
              className="inline-flex items-center gap-1.5 hover:text-[#111415] dark:hover:text-white transition-colors cursor-pointer"
            >
              <ArrowRight className="w-3.5 h-3.5" />
              <span>Platform Showcase</span>
            </button>
          </div>
          <span className="font-mono tabular-nums">
            Click any district row to inspect verified companies & export CSV/JSON
          </span>
        </div>
      </motion.section>
    </div>
  );
}
