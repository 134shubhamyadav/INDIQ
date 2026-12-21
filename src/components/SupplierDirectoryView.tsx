import { useMemo, useState } from 'react';
import {
  ArrowDownUp,
  Award,
  Building2,
  Clock,
  Compass,
  Factory,
  LayoutGrid,
  ListOrdered,
  MapPin,
  Phone,
  Search,
  ShieldCheck,
  Star,
  Wrench,
  X,
} from 'lucide-react';
import { useIndiq } from '../context/IndiqContext';
import { useUserLocation } from '../context/LocationContext';
import {
  haversineDistanceKm,
  MAHARASHTRA_DISTRICTS,
  MAHARASHTRA_INDUSTRIAL_AREAS,
} from '../data/maharashtraAreas';
import { computeFreshnessLabel } from '../lib/matchingEngine';
import {
  ALL_PART_CATEGORIES,
  INVENTORY_STATUS_LABELS,
  type CatalogPart,
  type PartCategory,
  type SupplierProfile,
} from '../types/indiq';
import { LocationRadiusBar } from './LocationRadiusBar';
import { SupplierMap } from './SupplierMap';

interface SupplierDirectoryViewProps {
  onOpenRfq: (part: CatalogPart) => void;
}

type SortMode = 'distance' | 'south_to_north' | 'fastest_reply' | 'highest_rating';
type ViewMode = 'flat' | 'grouped';

const DISTRICT_ORDER_INDEX = new Map(MAHARASHTRA_DISTRICTS.map((d, i) => [d, i]));

