import { useEffect, useMemo, useState } from 'react';
import {
  AlertCircle,
  Award,
  Bookmark,
  BookmarkCheck,
  CheckCircle2,
  Clock,
  Factory,
  FileText,
  GitCompare,
  Loader2,
  MapPin,
  Ruler,
  Search,
  ShieldCheck,
  ShoppingCart,
  Star,
  Wrench,
  Zap,
} from 'lucide-react';
import { useCart } from '../context/CartContext';
import { useIndiq } from '../context/IndiqContext';
import { useUserLocation } from '../context/LocationContext';
import { runMultiStagePartMatching } from '../lib/matchingEngine';
import {
  ALL_PART_CATEGORIES,
  INVENTORY_STATUS_LABELS,
  PLANT_DEPARTMENT_META,
  type CatalogPart,
  type CompatibilityConfidence,
  type NearbySupplierOffer,
  type ParsedSearchIntent,
  type PartCategory,
  type PartMatchResult,
  type PlantDepartment,
} from '../types/indiq';
import { LocationRadiusBar } from './LocationRadiusBar';
import { PartVisual } from './PartVisual';

interface PartDiscoveryViewProps {
  initialQuery?: string;
  initialDepartment?: PlantDepartment | 'All';
  initialDistrict?: string;
  surplusOnlyDefault?: boolean;
  onInspectPart: (part: CatalogPart) => void;
  onOpenRfq: (part: CatalogPart) => void;
  onOpenSurplusRequest: (part: CatalogPart, offer: NearbySupplierOffer) => void;
  onOpenExpressHold?: (part: CatalogPart, offer: NearbySupplierOffer) => void;
  onOpenCompare: () => void;
}

const CONFIDENCE_COPY: Record<CompatibilityConfidence, { label: string; tone: string }> = {
  exact_verified: {
    label: 'Exact Part Match',
    tone: 'text-emerald-700 dark:text-emerald-400',
  },
  dimensional_match_verify_seal: {
    label: 'Drop-In Dimensions · Confirm Seal',
    tone: 'text-amber-700 dark:text-amber-400',
  },
  functional_alternative_review: {
    label: 'Compatible Alternative · Check Fitment',
    tone: 'text-amber-700 dark:text-amber-400',
  },
  partial_spec_match: {
    label: 'Close Match · Verify Blueprint',
    tone: 'text-zinc-600 dark:text-zinc-400',
  },
};

