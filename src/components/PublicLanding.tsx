import { useMemo, useState } from 'react';
import {
  ArrowRight,
  ArrowUpRight,
  Clock,
  Compass,
  Factory,
  FileSearch,
  MapPin,
  Ruler,
  SlidersHorizontal,
  Zap,
} from 'lucide-react';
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
import { LocationRadiusBar } from './LocationRadiusBar';
import { PartVisual } from './PartVisual';
import { SupplierMap } from './SupplierMap';
import { type IndustrialModelKind } from './three/industrialModels';
import { Industrial3DViewport } from './three/Industrial3DViewport';
import {
  Button,
  Container,
  MotionReveal,
  SearchField,
  SectionHeading,
  SpotlightCard,
} from './ui/IndiqPrimitives';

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

const DEPARTMENT_COVER_IMAGE: Record<PlantDepartment, PartImageKey> = {
  'Ash Handling Plant': 'ash_dome_valve',
  'Process Valves & Piping': 'process_valve',
  'Rotating Equipment': 'bearing',
  'Electrical, Hydraulics & Pneumatics': 'pneumatic_sensor',
  'Material Handling': 'conveyor_idler',
  'Boiler, Steam & Utility': 'boiler_pulse_valve',
};

const RECOVERY_STEPS = [
  {
    step: '01',
    title: 'Auto-Detect Location & Radius',
    detail:
      'Start from your plant GPS or enter your MIDC / PIN code. Drag the 5–100 km slider to see ready stock sitting at nearby factories, dealers, and repair workshops.',
    icon: MapPin,
  },
  {
    step: '02',
    title: 'Verify Photo & 2D Blueprint',
    detail:
      'Toggle between studio product photos and exact 2D engineering dimension drawings to verify bore, flange PCD, pressure rating, and elastomer seal before dispatching a vehicle.',
    icon: Ruler,
  },
  {
    step: '03',
    title: 'Lock for 45-Min Pickup',
    detail:
      'Reserve the part at the counter with a Gate-Pass OTP or send an instant quote request. Restart your line in under an hour instead of waiting days for outstation couriers.',
    icon: Zap,
  },
];

