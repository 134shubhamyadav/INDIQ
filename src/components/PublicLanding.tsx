import { useMemo, useRef, useState } from 'react';
import { motion, useReducedMotion, useScroll, useTransform } from 'motion/react';
import {
  ArrowRight,
  ArrowUpRight,
  Clock,
  Factory,
  FileSearch,
  MapPin,
  ShieldCheck,
  ShoppingCart,
  SlidersHorizontal,
  Users,
  Zap,
} from 'lucide-react';
import { useCart } from '../context/CartContext';
import { useIndiq } from '../context/IndiqContext';
import { useUserLocation } from '../context/LocationContext';
import { MAHARASHTRA_DISTRICTS } from '../data/maharashtraAreas';
import {
  ALL_PART_CATEGORIES,
  PLANT_DEPARTMENT_META,
  type CatalogPart,
  type PartImageKey,
  type PlantDepartment,
} from '../types/indiq';
import { AnimaticFooter } from './AnimaticFooter';
import { LocationRadiusBar } from './LocationRadiusBar';
import {
  AnimatedText,
  FadeIn,
  Magnet,
  MagneticCtaButton,
  OutlinePillButton,
} from './motion/KineticPrimitives';
import { PartVisual } from './PartVisual';
import { SupplierMap } from './SupplierMap';
import { type IndustrialModelKind } from './three/industrialModels';
import { Industrial3DViewport } from './three/Industrial3DViewport';
import { Button, Container, SearchField } from './ui/IndiqPrimitives';

// All 14 local industrial studio images (zero external fragile links)
import imgAshDomeValve from '../assets/images/part_ash_dome_valve_1797164314027.jpg';
import imgSlurryImpeller from '../assets/images/part_slurry_pump_impeller_1797164315988.jpg';
import imgProcessValve from '../assets/images/part_process_industrial_valve_1797164315708.jpg';
import imgPrecisionBearing from '../assets/images/part_precision_bearing_1797065645329.jpg';
import imgIndustrialMotor from '../assets/images/part_industrial_motor_1797065642969.jpg';
import imgHydraulicPump from '../assets/images/part_hydraulic_pump_1797065643516.jpg';
import imgIndustrialGearbox from '../assets/images/part_industrial_gearbox_1797065646450.jpg';
import imgConveyorIdler from '../assets/images/part_conveyor_idler_chain_1797164316843.jpg';
import imgBoilerPulseValve from '../assets/images/part_boiler_pulse_valve_1797164315808.jpg';
import imgPneumaticSensor from '../assets/images/part_pneumatic_sensor_kit_1797164318182.jpg';
import imgSpecCutaway from '../assets/images/bento_spec_cutaway_1797096126160.jpg';
import imgSurplusWarehouse from '../assets/images/bento_surplus_warehouse_1797096126539.jpg';
import imgIndustrialFacility from '../assets/images/hero_industrial_facility_1797065642423.jpg';
import imgPrecisionEngineering from '../assets/images/hero_precision_engineering_1797096127037.jpg';

export type LandingNavigateTarget =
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
  | 'register-org'
  | 'about'
  | 'auth'
  | 'workspace';

interface PublicLandingProps {
  onSearch: (query: string, district?: string) => void;
  onSelectDepartment?: (dept: PlantDepartment | 'All') => void;
  onNavigate: (view: LandingNavigateTarget) => void;
  onOpenDistrict: (districtId: string) => void;
  onOpenCommandPalette: () => void;
  onInspectPart: (part: CatalogPart) => void;
  onOpenRfq: (part: CatalogPart) => void;
}

const EXAMPLE_QUERIES = [
  'DN200 Dome Valve Seal',
  'Cr27 Slurry Impeller',
  '6205-2RS Bearing',
  '1.5" Baghouse Pulse Valve',
  '4WE6 24V Hydraulic Valve',
];

const DEPARTMENT_COVER_IMAGE: Record<PlantDepartment, string> = {
  'Ash Handling Plant': imgAshDomeValve,
  'Process Valves & Piping': imgProcessValve,
  'Rotating Equipment': imgPrecisionBearing,
  'Electrical, Hydraulics & Pneumatics': imgPneumaticSensor,
  'Material Handling': imgConveyorIdler,
  'Boiler, Steam & Utility': imgBoilerPulseValve,
};

const MARQUEE_ROW_1: Array<{ src: string; label: string; dept: PlantDepartment }> = [
  { src: imgAshDomeValve, label: 'DN200 Ash Dome Valve', dept: 'Ash Handling Plant' },
  { src: imgPrecisionBearing, label: 'Precision SKF-Class Bearings', dept: 'Rotating Equipment' },
  { src: imgIndustrialMotor, label: 'IE3 Induction Motors', dept: 'Rotating Equipment' },
  { src: imgProcessValve, label: 'Process Actuated Valves', dept: 'Process Valves & Piping' },
  { src: imgHydraulicPump, label: 'High-Pressure Hydraulic Pumps', dept: 'Electrical, Hydraulics & Pneumatics' },
  { src: imgConveyorIdler, label: 'Heavy-Duty Conveyor Idlers', dept: 'Material Handling' },
  { src: imgSpecCutaway, label: 'CAD & Spec Cross-Section', dept: 'Rotating Equipment' },
];

