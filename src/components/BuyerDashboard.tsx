import { useMemo, useState } from 'react';
import {
  AlertTriangle,
  Bookmark,
  Check,
  CheckCircle2,
  Download,
  Factory,
  FileText,
  MessageSquare,
  PackageCheck,
  Search,
  ShieldCheck,
  Truck,
  X,
} from 'lucide-react';
import { useDemo } from '../context/DemoContext';
import { useIndiq } from '../context/IndiqContext';
import { apiFetch } from '../lib/apiClient';
import { computeFreshnessLabel } from '../lib/matchingEngine';
import {
  buildPurchaseOrderHtml,
  buildTallySapCsv,
  buildTallySapJson,
  calculateGstBreakdown,
  computePreventiveReorderAlerts,
  type LogisticsStage,
  usePlantOps,
} from '../lib/plantOpsStore';
import {
  INVENTORY_STATUS_LABELS,
  type CatalogPart,
  type NearbySupplierOffer,
  type ProcurementOrder,
} from '../types/indiq';
import { AuthOnboardingView } from './AuthOnboardingView';
import { OfflinePlantKitBar } from './PWAControls';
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
  const {
    state: plantOps,
    updateAutoApproveCap,
    addCounterOffer,
    upsertOrderOps,
  } = usePlantOps();

  const [busyId, setBusyId] = useState<string | null>(null);
  const [capDraft, setCapDraft] = useState(String(plantOps.autoApproveCapInr));
  const [buyerCounterDrafts, setBuyerCounterDrafts] = useState<
    Record<string, { price: string; note: string }>
  >({});
  const [approvedOverCapIds, setApprovedOverCapIds] = useState<Record<string, boolean>>({});
  const [qcOrder, setQcOrder] = useState<ProcurementOrder | null>(null);
  const [qcOdOk, setQcOdOk] = useState(true);
  const [qcBoreOk, setQcBoreOk] = useState(true);
  const [qcSealOk, setQcSealOk] = useState(true);
  const [qcNotes, setQcNotes] = useState('Micrometer ID/OD verified within ISO ±0.02mm tolerance.');

  const savedParts = catalogParts.filter((p) => savedPartIds.includes(p.id));
  const surplusInventory = inventory.filter((i) => i.isSurplus);

  const preventiveAlerts = useMemo(
    () => computePreventiveReorderAlerts(catalogParts, rfqs, orders),
    [catalogParts, rfqs, orders]
  );

  const triggerBlobDownload = (content: string, filename: string, mime: string) => {
    const blob = new Blob([content], { type: mime });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = filename;
    a.click();
    URL.revokeObjectURL(url);
  };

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

          {/* Plant Budget Guardrails + Offline Plant Kit */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
            <div className="p-4 rounded-xl bg-white dark:bg-[#111317] border border-zinc-200 dark:border-zinc-800 flex flex-wrap items-center justify-between gap-3">
              <div className="space-y-0.5 text-xs">
                <div className="flex items-center gap-1.5 font-semibold text-[#09090B] dark:text-[#F4F4F2]">
                  <ShieldCheck className="w-4 h-4 text-sky-700 dark:text-[#B8F34A]" />
                  <span>Multi-Stage Approval Guardrail Cap</span>
                </div>
                <p className="text-zinc-500">
                  Urgent orders ≤{' '}
                  <span className="font-mono font-bold text-[#09090B] dark:text-[#F4F4F2] tabular-nums">
                    ₹{plantOps.autoApproveCapInr.toLocaleString('en-IN')}
                  </span>{' '}
                  auto-approve; above cap requires {plantOps.approverTitle} sign-off.
                </p>
              </div>
              <div className="flex items-center gap-2">
                <input
                  type="number"
                  min={1000}
                  step={5000}
                  value={capDraft}
                  onChange={(e) => setCapDraft(e.target.value)}
                  className="w-28 rounded-lg border border-zinc-200 bg-zinc-50 px-2.5 py-1.5 font-mono text-xs dark:border-zinc-700 dark:bg-[#09090B]"
                />
                <button
                  type="button"
                  onClick={() => {
                    updateAutoApproveCap(Number(capDraft) || 25000);
                    notify(`Updated plant auto-approve guardrail to ₹${(Number(capDraft) || 25000).toLocaleString('en-IN')}.`, 'success');
                  }}
                  className="px-3 py-1.5 rounded-lg bg-[#09090B] dark:bg-[#B8F34A] text-[#F4F4F2] dark:text-[#09090B] text-xs font-semibold cursor-pointer whitespace-nowrap"
                >
                  Save Cap
                </button>
              </div>
            </div>

            <OfflinePlantKitBar parts={catalogParts} suppliers={suppliers} onNotify={notify} />
          </div>

          {/* Preventive Spares Risk & Min-Max Reorder Alerts */}
          <div className="p-5 rounded-xl bg-white dark:bg-[#111317] border border-zinc-200 dark:border-zinc-800 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <AlertTriangle className="w-4 h-4 text-amber-600 dark:text-amber-400" />
                <h2 className="font-display font-bold text-sm text-[#09090B] dark:text-[#F4F4F2]">
                  Preventive Spares Risk &amp; Min-Max Safety Stock Alerts
                </h2>
              </div>
              <span className="font-mono text-[11px] text-zinc-500">
                Computed from plant breakdown &amp; RFQ history
              </span>
            </div>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
              {preventiveAlerts.map((alert) => {
                const matchedPart = catalogParts.find((p) => p.id === alert.partId);
                return (
                  <div
                    key={alert.id}
                    className="p-3.5 rounded-lg border border-zinc-200 bg-zinc-50 dark:border-zinc-800 dark:bg-[#09090B] flex items-center justify-between gap-3 text-xs"
                  >
                    <div className="min-w-0 space-y-0.5">
                      <div className="font-mono font-bold text-sky-700 dark:text-[#B8F34A]">
                        {alert.partSku} · Min {alert.recommendedMinStock} sets · {alert.severity.toUpperCase()}
                      </div>
                      <div className="font-semibold text-[#09090B] dark:text-[#F4F4F2] truncate">
                        {alert.partName}
                      </div>
                      <div className="text-[11px] text-zinc-500">{alert.reason}</div>
                    </div>
                    {matchedPart && (
                      <button
                        type="button"
                        onClick={() => onOpenRfq(matchedPart)}
                        className="px-2.5 py-1.5 rounded-lg border border-zinc-300 dark:border-zinc-700 font-semibold text-zinc-800 dark:text-zinc-200 hover:border-sky-600 shrink-0 cursor-pointer whitespace-nowrap"
                      >
                        Restock RFQ
                      </button>
                    )}
                  </div>
                );
              })}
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
              const terms = plantOps.quoteTerms[q.id] ?? plantOps.quoteTerms[q.rfqId];
              const counterThread = terms?.counterOffers ?? [];
              const cDraft = buyerCounterDrafts[q.id] ?? {
                price: String(Math.max(10, Math.round(q.unitPriceInr * 0.94))),
                note: '',
              };
              const overBudgetCap = q.totalPriceInr > plantOps.autoApproveCapInr;
              const plantHeadApproved = Boolean(approvedOverCapIds[q.id]);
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
                  className="p-5 rounded-xl bg-white dark:bg-[#111317] border border-zinc-200 dark:border-zinc-800 space-y-3"
                >
                  <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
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
                      {terms && (
                        <div className="font-mono text-[11px] text-sky-700 dark:text-[#B8F34A]">
                          {terms.freightTerm === 'delivered' ? 'Delivered Plant Gate' : 'Ex-Works MIDC'} ·{' '}
                          {terms.creditTerm.replace('_', ' ').toUpperCase()} · Stock Lock {terms.stockLockHours}h
                        </div>
                      )}
                      <div className={`font-mono font-semibold ${confirmationClass}`}>
                        Availability: {confirmationText}
                      </div>
                      {overBudgetCap && q.status === 'submitted' && (
                        <div className="font-mono text-[11px] text-amber-700 dark:text-amber-300">
                          Exceeds ₹{plantOps.autoApproveCapInr.toLocaleString('en-IN')} auto-approve cap —{' '}
                          {plantHeadApproved ? 'Plant Head Sign-Off Recorded' : 'Requires Purchase Manager Sign-Off'}
                        </div>
                      )}
                      {q.notes && <div className="text-zinc-500">{q.notes}</div>}
                    </div>

                    <div className="flex flex-wrap items-center gap-3 shrink-0">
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
                        <div className="flex flex-wrap items-center gap-2">
                          {overBudgetCap && !plantHeadApproved && (
                            <button
                              type="button"
                              onClick={() => {
                                setApprovedOverCapIds((prev) => ({ ...prev, [q.id]: true }));
                                notify(`Recorded ${plantOps.approverTitle} sign-off for ${q.rfqNumber}.`, 'success');
                              }}
                              className="px-3 py-2 rounded-lg border border-amber-600/50 bg-amber-500/10 text-amber-800 dark:text-amber-200 text-xs font-semibold cursor-pointer whitespace-nowrap"
                            >
                              Plant Head Sign-Off
                            </button>
                          )}
                          <button
                            type="button"
                            disabled={busyId === q.id || isUnavailable || (overBudgetCap && !plantHeadApproved)}
                            title={
                              overBudgetCap && !plantHeadApproved
                                ? 'Requires Plant Head sign-off above guardrail cap'
                                : isUnavailable
                                  ? 'Supplier marked this item currently unavailable'
                                  : 'Accept quote and create GST purchase order'
                            }
                            onClick={() => void handleAcceptQuote(q.id)}
                            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed whitespace-nowrap"
                          >
                            <Check className="w-3.5 h-3.5" />
                            Accept &amp; Release PO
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

                  {counterThread.length > 0 && (
                    <div className="rounded-lg bg-zinc-50 dark:bg-[#09090B] border border-zinc-200 dark:border-zinc-800 p-2.5 space-y-1 text-[11px]">
                      {counterThread.map((msg) => (
                        <div key={msg.id} className="flex items-center justify-between gap-2">
                          <span>
                            <strong className="uppercase font-mono">{msg.byRole}:</strong> {msg.note}
                          </span>
                          <span className="font-mono font-semibold text-sky-700 dark:text-[#B8F34A]">
                            ₹{msg.proposedUnitPriceInr.toLocaleString('en-IN')}/unit
                          </span>
                        </div>
                      ))}
                    </div>
                  )}

                  {q.status === 'submitted' && !isUnavailable && (
                    <div className="flex flex-wrap items-center gap-2 pt-2 border-t border-zinc-100 dark:border-zinc-800 text-xs">
                      <MessageSquare className="w-3.5 h-3.5 text-zinc-400" />
                      <input
                        type="number"
                        min={1}
                        value={cDraft.price}
                        onChange={(e) =>
                          setBuyerCounterDrafts((prev) => ({
                            ...prev,
                            [q.id]: { ...cDraft, price: e.target.value },
                          }))
                        }
                        placeholder="Target ₹/unit"
                        className="w-28 rounded-lg border border-zinc-200 bg-zinc-50 px-2.5 py-1 font-mono dark:border-zinc-700 dark:bg-[#09090B]"
                      />
                      <input
                        type="text"
                        value={cDraft.note}
                        onChange={(e) =>
                          setBuyerCounterDrafts((prev) => ({
                            ...prev,
                            [q.id]: { ...cDraft, note: e.target.value },
                          }))
                        }
                        placeholder="Counter-offer note (e.g. Match target rate for immediate dispatch)..."
                        className="flex-1 min-w-[200px] rounded-lg border border-zinc-200 bg-zinc-50 px-2.5 py-1 dark:border-zinc-700 dark:bg-[#09090B]"
                      />
                      <button
                        type="button"
                        onClick={() => {
                          addCounterOffer(q.id, {
                            byRole: 'buyer',
                            senderName: 'Buyer Procurement',
                            proposedUnitPriceInr: Number(cDraft.price) || q.unitPriceInr,
                            note: cDraft.note || 'Requested commercial price match for immediate release.',
                          });
                          setBuyerCounterDrafts((prev) => ({
                            ...prev,
                            [q.id]: { ...cDraft, note: '' },
                          }));
                          notify('Sent counter-offer to supplier inbox.', 'success');
                        }}
                        className="px-3 py-1 rounded-lg border border-zinc-300 dark:border-zinc-700 font-semibold hover:border-sky-600 cursor-pointer whitespace-nowrap"
                      >
                        Counter-Offer
                      </button>
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </div>
      )}

      {activeTab === 'orders' && (
        <div className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <h1 className="font-display text-2xl font-bold text-[#09090B] dark:text-[#F4F4F2]">
              GST Purchase Orders, 3PL Logistics &amp; Gate-Entry QC ({orders.length})
            </h1>
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={() => {
                  triggerBlobDownload(
                    buildTallySapCsv(orders, plantOps.orderOps),
                    'indiq-tally-sap-orders.csv',
                    'text/csv;charset=utf-8'
                  );
                  notify('Exported Tally / SAP compatible GST CSV.', 'success');
                }}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-zinc-200 dark:border-zinc-700 text-xs font-semibold hover:border-sky-600 cursor-pointer whitespace-nowrap"
              >
                <Download className="w-3.5 h-3.5" />
                Tally / SAP CSV
              </button>
              <button
                type="button"
                onClick={() => {
                  triggerBlobDownload(
                    buildTallySapJson(orders, plantOps.orderOps),
                    'indiq-erp-orders.json',
                    'application/json;charset=utf-8'
                  );
                  notify('Exported structured ERP JSON payload.', 'success');
                }}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-zinc-200 dark:border-zinc-700 text-xs font-semibold hover:border-sky-600 cursor-pointer whitespace-nowrap"
              >
                <Download className="w-3.5 h-3.5" />
                SAP JSON
              </button>
            </div>
          </div>

          <div className="grid grid-cols-1 gap-4">
            {orders.map((ord) => {
              const part = catalogParts.find((p) => p.id === ord.partId || p.sku === ord.partSku);
              const ops = plantOps.orderOps[ord.id];
              const gst = calculateGstBreakdown(ord.totalPriceInr, ops?.isInterState ?? false, part?.category);
              const activeStage: LogisticsStage =
                ops?.qcChecklist?.outcome === 'passed'
                  ? 'qc_passed'
                  : ops?.logisticsStage ??
                    (ord.status === 'delivered'
                      ? 'gate_in'
                      : ord.status === 'in_transit'
                        ? 'in_transit'
                        : ord.status === 'dispatched'
                          ? 'dispatched'
                          : 'confirmed');
              const stages: Array<{ id: LogisticsStage; label: string }> = [
                { id: 'confirmed', label: 'PO Confirmed' },
                { id: 'packed', label: 'Packed' },
                { id: 'dispatched', label: 'Dispatched' },
                { id: 'in_transit', label: 'In Transit' },
                { id: 'gate_in', label: 'Gate-In' },
                { id: 'qc_passed', label: 'QC Passed' },
              ];
              const activeIdx = Math.max(0, stages.findIndex((s) => s.id === activeStage));

              return (
                <div
                  key={ord.id}
                  className="p-5 rounded-xl bg-white dark:bg-[#111317] border border-zinc-200 dark:border-zinc-800 space-y-4"
                >
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                    <div className="space-y-1 text-xs">
                      <div className="flex flex-wrap items-center gap-2 font-mono text-[#09090B] dark:text-[#B8F34A] font-semibold">
                        <span>{ops?.poNumber ?? `PO-${ord.orderNumber}`}</span>
                        <span className="text-zinc-400">·</span>
                        <span>HSN {gst.hsnCode}</span>
                        <span className="text-zinc-400">·</span>
                        <span>{activeStage.replace('_', ' ').toUpperCase()}</span>
                        {ord.isDemo ? ' · DEMO' : ''}
                      </div>
                      <div className="font-display text-base font-bold text-[#09090B] dark:text-[#F4F4F2]">
                        {ord.partName} ({ord.quantity} qty)
                      </div>
                      <div className="text-zinc-500">
                        Supplier: {ord.supplierName} · Delivery: {ord.deliveryDistrict} · ETA {ord.expectedDeliveryDate}
                        {ops?.vehicleNo ? ` · Vehicle ${ops.vehicleNo}` : ''}
                        {ops?.ewayBill ? ` · e-Way ${ops.ewayBill}` : ''}
                      </div>
                      <div className="font-mono text-[11px] text-zinc-600 dark:text-zinc-300 tabular-nums">
                        Taxable ₹{gst.taxableValueInr.toLocaleString('en-IN')} +{' '}
                        {ops?.isInterState
                          ? `IGST ₹${gst.igstInr.toLocaleString('en-IN')}`
                          : `CGST ₹${gst.cgstInr.toLocaleString('en-IN')} + SGST ₹${gst.sgstInr.toLocaleString('en-IN')}`}{' '}
                        = <strong>₹{gst.grandTotalInr.toLocaleString('en-IN')}</strong>
                      </div>
                    </div>

                    <div className="flex flex-wrap items-center gap-2 shrink-0">
                      <button
                        type="button"
                        onClick={() => {
                          const html = buildPurchaseOrderHtml({
                            order: ord,
                            ops,
                            buyerOrgName: ord.buyerOrg,
                            category: part?.category,
                          });
                          triggerBlobDownload(
                            html,
                            `${(ops?.poNumber ?? ord.orderNumber).toLowerCase()}-gst-po.html`,
                            'text/html;charset=utf-8'
                          );
                          notify(`Downloaded GST Purchase Order for ${ord.orderNumber}.`, 'success');
                        }}
                        className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-zinc-200 dark:border-zinc-700 text-xs font-semibold hover:border-sky-600 cursor-pointer whitespace-nowrap"
                      >
                        <FileText className="w-3.5 h-3.5" />
                        GST PO (HTML/PDF)
                      </button>

                      <button
                        type="button"
                        onClick={() => setQcOrder(ord)}
                        className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-zinc-200 dark:border-zinc-700 text-xs font-semibold hover:border-emerald-600 cursor-pointer whitespace-nowrap"
                      >
                        <ShieldCheck className="w-3.5 h-3.5 text-emerald-600 dark:text-[#B8F34A]" />
                        {ops?.qcChecklist ? 'QC Report' : 'Gate-Entry QC'}
                      </button>

                      {!ord.isDemo && ord.buyerUid === user?.uid && ord.status !== 'delivered' && (
                        <button
                          type="button"
                          onClick={() => void advanceOrderStatus(ord.id, 'delivered')}
                          className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#09090B] dark:bg-[#B8F34A] text-[#F4F4F2] dark:text-[#09090B] text-xs font-semibold cursor-pointer whitespace-nowrap"
                        >
                          <PackageCheck className="w-3.5 h-3.5" />
                          Confirm Gate Receipt
                        </button>
                      )}
                    </div>
                  </div>

                  {/* 3PL Fulfillment Timeline */}
                  <div className="pt-3 border-t border-zinc-100 dark:border-zinc-800 space-y-2">
                    <div className="flex items-center justify-between text-[11px] font-mono text-zinc-500">
                      <span className="inline-flex items-center gap-1">
                        <Truck className="w-3.5 h-3.5" /> 3PL Dispatch &amp; Gate-Entry Milestone
                      </span>
                      <button
                        type="button"
                        onClick={() =>
                          upsertOrderOps(
                            ord.id,
                            { isInterState: !(ops?.isInterState ?? false) },
                            part?.category,
                            ord.totalPriceInr
                          )
                        }
                        className="text-sky-700 dark:text-[#B8F34A] hover:underline cursor-pointer"
                      >
                        Switch to {ops?.isInterState ? 'Intra-State CGST+SGST' : 'Inter-State IGST'}
                      </button>
                    </div>
                    <div className="grid grid-cols-3 sm:grid-cols-6 gap-1.5 text-[10px] font-mono">
                      {stages.map((st, idx) => (
                        <div
                          key={st.id}
                          className={`px-2 py-1.5 rounded border text-center ${
                            idx <= activeIdx
                              ? 'border-emerald-600/40 bg-emerald-500/10 text-emerald-800 dark:text-[#B8F34A] font-semibold'
                              : 'border-zinc-200 dark:border-zinc-800 text-zinc-400'
                          }`}
                        >
                          {st.label}
                        </div>
                      ))}
                    </div>
                  </div>

                  {ops?.qcChecklist && (
                    <div className="text-[11px] font-mono text-zinc-600 dark:text-zinc-300 bg-zinc-50 dark:bg-[#09090B] border border-zinc-200 dark:border-zinc-800 rounded-lg px-3 py-2">
                      Gate QC ({ops.qcChecklist.outcome === 'passed' ? 'PASSED · PAYMENT CLEARED' : 'RETURN GUARANTEE CLAIMED'}):{' '}
                      {ops.qcChecklist.micrometerNotes} · Checked by {ops.qcChecklist.checkedBy}
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* Gate-Entry Dimensional QC & Return Guarantee Modal */}
      {qcOrder && (
        <div className="fixed inset-0 z-50 bg-zinc-950/60 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white dark:bg-[#111317] border border-zinc-200 dark:border-zinc-800 rounded-2xl max-w-md w-full p-6 space-y-4 shadow-2xl text-xs">
            <div className="flex items-start justify-between">
              <div>
                <div className="font-mono text-sky-700 dark:text-[#B8F34A] font-semibold">
                  Gate-Entry Micrometer QC &amp; Return Guarantee
                </div>
                <h3 className="font-display font-bold text-base text-[#09090B] dark:text-[#F4F4F2] mt-0.5">
                  {qcOrder.orderNumber} · {qcOrder.partName}
                </h3>
              </div>
              <button type="button" onClick={() => setQcOrder(null)} className="text-zinc-400 cursor-pointer">
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="space-y-2.5">
              <label className="flex items-center gap-2 cursor-pointer">
                <input type="checkbox" checked={qcOdOk} onChange={(e) => setQcOdOk(e.target.checked)} />
                <span>Micrometer Outer Diameter (OD) / Width within tolerance</span>
              </label>
              <label className="flex items-center gap-2 cursor-pointer">
                <input type="checkbox" checked={qcBoreOk} onChange={(e) => setQcBoreOk(e.target.checked)} />
                <span>Bore / Shaft Keyway Fitment &amp; Thread Check OK</span>
              </label>
              <label className="flex items-center gap-2 cursor-pointer">
                <input type="checkbox" checked={qcSealOk} onChange={(e) => setQcSealOk(e.target.checked)} />
                <span>Material Grade &amp; Seal Condition Verified</span>
              </label>
              <label className="block space-y-1">
                <span className="font-semibold text-zinc-500">Inspection Reading / Notes</span>
                <textarea
                  rows={2}
                  value={qcNotes}
                  onChange={(e) => setQcNotes(e.target.value)}
                  className="w-full px-3 py-2 rounded-lg border border-zinc-200 bg-zinc-50 dark:border-zinc-700 dark:bg-[#09090B]"
                />
              </label>
            </div>

            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => {
                  upsertOrderOps(qcOrder.id, {
                    logisticsStage: 'gate_in',
                    qcChecklist: {
                      odCheckOk: qcOdOk,
                      boreFitOk: qcBoreOk,
                      sealVisualOk: qcSealOk,
                      micrometerNotes: qcNotes,
                      checkedBy: 'Shift Maintenance QC Engineer',
                      checkedAt: new Date().toISOString(),
                      outcome: 'return_claim',
                    },
                  });
                  notify(`Raised Fitment Return Guarantee hold on ${qcOrder.orderNumber}.`, 'warning');
                  setQcOrder(null);
                }}
                className="px-3 py-2 rounded-lg border border-rose-500/40 text-rose-700 dark:text-rose-300 font-semibold cursor-pointer"
              >
                Flag Mismatch &amp; Hold Pay
              </button>
              <button
                type="button"
                onClick={() => {
                  upsertOrderOps(qcOrder.id, {
                    logisticsStage: 'qc_passed',
                    qcChecklist: {
                      odCheckOk: qcOdOk,
                      boreFitOk: qcBoreOk,
                      sealVisualOk: qcSealOk,
                      micrometerNotes: qcNotes,
                      checkedBy: 'Shift Maintenance QC Engineer',
                      checkedAt: new Date().toISOString(),
                      outcome: 'passed',
                    },
                  });
                  notify(`Gate QC passed on ${qcOrder.orderNumber} — settlement cleared.`, 'success');
                  setQcOrder(null);
                }}
                className="px-3.5 py-2 rounded-lg bg-[#09090B] dark:bg-[#B8F34A] text-[#F4F4F2] dark:text-[#09090B] font-semibold cursor-pointer"
              >
                Pass QC &amp; Release Payment
              </button>
            </div>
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