export function PartDiscoveryView({
  initialQuery = '',
  initialDepartment = 'All',
  initialDistrict = 'All',
  surplusOnlyDefault = false,
  onInspectPart,
  onOpenRfq,
  onOpenSurplusRequest,
  onOpenExpressHold,
  onOpenCompare,
}: PartDiscoveryViewProps) {
  const {
    catalogParts,
    suppliers,
    inventory,
    savedPartIds,
    toggleSavePart,
    comparePartIds,
    toggleComparePart,
  } = useIndiq();

  const { addPartToCart } = useCart();
  const {
    lat,
    lng,
    label: locationLabel,
    district: userDistrict,
    source: locationSource,
    radiusKm,
    setRadiusKm,
    estimatePickupMinutes,
  } = useUserLocation();

  const isStatewideDefault = locationSource === 'default' && userDistrict === 'All';

  const [queryInput, setQueryInput] = useState(initialQuery);
  const [activeQuery, setActiveQuery] = useState(initialQuery);
  const [department, setDepartment] = useState<PlantDepartment | 'All'>(initialDepartment);
  const [category, setCategory] = useState<PartCategory | 'All'>('All');
  const [district, setDistrict] = useState<string>(initialDistrict);
  const [nearbyOnly, setNearbyOnly] = useState<boolean>(() => !isStatewideDefault);
  const [surplusOnly, setSurplusOnly] = useState<boolean>(surplusOnlyDefault);
  const [sourceFilter, setSourceFilter] = useState<'all' | 'surplus' | 'dealers' | 'repair_shops'>(
    surplusOnlyDefault ? 'surplus' : 'all'
  );
  const [isoOnly, setIsoOnly] = useState<boolean>(false);
  const [minRating, setMinRating] = useState<number>(0);
  const [sortBy, setSortBy] = useState<'relevance' | 'rating' | 'distance' | 'price'>('relevance');
  const [searching, setSearching] = useState(false);

  const [intent, setIntent] = useState<ParsedSearchIntent | null>(null);
  const [results, setResults] = useState<PartMatchResult[]>([]);

  useEffect(() => {
    setNearbyOnly(!isStatewideDefault);
  }, [isStatewideDefault]);

  useEffect(() => {
    setQueryInput(initialQuery);
    setActiveQuery(initialQuery);
  }, [initialQuery]);

  useEffect(() => {
    setDepartment(initialDepartment);
  }, [initialDepartment]);

  useEffect(() => {
    setDistrict(initialDistrict);
    if (initialDistrict && initialDistrict !== 'All') {
      setNearbyOnly(false);
    }
  }, [initialDistrict]);

  const effectiveNearbyOnly = nearbyOnly && !isStatewideDefault;

  useEffect(() => {
    setSurplusOnly(surplusOnlyDefault);
    setSourceFilter(surplusOnlyDefault ? 'surplus' : 'all');
  }, [surplusOnlyDefault]);

  useEffect(() => {
    let cancelled = false;

    const executeSearch = async () => {
      setSearching(true);
      const runLocal = (parsedOverride?: Partial<ParsedSearchIntent>) =>
        runMultiStagePartMatching({
          query: activeQuery,
          departmentFilter: department,
          categoryFilter: category,
          districtFilter: effectiveNearbyOnly ? 'All' : district,
          originLat: lat,
          originLng: lng,
          parts: catalogParts,
          suppliers,
          inventory,
          parsedIntentOverride: parsedOverride,
          maxResults: 60,
          isoCertifiedOnly: isoOnly,
          minQualityRating: minRating,
        });

      if (activeQuery.trim().length > 0) {
        try {
          const res = await fetch('/api/parts/match', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
              query: activeQuery,
              category,
              district: effectiveNearbyOnly ? 'All' : district,
              maxResults: 60,
              isoCertifiedOnly: isoOnly,
              minQualityRating: minRating,
            }),
          });
          if (res.ok) {
            const payload = (await res.json()) as { intent: ParsedSearchIntent };
            const merged = runLocal(payload.intent);
            if (!cancelled) {
              setIntent(merged.intent);
              setResults(merged.results);
              setSearching(false);
            }
            return;
          }
        } catch {
          // Local deterministic fallback
        }
      }

      const fallback = runLocal();
      if (!cancelled) {
        setIntent(fallback.intent);
        setResults(fallback.results);
        setSearching(false);
      }
    };

    void executeSearch();
    return () => {
      cancelled = true;
    };
  }, [activeQuery, department, category, district, effectiveNearbyOnly, lat, lng, catalogParts, suppliers, inventory, isoOnly, minRating]);

  const matchesOfferFilter = (offer: NearbySupplierOffer) => {
    if (surplusOnly || sourceFilter === 'surplus') {
      if (!offer.isSurplus) return false;
    }
    if (sourceFilter === 'dealers') {
      if (offer.supplierType !== 'authorized_dealer' && offer.supplierType !== 'industrial_supplier') return false;
    }
    if (sourceFilter === 'repair_shops') {
      if (offer.supplierType !== 'repair_shop') return false;
    }
    if (isoOnly && !offer.isIsoCertified) return false;
    if (minRating > 0 && (offer.qualityRating ?? 0) < minRating) return false;
    return true;
  };

  // Enrich each result with offers inside the chosen 5–100 km radius vs closest offer overall
  const enrichedResults = useMemo(() => {
    return results
      .map((r) => {
        const sourceMatched = r.nearbySuppliers.filter(matchesOfferFilter);
        const withinRadius = sourceMatched.filter(
          (o) => o.distanceKm !== null && o.distanceKm <= radiusKm
        );
        const closestKm = sourceMatched[0]?.distanceKm ?? null;
        const bestRating = sourceMatched.length > 0 ? Math.max(...sourceMatched.map((o) => o.qualityRating ?? 0)) : 0;
        const hasIsoOffer = sourceMatched.some((o) => o.isIsoCertified);
        const lowestPrice = sourceMatched.length > 0 ? Math.min(...sourceMatched.map((o) => o.unitPriceInr)) : r.part.referencePriceInr;
        return {
          ...r,
          sourceMatchedOffers: sourceMatched,
          radiusOffers: withinRadius,
          closestKm,
          bestRating,
          hasIsoOffer,
          lowestPrice,
        };
      })
      .filter((r) => {
        if (surplusOnly || sourceFilter !== 'all' || isoOnly || minRating > 0) {
          if (r.sourceMatchedOffers.length === 0) return false;
        }
        if (effectiveNearbyOnly) {
          return r.radiusOffers.length > 0;
        }
        return true;
      })
      .sort((a, b) => {
        if (sortBy === 'rating') {
          if (b.bestRating !== a.bestRating) {
            return b.bestRating - a.bestRating;
          }
        } else if (sortBy === 'distance') {
          return (a.closestKm ?? 9999) - (b.closestKm ?? 9999);
        } else if (sortBy === 'price') {
          return a.lowestPrice - b.lowestPrice;
        }

        if (isoOnly && a.hasIsoOffer !== b.hasIsoOffer) {
          return a.hasIsoOffer ? -1 : 1;
        }
        if (activeQuery.trim() && b.matchPercentage !== a.matchPercentage) {
          return b.matchPercentage - a.matchPercentage;
        }
        if (a.hasIsoOffer !== b.hasIsoOffer) {
          return a.hasIsoOffer ? -1 : 1;
        }
        return (a.closestKm ?? 9999) - (b.closestKm ?? 9999);
      });
  }, [results, radiusKm, effectiveNearbyOnly, surplusOnly, sourceFilter, isoOnly, minRating, sortBy, activeQuery]);

  // Calculate unique sellers inside the current radius (or statewide across all 36 districts)
  const nearbySellerCount = useMemo(() => {
    const ids = new Set<string>();
    enrichedResults.forEach((r) => {
      (effectiveNearbyOnly ? r.radiusOffers : r.sourceMatchedOffers).forEach((o) =>
        ids.add(o.supplierId)
      );
    });
    return ids.size;
  }, [enrichedResults, effectiveNearbyOnly]);

  // Nearest expansion suggestion if strict radius yields 0 items
  const closestAvailableKm = useMemo(() => {
    const distances = results
      .map((r) => r.nearbySuppliers.filter(matchesOfferFilter)[0]?.distanceKm)
      .filter((d): d is number => typeof d === 'number');
    if (distances.length === 0) return null;
    return Math.min(...distances);
  }, [results, surplusOnly, sourceFilter, isoOnly, minRating]);

  const activeDepartmentInfo = PLANT_DEPARTMENT_META.find((d) => d.id === department);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setActiveQuery(queryInput.trim());
  };

  return (
    <div className="max-w-7xl mx-auto px-6 lg:px-8 py-7 space-y-6">
      {/* Live GPS & 5–100 km Nearby Radius Control */}
      <LocationRadiusBar
        nearbyCount={nearbySellerCount}
        nearbyLabel={
          isStatewideDefault
            ? 'active sellers across all 36 Maharashtra districts'
            : `local sellers within ${radiusKm} km`
        }
      />

      {/* Header & Search */}
      <div className="space-y-4">
        <div className="flex flex-col md:flex-row md:items-end justify-between gap-4">
          <div>
            <h1 className="font-display text-2xl sm:text-3xl font-bold tracking-tight text-[#09090B] dark:text-[#F4F4F2]">
              {surplusOnly ? 'Nearby Factory Surplus Spares' : 'Find Industrial Spares Near You'}
            </h1>
            <p className="text-sm text-zinc-600 dark:text-zinc-400 mt-1">
              {activeDepartmentInfo
                ? `${activeDepartmentInfo.tagline} — ${activeDepartmentInfo.examples}.`
                : 'Search by part name, spec, or plant department. Every part includes a studio photo and 2D fitment diagram.'}
            </p>
          </div>
          {comparePartIds.length > 0 && (
            <button
              type="button"
              onClick={onOpenCompare}
              className="inline-flex items-center gap-2 px-4 py-2 rounded-lg border border-[#09090B] dark:border-[#B8F34A] text-[#09090B] dark:text-[#B8F34A] text-sm font-semibold hover:bg-zinc-100 dark:hover:bg-[#B8F34A]/10 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              <GitCompare className="w-4 h-4" />
              Compare ({comparePartIds.length})
            </button>
          )}
        </div>

        {/* 6 Plant Department Tabs */}
        <div className="flex items-center gap-1.5 overflow-x-auto pb-1">
          <button
            type="button"
            onClick={() => {
              setDepartment('All');
              setCategory('All');
            }}
            className={`px-3.5 py-2 rounded-lg text-xs font-semibold border transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
              department === 'All'
                ? 'bg-[#09090B] text-[#F4F4F2] border-[#09090B] dark:bg-[#B8F34A] dark:text-[#09090B] dark:border-[#B8F34A]'
                : 'bg-white dark:bg-[#111317] text-zinc-700 dark:text-zinc-300 border-zinc-200 dark:border-zinc-800 hover:border-zinc-400 dark:hover:border-zinc-600'
            }`}
          >
            All Departments
          </button>
          {PLANT_DEPARTMENT_META.map((dept) => (
            <button
              key={dept.id}
              type="button"
              onClick={() => {
                setDepartment(dept.id);
                setCategory('All');
              }}
              className={`px-3.5 py-2 rounded-lg text-xs font-semibold border transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                department === dept.id
                  ? 'bg-[#09090B] text-[#F4F4F2] border-[#09090B] dark:bg-[#B8F34A] dark:text-[#09090B] dark:border-[#B8F34A]'
                  : 'bg-white dark:bg-[#111317] text-zinc-700 dark:text-zinc-300 border-zinc-200 dark:border-zinc-800 hover:border-zinc-400 dark:hover:border-zinc-600'
              }`}
            >
              {dept.shortLabel}
            </button>
          ))}
        </div>

        {/* Search & Quick Filters */}
        <form onSubmit={handleSubmit} className="grid grid-cols-1 lg:grid-cols-12 gap-3">
          <div className="lg:col-span-7 flex items-center bg-white dark:bg-[#111317] border border-zinc-200 dark:border-zinc-800 rounded-lg px-3 focus-within:border-[#09090B] dark:focus-within:border-[#B8F34A]">
            <Search className="w-4 h-4 text-zinc-400 shrink-0" />
            <input
              type="text"
              value={queryInput}
              onChange={(e) => setQueryInput(e.target.value)}
              placeholder="e.g. DN200 Dome Valve Seal, Cr27 Slurry Impeller, 6205-2RS, 1.5 inch Pulse Valve"
              className="w-full px-3 py-2.5 bg-transparent text-sm text-[#09090B] dark:text-[#F4F4F2] placeholder:text-zinc-400 focus:outline-none"
            />
            {queryInput && (
              <button
                type="button"
                onClick={() => {
                  setQueryInput('');
                  setActiveQuery('');
                }}
                className="text-xs text-zinc-400 hover:text-zinc-600 dark:hover:text-zinc-200 px-1.5 cursor-pointer"
              >
                Clear
              </button>
            )}
          </div>

          <div className="lg:col-span-3">
            <select
              value={category}
              onChange={(e) => setCategory(e.target.value as PartCategory | 'All')}
              aria-label="Filter by part type"
              className="w-full px-3 py-2.5 rounded-lg bg-white dark:bg-[#111317] border border-zinc-200 dark:border-zinc-800 text-sm text-[#09090B] dark:text-[#F4F4F2] focus:outline-none focus:border-[#09090B] dark:focus:border-[#B8F34A]"
            >
              <option value="All">All Part Types</option>
              {ALL_PART_CATEGORIES.map((c) => (
                <option key={c} value={c}>
                  {c}
                </option>
              ))}
            </select>
          </div>

          <div className="lg:col-span-2 flex gap-2">
            <button
              type="submit"
              disabled={searching}
              className="flex-1 inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-lg bg-[#09090B] hover:bg-zinc-800 dark:bg-[#B8F34A] dark:hover:brightness-95 text-[#F4F4F2] dark:text-[#09090B] text-sm font-semibold transition-colors whitespace-nowrap cursor-pointer disabled:opacity-60"
            >
              {searching ? <Loader2 className="w-4 h-4 animate-spin" /> : 'Search'}
            </button>
          </div>
        </form>

        {/* Source Filter & Radius Toggle Row */}
        <div className="flex flex-wrap items-center justify-between gap-3 text-xs text-zinc-600 dark:text-zinc-400">
          <div className="flex flex-wrap items-center gap-3">
            <div className="inline-flex rounded-lg border border-zinc-200 dark:border-zinc-800 overflow-hidden">
              {(
                [
                  ['all', 'All Sellers'],
                  ['surplus', 'Factory Surplus'],
                  ['dealers', 'Dealers'],
                  ['repair_shops', 'Repair Shops'],
                ] as const
              ).map(([key, label]) => (
                <button
                  key={key}
                  type="button"
                  onClick={() => {
                    setSourceFilter(key);
                    setSurplusOnly(key === 'surplus');
                  }}
                  className={`px-3 py-1.5 font-medium transition-colors whitespace-nowrap cursor-pointer ${
                    sourceFilter === key
                      ? 'bg-[#09090B] text-[#F4F4F2] dark:bg-[#B8F34A] dark:text-[#09090B]'
                      : 'bg-white dark:bg-[#111317] text-zinc-600 dark:text-zinc-300 hover:bg-zinc-50 dark:hover:bg-zinc-800/60'
                  }`}
                >
                  {label}
                </button>
              ))}
            </div>

            <button
              type="button"
              onClick={() => setNearbyOnly((v) => !v)}
              disabled={isStatewideDefault}
              title={
                isStatewideDefault
                  ? 'Detect GPS or choose any district above to filter by 5–100 km radius'
                  : undefined
              }
              className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border text-xs font-semibold transition-colors whitespace-nowrap ${
                isStatewideDefault ? 'opacity-70 cursor-default' : 'cursor-pointer'
              } ${
                effectiveNearbyOnly
                  ? 'border-[#09090B] dark:border-[#B8F34A] bg-zinc-100 dark:bg-[#B8F34A]/15 text-[#09090B] dark:text-[#B8F34A]'
                  : 'border-zinc-200 dark:border-zinc-800 bg-white dark:bg-[#111317] text-zinc-600 dark:text-zinc-400'
              }`}
            >
              <MapPin className="w-3.5 h-3.5" />
              {effectiveNearbyOnly ? `Within ${radiusKm} km only` : 'All 36 Maharashtra districts'}
            </button>
          </div>

          <span className="font-mono tabular-nums">
            {enrichedResults.length} matching {enrichedResults.length === 1 ? 'part' : 'parts'}
          </span>
        </div>

        {/* Supplier Quality, Reliability & ISO Certification Filter Bar */}
        <div className="flex flex-wrap items-center justify-between gap-3 text-xs bg-white dark:bg-[#111317] p-2.5 rounded-xl border border-zinc-200 dark:border-zinc-800">
          <div className="flex flex-wrap items-center gap-2.5">
            {/* Prioritize ISO Certified Vendors Button */}
            <button
              type="button"
              onClick={() => setIsoOnly((v) => !v)}
              className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border text-xs font-semibold transition-colors whitespace-nowrap cursor-pointer ${
                isoOnly
                  ? 'border-[#09090B] dark:border-[#B8F34A] bg-[#09090B] text-[#F4F4F2] dark:bg-[#B8F34A] dark:text-[#09090B]'
                  : 'border-zinc-200 dark:border-zinc-800 bg-zinc-50 dark:bg-[#18181B] text-zinc-700 dark:text-zinc-300 hover:border-zinc-400 dark:hover:border-zinc-600'
              }`}
            >
              <ShieldCheck className={`w-3.5 h-3.5 ${isoOnly ? 'text-[#B8F34A] dark:text-[#09090B]' : 'text-emerald-600 dark:text-[#B8F34A]'}`} />
              <span>Prioritize ISO Certified Vendors</span>
              {isoOnly && <span className="text-[10px] opacity-80">· Active</span>}
            </button>

            {/* Minimum Quality & Reliability Rating Segmented Filter */}
            <div className="inline-flex items-center rounded-lg border border-zinc-200 dark:border-zinc-800 overflow-hidden bg-zinc-50 dark:bg-[#18181B]">
              <span className="px-2.5 py-1.5 text-[11px] font-medium text-zinc-500 dark:text-zinc-400 border-r border-zinc-200 dark:border-zinc-800 flex items-center gap-1 shrink-0">
                <Star className="w-3 h-3 text-amber-500 fill-amber-500" />
                Reliability:
              </span>
              {(
                [
                  [0, 'All Ratings'],
                  [4.5, '4.5+ ★ High Reliability'],
                  [4.8, '4.8+ ★ Top Tier'],
                ] as const
              ).map(([val, label]) => (
                <button
                  key={val}
                  type="button"
                  onClick={() => setMinRating(val)}
                  className={`px-2.5 py-1.5 text-xs font-medium transition-colors whitespace-nowrap cursor-pointer ${
                    minRating === val
                      ? 'bg-[#09090B] text-[#F4F4F2] dark:bg-[#B8F34A] dark:text-[#09090B] font-semibold'
                      : 'text-zinc-600 dark:text-zinc-300 hover:bg-zinc-100 dark:hover:bg-zinc-800'
                  }`}
                >
                  {label}
                </button>
              ))}
            </div>

            {/* Sort Order Selector */}
            <div className="inline-flex items-center gap-1.5 text-xs">
              <span className="text-zinc-500 dark:text-zinc-400">Sort:</span>
              <select
                value={sortBy}
                onChange={(e) => setSortBy(e.target.value as 'relevance' | 'rating' | 'distance' | 'price')}
                aria-label="Sort parts and suppliers"
                className="px-2.5 py-1.5 rounded-lg border border-zinc-200 dark:border-zinc-800 bg-zinc-50 dark:bg-[#18181B] text-xs font-medium text-[#09090B] dark:text-[#F4F4F2] focus:outline-none focus:border-[#09090B] dark:focus:border-[#B8F34A] cursor-pointer"
              >
                <option value="relevance">Best Fit Match</option>
                <option value="rating">Highest Supplier Rating</option>
                <option value="distance">Nearest Distance</option>
                <option value="price">Lowest Price</option>
              </select>
            </div>
          </div>

          {(isoOnly || minRating > 0 || sortBy !== 'relevance') && (
            <button
              type="button"
              onClick={() => {
                setIsoOnly(false);
                setMinRating(0);
                setSortBy('relevance');
              }}
              className="text-xs text-zinc-500 dark:text-zinc-400 hover:text-rose-600 dark:hover:text-rose-400 underline cursor-pointer whitespace-nowrap"
            >
              Reset Quality Filters
            </button>
          )}
        </div>

        {/* Clean Detected Spec Summary (when searching) */}
        {intent && activeQuery.trim().length > 0 && (
          <div className="px-4 py-3 rounded-xl bg-white dark:bg-[#111317] border border-zinc-200 dark:border-zinc-800 text-xs flex flex-wrap items-center gap-x-5 gap-y-1.5 text-zinc-600 dark:text-zinc-400">
            <span className="font-semibold text-[#09090B] dark:text-[#F4F4F2]">Matched specs:</span>
            {intent.detectedMpnOrSku && (
              <span>
                Part No: <strong className="font-mono text-[#09090B] dark:text-[#B8F34A]">{intent.detectedMpnOrSku}</strong>
              </span>
            )}
            {intent.detectedCategory && (
              <span>
                Type: <strong className="text-[#09090B] dark:text-[#F4F4F2]">{intent.detectedCategory}</strong>
              </span>
            )}
            {intent.detectedDimensionsMm && (
              <span>
                Size:{' '}
                <strong className="font-mono text-[#09090B] dark:text-[#F4F4F2]">
                  {intent.detectedDimensionsMm.id}×{intent.detectedDimensionsMm.od}×{intent.detectedDimensionsMm.width} mm
                </strong>
              </span>
            )}
            {Object.entries(intent.detectedSpecs).map(([k, v]) => (
              <span key={k}>
                {k}: <strong className="font-mono text-[#09090B] dark:text-[#F4F4F2]">{v}</strong>
              </span>
            ))}
          </div>
        )}
      </div>

      {/* Results List */}
      {enrichedResults.length === 0 ? (
        <div className="p-10 text-center rounded-xl bg-white dark:bg-[#111317] border border-zinc-200 dark:border-zinc-800 space-y-3">
          <p className="text-base font-semibold text-[#09090B] dark:text-[#F4F4F2]">
            No ready stock found within {radiusKm} km of {locationLabel}.
          </p>
          <p className="text-sm text-zinc-500 dark:text-zinc-400 max-w-lg mx-auto">
            {closestAvailableKm !== null
              ? `The nearest stocked seller for this search is ~${closestAvailableKm} km away.`
              : 'Try clearing a filter or searching across all Maharashtra industrial hubs.'}
          </p>
          <div className="flex flex-wrap items-center justify-center gap-2.5 pt-2">
            {closestAvailableKm !== null && closestAvailableKm <= 100 && radiusKm < Math.ceil(closestAvailableKm / 5) * 5 && (
              <button
                type="button"
                onClick={() => setRadiusKm(Math.min(100, Math.ceil(closestAvailableKm / 5) * 5 + 5))}
                className="px-4 py-2 rounded-lg bg-[#09090B] dark:bg-[#B8F34A] text-[#F4F4F2] dark:text-[#09090B] text-sm font-semibold cursor-pointer"
              >
                Expand Radius to {Math.min(100, Math.ceil(closestAvailableKm / 5) * 5 + 5)} km
              </button>
            )}
            {nearbyOnly && (
              <button
                type="button"
                onClick={() => setNearbyOnly(false)}
                className="px-4 py-2 rounded-lg border border-zinc-300 dark:border-zinc-700 text-sm font-semibold text-[#09090B] dark:text-[#F4F4F2] cursor-pointer"
              >
                Show All Maharashtra Stock
              </button>
            )}
            <button
              type="button"
              onClick={() => {
                setQueryInput('');
                setActiveQuery('');
                setDepartment('All');
                setCategory('All');
                setSourceFilter('all');
                setSurplusOnly(false);
                setIsoOnly(false);
                setMinRating(0);
                setSortBy('relevance');
                setRadiusKm(50);
              }}
              className="px-4 py-2 rounded-lg border border-zinc-300 dark:border-zinc-700 text-sm font-semibold text-zinc-600 dark:text-zinc-300 cursor-pointer"
            >
              Reset Filters
            </button>
          </div>
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-5">
          {enrichedResults.map((res) => {
            const { part } = res;
            const isSaved = savedPartIds.includes(part.id);
            const isCompared = comparePartIds.includes(part.id);
            const conf = CONFIDENCE_COPY[res.compatibilityConfidence];
            const visibleOffers = nearbyOnly ? res.radiusOffers : res.sourceMatchedOffers;

            return (
              <article
                key={part.id}
                className="group rounded-xl bg-white dark:bg-[#111317] border border-zinc-200 dark:border-zinc-800 overflow-hidden transition-colors hover:border-zinc-300 dark:hover:border-zinc-700"
              >
                <div className="grid grid-cols-1 lg:grid-cols-12">
                  {/* Studio Photo + Instant 2D Diagram Toggle */}
                  <div className="lg:col-span-3 border-b lg:border-b-0 lg:border-r border-zinc-200 dark:border-zinc-800 flex flex-col justify-between bg-zinc-50/50 dark:bg-[#09090B]">
                    <PartVisual part={part} className="w-full h-48 lg:h-full min-h-[200px]" allowToggle />
                  </div>

                  {/* Specs, Fitment Checklist & Actions */}
                  <div className="lg:col-span-5 p-5 space-y-3 border-b lg:border-b-0 lg:border-r border-zinc-200 dark:border-zinc-800">
                    <div className="flex items-start justify-between gap-3">
                      <div>
                        <div className="text-xs text-zinc-500 dark:text-zinc-400">
                          {part.department ?? part.category} · {part.subType} · {part.manufacturer}
                        </div>
                        <button
                          type="button"
                          onClick={() => onInspectPart(part)}
                          className="text-left font-display text-lg font-bold text-[#09090B] dark:text-[#F4F4F2] hover:text-zinc-700 dark:hover:text-[#B8F34A] transition-colors mt-0.5 cursor-pointer"
                        >
                          {part.name}
                        </button>
                      </div>
                      {activeQuery.trim().length > 0 && (
                        <div className="text-right shrink-0">
                          <div className="font-mono text-lg font-bold text-[#09090B] dark:text-[#B8F34A] tabular-nums">
                            {res.matchPercentage}%
                          </div>
                          <div className="text-[11px] text-zinc-500 dark:text-zinc-400">fit</div>
                        </div>
                      )}
                    </div>

                    <div className="text-xs font-mono text-zinc-700 dark:text-zinc-300">
                      Part No: <strong>{part.mpn}</strong> · {part.dimensionsSummary}
                    </div>

                    <p className="text-xs text-zinc-600 dark:text-zinc-400 leading-relaxed">
                      {part.description}
                    </p>

                    {/* Quick Fitment Checklist */}
                    {part.fitmentChecklist && part.fitmentChecklist.length > 0 && (
                      <div className="pt-2 border-t border-zinc-100 dark:border-zinc-800/80 space-y-1 text-xs">
                        <div className="flex items-center gap-1.5 text-zinc-500 dark:text-zinc-400 font-medium">
                          <Ruler className="w-3.5 h-3.5" />
                          Key Fitment Checks
                        </div>
                        <div className="text-zinc-700 dark:text-zinc-300 font-mono text-[11px] leading-relaxed">
                          {part.fitmentChecklist.slice(0, 3).join(' · ')}
                        </div>
                      </div>
                    )}

                    {/* ISO Certification & Top Vendor Trust Indicator */}
                    {res.hasIsoOffer && (
                      <div className="pt-2 border-t border-zinc-100 dark:border-zinc-800/80 flex items-center gap-1.5 text-xs text-emerald-700 dark:text-[#B8F34A] font-medium">
                        <ShieldCheck className="w-3.5 h-3.5 shrink-0" />
                        <span>
                          ISO certified vendor stocked
                          {res.bestRating >= 4.5 ? ` · Rated ${res.bestRating.toFixed(1)} ★` : ''}
                        </span>
                      </div>
                    )}

                    {activeQuery.trim().length > 0 && (
                      <div className="pt-2 border-t border-zinc-100 dark:border-zinc-800/80 space-y-1 text-xs">
                        <div className={`font-semibold ${conf.tone}`}>{conf.label}</div>
                        {res.matchingSpecs.length > 0 && (
                          <div className="flex items-start gap-1.5 text-emerald-700 dark:text-emerald-400">
                            <CheckCircle2 className="w-3.5 h-3.5 mt-0.5 shrink-0" />
                            <span>
                              Matches: {res.matchingSpecs.map((m) => `${m.attribute}: ${m.actual}`).join(' · ')}
                            </span>
                          </div>
                        )}
                        {res.differences.length > 0 && (
                          <div className="flex items-start gap-1.5 text-amber-700 dark:text-amber-400">
                            <AlertCircle className="w-3.5 h-3.5 mt-0.5 shrink-0" />
                            <span>
                              Check before fitting:{' '}
                              {res.differences.map((d) => `${d.attribute} is ${d.actual} (asked ${d.requested})`).join(' · ')}
                            </span>
                          </div>
                        )}
                      </div>
                    )}

                    <div className="flex flex-wrap items-center gap-2 pt-2">
                      <button
                        type="button"
                        onClick={() => onInspectPart(part)}
                        className="px-3 py-1.5 rounded-md border border-zinc-200 dark:border-zinc-700 text-xs font-semibold text-[#09090B] dark:text-zinc-200 hover:border-[#09090B] dark:hover:border-[#B8F34A] whitespace-nowrap cursor-pointer"
                      >
                        2D Diagram & Specs
                      </button>
                      <button
                        type="button"
                        onClick={() => toggleComparePart(part.id)}
                        className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md border text-xs font-semibold whitespace-nowrap cursor-pointer ${
                          isCompared
                            ? 'border-[#09090B] dark:border-[#B8F34A] bg-zinc-100 dark:bg-[#B8F34A]/10 text-[#09090B] dark:text-[#B8F34A]'
                            : 'border-zinc-200 dark:border-zinc-700 text-zinc-600 dark:text-zinc-300 hover:border-[#09090B] dark:hover:border-[#B8F34A]'
                        }`}
                      >
                        <GitCompare className="w-3.5 h-3.5" />
                        {isCompared ? 'Compared' : 'Compare'}
                      </button>
                      <button
                        type="button"
                        onClick={() => void toggleSavePart(part)}
                        className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md border border-zinc-200 dark:border-zinc-700 text-xs font-semibold text-zinc-600 dark:text-zinc-300 hover:border-[#09090B] dark:hover:border-[#B8F34A] whitespace-nowrap cursor-pointer"
                      >
                        {isSaved ? (
                          <BookmarkCheck className="w-3.5 h-3.5 text-[#09090B] dark:text-[#B8F34A]" />
                        ) : (
                          <Bookmark className="w-3.5 h-3.5" />
                        )}
                        {isSaved ? 'Saved' : 'Save'}
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          const bestOffer = visibleOffers[0];
                          addPartToCart(part, {
                            quantity: 1,
                            preferredSupplierId: bestOffer?.supplierId,
                            preferredSupplierName: bestOffer?.supplierName,
                          });
                        }}
                        className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md border border-[#09090B]/20 dark:border-[#B8F34A]/40 bg-[#B8F34A]/20 dark:bg-[#B8F34A]/15 text-[#09090B] dark:text-[#B8F34A] hover:bg-[#B8F34A]/35 text-xs font-semibold whitespace-nowrap cursor-pointer"
                      >
                        <ShoppingCart className="w-3.5 h-3.5" />
                        Add to Cart
                      </button>
                      <button
                        type="button"
                        onClick={() => onOpenRfq(part)}
                        className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md bg-[#09090B] hover:bg-zinc-800 dark:bg-[#B8F34A] dark:hover:brightness-95 text-[#F4F4F2] dark:text-[#09090B] text-xs font-semibold whitespace-nowrap cursor-pointer"
                      >
                        <FileText className="w-3.5 h-3.5" />
                        Request Quote
                      </button>
                    </div>
                  </div>

                  {/* Nearby Stock Ranked by Distance & Drive ETA */}
                  <div className="lg:col-span-4 p-5 bg-zinc-50/40 dark:bg-[#09090B]/60 flex flex-col justify-between space-y-3">
                    <div className="space-y-2.5">
                      <div className="flex items-center justify-between text-xs">
                        <span className="font-semibold text-[#09090B] dark:text-[#F4F4F2]">
                          {nearbyOnly
                            ? `Nearby Stock · Within ${radiusKm} km (${visibleOffers.length})`
                            : `Available Stock (${visibleOffers.length})`}
                        </span>
                        <span className="font-mono text-zinc-500 dark:text-zinc-400 tabular-nums">
                          Est. ₹{part.referencePriceInr.toLocaleString('en-IN')}/{part.unit}
                        </span>
                      </div>

                      {visibleOffers.length === 0 ? (
                        <div className="text-xs text-zinc-500 dark:text-zinc-400 py-4">
                          No stock within {radiusKm} km. Request a quote to source from nearby districts.
                        </div>
                      ) : (
                        <div className="divide-y divide-zinc-200/70 dark:divide-zinc-800">
                          {visibleOffers.slice(0, 3).map((offer) => {
                            const etaMins = offer.distanceKm !== null ? estimatePickupMinutes(offer.distanceKm) : null;
                            const cleanSellerName = offer.supplierName
                              .replace(/\s*\[DEMO[^\]]*\]/gi, '')
                              .trim();
                            const freshnessTone =
                              offer.freshnessState === 'confirmed_recently'
                                ? 'text-emerald-700 dark:text-[#B8F34A]'
                                : offer.freshnessState === 'stale' || offer.freshnessState === 'out_of_stock'
                                  ? 'text-rose-700 dark:text-rose-400'
                                  : 'text-amber-700 dark:text-amber-400';
                            return (
                              <div key={offer.inventoryId} className="py-2.5 first:pt-0 last:pb-0 space-y-1">
                                <div className="flex items-start justify-between gap-2">
                                  <div className="text-xs font-semibold text-[#09090B] dark:text-[#F4F4F2] leading-snug">
                                    {offer.supplierType === 'repair_shop' ? (
                                      <Wrench className="w-3.5 h-3.5 text-emerald-600 dark:text-[#B8F34A] inline mr-1 -mt-0.5" />
                                    ) : offer.isSurplus ? (
                                      <Factory className="w-3.5 h-3.5 text-amber-600 dark:text-amber-400 inline mr-1 -mt-0.5" />
                                    ) : null}
                                    {cleanSellerName}
                                    {offer.isDemo && (
                                      <span className="ml-1.5 font-mono text-[10px] font-normal text-zinc-500 dark:text-zinc-400">
                                        · Demo sample
                                      </span>
                                    )}
                                  </div>
                                  <div className="font-mono text-xs font-bold text-[#09090B] dark:text-[#F4F4F2] shrink-0 tabular-nums">
                                    ₹{offer.unitPriceInr.toLocaleString('en-IN')}
                                  </div>
                                </div>
                                <div className="text-[11px] text-zinc-500 dark:text-zinc-400 flex flex-wrap items-center gap-x-1.5">
                                  <span>
                                    {offer.supplierType === 'repair_shop'
                                      ? 'Repair Bay'
                                      : offer.supplierType === 'participating_factory'
                                        ? 'Factory Surplus'
                                        : 'Local Dealer'}
                                  </span>
                                  <span>·</span>
                                  <span>{offer.industrialAreaName}</span>
                                  {offer.distanceKm !== null && (
                                    <>
                                      <span>·</span>
                                      <span className="font-mono font-semibold text-[#09090B] dark:text-[#B8F34A] tabular-nums">
                                        {offer.distanceKm} km
                                      </span>
                                    </>
                                  )}
                                  {etaMins !== null && (
                                    <span className="inline-flex items-center gap-0.5 font-mono tabular-nums">
                                      <Clock className="w-3 h-3" /> ~{etaMins}m
                                    </span>
                                  )}
                                </div>
                                <div
                                  className="flex flex-wrap items-center gap-x-2 text-[11px]"
                                  title={
                                    offer.isDemo
                                      ? 'Simulated demo supplier metrics — not real certified audit scores.'
                                      : 'Supplier quality and certification record.'
                                  }
                                >
                                  <span className="font-semibold text-amber-700 dark:text-amber-400 flex items-center gap-0.5 font-mono tabular-nums">
                                    <Star className="w-3 h-3 fill-amber-500 text-amber-500" />
                                    {(offer.qualityRating ?? 4.5).toFixed(1)}
                                  </span>
                                  <span className="text-zinc-400">·</span>
                                  <span className="font-mono text-zinc-600 dark:text-zinc-300 tabular-nums">
                                    {offer.onTimeDeliveryRate ?? 95}% on-time
                                  </span>
                                  {offer.isIsoCertified && (
                                    <>
                                      <span className="text-zinc-400">·</span>
                                      <span className="inline-flex items-center gap-1 text-emerald-700 dark:text-[#B8F34A] font-medium font-mono text-[10px]">
                                        <ShieldCheck className="w-3 h-3 shrink-0" />
                                        {offer.isoCertifications?.[0] ?? 'ISO 9001:2015'}
                                      </span>
                                    </>
                                  )}
                                  {offer.isDemo && (
                                    <span className="font-mono text-[9px] font-semibold uppercase tracking-wide text-amber-700 dark:text-amber-400">
                                      [Simulated demo metric]
                                    </span>
                                  )}
                                </div>
                                <div className="flex flex-wrap items-center justify-between gap-2 text-[11px]">
                                  <span className="font-mono tabular-nums">
                                    <span className="text-zinc-600 dark:text-zinc-300">
                                      {INVENTORY_STATUS_LABELS[offer.status]} ({offer.quantity} {part.unit})
                                    </span>
                                    <span className="text-zinc-400"> · </span>
                                    <span className={`font-medium ${freshnessTone}`}>{offer.freshnessLabel}</span>
                                  </span>
                                  <div className="flex items-center gap-2.5 shrink-0">
                                    {onOpenExpressHold && offer.quantity > 0 && offer.status !== 'out_of_stock' && (
                                      <button
                                        type="button"
                                        onClick={() => onOpenExpressHold(part, offer)}
                                        className="inline-flex items-center gap-1 font-semibold text-[#09090B] dark:text-[#B8F34A] hover:underline cursor-pointer"
                                      >
                                        <Zap className="w-3 h-3" />
                                        45m Hold
                                      </button>
                                    )}
                                    {offer.isSurplus && (
                                      <button
                                        type="button"
                                        onClick={() => onOpenSurplusRequest(part, offer)}
                                        className="font-semibold text-amber-700 dark:text-amber-400 hover:underline cursor-pointer"
                                      >
                                        Surplus →
                                      </button>
                                    )}
                                  </div>
                                </div>
                              </div>
                            );
                          })}
                        </div>
                      )}
                    </div>

                    <div className="text-[11px] text-zinc-500 dark:text-zinc-400 pt-2 border-t border-zinc-200/70 dark:border-zinc-800 flex items-center justify-between">
                      <span>Verified Local Network</span>
                      <span className="font-mono">SKU {part.sku}</span>
                    </div>
                  </div>
                </div>
              </article>
            );
          })}
        </div>
      )}
    </div>
  );
}