const MARQUEE_ROW_2: Array<{ src: string; label: string; dept: PlantDepartment }> = [
  { src: imgSlurryImpeller, label: 'Cr27 Slurry Pump Impellers', dept: 'Ash Handling Plant' },
  { src: imgIndustrialGearbox, label: 'Helical & Worm Gearboxes', dept: 'Rotating Equipment' },
  { src: imgBoilerPulseValve, label: 'Baghouse Pulse Valves', dept: 'Boiler, Steam & Utility' },
  { src: imgPneumaticSensor, label: 'Pneumatic & PLC Sensors', dept: 'Electrical, Hydraulics & Pneumatics' },
  { src: imgSurplusWarehouse, label: 'Verified MIDC Store Stock', dept: 'Material Handling' },
  { src: imgIndustrialFacility, label: '36-District Plant Network', dept: 'Process Valves & Piping' },
  { src: imgPrecisionEngineering, label: 'Machined OEM Tolerance', dept: 'Boiler, Steam & Utility' },
];

interface CapabilityCardData {
  index: string;
  title: string;
  subtitle: string;
  ctaLabel: string;
  target: LandingNavigateTarget;
  leftImage: string;
  leftCaption: string;
  rightImage: string;
  rightCaption: string;
}

const CAPABILITY_STACK_CARDS: CapabilityCardData[] = [
  {
    index: '01',
    title: '2D Blueprints & 3D CAD Inspection',
    subtitle:
      'Verify bore, flange PCD, elastomer seal rating, and exploded sub-components in real time before dispatching a pickup vehicle.',
    ctaLabel: 'Open 3D Assembly Studio',
    target: 'catalog3d',
    leftImage: imgSpecCutaway,
    leftCaption: 'Orthographic Dimension Blueprints',
    rightImage: imgAshDomeValve,
    rightCaption: 'Studio Photography & Exploded 3D',
  },
  {
    index: '02',
    title: '45-Minute MIDC Counter Pickup',
    subtitle:
      'Auto-detect your plant location, slide your 5–100 km radius, lock counter stock with a Gate-Pass OTP, and get broken lines running fast.',
    ctaLabel: 'Launch Emergency Pickup Hub',
    target: 'pilot',
    leftImage: imgIndustrialFacility,
    leftCaption: 'All 36 Maharashtra Districts',
    rightImage: imgSurplusWarehouse,
    rightCaption: 'Ready Counter Stock & Surplus',
  },
  {
    index: '03',
    title: 'Industry-Only Sourcing Network',
    subtitle:
      'Connect directly with maintenance heads, storekeepers, and verified OEM dealers to source rare breakdowns or liquidate idle inventory.',
    ctaLabel: 'Enter INDIQ Network',
    target: 'network',
    leftImage: imgPrecisionEngineering,
    leftCaption: 'Verified Engineering Buyers',
    rightImage: imgIndustrialGearbox,
    rightCaption: 'Direct Plant-to-Plant Quotes',
  },
];

function StickyCapabilityCard({
  card,
  index,
  total,
  onNavigate,
}: {
  card: CapabilityCardData;
  index: number;
  total: number;
  onNavigate: (target: LandingNavigateTarget) => void;
}) {
  const cardRef = useRef<HTMLDivElement | null>(null);
  const prefersReduced = useReducedMotion();
  const { scrollYProgress } = useScroll({
    target: cardRef,
    offset: ['start end', 'end start'],
  });

  // Subtle scale-down as subsequent cards stack over this one
  const isLast = index === total - 1;
  const scale = useTransform(
    scrollYProgress,
    [0.5, 1],
    prefersReduced || isLast ? [1, 1] : [1, 0.94]
  );

  return (
    <div
      ref={cardRef}
      className="sticky top-20 sm:top-24 mb-8 sm:mb-10 last:mb-0"
      style={{ zIndex: 10 + index }}
    >
      <motion.article
        style={{ scale }}
        className="rounded-3xl bg-[#14161A] border border-white/12 p-5 sm:p-8 lg:p-10 shadow-[0_24px_60px_rgba(0,0,0,0.55)] overflow-hidden"
      >
        <div className="flex flex-col md:flex-row md:items-end justify-between gap-4 pb-6 border-b border-white/10">
          <div className="space-y-2 max-w-2xl">
            <div className="font-mono text-xs uppercase tracking-[0.2em] text-[#B8F34A]">
              CAPABILITY {card.index}
            </div>
            <h3 className="font-kinetic font-extrabold uppercase tracking-tight text-2xl sm:text-3xl lg:text-4xl text-[#F4F4F2]">
              {card.title}
            </h3>
            <p className="text-sm sm:text-base text-[#A8B2BC] leading-relaxed">{card.subtitle}</p>
          </div>
          <div className="shrink-0">
            <OutlinePillButton
              label={card.ctaLabel}
              onClick={() => onNavigate(card.target)}
              tone="dark"
            />
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4 sm:gap-6 pt-6">
          <div className="group relative rounded-2xl overflow-hidden bg-[#0C0C0C] border border-white/10 aspect-[16/10]">
            <img
              src={card.leftImage}
              alt={card.leftCaption}
              loading="lazy"
              className="w-full h-full object-cover transition-transform duration-500 group-hover:scale-105"
            />
            <div className="absolute inset-x-0 bottom-0 p-4 bg-gradient-to-t from-black/85 via-black/40 to-transparent">
              <span className="font-mono text-xs uppercase tracking-wider text-[#F4F4F2]">
                {card.leftCaption}
              </span>
            </div>
          </div>

          <div className="group relative rounded-2xl overflow-hidden bg-[#0C0C0C] border border-white/10 aspect-[16/10]">
            <img
              src={card.rightImage}
              alt={card.rightCaption}
              loading="lazy"
              className="w-full h-full object-cover transition-transform duration-500 group-hover:scale-105"
            />
            <div className="absolute inset-x-0 bottom-0 p-4 bg-gradient-to-t from-black/85 via-black/40 to-transparent">
              <span className="font-mono text-xs uppercase tracking-wider text-[#F4F4F2]">
                {card.rightCaption}
              </span>
            </div>
          </div>
        </div>
      </motion.article>
    </div>
  );
}

