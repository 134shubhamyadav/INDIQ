import { useMemo, useState } from 'react';
import { AlertTriangle, CheckCircle2, FileText, Plus, Trash2, X } from 'lucide-react';
import { useIndiq } from '../context/IndiqContext';
import { compareCatalogParts } from '../lib/matchingEngine';
import type { CatalogPart } from '../types/indiq';

interface TechnicalCompareViewProps {
  onOpenRfq: (part: CatalogPart) => void;
}

export function TechnicalCompareView({ onOpenRfq }: TechnicalCompareViewProps) {
  const { catalogParts, comparePartIds, toggleComparePart, clearCompare } = useIndiq();
  const [addPartId, setAddPartId] = useState('');

  const selectedParts = useMemo(
    () =>
      comparePartIds
        .map((id) => catalogParts.find((p) => p.id === id))
        .filter((p): p is CatalogPart => Boolean(p)),
    [comparePartIds, catalogParts]
  );

  const matrix = useMemo(() => compareCatalogParts(selectedParts), [selectedParts]);

  const availableToAdd = useMemo(
    () => catalogParts.filter((p) => !comparePartIds.includes(p.id)),
    [catalogParts, comparePartIds]
  );

  const handleAdd = () => {
    if (!addPartId) return;
    toggleComparePart(addPartId);
    setAddPartId('');
  };

  return (
    <div className="max-w-7xl mx-auto px-6 lg:px-8 py-8 space-y-6">
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-4">
        <div>
          <h1 className="font-display text-2xl sm:text-3xl font-bold tracking-tight text-[#09090B] dark:text-[#F4F4F2]">
            Technical Specification Comparator
          </h1>
          <p className="text-sm text-zinc-600 dark:text-zinc-400 mt-1">
            Inspect dimensional tolerances, seal types, voltage ratings, and critical mismatches before substituting an industrial component.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <select
            value={addPartId}
            onChange={(e) => setAddPartId(e.target.value)}
            aria-label="Select a spare part to add to comparison"
            className="px-3 py-2 rounded-lg bg-white dark:bg-[#111317] border border-zinc-200 dark:border-zinc-800 text-sm text-[#09090B] dark:text-[#F4F4F2] max-w-xs"
          >
            <option value="">Add part to matrix...</option>
            {availableToAdd.map((p) => (
              <option key={p.id} value={p.id}>
                {p.mpn} — {p.name}
              </option>
            ))}
          </select>
          <button
            type="button"
            onClick={handleAdd}
            disabled={!addPartId || comparePartIds.length >= 4}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-[#09090B] hover:bg-zinc-800 dark:bg-[#B8F34A] dark:hover:brightness-95 text-[#F4F4F2] dark:text-[#09090B] text-sm font-semibold disabled:opacity-50 cursor-pointer"
          >
            <Plus className="w-4 h-4" />
            Add
          </button>
          {selectedParts.length > 0 && (
            <button
              type="button"
              onClick={clearCompare}
              className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border border-zinc-200 dark:border-zinc-700 text-sm text-zinc-600 dark:text-zinc-300 hover:bg-zinc-50 dark:hover:bg-zinc-800 cursor-pointer"
            >
              <Trash2 className="w-4 h-4" />
              Clear
            </button>
          )}
        </div>
      </div>

      {/* Verdict Banner */}
      <div className="p-5 rounded-xl bg-white dark:bg-[#111317] border border-zinc-200 dark:border-zinc-800 space-y-2">
        <div className="flex items-start gap-3">
          {matrix.warnings.length > 0 ? (
            <AlertTriangle className="w-5 h-5 text-amber-600 dark:text-amber-400 shrink-0 mt-0.5" />
          ) : (
            <CheckCircle2 className="w-5 h-5 text-emerald-600 dark:text-emerald-400 shrink-0 mt-0.5" />
          )}
          <div className="space-y-1.5">
            <div className="text-sm font-bold text-[#09090B] dark:text-[#F4F4F2]">
              Engineering Compatibility Verdict
            </div>
            <p className="text-sm text-zinc-600 dark:text-zinc-300">{matrix.verdict}</p>
            {matrix.warnings.length > 0 && (
              <ul className="text-xs text-amber-700 dark:text-amber-400 space-y-1 pt-1 list-disc list-inside">
                {matrix.warnings.map((w) => (
                  <li key={w}>{w}</li>
                ))}
              </ul>
            )}
          </div>
        </div>
      </div>

      {/* Comparison Table */}
      {selectedParts.length === 0 ? (
        <div className="p-12 text-center rounded-xl bg-white dark:bg-[#111317] border border-zinc-200 dark:border-zinc-800 text-sm text-zinc-500 dark:text-zinc-400">
          Select 2 to 4 parts above to compare technical specifications side by side.
        </div>
      ) : (
        <div className="rounded-xl bg-white dark:bg-[#111317] border border-zinc-200 dark:border-zinc-800 overflow-x-auto">
          <table className="w-full text-left border-collapse min-w-[680px]">
            <thead>
              <tr className="border-b border-zinc-200 dark:border-zinc-800 bg-zinc-50/70 dark:bg-[#09090B]">
                <th className="p-4 text-xs font-mono uppercase tracking-wider text-zinc-500 dark:text-zinc-400 w-52">
                  Specification Attribute
                </th>
                {selectedParts.map((part) => (
                  <th key={part.id} className="p-4 align-top">
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <div className="text-xs font-mono text-[#09090B] dark:text-[#B8F34A]">
                          {part.sku} · {part.manufacturer}
                        </div>
                        <div className="font-display font-bold text-sm text-[#09090B] dark:text-[#F4F4F2] mt-0.5">
                          {part.name}
                        </div>
                        <div className="text-xs text-zinc-500 dark:text-zinc-400 mt-1 font-mono">
                          Ref ₹{part.referencePriceInr.toLocaleString('en-IN')} · MOQ {part.moq}
                        </div>
                      </div>
                      <button
                        type="button"
                        onClick={() => toggleComparePart(part.id)}
                        aria-label={`Remove ${part.name} from comparison`}
                        className="p-1 text-zinc-400 hover:text-zinc-700 dark:hover:text-zinc-200 cursor-pointer"
                      >
                        <X className="w-4 h-4" />
                      </button>
                    </div>
                    <button
                      type="button"
                      onClick={() => onOpenRfq(part)}
                      className="mt-3 inline-flex items-center gap-1.5 text-xs font-semibold text-[#09090B] dark:text-[#B8F34A] hover:underline cursor-pointer"
                    >
                      <FileText className="w-3.5 h-3.5" />
                      Create RFQ
                    </button>
                  </th>
                ))}
              </tr>
            </thead>
            <tbody className="divide-y divide-zinc-200 dark:divide-zinc-800 text-sm">
              <tr>
                <td className="p-4 text-xs font-semibold text-zinc-600 dark:text-zinc-400">Category</td>
                {selectedParts.map((p) => (
                  <td key={p.id} className="p-4 text-xs font-medium text-[#09090B] dark:text-[#F4F4F2]">
                    {p.category} · {p.subType}
                  </td>
                ))}
              </tr>
              <tr>
                <td className="p-4 text-xs font-semibold text-zinc-600 dark:text-zinc-400">Manufacturer Part No.</td>
                {selectedParts.map((p) => (
                  <td key={p.id} className="p-4 text-xs font-mono font-semibold text-[#09090B] dark:text-[#F4F4F2]">
                    {p.mpn}
                  </td>
                ))}
              </tr>
              <tr>
                <td className="p-4 text-xs font-semibold text-zinc-600 dark:text-zinc-400">Dimensions Summary</td>
                {selectedParts.map((p) => (
                  <td key={p.id} className="p-4 text-xs font-mono text-zinc-700 dark:text-zinc-300">
                    {p.dimensionsSummary}
                  </td>
                ))}
              </tr>
              {matrix.rows.map((row) => (
                <tr
                  key={row.attribute}
                  className={
                    row.criticalMismatch
                      ? 'bg-amber-50/70 dark:bg-amber-950/25'
                      : row.allEqual
                        ? 'bg-emerald-50/30 dark:bg-emerald-950/10'
                        : ''
                  }
                >
                  <td className="p-4 text-xs font-mono text-zinc-600 dark:text-zinc-400">
                    {row.attribute}
                    {row.criticalMismatch && (
                      <span className="block text-[10px] font-sans font-semibold text-amber-700 dark:text-amber-400 mt-0.5">
                        Critical Mismatch
                      </span>
                    )}
                  </td>
                  {row.values.map((val, idx) => (
                    <td
                      key={`${row.attribute}-${idx}`}
                      className={`p-4 text-xs font-mono ${
                        row.criticalMismatch
                          ? 'font-bold text-amber-800 dark:text-amber-300'
                          : 'text-[#09090B] dark:text-zinc-200'
                      }`}
                    >
                      {val}
                    </td>
                  ))}
                </tr>
              ))}
              <tr>
                <td className="p-4 text-xs font-semibold text-zinc-600 dark:text-zinc-400">Compatibility Notes</td>
                {selectedParts.map((p) => (
                  <td key={p.id} className="p-4 text-xs text-zinc-600 dark:text-zinc-400 leading-relaxed">
                    {p.compatibilityNotes}
                  </td>
                ))}
              </tr>
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