export function SupplierDirectoryView({ onOpenRfq }: SupplierDirectoryViewProps) {
  const { suppliers, inventory, catalogParts, darkMode } = useIndiq();
  const {
    label: locationLabel,
    district: userDistrict,
    source: locationSource,
    radiusKm,
    distanceFromUserKm,
    estimatePickupMinutes,
  } = useUserLocation();
  const isStatewideDefault = locationSource === 'default' && userDistrict === 'All';

  const [searchTerm, setSearchTerm] = useState('');
  const [district, setDistrict] = useState('All');
  const [category, setCategory] = useState<PartCategory | 'All'>('All');
  const [withinRadiusOnly, setWithinRadiusOnly] = useState(false);
  const [surplusOnly, setSurplusOnly] = useState(false);
  const [isoOnly, setIsoOnly] = useState(false);
  const [directContactOnly, setDirectContactOnly] = useState(false);
  const [verifiedOnly, setVerifiedOnly] = useState(false);
  const [entityFilter, setEntityFilter] = useState<'all' | SupplierProfile['entityType']>('all');
  const [originAreaId, setOriginAreaId] = useState<string>('');
  const [sortMode, setSortMode] = useState<SortMode>(() =>
    isStatewideDefault ? 'south_to_north' : 'distance'
  );
  const [viewMode, setViewMode] = useState<ViewMode>('flat');
  const [selectedSupplier, setSelectedSupplier] = useState<SupplierProfile | null>(null);

  const originArea = useMemo(
    () => MAHARASHTRA_INDUSTRIAL_AREAS.find((a) => a.id === originAreaId) ?? null,
    [originAreaId]
  );

  const stockCountBySupplier = useMemo(() => {
    const map = new Map<string, number>();
    for (const inv of inventory) {
      map.set(inv.supplierId, (map.get(inv.supplierId) ?? 0) + 1);
    }
    return map;
  }, [inventory]);

  const districtCounts = useMemo(() => {
    const counts = new Map<string, number>();
    for (const s of suppliers) {
      counts.set(s.district, (counts.get(s.district) ?? 0) + 1);
    }
    return counts;
  }, [suppliers]);

  const withinRadiusCount = useMemo(
    () => suppliers.filter((s) => distanceFromUserKm(s.lat, s.lng) <= radiusKm).length,
    [suppliers, distanceFromUserKm, radiusKm]
  );

  const filteredSuppliers = useMemo(() => {
    const q = searchTerm.trim().toLowerCase();

    return suppliers
      .map((s) => {
        const km = originArea
          ? Number(haversineDistanceKm(originArea.lat, originArea.lng, s.lat, s.lng).toFixed(1))
          : Number(distanceFromUserKm(s.lat, s.lng).toFixed(1));
        return {
          supplier: s,
          distanceKm: km,
        };
      })
      .filter(({ supplier: s, distanceKm }) => {
        if (withinRadiusOnly && distanceKm > radiusKm) return false;
        if (district !== 'All' && s.district !== district) return false;
        if (category !== 'All' && !s.categoriesSupplied.includes(category)) return false;
        if (surplusOnly && !s.sharesSurplusInventory) return false;
        if (isoOnly && !s.isIsoCertified) return false;
        if (directContactOnly) {
          const hasPhone = Boolean(s.contactPhone && s.contactPhone.trim().length >= 6 && !/placeholder|demo/i.test(s.contactPhone));
          const hasEmail = Boolean(s.contactEmail && s.contactEmail.includes('@') && !/example\.com/i.test(s.contactEmail));
          if (!hasPhone && !hasEmail) return false;
        }
        if (verifiedOnly && s.verificationLevel < 2) return false;
        if (entityFilter !== 'all' && s.entityType !== entityFilter) return false;
        if (q) {
          const hay = `${s.businessName} ${s.industrialAreaName} ${s.corridorLabel ?? ''} ${s.city} ${s.district} ${s.categoriesSupplied.join(' ')}`.toLowerCase();
          if (!hay.includes(q)) return false;
        }
        return true;
      })
      .sort((a, b) => {
        if (sortMode === 'highest_rating') {
          const diff = (b.supplier.qualityRating ?? 0) - (a.supplier.qualityRating ?? 0);
          if (Math.abs(diff) > 0.05) return diff;
          return a.distanceKm - b.distanceKm;
        }
        if (sortMode === 'distance') {
          return a.distanceKm - b.distanceKm;
        }
        if (sortMode === 'fastest_reply') {
          if (a.supplier.responseTimeHours !== b.supplier.responseTimeHours) {
            return a.supplier.responseTimeHours - b.supplier.responseTimeHours;
          }
          return a.distanceKm - b.distanceKm;
        }
        const da = DISTRICT_ORDER_INDEX.get(a.supplier.district) ?? 999;
        const db = DISTRICT_ORDER_INDEX.get(b.supplier.district) ?? 999;
        if (da !== db) return da - db;
        return a.distanceKm - b.distanceKm;
      });
  }, [
    suppliers,
    searchTerm,
    district,
    category,
    withinRadiusOnly,
    radiusKm,
    surplusOnly,
    isoOnly,
    directContactOnly,
    verifiedOnly,
    entityFilter,
    originArea,
    distanceFromUserKm,
    sortMode,
  ]);

  const groupedByDistrict = useMemo(() => {
    const map = new Map<
      string,
      Array<{ supplier: SupplierProfile; distanceKm: number | null }>
    >();
    for (const item of filteredSuppliers) {
      const list = map.get(item.supplier.district) ?? [];
      list.push(item);
      map.set(item.supplier.district, list);
    }

    return MAHARASHTRA_DISTRICTS.filter((d) => map.has(d)).map((d) => {
      const items = [...(map.get(d) ?? [])];
      if (sortMode === 'south_to_north' && !originArea) {
        items.sort((a, b) => a.supplier.lat - b.supplier.lat);
      }
      const lats = items.map((i) => i.supplier.lat);
      const minLat = Math.min(...lats);
      const maxLat = Math.max(...lats);
      const zoneCount = MAHARASHTRA_INDUSTRIAL_AREAS.filter((a) => a.district === d).length;
      return {
        district: d,
        districtSeq: (DISTRICT_ORDER_INDEX.get(d) ?? 0) + 1,
        zoneCount,
        minLat,
        maxLat,
        items,
      };
    });
  }, [filteredSuppliers, sortMode, originArea]);

  const selectedSupplierInventory = useMemo(
    () =>
      selectedSupplier
        ? inventory.filter((i) => i.supplierId === selectedSupplier.id)
        : [],
    [selectedSupplier, inventory]
  );

  const renderSupplierCard = (sup: SupplierProfile, distanceKm: number | null) => {
    const stockCount = stockCountBySupplier.get(sup.id) ?? 0;
    const pickupMins = distanceKm !== null ? estimatePickupMinutes(distanceKm) : null;
    const inRadius = distanceKm !== null && distanceKm <= radiusKm;
    return (
      <article
        key={sup.id}
        className="p-5 rounded-xl bg-white dark:bg-[#111317] border border-zinc-200 dark:border-zinc-800 flex flex-col justify-between space-y-4 hover:border-[#09090B] dark:hover:border-[#B8F34A] transition-colors"
      >
        <div className="space-y-2">
          <div className="flex items-start justify-between gap-2">
            <div className="text-xs font-mono text-zinc-500 dark:text-zinc-400">
              {sup.entityType === 'participating_factory'
                ? 'Factory Surplus Store'
                : sup.entityType === 'repair_shop'
                  ? 'Repair Workshop'
                  : sup.entityType === 'authorized_dealer'
                    ? 'Authorized Dealer'
                    : 'Local Stockist'}
            </div>
            {distanceKm !== null && (
              <span
                className={`font-mono text-xs font-semibold tabular-nums shrink-0 ${
                  inRadius
                    ? 'text-emerald-700 dark:text-[#B8F34A]'
                    : 'text-zinc-500 dark:text-zinc-400'
                }`}
              >
                ~{distanceKm} km
              </span>
            )}
          </div>

          <h3 className="font-display text-base font-bold text-[#09090B] dark:text-[#F4F4F2] flex items-start gap-2">
            {sup.entityType === 'participating_factory' ? (
              <Factory className="w-4 h-4 text-amber-600 dark:text-amber-400 shrink-0 mt-1" />
            ) : sup.entityType === 'repair_shop' ? (
              <Wrench className="w-4 h-4 text-emerald-600 dark:text-[#B8F34A] shrink-0 mt-1" />
            ) : (
              <Building2 className="w-4 h-4 text-[#09090B] dark:text-[#B8F34A] shrink-0 mt-1" />
            )}
            <span>{sup.businessName}</span>
          </h3>

          <div
            className="flex flex-wrap items-center gap-1.5 text-xs"
            title={
              sup.isDemo
                ? 'Simulated demo supplier metrics — not real certified audit scores.'
                : 'Supplier quality and certification record.'
            }
          >
            {sup.isIsoCertified && (
              <span className="inline-flex items-center gap-1 text-[11px] font-mono font-medium text-emerald-700 dark:text-[#B8F34A] bg-emerald-500/10 dark:bg-[#B8F34A]/10 px-1.5 py-0.5 rounded">
                <Award className="w-3 h-3 shrink-0" />
                {sup.isoCertifications[0] || 'ISO Certified'}
              </span>
            )}
            {sup.qualityRating && (
              <span className="inline-flex items-center gap-0.5 font-mono text-[11px] text-amber-600 dark:text-amber-400 font-semibold tabular-nums">
                <Star className="w-3 h-3 fill-amber-400 text-amber-500 shrink-0" />
                {sup.qualityRating.toFixed(1)}
                {sup.ratingCount ? <span className="text-zinc-400 font-normal text-[10px]">({sup.ratingCount})</span> : null}
              </span>
            )}
            {sup.onTimeDeliveryRate && (
              <span className="text-[11px] font-mono text-zinc-500 dark:text-zinc-400 tabular-nums">
                · {sup.onTimeDeliveryRate}% on-time
              </span>
            )}
            {sup.isDemo && (
              <span className="font-mono text-[9px] font-semibold uppercase tracking-wide text-amber-700 dark:text-amber-400">
                [Demo metric]
              </span>
            )}
          </div>

          <div className="text-xs text-zinc-600 dark:text-zinc-400 flex items-start gap-1.5">
            <MapPin className="w-3.5 h-3.5 shrink-0 text-zinc-400 mt-0.5" />
            <span>
              {sup.industrialAreaName}, {sup.district}
            </span>
          </div>

          {pickupMins !== null && (
            <div className="text-[11px] font-mono text-zinc-500 dark:text-zinc-400 flex items-center gap-1.5 tabular-nums">
              <Clock className="w-3 h-3 text-emerald-700 dark:text-[#B8F34A] shrink-0" />
              <span>
                Est. ~{pickupMins} min pickup{sup.corridorLabel ? ` · ${sup.corridorLabel}` : ''}
              </span>
            </div>
          )}

          <div className="text-xs text-zinc-500 dark:text-zinc-400 line-clamp-2">
            {sup.categoriesSupplied.join(' · ')}
          </div>
        </div>

        <div className="pt-3 border-t border-zinc-100 dark:border-zinc-800 flex items-center justify-between text-xs">
          <span className="font-mono text-zinc-600 dark:text-zinc-300 tabular-nums">
            {stockCount} ready SKUs · ~{sup.responseTimeHours}h reply
          </span>
          <button
            type="button"
            onClick={() => setSelectedSupplier(sup)}
            className="font-semibold text-[#09090B] dark:text-[#B8F34A] hover:underline cursor-pointer"
          >
            View Stock →
          </button>
        </div>
      </article>
    );
  };

  return (
    <div className="max-w-7xl mx-auto px-6 lg:px-8 py-8 space-y-6">
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-4">
        <div>
          <h1 className="font-display text-2xl sm:text-3xl font-bold tracking-tight text-[#09090B] dark:text-[#F4F4F2]">
            Factories, Dealers &amp; Repair Workshops Across All 36 Districts
          </h1>
          <p className="text-sm text-zinc-600 dark:text-zinc-400 mt-1">
            {isStatewideDefault ? (
              <>
                Showing all <strong>36 Maharashtra districts</strong> equally. Use GPS or pick any
                district below to rank closest stockists within 5–100 km.
              </>
            ) : (
              <>
                Ranked closest to <strong>{locationLabel}</strong>. Click any pin or card to
                inspect available spare parts and send a direct inquiry.
              </>
            )}
          </p>
        </div>
        <div className="text-xs font-mono text-zinc-500 dark:text-zinc-400 tabular-nums">
          {isStatewideDefault
            ? `${filteredSuppliers.length} stockists across 36 districts`
            : `${withinRadiusCount} within ${radiusKm} km · ${filteredSuppliers.length} shown`}
        </div>
      </div>

      {/* Live GPS & 5–100 km Radius Bar */}
      <LocationRadiusBar
        nearbyCount={isStatewideDefault ? suppliers.length : withinRadiusCount}
        nearbyLabel={
          isStatewideDefault ? 'stockists across all 36 districts' : 'local stockists in range'
        }
      />

      {/* District Jump Bar (All 36 Maharashtra Districts A–Z) */}
      <div className="border-b border-zinc-200 dark:border-zinc-800 overflow-x-auto">
        <div className="flex items-center gap-1 min-w-max pb-2">
          <button
            type="button"
            onClick={() => setDistrict('All')}
            className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors cursor-pointer ${
              district === 'All'
                ? 'bg-[#09090B] dark:bg-[#B8F34A] text-[#F4F4F2] dark:text-[#09090B]'
                : 'text-zinc-600 dark:text-zinc-300 hover:bg-zinc-100 dark:hover:bg-zinc-800/70'
            }`}
          >
            All Districts ({suppliers.length})
          </button>
          {MAHARASHTRA_DISTRICTS.map((d, idx) => {
            const count = districtCounts.get(d) ?? 0;
            const active = district === d;
            return (
              <button
                key={d}
                type="button"
                onClick={() => setDistrict(d)}
                className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors cursor-pointer whitespace-nowrap ${
                  active
                    ? 'bg-[#09090B] dark:bg-[#B8F34A] text-[#F4F4F2] dark:text-[#09090B]'
                    : 'text-zinc-600 dark:text-zinc-300 hover:bg-zinc-100 dark:hover:bg-zinc-800/70'
                }`}
              >
                <span className="font-mono opacity-70 mr-1">
                  {String(idx + 1).padStart(2, '0')}.
                </span>
                {d} <span className="font-mono opacity-75">({count})</span>
              </button>
            );
          })}
        </div>
      </div>

      {/* Filters */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-6 gap-3">
        <div className="lg:col-span-2 flex items-center bg-white dark:bg-[#111317] border border-zinc-200 dark:border-zinc-800 rounded-lg px-3">
          <Search className="w-4 h-4 text-zinc-400 shrink-0" />
          <input
            type="text"
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            placeholder="Search company, Nagdevi, Wagle, Rabale, Chakan..."
            className="w-full px-2.5 py-2 bg-transparent text-sm text-[#09090B] dark:text-[#F4F4F2] focus:outline-none"
          />
        </div>

        <select
          value={district}
          onChange={(e) => setDistrict(e.target.value)}
          aria-label="Filter by district"
          className="px-3 py-2 rounded-lg bg-white dark:bg-[#111317] border border-zinc-200 dark:border-zinc-800 text-sm text-[#09090B] dark:text-[#F4F4F2]"
        >
          <option value="All">All Districts (Ordered)</option>
          {MAHARASHTRA_DISTRICTS.map((d, idx) => (
            <option key={d} value={d}>
              {String(idx + 1).padStart(2, '0')}. {d}
            </option>
          ))}
        </select>

        <select
          value={category}
          onChange={(e) => setCategory(e.target.value as PartCategory | 'All')}
          aria-label="Filter by category"
          className="px-3 py-2 rounded-lg bg-white dark:bg-[#111317] border border-zinc-200 dark:border-zinc-800 text-sm text-[#09090B] dark:text-[#F4F4F2]"
        >
          <option value="All">All Categories</option>
          {ALL_PART_CATEGORIES.map((c) => (
            <option key={c} value={c}>
              {c}
            </option>
          ))}
        </select>

        <select
          value={originAreaId}
          onChange={(e) => {
            setOriginAreaId(e.target.value);
            if (e.target.value) setSortMode('distance');
          }}
          aria-label="Measure distance from MIDC zone"
          className="px-3 py-2 rounded-lg bg-white dark:bg-[#111317] border border-zinc-200 dark:border-zinc-800 text-sm text-[#09090B] dark:text-[#F4F4F2]"
        >
          <option value="">Distance from MIDC...</option>
          {MAHARASHTRA_INDUSTRIAL_AREAS.map((a) => (
            <option key={a.id} value={a.id}>
              [{a.district}] {a.name}
            </option>
          ))}
        </select>

        <button
          type="button"
          onClick={() => setWithinRadiusOnly((v) => !v)}
          className={`px-3 py-2 rounded-lg border text-sm font-medium transition-colors cursor-pointer whitespace-nowrap ${
            withinRadiusOnly
              ? 'bg-[#09090B] dark:bg-[#B8F34A] border-[#09090B] dark:border-[#B8F34A] text-[#F4F4F2] dark:text-[#09090B]'
              : 'bg-white dark:bg-[#111317] border-zinc-200 dark:border-zinc-800 text-[#09090B] dark:text-[#F4F4F2]'
          }`}
        >
          Within {radiusKm} km ({withinRadiusCount})
        </button>
      </div>

      {/* Controls Bar: Entity filter + Surplus toggle + Sort Mode + Grouped vs Flat Toggle */}
      <div className="flex flex-wrap items-center justify-between gap-4 text-xs">
        <div className="flex flex-wrap items-center gap-3">
          <div className="inline-flex rounded-md border border-zinc-200 dark:border-zinc-800 overflow-hidden">
            {(
              [
                ['all', 'All Stockists'],
                ['participating_factory', 'Factories'],
                ['authorized_dealer', 'Dealers'],
                ['industrial_supplier', 'Suppliers'],
                ['repair_shop', 'Repair Bays'],
              ] as const
            ).map(([val, label]) => (
              <button
                key={val}
                type="button"
                onClick={() => setEntityFilter(val)}
                className={`px-2.5 py-1.5 font-medium transition-colors cursor-pointer ${
                  entityFilter === val
                    ? 'bg-[#09090B] text-white dark:bg-[#B8F34A] dark:text-[#09090B]'
                    : 'bg-white dark:bg-[#111317] text-zinc-600 dark:text-zinc-300 hover:bg-zinc-50 dark:hover:bg-zinc-800/60'
                }`}
              >
                {label}
              </button>
            ))}
          </div>

          <label className="inline-flex items-center gap-2 cursor-pointer text-zinc-700 dark:text-zinc-300 font-medium">
            <input
              type="checkbox"
              checked={surplusOnly}
              onChange={(e) => setSurplusOnly(e.target.checked)}
              className="rounded border-zinc-300 text-[#09090B] dark:text-[#B8F34A]"
            />
            Factory Surplus Only
          </label>

          <label className="inline-flex items-center gap-2 cursor-pointer text-zinc-700 dark:text-zinc-300 font-medium">
            <input
              type="checkbox"
              checked={isoOnly}
              onChange={(e) => setIsoOnly(e.target.checked)}
              className="rounded border-zinc-300 text-[#09090B] dark:text-[#B8F34A]"
            />
            <Award className="w-3.5 h-3.5 text-emerald-600 dark:text-[#B8F34A]" />
            ISO Certified Only
          </label>

          <label className="inline-flex items-center gap-2 cursor-pointer text-zinc-700 dark:text-zinc-300 font-medium">
            <input
              type="checkbox"
              checked={directContactOnly}
              onChange={(e) => setDirectContactOnly(e.target.checked)}
              className="rounded border-zinc-300 text-[#09090B] dark:text-[#B8F34A]"
            />
            <Phone className="w-3.5 h-3.5 text-sky-600 dark:text-sky-400" />
            Direct Contact Listed
          </label>

          <label className="inline-flex items-center gap-2 cursor-pointer text-zinc-700 dark:text-zinc-300 font-medium">
            <input
              type="checkbox"
              checked={verifiedOnly}
              onChange={(e) => setVerifiedOnly(e.target.checked)}
              className="rounded border-zinc-300 text-[#09090B] dark:text-[#B8F34A]"
            />
            <ShieldCheck className="w-3.5 h-3.5 text-emerald-600 dark:text-[#B8F34A]" />
            Verified L2+
          </label>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <div className="inline-flex items-center gap-1.5 text-zinc-600 dark:text-zinc-400">
            <ArrowDownUp className="w-3.5 h-3.5" />
            <select
              value={sortMode}
              onChange={(e) => setSortMode(e.target.value as SortMode)}
              aria-label="Sort stockists"
              className="px-2.5 py-1.5 rounded-md bg-white dark:bg-[#111317] border border-zinc-200 dark:border-zinc-800 text-xs text-[#09090B] dark:text-[#F4F4F2]"
            >
              <option value="distance">
                Nearest to {originArea ? originArea.name : locationLabel}
              </option>
              <option value="highest_rating">Highest Supplier Rating</option>
              <option value="fastest_reply">Fastest Counter Reply</option>
              <option value="south_to_north">By District</option>
            </select>
          </div>

          <div className="inline-flex rounded-md border border-zinc-200 dark:border-zinc-800 overflow-hidden">
            <button
              type="button"
              onClick={() => setViewMode('flat')}
              className={`inline-flex items-center gap-1.5 px-3 py-1.5 font-medium cursor-pointer ${
                viewMode === 'flat'
                  ? 'bg-[#09090B] dark:bg-[#B8F34A] text-[#F4F4F2] dark:text-[#09090B]'
                  : 'bg-white dark:bg-[#111317] text-zinc-600 dark:text-zinc-300'
              }`}
            >
              <LayoutGrid className="w-3.5 h-3.5" />
              Nearest Grid
            </button>
            <button
              type="button"
              onClick={() => setViewMode('grouped')}
              className={`inline-flex items-center gap-1.5 px-3 py-1.5 font-medium cursor-pointer ${
                viewMode === 'grouped'
                  ? 'bg-[#09090B] dark:bg-[#B8F34A] text-[#F4F4F2] dark:text-[#09090B]'
                  : 'bg-white dark:bg-[#111317] text-zinc-600 dark:text-zinc-300'
              }`}
            >
              <ListOrdered className="w-3.5 h-3.5" />
              By District
            </button>
          </div>
        </div>
      </div>

      {/* Interactive MapLibre GL Map with Official India National, State & District Borders */}
      <SupplierMap
        suppliers={filteredSuppliers.map((f) => f.supplier)}
        selectedDistrict={district}
        darkMode={darkMode}
        onSelectSupplier={(s) => setSelectedSupplier(s)}
        onSelectDistrict={(d) => setDistrict(d)}
      />

      {/* District-Wise South -> North Sections OR Flat Grid */}
      {filteredSuppliers.length === 0 ? (
        <div className="p-8 text-center rounded-xl border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-[#111317] text-sm text-zinc-500">
          No companies matched the current filter combination. Clear filters to view all districts.
        </div>
      ) : viewMode === 'grouped' ? (
        <div className="space-y-8">
          {groupedByDistrict.map((group) => (
            <section key={group.district} className="space-y-4">
              <div className="flex flex-col sm:flex-row sm:items-baseline justify-between gap-2 pb-2 border-b border-zinc-200 dark:border-zinc-800">
                <div className="flex items-baseline gap-2.5">
                  <span className="font-mono text-xs font-bold text-[#09090B] dark:text-[#B8F34A]">
                    {String(group.districtSeq).padStart(2, '0')}
                  </span>
                  <h2 className="font-display text-lg font-bold text-[#09090B] dark:text-[#F4F4F2]">
                    {group.district}
                  </h2>
                  <span className="text-xs font-mono text-zinc-500 dark:text-zinc-400">
                    South → North
                  </span>
                </div>
                <div className="text-xs font-mono text-zinc-500 dark:text-zinc-400 tabular-nums">
                  {group.items.length} {group.items.length === 1 ? 'company' : 'companies'} ·{' '}
                  {group.zoneCount} industrial {group.zoneCount === 1 ? 'zone' : 'zones'} ·{' '}
                  {group.minLat.toFixed(2)}°N → {group.maxLat.toFixed(2)}°N
                </div>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                {group.items.map(({ supplier, distanceKm }) =>
                  renderSupplierCard(supplier, distanceKm)
                )}
              </div>
            </section>
          ))}
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {filteredSuppliers.map(({ supplier, distanceKm }) =>
            renderSupplierCard(supplier, distanceKm)
          )}
        </div>
      )}

      {/* Supplier Profile Modal */}
      {selectedSupplier && (
        <div className="fixed inset-0 z-50 bg-zinc-950/60 backdrop-blur-xs flex items-center justify-center p-4 overflow-y-auto">
          <div className="bg-white dark:bg-[#111317] border border-zinc-200 dark:border-zinc-800 rounded-2xl max-w-2xl w-full max-h-[88vh] overflow-y-auto shadow-2xl">
            <div className="sticky top-0 bg-white/95 dark:bg-[#111317]/95 backdrop-blur-sm border-b border-zinc-200 dark:border-zinc-800 px-6 py-4 flex items-start justify-between gap-4">
              <div>
                <div className="text-xs font-mono text-[#09090B] dark:text-[#B8F34A]">
                  Verified Local Partner
                  {selectedSupplier.corridorLabel ? ` · ${selectedSupplier.corridorLabel}` : ''}
                </div>
                <h2 className="font-display text-xl font-bold text-[#09090B] dark:text-[#F4F4F2] mt-0.5">
                  {selectedSupplier.businessName}
                </h2>
              </div>
              <button
                type="button"
                onClick={() => setSelectedSupplier(null)}
                className="p-1 text-zinc-400 hover:text-zinc-700 cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="p-6 space-y-5 text-sm">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-xs bg-zinc-50 dark:bg-[#09090B] p-4 rounded-xl border border-zinc-200 dark:border-zinc-800">
                <div>
                  <span className="text-zinc-500 dark:text-zinc-400 block">
                    Plant / Store Address
                  </span>
                  <span className="font-semibold text-[#09090B] dark:text-[#F4F4F2] block">
                    {selectedSupplier.address}
                  </span>
                  <span className="font-mono text-[11px] text-emerald-700 dark:text-[#B8F34A] tabular-nums">
                    ~{distanceFromUserKm(selectedSupplier.lat, selectedSupplier.lng).toFixed(1)} km from {locationLabel}
                  </span>
                </div>
                <div>
                  <span className="text-zinc-500 dark:text-zinc-400 block">
                    Direct Counter Contact
                  </span>
                  <span className="font-mono text-[#09090B] dark:text-[#F4F4F2] flex items-center gap-1.5">
                    <Phone className="w-3.5 h-3.5" />
                    {selectedSupplier.contactPhone} · {selectedSupplier.contactEmail}
                  </span>
                </div>
                <div>
                  <span className="text-zinc-500 dark:text-zinc-400 block">
                    Stockist Verification
                  </span>
                  <span className="text-zinc-700 dark:text-zinc-300 flex items-center gap-1">
                    <ShieldCheck className="w-3.5 h-3.5 text-[#09090B] dark:text-[#B8F34A]" />
                    Active stockist · Updated {selectedSupplier.lastVerifiedDate}
                  </span>
                </div>
                <div>
                  <span className="text-zinc-500 dark:text-zinc-400 block">Average Response</span>
                  <span className="font-mono text-zinc-700 dark:text-zinc-300">
                    ~{selectedSupplier.responseTimeHours}h counter confirmation
                  </span>
                </div>
              </div>

              <div className="space-y-2">
                <h3 className="text-xs font-mono uppercase tracking-wider text-zinc-500 dark:text-zinc-400 font-semibold">
                  Listed Inventory & Availability ({selectedSupplierInventory.length})
                </h3>
                <div className="divide-y divide-zinc-200 dark:divide-zinc-800 border border-zinc-200 dark:border-zinc-800 rounded-xl overflow-hidden">
                  {selectedSupplierInventory.length === 0 ? (
                    <div className="p-4 text-xs text-zinc-500">
                      No inventory SKUs published yet.
                    </div>
                  ) : (
                    selectedSupplierInventory.map((inv) => {
                      const part = catalogParts.find((p) => p.id === inv.partId);
                      return (
                        <div
                          key={inv.id}
                          className="p-4 flex items-center justify-between gap-3 text-xs"
                        >
                          <div>
                            <div className="font-semibold text-[#09090B] dark:text-[#F4F4F2]">
                              {inv.partName}
                              {inv.isSurplus ? ' · Factory Surplus' : ''}
                            </div>
                            <div className="text-zinc-500 dark:text-zinc-400 font-mono mt-0.5">
                              {inv.partSku} · {INVENTORY_STATUS_LABELS[inv.status]} ({inv.quantity}{' '}
                              qty) · {computeFreshnessLabel(inv.lastConfirmedAt)}
                            </div>
                          </div>
                          <div className="flex items-center gap-3 shrink-0">
                            <span className="font-mono font-bold text-[#09090B] dark:text-[#F4F4F2]">
                              ₹{inv.unitPriceInr.toLocaleString('en-IN')}
                            </span>
                            {part && (
                              <button
                                type="button"
                                onClick={() => {
                                  setSelectedSupplier(null);
                                  onOpenRfq(part);
                                }}
                                className="px-3 py-1.5 rounded-md bg-[#09090B] dark:bg-[#B8F34A] text-[#F4F4F2] dark:text-[#09090B] font-semibold cursor-pointer"
                              >
                                RFQ
                              </button>
                            )}
                          </div>
                        </div>
                      );
                    })
                  )}
                </div>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
