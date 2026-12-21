import { useState } from 'react';
import {
  Bookmark,
  Check,
  CheckCircle2,
  Factory,
  FileText,
  PackageCheck,
  Search,
  Settings,
  X,
} from 'lucide-react';
import { useDemo } from '../context/DemoContext';
import { useIndiq } from '../context/IndiqContext';
import { apiFetch } from '../lib/apiClient';
import { computeFreshnessLabel } from '../lib/matchingEngine';
import {
  INVENTORY_STATUS_LABELS,
  type CatalogPart,
  type NearbySupplierOffer,
} from '../types/indiq';
import { AuthOnboardingView } from './AuthOnboardingView';
import { UrgentAlertCenter } from './UrgentAlertCenter';

export type BuyerTab =
  | 'overview'
  | 'saved'
  | 'rfqs'
  | 'quotations'
  | 'orders'
  | 'surplus'
  | 'alerts'
  | 'settings';

interface BuyerDashboardProps {
  activeTab: BuyerTab;
  onChangeTab: (tab: BuyerTab) => void;
  onOpenDiscover: () => void;
  onOpenRfq: (part: CatalogPart) => void;
  onOpenSurplusRequest: (part: CatalogPart, offer: NearbySupplierOffer) => void;
}

export function BuyerDashboard({
  activeTab,
  onChangeTab,
  onOpenDiscover,
  onOpenRfq,
  onOpenSurplusRequest,
}: BuyerDashboardProps) {
  const {
    user,
    catalogParts,
    inventory,
    suppliers,
    rfqs,
    quotations,
    orders,
    surplusRequests,
    savedPartIds,
    toggleSavePart,
    changeRfqStatus,
    acceptQuotationAndOrder,
    rejectQuotation,
    advanceOrderStatus,
    notify,
  } = useIndiq();

  const { isDemoMode } = useDemo();
  const [busyId, setBusyId] = useState<string | null>(null);

  const savedParts = catalogParts.filter((p) => savedPartIds.includes(p.id));
  const surplusInventory = inventory.filter((i) => i.isSurplus);

  const handleAcceptQuote = async (quoteId: string) => {
    const q = quotations.find((item) => item.id === quoteId);
    if (!q) return;
    if (q.isDemo) {
      if (!isDemoMode) {
        notify('Open Demo Sandbox (or LineDown Intelligence) to accept sandbox quotations end-to-end.', 'info');
        return;
      }
      setBusyId(quoteId);
      try {
        const res = await apiFetch(`/api/procurement/quotations/${encodeURIComponent(quoteId)}/accept`, {
          method: 'POST',
        });
        const body = (await res.json().catch(() => ({}))) as { order?: { orderNumber?: string }; error?: string };
        if (!res.ok) {
          notify(body.error || 'Quotation could not be accepted in sandbox.', 'error');
        } else {
          notify(`Sandbox order ${body.order?.orderNumber ?? ''} confirmed from demo quotation.`, 'success');
        }
      } catch {
        notify('Could not reach sandbox procurement endpoint.', 'error');
      } finally {
        setBusyId(null);
      }
      return;
    }
    setBusyId(quoteId);
    try {
      const parentRfq = rfqs.find((r) => r.id === q.rfqId);
      await acceptQuotationAndOrder(q, parentRfq);
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Could not accept quotation.', 'error');
    } finally {
      setBusyId(null);
    }
  };

  if (activeTab === 'settings') {
    return <AuthOnboardingView onComplete={() => onChangeTab('overview')} />;
  }

  if (activeTab === 'alerts') {
    return <UrgentAlertCenter />;
  }

  return (
    <div className="space-y-6">
      {activeTab === 'overview' && (
        <div className="space-y-6">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div>
              <h1 className="font-display text-2xl font-bold text-[#09090B] dark:text-[#F4F4F2]">
                Factory Procurement Overview
              </h1>
              <p className="text-xs text-zinc-500 dark:text-zinc-400 mt-1">
                Track active RFQs, supplier quotations, factory surplus transfers, and deliveries.
              </p>
            </div>
            <button
              type="button"
              onClick={onOpenDiscover}
              className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-[#09090B] hover:bg-zinc-800 dark:bg-[#B8F34A] dark:hover:brightness-95 text-[#F4F4F2] dark:text-[#09090B] text-sm font-semibold cursor-pointer"
            >
              <Search className="w-4 h-4" />
              Discover Spare Parts
            </button>
          </div>

          {/* KPI Grid strictly derived from actual state */}
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
            {[
              { label: 'Active RFQs', val: rfqs.length, tab: 'rfqs' as BuyerTab },
              { label: 'Quotations Received', val: quotations.length, tab: 'quotations' as BuyerTab },
              { label: 'Procurement Orders', val: orders.length, tab: 'orders' as BuyerTab },
              { label: 'Saved Components', val: savedParts.length, tab: 'saved' as BuyerTab },
            ].map((kpi) => (
              <button
                key={kpi.label}
                type="button"
                onClick={() => onChangeTab(kpi.tab)}
                className="text-left p-5 rounded-xl bg-white dark:bg-[#111317] border border-zinc-200 dark:border-zinc-800 hover:border-[#09090B] dark:hover:border-[#B8F34A] transition-colors cursor-pointer"
              >
                <div className="text-xs text-zinc-500 dark:text-zinc-400">{kpi.label}</div>
                <div className="font-mono text-2xl font-bold text-[#09090B] dark:text-[#F4F4F2] mt-1 tabular-nums">
                  {kpi.val}
                </div>
              </button>
            ))}
          </div>

          {/* Recent RFQs & Surplus Activity */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            <div className="p-5 rounded-xl bg-white dark:bg-[#111317] border border-zinc-200 dark:border-zinc-800 space-y-3">
              <div className="flex items-center justify-between">
                <h2 className="font-display font-bold text-sm text-[#09090B] dark:text-[#F4F4F2]">
                  Recent RFQs
                </h2>
                <button
                  type="button"
                  onClick={() => onChangeTab('rfqs')}
                  className="text-xs font-semibold text-[#09090B] dark:text-[#B8F34A] hover:underline cursor-pointer"
                >
                  View all →
                </button>
              </div>
              <div className="divide-y divide-zinc-200 dark:divide-zinc-800 text-xs">
                {rfqs.slice(0, 4).map((r) => (
                  <div key={r.id} className="py-3 flex items-center justify-between gap-2">
                    <div>
                      <div className="font-semibold text-[#09090B] dark:text-[#F4F4F2]">
                        {r.rfqNumber} · {r.partName}
                      </div>
                      <div className="text-zinc-500 font-mono mt-0.5">
                        Qty {r.quantity} · {r.targetDistrict} · {r.urgency.replace('_', ' ')}
                        {r.isDemo ? ' · DEMO' : ''}
                      </div>
                    </div>
                    <span className="font-mono font-semibold text-[#09090B] dark:text-[#B8F34A] uppercase">
                      {r.status}
                    </span>
                  </div>
                ))}
              </div>
            </div>

            <div className="p-5 rounded-xl bg-white dark:bg-[#111317] border border-zinc-200 dark:border-zinc-800 space-y-3">
              <div className="flex items-center justify-between">
                <h2 className="font-display font-bold text-sm text-[#09090B] dark:text-[#F4F4F2]">
                  Factory Surplus Requests
                </h2>
                <button
                  type="button"
                  onClick={() => onChangeTab('surplus')}
                  className="text-xs font-semibold text-[#09090B] dark:text-[#B8F34A] hover:underline cursor-pointer"
                >
                  Explore surplus →
                </button>
              </div>
              <div className="divide-y divide-zinc-200 dark:divide-zinc-800 text-xs">
                {surplusRequests.slice(0, 4).map((sr) => (
                  <div key={sr.id} className="py-3 flex items-center justify-between gap-2">
                    <div>
                      <div className="font-semibold text-[#09090B] dark:text-[#F4F4F2]">
                        {sr.partName} ({sr.requestedQty} qty)
                      </div>
                      <div className="text-zinc-500 mt-0.5">
                        From {sr.holderFactoryName}
                        {sr.isDemo ? ' · DEMO' : ''}
                      </div>
                    </div>
                    <span className="font-mono font-semibold text-amber-700 dark:text-amber-400 uppercase">
                      {sr.status.replace('_', ' ')}
                    </span>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>
      )}

      {activeTab === 'saved' && (
        <div className="space-y-4">
          <h1 className="font-display text-2xl font-bold text-[#09090B] dark:text-[#F4F4F2]">
            Saved Spare Components ({savedParts.length})
          </h1>
          {savedParts.length === 0 ? (
            <div className="p-8 rounded-xl bg-white dark:bg-[#111317] border border-zinc-200 dark:border-zinc-800 text-sm text-zinc-500">
              No saved spare parts yet. Bookmark critical parts from Discovery for rapid breakdown procurement.
            </div>
          ) : (
            <div className="divide-y divide-zinc-200 dark:divide-zinc-800 rounded-xl bg-white dark:bg-[#111317] border border-zinc-200 dark:border-zinc-800">
              {savedParts.map((part) => (
                <div key={part.id} className="p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                  <div>
                    <div className="text-xs font-mono text-[#09090B] dark:text-[#B8F34A]">
                      {part.sku} · {part.manufacturer} · {part.category}
                    </div>
                    <div className="font-semibold text-sm text-[#09090B] dark:text-[#F4F4F2] mt-0.5">
                      {part.name}
                    </div>
                    <div className="text-xs text-zinc-500 font-mono">{part.dimensionsSummary}</div>
                  </div>
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => onOpenRfq(part)}
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#09090B] dark:bg-[#B8F34A] text-[#F4F4F2] dark:text-[#09090B] text-xs font-semibold cursor-pointer"
                    >
                      <FileText className="w-3.5 h-3.5" />
                      Create RFQ
                    </button>
                    <button
                      type="button"
                      onClick={() => void toggleSavePart(part)}
                      className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg border border-zinc-200 dark:border-zinc-700 text-xs text-zinc-600 dark:text-zinc-300 cursor-pointer"
                    >
                      <Bookmark className="w-3.5 h-3.5" />
                      Remove
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {activeTab === 'rfqs' && (
        <div className="space-y-4">
          <div className="flex items-center justify-between">
            <h1 className="font-display text-2xl font-bold text-[#09090B] dark:text-[#F4F4F2]">
              Requests for Quotation ({rfqs.length})
            </h1>
            <button
              type="button"
              onClick={onOpenDiscover}
              className="px-4 py-2 rounded-lg bg-[#09090B] dark:bg-[#B8F34A] text-[#F4F4F2] dark:text-[#09090B] text-xs font-semibold cursor-pointer"
            >
              + New RFQ from Catalog
            </button>
          </div>

          <div className="rounded-xl bg-white dark:bg-[#111317] border border-zinc-200 dark:border-zinc-800 overflow-x-auto">
            <table className="w-full text-left text-xs border-collapse min-w-[720px]">
              <thead>
                <tr className="border-b border-zinc-200 dark:border-zinc-800 bg-zinc-50 dark:bg-[#09090B] font-mono uppercase text-zinc-500">
                  <th className="p-3.5">RFQ No.</th>
                  <th className="p-3.5">Spare Part</th>
                  <th className="p-3.5">Qty</th>
                  <th className="p-3.5">Urgency</th>
                  <th className="p-3.5">Location</th>
                  <th className="p-3.5">Status</th>
                  <th className="p-3.5 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-zinc-200 dark:divide-zinc-800">
                {rfqs.map((r) => (
                  <tr key={r.id}>
                    <td className="p-3.5 font-mono font-semibold text-[#09090B] dark:text-[#F4F4F2]">
                      {r.rfqNumber}
                      {r.isDemo && <span className="block text-[10px] text-zinc-400">DEMO</span>}
                    </td>
                    <td className="p-3.5">
                      <div className="font-semibold text-[#09090B] dark:text-[#F4F4F2]">{r.partName}</div>
                      <div className="font-mono text-zinc-500">{r.partSku}</div>
                    </td>
                    <td className="p-3.5 font-mono tabular-nums">{r.quantity}</td>
                    <td className="p-3.5 font-mono">{r.urgency.replace('_', ' ')}</td>
                    <td className="p-3.5">{r.targetIndustrialArea}, {r.targetDistrict}</td>
                    <td className="p-3.5 font-mono font-semibold uppercase text-[#09090B] dark:text-[#B8F34A]">{r.status}</td>
                    <td className="p-3.5 text-right space-x-2">
                      {!r.isDemo && r.buyerUid === user?.uid && r.status === 'draft' && (
                        <button
                          type="button"
                          onClick={() => void changeRfqStatus(r.id, 'submitted', true)}
                          className="font-semibold text-[#09090B] dark:text-[#B8F34A] hover:underline cursor-pointer"
                        >
                          Submit Now
                        </button>
                      )}
                      {!r.isDemo && r.buyerUid === user?.uid && (r.status === 'draft' || r.status === 'submitted') && (
                        <button
                          type="button"
                          onClick={() => void changeRfqStatus(r.id, 'cancelled', false)}
                          className="font-semibold text-rose-600 hover:underline cursor-pointer"
                        >
                          Cancel
                        </button>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {activeTab === 'quotations' && (
        <div className="space-y-4">
          <h1 className="font-display text-2xl font-bold text-[#09090B] dark:text-[#F4F4F2]">
            Supplier Quotations Comparison ({quotations.length})
          </h1>
          <div className="grid grid-cols-1 gap-4">
            {quotations.map((q) => {
              const isUnavailable =
                q.availabilityConfirmation === 'unavailable' ||
                q.availabilityStatus === 'out_of_stock';
              const confirmationText =
                q.availabilityConfirmation === 'full_stock'
                  ? `Full qty confirmed (${q.confirmedQuantity ?? q.quantity}/${q.quantity})`
                  : q.availabilityConfirmation === 'partial_stock'
                    ? `Partial stock confirmed (${q.confirmedQuantity ?? 0}/${q.quantity})`
                    : q.availabilityConfirmation === 'source_to_order'
                      ? `Available after sourcing (${q.confirmedQuantity ?? q.quantity}/${q.quantity})`
                      : q.availabilityConfirmation === 'unavailable'
                        ? 'Currently unavailable'
                        : INVENTORY_STATUS_LABELS[q.availabilityStatus];
              const confirmationClass =
                q.availabilityConfirmation === 'full_stock' ||
                (!q.availabilityConfirmation && q.availabilityStatus === 'in_stock')
                  ? 'text-emerald-700 dark:text-emerald-400'
                  : isUnavailable
                    ? 'text-rose-600 dark:text-rose-400'
                    : 'text-amber-700 dark:text-amber-400';

              return (
                <div
                  key={q.id}
                  className="p-5 rounded-xl bg-white dark:bg-[#111317] border border-zinc-200 dark:border-zinc-800 flex flex-col md:flex-row md:items-center justify-between gap-4"
                >
                  <div className="space-y-1 text-xs">
                    <div className="font-mono text-[#09090B] dark:text-[#B8F34A]">
                      {q.rfqNumber} · Status: <strong className="uppercase">{q.status}</strong>
                      {q.isDemo ? ' · DEMO' : ''}
                    </div>
                    <div className="font-display text-base font-bold text-[#09090B] dark:text-[#F4F4F2]">
                      {q.partName}
                    </div>
                    <div className="text-zinc-600 dark:text-zinc-300">
                      Supplier: <strong>{q.supplierName}</strong> · Lead Time:{' '}
                      <span className="font-mono">{q.leadTimeHours}h</span> · Valid until{' '}
                      <span className="font-mono">{q.validUntil}</span>
                    </div>
                    <div className={`font-mono font-semibold ${confirmationClass}`}>
                      Availability: {confirmationText}
                    </div>
                    {q.notes && <div className="text-zinc-500">{q.notes}</div>}
                  </div>

                  <div className="flex flex-wrap items-center gap-4 shrink-0">
                    <div className="text-right">
                      <div className="font-mono text-lg font-bold text-[#09090B] dark:text-[#F4F4F2] tabular-nums">
                        {isUnavailable ? 'Unavailable' : `₹${q.totalPriceInr.toLocaleString('en-IN')}`}
                      </div>
                      <div className="font-mono text-[11px] text-zinc-500">
                        {isUnavailable
                          ? `Requested ${q.quantity} qty`
                          : `₹${q.unitPriceInr.toLocaleString('en-IN')} × ${q.confirmedQuantity ?? q.quantity} qty`}
                      </div>
                    </div>
                    {q.status === 'submitted' && (
                      <div className="flex items-center gap-2">
                        <button
                          type="button"
                          disabled={busyId === q.id || isUnavailable}
                          title={isUnavailable ? 'Supplier marked this item currently unavailable' : 'Accept quote and create procurement order'}
                          onClick={() => void handleAcceptQuote(q.id)}
                          className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed"
                        >
                          <Check className="w-3.5 h-3.5" />
                          Accept & Order
                        </button>
                        {!q.isDemo && (
                          <button
                            type="button"
                            onClick={() => void rejectQuotation(q.id)}
                            className="inline-flex items-center gap-1 px-3 py-2 rounded-lg border border-zinc-200 dark:border-zinc-700 text-xs font-semibold text-zinc-600 dark:text-zinc-300 cursor-pointer"
                          >
                            <X className="w-3.5 h-3.5" />
                            Reject
                          </button>
                        )}
                      </div>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {activeTab === 'orders' && (
        <div className="space-y-4">
          <h1 className="font-display text-2xl font-bold text-[#09090B] dark:text-[#F4F4F2]">
            Procurement Tracking ({orders.length})
          </h1>
          <div className="grid grid-cols-1 gap-4">
            {orders.map((ord) => (
              <div
                key={ord.id}
                className="p-5 rounded-xl bg-white dark:bg-[#111317] border border-zinc-200 dark:border-zinc-800 flex flex-col sm:flex-row sm:items-center justify-between gap-4"
              >
                <div className="space-y-1 text-xs">
                  <div className="font-mono text-[#09090B] dark:text-[#B8F34A] font-semibold">
                    {ord.orderNumber} · {ord.status.replace('_', ' ').toUpperCase()}
                    {ord.isDemo ? ' · DEMO' : ''}
                  </div>
                  <div className="font-display text-base font-bold text-[#09090B] dark:text-[#F4F4F2]">
                    {ord.partName} ({ord.quantity} qty)
                  </div>
                  <div className="text-zinc-500">
                    Supplier: {ord.supplierName} · Delivery: {ord.deliveryDistrict} · ETA {ord.expectedDeliveryDate}
                  </div>
                </div>
                <div className="flex items-center gap-4">
                  <span className="font-mono font-bold text-base text-[#09090B] dark:text-[#F4F4F2]">
                    ₹{ord.totalPriceInr.toLocaleString('en-IN')}
                  </span>
                  {!ord.isDemo && ord.buyerUid === user?.uid && ord.status !== 'delivered' && (
                    <button
                      type="button"
                      onClick={() => void advanceOrderStatus(ord.id, 'delivered')}
                      className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-[#09090B] dark:bg-[#B8F34A] text-[#F4F4F2] dark:text-[#09090B] text-xs font-semibold cursor-pointer"
                    >
                      <PackageCheck className="w-3.5 h-3.5" />
                      Confirm Delivery
                    </button>
                  )}
                  {ord.status === 'delivered' && (
                    <span className="inline-flex items-center gap-1 text-xs font-semibold text-emerald-600">
                      <CheckCircle2 className="w-4 h-4" />
                      Delivered
                    </span>
                  )}
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {activeTab === 'surplus' && (
        <div className="space-y-6">
          <div>
            <h1 className="font-display text-2xl font-bold text-[#09090B] dark:text-[#F4F4F2]">
              Factory-to-Factory Surplus Network
            </h1>
            <p className="text-xs text-zinc-500 dark:text-zinc-400 mt-1">
              Unused sealed maintenance spares held by participating Maharashtra factories.
            </p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {surplusInventory.map((inv) => {
              const part = catalogParts.find((p) => p.id === inv.partId);
              const sup = suppliers.find((s) => s.id === inv.supplierId);
              const freshness = computeFreshnessLabel(inv.lastConfirmedAt);
              return (
                <div
                  key={inv.id}
                  className="p-5 rounded-xl bg-white dark:bg-[#111317] border border-zinc-200 dark:border-zinc-800 flex flex-col justify-between space-y-3"
                >
                  <div className="space-y-1 text-xs">
                    <div className="font-mono text-amber-700 dark:text-amber-400 font-semibold flex items-center gap-1.5">
                      <Factory className="w-3.5 h-3.5" />
                      {inv.supplierName} · {inv.district}
                      {inv.isDemo ? ' · DEMO' : ''}
                    </div>
                    <div className="font-display text-base font-bold text-[#09090B] dark:text-[#F4F4F2]">
                      {inv.partName}
                    </div>
                    <div className="font-mono text-zinc-500">
                      {inv.partSku} · {INVENTORY_STATUS_LABELS[inv.status]} ({inv.quantity} qty) · {freshness}
                    </div>
                  </div>
                  <div className="flex items-center justify-between pt-2 border-t border-zinc-100 dark:border-zinc-800">
                    <span className="font-mono font-bold text-sm text-[#09090B] dark:text-[#F4F4F2]">
                      ₹{inv.unitPriceInr.toLocaleString('en-IN')} / unit
                    </span>
                    {part && (
                      <button
                        type="button"
                        onClick={() =>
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
                            verificationLevel: sup?.verificationLevel ?? 3,
                            qualityRating: sup?.qualityRating ?? 4.5,
                            ratingCount: sup?.ratingCount ?? 30,
                            onTimeDeliveryRate: sup?.onTimeDeliveryRate ?? 95,
                            isoCertifications: sup?.isoCertifications ?? (sup?.verificationLevel && sup.verificationLevel >= 4 ? ['ISO 9001:2015'] : []),
                            isIsoCertified: sup?.isIsoCertified ?? ((sup?.isoCertifications?.length ?? 0) > 0),
                            lastConfirmedAt: inv.lastConfirmedAt,
                            freshnessLabel: freshness,
                            isDemo: inv.isDemo,
                          })
                        }
                        className="px-3.5 py-1.5 rounded-lg bg-amber-600 hover:bg-amber-700 text-white text-xs font-semibold cursor-pointer"
                      >
                        Request Transfer →
                      </button>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
}
