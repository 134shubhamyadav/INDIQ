import { useState } from 'react';
import { ArrowRight, Loader2, Search, Sparkles } from 'lucide-react';
import { apiFetch } from '../lib/apiClient';
import { runUnifiedNetworkSearch } from '../lib/unifiedSearchEngine';
import { INDIQ_MODULE_META, type IndiqModuleId, type UnifiedSearchResponse } from '../types/network';

interface UnifiedIntentSearchBarProps {
  onNavigateModule: (moduleId: IndiqModuleId, rawQuery: string, result: UnifiedSearchResponse) => void;
  compact?: boolean;
}

const SAMPLE_PROMPTS = [
  '5 HP motor near Bhandup',
  'CNC workshop in Chakan with stainless steel machining capability',
  'Unused industrial bearings available in Pune',
  'Emergency hydraulic repair technician',
  'Transport for 2 tonnes from Bhosari to Nashik',
];

export function UnifiedIntentSearchBar({
  onNavigateModule,
  compact = false,
}: UnifiedIntentSearchBarProps) {
  const [query, setQuery] = useState('');
  const [loading, setLoading] = useState(false);
  const [result, setResult] = useState<UnifiedSearchResponse | null>(null);

  const executeSearch = async (textToRun: string) => {
    const clean = textToRun.trim();
    if (!clean) return;
    setQuery(clean);
    setLoading(true);
    try {
      const res = await apiFetch('/api/network-ops/search', {
        method: 'POST',
        body: JSON.stringify({ query: clean }),
      });
      if (!res.ok) throw new Error('Search request failed');
      const apiRes = (await res.json()) as UnifiedSearchResponse;
      setResult(apiRes);
    } catch {
      // Deterministic client fallback if offline / PWA cache mode
      setResult(runUnifiedNetworkSearch(clean));
    } finally {
      setLoading(false);
    }
  };

  const primaryMeta = result ? INDIQ_MODULE_META[result.detection.primaryModule] : null;

  return (
    <div className="space-y-3">
      <form
        onSubmit={(e) => {
          e.preventDefault();
          void executeSearch(query);
        }}
        className={`flex flex-col sm:flex-row gap-2 ${
          compact ? '' : 'p-2 rounded-md bg-white dark:bg-[#111114] border border-[#09090B]/15 dark:border-[#F4F4F2]/15'
        }`}
      >
        <div className="relative flex-1 flex items-center">
          <Search className="w-4 h-4 text-zinc-400 absolute left-3 pointer-events-none" />
          <input
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Ask in plain English: e.g. CNC workshop in Chakan SS316, 2 tonnes Bhosari to Nashik..."
            className="w-full h-10 pl-9 pr-3 rounded bg-transparent text-sm text-[#09090B] dark:text-[#F4F4F2] placeholder:text-zinc-400 focus:outline-none border border-[#09090B]/10 dark:border-[#F4F4F2]/10 sm:border-none"
          />
        </div>
        <button
          type="submit"
          disabled={loading || !query.trim()}
          className="h-10 px-4 rounded bg-[#09090B] dark:bg-[#B8F34A] text-[#F4F4F2] dark:text-[#09090B] text-xs font-semibold inline-flex items-center justify-center gap-2 hover:opacity-90 disabled:opacity-50 whitespace-nowrap cursor-pointer"
        >
          {loading ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Sparkles className="w-3.5 h-3.5" />}
          <span>Route Intent</span>
        </button>
      </form>

      {/* Quick Intent Prompts */}
      <div className="flex flex-wrap items-center gap-1.5">
        <span className="font-mono text-[10px] uppercase tracking-wider text-zinc-500 dark:text-[#A1A1AA] mr-1">
          Try:
        </span>
        {SAMPLE_PROMPTS.map((prompt) => (
          <button
            key={prompt}
            type="button"
            onClick={() => void executeSearch(prompt)}
            className="px-2.5 py-1 rounded-[4px] border border-[#09090B]/12 dark:border-[#F4F4F2]/12 bg-white dark:bg-[#111114] text-[11px] text-zinc-700 dark:text-zinc-300 hover:border-[#09090B]/40 dark:hover:border-[#B8F34A]/60 transition-colors cursor-pointer"
          >
            {prompt}
          </button>
        ))}
      </div>

      {/* Explainable Intent Result Card */}
      {result && primaryMeta && (
        <div className="rounded-md border border-[#09090B]/15 dark:border-[#B8F34A]/35 bg-white dark:bg-[#111114] p-4 space-y-3">
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div className="space-y-1">
              <div className="flex flex-wrap items-center gap-2">
                <span className="font-mono text-[10px] uppercase tracking-wider px-2 py-0.5 rounded-[4px] bg-[#09090B] dark:bg-[#B8F34A] text-[#B8F34A] dark:text-[#09090B] font-semibold">
                  {primaryMeta.code}
                </span>
                <span className="text-xs font-semibold text-[#09090B] dark:text-[#F4F4F2]">
                  {primaryMeta.title}
                </span>
                <span className="font-mono text-[10px] text-zinc-500 dark:text-[#A1A1AA]">
                  ({result.detection.confidenceLabel})
                </span>
              </div>
              <p className="text-xs text-zinc-600 dark:text-[#A1A1AA]">{result.detection.routingReason}</p>
            </div>

            <button
              type="button"
              onClick={() => onNavigateModule(result.detection.primaryModule, query, result)}
              className="px-3 py-1.5 rounded bg-[#09090B] dark:bg-[#B8F34A] text-[#F4F4F2] dark:text-[#09090B] text-xs font-semibold inline-flex items-center gap-1.5 whitespace-nowrap cursor-pointer"
            >
              <span>Open in {primaryMeta.code}</span>
              <ArrowRight className="w-3.5 h-3.5" />
            </button>
          </div>

          {/* Structured Extracted Filters & Cross-Module Counts */}
          <div className="flex flex-wrap items-center gap-2 pt-2 border-t border-[#09090B]/10 dark:border-[#F4F4F2]/10 text-[11px]">
            {result.detection.extractedFilters.map((f) => (
              <span
                key={`${f.label}-${f.value}`}
                className="px-2 py-0.5 rounded-[4px] bg-[#F4F4F2] dark:bg-[#18181B] border border-[#09090B]/10 dark:border-[#F4F4F2]/10 font-mono text-zinc-700 dark:text-zinc-300"
              >
                {f.label}: {f.value}
              </span>
            ))}
            <span className="ml-auto font-mono text-[11px] text-zinc-500 dark:text-[#A1A1AA] tabular-nums">
              PARTDNA: {result.partdnaCount} · CAP/JOB: {result.capacityMatches.filter((m) => m.eligible).length} · SURPLUS: {result.surplusMatches.length} · LOGISTICS: {result.logisticsMatches.filter((m) => m.eligible).length}
            </span>
          </div>
        </div>
      )}
    </div>
  );
}
