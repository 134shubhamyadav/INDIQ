import { useMemo, useState } from 'react';
import { ArrowUpRight, Box, Columns2, Info, Layers, Ruler, Search, ShoppingCart, Wrench } from 'lucide-react';
import { useCart } from '../context/CartContext';
import { useIndiq } from '../context/IndiqContext';
import type { CatalogPart, PartDiagramType } from '../types/indiq';
import {
  INDUSTRIAL_MODEL_FAMILIES,
  INDUSTRIAL_MODEL_REGISTRY,
  matchCatalogPartsForModel,
  type IndustrialModelFamily,
  type IndustrialModelId,
} from './three/modelRegistry';
import { Industrial3DViewport } from './three/Industrial3DViewport';
import { PartTechnicalDiagram } from './PartTechnicalDiagram';
import { Badge, Button, Container, SectionHeading, Surface } from './ui/IndiqPrimitives';

const VALVE_OVERHAUL_KIT_IDS = [
  'part-ahp-operating-shaft-dv200',
  'part-ahp-guide-2in',
  'part-ahp-guide-1-5in',
  'part-vlv-body-dn200',
  'part-vlv-bonnet-dn200',
] as const;

function fallbackDiagramForModel(modelId: IndustrialModelId): PartDiagramType {
  const map: Record<IndustrialModelId, PartDiagramType> = {
    'deep-groove-ball-bearing': 'ball_bearing',
    'tapered-roller-bearing': 'roller_bearing',
    'spherical-roller-bearing': 'roller_bearing',
    'angular-contact-bearing': 'ball_bearing',
    'needle-roller-bearing': 'roller_bearing',
    'pillow-block-bearing': 'pillow_block',
    'worm-gearbox': 'worm_gearbox',
    'helical-gearbox': 'worm_gearbox',
    'flexible-shaft-coupling': 'coupling_fastener',
    'timing-belt-pulley': 'v_belt_pulley',
    'chain-sprocket-drive': 'scraper_chain',
    'three-phase-induction-motor': 'induction_motor',
    'servo-motor': 'induction_motor',
    'stepper-motor': 'induction_motor',
    'hydraulic-gear-pump': 'centrifugal_pump',
    'hydraulic-vane-pump': 'centrifugal_pump',
    'centrifugal-pump': 'centrifugal_pump',
    'submersible-pump': 'centrifugal_pump',
    'hydraulic-cylinder': 'pneumatic_cylinder',
    'pneumatic-directional-valve': 'solenoid_valve',
    'solenoid-valve': 'solenoid_valve',
    'air-compressor': 'centrifugal_pump',
    'industrial-cooling-fan': 'slurry_impeller',
    'screw-conveyor': 'conveyor_idler',
    'valve-operating-shaft': 'operating_shaft',
    'valve-guide-2in': 'valve_guide_2in',
    'valve-guide-1-5in': 'valve_guide_1_5in',
    'valve-body-internal': 'valve_body',
    'valve-bonnet-internal': 'valve_bonnet',
  };
  return map[modelId];
}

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
  const { addPartToCart } = useCart();
  const [activeFamily, setActiveFamily] = useState<IndustrialModelFamily | 'all'>('all');
  const [selectedModelId, setSelectedModelId] = useState<IndustrialModelId>(
    'deep-groove-ball-bearing'
  );
  const [selectedPartId, setSelectedPartId] = useState<string | null>(null);
  const [viewMode, setViewMode] = useState<'split' | '3d' | '2d'>('split');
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

  const valveOverhaulKitParts = useMemo(
    () =>
      VALVE_OVERHAUL_KIT_IDS.map((id) => catalogParts.find((p) => p.id === id)).filter(
        (p): p is CatalogPart => Boolean(p)
      ),
    [catalogParts]
  );

  const valveOverhaulKitTotalInr = useMemo(
    () => valveOverhaulKitParts.reduce((sum, p) => sum + Math.max(0, p.referencePriceInr), 0),
    [valveOverhaulKitParts]
  );

  const activeDiagramPart = useMemo(
    () =>
      linkedCatalogParts[0] ?? {
        name: activeModel.name,
        sku: activeModel.visualModelCode,
        mpn: activeModel.visualModelCode,
        category: activeModel.familyLabel,
        dimensionsSummary: activeModel.summary,
        specifications: {},
        diagramType: fallbackDiagramForModel(activeModel.id),
      },
    [linkedCatalogParts, activeModel]
  );

  const handleAddValveOverhaulKit = () => {
    valveOverhaulKitParts.forEach((part, idx) => {
      addPartToCart(part, {
        quantity: 1,
        notes: 'DN200 Valve Internals Overhaul Kit (5-part bundle)',
        openAfterAdd: idx === valveOverhaulKitParts.length - 1,
      });
    });
  };

  return (
    <div className="py-8 space-y-8">
      <Container size="wide" className="space-y-8">
        <SectionHeading
          index="3D"
          eyebrow="Interactive Mechanical Assembly Library"
          title={`${INDUSTRIAL_MODEL_REGISTRY.length} Procedural 3D & 2D Industrial Assemblies.`}
          description="Explore distinct exploded assemblies across Bearings, Power Transmission, Motors & Pumps, Plant Equipment, and Valve Internals (operating shaft, 2&quot; &amp; 1.5&quot; guides, body &amp; bonnet)."
          action={
            <div className="flex items-center gap-2 font-mono text-xs text-zinc-500 dark:text-[#A1A1AA]">
              <Box className="w-4 h-4 text-[#09090B] dark:text-[#B8F34A]" />
              <span className="tabular-nums">
                {INDUSTRIAL_MODEL_REGISTRY.length} MODELS · {INDUSTRIAL_MODEL_FAMILIES.length} LAZY CHUNKS
              </span>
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
              All Families ({INDUSTRIAL_MODEL_REGISTRY.length})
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
              placeholder={`Filter ${INDUSTRIAL_MODEL_REGISTRY.length} assemblies or sub-parts...`}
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

          {/* Right 8 cols: Live 3D Studio / 2D Blueprint + Assembly Breakdown + Real Catalog Linkage */}
          <div className="lg:col-span-8 space-y-5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="inline-flex rounded-md bg-[#F4F4F2] dark:bg-[#18181B] border border-[#09090B]/12 dark:border-[#F4F4F2]/12 p-0.5 text-xs font-mono">
                <button
                  type="button"
                  onClick={() => setViewMode('split')}
                  className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded whitespace-nowrap cursor-pointer transition-colors ${
                    viewMode === 'split'
                      ? 'bg-[#09090B] dark:bg-[#B8F34A] text-[#F4F4F2] dark:text-[#09090B] font-semibold'
                      : 'text-zinc-600 dark:text-[#A1A1AA] hover:text-[#09090B] dark:hover:text-[#F4F4F2]'
                  }`}
                >
                  <Columns2 className="w-3.5 h-3.5" />
                  Split 3D + 2D
                </button>
                <button
                  type="button"
                  onClick={() => setViewMode('3d')}
                  className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded whitespace-nowrap cursor-pointer transition-colors ${
                    viewMode === '3d'
                      ? 'bg-[#09090B] dark:bg-[#B8F34A] text-[#F4F4F2] dark:text-[#09090B] font-semibold'
                      : 'text-zinc-600 dark:text-[#A1A1AA] hover:text-[#09090B] dark:hover:text-[#F4F4F2]'
                  }`}
                >
                  <Box className="w-3.5 h-3.5" />
                  3D Assembly
                </button>
                <button
                  type="button"
                  onClick={() => setViewMode('2d')}
                  className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded whitespace-nowrap cursor-pointer transition-colors ${
                    viewMode === '2d'
                      ? 'bg-[#09090B] dark:bg-[#B8F34A] text-[#F4F4F2] dark:text-[#09090B] font-semibold'
                      : 'text-zinc-600 dark:text-[#A1A1AA] hover:text-[#09090B] dark:hover:text-[#F4F4F2]'
                  }`}
                >
                  <Ruler className="w-3.5 h-3.5" />
                  2D Blueprint
                </button>
              </div>
              <span className="font-mono text-[11px] text-zinc-500 dark:text-[#A1A1AA]">
                {activeModel.visualModelCode} · {activeModel.familyLabel}
              </span>
            </div>

            {viewMode === 'split' ? (
              <div className="grid grid-cols-1 xl:grid-cols-2 gap-4">
                <Industrial3DViewport
                  model={activeModel.id}
                  allowModelSwitch={false}
                  darkMode={darkMode}
                  heightClass="h-[340px] xl:h-[380px]"
                  selectedPartId={selectedPartId}
                  onSelectPart={setSelectedPartId}
                />
                <div className="rounded-xl overflow-hidden border border-[#09090B]/12 dark:border-[#F4F4F2]/12 bg-[#F7F7F5] dark:bg-[#0B0C0F]">
                  <PartTechnicalDiagram
                    part={activeDiagramPart}
                    className="w-full h-[340px] xl:h-[380px]"
                    showActions
                  />
                </div>
              </div>
            ) : viewMode === '3d' ? (
              <Industrial3DViewport
                model={activeModel.id}
                allowModelSwitch={false}
                darkMode={darkMode}
                heightClass="h-[400px] sm:h-[460px]"
                selectedPartId={selectedPartId}
                onSelectPart={setSelectedPartId}
              />
            ) : (
              <div className="rounded-xl overflow-hidden border border-[#09090B]/12 dark:border-[#F4F4F2]/12 bg-[#F7F7F5] dark:bg-[#0B0C0F]">
                <PartTechnicalDiagram
                  part={activeDiagramPart}
                  className="w-full h-[400px] sm:h-[460px]"
                  showActions
                />
              </div>
            )}

            {/* One-Click Valve Internals Overhaul Kit RFQ Banner */}
            {(activeModel.family === 'valve-internals' || activeFamily === 'valve-internals') &&
              valveOverhaulKitParts.length > 0 && (
                <Surface className="p-4 border-[#09090B]/15 dark:border-[#B8F34A]/35 bg-[#B8F34A]/10 dark:bg-[#B8F34A]/6">
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                    <div className="space-y-1">
                      <div className="flex items-center gap-1.5 font-mono text-[11px] font-semibold text-[#09090B] dark:text-[#B8F34A]">
                        <Wrench className="w-3.5 h-3.5" />
                        <span>
                          VALVE INTERNALS OVERHAUL KIT · {valveOverhaulKitParts.length} PARTS
                        </span>
                      </div>
                      <p className="text-xs text-zinc-700 dark:text-zinc-300">
                        Bundle Operating Shaft, 2&quot; Guide, 1.5&quot; Guide, DN200 Body &amp;
                        Bonnet in one RFQ cart checkout. Est. ref. ₹
                        {valveOverhaulKitTotalInr.toLocaleString('en-IN')} (excl. GST &amp; freight).
                      </p>
                      <div className="flex flex-wrap gap-1.5 pt-0.5">
                        {valveOverhaulKitParts.map((kp) => (
                          <span
                            key={kp.id}
                            className="font-mono text-[10px] px-1.5 py-0.5 rounded bg-white/80 dark:bg-[#111114] border border-[#09090B]/12 dark:border-[#F4F4F2]/12 text-[#09090B] dark:text-zinc-300"
                          >
                            {kp.sku}
                          </span>
                        ))}
                      </div>
                    </div>
                    <Button
                      variant="primary"
                      size="sm"
                      onClick={handleAddValveOverhaulKit}
                      className="shrink-0"
                    >
                      <ShoppingCart className="w-3.5 h-3.5" />
                      Add Full Kit to RFQ Cart
                    </Button>
                  </div>
                </Surface>
              )}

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
