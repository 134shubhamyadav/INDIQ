import { useMemo, useState } from 'react';
import { motion, useReducedMotion } from 'motion/react';
import {
  ArrowRight,
  ArrowUpRight,
  BookOpen,
  Box,
  Clock,
  Cog,
  Compass,
  Factory,
  Layers,
  MapPin,
  Search,
  ShieldCheck,
  ShoppingCart,
  Users,
  Zap,
} from 'lucide-react';
import { useCart } from '../context/CartContext';
import { useIndiq } from '../context/IndiqContext';
import { useUserLocation } from '../context/LocationContext';
import {
  PLANT_DEPARTMENT_META,
  type CatalogPart,
  type PlantDepartment,
} from '../types/indiq';
import { AnimaticFooter } from './AnimaticFooter';
import { LiveBreakdownSimulationModal } from './LiveBreakdownSimulationModal';
import { LocationRadiusBar } from './LocationRadiusBar';
import { FadeIn, MagneticCtaButton } from './motion/KineticPrimitives';
import { PartVisual } from './PartVisual';
import { type IndustrialModelId, type IndustrialModelKind } from './three/industrialModels';
import { Industrial3DViewport } from './three/Industrial3DViewport';
import { Button, Container, SearchField } from './ui/IndiqPrimitives';

// Verified local studio images (zero external fragile URLs)
import imgAshDomeValve from '../assets/images/part_ash_dome_valve_1797164314027.jpg';
import imgProcessValve from '../assets/images/part_process_industrial_valve_1797164315708.jpg';
import imgPrecisionBearing from '../assets/images/part_precision_bearing_1797065645329.jpg';
import imgConveyorIdler from '../assets/images/part_conveyor_idler_chain_1797164316843.jpg';
import imgBoilerPulseValve from '../assets/images/part_boiler_pulse_valve_1797164315808.jpg';
import imgPneumaticSensor from '../assets/images/part_pneumatic_sensor_kit_1797164318182.jpg';

import { INDIQ_MODULE_META, type IndiqModuleId } from '../types/network';
import { UnifiedIntentSearchBar } from './UnifiedIntentSearchBar';

export type LandingNavigateTarget =
  | 'linedown'
  | 'modules'
  | 'pilot'
  | 'board'
  | 'discover'
  | 'catalog3d'
  | 'parser'
  | 'alerts'
  | 'suppliers'
  | 'districts'
  | 'surplus'
  | 'compare'
  | 'network'
  | 'machines'
  | 'register-org'
  | 'guide'
  | 'about'
  | 'auth'
  | 'workspace';

interface PublicLandingProps {
  onSearch: (query: string, district?: string) => void;
  onSelectDepartment?: (dept: PlantDepartment | 'All') => void;
  onNavigate: (view: LandingNavigateTarget) => void;
  onOpenNetworkModule?: (moduleId: IndiqModuleId, rawQuery?: string) => void;
  onOpenDistrict: (districtId: string) => void;
  onOpenCommandPalette: () => void;
  onInspectPart: (part: CatalogPart) => void;
  onOpenRfq: (part: CatalogPart) => void;
}

const EXAMPLE_QUERIES = [
  '6205-2RS Bearing',
  'DN200 Dome Valve Seal',
  'Cr27 Slurry Impeller',
  '4WE6 24V Hydraulic Valve',
  '1.5" Baghouse Pulse Valve',
];

const DEPARTMENT_COVER_IMAGE: Record<PlantDepartment, string> = {
  'Ash Handling Plant': imgAshDomeValve,
  'Process Valves & Piping': imgProcessValve,
  'Rotating Equipment': imgPrecisionBearing,
  'Electrical, Hydraulics & Pneumatics': imgPneumaticSensor,
  'Material Handling': imgConveyorIdler,
  'Boiler, Steam & Utility': imgBoilerPulseValve,
};

const HERO_3D_MODELS: Array<{
  id: IndustrialModelId;
  label: string;
  spec: string;
}> = [
  { id: 'deep-groove-ball-bearing', label: 'Ball Bearing', spec: '6205-2RS · 25×52×15mm' },
  { id: 'three-phase-induction-motor', label: 'IE3 Motor', spec: '7.5 kW · 1440 RPM · B3' },
  { id: 'hydraulic-gear-pump', label: 'Gear Pump', spec: '210 bar · Cast Iron' },
  { id: 'worm-gearbox', label: 'Worm Gearbox', spec: '30:1 Ratio · Hollow Bore' },
];