export function PublicLanding({
  onSearch,
  onSelectDepartment,
  onNavigate,
  onOpenCommandPalette,
  onInspectPart,
  onOpenRfq,
}: PublicLandingProps) {
  const { catalogParts, suppliers, inventory, darkMode } = useIndiq();
  const { label: locationLabel, radiusKm, distanceFromUserKm, estimatePickupMinutes } =
    useUserLocation();

  const [query, setQuery] = useState('');
  const [heroModel, setHeroModel] = useState<IndustrialModelKind>('deep-groove-ball-bearing');
  const [mapDistrict, setMapDistrict] = useState<string>('All');
  const [mapCategory, setMapCategory] = useState<string>('All');

  const nearbySuppliers = useMemo(() => {
    return suppliers
      .map((s) => ({
        supplier: s,
        km: Number(distanceFromUserKm(s.lat, s.lng).toFixed(1)),
      }))
      .filter((x) => x.km <= radiusKm)
      .sort((a, b) => a.km - b.km);
  }, [suppliers, distanceFromUserKm, radiusKm]);

  const filteredMapSuppliers = useMemo(() => {
    return suppliers.filter((s) => {
      if (mapDistrict !== 'All' && s.district !== mapDistrict) return false;
      if (mapCategory !== 'All' && !s.categoriesSupplied.includes(mapCategory as typeof s.categoriesSupplied[number])) {
        return false;
      }
      return true;
    });
  }, [suppliers, mapDistrict, mapCategory]);

  // Count parts per plant department & pick a representative part for blueprint fallback
  const departmentCards = useMemo(() => {
    return PLANT_DEPARTMENT_META.map((meta) => {
      const deptParts = catalogParts.filter((p) => p.department === meta.id);
      const samplePart = deptParts[0];
      return {
        ...meta,
        count: deptParts.length,
        coverImage: DEPARTMENT_COVER_IMAGE[meta.id],
        samplePart,
      };
    });
  }, [catalogParts]);

  // Featured parts across departments, ranked with nearest supplier from user GPS
  const featuredNearbyParts = useMemo(() => {
    const supplierById = new Map(suppliers.map((s) => [s.id, s]));
    const picks: CatalogPart[] = [];
    const seen = new Set<string>();

    // Pick 1 flagship part from each of the 6 plant departments so every department shines on landing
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

  return (
    <div className="bg-[#F4F4F2] dark:bg-[#09090B] text-[#09090B] dark:text-[#F4F4F2]">
      {/* ==================== HERO: BUSINESS-FIRST NEARBY SPARE FINDER ==================== */}
      <section className="relative border-b border-[#09090B]/10 dark:border-[#F4F4F2]/10 overflow-hidden">
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 indiq-draft-grid [mask-image:radial-gradient(ellipse_75%_65%_at_50%_10%,black_25%,transparent_100%)]"
        />

        <Container size="wide" className="relative py-10 sm:py-14 lg:py-16">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-12 items-center">
            {/* Left 7 columns: Clear Business Value, Live GPS Radius Bar, Technical Search */}
            <div className="lg:col-span-7 space-y-6">
              <div className="space-y-3.5">
                <div className="inline-flex items-center gap-2 font-mono text-[11px] uppercase tracking-[0.14em] text-zinc-600 dark:text-[#B8F34A]">
                  <MapPin className="w-3.5 h-3.5" />
                  <span>
                    {nearbySuppliers.length} local stockists within {radiusKm} km of {locationLabel}
                  </span>
                </div>

                <h1
                  className="font-editorial font-medium tracking-[-0.025em] leading-[1.06] text-[#09090B] dark:text-[#F4F4F2]"
                  style={{ fontSize: 'clamp(2.2rem, 4.1vw, 3.65rem)' }}
                >
                  Find the exact spare part nearby—before downtime costs another hour.
                </h1>

                <p className="text-base text-zinc-600 dark:text-[#A1A1AA] leading-relaxed max-w-xl">
                  Locate ready-to-pickup ash handling spares, process valves, bearings, hydraulic kits,
                  conveyor parts, and boiler spares from nearby factories, dealers, and repair shops.
                </p>
              </div>

              {/* Search Bar + Quick Plant Spares */}
              <div className="space-y-2.5">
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
                  <span className="font-mono text-[11px] text-zinc-500 dark:text-[#A1A1AA] mr-1">
                    POPULAR:
                  </span>
                  {EXAMPLE_QUERIES.map((q) => (
                    <button
                      key={q}
                      type="button"
                      onClick={() => onSearch(q)}
                      className="px-2.5 py-1 rounded border border-[#09090B]/12 dark:border-[#F4F4F2]/12 bg-white/90 dark:bg-[#111317] hover:border-[#09090B]/40 dark:hover:border-[#B8F34A]/60 text-[11px] font-mono text-zinc-700 dark:text-[#A1A1AA] hover:text-[#09090B] dark:hover:text-[#F4F4F2] transition-colors cursor-pointer"
                    >
                      {q}
                    </button>
                  ))}
                </div>
              </div>

              {/* Live GPS & 5–100 km Radius Controls */}
              <LocationRadiusBar
                compact
                nearbyCount={nearbySuppliers.length}
                nearbyLabel="stockists in range"
              />

              {/* Primary & Secondary CTAs */}
              <div className="flex flex-wrap items-center gap-3 pt-1">
                <Button
                  variant="signal"
                  size="lg"
                  magnetic
                  onClick={() => onNavigate('discover')}
                >
                  Browse All Nearby Spares
                  <ArrowRight className="w-4 h-4" />
                </Button>
                <Button variant="secondary" size="lg" onClick={() => onNavigate('pilot')}>
                  <Zap className="w-4 h-4" />
                  Emergency Pickup Hub
                </Button>
                <Button variant="ghost" size="lg" onClick={() => onNavigate('parser')}>
                  <FileSearch className="w-4 h-4" />
                  Upload Spec / Note
                </Button>
              </div>
            </div>

            {/* Right 5 columns: Interactive 3D Component Inspection */}
            <div className="lg:col-span-5">
              <Industrial3DViewport
                model={heroModel}
                onChangeModel={setHeroModel}
                allowModelSwitch
                darkMode={darkMode}
                heightClass="h-[360px] sm:h-[430px] lg:h-[470px]"
              />
            </div>
          </div>
        </Container>
      </section>

      {/* ==================== SECTION 01: BROWSE BY PLANT DEPARTMENT (6 DEPARTMENTS) ==================== */}
      <section className="border-b border-[#09090B]/10 dark:border-[#F4F4F2]/10 py-14 lg:py-20">
        <Container size="wide" className="space-y-8">
          <MotionReveal>
            <SectionHeading
              index="01"
              eyebrow="Plant Departments"
              title="Every critical plant department—with studio photos & 2D blueprints."
              description="Jump straight into your maintenance department to filter parts by dimension, pressure class, elastomer seal, and pickup distance."
              action={
                <Button variant="secondary" onClick={() => onNavigate('discover')}>
                  View Full Catalog ({catalogParts.length})
                  <ArrowUpRight className="w-4 h-4" />
                </Button>
              }
            />
          </MotionReveal>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5">
            {departmentCards.map((dept, idx) => (
              <MotionReveal key={dept.id} delay={idx * 0.03}>
                <article
                  onClick={() => handleJumpDepartment(dept.id)}
                  className="group rounded-xl bg-white dark:bg-[#111317] border border-[#09090B]/12 dark:border-[#F4F4F2]/12 hover:border-[#09090B] dark:hover:border-[#B8F34A] overflow-hidden transition-colors cursor-pointer h-full flex flex-col"
                >
                  <div className="relative">
                    {dept.samplePart ? (
                      <PartVisual
                        part={{ ...dept.samplePart, imageKey: dept.coverImage }}
                        className="w-full h-44"
                        allowToggle={false}
                      />
                    ) : null}
                  </div>
                  <div className="p-5 flex-1 flex flex-col justify-between gap-4">
                    <div className="space-y-1.5">
                      <div className="flex items-center justify-between gap-2">
                        <h3 className="font-display text-lg font-bold text-[#09090B] dark:text-[#F4F4F2] group-hover:text-[#09090B] dark:group-hover:text-[#B8F34A] transition-colors">
                          {dept.id}
                        </h3>
                        <ArrowUpRight className="w-4 h-4 text-zinc-400 group-hover:text-[#09090B] dark:group-hover:text-[#B8F34A] shrink-0 transition-colors" />
                      </div>
                      <p className="text-xs text-zinc-600 dark:text-[#A1A1AA] leading-relaxed">
                        {dept.tagline}
                      </p>
                    </div>
                    <div className="pt-3 border-t border-[#09090B]/[0.07] dark:border-[#F4F4F2]/[0.08] flex items-center justify-between text-xs font-mono">
                      <span className="text-zinc-500 dark:text-[#A1A1AA] tabular-nums">
                        {dept.count} spare parts ready
                      </span>
                      <span className="font-semibold text-[#09090B] dark:text-[#B8F34A]">
                        Explore →
                      </span>
                    </div>
                  </div>
                </article>
              </MotionReveal>
            ))}
          </div>
        </Container>
      </section>

      {/* ==================== SECTION 02: READY-TO-PICKUP SPARES NEAR YOU ==================== */}
      <section className="border-b border-[#09090B]/10 dark:border-[#F4F4F2]/10 bg-white/60 dark:bg-[#0D0D10] py-14 lg:py-20">
        <Container size="wide" className="space-y-8">
          <MotionReveal>
            <SectionHeading
              index="02"
              eyebrow={`Near ${locationLabel} · ${radiusKm} km Radius`}
              title="Inspect photos and 2D dimension drawings before you dispatch a runner."
              description="Every card lets your maintenance engineer toggle between the studio photo and exact orthographic 2D blueprint dimensions."
              action={
                <Button variant="primary" onClick={() => onNavigate('discover')}>
                  Search All Spares
                  <ArrowRight className="w-4 h-4" />
                </Button>
              }
            />
          </MotionReveal>

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
            {featuredNearbyParts.map(({ part, nearest, inRadiusCount }) => {
              const deptMeta = PLANT_DEPARTMENT_META.find((d) => d.id === part.department);
              return (
                <article
                  key={part.id}
                  className="rounded-xl bg-white dark:bg-[#111317] border border-[#09090B]/12 dark:border-[#F4F4F2]/12 overflow-hidden flex flex-col justify-between"
                >
                  <div>
                    <PartVisual part={part} className="w-full h-48" allowToggle />
                    <div className="p-5 space-y-2.5">
                      <div className="flex items-center justify-between gap-2 text-[11px] font-mono text-zinc-500 dark:text-[#A1A1AA]">
                        <span className="truncate">{deptMeta?.shortLabel ?? part.category}</span>
                        <span className="shrink-0">{part.sku}</span>
                      </div>
                      <h3 className="font-display text-base font-bold text-[#09090B] dark:text-[#F4F4F2] leading-snug">
                        {part.name}
                      </h3>
                      <p className="text-xs font-mono text-zinc-600 dark:text-[#A1A1AA] line-clamp-1">
                        {part.dimensionsSummary}
                      </p>

                      {nearest ? (
                        <div className="pt-2 flex items-center justify-between gap-2 text-xs">
                          <div className="min-w-0">
                            <div className="font-medium text-[#09090B] dark:text-[#F4F4F2] truncate">
                              {nearest.sup.industrialAreaName}
                            </div>
                            <div className="font-mono text-[11px] text-emerald-700 dark:text-[#B8F34A] flex items-center gap-1 tabular-nums">
                              <Clock className="w-3 h-3 shrink-0" />
                              <span>
                                ~{nearest.km} km · ~{nearest.etaMins} min pickup
                              </span>
                            </div>
                          </div>
                          <div className="text-right shrink-0">
                            <div className="font-mono text-sm font-bold text-[#09090B] dark:text-[#F4F4F2] tabular-nums">
                              ₹{nearest.inv.unitPriceInr.toLocaleString('en-IN')}
                            </div>
                            <div className="font-mono text-[10px] text-zinc-500 tabular-nums">
                              {inRadiusCount > 0
                                ? `${inRadiusCount} within ${radiusKm} km`
                                : `${nearest.inv.quantity} ready`}
                            </div>
                          </div>
                        </div>
                      ) : (
                        <div className="pt-2 text-xs text-zinc-500">
                          Available on request · Send quick RFQ
                        </div>
                      )}
                    </div>
                  </div>

                  <div className="px-5 py-3 border-t border-[#09090B]/[0.08] dark:border-[#F4F4F2]/[0.08] flex items-center justify-between gap-2">
                    <button
                      type="button"
                      onClick={() => onInspectPart(part)}
                      className="text-xs font-semibold text-[#09090B] dark:text-[#B8F34A] hover:underline cursor-pointer"
                    >
                      Specs, 2D &amp; 3D →
                    </button>
                    <button
                      type="button"
                      onClick={() => onOpenRfq(part)}
                      className="px-3 py-1.5 rounded-md bg-[#09090B] dark:bg-[#B8F34A] text-[#F4F4F2] dark:text-[#09090B] text-xs font-semibold hover:opacity-90 transition cursor-pointer whitespace-nowrap"
                    >
                      Request Quote
                    </button>
                  </div>
                </article>
              );
            })}
          </div>
        </Container>
      </section>

      {/* ==================== SECTION 03: LIVE NEARBY STOCKIST & FACTORY MAP ==================== */}
      <section className="border-b border-[#09090B]/10 dark:border-[#F4F4F2]/10 py-14 lg:py-20">
        <Container size="wide" className="space-y-6">
          <MotionReveal>
            <SectionHeading
              index="03"
              eyebrow="Live Industrial Coverage"
              title="See every nearby factory store, local dealer, and repair bay on the map."
              description="Your live GPS pin and active search radius are highlighted automatically. Zoom to your area or switch to any Maharashtra MIDC corridor."
              action={
                <Button variant="secondary" onClick={() => onNavigate('suppliers')}>
                  <Compass className="w-4 h-4" />
                  Open Full Nearby Directory
                </Button>
              }
            />
          </MotionReveal>

          <div className="rounded-xl bg-white dark:bg-[#111317] border border-[#09090B]/12 dark:border-[#F4F4F2]/12 overflow-hidden">
            <div className="px-4 py-3 border-b border-[#09090B]/10 dark:border-[#F4F4F2]/10 bg-[#F4F4F2]/50 dark:bg-[#141418] flex flex-wrap items-center justify-between gap-3 text-xs">
              <div className="flex flex-wrap items-center gap-2.5">
                <span className="inline-flex items-center gap-1.5 font-mono text-[11px] text-zinc-500 dark:text-[#A1A1AA]">
                  <SlidersHorizontal className="w-3.5 h-3.5" />
                  FILTER MAP
                </span>
                <select
                  aria-label="Filter map by district"
                  value={mapDistrict}
                  onChange={(e) => setMapDistrict(e.target.value)}
                  className="px-2.5 py-1.5 rounded-md bg-white dark:bg-[#18181B] border border-[#09090B]/15 dark:border-[#F4F4F2]/15 text-xs text-[#09090B] dark:text-[#F4F4F2]"
                >
                  <option value="All">All Industrial Areas</option>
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
                  className="px-2.5 py-1.5 rounded-md bg-white dark:bg-[#18181B] border border-[#09090B]/15 dark:border-[#F4F4F2]/15 text-xs text-[#09090B] dark:text-[#F4F4F2]"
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
                    className="font-mono text-[11px] text-zinc-500 hover:text-[#09090B] dark:hover:text-[#B8F34A] underline cursor-pointer"
                  >
                    Reset
                  </button>
                )}
              </div>

              <div className="font-mono text-[11px] text-zinc-600 dark:text-[#A1A1AA] tabular-nums">
                {nearbySuppliers.length} within {radiusKm} km · {filteredMapSuppliers.length} shown on map
              </div>
            </div>

            <div className="p-3 sm:p-4">
              <SupplierMap
                suppliers={filteredMapSuppliers}
                selectedDistrict={mapDistrict}
                darkMode={darkMode}
                onSelectDistrict={(d) => setMapDistrict(d)}
                onSelectSupplier={() => onNavigate('suppliers')}
                heightClass="h-[380px] sm:h-[450px]"
              />
            </div>
          </div>
        </Container>
      </section>

      {/* ==================== SECTION 04: 3-STEP RECOVERY FLOW & CTA ==================== */}
      <section className="py-14 lg:py-20 bg-white/60 dark:bg-[#0D0D10]">
        <Container size="wide" className="space-y-10">
          <MotionReveal>
            <SectionHeading
              index="04"
              eyebrow="Fast Line-Down Recovery"
              title="From breakdown to counter pickup in three straightforward steps."
              description="Built for plant maintenance teams, storekeepers, and local dealers—works even when stock starts on paper registers or WhatsApp lists."
            />
          </MotionReveal>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
            {RECOVERY_STEPS.map((item, idx) => {
              const Icon = item.icon;
              return (
                <MotionReveal key={item.step} delay={idx * 0.04}>
                  <SpotlightCard withCornerMarks className="p-6 h-full space-y-3">
                    <div className="flex items-center justify-between">
                      <span className="font-mono text-xs font-semibold text-zinc-500 dark:text-[#B8F34A]">
                        STEP {item.step}
                      </span>
                      <Icon className="w-4 h-4 text-zinc-400 dark:text-[#A1A1AA]" />
                    </div>
                    <h3 className="font-editorial text-xl font-medium text-[#09090B] dark:text-[#F4F4F2]">
                      {item.title}
                    </h3>
                    <p className="text-sm text-zinc-600 dark:text-[#A1A1AA] leading-relaxed">
                      {item.detail}
                    </p>
                  </SpotlightCard>
                </MotionReveal>
              );
            })}
          </div>

          <div className="p-6 sm:p-8 rounded-xl bg-[#09090B] dark:bg-[#111317] border border-[#09090B] dark:border-[#F4F4F2]/12 text-[#F4F4F2] flex flex-col lg:flex-row lg:items-center justify-between gap-6">
            <div className="space-y-1.5 max-w-2xl">
              <div className="inline-flex items-center gap-2 font-mono text-[11px] text-[#B8F34A] uppercase tracking-wider">
                <Factory className="w-3.5 h-3.5" />
                <span>Factories · Dealers · Repair Workshops</span>
              </div>
              <h2 className="font-editorial text-2xl sm:text-3xl font-medium tracking-tight">
                Have unused spares sitting in your store room?
              </h2>
              <p className="text-sm text-zinc-400">
                Upload a quick CSV, spreadsheet, or photo of your stock register to help nearby plants
                restart stopped lines and turn dead stock into immediate revenue.
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-3 shrink-0">
              <Button variant="signal" size="lg" onClick={() => onNavigate('pilot')}>
                Upload Stock List
                <ArrowRight className="w-4 h-4" />
              </Button>
              <Button
                variant="secondary"
                size="lg"
                onClick={() => onNavigate('discover')}
                className="bg-transparent border-zinc-700 text-[#F4F4F2] hover:border-[#B8F34A]"
              >
                Search Spares Now
              </Button>
            </div>
          </div>
        </Container>
      </section>

      {/* Clean Minimal Business Footer */}
      <footer className="border-t border-[#09090B]/10 dark:border-[#F4F4F2]/10 py-8">
        <Container
          size="wide"
          className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 text-xs text-zinc-500 dark:text-[#A1A1AA]"
        >
          <div className="flex items-center gap-2.5">
            <span className="font-display font-bold text-[#09090B] dark:text-[#F4F4F2]">INDIQ</span>
            <span>·</span>
            <span>Nearby Industrial Spare Parts &amp; Rapid Line-Down Recovery</span>
          </div>
          <div className="flex flex-wrap items-center gap-4">
            <button
              type="button"
              onClick={() => onNavigate('discover')}
              className="hover:text-[#09090B] dark:hover:text-[#F4F4F2] cursor-pointer"
            >
              Find Spares
            </button>
            <button
              type="button"
              onClick={() => onNavigate('pilot')}
              className="hover:text-[#09090B] dark:hover:text-[#F4F4F2] cursor-pointer"
            >
              Nearby Hub
            </button>
            <button
              type="button"
              onClick={() => onNavigate('suppliers')}
              className="hover:text-[#09090B] dark:hover:text-[#F4F4F2] cursor-pointer"
            >
              Nearby Map
            </button>
            <button
              type="button"
              onClick={() => onNavigate('alerts')}
              className="hover:text-[#09090B] dark:hover:text-[#F4F4F2] cursor-pointer"
            >
              Urgent Alerts
            </button>
          </div>
        </Container>
      </footer>
    </div>
  );
}
