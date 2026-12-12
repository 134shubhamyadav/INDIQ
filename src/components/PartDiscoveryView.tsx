import { useEffect, useState } from 'react';
import {
  AlertCircle,
  Bookmark,
  BookmarkCheck,
  CheckCircle2,
  Factory,
  FileText,
  GitCompare,
  Loader2,
  MapPin,
  Search,
  Sparkles,
} from 'lucide-react';
import { useIndiq } from '../context/IndiqContext';
import { MAHARASHTRA_DISTRICTS } from '../data/maharashtraAreas';
import { runMultiStagePartMatching } from '../lib/matchingEngine';
import {
  ALL_PART_CATEGORIES,
  INVENTORY_STATUS_LABELS,
  type CatalogPart,
  type CompatibilityConfidence,
  type NearbySupplierOffer,
  type ParsedSearchIntent,
  type PartCategory,
  type PartMatchResult,
} from '../types/indiq';
import { PartVisual } from './PartVisual';

interface PartDiscoveryViewProps {
  initialQuery?: string;
  initialDistrict?: string;
  surplusOnlyDefault?: boolean;
  onInspectPart: (part: CatalogPart) => void;
  onOpenRfq: (part: CatalogPart) => void;
  onOpenSurplusRequest: (part: CatalogPart, offer: NearbySupplierOffer) => void;
  onOpenCompare: () => void;
}

const CONFIDENCE_COPY: Record<CompatibilityConfidence, { label: string; tone: string }> = {
  exact_verified: {
    label: 'Exact Spec / Part Number Match',
    tone: 'text-emerald-700 dark:text-emerald-400',
  },
  dimensional_match_verify_seal: {
    label: 'Dimensions Match · Verify Seal & Clearance',
    tone: 'text-amber-700 dark:text-amber-400',
  },
  functional_alternative_review: {
    label: 'Cross-Reference Alternative · Engineering Review Required',
    tone: 'text-amber-700 dark:text-amber-400',
  },
  partial_spec_match: {
    label: 'Partial Specification Match · Confirm Datasheet',
    tone: 'text-slate-600 dark:text-slate-400',
  },
};

