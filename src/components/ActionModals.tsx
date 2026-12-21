import { useState } from 'react';
import { Award, Box, Camera, CheckCircle2, Clock, Factory, FileText, GitCompare, Loader2, Ruler, ShieldAlert, ShieldCheck, ShoppingCart, Star, Wrench, X, Zap } from 'lucide-react';
import { useCart } from '../context/CartContext';
import { useIndiq } from '../context/IndiqContext';
import { useUserLocation } from '../context/LocationContext';
import { MAHARASHTRA_DISTRICTS, MAHARASHTRA_INDUSTRIAL_AREAS } from '../data/maharashtraAreas';
import { computeFreshnessLabel } from '../lib/matchingEngine';
import {
  INVENTORY_STATUS_LABELS,
  type CatalogPart,
  type NearbySupplierOffer,
} from '../types/indiq';
import { PartTechnicalDiagram } from './PartTechnicalDiagram';
import { PartVisual } from './PartVisual';
import { Industrial3DViewport } from './three/Industrial3DViewport';
import { resolveVisualModelForPart } from './three/modelRegistry';

const VALVE_OVERHAUL_KIT_IDS = [
  'part-ahp-operating-shaft-dv200',
  'part-ahp-guide-2in',
  'part-ahp-guide-1-5in',
  'part-vlv-body-dn200',
  'part-vlv-bonnet-dn200',
] as const;

