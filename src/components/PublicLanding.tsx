import { useState } from 'react';
import { ArrowRight, Compass, Factory, Layers, MapPin, Search, ShieldCheck } from 'lucide-react';
import { useIndiq } from '../context/IndiqContext';
import { MAHARASHTRA_DISTRICTS, MAHARASHTRA_INDUSTRIAL_AREAS } from '../data/maharashtraAreas';
import { ALL_PART_CATEGORIES } from '../types/indiq';

interface PublicLandingProps {
  onSearch: (query: string, district?: string) => void;
  onNavigate: (
    view: 'discover' | 'parser' | 'alerts' | 'suppliers' | 'surplus' | 'compare' | 'about' | 'auth' | 'workspace'
  ) => void;
}

const EXAMPLE_QUERIES = [
  'Need a 6205 bearing urgently in Pune',
  '25x52x15 deep groove bearing',
  'Hydraulic pump oil seal Viton',
  '7.5 kW IE3 induction motor Chakan',
  'NMRV050 worm gearbox 30:1',
];

export function PublicLanding({ onSearch, onNavigate }: PublicLandingProps) {
  const { catalogParts, suppliers, inventory } = useIndiq();
  const [query, setQuery] = useState('');

  const surplusCount = inventory.filter((i) => i.isSurplus).length;

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    onSearch(query.trim() || '6205 bearing Pune');
  };

  return (
    <div className="bg-[#F8FAFC] dark:bg-[#0B1220] text-[#0F172A] dark:text-[#F8FAFC]">
      {/* Hero Section */}
      <section className="max-w-7xl mx-auto px-6 lg:px-8 pt-14 pb-20 lg:pt-20 lg:pb-24">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-12 lg:gap-10 items-center">
          <div className="lg:col-span-7 space-y-7">
            <div className="text-xs font-mono uppercase tracking-[0.14em] text-[#0284C7] dark:text-[#38BDF8] font-semibold">
              Maharashtra Industrial Intelligence Network · Find. Match. Source.
            </div>

            <h1 className="font-display text-4xl sm:text-5xl lg:text-[3.35rem] font-extrabold tracking-tight leading-[1.08] text-[#0F172A] dark:text-white">
              Stop machine downtime. Match exact spare parts nearby.
            </h1>

            <p className="text-base sm:text-lg text-slate-600 dark:text-slate-300 leading-relaxed max-w-2xl">
              INDIQ connects Maharashtra factories, maintenance engineers, and industrial suppliers
              through specification-verified spare-part matching, MIDC proximity search, and
              factory-to-factory surplus discovery.
            </p>

            {/* Primary Search Input */}
            <form onSubmit={handleSubmit} className="space-y-3 pt-1">
              <div className="flex flex-col sm:flex-row gap-2.5 p-2 rounded-xl bg-white dark:bg-[#111A2E] border border-slate-200 dark:border-slate-800 shadow-sm focus-within:border-[#0284C7] dark:focus-within:border-[#38BDF8] transition-colors">
                <div className="relative flex-1 flex items-center">
                  <Search className="w-5 h-5 text-slate-400 ml-3 shrink-0" />
                  <input
                    type="text"
                    value={query}
                    onChange={(e) => setQuery(e.target.value)}
                    placeholder="Try: 6205 bearing urgently in Pune, or 25x52x15 deep groove..."
                    className="w-full px-3 py-2.5 bg-transparent text-sm sm:text-base text-[#0F172A] dark:text-white placeholder:text-slate-400 focus:outline-none"
                    aria-label="Search industrial spare parts by part number, dimensions, or natural language"
                  />
                </div>
                <button
                  type="submit"
                  className="inline-flex items-center justify-center gap-2 px-6 py-3 rounded-lg bg-[#0F2C59] hover:bg-[#173D7A] dark:bg-[#0284C7] dark:hover:bg-[#0369A1] text-white text-sm font-semibold whitespace-nowrap transition-colors cursor-pointer"
                >
                  Match Spare Part
                  <ArrowRight className="w-4 h-4" />
                </button>
              </div>

              <div className="flex flex-wrap items-center gap-x-2 gap-y-1.5 text-xs text-slate-500 dark:text-slate-400">
                <span className="font-medium text-slate-600 dark:text-slate-300">Quick searches:</span>
                {EXAMPLE_QUERIES.map((example) => (
                  <button
                    key={example}
                    type="button"
                    onClick={() => onSearch(example)}
                    className="px-2.5 py-1 rounded-md border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#111A2E] hover:border-[#0284C7] dark:hover:border-[#38BDF8] text-slate-700 dark:text-slate-300 transition-colors cursor-pointer"
                  >
                    {example}
                  </button>
                ))}
              </div>
            </form>

            {/* Verifiable Platform Composition Metrics */}
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-6 pt-5 border-t border-slate-200 dark:border-slate-800">
              <div>
                <div className="font-mono text-2xl font-bold text-[#0F172A] dark:text-white tabular-nums">
                  {MAHARASHTRA_INDUSTRIAL_AREAS.length}
                </div>
                <div className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                  MIDC Industrial Zones
                </div>
              </div>
              <div>
                <div className="font-mono text-2xl font-bold text-[#0F172A] dark:text-white tabular-nums">
                  {catalogParts.length}
                </div>
                <div className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                  Structured Spare Parts
                </div>
              </div>
              <div>
                <div className="font-mono text-2xl font-bold text-[#0F172A] dark:text-white tabular-nums">
                  {ALL_PART_CATEGORIES.length}
                </div>
                <div className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                  Engineering Categories
                </div>
              </div>
              <div>
                <div className="font-mono text-2xl font-bold text-[#0F172A] dark:text-white tabular-nums">
                  {surplusCount}
                </div>
                <div className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                  Factory Surplus Listings
                </div>
              </div>
            </div>
          </div>

          <div className="lg:col-span-5">
            <div className="rounded-2xl overflow-hidden border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#111A2E] shadow-sm">
              <img
                src="/src/assets/images/hero_industrial_facility_1797065642423.jpg"
                alt="Precision CNC machining and spare parts engineering facility in Maharashtra"
                referrerPolicy="no-referrer"
                className="w-full aspect-[16/11] object-cover"
              />
              <div className="p-5 flex items-center justify-between gap-4 border-t border-slate-200 dark:border-slate-800">
                <div>
                  <div className="text-sm font-semibold text-[#0F172A] dark:text-white">
                    Chakan · Pimpri-Chinchwad · Waluj · Taloja · Butibori
                  </div>
                  <div className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                    Geographic MIDC anchors sourced from official portal references · Demo supplier stock clearly labeled
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => onNavigate('suppliers')}
                  className="shrink-0 text-xs font-semibold text-[#0284C7] dark:text-[#38BDF8] hover:underline cursor-pointer"
                >
                  Open Map →
                </button>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Core Capabilities */}
      <section className="border-t border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0E1729]">
        <div className="max-w-7xl mx-auto px-6 lg:px-8 py-20">
          <div className="max-w-2xl mb-14">
            <div className="text-xs font-mono uppercase tracking-[0.14em] text-slate-500 dark:text-slate-400">
              Engineering-Grade Procurement Intelligence
            </div>
            <h2 className="font-display text-3xl font-bold tracking-tight mt-2 text-[#0F172A] dark:text-white">
              Built for maintenance teams that cannot afford wrong parts.
            </h2>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-10">
            <div className="space-y-3">
              <div className="flex items-center justify-between">
                <span className="font-mono text-sm font-semibold text-[#0284C7] dark:text-[#38BDF8]">01.</span>
                <Layers className="w-5 h-5 text-slate-400" />
              </div>
              <h3 className="font-display text-lg font-bold text-[#0F172A] dark:text-white">
                8-Stage Spec Matching
              </h3>
              <p className="text-sm text-slate-600 dark:text-slate-400 leading-relaxed">
                Matches SKUs, OEM cross-references, exact mm dimensions, trigram similarity, and semantic vectors while surfacing spec differences and missing data honestly.
              </p>
            </div>

            <div className="space-y-3">
              <div className="flex items-center justify-between">
                <span className="font-mono text-sm font-semibold text-[#0284C7] dark:text-[#38BDF8]">02.</span>
                <MapPin className="w-5 h-5 text-slate-400" />
              </div>
              <h3 className="font-display text-lg font-bold text-[#0F172A] dark:text-white">
                MIDC Proximity Search
              </h3>
              <p className="text-sm text-slate-600 dark:text-slate-400 leading-relaxed">
                Calculates Haversine distance across 16 Maharashtra industrial belts—from Bhosari and Chakan to Waluj, Nashik, Taloja, and Butibori.
              </p>
            </div>

            <div className="space-y-3">
              <div className="flex items-center justify-between">
                <span className="font-mono text-sm font-semibold text-[#0284C7] dark:text-[#38BDF8]">03.</span>
                <Factory className="w-5 h-5 text-slate-400" />
              </div>
              <h3 className="font-display text-lg font-bold text-[#0F172A] dark:text-white">
                Factory-to-Factory Surplus
              </h3>
              <p className="text-sm text-slate-600 dark:text-slate-400 leading-relaxed">
                Discover unused sealed spares sitting in nearby participating factories when distributor stock runs out during a critical production line stop.
              </p>
            </div>

            <div className="space-y-3">
              <div className="flex items-center justify-between">
                <span className="font-mono text-sm font-semibold text-[#0284C7] dark:text-[#38BDF8]">04.</span>
                <ShieldCheck className="w-5 h-5 text-slate-400" />
              </div>
              <h3 className="font-display text-lg font-bold text-[#0F172A] dark:text-white">
                Provenance & Stock Freshness
              </h3>
              <p className="text-sm text-slate-600 dark:text-slate-400 leading-relaxed">
                Every stock entry displays its exact confirmation date and flags stale listings rather than pretending unverified stock is live.
              </p>
            </div>
          </div>
        </div>
      </section>

      {/* Maharashtra Industrial Coverage Strip */}
      <section className="border-t border-slate-200 dark:border-slate-800">
        <div className="max-w-7xl mx-auto px-6 lg:px-8 py-20">
          <div className="flex flex-col md:flex-row md:items-end justify-between gap-4 mb-10">
            <div>
              <div className="text-xs font-mono uppercase tracking-[0.14em] text-slate-500 dark:text-slate-400">
                Maharashtra-First Regional Rollout
              </div>
              <h2 className="font-display text-3xl font-bold tracking-tight mt-2 text-[#0F172A] dark:text-white">
                Explore spare availability by industrial corridor
              </h2>
            </div>
            <button
              type="button"
              onClick={() => onNavigate('suppliers')}
              className="inline-flex items-center gap-2 text-sm font-semibold text-[#0284C7] dark:text-[#38BDF8] hover:underline cursor-pointer"
            >
              <Compass className="w-4 h-4" />
              View Interactive Supplier Map ({suppliers.length} listings)
            </button>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            {MAHARASHTRA_DISTRICTS.map((district) => {
              const areas = MAHARASHTRA_INDUSTRIAL_AREAS.filter((a) => a.district === district);
              const distSuppliers = suppliers.filter((s) => s.district === district);
              return (
                <button
                  key={district}
                  type="button"
                  onClick={() => onSearch('', district)}
                  className="text-left p-5 rounded-xl bg-white dark:bg-[#111A2E] border border-slate-200 dark:border-slate-800 hover:border-[#0284C7] dark:hover:border-[#38BDF8] transition-colors cursor-pointer group"
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-display font-bold text-base text-[#0F172A] dark:text-white group-hover:text-[#0284C7] dark:group-hover:text-[#38BDF8] transition-colors">
                      {district}
                    </span>
                    <ArrowRight className="w-4 h-4 text-slate-400 group-hover:translate-x-0.5 transition-transform" />
                  </div>
                  <div className="text-xs text-slate-500 dark:text-slate-400 mt-2 line-clamp-2">
                    {areas.map((a) => a.name).join(' · ')}
                  </div>
                  <div className="mt-4 pt-3 border-t border-slate-100 dark:border-slate-800/80 text-xs font-mono text-slate-600 dark:text-slate-300 tabular-nums">
                    {areas.length} MIDC {areas.length === 1 ? 'zone' : 'zones'} · {distSuppliers.length} demo suppliers
                  </div>
                </button>
              );
            })}
          </div>
        </div>
      </section>

      {/* Honest Provenance & Workspace CTA */}
      <section className="border-t border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0E1729]">
        <div className="max-w-7xl mx-auto px-6 lg:px-8 py-20">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 items-start">
            <div className="lg:col-span-7 space-y-4">
              <div className="text-xs font-mono uppercase tracking-[0.14em] text-amber-600 dark:text-amber-400 font-semibold">
                Data Honesty & Verification Standard
              </div>
              <h2 className="font-display text-2xl sm:text-3xl font-bold tracking-tight text-[#0F172A] dark:text-white">
                Zero fabricated business claims. Clear provenance on every record.
              </h2>
              <p className="text-sm sm:text-base text-slate-600 dark:text-slate-300 leading-relaxed">
                Maharashtra MIDC industrial zone coordinates reference official MIDC GIS data. Sample
                suppliers, inventory quantities, quotations, and prices bundled for evaluation are
                explicitly marked <span className="font-mono font-semibold">DEMO</span>. Supplier verification
                Levels 1 through 5 are never auto-awarded and require explicit Admin review.
              </p>
            </div>
            <div className="lg:col-span-5 flex flex-col sm:flex-row lg:flex-col gap-3">
              <button
                type="button"
                onClick={() => onNavigate('parser')}
                className="w-full inline-flex items-center justify-center gap-2 px-6 py-3.5 rounded-lg bg-[#0F2C59] hover:bg-[#173D7A] dark:bg-[#0284C7] dark:hover:bg-[#0369A1] text-white text-sm font-semibold transition-colors cursor-pointer"
              >
                Parse PDF Datasheet or Breakdown Notes
                <ArrowRight className="w-4 h-4" />
              </button>
              <button
                type="button"
                onClick={() => onNavigate('alerts')}
                className="w-full inline-flex items-center justify-center gap-2 px-6 py-3.5 rounded-lg border border-amber-500/70 bg-amber-50/50 dark:bg-amber-950/20 hover:bg-amber-50 dark:hover:bg-amber-950/40 text-sm font-semibold text-amber-800 dark:text-amber-300 transition-colors cursor-pointer"
              >
                Broadcast Urgent Downtime Supplier Alert
              </button>
              <button
                type="button"
                onClick={() => onNavigate('surplus')}
                className="w-full inline-flex items-center justify-center gap-2 px-6 py-3.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-transparent hover:bg-slate-50 dark:hover:bg-slate-800/60 text-sm font-semibold text-[#0F172A] dark:text-white transition-colors cursor-pointer"
              >
                Browse Factory-to-Factory Surplus Stock
              </button>
            </div>
          </div>
        </div>
      </section>
    </div>
  );
}
