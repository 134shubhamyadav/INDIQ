import { useMemo, useState } from 'react';
import {
  ArrowDownUp,
  Building2,
  Compass,
  Factory,
  LayoutGrid,
  ListOrdered,
  MapPin,
  Phone,
  Search,
  ShieldCheck,
  X,
} from 'lucide-react';
import { useIndiq } from '../context/IndiqContext';
import {
  haversineDistanceKm,
  MAHARASHTRA_DISTRICTS,
  MAHARASHTRA_INDUSTRIAL_AREAS,
} from '../data/maharashtraAreas';
import { computeFreshnessLabel } from '../lib/matchingEngine';
import {
  ALL_PART_CATEGORIES,
  INVENTORY_STATUS_LABELS,
  VERIFICATION_LEVEL_LABELS,
  type CatalogPart,
  type PartCategory,
  type SupplierProfile,
} from '../types/indiq';
import { SupplierMap } from './SupplierMap';

interface SupplierDirectoryViewProps {
  onOpenRfq: (part: CatalogPart) => void;
}

type SortMode = 'south_to_north' | 'verification' | 'distance';
type ViewMode = 'grouped' | 'flat';

const DISTRICT_ORDER_INDEX = new Map(MAHARASHTRA_DISTRICTS.map((d, i) => [d, i]));

