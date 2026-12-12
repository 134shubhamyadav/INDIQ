import { useState } from 'react';
import { BellRing, Box, Factory, FileText, GitCompare, Image as ImageIcon, Loader2, ShieldAlert, X } from 'lucide-react';
import { useIndiq } from '../context/IndiqContext';
import { MAHARASHTRA_DISTRICTS, MAHARASHTRA_INDUSTRIAL_AREAS } from '../data/maharashtraAreas';
import { computeFreshnessLabel } from '../lib/matchingEngine';
import {
  INVENTORY_STATUS_LABELS,
  type CatalogPart,
  type NearbySupplierOffer,
} from '../types/indiq';
import { PartVisual } from './PartVisual';
import { Industrial3DViewport } from './three/Industrial3DViewport';
import type { IndustrialModelKind } from './three/industrialModels';

function resolvePart3DModel(imageKey: CatalogPart['imageKey']): IndustrialModelKind | null {
  if (imageKey === 'bearing') return 'bearing';
  if (imageKey === 'motor') return 'motor';
  if (imageKey === 'hydraulic') return 'pump';
  if (imageKey === 'gearbox') return 'gearbox';
  return null;
}

export function PartDetailModal({
  part,
  onClose,
  onOpenRfq,
  onOpenSurplusRequest,
}: {
  part: CatalogPart;
  onClose: () => void;
  onOpenRfq: (part: CatalogPart) => void;
  onOpenSurplusRequest: (part: CatalogPart, offer: NearbySupplierOffer) => void;
}) {
  const { inventory, suppliers, comparePartIds, toggleComparePart, darkMode } = useIndiq();
  const partListings = inventory.filter((i) => i.partId === part.id);
  const inCompare = comparePartIds.includes(part.id);
  const model3D = resolvePart3DModel(part.imageKey);
  const [inspect3D, setInspect3D] = useState(false);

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
              {part.category} · {part.sku} · {part.manufacturer}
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
              {model3D && (
                <div className="inline-flex rounded-md bg-[#F4F4F2] dark:bg-[#18181B] border border-[#09090B]/12 dark:border-[#F4F4F2]/12 p-0.5 text-[11px] font-mono">
                  <button
                    type="button"
                    onClick={() => setInspect3D(false)}
                    className={`inline-flex items-center gap-1 px-2.5 py-1 rounded cursor-pointer ${
                      !inspect3D
                        ? 'bg-[#09090B] dark:bg-[#B8F34A] text-[#F4F4F2] dark:text-[#09090B] font-semibold'
                        : 'text-zinc-600 dark:text-[#A1A1AA]'
                    }`}
                  >
                    <ImageIcon className="w-3 h-3" />
                    2D Reference
                  </button>
                  <button
                    type="button"
                    onClick={() => setInspect3D(true)}
                    className={`inline-flex items-center gap-1 px-2.5 py-1 rounded cursor-pointer ${
                      inspect3D
                        ? 'bg-[#09090B] dark:bg-[#B8F34A] text-[#F4F4F2] dark:text-[#09090B] font-semibold'
                        : 'text-zinc-600 dark:text-[#A1A1AA]'
                    }`}
                  >
                    <Box className="w-3 h-3" />
                    3D Exploded
                  </button>
                </div>
              )}

              {inspect3D && model3D ? (
                <Industrial3DViewport
                  model={model3D}
                  allowModelSwitch={false}
                  darkMode={darkMode}
                  heightClass="h-[260px]"
                  compact
                />
              ) : (
                <div className="rounded-lg overflow-hidden border border-[#09090B]/12 dark:border-[#F4F4F2]/12">
                  <PartVisual part={part} className="w-full h-52" />
                </div>
              )}
            </div>

            <div className="md:col-span-7 space-y-3">
              <p className="text-sm text-zinc-600 dark:text-[#A1A1AA] leading-relaxed">{part.description}</p>
              <div className="grid grid-cols-2 gap-3 text-xs pt-2">
                <div>
                  <span className="text-zinc-500 dark:text-[#A1A1AA] block">Manufacturer Part No.</span>
                  <span className="font-mono font-semibold text-[#09090B] dark:text-[#F4F4F2]">{part.mpn}</span>
                </div>
                <div>
                  <span className="text-zinc-500 dark:text-[#A1A1AA] block">Reference Price (DEMO)</span>
                  <span className="font-mono font-semibold text-[#09090B] dark:text-[#F4F4F2]">
                    ₹{part.referencePriceInr.toLocaleString('en-IN')} / {part.unit}
                  </span>
                </div>
                <div>
                  <span className="text-zinc-500 dark:text-[#A1A1AA] block">Alternative MPNs</span>
                  <span className="font-mono text-zinc-700 dark:text-[#A1A1AA]">
                    {part.altMpns.length > 0 ? part.altMpns.join(', ') : 'None listed'}
                  </span>
                </div>
                <div>
                  <span className="text-zinc-500 dark:text-[#A1A1AA] block">Provenance</span>
                  <span className="text-zinc-700 dark:text-[#A1A1AA]">
                    {part.sourceName} · {part.lastUpdated}
                  </span>
                </div>
              </div>
              <div className="flex flex-wrap gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => {
                    onClose();
                    onOpenRfq(part);
                  }}
                  className="inline-flex items-center gap-1.5 px-4 py-2 rounded-md bg-[#B8F34A] hover:bg-[#a9e838] text-[#09090B] text-xs font-semibold cursor-pointer"
                >
                  <FileText className="w-3.5 h-3.5" />
                  Create RFQ
                </button>
                <button
                  type="button"
                  onClick={() => toggleComparePart(part.id)}
                  className="inline-flex items-center gap-1.5 px-4 py-2 rounded-md border border-[#09090B]/15 dark:border-[#F4F4F2]/15 text-xs font-semibold text-[#09090B] dark:text-[#F4F4F2] cursor-pointer"
                >
                  <GitCompare className="w-3.5 h-3.5" />
                  {inCompare ? 'Remove from Compare' : 'Add to Compare'}
                </button>
              </div>
            </div>
          </div>

          {/* Technical Specifications Table */}
          <div className="space-y-2">
            <h3 className="text-xs font-mono uppercase tracking-wider text-slate-500 dark:text-slate-400 font-semibold">
              Technical Specifications
            </h3>
            <div className="grid grid-cols-2 sm:grid-cols-3 gap-3 p-4 rounded-xl bg-slate-50 dark:bg-[#0D1628] border border-slate-200 dark:border-slate-800 text-xs">
              {Object.entries(part.specifications).map(([k, v]) => (
                <div key={k}>
                  <div className="text-slate-500 dark:text-slate-400 font-mono">{k}</div>
                  <div className="font-mono font-semibold text-[#0F172A] dark:text-white mt-0.5">
                    {String(v)}
                  </div>
                </div>
              ))}
            </div>
            <div className="text-xs text-amber-700 dark:text-amber-400 flex items-start gap-2 pt-1">
              <ShieldAlert className="w-4 h-4 shrink-0 mt-0.5" />
              <span>Compatibility note: {part.compatibilityNotes}</span>
            </div>
          </div>

          {/* Maharashtra Suppliers & Surplus */}
          <div className="space-y-2">
            <h3 className="text-xs font-mono uppercase tracking-wider text-slate-500 dark:text-slate-400 font-semibold">
              Maharashtra Supplier & Surplus Stock ({partListings.length})
            </h3>
            {partListings.length === 0 ? (
              <p className="text-xs text-slate-500 dark:text-slate-400">
                No direct stock listings found. Create an RFQ to receive quotations.
              </p>
            ) : (
              <div className="divide-y divide-slate-200 dark:divide-slate-800 border border-slate-200 dark:border-slate-800 rounded-xl overflow-hidden">
                {partListings.map((inv) => {
                  const sup = suppliers.find((s) => s.id === inv.supplierId);
                  const freshness = computeFreshnessLabel(inv.lastConfirmedAt);
                  return (
                    <div key={inv.id} className="p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs">
                      <div className="space-y-0.5">
                        <div className="font-semibold text-[#0F172A] dark:text-white">
                          {inv.isSurplus && <Factory className="w-3.5 h-3.5 inline mr-1 text-amber-600" />}
                          {inv.supplierName}
                          {inv.isDemo ? ' · DEMO' : ''}
                        </div>
                        <div className="text-slate-500 dark:text-slate-400">
                          {inv.industrialAreaName}, {inv.district} · {INVENTORY_STATUS_LABELS[inv.status]} ({inv.quantity} qty) · {freshness}
                        </div>
                      </div>
                      <div className="flex items-center gap-3 shrink-0">
                        <span className="font-mono font-bold text-sm text-[#0F172A] dark:text-white">
                          ₹{inv.unitPriceInr.toLocaleString('en-IN')}
                        </span>
                        {inv.isSurplus && (
                          <button
                            type="button"
                            onClick={() => {
                              onClose();
                              onOpenSurplusRequest(part, {
                                inventoryId: inv.id,
                                supplierId: inv.supplierId,
                                supplierName: inv.supplierName,
                                supplierType: inv.supplierType,
                                district: inv.district,
                                industrialAreaName: inv.industrialAreaName,
                                distanceKm: null,
                                unitPriceInr: inv.unitPriceInr,
                                quantity: inv.quantity,
                                moq: inv.moq,
                                leadTimeHours: inv.leadTimeHours,
                                status: inv.status,
                                isSurplus: true,
                                verificationLevel: sup?.verificationLevel ?? 2,
                                lastConfirmedAt: inv.lastConfirmedAt,
                                freshnessLabel: freshness,
                                isDemo: inv.isDemo,
                              });
                            }}
                            className="px-3 py-1.5 rounded-md bg-amber-600 hover:bg-amber-700 text-white font-semibold cursor-pointer"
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
  onOpenAlertCenter,
}: {
  part: CatalogPart;
  onClose: () => void;
  onOpenAlertCenter?: (part: CatalogPart, notes?: string) => void;
}) {
  const { user, profile, handleGoogleSignIn, createNewRfq, notify } = useIndiq();
  const [quantity, setQuantity] = useState(Math.max(part.moq, 2));
  const [urgency, setUrgency] = useState<'standard' | 'urgent_24h' | 'breakdown_critical'>('breakdown_critical');
  const [district, setDistrict] = useState(profile?.district || 'Pune');
  const [industrialArea, setIndustrialArea] = useState(
    profile?.industrialArea || 'Chakan MIDC Phase I–IV'
  );
  const [notes, setNotes] = useState('');
  const [broadcastWebhook, setBroadcastWebhook] = useState(true);
  const [submitting, setSubmitting] = useState(false);

  const areaOptions = MAHARASHTRA_INDUSTRIAL_AREAS.filter((a) => a.district === district);

  const handleSave = async (status: 'draft' | 'submitted') => {
    if (!user) {
      const signedIn = await handleGoogleSignIn();
      if (!signedIn) return;
    }
    setSubmitting(true);
    try {
      const created = await createNewRfq({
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

      if (status === 'submitted' && broadcastWebhook && urgency !== 'standard') {
        let savedPrefs: {
          ntfyTopic?: string;
          callmebotPhone?: string;
          callmebotApiKey?: string;
          textbeltPhone?: string;
          customWebhookUrl?: string;
        } = {};
        try {
          const raw = localStorage.getItem('indiq_free_webhook_prefs_v1');
          if (raw) savedPrefs = JSON.parse(raw);
        } catch {
          // ignore
        }

        const channels: string[] = ['direct_links'];
        if (savedPrefs.ntfyTopic) channels.push('ntfy');
        if (savedPrefs.callmebotPhone && savedPrefs.callmebotApiKey) channels.push('callmebot_whatsapp');
        if (savedPrefs.customWebhookUrl) channels.push('custom_webhook');

        const matchedArea = MAHARASHTRA_INDUSTRIAL_AREAS.find((a) => a.name === industrialArea);
        try {
          const res = await fetch('/api/alerts/broadcast', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
              rfqNumber: created.rfqNumber,
              factoryName: profile?.organizationName || user?.displayName || 'Maharashtra Plant',
              partId: part.id,
              partName: part.name,
              partSku: part.sku,
              category: part.category,
              quantity,
              urgency,
              originAreaId: matchedArea?.id,
              district,
              radiusKm: 60,
              technicalNotes: notes,
              channels,
              ...savedPrefs,
            }),
          });
          if (res.ok) {
            const bData = await res.json();
            notify(
              `Urgent alert broadcasted to ${bData.recipients?.length ?? 0} nearby ${district} suppliers.`,
              'success'
            );
          }
        } catch {
          // RFQ itself succeeded; alert center remains available
        }
      }

      onClose();
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Failed to create RFQ.', 'error');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 bg-slate-950/60 backdrop-blur-xs flex items-center justify-center p-4">
      <div className="bg-white dark:bg-[#111A2E] border border-slate-200 dark:border-slate-800 rounded-2xl max-w-lg w-full p-6 space-y-5 shadow-2xl">
        <div className="flex items-start justify-between gap-4">
          <div>
            <div className="text-xs font-mono text-[#0284C7] dark:text-[#38BDF8]">
              Request for Quotation · {part.sku}
            </div>
            <h2 className="font-display text-lg font-bold text-[#0F172A] dark:text-white mt-0.5">
              {part.name}
            </h2>
          </div>
          <button type="button" onClick={onClose} className="text-slate-400 hover:text-slate-700 cursor-pointer">
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="grid grid-cols-2 gap-4 text-sm">
          <div>
            <label className="block text-xs font-semibold text-slate-600 dark:text-slate-400 mb-1">
              Quantity ({part.unit})
            </label>
            <input
              type="number"
              min={1}
              max={10000}
              value={quantity}
              onChange={(e) => setQuantity(Math.max(1, Number(e.target.value)))}
              className="w-full px-3 py-2 rounded-lg bg-slate-50 dark:bg-[#0D1628] border border-slate-200 dark:border-slate-700 font-mono"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-600 dark:text-slate-400 mb-1">
              Procurement Urgency
            </label>
            <select
              value={urgency}
              onChange={(e) => setUrgency(e.target.value as typeof urgency)}
              className="w-full px-3 py-2 rounded-lg bg-slate-50 dark:bg-[#0D1628] border border-slate-200 dark:border-slate-700"
            >
              <option value="breakdown_critical">Breakdown Critical (Line Stopped)</option>
              <option value="urgent_24h">Urgent (Within 24h)</option>
              <option value="standard">Standard Planned</option>
            </select>
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-600 dark:text-slate-400 mb-1">
              Delivery District
            </label>
            <select
              value={district}
              onChange={(e) => {
                setDistrict(e.target.value);
                const firstArea = MAHARASHTRA_INDUSTRIAL_AREAS.find((a) => a.district === e.target.value);
                if (firstArea) setIndustrialArea(firstArea.name);
              }}
              className="w-full px-3 py-2 rounded-lg bg-slate-50 dark:bg-[#0D1628] border border-slate-200 dark:border-slate-700"
            >
              {MAHARASHTRA_DISTRICTS.map((d) => (
                <option key={d} value={d}>
                  {d}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-600 dark:text-slate-400 mb-1">
              MIDC Industrial Area
            </label>
            <select
              value={industrialArea}
              onChange={(e) => setIndustrialArea(e.target.value)}
              className="w-full px-3 py-2 rounded-lg bg-slate-50 dark:bg-[#0D1628] border border-slate-200 dark:border-slate-700"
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
          <label className="block text-xs font-semibold text-slate-600 dark:text-slate-400 mb-1">
            Technical Notes (seal preference, machine model, delivery gate)
          </label>
          <textarea
            rows={3}
            value={notes}
            onChange={(e) => setNotes(e.target.value)}
            placeholder="Specify exact clearance, brand requirement, or urgent dispatch instructions..."
            className="w-full px-3 py-2 rounded-lg bg-slate-50 dark:bg-[#0D1628] border border-slate-200 dark:border-slate-700 text-sm"
          />
        </div>

        {urgency !== 'standard' && (
          <div className="p-3.5 rounded-lg bg-amber-50/70 dark:bg-amber-950/30 border border-amber-200 dark:border-amber-900/50 space-y-2 text-xs">
            <label className="flex items-start gap-2 cursor-pointer text-amber-900 dark:text-amber-200 font-medium">
              <input
                type="checkbox"
                checked={broadcastWebhook}
                onChange={(e) => setBroadcastWebhook(e.target.checked)}
                className="mt-0.5 rounded border-amber-400"
              />
              <span>
                Automatically trigger free urgent webhook / WhatsApp / SMS alert broadcast to nearby {district} suppliers on submit.
              </span>
            </label>
            {onOpenAlertCenter && (
              <button
                type="button"
                onClick={() => {
                  onClose();
                  onOpenAlertCenter(part, notes);
                }}
                className="inline-flex items-center gap-1.5 text-amber-800 dark:text-amber-300 font-semibold hover:underline pl-6 cursor-pointer"
              >
                <BellRing className="w-3.5 h-3.5" />
                Configure free WhatsApp / SMS / ntfy.sh webhooks →
              </button>
            )}
          </div>
        )}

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
            className="px-4 py-2 rounded-lg border border-slate-200 dark:border-slate-700 text-sm font-semibold text-slate-700 dark:text-slate-200 cursor-pointer"
          >
            Save Draft
          </button>
          <button
            type="button"
            disabled={submitting}
            onClick={() => void handleSave('submitted')}
            className="inline-flex items-center gap-2 px-5 py-2 rounded-lg bg-[#0F2C59] hover:bg-[#173D7A] dark:bg-[#0284C7] text-white text-sm font-semibold cursor-pointer disabled:opacity-60"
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
    <div className="fixed inset-0 z-50 bg-slate-950/60 backdrop-blur-xs flex items-center justify-center p-4">
      <form
        onSubmit={handleSubmit}
        className="bg-white dark:bg-[#111A2E] border border-slate-200 dark:border-slate-800 rounded-2xl max-w-lg w-full p-6 space-y-5 shadow-2xl"
      >
        <div className="flex items-start justify-between gap-4">
          <div>
            <div className="text-xs font-mono text-amber-600 dark:text-amber-400">
              Factory-to-Factory Surplus Transfer Request
            </div>
            <h2 className="font-display text-lg font-bold text-[#0F172A] dark:text-white mt-0.5">
              {part.name}
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
              Holding Factory: {offer.supplierName} ({offer.industrialAreaName}, {offer.district})
            </p>
          </div>
          <button type="button" onClick={onClose} className="text-slate-400 hover:text-slate-700 cursor-pointer">
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="grid grid-cols-2 gap-4 text-sm">
          <div>
            <label className="block text-xs font-semibold text-slate-600 dark:text-slate-400 mb-1">
              Requested Qty (max {offer.quantity})
            </label>
            <input
              type="number"
              min={1}
              max={Math.max(1, offer.quantity)}
              value={qty}
              onChange={(e) => setQty(Math.max(1, Number(e.target.value)))}
              className="w-full px-3 py-2 rounded-lg bg-slate-50 dark:bg-[#0D1628] border border-slate-200 dark:border-slate-700 font-mono"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-600 dark:text-slate-400 mb-1">
              Urgency
            </label>
            <select
              value={urgency}
              onChange={(e) => setUrgency(e.target.value as typeof urgency)}
              className="w-full px-3 py-2 rounded-lg bg-slate-50 dark:bg-[#0D1628] border border-slate-200 dark:border-slate-700"
            >
              <option value="breakdown_critical">Breakdown Critical</option>
              <option value="urgent_24h">Urgent (24h)</option>
              <option value="planned">Planned Maintenance</option>
            </select>
          </div>
        </div>

        <div>
          <label className="block text-xs font-semibold text-slate-600 dark:text-slate-400 mb-1">
            Pickup / Transfer Coordination Notes
          </label>
          <textarea
            rows={3}
            value={notes}
            onChange={(e) => setNotes(e.target.value)}
            placeholder="Share maintenance contact window or pickup readiness..."
            className="w-full px-3 py-2 rounded-lg bg-slate-50 dark:bg-[#0D1628] border border-slate-200 dark:border-slate-700 text-sm"
          />
        </div>

        <div className="flex items-center justify-end gap-2.5">
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-2 rounded-lg border border-slate-200 dark:border-slate-700 text-sm font-semibold cursor-pointer"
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