export function PublicLanding({
  onSearch,
  onSelectDepartment,
  onNavigate,
  onOpenDistrict,
  onOpenCommandPalette,
  onInspectPart,
  onOpenRfq,
}: PublicLandingProps) {
  const { catalogParts, suppliers, inventory } = useIndiq();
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
  const [mapDistrict, setMapDistrict] = useState<string>('All');
  const [mapCategory, setMapCategory] = useState<string>('All');

  // Scroll-driven dual-row marquee tracking
  const marqueeRef = useRef<HTMLElement | null>(null);
  const { scrollYProgress: marqueeProgress } = useScroll({
    target: marqueeRef,
    offset: ['start end', 'end start'],
  });
  const row1X = useTransform(marqueeProgress, [0, 1], prefersReduced ? ['0%', '0%'] : ['0%', '-16%']);
  const row2X = useTransform(marqueeProgress, [0, 1], prefersReduced ? ['0%', '0%'] : ['-16%', '0%']);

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

  const filteredMapSuppliers = useMemo(() => {
    return suppliers.filter((s) => {
      if (mapDistrict !== 'All' && s.district !== mapDistrict) return false;
      if (
        mapCategory !== 'All' &&
        !s.categoriesSupplied.includes(mapCategory as (typeof s.categoriesSupplied)[number])
      ) {
        return false;
      }
      return true;
    });
  }, [suppliers, mapDistrict, mapCategory]);

  // All 6 real Plant Departments with counts and cover studio imagery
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

  // Flagship parts (1 per plant department) ranked with nearest supplier from live GPS / radius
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
        .filter((inv) => inv.partId === part.id && inv.status !== 'out_of_stock')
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
    onSearch(query.trim() || 'DN200 dome valve seal');
  };

  const handleJumpDepartment = (dept: PlantDepartment) => {
    if (onSelectDepartment) {
      onSelectDepartment(dept);
    } else {
      onNavigate('discover');
    }
  };

  // Keep PartImageKey type cleanly referenced for future extensibility
  const _unusedKeyCheck: PartImageKey | null = null;
  void _unusedKeyCheck;

  return (
    <div className="bg-[#0C0C0C] text-[#F4F4F2] [overflow-x:clip]">
      {/* ==================== 1. KINETIC DARK ARCHITECTURAL HERO ==================== */}
      <section className="relative bg-[#0C0C0C] border-b border-white/10">
        {/* Subtle atmospheric radial sheen */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 bg-[radial-gradient(ellipse_70%_50%_at_50%_-10%,rgba(184,243,74,0.10)_0%,rgba(100,105,115,0.06)_45%,transparent_75%)]"
        />

        <Container size="wide" className="relative pt-8 sm:pt-12 pb-12 sm:pb-16 space-y-8">
          {/* Monumental Metallic Gradient Headline Bar */}
          <FadeIn immediate delay={0.04} y={28} className="space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="inline-flex items-center gap-2 font-mono text-[11px] uppercase tracking-[0.18em] text-[#B8F34A]">
                <MapPin className="w-3.5 h-3.5 shrink-0" />
                <span>
                  {isStatewideDefault
                    ? `${suppliers.length} Stockists Across All 36 Maharashtra Districts`
                    : `${nearbySuppliers.length} Stockists Within ${radiusKm} km · ${locationLabel}`}
                </span>
              </div>
              <div className="hidden sm:flex items-center gap-5 font-mono text-[11px] uppercase tracking-[0.16em] text-[#98A2AD]">
                <span>36 Districts</span>
                <span>·</span>
                <span>95 MIDC Areas</span>
                <span>·</span>
                <span>397 Verified Companies</span>
              </div>
            </div>

            <h1 className="font-kinetic font-black uppercase tracking-tight leading-[0.88] indiq-hero-heading text-[clamp(2.85rem,7.8vw,6.8rem)]">
              INDIQ SPARE GRID
            </h1>
          </FadeIn>

          {/* 12-Column Interactive Split: Left Search & GPS Utility | Right Magnetic 3D PBR Viewport */}
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-10 items-start">
            <div className="lg:col-span-7 space-y-5">
              <FadeIn immediate delay={0.14} y={20}>
                <p className="font-kinetic font-light uppercase tracking-wide text-[#D7E2EA] text-base sm:text-xl leading-snug max-w-2xl">
                  Industrial spare-parts discovery engineered for zero-downtime plants — live GPS
                  radius lookup, 2D blueprints, interactive 3D CAD, and 45-minute MIDC pickup.
                </p>
              </FadeIn>

              {/* High-contrast Technical Search Field */}
              <FadeIn immediate delay={0.22} y={18} className="space-y-2.5">
                <SearchField
                  value={query}
                  onChange={setQuery}
                  onSubmit={handleSearchSubmit}
                  placeholder="Search part code, valve size, bearing, or breakdown need (e.g. DN200 Dome Valve Seal)..."
                  shortcutHint="K"
                  onShortcutClick={onOpenCommandPalette}
                  submitLabel="Find Nearby"
                  ariaLabel="Search nearby industrial spare parts"
                />
                <div className="flex flex-wrap items-center gap-1.5 text-xs">
                  <span className="font-mono text-[11px] text-[#7D8792] mr-1">POPULAR:</span>
                  {EXAMPLE_QUERIES.map((q) => (
                    <button
                      key={q}
                      type="button"
                      onClick={() => onSearch(q)}
                      className="px-2.5 py-1 rounded border border-white/12 bg-[#14161A] hover:border-[#B8F34A]/70 text-[11px] font-mono text-[#B7C1CC] hover:text-[#F4F4F2] transition-colors cursor-pointer"
                    >
                      {q}
                    </button>
                  ))}
                </div>
              </FadeIn>

              {/* Live GPS & 5–100 km Nearby Radius Controls (Dark Surface Variant) */}
              <FadeIn immediate delay={0.28} y={16}>
                <LocationRadiusBar
                  compact
                  variant="dark"
                  nearbyCount={nearbySuppliers.length}
                  nearbyLabel={isStatewideDefault ? 'stockists across 36 districts' : 'stockists in range'}
                />
              </FadeIn>

              {/* Bottom Hero Action Row */}
              <FadeIn immediate delay={0.34} y={16}>
                <div className="flex flex-wrap items-center gap-3 pt-1">
                  <MagneticCtaButton
                    label="Browse Nearby Spares"
                    onClick={() => onNavigate('discover')}
                    variant="signal"
                  />
                  <OutlinePillButton
                    label="INDIQ Network"
                    onClick={() => onNavigate('network')}
                    tone="dark"
                  />
                  <OutlinePillButton
                    label="Register Plant"
                    onClick={() => onNavigate('register-org')}
                    tone="dark"
                  />
                </div>
              </FadeIn>
            </div>

            {/* Right 5 Columns: Magnetic Interactive 3D Assembly Showcase */}
            <FadeIn immediate delay={0.2} y={24} className="lg:col-span-5">
              <Magnet padding={40} strength={16} className="w-full">
                <div className="rounded-2xl overflow-hidden ring-1 ring-white/12 shadow-[0_28px_70px_rgba(0,0,0,0.65)]">
                  <Industrial3DViewport
                    model={heroModel}
                    onChangeModel={setHeroModel}
                    allowModelSwitch
                    darkMode
                    heroShowcase
                    autoRotate
                    heightClass="h-[360px] sm:h-[430px] lg:h-[465px]"
                  />
                </div>
              </Magnet>
            </FadeIn>
          </div>
        </Container>
      </section>

      {/* ==================== 2. DUAL-ROW SCROLL-DRIVEN STUDIO MARQUEE ==================== */}
      <section
        ref={marqueeRef}
        aria-label="Industrial spare parts gallery"
        className="py-10 sm:py-14 bg-[#0C0C0C] border-b border-white/10 overflow-hidden space-y-4 sm:space-y-5"
      >
        {/* Row 1 — glides left on scroll */}
        <motion.div style={{ x: row1X }} className="flex gap-4 sm:gap-5 px-4 w-max">
          {[...MARQUEE_ROW_1, ...MARQUEE_ROW_1].map((item, idx) => (
            <button
              key={`r1-${idx}-${item.label}`}
              type="button"
              onClick={() => handleJumpDepartment(item.dept)}
              className="group relative w-[230px] sm:w-[290px] md:w-[330px] aspect-[16/10] rounded-2xl overflow-hidden border border-white/10 bg-[#14161A] shrink-0 text-left cursor-pointer focus-visible:outline-[#B8F34A]"
            >
              <img
                src={item.src}
                alt={item.label}
                loading="lazy"
                className="w-full h-full object-cover transition-transform duration-500 group-hover:scale-105"
              />
              <div className="absolute inset-0 bg-gradient-to-t from-black/85 via-black/15 to-transparent" />
              <div className="absolute inset-x-0 bottom-0 p-3.5 flex items-end justify-between gap-2">
                <div>
                  <div className="font-mono text-[10px] uppercase tracking-wider text-[#B8F34A]">
                    {item.dept}
                  </div>
                  <div className="font-kinetic font-semibold uppercase tracking-wide text-sm text-[#F4F4F2]">
                    {item.label}
                  </div>
                </div>
                <ArrowUpRight className="w-4 h-4 text-[#D7E2EA] opacity-70 group-hover:opacity-100 group-hover:text-[#B8F34A] transition-all shrink-0" />
              </div>
            </button>
          ))}
        </motion.div>

        {/* Row 2 — glides right on scroll */}
        <motion.div style={{ x: row2X }} className="flex gap-4 sm:gap-5 px-4 w-max">
          {[...MARQUEE_ROW_2, ...MARQUEE_ROW_2].map((item, idx) => (
            <button
              key={`r2-${idx}-${item.label}`}
              type="button"
              onClick={() => handleJumpDepartment(item.dept)}
              className="group relative w-[230px] sm:w-[290px] md:w-[330px] aspect-[16/10] rounded-2xl overflow-hidden border border-white/10 bg-[#14161A] shrink-0 text-left cursor-pointer focus-visible:outline-[#B8F34A]"
            >
              <img
                src={item.src}
                alt={item.label}
                loading="lazy"
                className="w-full h-full object-cover transition-transform duration-500 group-hover:scale-105"
              />
              <div className="absolute inset-0 bg-gradient-to-t from-black/85 via-black/15 to-transparent" />
              <div className="absolute inset-x-0 bottom-0 p-3.5 flex items-end justify-between gap-2">
                <div>
                  <div className="font-mono text-[10px] uppercase tracking-wider text-[#B8F34A]">
                    {item.dept}
                  </div>
                  <div className="font-kinetic font-semibold uppercase tracking-wide text-sm text-[#F4F4F2]">
                    {item.label}
                  </div>
                </div>
                <ArrowUpRight className="w-4 h-4 text-[#D7E2EA] opacity-70 group-hover:opacity-100 group-hover:text-[#B8F34A] transition-all shrink-0" />
              </div>
            </button>
          ))}
        </motion.div>
      </section>

      {/* ==================== 3. MISSION & STATEWIDE COVERAGE (ANIMATED TEXT REVEAL) ==================== */}
      <section className="relative py-20 sm:py-28 lg:py-32 bg-[#0C0C0C] overflow-hidden">
        {/* 4 Subtle Corner Vignettes on Desktop (non-overlapping) */}
        <div aria-hidden="true" className="hidden xl:block pointer-events-none">
          <img
            src={imgAshDomeValve}
            alt=""
            className="absolute top-14 left-10 w-40 h-28 object-cover rounded-xl opacity-35 border border-white/10"
          />
          <img
            src={imgIndustrialMotor}
            alt=""
            className="absolute top-14 right-10 w-44 h-28 object-cover rounded-xl opacity-35 border border-white/10"
          />
          <img
            src={imgHydraulicPump}
            alt=""
            className="absolute bottom-14 left-12 w-44 h-28 object-cover rounded-xl opacity-30 border border-white/10"
          />
          <img
            src={imgConveyorIdler}
            alt=""
            className="absolute bottom-14 right-12 w-40 h-28 object-cover rounded-xl opacity-30 border border-white/10"
          />
        </div>

        <Container size="wide" className="relative z-10 max-w-4xl mx-auto text-center space-y-10">
          <FadeIn y={24} className="space-y-4">
            <div className="font-mono text-xs uppercase tracking-[0.22em] text-[#B8F34A]">
              ONE STATEWIDE INDUSTRIAL NETWORK
            </div>
            <h2 className="font-kinetic font-black uppercase tracking-tight leading-[0.9] indiq-hero-heading text-[clamp(2.5rem,7vw,5.5rem)]">
              BUILT FOR UPTIME
            </h2>
          </FadeIn>

          <AnimatedText
            text="Every hour a factory line sits idle costs lakhs. INDIQ connects maintenance teams directly to ready spare stock across all 36 Maharashtra districts — with studio visuals, 2D dimension drawings, interactive 3D assemblies, and instant MIDC counter reservation."
            className="font-kinetic font-normal text-xl sm:text-2xl lg:text-[1.75rem] leading-[1.45] text-[#E6EDF3]"
          />

          {/* Grounded 4-Column Platform Metrics */}
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 sm:gap-4 pt-2 text-left">
            {[
              { value: '36', label: 'Maharashtra Districts' },
              { value: '95', label: 'MIDC Industrial Areas' },
              { value: '397', label: 'Verified Companies' },
              { value: String(catalogParts.length), label: 'Catalog Spare Lines' },
            ].map((stat) => (
              <div
                key={stat.label}
                className="p-4 sm:p-5 rounded-2xl bg-[#14161A] border border-white/10"
              >
                <div className="font-kinetic font-extrabold text-3xl sm:text-4xl text-[#B8F34A] tabular-nums leading-none">
                  {stat.value}
                </div>
                <div className="mt-2 font-mono text-[11px] uppercase tracking-wider text-[#98A2AD]">
                  {stat.label}
                </div>
              </div>
            ))}
          </div>

          <div className="pt-2">
            <MagneticCtaButton
              label="Open Emergency Pickup Hub"
              onClick={() => onNavigate('pilot')}
              variant="light"
            />
          </div>
        </Container>
      </section>

      {/* ==================== 4. HIGH-CONTRAST WHITE ARCHITECTURAL SHEET: 6 PLANT DEPARTMENTS ==================== */}
      <section className="relative z-10 bg-white text-[#09090B] rounded-t-[36px] sm:rounded-t-[48px] md:rounded-t-[60px] pt-16 sm:pt-20 pb-24 sm:pb-32">
        <Container size="wide" className="space-y-12">
          <FadeIn y={20} className="flex flex-col lg:flex-row lg:items-end justify-between gap-6">
            <div className="space-y-3 max-w-2xl">
              <div className="font-mono text-xs uppercase tracking-[0.2em] text-zinc-500">
                01 / PLANT DEPARTMENTS
              </div>
              <h2 className="font-kinetic font-black uppercase tracking-tight leading-[0.94] text-4xl sm:text-5xl lg:text-6xl text-[#09090B]">
                EVERY CRITICAL DEPARTMENT.
              </h2>
              <p className="text-sm sm:text-base text-zinc-600 leading-relaxed">
                Filter spares by bore, flange PCD, elastomer seal, pressure class, and live pickup
                distance across all six core industrial plant divisions.
              </p>
            </div>
            <OutlinePillButton
              label={`View Full Catalog (${catalogParts.length})`}
              onClick={() => onNavigate('discover')}
              tone="light"
            />
          </FadeIn>

          {/* Numbered Vertical Architectural List (01 - 06) */}
          <div className="border-t border-black/12">
            {departmentList.map((dept) => (
              <button
                key={dept.id}
                type="button"
                onClick={() => handleJumpDepartment(dept.id)}
                className="group w-full py-6 sm:py-8 border-b border-black/12 flex flex-col md:flex-row md:items-center justify-between gap-4 sm:gap-6 text-left transition-colors hover:bg-zinc-50/90 px-3 sm:px-5 -mx-3 sm:-mx-5 rounded-xl cursor-pointer"
              >
                <div className="flex items-start sm:items-center gap-4 sm:gap-7 min-w-0">
                  <span className="font-mono text-sm sm:text-base font-bold text-zinc-400 group-hover:text-[#09090B] tabular-nums shrink-0 pt-1 sm:pt-0">
                    {dept.number}
                  </span>
                  <div className="min-w-0 space-y-1">
                    <h3 className="font-kinetic font-extrabold uppercase tracking-tight text-2xl sm:text-3xl lg:text-4xl text-[#09090B] group-hover:translate-x-1 transition-transform duration-300">
                      {dept.id}
                    </h3>
                    <p className="text-xs sm:text-sm text-zinc-600 max-w-xl leading-relaxed">
                      {dept.tagline}
                    </p>
                  </div>
                </div>

                <div className="flex items-center justify-between md:justify-end gap-5 pl-9 sm:pl-12 md:pl-0 shrink-0">
                  <div className="hidden sm:block w-24 h-16 rounded-xl overflow-hidden border border-black/10 bg-zinc-100 shrink-0">
                    <img
                      src={dept.coverImage}
                      alt={dept.id}
                      loading="lazy"
                      className="w-full h-full object-cover transition-transform duration-500 group-hover:scale-110"
                    />
                  </div>
                  <div className="text-left md:text-right">
                    <div className="font-mono text-xs font-bold text-[#09090B] tabular-nums">
                      {dept.count} SPARES
                    </div>
                    <div className="font-mono text-[11px] text-zinc-500">Photo + 2D Spec</div>
                  </div>
                  <span className="inline-flex items-center justify-center w-10 h-10 rounded-full border border-black/15 text-[#09090B] group-hover:bg-[#09090B] group-hover:text-[#B8F34A] transition-colors shrink-0">
                    <ArrowUpRight className="w-4 h-4" />
                  </span>
                </div>
              </button>
            ))}
          </div>
        </Container>
      </section>

      {/* ==================== 5. DARK ROUNDED-TOP SHEET: STICKY CAPABILITY STACK + LIVE SPARES + 36-DISTRICT MAP ==================== */}
      <div className="relative z-20 -mt-10 sm:-mt-12 md:-mt-14 bg-[#0C0C0C] text-[#F4F4F2] rounded-t-[36px] sm:rounded-t-[48px] md:rounded-t-[60px] pt-16 sm:pt-20 pb-20 space-y-20 sm:space-y-28">
        {/* 5A. Sticky-Stacking Capability Cards */}
        <section>
          <Container size="wide" className="space-y-10">
            <FadeIn y={20} className="space-y-3 max-w-2xl">
              <div className="font-mono text-xs uppercase tracking-[0.2em] text-[#B8F34A]">
                02 / PLATFORM ARCHITECTURE
              </div>
              <h2 className="font-kinetic font-black uppercase tracking-tight leading-[0.94] indiq-hero-heading text-4xl sm:text-5xl lg:text-6xl">
                ENGINEERED FOR FAST RECOVERY.
              </h2>
            </FadeIn>

            <div className="relative">
              {CAPABILITY_STACK_CARDS.map((card, idx) => (
                <StickyCapabilityCard
                  key={card.index}
                  card={card}
                  index={idx}
                  total={CAPABILITY_STACK_CARDS.length}
                  onNavigate={onNavigate}
                />
              ))}
            </div>
          </Container>
        </section>

        {/* 5B. Ready-to-Pickup Spares Grid (Studio Photo + 2D Blueprint Toggle + Cart + Quote) */}
        <section className="border-t border-white/10 pt-16 sm:pt-20">
          <Container size="wide" className="space-y-10">
            <FadeIn y={20} className="flex flex-col lg:flex-row lg:items-end justify-between gap-6">
              <div className="space-y-3 max-w-2xl">
                <div className="font-mono text-xs uppercase tracking-[0.2em] text-[#B8F34A]">
                  03 /{' '}
                  {isStatewideDefault
                    ? 'ALL 36 MAHARASHTRA DISTRICTS'
                    : `NEAR ${locationLabel.toUpperCase()} · ${radiusKm} KM`}
                </div>
                <h2 className="font-kinetic font-black uppercase tracking-tight leading-[0.95] indiq-hero-heading text-3xl sm:text-5xl">
                  READY-TO-PICKUP SPARES.
                </h2>
                <p className="text-sm sm:text-base text-[#A8B2BC] leading-relaxed">
                  Toggle any card between its studio photograph and exact orthographic 2D dimension
                  drawing before dispatching a runner.
                </p>
              </div>
              <OutlinePillButton
                label="Search All Spares"
                onClick={() => onNavigate('discover')}
                tone="dark"
              />
            </FadeIn>

            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
              {featuredNearbyParts.map(({ part, nearest, inRadiusCount }) => {
                const deptMeta = PLANT_DEPARTMENT_META.find((d) => d.id === part.department);
                return (
                  <article
                    key={part.id}
                    className="rounded-2xl bg-[#14161A] border border-white/12 hover:border-[#B8F34A]/50 transition-colors overflow-hidden flex flex-col justify-between"
                  >
                    <div>
                      <PartVisual part={part} className="w-full h-48" allowToggle />
                      <div className="p-5 space-y-2.5">
                        <div className="flex items-center justify-between gap-2 text-[11px] font-mono text-[#98A2AD]">
                          <span className="truncate">{deptMeta?.shortLabel ?? part.category}</span>
                          <span className="shrink-0">{part.sku}</span>
                        </div>
                        <h3 className="font-display text-base font-bold text-[#F4F4F2] leading-snug">
                          {part.name}
                        </h3>
                        <p className="text-xs font-mono text-[#A8B2BC] line-clamp-1">
                          {part.dimensionsSummary}
                        </p>

                        {nearest ? (
                          <div className="pt-2 flex items-center justify-between gap-2 text-xs">
                            <div className="min-w-0">
                              <div className="font-medium text-[#F4F4F2] truncate">
                                {nearest.sup.industrialAreaName}
                              </div>
                              <div className="font-mono text-[11px] text-[#B8F34A] flex items-center gap-1 tabular-nums">
                                <Clock className="w-3 h-3 shrink-0" />
                                <span>
                                  {isStatewideDefault
                                    ? `${nearest.sup.district} · Ready stock`
                                    : `~${nearest.km} km · ~${nearest.etaMins} min pickup`}
                                </span>
                              </div>
                            </div>
                            <div className="text-right shrink-0">
                              <div className="font-mono text-sm font-bold text-[#F4F4F2] tabular-nums">
                                ₹{nearest.inv.unitPriceInr.toLocaleString('en-IN')}
                              </div>
                              <div className="font-mono text-[10px] text-[#98A2AD] tabular-nums">
                                {isStatewideDefault
                                  ? `${nearest.inv.quantity} ready`
                                  : inRadiusCount > 0
                                    ? `${inRadiusCount} within ${radiusKm} km`
                                    : `${nearest.inv.quantity} ready`}
                              </div>
                            </div>
                          </div>
                        ) : (
                          <div className="pt-2 text-xs text-[#98A2AD]">
                            Available on request · Send quick RFQ
                          </div>
                        )}
                      </div>
                    </div>

                    <div className="px-5 py-3.5 border-t border-white/10 flex items-center justify-between gap-2">
                      <button
                        type="button"
                        onClick={() => onInspectPart(part)}
                        className="text-xs font-semibold text-[#B8F34A] hover:underline cursor-pointer"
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
                          className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-md border border-[#B8F34A]/40 bg-[#B8F34A]/15 text-[#B8F34A] text-xs font-semibold hover:bg-[#B8F34A]/25 transition cursor-pointer whitespace-nowrap"
                          aria-label={`Add ${part.name} to procurement cart`}
                        >
                          <ShoppingCart className="w-3.5 h-3.5" />
                          Cart
                        </button>
                        <button
                          type="button"
                          onClick={() => onOpenRfq(part)}
                          className="px-3 py-1.5 rounded-md bg-[#B8F34A] text-[#09090B] text-xs font-semibold hover:brightness-95 transition cursor-pointer whitespace-nowrap"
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

        {/* 5C. Live Interactive 36-District Stockist & Factory Map */}
        <section className="border-t border-white/10 pt-16 sm:pt-20">
          <Container size="wide" className="space-y-8">
            <FadeIn y={20} className="flex flex-col lg:flex-row lg:items-end justify-between gap-6">
              <div className="space-y-3 max-w-2xl">
                <div className="font-mono text-xs uppercase tracking-[0.2em] text-[#B8F34A]">
                  04 / LIVE INDUSTRIAL COVERAGE
                </div>
                <h2 className="font-kinetic font-black uppercase tracking-tight leading-[0.95] indiq-hero-heading text-3xl sm:text-5xl">
                  ALL 36 DISTRICTS ON ONE MAP.
                </h2>
                <p className="text-sm sm:text-base text-[#A8B2BC] leading-relaxed">
                  Your GPS location and active search radius highlight automatically. Filter by any
                  Maharashtra district or spare-part category with equal regional visibility.
                </p>
              </div>
              <OutlinePillButton
                label="Open Nearby Directory"
                onClick={() => onNavigate('suppliers')}
                tone="dark"
              />
            </FadeIn>

            <div className="rounded-2xl bg-[#14161A] border border-white/12 overflow-hidden">
              <div className="px-4 py-3.5 border-b border-white/10 bg-[#101216] flex flex-wrap items-center justify-between gap-3 text-xs">
                <div className="flex flex-wrap items-center gap-2.5">
                  <span className="inline-flex items-center gap-1.5 font-mono text-[11px] text-[#98A2AD]">
                    <SlidersHorizontal className="w-3.5 h-3.5" />
                    FILTER MAP
                  </span>
                  <select
                    aria-label="Filter map by district"
                    value={mapDistrict}
                    onChange={(e) => setMapDistrict(e.target.value)}
                    className="px-2.5 py-1.5 rounded-md bg-[#181B20] border border-white/15 text-xs text-[#F4F4F2]"
                  >
                    <option value="All">All 36 Districts</option>
                    {MAHARASHTRA_DISTRICTS.map((d) => (
                      <option key={d} value={d}>
                        {d}
                      </option>
                    ))}
                  </select>

                  <select
                    aria-label="Filter map by spare part category"
                    value={mapCategory}
                    onChange={(e) => setMapCategory(e.target.value)}
                    className="px-2.5 py-1.5 rounded-md bg-[#181B20] border border-white/15 text-xs text-[#F4F4F2]"
                  >
                    <option value="All">All Spare Categories</option>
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
                      className="font-mono text-[11px] text-[#B8F34A] hover:underline cursor-pointer"
                    >
                      Reset
                    </button>
                  )}
                </div>

                <div className="font-mono text-[11px] text-[#A8B2BC] tabular-nums">
                  {isStatewideDefault
                    ? `${filteredMapSuppliers.length} stockists across 36 districts`
                    : `${nearbySuppliers.length} within ${radiusKm} km · ${filteredMapSuppliers.length} shown`}
                </div>
              </div>

              <div className="p-3 sm:p-4">
                <SupplierMap
                  suppliers={filteredMapSuppliers}
                  selectedDistrict={mapDistrict}
                  darkMode
                  onSelectDistrict={(d) => setMapDistrict(d)}
                  onSelectSupplier={() => onNavigate('suppliers')}
                  heightClass="h-[380px] sm:h-[460px]"
                />
              </div>
            </div>
          </Container>
        </section>

        {/* 5D. INDIQ Network & Self-Service Organization Onboarding */}
        <section className="border-t border-white/10 pt-16 sm:pt-20">
          <Container size="wide">
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
              <div className="p-7 sm:p-8 rounded-2xl bg-[#14161A] border border-white/12 flex flex-col justify-between gap-6">
                <div className="space-y-3">
                  <div className="inline-flex items-center gap-2 font-mono text-[11px] uppercase tracking-wider text-[#B8F34A]">
                    <Users className="w-3.5 h-3.5" />
                    <span>INDIQ Industrial Network</span>
                  </div>
                  <h3 className="font-kinetic font-extrabold uppercase tracking-tight text-2xl sm:text-3xl text-[#F4F4F2]">
                    Industry-only feed for urgent sourcing &amp; surplus stock.
                  </h3>
                  <p className="text-sm text-[#A8B2BC] leading-relaxed">
                    Connect directly with plant maintenance leads, storekeepers, and verified MIDC
                    suppliers across all 36 Maharashtra districts. Post line-down requests, list
                    surplus spares, and exchange private quotes.
                  </p>
                </div>
                <div className="flex flex-wrap items-center gap-3">
                  <Button variant="signal" size="md" onClick={() => onNavigate('network')}>
                    Open INDIQ Network
                    <ArrowRight className="w-4 h-4" />
                  </Button>
                  <Button variant="dark-outline" size="md" onClick={() => onNavigate('pilot')}>
                    <Zap className="w-4 h-4" />
                    Emergency Pickup Hub
                  </Button>
                </div>
              </div>

              <div className="p-7 sm:p-8 rounded-2xl bg-[#14161A] border border-white/12 flex flex-col justify-between gap-6">
                <div className="space-y-3">
                  <div className="inline-flex items-center gap-2 font-mono text-[11px] text-[#B8F34A] uppercase tracking-wider">
                    <ShieldCheck className="w-3.5 h-3.5" />
                    <span>Self-Service Organization Onboarding</span>
                  </div>
                  <h3 className="font-kinetic font-extrabold uppercase tracking-tight text-2xl sm:text-3xl text-[#F4F4F2]">
                    Register or claim your factory, dealer, or repair bay profile.
                  </h3>
                  <p className="text-sm text-[#A8B2BC] leading-relaxed">
                    Publish your plant locations, machine capabilities, certifications, and surplus
                    spares. Every new organization enters structured admin verification.
                  </p>
                </div>
                <div className="flex flex-wrap items-center gap-3">
                  <Button variant="signal" size="md" onClick={() => onNavigate('register-org')}>
                    <Factory className="w-4 h-4" />
                    Register Organization
                    <ArrowRight className="w-4 h-4" />
                  </Button>
                  <Button variant="dark-outline" size="md" onClick={() => onNavigate('parser')}>
                    <FileSearch className="w-4 h-4" />
                    Parse Spec / Stock Note
                  </Button>
                </div>
              </div>
            </div>
          </Container>
        </section>
      </div>

      {/* ==================== 6. ANIMATIC FOOTER (NIETZSCHE-INSPIRED) ==================== */}
      <AnimaticFooter
        onNavigate={onNavigate}
        onSelectDepartment={handleJumpDepartment}
        onOpenDistrict={onOpenDistrict}
        onOpenUrgent={() => onNavigate('alerts')}
        verifiedCompanyCount={397}
        districtCount={36}
        catalogCount={catalogParts.length}
      />
    </div>
  );
}