export function SupplierDirectoryView({ onOpenRfq }: SupplierDirectoryViewProps) {
  const { suppliers, inventory, catalogParts, darkMode } = useIndiq();

  const [searchTerm, setSearchTerm] = useState('');
  const [district, setDistrict] = useState('All');
  const [category, setCategory] = useState<PartCategory | 'All'>('All');
  const [minLevel, setMinLevel] = useState<number>(1);
  const [surplusOnly, setSurplusOnly] = useState(false);
  const [originAreaId, setOriginAreaId] = useState<string>('');
  const [sortMode, setSortMode] = useState<SortMode>('south_to_north');
  const [viewMode, setViewMode] = useState<ViewMode>('grouped');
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

  const filteredSuppliers = useMemo(() => {
    const q = searchTerm.trim().toLowerCase();
    const effectiveSort: SortMode =
      originArea && sortMode === 'south_to_north' ? 'distance' : sortMode;

    return suppliers
      .map((s) => ({
        supplier: s,
        distanceKm: originArea
          ? haversineDistanceKm(originArea.lat, originArea.lng, s.lat, s.lng)
          : null,
      }))
      .filter(({ supplier: s }) => {
        if (district !== 'All' && s.district !== district) return false;
        if (category !== 'All' && !s.categoriesSupplied.includes(category)) return false;
        if (s.verificationLevel < minLevel) return false;
        if (surplusOnly && !s.sharesSurplusInventory) return false;
        if (q) {
          const hay = `${s.businessName} ${s.industrialAreaName} ${s.corridorLabel ?? ''} ${s.city} ${s.district} ${s.categoriesSupplied.join(' ')}`.toLowerCase();
          if (!hay.includes(q)) return false;
        }
        return true;
      })
      .sort((a, b) => {
        if (effectiveSort === 'distance' && a.distanceKm !== null && b.distanceKm !== null) {
          return a.distanceKm - b.distanceKm;
        }
        if (effectiveSort === 'verification') {
          if (b.supplier.verificationLevel !== a.supplier.verificationLevel) {
            return b.supplier.verificationLevel - a.supplier.verificationLevel;
          }
          return a.supplier.lat - b.supplier.lat;
        }
        // Default: canonical district order (Mumbai -> Thane -> Navi Mumbai -> ...) then strictly South -> North (lat ascending)
        const da = DISTRICT_ORDER_INDEX.get(a.supplier.district) ?? 999;
        const db = DISTRICT_ORDER_INDEX.get(b.supplier.district) ?? 999;
        if (da !== db) return da - db;
        return a.supplier.lat - b.supplier.lat;
      });
  }, [suppliers, searchTerm, district, category, minLevel, surplusOnly, originArea, sortMode]);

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

  const renderSupplierCard = (
    sup: SupplierProfile,
    distanceKm: number | null,
    districtRank?: number
  ) => {
    const stockCount = stockCountBySupplier.get(sup.id) ?? 0;
    const rankLabel = districtRank ?? sup.southToNorthOrder;
    return (
      <article
        key={sup.id}
        className="p-5 rounded-xl bg-white dark:bg-[#111A2E] border border-slate-200 dark:border-slate-800 flex flex-col justify-between space-y-4 hover:border-[#0284C7] dark:hover:border-[#38BDF8] transition-colors"
      >
        <div className="space-y-2">
          <div className="flex items-start justify-between gap-2">
            <div className="text-xs font-mono text-slate-500 dark:text-slate-400">
              {rankLabel ? `#${rankLabel} S→N · ` : ''}
              {sup.entityType === 'participating_factory'
                ? 'Participating Factory'
                : sup.entityType === 'authorized_dealer'
                  ? 'Authorized Dealer'
                  : 'Industrial Supplier'}
              {sup.isDemo ? ' · DEMO' : ''}
            </div>
            <span className="font-mono text-xs font-semibold text-[#0284C7] dark:text-[#38BDF8] shrink-0">
              L{sup.verificationLevel}
            </span>
          </div>

          <h3 className="font-display text-base font-bold text-[#0F172A] dark:text-white flex items-start gap-2">
            {sup.entityType === 'participating_factory' ? (
              <Factory className="w-4 h-4 text-amber-600 dark:text-amber-400 shrink-0 mt-1" />
            ) : (
              <Building2 className="w-4 h-4 text-[#0284C7] shrink-0 mt-1" />
            )}
            <span>{sup.businessName}</span>
          </h3>

          <div className="text-xs text-slate-600 dark:text-slate-400 flex items-start gap-1.5">
            <MapPin className="w-3.5 h-3.5 shrink-0 text-slate-400 mt-0.5" />
            <span>
              {sup.industrialAreaName}, {sup.district}
              {distanceKm !== null ? ` · ~${distanceKm} km` : ''}
            </span>
          </div>

          <div className="text-[11px] font-mono text-slate-500 dark:text-slate-400 flex items-center gap-1.5">
            <Compass className="w-3 h-3 text-[#0284C7] shrink-0" />
            <span>
              {sup.corridorLabel ? `${sup.corridorLabel} · ` : ''}
              {sup.lat.toFixed(4)}°N, {sup.lng.toFixed(4)}°E
            </span>
          </div>

          <div className="text-xs text-slate-500 dark:text-slate-400">
            {sup.categoriesSupplied.join(' · ')}
          </div>
        </div>

        <div className="pt-3 border-t border-slate-100 dark:border-slate-800 flex items-center justify-between text-xs">
          <span className="font-mono text-slate-600 dark:text-slate-300 tabular-nums">
            {stockCount} listed SKUs · ~{sup.responseTimeHours}h avg reply
          </span>
          <button
            type="button"
            onClick={() => setSelectedSupplier(sup)}
            className="font-semibold text-[#0284C7] dark:text-[#38BDF8] hover:underline cursor-pointer"
          >
            View Profile →
          </button>
        </div>
      </article>
    );
  };

  return (
    <div className="max-w-7xl mx-auto px-6 lg:px-8 py-8 space-y-6">
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-4">
        <div>
          <h1 className="font-display text-2xl sm:text-3xl font-bold tracking-tight text-[#0F172A] dark:text-white">
            Maharashtra District-Wise Supplier & Factory Directory
          </h1>
          <p className="text-sm text-slate-600 dark:text-slate-400 mt-1">
            Structured South → North across {MAHARASHTRA_DISTRICTS.length} districts and{' '}
            {MAHARASHTRA_INDUSTRIAL_AREAS.length} industrial corridors — starting with Mumbai (South→North), Thane, Navi Mumbai, and all major Maharashtra MIDC belts.
          </p>
        </div>
        <div className="text-xs font-mono text-slate-500 dark:text-slate-400">
          {filteredSuppliers.length} companies shown · MIDC zones officially referenced · Companies labeled DEMO
        </div>
      </div>

      {/* District Sequence Jump Bar (Mumbai -> Thane -> Navi Mumbai -> ...) */}
      <div className="border-b border-slate-200 dark:border-slate-800 overflow-x-auto">
        <div className="flex items-center gap-1 min-w-max pb-2">
          <button
            type="button"
            onClick={() => setDistrict('All')}
            className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors cursor-pointer ${
              district === 'All'
                ? 'bg-[#0F2C59] text-white dark:bg-[#0284C7]'
                : 'text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800/70'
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
                    ? 'bg-[#0F2C59] text-white dark:bg-[#0284C7]'
                    : 'text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800/70'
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
        <div className="lg:col-span-2 flex items-center bg-white dark:bg-[#111A2E] border border-slate-200 dark:border-slate-800 rounded-lg px-3">
          <Search className="w-4 h-4 text-slate-400 shrink-0" />
          <input
            type="text"
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            placeholder="Search company, Nagdevi, Wagle, Rabale, Chakan..."
            className="w-full px-2.5 py-2 bg-transparent text-sm text-[#0F172A] dark:text-white focus:outline-none"
          />
        </div>

        <select
          value={district}
          onChange={(e) => setDistrict(e.target.value)}
          aria-label="Filter by district"
          className="px-3 py-2 rounded-lg bg-white dark:bg-[#111A2E] border border-slate-200 dark:border-slate-800 text-sm text-[#0F172A] dark:text-white"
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
          className="px-3 py-2 rounded-lg bg-white dark:bg-[#111A2E] border border-slate-200 dark:border-slate-800 text-sm text-[#0F172A] dark:text-white"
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
          className="px-3 py-2 rounded-lg bg-white dark:bg-[#111A2E] border border-slate-200 dark:border-slate-800 text-sm text-[#0F172A] dark:text-white"
        >
          <option value="">Distance from MIDC...</option>
          {MAHARASHTRA_INDUSTRIAL_AREAS.map((a) => (
            <option key={a.id} value={a.id}>
              [{a.district}] {a.name}
            </option>
          ))}
        </select>

        <select
          value={minLevel}
          onChange={(e) => setMinLevel(Number(e.target.value))}
          aria-label="Minimum verification level"
          className="px-3 py-2 rounded-lg bg-white dark:bg-[#111A2E] border border-slate-200 dark:border-slate-800 text-sm text-[#0F172A] dark:text-white"
        >
          <option value={1}>All Verification Levels</option>
          <option value={3}>Level 3+ Contact Verified</option>
          <option value={4}>Level 4+ Business Verified</option>
          <option value={5}>Level 5 Stock Confirmed</option>
        </select>
      </div>

      {/* Controls Bar: Surplus toggle + Sort Mode + Grouped vs Flat Toggle */}
      <div className="flex flex-wrap items-center justify-between gap-4 text-xs">
        <label className="inline-flex items-center gap-2 cursor-pointer text-slate-700 dark:text-slate-300 font-medium">
          <input
            type="checkbox"
            checked={surplusOnly}
            onChange={(e) => setSurplusOnly(e.target.checked)}
            className="rounded border-slate-300 text-[#0284C7]"
          />
          Participating Surplus-Sharing Factories Only
        </label>

        <div className="flex flex-wrap items-center gap-3">
          <div className="inline-flex items-center gap-1.5 text-slate-600 dark:text-slate-400">
            <ArrowDownUp className="w-3.5 h-3.5" />
            <select
              value={sortMode}
              onChange={(e) => setSortMode(e.target.value as SortMode)}
              aria-label="Sort companies"
              className="px-2.5 py-1.5 rounded-md bg-white dark:bg-[#111A2E] border border-slate-200 dark:border-slate-800 text-xs text-[#0F172A] dark:text-white"
            >
              <option value="south_to_north">South → North (Latitude ↑)</option>
              <option value="verification">Highest Verification Level</option>
              {originArea && <option value="distance">Nearest to {originArea.name}</option>}
            </select>
          </div>

          <div className="inline-flex rounded-md border border-slate-200 dark:border-slate-800 overflow-hidden">
            <button
              type="button"
              onClick={() => setViewMode('grouped')}
              className={`inline-flex items-center gap-1.5 px-3 py-1.5 font-medium cursor-pointer ${
                viewMode === 'grouped'
                  ? 'bg-[#0F2C59] text-white dark:bg-[#0284C7]'
                  : 'bg-white dark:bg-[#111A2E] text-slate-600 dark:text-slate-300'
              }`}
            >
              <ListOrdered className="w-3.5 h-3.5" />
              District-Wise
            </button>
            <button
              type="button"
              onClick={() => setViewMode('flat')}
              className={`inline-flex items-center gap-1.5 px-3 py-1.5 font-medium cursor-pointer ${
                viewMode === 'flat'
                  ? 'bg-[#0F2C59] text-white dark:bg-[#0284C7]'
                  : 'bg-white dark:bg-[#111A2E] text-slate-600 dark:text-slate-300'
              }`}
            >
              <LayoutGrid className="w-3.5 h-3.5" />
              Flat Grid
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
        <div className="p-8 text-center rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#111A2E] text-sm text-slate-500">
          No companies matched the current filter combination. Clear filters to view all districts.
        </div>
      ) : viewMode === 'grouped' ? (
        <div className="space-y-8">
          {groupedByDistrict.map((group) => (
            <section key={group.district} className="space-y-4">
              <div className="flex flex-col sm:flex-row sm:items-baseline justify-between gap-2 pb-2 border-b border-slate-200 dark:border-slate-800">
                <div className="flex items-baseline gap-2.5">
                  <span className="font-mono text-xs font-bold text-[#0284C7] dark:text-[#38BDF8]">
                    {String(group.districtSeq).padStart(2, '0')}
                  </span>
                  <h2 className="font-display text-lg font-bold text-[#0F172A] dark:text-white">
                    {group.district}
                  </h2>
                  <span className="text-xs font-mono text-slate-500 dark:text-slate-400">
                    South → North
                  </span>
                </div>
                <div className="text-xs font-mono text-slate-500 dark:text-slate-400 tabular-nums">
                  {group.items.length} {group.items.length === 1 ? 'company' : 'companies'} ·{' '}
                  {group.zoneCount} industrial {group.zoneCount === 1 ? 'zone' : 'zones'} ·{' '}
                  {group.minLat.toFixed(2)}°N → {group.maxLat.toFixed(2)}°N
                </div>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                {group.items.map(({ supplier, distanceKm }, idx) =>
                  renderSupplierCard(supplier, distanceKm, idx + 1)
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
        <div className="fixed inset-0 z-50 bg-slate-950/60 backdrop-blur-xs flex items-center justify-center p-4 overflow-y-auto">
          <div className="bg-white dark:bg-[#111A2E] border border-slate-200 dark:border-slate-800 rounded-2xl max-w-2xl w-full max-h-[88vh] overflow-y-auto shadow-2xl">
            <div className="sticky top-0 bg-white/95 dark:bg-[#111A2E]/95 backdrop-blur-sm border-b border-slate-200 dark:border-slate-800 px-6 py-4 flex items-start justify-between gap-4">
              <div>
                <div className="text-xs font-mono text-[#0284C7] dark:text-[#38BDF8]">
                  {VERIFICATION_LEVEL_LABELS[selectedSupplier.verificationLevel]}
                  {selectedSupplier.corridorLabel ? ` · ${selectedSupplier.corridorLabel}` : ''}
                  {selectedSupplier.isDemo ? ' · SYNTHETIC DEMO RECORD' : ''}
                </div>
                <h2 className="font-display text-xl font-bold text-[#0F172A] dark:text-white mt-0.5">
                  {selectedSupplier.businessName}
                </h2>
              </div>
              <button
                type="button"
                onClick={() => setSelectedSupplier(null)}
                className="p-1 text-slate-400 hover:text-slate-700 cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="p-6 space-y-5 text-sm">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-xs bg-slate-50 dark:bg-[#0D1628] p-4 rounded-xl border border-slate-200 dark:border-slate-800">
                <div>
                  <span className="text-slate-500 dark:text-slate-400 block">
                    Industrial Location & Coordinates
                  </span>
                  <span className="font-semibold text-[#0F172A] dark:text-white block">
                    {selectedSupplier.address}
                  </span>
                  <span className="font-mono text-[11px] text-slate-500 dark:text-slate-400">
                    {selectedSupplier.lat.toFixed(4)}°N, {selectedSupplier.lng.toFixed(4)}°E
                  </span>
                </div>
                <div>
                  <span className="text-slate-500 dark:text-slate-400 block">
                    Contact (Synthetic Demo)
                  </span>
                  <span className="font-mono text-[#0F172A] dark:text-white flex items-center gap-1.5">
                    <Phone className="w-3.5 h-3.5" />
                    {selectedSupplier.contactPhone} · {selectedSupplier.contactEmail}
                  </span>
                </div>
                <div>
                  <span className="text-slate-500 dark:text-slate-400 block">
                    Data Provenance & Verification
                  </span>
                  <span className="text-slate-700 dark:text-slate-300 flex items-center gap-1">
                    <ShieldCheck className="w-3.5 h-3.5 text-[#0284C7]" />
                    {selectedSupplier.dataSource} · Checked {selectedSupplier.lastVerifiedDate}
                  </span>
                </div>
                <div>
                  <span className="text-slate-500 dark:text-slate-400 block">Compliance Label</span>
                  <span className="font-mono text-slate-700 dark:text-slate-300">
                    {selectedSupplier.gstStatusLabel}
                  </span>
                </div>
              </div>

              <div className="space-y-2">
                <h3 className="text-xs font-mono uppercase tracking-wider text-slate-500 dark:text-slate-400 font-semibold">
                  Listed Inventory & Availability ({selectedSupplierInventory.length})
                </h3>
                <div className="divide-y divide-slate-200 dark:divide-slate-800 border border-slate-200 dark:border-slate-800 rounded-xl overflow-hidden">
                  {selectedSupplierInventory.length === 0 ? (
                    <div className="p-4 text-xs text-slate-500">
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
                            <div className="font-semibold text-[#0F172A] dark:text-white">
                              {inv.partName}
                              {inv.isSurplus ? ' · Factory Surplus' : ''}
                            </div>
                            <div className="text-slate-500 dark:text-slate-400 font-mono mt-0.5">
                              {inv.partSku} · {INVENTORY_STATUS_LABELS[inv.status]} ({inv.quantity}{' '}
                              qty) · {computeFreshnessLabel(inv.lastConfirmedAt)}
                            </div>
                          </div>
                          <div className="flex items-center gap-3 shrink-0">
                            <span className="font-mono font-bold text-[#0F172A] dark:text-white">
                              ₹{inv.unitPriceInr.toLocaleString('en-IN')}
                            </span>
                            {part && (
                              <button
                                type="button"
                                onClick={() => {
                                  setSelectedSupplier(null);
                                  onOpenRfq(part);
                                }}
                                className="px-3 py-1.5 rounded-md bg-[#0F2C59] dark:bg-[#0284C7] text-white font-semibold cursor-pointer"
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