export function PartDiscoveryView({
  initialQuery = '',
  initialDistrict = 'All',
  surplusOnlyDefault = false,
  onInspectPart,
  onOpenRfq,
  onOpenSurplusRequest,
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

  const [queryInput, setQueryInput] = useState(initialQuery);
  const [activeQuery, setActiveQuery] = useState(initialQuery);
  const [category, setCategory] = useState<PartCategory | 'All'>('All');
  const [district, setDistrict] = useState<string>(initialDistrict);
  const [surplusOnly, setSurplusOnly] = useState<boolean>(surplusOnlyDefault);
  const [searching, setSearching] = useState(false);

  const [intent, setIntent] = useState<ParsedSearchIntent | null>(null);
  const [results, setResults] = useState<PartMatchResult[]>([]);

  useEffect(() => {
    setQueryInput(initialQuery);
    setActiveQuery(initialQuery);
  }, [initialQuery]);

  useEffect(() => {
    setDistrict(initialDistrict);
  }, [initialDistrict]);

  useEffect(() => {
    setSurplusOnly(surplusOnlyDefault);
  }, [surplusOnlyDefault]);

  useEffect(() => {
    let cancelled = false;

    const executeSearch = async () => {
      setSearching(true);
      const localFallback = () =>
        runMultiStagePartMatching({
          query: activeQuery,
          categoryFilter: category,
          districtFilter: district,
          parts: catalogParts,
          suppliers,
          inventory,
          maxResults: 40,
        });

      // Use backend /api/parts/match when user enters a natural-language query so server-side AI parsing can enrich intent
      if (activeQuery.trim().length > 0) {
        try {
          const res = await fetch('/api/parts/match', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
              query: activeQuery,
              category,
              district,
              maxResults: 40,
            }),
          });
          if (res.ok) {
            const payload = (await res.json()) as {
              intent: ParsedSearchIntent;
              results: PartMatchResult[];
            };
            // Re-run locally with the server's parsed intent so live Firestore customParts/inventory are included
            const merged = runMultiStagePartMatching({
              query: activeQuery,
              categoryFilter: category,
              districtFilter: district,
              parts: catalogParts,
              suppliers,
              inventory,
              parsedIntentOverride: payload.intent,
              maxResults: 40,
            });
            if (!cancelled) {
              setIntent(merged.intent);
              setResults(merged.results);
              setSearching(false);
            }
            return;
          }
        } catch {
          // fall back cleanly to local deterministic engine
        }
      }

      const fallback = localFallback();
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
  }, [activeQuery, category, district, catalogParts, suppliers, inventory]);

  const filteredResults = surplusOnly
    ? results.filter((r) => r.nearbySuppliers.some((s) => s.isSurplus))
    : results;

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setActiveQuery(queryInput.trim());
  };

  return (
    <div className="max-w-7xl mx-auto px-6 lg:px-8 py-8 space-y-6">
      {/* Header & Search Controls */}
      <div className="space-y-4">
        <div className="flex flex-col md:flex-row md:items-end justify-between gap-4">
          <div>
            <h1 className="font-display text-2xl sm:text-3xl font-bold tracking-tight text-[#0F172A] dark:text-white">
              {surplusOnly ? 'Factory-to-Factory Surplus Discovery' : 'AI Spare-Part Discovery & Catalog'}
            </h1>
            <p className="text-sm text-slate-600 dark:text-slate-400 mt-1">
              Search by SKU, OEM part number, dimensions (e.g. <span className="font-mono">25x52x15</span>), or natural maintenance query.
            </p>
          </div>
          {comparePartIds.length > 0 && (
            <button
              type="button"
              onClick={onOpenCompare}
              className="inline-flex items-center gap-2 px-4 py-2 rounded-lg border border-[#0284C7] text-[#0284C7] dark:text-[#38BDF8] text-sm font-semibold hover:bg-[#0284C7]/5 transition-colors cursor-pointer shrink-0"
            >
              <GitCompare className="w-4 h-4" />
              Compare Matrix ({comparePartIds.length})
            </button>
          )}
        </div>

        <form onSubmit={handleSubmit} className="grid grid-cols-1 lg:grid-cols-12 gap-3">
          <div className="lg:col-span-6 flex items-center bg-white dark:bg-[#111A2E] border border-slate-200 dark:border-slate-800 rounded-lg px-3 focus-within:border-[#0284C7]">
            <Search className="w-4 h-4 text-slate-400 shrink-0" />
            <input
              type="text"
              value={queryInput}
              onChange={(e) => setQueryInput(e.target.value)}
              placeholder="e.g. Need a 6205 bearing urgently in Pune, or 4WE6 directional valve"
              className="w-full px-3 py-2.5 bg-transparent text-sm text-[#0F172A] dark:text-white placeholder:text-slate-400 focus:outline-none"
            />
            {queryInput && (
              <button
                type="button"
                onClick={() => {
                  setQueryInput('');
                  setActiveQuery('');
                }}
                className="text-xs text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 px-1.5 cursor-pointer"
              >
                Clear
              </button>
            )}
          </div>

          <div className="lg:col-span-2">
            <select
              value={category}
              onChange={(e) => setCategory(e.target.value as PartCategory | 'All')}
              aria-label="Filter by part category"
              className="w-full px-3 py-2.5 rounded-lg bg-white dark:bg-[#111A2E] border border-slate-200 dark:border-slate-800 text-sm text-[#0F172A] dark:text-white focus:outline-none focus:border-[#0284C7]"
            >
              <option value="All">All 15 Categories</option>
              {ALL_PART_CATEGORIES.map((c) => (
                <option key={c} value={c}>
                  {c}
                </option>
              ))}
            </select>
          </div>

          <div className="lg:col-span-2">
            <select
              value={district}
              onChange={(e) => setDistrict(e.target.value)}
              aria-label="Filter by Maharashtra district"
              className="w-full px-3 py-2.5 rounded-lg bg-white dark:bg-[#111A2E] border border-slate-200 dark:border-slate-800 text-sm text-[#0F172A] dark:text-white focus:outline-none focus:border-[#0284C7]"
            >
              <option value="All">All Maharashtra</option>
              {MAHARASHTRA_DISTRICTS.map((d) => (
                <option key={d} value={d}>
                  {d}
                </option>
              ))}
            </select>
          </div>

          <div className="lg:col-span-2 flex gap-2">
            <button
              type="submit"
              disabled={searching}
              className="flex-1 inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-lg bg-[#0F2C59] hover:bg-[#173D7A] dark:bg-[#0284C7] dark:hover:bg-[#0369A1] text-white text-sm font-semibold transition-colors cursor-pointer disabled:opacity-60"
            >
              {searching ? <Loader2 className="w-4 h-4 animate-spin" /> : 'Match'}
            </button>
          </div>
        </form>

        <div className="flex flex-wrap items-center justify-between gap-3 text-xs text-slate-600 dark:text-slate-400">
          <div className="flex flex-wrap items-center gap-4">
            <label className="inline-flex items-center gap-2 cursor-pointer select-none font-medium text-slate-700 dark:text-slate-300">
              <input
                type="checkbox"
                checked={surplusOnly}
                onChange={(e) => setSurplusOnly(e.target.checked)}
                className="rounded border-slate-300 text-[#0284C7] focus:ring-[#0284C7]"
              />
              Factory-to-Factory Surplus Stock Only
            </label>
            <span className="font-mono tabular-nums">
              Showing {filteredResults.length} of {catalogParts.length} catalog parts
            </span>
          </div>

          {intent && activeQuery.trim() && (
            <div className="inline-flex items-center gap-1.5 text-slate-500 dark:text-slate-400">
              <Sparkles className="w-3.5 h-3.5 text-[#0284C7] dark:text-[#38BDF8]" />
              <span>{intent.aiNote}</span>
            </div>
          )}
        </div>

        {/* Parsed Intent Breakdown Strip */}
        {intent && activeQuery.trim().length > 0 && (
          <div className="p-4 rounded-xl bg-white dark:bg-[#111A2E] border border-slate-200 dark:border-slate-800 text-xs flex flex-wrap items-center gap-x-6 gap-y-2">
            <span className="font-semibold text-[#0F172A] dark:text-white uppercase tracking-wider">
              Parsed Query Specs:
            </span>
            {intent.detectedMpnOrSku && (
              <span>
                MPN/SKU: <strong className="font-mono text-[#0284C7] dark:text-[#38BDF8]">{intent.detectedMpnOrSku}</strong>
              </span>
            )}
            {intent.detectedCategory && (
              <span>
                Category: <strong className="text-[#0F172A] dark:text-white">{intent.detectedCategory}</strong>
              </span>
            )}
            {intent.detectedDimensionsMm && (
              <span>
                Dimensions:{' '}
                <strong className="font-mono text-[#0F172A] dark:text-white">
                  {intent.detectedDimensionsMm.id}×{intent.detectedDimensionsMm.od}×{intent.detectedDimensionsMm.width} mm
                </strong>
              </span>
            )}
            {intent.detectedLocation && (
              <span className="inline-flex items-center gap-1">
                <MapPin className="w-3.5 h-3.5 text-[#0284C7]" />
                Proximity Origin: <strong className="text-[#0F172A] dark:text-white">{intent.detectedLocation.label}</strong>
              </span>
            )}
            {intent.detectedUrgency && (
              <span className="font-semibold text-amber-700 dark:text-amber-400">
                Urgent Breakdown Priority Detected
              </span>
            )}
            {Object.entries(intent.detectedSpecs).map(([k, v]) => (
              <span key={k}>
                {k}: <strong className="font-mono text-[#0F172A] dark:text-white">{v}</strong>
              </span>
            ))}
          </div>
        )}
      </div>

      {/* Results List */}
      {filteredResults.length === 0 ? (
        <div className="p-12 text-center rounded-xl bg-white dark:bg-[#111A2E] border border-slate-200 dark:border-slate-800 space-y-3">
          <p className="text-base font-semibold text-[#0F172A] dark:text-white">
            No matching spare parts found for the current filters.
          </p>
          <p className="text-sm text-slate-500 dark:text-slate-400">
            Try clearing the district filter, searching by dimensions (e.g. 25x52x15), or switching off Surplus Only.
          </p>
          <button
            type="button"
            onClick={() => {
              setQueryInput('');
              setActiveQuery('');
              setCategory('All');
              setDistrict('All');
              setSurplusOnly(false);
            }}
            className="px-4 py-2 rounded-lg bg-[#0F2C59] text-white text-sm font-semibold cursor-pointer"
          >
            Reset All Filters
          </button>
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-5">
          {filteredResults.map((res) => {
            const { part } = res;
            const isSaved = savedPartIds.includes(part.id);
            const isCompared = comparePartIds.includes(part.id);
            const conf = CONFIDENCE_COPY[res.compatibilityConfidence];
            const visibleOffers = surplusOnly
              ? res.nearbySuppliers.filter((o) => o.isSurplus)
              : res.nearbySuppliers;

            return (
              <article
                key={part.id}
                className="rounded-xl bg-white dark:bg-[#111A2E] border border-slate-200 dark:border-slate-800 overflow-hidden transition-colors hover:border-slate-300 dark:hover:border-slate-700"
              >
                <div className="grid grid-cols-1 lg:grid-cols-12">
                  {/* Visual */}
                  <div className="lg:col-span-3 border-b lg:border-b-0 lg:border-r border-slate-200 dark:border-slate-800 flex flex-col justify-between bg-slate-50/50 dark:bg-[#0D1628]">
                    <PartVisual part={part} className="w-full h-44 lg:h-full min-h-[176px]" />
                  </div>

                  {/* Specs & Match Explanation */}
                  <div className="lg:col-span-5 p-5 space-y-3 border-b lg:border-b-0 lg:border-r border-slate-200 dark:border-slate-800">
                    <div className="flex items-start justify-between gap-3">
                      <div>
                        <div className="text-xs text-slate-500 dark:text-slate-400 font-mono">
                          {part.category} · {part.manufacturer} · {part.sku}
                          {part.isDemo ? ' · DEMO CATALOG' : ''}
                        </div>
                        <button
                          type="button"
                          onClick={() => onInspectPart(part)}
                          className="text-left font-display text-lg font-bold text-[#0F172A] dark:text-white hover:text-[#0284C7] dark:hover:text-[#38BDF8] transition-colors mt-0.5 cursor-pointer"
                        >
                          {part.name}
                        </button>
                      </div>
                      {activeQuery.trim().length > 0 && (
                        <div className="text-right shrink-0">
                          <div className="font-mono text-xl font-bold text-[#0284C7] dark:text-[#38BDF8] tabular-nums">
                            {res.matchPercentage}%
                          </div>
                          <div className="text-[11px] text-slate-500 dark:text-slate-400">match</div>
                        </div>
                      )}
                    </div>

                    <div className="text-xs font-mono text-slate-700 dark:text-slate-300">
                      MPN: <strong>{part.mpn}</strong> · {part.dimensionsSummary}
                    </div>

                    <p className="text-xs text-slate-600 dark:text-slate-400 leading-relaxed">
                      {part.description}
                    </p>

                    {activeQuery.trim().length > 0 && (
                      <div className="pt-2 border-t border-slate-100 dark:border-slate-800/80 space-y-1.5 text-xs">
                        <div className={`font-semibold ${conf.tone}`}>
                          {res.matchStage} · {conf.label}
                        </div>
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
                              Differences: {res.differences.map((d) => `${d.attribute} is ${d.actual} (requested ${d.requested})`).join(' · ')}
                            </span>
                          </div>
                        )}
                        {res.missingInfo.length > 0 && (
                          <div className="text-slate-500 dark:text-slate-400">
                            Verify before ordering: {res.missingInfo[0]}
                          </div>
                        )}
                      </div>
                    )}

                    <div className="flex flex-wrap items-center gap-2 pt-2">
                      <button
                        type="button"
                        onClick={() => onInspectPart(part)}
                        className="px-3 py-1.5 rounded-md border border-slate-200 dark:border-slate-700 text-xs font-semibold text-[#0F172A] dark:text-slate-200 hover:border-[#0284C7] cursor-pointer"
                      >
                        Specs & Datasheet
                      </button>
                      <button
                        type="button"
                        onClick={() => toggleComparePart(part.id)}
                        className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md border text-xs font-semibold cursor-pointer ${
                          isCompared
                            ? 'border-[#0284C7] bg-[#0284C7]/10 text-[#0284C7] dark:text-[#38BDF8]'
                            : 'border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:border-[#0284C7]'
                        }`}
                      >
                        <GitCompare className="w-3.5 h-3.5" />
                        {isCompared ? 'In Compare' : 'Compare'}
                      </button>
                      <button
                        type="button"
                        onClick={() => void toggleSavePart(part)}
                        className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md border border-slate-200 dark:border-slate-700 text-xs font-semibold text-slate-600 dark:text-slate-300 hover:border-[#0284C7] cursor-pointer"
                      >
                        {isSaved ? (
                          <BookmarkCheck className="w-3.5 h-3.5 text-[#0284C7]" />
                        ) : (
                          <Bookmark className="w-3.5 h-3.5" />
                        )}
                        {isSaved ? 'Saved' : 'Save'}
                      </button>
                      <button
                        type="button"
                        onClick={() => onOpenRfq(part)}
                        className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md bg-[#0F2C59] hover:bg-[#173D7A] dark:bg-[#0284C7] dark:hover:bg-[#0369A1] text-white text-xs font-semibold cursor-pointer"
                      >
                        <FileText className="w-3.5 h-3.5" />
                        Request Quote (RFQ)
                      </button>
                    </div>
                  </div>

                  {/* Nearby Maharashtra Suppliers & Surplus Offers */}
                  <div className="lg:col-span-4 p-5 bg-slate-50/40 dark:bg-[#0D1628]/60 flex flex-col justify-between space-y-3">
                    <div className="space-y-2.5">
                      <div className="flex items-center justify-between text-xs">
                        <span className="font-semibold text-[#0F172A] dark:text-white uppercase tracking-wider">
                          Maharashtra Availability ({visibleOffers.length})
                        </span>
                        <span className="font-mono text-slate-500 dark:text-slate-400">
                          Ref ₹{part.referencePriceInr.toLocaleString('en-IN')}/{part.unit}
                        </span>
                      </div>

                      {visibleOffers.length === 0 ? (
                        <div className="text-xs text-slate-500 dark:text-slate-400 py-4">
                          No stock listed in this district yet. Submit an RFQ to broadcast across Maharashtra suppliers.
                        </div>
                      ) : (
                        <div className="divide-y divide-slate-200/70 dark:divide-slate-800">
                          {visibleOffers.slice(0, 3).map((offer) => (
                            <div key={offer.inventoryId} className="py-2.5 first:pt-0 last:pb-0 space-y-1">
                              <div className="flex items-start justify-between gap-2">
                                <div className="text-xs font-semibold text-[#0F172A] dark:text-white leading-snug">
                                  {offer.isSurplus && (
                                    <Factory className="w-3.5 h-3.5 text-amber-600 dark:text-amber-400 inline mr-1 -mt-0.5" />
                                  )}
                                  {offer.supplierName}
                                </div>
                                <div className="font-mono text-xs font-bold text-[#0F172A] dark:text-white shrink-0 tabular-nums">
                                  ₹{offer.unitPriceInr.toLocaleString('en-IN')}
                                </div>
                              </div>
                              <div className="text-[11px] text-slate-500 dark:text-slate-400">
                                {offer.industrialAreaName}, {offer.district}
                                {offer.distanceKm !== null ? ` · ~${offer.distanceKm} km` : ''} · L{offer.verificationLevel}
                                {offer.isDemo ? ' · DEMO' : ''}
                              </div>
                              <div className="flex items-center justify-between gap-2 text-[11px]">
                                <span className="font-mono text-slate-600 dark:text-slate-300">
                                  {INVENTORY_STATUS_LABELS[offer.status]} ({offer.quantity} qty) · {offer.freshnessLabel}
                                </span>
                                {offer.isSurplus && (
                                  <button
                                    type="button"
                                    onClick={() => onOpenSurplusRequest(part, offer)}
                                    className="font-semibold text-amber-700 dark:text-amber-400 hover:underline shrink-0 cursor-pointer"
                                  >
                                    Request Surplus →
                                  </button>
                                )}
                              </div>
                            </div>
                          ))}
                        </div>
                      )}
                    </div>

                    <div className="text-[11px] text-slate-500 dark:text-slate-400 pt-2 border-t border-slate-200/70 dark:border-slate-800">
                      Source: {part.sourceName} · Updated {part.lastUpdated}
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