export function PartDetailModal({
  part,
  onClose,
  onOpenRfq,
  onOpenSurplusRequest,
  onOpenExpressHold,
}: {
  part: CatalogPart;
  onClose: () => void;
  onOpenRfq: (part: CatalogPart) => void;
  onOpenSurplusRequest: (part: CatalogPart, offer: NearbySupplierOffer) => void;
  onOpenExpressHold?: (part: CatalogPart, offer: NearbySupplierOffer) => void;
}) {
  const { catalogParts, inventory, suppliers, comparePartIds, toggleComparePart, darkMode } = useIndiq();
  const { addPartToCart } = useCart();
  const { distanceFromUserKm, estimatePickupMinutes, radiusKm } = useUserLocation();

  const isValveInternalPart = (VALVE_OVERHAUL_KIT_IDS as readonly string[]).includes(part.id);
  const valveKitParts = isValveInternalPart
    ? VALVE_OVERHAUL_KIT_IDS.map((id) => catalogParts.find((p) => p.id === id)).filter(
        (p): p is CatalogPart => Boolean(p)
      )
    : [];

  const partListings = inventory
    .filter((i) => i.partId === part.id)
    .map((inv) => {
      const sup = suppliers.find((s) => s.id === inv.supplierId);
      const distKm = sup ? distanceFromUserKm(sup.lat, sup.lng) : null;
      return { inv, sup, distKm };
    })
    .sort((a, b) => (a.distKm ?? 9999) - (b.distKm ?? 9999));

  const inCompare = comparePartIds.includes(part.id);
  const model3D = resolveVisualModelForPart(part);
  const [visualTab, setVisualTab] = useState<'photo' | 'diagram' | '3d'>('photo');

  return (
    <div
      className="fixed inset-0 z-50 bg-[#09090B]/65 backdrop-blur-xs flex items-center justify-center p-4 overflow-y-auto"
      role="dialog"
      aria-modal="true"
      aria-label={`Inspect ${part.name}`}
    >
      <div className="bg-white dark:bg-[#111114] border border-[#09090B]/15 dark:border-[#F4F4F2]/14 rounded-lg max-w-3xl w-full max-h-[90vh] overflow-y-auto shadow-2xl">
        <div className="sticky top-0 z-10 bg-white/95 dark:bg-[#111114]/95 backdrop-blur-sm border-b border-[#09090B]/10 dark:border-[#F4F4F2]/10 px-6 py-4 flex items-start justify-between gap-4">
          <div>
            <div className="text-xs font-mono text-zinc-500 dark:text-[#B8F34A]">
              {part.department ?? part.category} · {part.subType} · {part.manufacturer}
            </div>
            <h2 className="font-editorial text-xl font-medium text-[#09090B] dark:text-[#F4F4F2] mt-0.5">
              {part.name}
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close part details"
            className="p-1.5 rounded-md text-zinc-400 hover:text-[#09090B] dark:hover:text-[#F4F4F2] cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="p-6 space-y-6">
          <div className="grid grid-cols-1 md:grid-cols-12 gap-6">
            <div className="md:col-span-5 space-y-2">
              <div className="inline-flex rounded-md bg-[#F4F4F2] dark:bg-[#18181B] border border-[#09090B]/12 dark:border-[#F4F4F2]/12 p-0.5 text-[11px] font-mono">
                <button
                  type="button"
                  onClick={() => setVisualTab('photo')}
                  className={`inline-flex items-center gap-1 px-2.5 py-1 rounded whitespace-nowrap cursor-pointer ${
                    visualTab === 'photo'
                      ? 'bg-[#09090B] dark:bg-[#B8F34A] text-[#F4F4F2] dark:text-[#09090B] font-semibold'
                      : 'text-zinc-600 dark:text-[#A1A1AA]'
                  }`}
                >
                  <Camera className="w-3 h-3" />
                  Photo
                </button>
                <button
                  type="button"
                  onClick={() => setVisualTab('diagram')}
                  className={`inline-flex items-center gap-1 px-2.5 py-1 rounded whitespace-nowrap cursor-pointer ${
                    visualTab === 'diagram'
                      ? 'bg-[#09090B] dark:bg-[#B8F34A] text-[#F4F4F2] dark:text-[#09090B] font-semibold'
                      : 'text-zinc-600 dark:text-[#A1A1AA]'
                  }`}
                >
                  <Ruler className="w-3 h-3" />
                  2D Diagram
                </button>
                {model3D && (
                  <button
                    type="button"
                    onClick={() => setVisualTab('3d')}
                    className={`inline-flex items-center gap-1 px-2.5 py-1 rounded whitespace-nowrap cursor-pointer ${
                      visualTab === '3d'
                        ? 'bg-[#09090B] dark:bg-[#B8F34A] text-[#F4F4F2] dark:text-[#09090B] font-semibold'
                        : 'text-zinc-600 dark:text-[#A1A1AA]'
                    }`}
                  >
                    <Box className="w-3 h-3" />
                    3D View
                  </button>
                )}
              </div>

              {visualTab === '3d' && model3D ? (
                <Industrial3DViewport
                  model={model3D}
                  allowModelSwitch={false}
                  darkMode={darkMode}
                  heightClass="h-[250px]"
                  compact
                />
              ) : visualTab === 'diagram' ? (
                <div className="rounded-lg overflow-hidden border border-[#09090B]/12 dark:border-[#F4F4F2]/12">
                  <PartTechnicalDiagram part={part} className="w-full h-56" showActions />
                </div>
              ) : (
                <div className="rounded-lg overflow-hidden border border-[#09090B]/12 dark:border-[#F4F4F2]/12">
                  <PartVisual part={part} className="w-full h-56" allowToggle={false} />
                </div>
              )}
            </div>

            <div className="md:col-span-7 space-y-3">
              <p className="text-sm text-zinc-600 dark:text-[#A1A1AA] leading-relaxed">{part.description}</p>
              <div className="grid grid-cols-2 gap-3 text-xs pt-1">
                <div>
                  <span className="text-zinc-500 dark:text-[#A1A1AA] block">Manufacturer Part No.</span>
                  <span className="font-mono font-semibold text-[#09090B] dark:text-[#F4F4F2]">{part.mpn}</span>
                </div>
                <div>
                  <span className="text-zinc-500 dark:text-[#A1A1AA] block">Estimated Price</span>
                  <span className="font-mono font-semibold text-[#09090B] dark:text-[#F4F4F2] tabular-nums">
                    ₹{part.referencePriceInr.toLocaleString('en-IN')} / {part.unit}
                  </span>
                </div>
                <div>
                  <span className="text-zinc-500 dark:text-[#A1A1AA] block">Cross-Reference Codes</span>
                  <span className="font-mono text-zinc-700 dark:text-[#A1A1AA]">
                    {part.altMpns.length > 0 ? part.altMpns.join(', ') : 'Standard OEM spec'}
                  </span>
                </div>
                <div>
                  <span className="text-zinc-500 dark:text-[#A1A1AA] block">Minimum Order</span>
                  <span className="font-mono text-zinc-700 dark:text-[#A1A1AA]">
                    {part.moq} {part.unit}
                  </span>
                </div>
              </div>

              {part.fitmentChecklist && part.fitmentChecklist.length > 0 && (
                <div className="p-3 rounded-lg bg-zinc-50 dark:bg-[#09090B] border border-zinc-200 dark:border-zinc-800 space-y-1.5">
                  <div className="text-[11px] font-semibold text-[#09090B] dark:text-[#F4F4F2]">
                    Before-You-Order Fitment Checklist
                  </div>
                  <ul className="space-y-1 text-xs text-zinc-600 dark:text-zinc-300">
                    {part.fitmentChecklist.map((item) => (
                      <li key={item} className="flex items-start gap-1.5">
                        <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600 dark:text-[#B8F34A] mt-0.5 shrink-0" />
                        <span className="font-mono text-[11px]">{item}</span>
                      </li>
                    ))}
                  </ul>
                </div>
              )}

              <div className="flex flex-wrap gap-2 pt-1">
                <button
                  type="button"
                  onClick={() => addPartToCart(part, { openAfterAdd: true })}
                  className="inline-flex items-center gap-1.5 px-4 py-2 rounded-md bg-sky-600 hover:bg-sky-700 text-white text-xs font-semibold cursor-pointer"
                >
                  <ShoppingCart className="w-3.5 h-3.5" />
                  Add to Cart
                </button>
                <button
                  type="button"
                  onClick={() => {
                    onClose();
                    onOpenRfq(part);
                  }}
                  className="inline-flex items-center gap-1.5 px-4 py-2 rounded-md bg-[#B8F34A] hover:bg-[#a9e838] text-[#09090B] text-xs font-semibold cursor-pointer"
                >
                  <FileText className="w-3.5 h-3.5" />
                  Request Quote
                </button>
                <button
                  type="button"
                  onClick={() => toggleComparePart(part.id)}
                  className="inline-flex items-center gap-1.5 px-4 py-2 rounded-md border border-[#09090B]/15 dark:border-[#F4F4F2]/15 text-xs font-semibold text-[#09090B] dark:text-[#F4F4F2] cursor-pointer"
                >
                  <GitCompare className="w-3.5 h-3.5" />
                  {inCompare ? 'Remove from Compare' : 'Compare Specs'}
                </button>
                {valveKitParts.length > 1 && (
                  <button
                    type="button"
                    onClick={() => {
                      valveKitParts.forEach((kp, idx) => {
                        addPartToCart(kp, {
                          quantity: 1,
                          notes: 'DN200 Valve Internals Overhaul Kit (5-part bundle)',
                          openAfterAdd: idx === valveKitParts.length - 1,
                        });
                      });
                    }}
                    className="inline-flex items-center gap-1.5 px-4 py-2 rounded-md bg-[#09090B] dark:bg-zinc-800 hover:bg-zinc-800 dark:hover:bg-zinc-700 text-[#B8F34A] border border-[#B8F34A]/40 text-xs font-semibold cursor-pointer"
                  >
                    <Wrench className="w-3.5 h-3.5" />
                    Add Full {valveKitParts.length}-Part Valve Kit
                  </button>
                )}
              </div>
            </div>
          </div>

          {/* Technical Specifications Table */}
          <div className="space-y-2">
            <h3 className="text-xs font-semibold text-zinc-500 dark:text-zinc-400">
              Technical Specifications
            </h3>
            <div className="grid grid-cols-2 sm:grid-cols-3 gap-3 p-4 rounded-xl bg-zinc-50 dark:bg-[#09090B] border border-zinc-200 dark:border-zinc-800 text-xs">
              {Object.entries(part.specifications).map(([k, v]) => (
                <div key={k}>
                  <div className="text-zinc-500 dark:text-zinc-400 capitalize">
                    {k.replace(/([A-Z])/g, ' $1')}
                  </div>
                  <div className="font-mono font-semibold text-[#09090B] dark:text-[#F4F4F2] mt-0.5">
                    {String(v)}
                  </div>
                </div>
              ))}
            </div>
            <div className="text-xs text-amber-700 dark:text-amber-400 flex items-start gap-2 pt-1">
              <ShieldAlert className="w-4 h-4 shrink-0 mt-0.5" />
              <span>Fitment note: {part.compatibilityNotes}</span>
            </div>
          </div>

          {/* Nearby Sellers Ranked by Live GPS Distance */}
          <div className="space-y-2">
            <h3 className="text-xs font-semibold text-zinc-500 dark:text-zinc-400">
              Nearby Sellers & Ready Stock ({partListings.length} · Nearest First)
            </h3>
            {partListings.length === 0 ? (
              <p className="text-xs text-zinc-500 dark:text-zinc-400">
                No instant stock listed right now. Request a quote to reach verified dealers nearby.
              </p>
            ) : (
              <div className="divide-y divide-zinc-200 dark:divide-zinc-800 border border-zinc-200 dark:border-zinc-800 rounded-xl overflow-hidden">
                {partListings.map(({ inv, sup, distKm }) => {
                  const freshness = computeFreshnessLabel(inv.lastConfirmedAt);
                  const etaMins = distKm !== null ? estimatePickupMinutes(distKm) : null;
                  const cleanName = inv.supplierName.replace(/\s*\[DEMO[^\]]*\]/gi, '').trim();
                  const inRadius = distKm !== null && distKm <= radiusKm;
                  const offerObj: NearbySupplierOffer = {
                    inventoryId: inv.id,
                    supplierId: inv.supplierId,
                    supplierName: cleanName,
                    supplierType: inv.supplierType,
                    district: inv.district,
                    industrialAreaName: inv.industrialAreaName,
                    distanceKm: distKm,
                    unitPriceInr: inv.unitPriceInr,
                    quantity: inv.quantity,
                    moq: inv.moq,
                    leadTimeHours: inv.leadTimeHours,
                    status: inv.status,
                    isSurplus: inv.isSurplus,
                    verificationLevel: sup?.verificationLevel ?? 3,
                    qualityRating: sup?.qualityRating ?? 4.5,
                    ratingCount: sup?.ratingCount ?? 30,
                    onTimeDeliveryRate: sup?.onTimeDeliveryRate ?? 95,
                    isoCertifications: sup?.isoCertifications ?? (sup?.verificationLevel && sup.verificationLevel >= 4 ? ['ISO 9001:2015'] : []),
                    isIsoCertified: sup?.isIsoCertified ?? ((sup?.isoCertifications?.length ?? 0) > 0),
                    lastConfirmedAt: inv.lastConfirmedAt,
                    freshnessLabel: freshness,
                    isDemo: inv.isDemo,
                  };
                  return (
                    <div key={inv.id} className="p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs bg-white dark:bg-[#111317]">
                      <div className="space-y-1">
                        <div className="font-semibold text-[#09090B] dark:text-[#F4F4F2] flex flex-wrap items-center gap-1.5">
                          {inv.supplierType === 'repair_shop' ? (
                            <Wrench className="w-3.5 h-3.5 text-emerald-600 dark:text-[#B8F34A]" />
                          ) : inv.isSurplus ? (
                            <Factory className="w-3.5 h-3.5 text-amber-600" />
                          ) : null}
                          <span>{cleanName}</span>
                          {sup?.isIsoCertified && (
                            <span className="inline-flex items-center gap-1 text-[10px] font-mono font-medium text-emerald-700 dark:text-[#B8F34A] bg-emerald-500/10 dark:bg-[#B8F34A]/10 px-1.5 py-0.5 rounded">
                              <Award className="w-3 h-3" />
                              {sup.isoCertifications[0] || 'ISO Certified'}
                            </span>
                          )}
                          {sup?.qualityRating && (
                            <span className="inline-flex items-center gap-0.5 font-mono text-[11px] text-amber-600 dark:text-amber-400 font-medium tabular-nums">
                              <Star className="w-3 h-3 fill-amber-400 text-amber-500" />
                              {sup.qualityRating.toFixed(1)}
                            </span>
                          )}
                          {distKm !== null && (
                            <span
                              className={`font-mono text-[11px] tabular-nums ${
                                inRadius
                                  ? 'text-emerald-700 dark:text-[#B8F34A]'
                                  : 'text-zinc-500 dark:text-zinc-400'
                              }`}
                            >
                              · {distKm} km{etaMins ? ` (~${etaMins}m)` : ''}
                            </span>
                          )}
                        </div>
                        <div className="text-zinc-500 dark:text-zinc-400 flex flex-wrap items-center gap-x-1.5">
                          <span>{inv.industrialAreaName}, {inv.district}</span>
                          {sup?.onTimeDeliveryRate && (
                            <>
                              <span>·</span>
                              <span className="font-mono text-[11px] text-zinc-600 dark:text-zinc-300 tabular-nums">
                                {sup.onTimeDeliveryRate}% on-time
                              </span>
                            </>
                          )}
                          <span>·</span>
                          <span>{INVENTORY_STATUS_LABELS[inv.status]} ({inv.quantity} {part.unit})</span>
                          <span>·</span>
                          <span className="inline-flex items-center gap-0.5">
                            <Clock className="w-3 h-3" /> {freshness}
                          </span>
                        </div>
                      </div>
                      <div className="flex items-center gap-2.5 shrink-0">
                        <span className="font-mono font-bold text-sm text-[#09090B] dark:text-[#F4F4F2] tabular-nums">
                          ₹{inv.unitPriceInr.toLocaleString('en-IN')}
                        </span>
                        {onOpenExpressHold && inv.quantity > 0 && inv.status !== 'out_of_stock' && (
                          <button
                            type="button"
                            onClick={() => {
                              onClose();
                              onOpenExpressHold(part, offerObj);
                            }}
                            className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-md bg-[#B8F34A] text-[#09090B] font-bold hover:brightness-95 whitespace-nowrap cursor-pointer"
                          >
                            <Zap className="w-3 h-3" />
                            45m Hold
                          </button>
                        )}
                        {inv.isSurplus && (
                          <button
                            type="button"
                            onClick={() => {
                              onClose();
                              onOpenSurplusRequest(part, offerObj);
                            }}
                            className="px-3 py-1.5 rounded-md bg-amber-600 hover:bg-amber-700 text-white font-semibold whitespace-nowrap cursor-pointer"
                          >
                            Request Surplus
                          </button>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}

export function CreateRfqModal({
  part,
  onClose,
}: {
  part: CatalogPart;
  onClose: () => void;
  onOpenAlertCenter?: (part: CatalogPart, notes?: string) => void;
}) {
  const { user, profile, handleGoogleSignIn, createNewRfq, notify } = useIndiq();
  const { district: detectedDistrict } = useUserLocation();
  const resolvedDefaultDistrict =
    profile?.district ||
    (detectedDistrict && detectedDistrict !== 'All' ? detectedDistrict : MAHARASHTRA_DISTRICTS[0]);
  const initialAreas = MAHARASHTRA_INDUSTRIAL_AREAS.filter(
    (a) => a.district === resolvedDefaultDistrict
  );
  const initialArea =
    (profile?.industrialArea && initialAreas.some((a) => a.name === profile.industrialArea)
      ? profile.industrialArea
      : initialAreas[0]?.name) || `${resolvedDefaultDistrict} Industrial Belt`;

  const [quantity, setQuantity] = useState(Math.max(part.moq, 2));
  const [urgency, setUrgency] = useState<'standard' | 'urgent_24h' | 'breakdown_critical'>('breakdown_critical');
  const [district, setDistrict] = useState(resolvedDefaultDistrict);
  const [industrialArea, setIndustrialArea] = useState(initialArea);
  const [notes, setNotes] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const areaOptions = MAHARASHTRA_INDUSTRIAL_AREAS.filter((a) => a.district === district);

  const handleSave = async (status: 'draft' | 'submitted') => {
    if (!user) {
      const signedIn = await handleGoogleSignIn();
      if (!signedIn) return;
    }
    setSubmitting(true);
    try {
      await createNewRfq({
        partId: part.id,
        partSku: part.sku,
        partName: part.name,
        category: part.category,
        quantity,
        urgency,
        targetDistrict: district,
        targetIndustrialArea: industrialArea || `${district} Industrial Belt`,
        technicalNotes: notes,
        status,
      });

      onClose();
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Failed to create RFQ.', 'error');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 bg-zinc-950/60 backdrop-blur-xs flex items-center justify-center p-4"
      role="dialog"
      aria-modal="true"
      aria-label={`Request quotation for ${part.name}`}
    >
      <div className="bg-white dark:bg-[#111317] border border-zinc-200 dark:border-zinc-800 rounded-2xl max-w-lg w-full p-6 space-y-5 shadow-2xl">
        <div className="flex items-start justify-between gap-4">
          <div>
            <div className="text-xs font-mono text-[#09090B] dark:text-[#B8F34A]">
              Request for Quotation · {part.sku}
            </div>
            <h2 className="font-display text-lg font-bold text-[#09090B] dark:text-[#F4F4F2] mt-0.5">
              {part.name}
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close RFQ modal"
            className="text-zinc-400 hover:text-zinc-700 cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="grid grid-cols-2 gap-4 text-sm">
          <div>
            <label className="block text-xs font-semibold text-zinc-600 dark:text-zinc-400 mb-1">
              Quantity ({part.unit})
            </label>
            <input
              type="number"
              min={1}
              max={10000}
              value={quantity}
              onChange={(e) => setQuantity(Math.min(10000, Math.max(1, Number(e.target.value) || 1)))}
              className="w-full px-3 py-2 rounded-lg bg-zinc-50 dark:bg-[#09090B] border border-zinc-200 dark:border-zinc-700 font-mono"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold text-zinc-600 dark:text-zinc-400 mb-1">
              Procurement Urgency
            </label>
            <select
              value={urgency}
              onChange={(e) => setUrgency(e.target.value as typeof urgency)}
              className="w-full px-3 py-2 rounded-lg bg-zinc-50 dark:bg-[#09090B] border border-zinc-200 dark:border-zinc-700"
            >
              <option value="breakdown_critical">Breakdown Critical (Line Stopped)</option>
              <option value="urgent_24h">Urgent (Within 24h)</option>
              <option value="standard">Standard Planned</option>
            </select>
          </div>
          <div>
            <label className="block text-xs font-semibold text-zinc-600 dark:text-zinc-400 mb-1">
              Delivery District
            </label>
            <select
              value={district}
              onChange={(e) => {
                setDistrict(e.target.value);
                const firstArea = MAHARASHTRA_INDUSTRIAL_AREAS.find((a) => a.district === e.target.value);
                if (firstArea) setIndustrialArea(firstArea.name);
              }}
              className="w-full px-3 py-2 rounded-lg bg-zinc-50 dark:bg-[#09090B] border border-zinc-200 dark:border-zinc-700"
            >
              {MAHARASHTRA_DISTRICTS.map((d) => (
                <option key={d} value={d}>
                  {d}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label className="block text-xs font-semibold text-zinc-600 dark:text-zinc-400 mb-1">
              MIDC Industrial Area
            </label>
            <select
              value={industrialArea}
              onChange={(e) => setIndustrialArea(e.target.value)}
              className="w-full px-3 py-2 rounded-lg bg-zinc-50 dark:bg-[#09090B] border border-zinc-200 dark:border-zinc-700"
            >
              {areaOptions.map((a) => (
                <option key={a.id} value={a.name}>
                  {a.name}
                </option>
              ))}
            </select>
          </div>
        </div>

        <div>
          <label className="block text-xs font-semibold text-zinc-600 dark:text-zinc-400 mb-1">
            Technical Notes (seal preference, machine model, delivery gate)
          </label>
          <textarea
            rows={3}
            value={notes}
            onChange={(e) => setNotes(e.target.value)}
            placeholder="Specify exact clearance, brand requirement, or urgent dispatch instructions..."
            className="w-full px-3 py-2 rounded-lg bg-zinc-50 dark:bg-[#09090B] border border-zinc-200 dark:border-zinc-700 text-sm"
          />
        </div>

        {!user && (
          <p className="text-xs text-amber-700 dark:text-amber-400">
            Submitting will prompt Google Sign-In so your RFQ is persisted securely to Firestore.
          </p>
        )}

        <div className="flex items-center justify-end gap-2.5 pt-2">
          <button
            type="button"
            disabled={submitting}
            onClick={() => void handleSave('draft')}
            className="px-4 py-2 rounded-lg border border-zinc-200 dark:border-zinc-700 text-sm font-semibold text-zinc-700 dark:text-zinc-200 cursor-pointer"
          >
            Save Draft
          </button>
          <button
            type="button"
            disabled={submitting}
            onClick={() => void handleSave('submitted')}
            className="inline-flex items-center gap-2 px-5 py-2 rounded-lg bg-[#09090B] hover:bg-zinc-800 dark:bg-[#B8F34A] dark:hover:brightness-95 text-[#F4F4F2] dark:text-[#09090B] text-sm font-semibold cursor-pointer disabled:opacity-60"
          >
            {submitting && <Loader2 className="w-4 h-4 animate-spin" />}
            Submit RFQ to Suppliers
          </button>
        </div>
      </div>
    </div>
  );
}

export function SurplusRequestModal({
  part,
  offer,
  onClose,
}: {
  part: CatalogPart;
  offer: NearbySupplierOffer;
  onClose: () => void;
}) {
  const { user, handleGoogleSignIn, createNewSurplusRequest, notify } = useIndiq();
  const [qty, setQty] = useState(1);
  const [urgency, setUrgency] = useState<'breakdown_critical' | 'urgent_24h' | 'planned'>('breakdown_critical');
  const [notes, setNotes] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user) {
      const signedIn = await handleGoogleSignIn();
      if (!signedIn) return;
    }
    setSubmitting(true);
    try {
      await createNewSurplusRequest({
        inventoryId: offer.inventoryId,
        partId: part.id,
        partName: part.name,
        partSku: part.sku,
        holderSupplierId: offer.supplierId,
        holderFactoryName: offer.supplierName,
        requestedQty: qty,
        urgency,
        notes,
      });
      onClose();
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Failed to request surplus stock.', 'error');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 bg-zinc-950/60 backdrop-blur-xs flex items-center justify-center p-4"
      role="dialog"
      aria-modal="true"
      aria-label={`Request surplus stock for ${part.name}`}
    >
      <form
        onSubmit={handleSubmit}
        className="bg-white dark:bg-[#111317] border border-zinc-200 dark:border-zinc-800 rounded-2xl max-w-lg w-full p-6 space-y-5 shadow-2xl"
      >
        <div className="flex items-start justify-between gap-4">
          <div>
            <div className="text-xs font-mono text-amber-600 dark:text-amber-400">
              Factory-to-Factory Surplus Transfer Request
            </div>
            <h2 className="font-display text-lg font-bold text-[#09090B] dark:text-[#F4F4F2] mt-0.5">
              {part.name}
            </h2>
            <p className="text-xs text-zinc-500 dark:text-zinc-400 mt-0.5">
              Holding Factory: {offer.supplierName} ({offer.industrialAreaName}, {offer.district})
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close surplus request modal"
            className="text-zinc-400 hover:text-zinc-700 cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="grid grid-cols-2 gap-4 text-sm">
          <div>
            <label className="block text-xs font-semibold text-zinc-600 dark:text-zinc-400 mb-1">
              Requested Qty (max {offer.quantity})
            </label>
            <input
              type="number"
              min={1}
              max={Math.max(1, offer.quantity)}
              value={qty}
              onChange={(e) =>
                setQty(Math.min(Math.max(1, offer.quantity), Math.max(1, Number(e.target.value) || 1)))
              }
              className="w-full px-3 py-2 rounded-lg bg-zinc-50 dark:bg-[#09090B] border border-zinc-200 dark:border-zinc-700 font-mono"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold text-zinc-600 dark:text-zinc-400 mb-1">
              Urgency
            </label>
            <select
              value={urgency}
              onChange={(e) => setUrgency(e.target.value as typeof urgency)}
              className="w-full px-3 py-2 rounded-lg bg-zinc-50 dark:bg-[#09090B] border border-zinc-200 dark:border-zinc-700"
            >
              <option value="breakdown_critical">Breakdown Critical</option>
              <option value="urgent_24h">Urgent (24h)</option>
              <option value="planned">Planned Maintenance</option>
            </select>
          </div>
        </div>

        <div>
          <label className="block text-xs font-semibold text-zinc-600 dark:text-zinc-400 mb-1">
            Pickup / Transfer Coordination Notes
          </label>
          <textarea
            rows={3}
            value={notes}
            onChange={(e) => setNotes(e.target.value)}
            placeholder="Share maintenance contact window or pickup readiness..."
            className="w-full px-3 py-2 rounded-lg bg-zinc-50 dark:bg-[#09090B] border border-zinc-200 dark:border-zinc-700 text-sm"
          />
        </div>

        <div className="flex items-center justify-end gap-2.5">
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-2 rounded-lg border border-zinc-200 dark:border-zinc-700 text-sm font-semibold cursor-pointer"
          >
            Cancel
          </button>
          <button
            type="submit"
            disabled={submitting}
            className="inline-flex items-center gap-2 px-5 py-2 rounded-lg bg-amber-600 hover:bg-amber-700 text-white text-sm font-semibold cursor-pointer disabled:opacity-60"
          >
            {submitting && <Loader2 className="w-4 h-4 animate-spin" />}
            Send Surplus Request
          </button>
        </div>
      </form>
    </div>
  );
}