const PROCUREMENT_STEPS = [
  {
    number: '01',
    title: 'Search by exact SKU, bearing code, or plant symptom',
    description:
      'Enter part numbers like 6205-2RS or dimensions like DN200 flange seal. INDIQ separates exact matches from approximate alternatives with clear tolerance warnings.',
    icon: Search,
  },
  {
    number: '02',
    title: 'Verify dimensions, 2D drawings & stock freshness',
    description:
      'Inspect studio photography, 2D orthographic drawings, and 3D exploded assemblies while comparing live distance, price, and supplier stock confirmation dates.',
    icon: Layers,
  },
  {
    number: '03',
    title: 'Add to sourcing cart & submit structured RFQs',
    description:
      'Combine breakdown spares into one procurement cart, submit line-by-line RFQs to nearby stockists, compare confirmed quotes, and convert directly into an order.',
    icon: ShieldCheck,
  },
];

export function PublicLanding({
  onSearch,
  onSelectDepartment,
  onNavigate,
  onOpenNetworkModule,
  onOpenDistrict,
  onOpenCommandPalette,
  onInspectPart,
  onOpenRfq,
}: PublicLandingProps) {
  const { catalogParts, suppliers, inventory, darkMode } = useIndiq();
  const { addPartToCart } = useCart();
  const {
    label: locationLabel,
    source: locationSource,
    district: userDistrict,
    radiusKm,
    distanceFromUserKm,
    estimatePickupMinutes,
  } = useUserLocation();

  const prefersReduced = useReducedMotion();
  const isStatewideDefault = locationSource === 'default' && userDistrict === 'All';

  const [query, setQuery] = useState('');
  const [heroModel, setHeroModel] = useState<IndustrialModelKind>('deep-groove-ball-bearing');
  const [simulationOpen, setSimulationOpen] = useState(false);

  const nearbySuppliers = useMemo(() => {
    const ranked = suppliers
      .map((s) => ({
        supplier: s,
        km: Number(distanceFromUserKm(s.lat, s.lng).toFixed(1)),
      }))
      .sort((a, b) => a.km - b.km);
    if (isStatewideDefault) return ranked;
    return ranked.filter((x) => x.km <= radiusKm);
  }, [suppliers, distanceFromUserKm, radiusKm, isStatewideDefault]);

  const departmentList = useMemo(() => {
    return PLANT_DEPARTMENT_META.map((meta, idx) => {
      const deptParts = catalogParts.filter((p) => p.department === meta.id);
      return {
        ...meta,
        number: String(idx + 1).padStart(2, '0'),
        count: deptParts.length,
        coverImage: DEPARTMENT_COVER_IMAGE[meta.id],
      };
    });
  }, [catalogParts]);

  const featuredNearbyParts = useMemo(() => {
    const supplierById = new Map(suppliers.map((s) => [s.id, s]));
    const picks: CatalogPart[] = [];
    const seen = new Set<string>();

    for (const dept of PLANT_DEPARTMENT_META) {
      const found = catalogParts.find((p) => p.department === dept.id && !seen.has(p.id));
      if (found) {
        picks.push(found);
        seen.add(found.id);
      }
    }

    return picks.slice(0, 6).map((part) => {
      const offers = inventory
        .filter((inv) => inv.partId === part.id && inv.status !== 'out_of_stock' && inv.quantity > 0)
        .map((inv) => {
          const sup = supplierById.get(inv.supplierId);
          if (!sup) return null;
          const km = Number(distanceFromUserKm(sup.lat, sup.lng).toFixed(1));
          return {
            inv,
            sup,
            km,
            etaMins: estimatePickupMinutes(km),
          };
        })
        .filter((x): x is NonNullable<typeof x> => Boolean(x))
        .sort((a, b) => a.km - b.km);

      const inRadiusCount = offers.filter((o) => o.km <= radiusKm).length;
      return {
        part,
        nearest: offers[0] ?? null,
        inRadiusCount,
        totalOffers: offers.length,
      };
    });
  }, [catalogParts, inventory, suppliers, distanceFromUserKm, estimatePickupMinutes, radiusKm]);

  const handleSearchSubmit = () => {
    onSearch(query.trim() || '6205-2RS');
  };

  const handleJumpDepartment = (dept: PlantDepartment) => {
    if (onSelectDepartment) {
      onSelectDepartment(dept);
    } else {
      onNavigate('discover');
    }
  };

  return (
    <div className="bg-white dark:bg-[#09090B] text-[#09090B] dark:text-[#F4F4F2] [overflow-x:clip]">
      {/* ==================== 1. CLEAN LIGHT EDITORIAL HERO + LAG-FREE 3D ASSEMBLY STUDIO ==================== */}
      <section className="relative bg-white dark:bg-[#09090B] border-b border-[#09090B]/10 dark:border-[#F4F4F2]/10 indiq-draft-grid">
        <Container size="wide" className="relative pt-10 sm:pt-14 pb-14 sm:pb-20">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-12 items-start">
            {/* Left 7 Columns: Proposition, Search, GPS Radius & Primary Action */}
            <div className="lg:col-span-7 space-y-6">
              <FadeIn immediate delay={0.04} y={16} className="space-y-3">
                <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1 text-[13px] font-medium text-zinc-600 dark:text-[#A1A1AA] tabular-nums">
                  <span className="inline-flex items-center gap-1.5 text-[#09090B] dark:text-[#B8F34A] font-semibold">
                    <MapPin className="w-3.5 h-3.5 shrink-0" />
                    {isStatewideDefault
                      ? 'All 36 Maharashtra Districts'
                      : `${nearbySuppliers.length} stockists within ${radiusKm} km · ${locationLabel}`}
                  </span>
                  <span aria-hidden="true">·</span>
                  <span>95 MIDC Areas</span>
                  <span aria-hidden="true">·</span>
                  <span>{catalogParts.length} Reference Catalog Lines</span>
                </div>

                <h1 className="font-display font-bold tracking-tight text-[#09090B] dark:text-[#F4F4F2] text-[clamp(2.25rem,4.4vw,3.75rem)] leading-[1.06] max-w-2xl">
                  Industrial Intelligence Network: Find. Match. Manufacture. Repair. Move.
                </h1>

                <p className="text-base sm:text-lg text-zinc-600 dark:text-[#A1A1AA] leading-relaxed max-w-2xl">
                  Discover compatible spares, CNC &amp; job-work capacity, factory surplus, repair specialists, and corridor freight across Maharashtra — backed by hard engineering checks and transparent TrustMesh provenance.
                </p>
              </FadeIn>

              {/* High-Contrast Technical Search Bar */}
              <FadeIn immediate delay={0.12} y={14} className="space-y-2.5">
                <SearchField
                  value={query}
                  onChange={setQuery}
                  onSubmit={handleSearchSubmit}
                  placeholder="Search part number, bearing code, valve size, or breakdown part (e.g. 6205-2RS)..."
                  submitLabel="Find Spares"
                  ariaLabel="Search nearby industrial spare parts"
                />
                <div className="flex flex-wrap items-center gap-1.5 text-xs">
                  <span className="font-mono text-[11px] text-zinc-500 dark:text-[#A1A1AA] mr-1">
                    Common queries:
                  </span>
                  {EXAMPLE_QUERIES.map((q) => (
                    <button
                      key={q}
                      type="button"
                      onClick={() => onSearch(q)}
                      className="px-2.5 py-1 rounded-md border border-[#09090B]/12 dark:border-[#F4F4F2]/14 bg-[#F4F4F2] dark:bg-[#111114] hover:border-[#09090B] dark:hover:border-[#B8F34A] text-[11px] font-mono text-zinc-700 dark:text-[#D4D4D8] transition-colors cursor-pointer whitespace-nowrap"
                    >
                      {q}
                    </button>
                  ))}
                </div>
              </FadeIn>

              {/* Live GPS & 5–100 km Nearby Radius Controls (Light Surface Default) */}
              <FadeIn immediate delay={0.18} y={12}>
                <LocationRadiusBar
                  compact
                  variant="default"
                  nearbyCount={nearbySuppliers.length}
                  nearbyLabel={isStatewideDefault ? 'stockists across 36 districts' : 'stockists in range'}
                />
              </FadeIn>

              {/* Focused Action Row (1 Dominant CTA + 2 Clean Secondary Navigation Links) */}
              <FadeIn immediate delay={0.24} y={12}>
                <div className="flex flex-wrap items-center gap-3 pt-1">
                  <MagneticCtaButton
                    label="Launch LineDown Intelligence"
                    onClick={() => onNavigate('linedown')}
                    variant={darkMode ? 'signal' : 'dark'}
                  />
                  <Button
                    variant="secondary"
                    size="md"
                    onClick={() => onNavigate('discover')}
                  >
                    <Search className="w-4 h-4" />
                    Browse Spare Parts
                  </Button>
                  <Button
                    variant="ghost"
                    size="md"
                    onClick={() => setSimulationOpen(true)}
                  >
                    <Zap className="w-4 h-4 text-sky-700 dark:text-[#B8F34A]" />
                    Live Simulation Audit
                  </Button>
                  <Button
                    variant="ghost"
                    size="md"
                    onClick={() => onNavigate('guide')}
                  >
                    <BookOpen className="w-4 h-4" />
                    User Guide
                  </Button>
                </div>
              </FadeIn>
            </div>

            {/* Right 5 Columns: Crisp Interactive 3D Mechanical Assembly Showcase (NO Magnet wrapper over WebGL) */}
            <FadeIn immediate delay={0.14} y={16} className="lg:col-span-5 space-y-3">
              <div className="rounded-xl overflow-hidden border border-[#09090B]/12 dark:border-[#F4F4F2]/14 bg-[#F4F4F2] dark:bg-[#09090B] shadow-[0_12px_32px_rgba(9,9,11,0.08)]">
                <Industrial3DViewport
                  model={heroModel}
                  onChangeModel={setHeroModel}
                  allowModelSwitch
                  darkMode={darkMode}
                  heroShowcase
                  autoRotate
                  heightClass="h-[340px] sm:h-[400px] lg:h-[430px]"
                />
              </div>

              {/* Animated Mechanical Component Switcher (Framer Motion layoutId highlight) */}
              <div
                className="grid grid-cols-2 sm:grid-cols-4 gap-1.5 p-1.5 rounded-xl bg-[#F4F4F2] dark:bg-[#111114] border border-[#09090B]/10 dark:border-[#F4F4F2]/10"
                role="tablist"
                aria-label="Switch interactive 3D industrial model"
              >
                {HERO_3D_MODELS.map((item) => {
                  const active = heroModel === item.id;
                  return (
                    <button
                      key={item.id}
                      type="button"
                      role="tab"
                      aria-selected={active}
                      onClick={() => setHeroModel(item.id)}
                      className={`relative px-2.5 py-2 rounded-lg text-left transition-colors cursor-pointer ${
                        active
                          ? 'text-[#F4F4F2] dark:text-[#09090B]'
                          : 'text-zinc-600 dark:text-[#A1A1AA] hover:text-[#09090B] dark:hover:text-[#F4F4F2]'
                      }`}
                    >
                      {active && (
                        <motion.span
                          layoutId="landing-3d-active-tab"
                          transition={
                            prefersReduced
                              ? { duration: 0 }
                              : { type: 'spring', stiffness: 380, damping: 32 }
                          }
                          className="absolute inset-0 rounded-lg bg-[#09090B] dark:bg-[#B8F34A]"
                        />
                      )}
                      <span className="relative z-10 block font-display text-xs font-semibold leading-tight truncate">
                        {item.label}
                      </span>
                      <span
                        className={`relative z-10 block font-mono text-[10px] truncate mt-0.5 ${
                          active ? 'text-[#B8F34A] dark:text-[#09090B]/80' : 'text-zinc-500 dark:text-zinc-400'
                        }`}
                      >
                        {item.spec.split(' · ')[0]}
                      </span>
                    </button>
                  );
                })}
              </div>
            </FadeIn>
          </div>
        </Container>
      </section>

      {/* ==================== 2. PLANT DEPARTMENTS INDEX (CLEAN IVORY SURFACE) ==================== */}
      <section className="bg-[#F4F4F2] dark:bg-[#0D0D10] border-b border-[#09090B]/10 dark:border-[#F4F4F2]/10 py-14 sm:py-20">
        <Container size="wide" className="space-y-8">
          <div className="flex flex-col md:flex-row md:items-end justify-between gap-4">
            <div className="space-y-2 max-w-2xl">
              <div className="font-mono text-xs text-zinc-500 dark:text-[#A1A1AA]">
                01. Plant Departments
              </div>
              <h2 className="font-display font-bold tracking-tight text-2xl sm:text-3xl lg:text-4xl text-[#09090B] dark:text-[#F4F4F2]">
                Source by critical plant section
              </h2>
              <p className="text-sm sm:text-base text-zinc-600 dark:text-[#A1A1AA]">
                Jump directly into filtered catalogs with studio photos, 2D dimension drawings, and
                verified dealer availability.
              </p>
            </div>
            <button
              type="button"
              onClick={() => onNavigate('discover')}
              className="inline-flex items-center gap-1.5 text-sm font-semibold text-[#09090B] dark:text-[#B8F34A] hover:underline whitespace-nowrap shrink-0 cursor-pointer"
            >
              View full catalog ({catalogParts.length})
              <ArrowRight className="w-4 h-4" />
            </button>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
            {departmentList.map((dept, idx) => (
              <motion.button
                key={dept.id}
                type="button"
                onClick={() => handleJumpDepartment(dept.id)}
                initial={prefersReduced ? false : { opacity: 0, y: 14 }}
                whileInView={{ opacity: 1, y: 0 }}
                viewport={{ once: true, amount: 0.2 }}
                transition={{ duration: 0.28, delay: prefersReduced ? 0 : idx * 0.04 }}
                className="group bg-white dark:bg-[#111114] border border-[#09090B]/10 dark:border-[#F4F4F2]/10 hover:border-[#09090B]/35 dark:hover:border-[#B8F34A]/50 rounded-xl p-4 text-left flex items-center justify-between gap-4 transition-colors cursor-pointer"
              >
                <div className="min-w-0 space-y-1.5">
                  <div className="flex items-center gap-2 font-mono text-[11px] text-zinc-500 dark:text-[#A1A1AA] tabular-nums">
                    <span>{dept.number}</span>
                    <span aria-hidden="true">·</span>
                    <span>{dept.count} spares</span>
                  </div>
                  <h3 className="font-display font-bold text-base text-[#09090B] dark:text-[#F4F4F2] group-hover:translate-x-0.5 transition-transform">
                    {dept.id}
                  </h3>
                  <p className="text-xs text-zinc-600 dark:text-[#A1A1AA] line-clamp-2 leading-relaxed">
                    {dept.tagline}
                  </p>
                </div>

                <div className="relative w-20 h-20 rounded-lg overflow-hidden border border-[#09090B]/10 dark:border-[#F4F4F2]/10 bg-[#F4F4F2] dark:bg-[#18181B] shrink-0">
                  <img
                    src={dept.coverImage}
                    alt={dept.id}
                    loading="lazy"
                    className="w-full h-full object-cover transition-transform duration-300 group-hover:scale-105"
                  />
                </div>
              </motion.button>
            ))}
          </div>
        </Container>
      </section>

      {/* ==================== 3. READY-TO-PICKUP SPARES (CRISP WHITE SURFACE) ==================== */}
      <section className="bg-white dark:bg-[#09090B] border-b border-[#09090B]/10 dark:border-[#F4F4F2]/10 py-14 sm:py-20">
        <Container size="wide" className="space-y-8">
          <div className="flex flex-col md:flex-row md:items-end justify-between gap-4">
            <div className="space-y-2 max-w-2xl">
              <div className="font-mono text-xs text-zinc-500 dark:text-[#A1A1AA]">
                02.{' '}
                {isStatewideDefault
                  ? 'Ready-to-Pickup Spares Across Maharashtra'
                  : `Nearby Stock Within ${radiusKm} km of ${locationLabel}`}
              </div>
              <h2 className="font-display font-bold tracking-tight text-2xl sm:text-3xl lg:text-4xl text-[#09090B] dark:text-[#F4F4F2]">
                Inspect specs before dispatching a pickup
              </h2>
              <p className="text-sm sm:text-base text-zinc-600 dark:text-[#A1A1AA]">
                Switch any spare between its studio photograph and 2D orthographic dimension sheet,
                add lines to your sourcing cart, or request a quote.
              </p>
            </div>
            <Button variant="secondary" size="sm" onClick={() => onNavigate('discover')}>
              Search all spares
              <ArrowUpRight className="w-4 h-4" />
            </Button>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
            {featuredNearbyParts.map(({ part, nearest, inRadiusCount }) => {
              const deptMeta = PLANT_DEPARTMENT_META.find((d) => d.id === part.department);
              return (
                <article
                  key={part.id}
                  className="rounded-xl bg-white dark:bg-[#111114] border border-[#09090B]/10 dark:border-[#F4F4F2]/12 hover:border-[#09090B]/30 dark:hover:border-[#B8F34A]/45 transition-colors overflow-hidden flex flex-col justify-between"
                >
                  <div>
                    <PartVisual part={part} className="w-full h-44" allowToggle />
                    <div className="p-5 space-y-2">
                      <div className="flex items-center justify-between gap-2 text-[11px] font-mono text-zinc-500 dark:text-[#A1A1AA]">
                        <span className="truncate">{deptMeta?.shortLabel ?? part.category}</span>
                        <span className="shrink-0 font-semibold text-[#09090B] dark:text-[#F4F4F2]">
                          {part.sku}
                        </span>
                      </div>
                      <h3 className="font-display text-base font-bold text-[#09090B] dark:text-[#F4F4F2] leading-snug">
                        {part.name}
                      </h3>
                      <p className="text-xs font-mono text-zinc-500 dark:text-[#A1A1AA] line-clamp-1">
                        {part.dimensionsSummary}
                      </p>

                      {nearest ? (
                        <div className="pt-2.5 mt-2 border-t border-[#09090B]/8 dark:border-[#F4F4F2]/8 flex items-center justify-between gap-2 text-xs">
                          <div className="min-w-0">
                            <div className="font-medium text-[#09090B] dark:text-[#F4F4F2] truncate">
                              {nearest.sup.industrialAreaName}
                            </div>
                            <div className="font-mono text-[11px] text-[#4D7307] dark:text-[#B8F34A] flex items-center gap-1 tabular-nums">
                              <Clock className="w-3 h-3 shrink-0" />
                              <span>
                                {isStatewideDefault
                                  ? `${nearest.sup.district} · Ready stock`
                                  : `~${nearest.km} km · ~${nearest.etaMins} min`}
                              </span>
                            </div>
                          </div>
                          <div className="text-right shrink-0">
                            <div className="font-mono text-sm font-bold text-[#09090B] dark:text-[#F4F4F2] tabular-nums">
                              ₹{nearest.inv.unitPriceInr.toLocaleString('en-IN')}
                            </div>
                            <div className="font-mono text-[10px] text-zinc-500 dark:text-[#A1A1AA] tabular-nums">
                              {isStatewideDefault
                                ? `${nearest.inv.quantity} ready`
                                : inRadiusCount > 0
                                  ? `${inRadiusCount} within ${radiusKm} km`
                                  : `${nearest.inv.quantity} ready`}
                            </div>
                          </div>
                        </div>
                      ) : (
                        <div className="pt-2 text-xs text-zinc-500 dark:text-[#A1A1AA]">
                          Available on request · Send RFQ
                        </div>
                      )}
                    </div>
                  </div>

                  <div className="px-5 py-3.5 bg-[#F4F4F2]/65 dark:bg-[#0D0D10] border-t border-[#09090B]/8 dark:border-[#F4F4F2]/8 flex items-center justify-between gap-2">
                    <button
                      type="button"
                      onClick={() => onInspectPart(part)}
                      className="text-xs font-semibold text-[#09090B] dark:text-[#B8F34A] hover:underline cursor-pointer whitespace-nowrap"
                    >
                      Specs, 2D &amp; 3D →
                    </button>
                    <div className="flex items-center gap-1.5">
                      <button
                        type="button"
                        onClick={() =>
                          addPartToCart(part, {
                            quantity: 1,
                            preferredSupplierId: nearest?.sup.id,
                            preferredSupplierName: nearest?.sup.businessName,
                          })
                        }
                        className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-md border border-[#09090B]/15 dark:border-[#F4F4F2]/18 bg-white dark:bg-[#18181B] text-[#09090B] dark:text-[#F4F4F2] text-xs font-semibold hover:border-[#09090B] dark:hover:border-[#B8F34A] transition cursor-pointer whitespace-nowrap"
                        aria-label={`Add ${part.name} to procurement cart`}
                      >
                        <ShoppingCart className="w-3.5 h-3.5" />
                        Cart
                      </button>
                      <button
                        type="button"
                        onClick={() => onOpenRfq(part)}
                        className="px-3 py-1.5 rounded-md bg-[#09090B] dark:bg-[#B8F34A] text-[#F4F4F2] dark:text-[#09090B] text-xs font-semibold hover:opacity-90 transition cursor-pointer whitespace-nowrap"
                      >
                        Quote
                      </button>
                    </div>
                  </div>
                </article>
              );
            })}
          </div>
        </Container>
      </section>

      {/* ==================== 4. WORKFLOW & INTERNAL WORKSPACE ENTRY (SOFT IVORY) ==================== */}
      <section className="bg-[#F4F4F2] dark:bg-[#0D0D10] py-14 sm:py-20">
        <Container size="wide" className="space-y-12">
          <div className="space-y-2 max-w-2xl">
            <div className="font-mono text-xs text-zinc-500 dark:text-[#A1A1AA]">
              03. Procurement Flow
            </div>
            <h2 className="font-display font-bold tracking-tight text-2xl sm:text-3xl lg:text-4xl text-[#09090B] dark:text-[#F4F4F2]">
              Built for maintenance and procurement teams
            </h2>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
            {PROCUREMENT_STEPS.map((step) => {
              const Icon = step.icon;
              return (
                <div
                  key={step.number}
                  className="p-6 rounded-xl bg-white dark:bg-[#111114] border border-[#09090B]/10 dark:border-[#F4F4F2]/10 space-y-3"
                >
                  <div className="flex items-center justify-between text-xs font-mono text-zinc-500 dark:text-[#A1A1AA]">
                    <span className="font-semibold text-[#09090B] dark:text-[#B8F34A]">
                      {step.number}
                    </span>
                    <Icon className="w-4 h-4 text-zinc-400 dark:text-zinc-500" />
                  </div>
                  <h3 className="font-display font-bold text-base text-[#09090B] dark:text-[#F4F4F2]">
                    {step.title}
                  </h3>
                  <p className="text-sm text-zinc-600 dark:text-[#A1A1AA] leading-relaxed">
                    {step.description}
                  </p>
                </div>
              );
            })}
          </div>

          {/* Unified 7-Module Industrial Intelligence Router */}
          <div className="p-6 sm:p-7 rounded-xl bg-white dark:bg-[#111114] border border-[#09090B]/12 dark:border-[#F4F4F2]/12 space-y-5 mb-6">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <span className="font-mono text-[11px] uppercase tracking-wider text-zinc-500 dark:text-[#B8F34A]">
                  INDIQ 7-MODULE NETWORK ARCHITECTURE
                </span>
                <h3 className="font-display font-bold text-xl text-[#09090B] dark:text-[#F4F4F2] mt-1">
                  Search once across Parts, Manufacturing, Job Work, Surplus, Repair &amp; Freight
                </h3>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <Button variant="ghost" size="sm" onClick={() => onNavigate('guide')}>
                  <BookOpen className="w-3.5 h-3.5" />
                  How It Works
                </Button>
                <Button variant="secondary" size="sm" onClick={() => onNavigate('modules')}>
                  Open Network Hub
                  <ArrowRight className="w-3.5 h-3.5" />
                </Button>
              </div>
            </div>

            <UnifiedIntentSearchBar
              onNavigateModule={(modId, rawQ) => {
                if (onOpenNetworkModule) onOpenNetworkModule(modId, rawQ);
                else onNavigate(modId === 'partdna' ? 'discover' : 'modules');
              }}
              compact
            />

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 pt-1">
              {(Object.values(INDIQ_MODULE_META)).map((mod) => (
                <button
                  key={mod.id}
                  type="button"
                  onClick={() => {
                    if (onOpenNetworkModule) onOpenNetworkModule(mod.id);
                    else onNavigate(mod.id === 'partdna' ? 'discover' : 'modules');
                  }}
                  className="text-left p-3.5 rounded-lg border border-[#09090B]/10 dark:border-[#F4F4F2]/10 bg-[#F4F4F2]/70 dark:bg-[#18181B]/70 hover:border-[#09090B]/40 dark:hover:border-[#B8F34A]/50 transition-colors cursor-pointer space-y-1"
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-mono text-[11px] font-bold text-[#09090B] dark:text-[#B8F34A]">
                      {mod.code}
                    </span>
                    <ArrowUpRight className="w-3.5 h-3.5 text-zinc-400" />
                  </div>
                  <div className="text-xs font-semibold text-[#09090B] dark:text-[#F4F4F2]">
                    {mod.title}
                  </div>
                  <p className="text-[11px] text-zinc-500 dark:text-[#A1A1AA] leading-snug">
                    {mod.shortTagline}
                  </p>
                </button>
              ))}
            </div>
          </div>

          {/* Clean 2-Card Workspace Routing (Full directories, maps & operational tools live in internal pages) */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
            <div className="p-6 sm:p-7 rounded-xl bg-white dark:bg-[#111114] border border-[#09090B]/10 dark:border-[#F4F4F2]/10 flex flex-col justify-between gap-5">
              <div className="space-y-2.5">
                <div className="inline-flex items-center gap-2 font-mono text-xs text-zinc-500 dark:text-[#B8F34A]">
                  <Users className="w-3.5 h-3.5" />
                  <span>INDIQ Network &amp; Emergency Pickup</span>
                </div>
                <h3 className="font-display font-bold text-xl text-[#09090B] dark:text-[#F4F4F2]">
                  Source rare breakdown parts or list surplus factory inventory
                </h3>
                <p className="text-sm text-zinc-600 dark:text-[#A1A1AA] leading-relaxed">
                  Connect directly with maintenance heads, storekeepers, and verified dealers across
                  all 36 Maharashtra districts inside the dedicated workspace.
                </p>
              </div>
              <div className="flex flex-wrap items-center gap-2.5">
                <Button variant="primary" size="md" onClick={() => onNavigate('network')}>
                  Open INDIQ Network
                  <ArrowRight className="w-4 h-4" />
                </Button>
                <Button variant="secondary" size="md" onClick={() => onNavigate('pilot')}>
                  <Zap className="w-4 h-4" />
                  Emergency Pickup Hub
                </Button>
              </div>
            </div>

            <div className="p-6 sm:p-7 rounded-xl bg-[#09090B] text-[#F4F4F2] border border-[#09090B] flex flex-col justify-between gap-5">
              <div className="space-y-2.5">
                <div className="inline-flex items-center gap-2 font-mono text-xs text-[#B8F34A]">
                  <Factory className="w-3.5 h-3.5" />
                  <span>For Industrial Suppliers &amp; Plants</span>
                </div>
                <h3 className="font-display font-bold text-xl text-[#F4F4F2]">
                  Publish stock sheets and respond to verified buyer RFQs
                </h3>
                <p className="text-sm text-[#A1A1AA] leading-relaxed">
                  Import messy stock lists with guided review, confirm exact stock availability on
                  incoming RFQs, and keep your plant counter discoverable nearby.
                </p>
              </div>
              <div className="flex flex-wrap items-center gap-2.5">
                <Button variant="signal" size="md" onClick={() => onNavigate('register-org')}>
                  Register Organization
                  <ArrowRight className="w-4 h-4" />
                </Button>
                <Button variant="dark-outline" size="md" onClick={() => onNavigate('workspace')}>
                  <Cog className="w-4 h-4" />
                  Open Workspace
                </Button>
              </div>
            </div>
          </div>
        </Container>
      </section>

      {/* ==================== 5. ARCHITECTURAL ANIMATIC FOOTER ==================== */}
      <AnimaticFooter
        onNavigate={onNavigate}
        onSelectDepartment={handleJumpDepartment}
        onOpenDistrict={onOpenDistrict}
        onOpenUrgent={() => onNavigate('pilot')}
        verifiedCompanyCount={suppliers.length}
        districtCount={36}
        catalogCount={catalogParts.length}
      />
      <LiveBreakdownSimulationModal
        open={simulationOpen}
        onClose={() => setSimulationOpen(false)}
        onLaunchLineDown={() => onNavigate('linedown')}
        onOpenExplorer3D={() => onNavigate('catalog3d')}
        onOpenMachineQr={() => onNavigate('machines')}
      />
    </div>
  );
}
