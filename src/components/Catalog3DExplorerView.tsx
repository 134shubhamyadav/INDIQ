import { useMemo, useState } from 'react';
import { ArrowUpRight, Box, Info, Layers, Search } from 'lucide-react';
import { useIndiq } from '../context/IndiqContext';
import type { CatalogPart } from '../types/indiq';
import {
  INDUSTRIAL_MODEL_FAMILIES,
  INDUSTRIAL_MODEL_REGISTRY,
  matchCatalogPartsForModel,
  type IndustrialModelFamily,
  type IndustrialModelId,
} from './three/modelRegistry';
import { Industrial3DViewport } from './three/Industrial3DViewport';
import { Badge, Button, Container, SectionHeading, Surface } from './ui/IndiqPrimitives';

export function Catalog3DExplorerView({
  onInspectPart,
  onOpenRfq,
  onOpenSearch,
}: {
  onInspectPart: (part: CatalogPart) => void;
  onOpenRfq: (part: CatalogPart) => void;
  onOpenSearch: (query: string) => void;
}) {
  const { catalogParts, darkMode } = useIndiq();
  const [activeFamily, setActiveFamily] = useState<IndustrialModelFamily | 'all'>('all');
  const [selectedModelId, setSelectedModelId] = useState<IndustrialModelId>(
    'deep-groove-ball-bearing'
  );
  const [selectedPartId, setSelectedPartId] = useState<string | null>(null);
  const [searchText, setSearchText] = useState('');

  const filteredModels = useMemo(() => {
    const q = searchText.trim().toLowerCase();
    return INDUSTRIAL_MODEL_REGISTRY.filter((m) => {
      if (activeFamily !== 'all' && m.family !== activeFamily) return false;
      if (!q) return true;
      return (
        m.name.toLowerCase().includes(q) ||
        m.visualModelCode.toLowerCase().includes(q) ||
        m.familyLabel.toLowerCase().includes(q) ||
        m.summary.toLowerCase().includes(q) ||
        m.parts.some((p) => p.label.toLowerCase().includes(q))
      );
    });
  }, [activeFamily, searchText]);

  const activeModel = useMemo(
    () =>
      INDUSTRIAL_MODEL_REGISTRY.find((m) => m.id === selectedModelId) ??
      INDUSTRIAL_MODEL_REGISTRY[0],
    [selectedModelId]
  );

  const linkedCatalogParts = useMemo(
    () => matchCatalogPartsForModel(activeModel.id, catalogParts, 6),
    [activeModel.id, catalogParts]
  );

  return (
    <div className="py-8 space-y-8">
      <Container size="wide" className="space-y-8">
        <SectionHeading
          index="3D"
          eyebrow="Interactive Mechanical Assembly Library"
          title="24 Procedural 3D Industrial Assemblies."
          description="Explore distinct exploded assemblies across Bearings, Power Transmission, Motors & Pumps, and Plant Equipment. Each model lazy-loads on demand and maps to real catalog specifications."
          action={
            <div className="flex items-center gap-2 font-mono text-xs text-zinc-500 dark:text-[#A1A1AA]">
              <Box className="w-4 h-4 text-[#09090B] dark:text-[#B8F34A]" />
              <span className="tabular-nums">24 MODELS · 4 LAZY CHUNKS</span>
            </div>
          }
        />

        {/* Family Filters & Quick Filter */}
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
          <div className="flex flex-wrap gap-1.5">
            <button
              type="button"
              onClick={() => setActiveFamily('all')}
              className={`px-3 py-1.5 rounded-md font-mono text-xs transition-colors cursor-pointer ${
                activeFamily === 'all'
                  ? 'bg-[#09090B] dark:bg-[#B8F34A] text-[#F4F4F2] dark:text-[#09090B] font-semibold'
                  : 'bg-white dark:bg-[#111114] border border-[#09090B]/12 dark:border-[#F4F4F2]/12 text-zinc-600 dark:text-[#A1A1AA]'
              }`}
            >
              All Families (24)
            </button>
            {INDUSTRIAL_MODEL_FAMILIES.map((fam) => {
              const active = activeFamily === fam.id;
              return (
                <button
                  key={fam.id}
                  type="button"
                  onClick={() => setActiveFamily(fam.id)}
                  className={`px-3 py-1.5 rounded-md font-mono text-xs transition-colors cursor-pointer ${
                    active
                      ? 'bg-[#09090B] dark:bg-[#B8F34A] text-[#F4F4F2] dark:text-[#09090B] font-semibold'
                      : 'bg-white dark:bg-[#111114] border border-[#09090B]/12 dark:border-[#F4F4F2]/12 text-zinc-600 dark:text-[#A1A1AA]'
                  }`}
                >
                  {fam.shortLabel}
                </button>
              );
            })}
          </div>

          <div className="relative w-full md:w-72">
            <Search className="w-3.5 h-3.5 text-zinc-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={searchText}
              onChange={(e) => setSearchText(e.target.value)}
              placeholder="Filter 24 assemblies or sub-parts..."
              className="w-full pl-8 pr-3 py-1.5 text-xs rounded-md bg-white dark:bg-[#111114] border border-[#09090B]/14 dark:border-[#F4F4F2]/14 text-[#09090B] dark:text-[#F4F4F2] placeholder:text-zinc-400 focus:outline-none focus:border-[#09090B] dark:focus:border-[#B8F34A]"
            />
          </div>
        </div>

        {/* Main 12-Col Inspection Workspace */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          {/* Left 4 cols: 24-Model Registry Selector */}
          <div className="lg:col-span-4 space-y-2 max-h-[680px] overflow-y-auto pr-1">
            {filteredModels.map((item) => {
              const active = item.id === activeModel.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => {
                    setSelectedModelId(item.id);
                    setSelectedPartId(null);
                  }}
                  className={`w-full text-left p-3.5 rounded-lg border transition-colors cursor-pointer ${
                    active
                      ? 'bg-[#09090B] text-[#F4F4F2] border-[#09090B] dark:bg-[#18181B] dark:border-[#B8F34A]'
                      : 'bg-white dark:bg-[#111114] border-[#09090B]/10 dark:border-[#F4F4F2]/10 text-[#09090B] dark:text-[#F4F4F2] hover:border-[#09090B]/30 dark:hover:border-[#F4F4F2]/25'
                  }`}
                >
                  <div className="flex items-center justify-between gap-2 font-mono text-[10px]">
                    <span className={active ? 'text-[#B8F34A]' : 'text-zinc-500 dark:text-[#A1A1AA]'}>
                      {item.visualModelCode} · {item.familyLabel.toUpperCase()}
                    </span>
                    <span className="tabular-nums opacity-75">{item.parts.length} parts</span>
                  </div>
                  <div className="text-sm font-semibold mt-1">{item.name}</div>
                  <div
                    className={`text-xs mt-0.5 line-clamp-1 ${
                      active ? 'text-zinc-300' : 'text-zinc-500 dark:text-[#A1A1AA]'
                    }`}
                  >
                    {item.summary}
                  </div>
                </button>
              );
            })}
          </div>

          {/* Right 8 cols: Live 3D Studio + Assembly Breakdown + Real Catalog Linkage */}
          <div className="lg:col-span-8 space-y-5">
            <Industrial3DViewport
              model={activeModel.id}
              allowModelSwitch={false}
              darkMode={darkMode}
              heightClass="h-[400px] sm:h-[460px]"
              selectedPartId={selectedPartId}
              onSelectPart={setSelectedPartId}
            />

            {/* Procedural Visual Identity & Sub-Component Inspector */}
            <Surface className="p-5 space-y-4">
              <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-3">
                <div>
                  <div className="font-mono text-[11px] text-zinc-500 dark:text-[#B8F34A]">
                    VISUAL MODEL {activeModel.visualModelCode} · {activeModel.familyLabel}
                  </div>
                  <h3 className="font-editorial text-xl font-medium text-[#09090B] dark:text-[#F4F4F2]">
                    {activeModel.name}
                  </h3>
                  <p className="text-xs text-zinc-600 dark:text-[#A1A1AA] mt-1">
                    {activeModel.geometrySignature}
                  </p>
                </div>
                <Button
                  variant="secondary"
                  size="sm"
                  onClick={() => onOpenSearch(activeModel.shortName)}
                >
                  Search Related Spares
                  <ArrowUpRight className="w-3.5 h-3.5" />
                </Button>
              </div>

              {/* Clickable Assembly Parts Table */}
              <div>
                <div className="flex items-center gap-1.5 font-mono text-[10px] tracking-wider text-zinc-500 dark:text-[#A1A1AA] mb-2">
                  <Layers className="w-3.5 h-3.5" />
                  <span>SUB-ASSEMBLY COMPONENTS — CLICK TO HIGHLIGHT IN 3D</span>
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                  {activeModel.parts.map((part) => {
                    const isSel = selectedPartId === part.id;
                    return (
                      <button
                        key={part.id}
                        type="button"
                        onClick={() => setSelectedPartId(isSel ? null : part.id)}
                        className={`text-left p-2.5 rounded-md border transition-colors cursor-pointer ${
                          isSel
                            ? 'bg-[#09090B] text-[#F4F4F2] border-[#B8F34A]'
                            : 'bg-[#F4F4F2]/60 dark:bg-[#18181B] border-[#09090B]/10 dark:border-[#F4F4F2]/10 hover:border-[#09090B]/30 dark:hover:border-[#F4F4F2]/30'
                        }`}
                      >
                        <div className="flex items-center justify-between gap-2">
                          <span className="text-xs font-semibold">{part.label}</span>
                          <span
                            className={`font-mono text-[10px] ${
                              isSel ? 'text-[#B8F34A]' : 'text-zinc-500 dark:text-[#A1A1AA]'
                            }`}
                          >
                            {part.material}
                          </span>
                        </div>
                        <div
                          className={`text-[11px] mt-0.5 ${
                            isSel ? 'text-zinc-300' : 'text-zinc-600 dark:text-[#A1A1AA]'
                          }`}
                        >
                          {part.role}
                        </div>
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Honest Non-OEM Disclaimer */}
              <div className="flex items-start gap-2 p-3 rounded-md bg-[#F4F4F2] dark:bg-[#18181B] border border-[#09090B]/10 dark:border-[#F4F4F2]/10 text-xs text-zinc-600 dark:text-[#A1A1AA]">
                <Info className="w-4 h-4 shrink-0 mt-0.5 text-[#09090B] dark:text-[#B8F34A]" />
                <span>{activeModel.proceduralDisclaimer}</span>
              </div>
            </Surface>

            {/* Associated Real Catalog SKUs */}
            <div className="space-y-3">
              <div className="flex items-center justify-between font-mono text-xs text-zinc-500 dark:text-[#A1A1AA]">
                <span>
                  LINKED CATALOG PRODUCTS · ACTUAL TECHNICAL SPECIFICATIONS ({linkedCatalogParts.length})
                </span>
                <span>SEPARATE FROM VISUAL MODEL</span>
              </div>

              {linkedCatalogParts.length === 0 ? (
                <Surface className="p-4 text-xs text-zinc-500 dark:text-[#A1A1AA]">
                  No direct catalog SKUs linked yet for {activeModel.name}. Use Spare Part Search or
                  AI Spec Parser to source custom equivalents.
                </Surface>
              ) : (
                <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                  {linkedCatalogParts.map((part) => (
                    <Surface key={part.id} className="p-4 flex flex-col justify-between gap-3">
                      <div className="space-y-1.5">
                        <div className="flex flex-wrap items-center gap-1.5">
                          <span className="font-mono text-xs font-semibold text-[#09090B] dark:text-[#B8F34A]">
                            {part.mpn}
                          </span>
                          <Badge tone="neutral">{part.manufacturer}</Badge>
                        </div>
                        <div className="text-sm font-semibold text-[#09090B] dark:text-[#F4F4F2]">
                          {part.name}
                        </div>
                        <div className="font-mono text-[11px] text-zinc-500 dark:text-[#A1A1AA]">
                          {part.dimensionsSummary}
                        </div>
                        <div className="font-mono text-[11px] text-zinc-600 dark:text-zinc-300">
                          Ref. ₹{part.referencePriceInr.toLocaleString('en-IN')} / {part.unit} · SKU{' '}
                          {part.sku}
                        </div>
                      </div>
                      <div className="flex items-center gap-2 pt-2 border-t border-[#09090B]/8 dark:border-[#F4F4F2]/8">
                        <Button
                          variant="secondary"
                          size="sm"
                          onClick={() => onInspectPart(part)}
                          className="flex-1"
                        >
                          Inspect Spec
                        </Button>
                        <Button
                          variant="primary"
                          size="sm"
                          onClick={() => onOpenRfq(part)}
                          className="flex-1"
                        >
                          Request RFQ
                        </Button>
                      </div>
                    </Surface>
                  ))}
                </div>
              )}
            </div>
          </div>
        </div>
      </Container>
    </div>
  );
}
