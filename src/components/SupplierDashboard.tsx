import { useMemo, useState } from 'react';
import {
  BellRing,
  CheckCircle2,
  Loader2,
  MessageSquare,
  Plus,
  RefreshCw,
  Send,
  Trash2,
  Truck,
  Upload,
  X,
} from 'lucide-react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { useIndiq } from '../context/IndiqContext';
import { MAHARASHTRA_DISTRICTS, MAHARASHTRA_INDUSTRIAL_AREAS } from '../data/maharashtraAreas';
import { computeFreshnessLabel, computeStockFreshness } from '../lib/matchingEngine';
import { usePlantOps } from '../lib/plantOpsStore';
import {
  ALL_PART_CATEGORIES,
  INVENTORY_STATUS_LABELS,
  type InventoryStatus,
  type PartCategory,
  type RfqRecord,
  type SupplierAvailabilityConfirmation,
} from '../types/indiq';
import { AuthOnboardingView } from './AuthOnboardingView';
import { MessyInventoryImporter } from './MessyInventoryImporter';
import { RfqSlaCountdownBadge, useSlaClockTick } from './RfqSlaCountdownBadge';

export type SupplierTab =
  | 'overview'
  | 'inventory'
  | 'catalog'
  | 'rfqs'
  | 'quotations'
  | 'orders'
  | 'analytics'
  | 'profile';

const SAMPLE_CSV = `part_sku,quantity,unit_price_inr,moq,lead_time_hours,status,is_surplus,district,industrial_area
INDQ-BRG-6205-2RS,45,380,4,4,in_stock,false,Pune,Chakan MIDC Phase I–IV
INDQ-HYD-4WE6-24V,6,7100,1,6,in_stock,false,Pune,Pimpri-Chinchwad / Bhosari MIDC
INDQ-MTR-IE3-7P5KW,2,28900,1,12,low_stock,true,Thane,Wagle Estate / Thane Industrial Belt`;

export function SupplierDashboard({
  activeTab,
  onChangeTab,
}: {
  activeTab: SupplierTab;
  onChangeTab: (tab: SupplierTab) => void;
}) {
  const {
    user,
    profile,
    catalogParts,
    inventory,
    rfqs,
    quotations,
    orders,
    addInventoryRecord,
    updateInventoryRecord,
    removeInventoryRecord,
    addCatalogPart,
    submitNewQuotation,
    advanceOrderStatus,
    handleGoogleSignIn,
    notify,
  } = useIndiq();

  // Add inventory form state
  const [selectedPartId, setSelectedPartId] = useState(catalogParts[0]?.id ?? '');
  const [qty, setQty] = useState(20);
  const [unitPrice, setUnitPrice] = useState(420);
  const [moq, setMoq] = useState(2);
  const [leadHours, setLeadHours] = useState(6);
  const [invStatus, setInvStatus] = useState<InventoryStatus>('in_stock');
  const [isSurplus, setIsSurplus] = useState(false);
  const [savingInv, setSavingInv] = useState(false);

  // CSV upload state
  const [csvText, setCsvText] = useState('');
  const [csvImporting, setCsvImporting] = useState(false);
  const [showCsvPanel, setShowCsvPanel] = useState(false);
  const [showMessyPanel, setShowMessyPanel] = useState(false);

  // Custom part form state
  const [newPartName, setNewPartName] = useState('');
  const [newPartSku, setNewPartSku] = useState('');
  const [newPartMpn, setNewPartMpn] = useState('');
  const [newPartMfr, setNewPartMfr] = useState('');
  const [newPartCat, setNewPartCat] = useState<PartCategory>('Bearings');
  const [newPartDims, setNewPartDims] = useState('');
  const [newPartPrice, setNewPartPrice] = useState(1200);
  const [addingPart, setAddingPart] = useState(false);

  // Quote modal state
  const [quotingRfq, setQuotingRfq] = useState<RfqRecord | null>(null);
  const [quoteUnitPrice, setQuoteUnitPrice] = useState(500);
  const [quoteLeadHours, setQuoteLeadHours] = useState(8);
  const [quoteAvailability, setQuoteAvailability] =
    useState<SupplierAvailabilityConfirmation>('full_stock');
  const [quoteConfirmedQty, setQuoteConfirmedQty] = useState(1);
  const [quoteValidDays, setQuoteValidDays] = useState(7);
  const [quoteLockHours, setQuoteLockHours] = useState(12);
  const [quoteFreight, setQuoteFreight] = useState<'ex_works' | 'delivered'>('ex_works');
  const [quoteCredit, setQuoteCredit] = useState<'advance' | 'net_15' | 'net_30'>('advance');
  const [quoteNotes, setQuoteNotes] = useState('');
  const [submittingQuote, setSubmittingQuote] = useState(false);

  // Counter-offer & 3PL dispatch drafts
  const {
    state: plantOps,
    upsertQuoteTerms,
    addCounterOffer,
    upsertOrderOps,
    sendFreshnessPing,
    confirmFreshnessPing,
  } = usePlantOps();
  const [replyDrafts, setReplyDrafts] = useState<Record<string, { price: string; note: string }>>({});
  const [dispatchDrafts, setDispatchDrafts] = useState<
    Record<string, { vehicleNo: string; ewayBill: string; pincode: string }>
  >({});

  const ownInventory = useMemo(
    () => inventory.filter((i) => !i.isDemo && i.ownerUid === user?.uid),
    [inventory, user?.uid]
  );

  const slaNowMs = useSlaClockTick(1000);

  const sortedIncomingRfqs = useMemo(() => {
    const rank: Record<RfqRecord['urgency'], number> = {
      breakdown_critical: 0,
      urgent_24h: 1,
      standard: 2,
    };
    return [...rfqs].sort((a, b) => {
      const aOpen = a.status === 'submitted' || a.status === 'viewed' || a.status === 'draft' ? 0 : 1;
      const bOpen = b.status === 'submitted' || b.status === 'viewed' || b.status === 'draft' ? 0 : 1;
      if (aOpen !== bOpen) return aOpen - bOpen;
      if (rank[a.urgency] !== rank[b.urgency]) return rank[a.urgency] - rank[b.urgency];
      return Date.parse(b.createdAt) - Date.parse(a.createdAt);
    });
  }, [rfqs]);

  const displayedInventory = ownInventory.length > 0 ? ownInventory : inventory.slice(0, 12);

  const categoryChartData = useMemo(() => {
    const counts = new Map<string, number>();
    for (const inv of inventory) {
      counts.set(inv.category, (counts.get(inv.category) ?? 0) + inv.quantity);
    }
    return Array.from(counts.entries())
      .map(([name, units]) => ({ name: name.split(' ')[0], units }))
      .sort((a, b) => b.units - a.units)
      .slice(0, 8);
  }, [inventory]);

  if (activeTab === 'profile') {
    return <AuthOnboardingView onComplete={() => onChangeTab('overview')} />;
  }

  const handleAddInventory = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user) {
      const u = await handleGoogleSignIn();
      if (!u) return;
    }
    const part = catalogParts.find((p) => p.id === selectedPartId);
    if (!part) return;
    setSavingInv(true);
    try {
      await addInventoryRecord({
        supplierName: profile?.organizationName ?? user?.displayName ?? 'Registered Maharashtra Supplier',
        supplierType: isSurplus ? 'participating_factory' : 'industrial_supplier',
        partId: part.id,
        partSku: part.sku,
        partName: part.name,
        category: part.category,
        quantity: qty,
        unitPriceInr: unitPrice,
        moq,
        leadTimeHours: leadHours,
        status: invStatus,
        isSurplus,
        isShared: true,
        surplusCondition: isSurplus ? 'unused_sealed' : '',
        district: profile?.district ?? 'Pune',
        industrialAreaName: profile?.industrialArea ?? 'Chakan MIDC Phase I–IV',
      });
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Failed to save inventory item.', 'error');
    } finally {
      setSavingInv(false);
    }
  };

  const handleCsvImport = async () => {
    if (!csvText.trim()) return;
    if (!user) {
      const u = await handleGoogleSignIn();
      if (!u) return;
    }
    setCsvImporting(true);
    try {
      const res = await fetch('/api/inventory/parse-csv', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ csvText }),
      });
      if (!res.ok) throw new Error('CSV parsing failed on server.');
      const data = (await res.json()) as {
        validRows: Array<{
          partId: string;
          partSku: string;
          partName: string;
          category: PartCategory;
          quantity: number;
          unitPriceInr: number;
          moq: number;
          leadTimeHours: number;
          status: InventoryStatus;
          isSurplus: boolean;
          district: string;
          industrialAreaName: string;
        }>;
        errors: string[];
      };

      for (const row of data.validRows) {
        await addInventoryRecord({
          supplierName: profile?.organizationName ?? user?.displayName ?? 'CSV Imported Supplier',
          supplierType: row.isSurplus ? 'participating_factory' : 'industrial_supplier',
          partId: row.partId,
          partSku: row.partSku,
          partName: row.partName,
          category: row.category,
          quantity: row.quantity,
          unitPriceInr: row.unitPriceInr,
          moq: row.moq,
          leadTimeHours: row.leadTimeHours,
          status: row.status,
          isSurplus: row.isSurplus,
          isShared: true,
          surplusCondition: row.isSurplus ? 'unused_sealed' : '',
          district: row.district,
          industrialAreaName: row.industrialAreaName,
        });
      }
      notify(
        `Imported ${data.validRows.length} rows to Firestore.${data.errors.length ? ` Skipped ${data.errors.length} invalid rows.` : ''}`,
        'success'
      );
      setCsvText('');
      setShowCsvPanel(false);
    } catch (err) {
      notify(err instanceof Error ? err.message : 'CSV import failed.', 'error');
    } finally {
      setCsvImporting(false);
    }
  };

  const handleCreateCustomPart = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user) {
      const u = await handleGoogleSignIn();
      if (!u) return;
    }
    setAddingPart(true);
    try {
      await addCatalogPart({
        name: newPartName,
        sku: newPartSku.toUpperCase(),
        manufacturer: newPartMfr,
        mpn: newPartMpn.toUpperCase(),
        category: newPartCat,
        subType: newPartCat,
        description: `Supplier-submitted industrial spare component (${newPartDims}).`,
        dimensionsSummary: newPartDims,
        compatibilityNotes: 'Verify OEM mounting dimensions and tolerances with supplier.',
        referencePriceInr: newPartPrice,
        moq: 1,
        unit: 'pcs',
      });
      setNewPartName('');
      setNewPartSku('');
      setNewPartMpn('');
      setNewPartMfr('');
      setNewPartDims('');
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Could not add catalog part.', 'error');
    } finally {
      setAddingPart(false);
    }
  };

  const handleSubmitQuote = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!quotingRfq) return;
    if (!user) {
      const u = await handleGoogleSignIn();
      if (!u) return;
    }
    const availabilityStatusMap: Record<SupplierAvailabilityConfirmation, InventoryStatus> = {
      full_stock: 'in_stock',
      partial_stock: 'low_stock',
      source_to_order: 'on_request',
      unavailable: 'out_of_stock',
    };
    const effectiveQty =
      quoteAvailability === 'unavailable'
        ? 0
        : quoteAvailability === 'partial_stock'
          ? Math.max(1, Math.min(quotingRfq.quantity, quoteConfirmedQty || 1))
          : quotingRfq.quantity;

    setSubmittingQuote(true);
    try {
      const validUntil = new Date(Date.now() + Math.max(1, quoteValidDays) * 86400 * 1000)
        .toISOString()
        .slice(0, 10);
      await submitNewQuotation({
        rfqId: quotingRfq.id,
        rfqNumber: quotingRfq.rfqNumber,
        partId: quotingRfq.partId,
        partSku: quotingRfq.partSku,
        partName: quotingRfq.partName,
        buyerUid: quotingRfq.buyerUid,
        unitPriceInr: quoteAvailability === 'unavailable' ? 0 : quoteUnitPrice,
        quantity: quoteAvailability === 'unavailable' ? quotingRfq.quantity : effectiveQty,
        confirmedQuantity: effectiveQty,
        leadTimeHours: quoteAvailability === 'unavailable' ? 0 : quoteLeadHours,
        availabilityStatus: availabilityStatusMap[quoteAvailability],
        availabilityConfirmation: quoteAvailability,
        availabilityConfirmedAt: new Date().toISOString(),
        validUntil,
        notes: quoteNotes,
      });
      upsertQuoteTerms(quotingRfq.id, {
        stockLockHours: quoteLockHours,
        freightTerm: quoteFreight,
        creditTerm: quoteCredit,
      });
      setQuotingRfq(null);
      setQuoteNotes('');
      setQuoteAvailability('full_stock');
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Failed to submit quotation.', 'error');
    } finally {
      setSubmittingQuote(false);
    }
  };

  return (
    <div className="space-y-6">
      {activeTab === 'overview' && (
        <div className="space-y-6">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div>
              <h1 className="font-display text-2xl font-bold text-[#09090B] dark:text-[#F4F4F2]">
                Supplier Operations Dashboard
              </h1>
              <p className="text-xs text-zinc-500 dark:text-zinc-400 mt-1">
                Confirm stock freshness dates, upload bulk CSV inventory, and respond to Maharashtra RFQs.
              </p>
            </div>
            <button
              type="button"
              onClick={() => onChangeTab('inventory')}
              className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-[#09090B] dark:bg-[#B8F34A] text-[#F4F4F2] dark:text-[#09090B] text-sm font-semibold cursor-pointer"
            >
              <Plus className="w-4 h-4" />
              Manage Inventory
            </button>
          </div>

          <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
            {[
              { label: 'Your Live Inventory SKUs', val: ownInventory.length },
              { label: 'Open Incoming RFQs', val: rfqs.filter((r) => r.status === 'submitted' || r.status === 'quoted').length },
              { label: 'Quotations Submitted', val: quotations.length },
              { label: 'Active Dispatch Orders', val: orders.length },
            ].map((kpi) => (
              <div
                key={kpi.label}
                className="p-5 rounded-xl bg-white dark:bg-[#111317] border border-zinc-200 dark:border-zinc-800"
              >
                <div className="text-xs text-zinc-500 dark:text-zinc-400">{kpi.label}</div>
                <div className="font-mono text-2xl font-bold text-[#09090B] dark:text-[#F4F4F2] mt-1 tabular-nums">
                  {kpi.val}
                </div>
              </div>
            ))}
          </div>

          <div className="p-5 rounded-xl bg-white dark:bg-[#111317] border border-zinc-200 dark:border-zinc-800 space-y-3">
            <h2 className="font-display font-bold text-sm text-[#09090B] dark:text-[#F4F4F2]">
              Urgent Incoming Maharashtra RFQs
            </h2>
            <div className="divide-y divide-zinc-200 dark:divide-zinc-800 text-xs">
              {sortedIncomingRfqs.slice(0, 5).map((r) => (
                <div key={r.id} className="py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-2.5">
                  <div className="min-w-0">
                    <div className="font-semibold text-[#09090B] dark:text-[#F4F4F2]">
                      {r.rfqNumber} · {r.partName} ({r.quantity} qty)
                    </div>
                    <div className="text-zinc-500 font-mono">
                      {r.buyerOrg} · {r.targetDistrict} · {r.urgency.replace('_', ' ')}
                    </div>
                  </div>
                  <div className="flex flex-wrap items-center gap-2 shrink-0">
                    <RfqSlaCountdownBadge rfq={r} nowMs={slaNowMs} compact />
                    <button
                      type="button"
                      onClick={() => {
                        setQuotingRfq(r);
                        setQuoteUnitPrice(catalogParts.find((p) => p.id === r.partId)?.referencePriceInr ?? 500);
                      }}
                      className="px-3 py-1.5 rounded-lg bg-[#09090B] dark:bg-[#B8F34A] text-[#F4F4F2] dark:text-[#09090B] font-semibold cursor-pointer whitespace-nowrap"
                    >
                      Submit Quote
                    </button>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      {activeTab === 'inventory' && (
        <div className="space-y-6">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div>
              <h1 className="font-display text-2xl font-bold text-[#09090B] dark:text-[#F4F4F2]">
                Inventory & Stock Freshness Manager
              </h1>
              <p className="text-xs text-zinc-500 dark:text-zinc-400 mt-1">
                Every update records an exact confirmation timestamp so buyers never rely on stale stock claims.
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={() => setShowMessyPanel((v) => !v)}
                className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-[#09090B] dark:bg-[#B8F34A] text-[#F4F4F2] dark:text-[#09090B] text-xs font-semibold cursor-pointer"
              >
                <Upload className="w-4 h-4" />
                {showMessyPanel ? 'Close Register / Photo Intake' : 'Paper Register / WhatsApp Intake'}
              </button>
              <button
                type="button"
                onClick={() => setShowCsvPanel((v) => !v)}
                className="inline-flex items-center gap-2 px-4 py-2 rounded-lg border border-[#09090B] dark:border-[#B8F34A] text-[#09090B] dark:text-[#B8F34A] text-xs font-semibold cursor-pointer"
              >
                <Upload className="w-4 h-4" />
                {showCsvPanel ? 'Close CSV Importer' : 'Bulk CSV Upload'}
              </button>
            </div>
          </div>

          {showMessyPanel && (
            <MessyInventoryImporter
              defaultDistrict={profile?.district || 'Pune'}
              defaultArea={profile?.industrialArea || 'Pimpri-Chinchwad / Bhosari MIDC'}
              defaultOrgName={profile?.organizationName}
            />
          )}

          {showCsvPanel && (
            <div className="p-5 rounded-xl bg-white dark:bg-[#111317] border border-[#09090B] dark:border-[#B8F34A]/50 space-y-3">
              <div className="flex items-center justify-between">
                <h2 className="text-sm font-bold text-[#09090B] dark:text-[#F4F4F2]">
                  Bulk Inventory CSV Upload (Validated via /api/inventory/parse-csv)
                </h2>
                <button
                  type="button"
                  onClick={() => setCsvText(SAMPLE_CSV)}
                  className="text-xs font-semibold text-[#09090B] dark:text-[#B8F34A] hover:underline cursor-pointer"
                >
                  Load Sample Maharashtra CSV
                </button>
              </div>
              <textarea
                rows={5}
                value={csvText}
                onChange={(e) => setCsvText(e.target.value)}
                placeholder="part_sku,quantity,unit_price_inr,moq,lead_time_hours,status,is_surplus,district,industrial_area"
                className="w-full p-3 rounded-lg bg-zinc-50 dark:bg-[#09090B] border border-zinc-200 dark:border-zinc-700 font-mono text-xs"
              />
              <div className="flex justify-end">
                <button
                  type="button"
                  disabled={csvImporting || !csvText.trim()}
                  onClick={() => void handleCsvImport()}
                  className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-[#09090B] dark:bg-[#B8F34A] text-[#F4F4F2] dark:text-[#09090B] text-xs font-semibold cursor-pointer disabled:opacity-50"
                >
                  {csvImporting && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
                  Validate & Save Rows to Firestore
                </button>
              </div>
            </div>
          )}

          {/* Add Single Inventory Record */}
          <form
            onSubmit={handleAddInventory}
            className="p-5 rounded-xl bg-white dark:bg-[#111317] border border-zinc-200 dark:border-zinc-800 space-y-4"
          >
            <h2 className="font-display font-bold text-sm text-[#09090B] dark:text-[#F4F4F2]">
              Add / Publish Spare Part Stock
            </h2>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-6 gap-3 text-xs">
              <div className="lg:col-span-2">
                <label className="block text-zinc-500 mb-1 font-semibold">Catalog Spare Part</label>
                <select
                  value={selectedPartId}
                  onChange={(e) => {
                    setSelectedPartId(e.target.value);
                    const p = catalogParts.find((c) => c.id === e.target.value);
                    if (p) setUnitPrice(p.referencePriceInr);
                  }}
                  className="w-full px-3 py-2 rounded-lg bg-zinc-50 dark:bg-[#09090B] border border-zinc-200 dark:border-zinc-700"
                >
                  {catalogParts.map((p) => (
                    <option key={p.id} value={p.id}>
                      {p.sku} — {p.name}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-zinc-500 mb-1 font-semibold">Qty Available</label>
                <input
                  type="number"
                  min={0}
                  value={qty}
                  onChange={(e) => setQty(Number(e.target.value))}
                  className="w-full px-3 py-2 rounded-lg bg-zinc-50 dark:bg-[#09090B] border border-zinc-200 dark:border-zinc-700 font-mono"
                />
              </div>
              <div>
                <label className="block text-zinc-500 mb-1 font-semibold">Unit Price (INR)</label>
                <input
                  type="number"
                  min={1}
                  value={unitPrice}
                  onChange={(e) => setUnitPrice(Number(e.target.value))}
                  className="w-full px-3 py-2 rounded-lg bg-zinc-50 dark:bg-[#09090B] border border-zinc-200 dark:border-zinc-700 font-mono"
                />
              </div>
              <div>
                <label className="block text-zinc-500 mb-1 font-semibold">Lead Time (h)</label>
                <input
                  type="number"
                  min={1}
                  value={leadHours}
                  onChange={(e) => setLeadHours(Number(e.target.value))}
                  className="w-full px-3 py-2 rounded-lg bg-zinc-50 dark:bg-[#09090B] border border-zinc-200 dark:border-zinc-700 font-mono"
                />
              </div>
              <div>
                <label className="block text-zinc-500 mb-1 font-semibold">Stock Status</label>
                <select
                  value={invStatus}
                  onChange={(e) => setInvStatus(e.target.value as InventoryStatus)}
                  className="w-full px-3 py-2 rounded-lg bg-zinc-50 dark:bg-[#09090B] border border-zinc-200 dark:border-zinc-700"
                >
                  {Object.entries(INVENTORY_STATUS_LABELS).map(([k, lbl]) => (
                    <option key={k} value={k}>
                      {lbl}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-3">
              <label className="inline-flex items-center gap-2 text-xs text-zinc-700 dark:text-zinc-300 cursor-pointer">
                <input
                  type="checkbox"
                  checked={isSurplus}
                  onChange={(e) => setIsSurplus(e.target.checked)}
                  className="rounded border-zinc-300"
                />
                Publish as Factory-to-Factory Surplus Stock (unused sealed spare)
              </label>
              <button
                type="submit"
                disabled={savingInv}
                className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-[#09090B] dark:bg-[#B8F34A] text-[#F4F4F2] dark:text-[#09090B] text-xs font-semibold cursor-pointer disabled:opacity-50"
              >
                {savingInv && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
                Save & Confirm Availability
              </button>
            </div>
          </form>

          {/* Stock Freshness Ping Bar */}
          <div className="p-4 rounded-xl bg-amber-500/10 border border-amber-500/30 flex flex-wrap items-center justify-between gap-3">
            <div className="space-y-0.5 text-xs">
              <div className="flex items-center gap-1.5 font-semibold text-amber-900 dark:text-amber-200">
                <BellRing className="w-4 h-4 shrink-0" />
                <span>Supplier Stock Freshness Ping Queue</span>
              </div>
              <p className="text-amber-800/80 dark:text-amber-300/80">
                {
                  displayedInventory.filter(
                    (i) => computeStockFreshness(i.lastConfirmedAt, i.status, i.quantity).state !== 'confirmed_recently' &&
                      plantOps.freshnessPings[i.id]?.status !== 'confirmed_live'
                  ).length
                }{' '}
                listed SKU(s) are older than 3 days. Confirm today so buyers keep high ranking confidence.
              </p>
            </div>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => {
                  displayedInventory.forEach((inv) =>
                    sendFreshnessPing(inv.id, inv.supplierId, inv.partSku)
                  );
                  notify('Queued stock freshness check ping for displayed inventory.', 'info');
                }}
                className="px-3 py-1.5 rounded-lg border border-amber-700/40 bg-white dark:bg-[#09090B] text-xs font-semibold text-amber-900 dark:text-amber-200 cursor-pointer whitespace-nowrap"
              >
                Ping Stale SKUs
              </button>
              <button
                type="button"
                onClick={() => {
                  displayedInventory.forEach((inv) =>
                    confirmFreshnessPing(inv.id, inv.supplierId, inv.partSku)
                  );
                  notify('Confirmed all displayed SKUs as live in warehouse today.', 'success');
                }}
                className="px-3 py-1.5 rounded-lg bg-[#09090B] dark:bg-[#B8F34A] text-[#F4F4F2] dark:text-[#09090B] text-xs font-semibold cursor-pointer whitespace-nowrap"
              >
                Confirm All Live Today
              </button>
            </div>
          </div>

          {/* Inventory Table */}
          <div className="rounded-xl bg-white dark:bg-[#111317] border border-zinc-200 dark:border-zinc-800 overflow-x-auto">
            <table className="w-full text-left text-xs border-collapse min-w-[740px]">
              <thead>
                <tr className="border-b border-zinc-200 dark:border-zinc-800 bg-zinc-50 dark:bg-[#09090B] font-mono uppercase text-zinc-500">
                  <th className="p-3.5">SKU / Component</th>
                  <th className="p-3.5">Qty</th>
                  <th className="p-3.5">Unit Price</th>
                  <th className="p-3.5">Status</th>
                  <th className="p-3.5">Freshness</th>
                  <th className="p-3.5 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-zinc-200 dark:divide-zinc-800">
                {displayedInventory.map((inv) => {
                  const isOwn = !inv.isDemo && inv.ownerUid === user?.uid;
                  const pingRec = plantOps.freshnessPings[inv.id];
                  return (
                    <tr key={inv.id}>
                      <td className="p-3.5">
                        <div className="font-semibold text-[#09090B] dark:text-[#F4F4F2]">
                          {inv.partName}
                          {inv.isSurplus ? ' · Surplus' : ''}
                          {inv.isDemo ? ' · DEMO' : ''}
                        </div>
                        <div className="font-mono text-zinc-500">
                          {inv.partSku} · {inv.district}
                        </div>
                      </td>
                      <td className="p-3.5 font-mono tabular-nums">{inv.quantity}</td>
                      <td className="p-3.5 font-mono tabular-nums">
                        ₹{inv.unitPriceInr.toLocaleString('en-IN')}
                      </td>
                      <td className="p-3.5">{INVENTORY_STATUS_LABELS[inv.status]}</td>
                      <td className="p-3.5 font-mono text-zinc-600 dark:text-zinc-300">
                        {pingRec?.status === 'confirmed_live'
                          ? 'Confirmed live today'
                          : pingRec?.status === 'ping_sent'
                            ? 'Ping sent · awaiting reply'
                            : computeFreshnessLabel(inv.lastConfirmedAt)}
                      </td>
                      <td className="p-3.5 text-right space-x-2 whitespace-nowrap">
                        <button
                          type="button"
                          onClick={() => {
                            confirmFreshnessPing(inv.id, inv.supplierId, inv.partSku);
                            if (isOwn) {
                              void updateInventoryRecord(inv.id, {
                                quantity: inv.quantity,
                                unitPriceInr: inv.unitPriceInr,
                                moq: inv.moq,
                                leadTimeHours: inv.leadTimeHours,
                                status: inv.status,
                                isSurplus: inv.isSurplus,
                                isShared: true,
                              });
                            } else {
                              notify(`Confirmed ${inv.partSku} stock live today.`, 'success');
                            }
                          }}
                          className="inline-flex items-center gap-1 font-semibold text-[#09090B] dark:text-[#B8F34A] hover:underline cursor-pointer"
                        >
                          <RefreshCw className="w-3 h-3" />
                          Confirm Stock
                        </button>
                        {isOwn && (
                          <button
                            type="button"
                            onClick={() => void removeInventoryRecord(inv.id)}
                            className="inline-flex items-center gap-1 font-semibold text-rose-600 hover:underline cursor-pointer"
                          >
                            <Trash2 className="w-3 h-3" />
                            Delete
                          </button>
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {activeTab === 'catalog' && (
        <form
          onSubmit={handleCreateCustomPart}
          className="p-6 rounded-xl bg-white dark:bg-[#111317] border border-zinc-200 dark:border-zinc-800 space-y-5 max-w-2xl"
        >
          <div>
            <h1 className="font-display text-xl font-bold text-[#09090B] dark:text-[#F4F4F2]">
              Add New Component to INDIQ Catalog
            </h1>
            <p className="text-xs text-zinc-500 mt-1">
              Submitted parts are labeled <span className="font-mono">supplier_submitted</span> and immediately searchable in Discovery.
            </p>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-xs">
            <div className="sm:col-span-2">
              <label className="block font-semibold text-zinc-600 dark:text-zinc-400 mb-1">Part Name</label>
              <input
                required
                value={newPartName}
                onChange={(e) => setNewPartName(e.target.value)}
                placeholder="e.g. SKF 6309-2RS1 Deep Groove Ball Bearing"
                className="w-full px-3 py-2 rounded-lg bg-zinc-50 dark:bg-[#09090B] border border-zinc-200 dark:border-zinc-700"
              />
            </div>
            <div>
              <label className="block font-semibold text-zinc-600 dark:text-zinc-400 mb-1">SKU</label>
              <input
                required
                value={newPartSku}
                onChange={(e) => setNewPartSku(e.target.value)}
                placeholder="INDQ-BRG-6309-2RS"
                className="w-full px-3 py-2 rounded-lg bg-zinc-50 dark:bg-[#09090B] border border-zinc-200 dark:border-zinc-700 font-mono"
              />
            </div>
            <div>
              <label className="block font-semibold text-zinc-600 dark:text-zinc-400 mb-1">Manufacturer Part No. (MPN)</label>
              <input
                required
                value={newPartMpn}
                onChange={(e) => setNewPartMpn(e.target.value)}
                placeholder="6309-2RS1"
                className="w-full px-3 py-2 rounded-lg bg-zinc-50 dark:bg-[#09090B] border border-zinc-200 dark:border-zinc-700 font-mono"
              />
            </div>
            <div>
              <label className="block font-semibold text-zinc-600 dark:text-zinc-400 mb-1">Manufacturer</label>
              <input
                required
                value={newPartMfr}
                onChange={(e) => setNewPartMfr(e.target.value)}
                placeholder="SKF / FAG / Siemens"
                className="w-full px-3 py-2 rounded-lg bg-zinc-50 dark:bg-[#09090B] border border-zinc-200 dark:border-zinc-700"
              />
            </div>
            <div>
              <label className="block font-semibold text-zinc-600 dark:text-zinc-400 mb-1">Category</label>
              <select
                value={newPartCat}
                onChange={(e) => setNewPartCat(e.target.value as PartCategory)}
                className="w-full px-3 py-2 rounded-lg bg-zinc-50 dark:bg-[#09090B] border border-zinc-200 dark:border-zinc-700"
              >
                {ALL_PART_CATEGORIES.map((c) => (
                  <option key={c} value={c}>
                    {c}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block font-semibold text-zinc-600 dark:text-zinc-400 mb-1">Dimensions / Technical Summary</label>
              <input
                required
                value={newPartDims}
                onChange={(e) => setNewPartDims(e.target.value)}
                placeholder="45 × 100 × 25 mm · Rubber sealed"
                className="w-full px-3 py-2 rounded-lg bg-zinc-50 dark:bg-[#09090B] border border-zinc-200 dark:border-zinc-700 font-mono"
              />
            </div>
            <div>
              <label className="block font-semibold text-zinc-600 dark:text-zinc-400 mb-1">Reference Price (INR)</label>
              <input
                type="number"
                min={1}
                value={newPartPrice}
                onChange={(e) => setNewPartPrice(Number(e.target.value))}
                className="w-full px-3 py-2 rounded-lg bg-zinc-50 dark:bg-[#09090B] border border-zinc-200 dark:border-zinc-700 font-mono"
              />
            </div>
          </div>
          <button
            type="submit"
            disabled={addingPart}
            className="inline-flex items-center gap-2 px-5 py-2.5 rounded-lg bg-[#09090B] dark:bg-[#B8F34A] text-[#F4F4F2] dark:text-[#09090B] text-xs font-semibold cursor-pointer disabled:opacity-50"
          >
            {addingPart && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
            Publish Component to Catalog
          </button>
        </form>
      )}

      {activeTab === 'rfqs' && (
        <div className="space-y-4">
          <div className="space-y-1">
            <h1 className="font-display text-2xl font-bold text-[#09090B] dark:text-[#F4F4F2]">
              Incoming Open RFQs ({sortedIncomingRfqs.length})
            </h1>
            <p className="text-xs text-zinc-500 dark:text-zinc-400">
              Breakdown Critical RFQs carry a 2h quote SLA (+5% expedited bonus within 45m); Urgent 24h RFQs carry a 6h SLA (+3% express bonus within 2h).
            </p>
          </div>
          <div className="grid grid-cols-1 gap-4">
            {sortedIncomingRfqs.map((r) => (
              <div
                key={r.id}
                className="p-5 rounded-xl bg-white dark:bg-[#111317] border border-zinc-200 dark:border-zinc-800 flex flex-col lg:flex-row lg:items-center justify-between gap-4"
              >
                <div className="space-y-1 text-xs min-w-0">
                  <div className="font-mono text-[#09090B] dark:text-[#B8F34A] font-semibold">
                    {r.rfqNumber} · {r.urgency.replace('_', ' ').toUpperCase()} · {r.status.toUpperCase()}
                    {r.isDemo ? ' · DEMO' : ''}
                  </div>
                  <div className="font-display text-base font-bold text-[#09090B] dark:text-[#F4F4F2]">
                    {r.partName} ({r.quantity} qty)
                  </div>
                  <div className="text-zinc-500">
                    Buyer: {r.buyerOrg} · {r.targetIndustrialArea}, {r.targetDistrict}
                  </div>
                  {r.technicalNotes && <div className="text-zinc-600 dark:text-zinc-300">Notes: {r.technicalNotes}</div>}
                </div>
                <div className="flex flex-wrap items-center gap-2.5 shrink-0">
                  <RfqSlaCountdownBadge rfq={r} nowMs={slaNowMs} />
                  <button
                    type="button"
                    onClick={() => {
                      setQuotingRfq(r);
                      setQuoteUnitPrice(catalogParts.find((p) => p.id === r.partId)?.referencePriceInr ?? 500);
                    }}
                    className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-[#09090B] dark:bg-[#B8F34A] text-[#F4F4F2] dark:text-[#09090B] text-xs font-semibold cursor-pointer whitespace-nowrap"
                  >
                    <Send className="w-3.5 h-3.5" />
                    Submit Quotation
                  </button>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {activeTab === 'quotations' && (
        <div className="space-y-4">
          <h1 className="font-display text-2xl font-bold text-[#09090B] dark:text-[#F4F4F2]">
            Submitted Quotations &amp; Counter-Offer Inbox ({quotations.length})
          </h1>
          <div className="divide-y divide-zinc-200 dark:divide-zinc-800 rounded-xl bg-white dark:bg-[#111317] border border-zinc-200 dark:border-zinc-800">
            {quotations.map((q) => {
              const terms = plantOps.quoteTerms[q.id] ?? plantOps.quoteTerms[q.rfqId];
              const offersThread = terms?.counterOffers ?? [];
              const draft = replyDrafts[q.id] ?? { price: String(q.unitPriceInr), note: '' };
              return (
                <div key={q.id} className="p-4 space-y-3 text-xs">
                  <div className="flex flex-wrap items-center justify-between gap-4">
                    <div>
                      <div className="font-semibold text-[#09090B] dark:text-[#F4F4F2]">
                        {q.rfqNumber} · {q.partName}
                        {q.isDemo ? ' · DEMO' : ''}
                      </div>
                      <div className="text-zinc-500 font-mono">
                        {q.supplierName} · ₹{q.unitPriceInr.toLocaleString('en-IN')} × {q.confirmedQuantity ?? q.quantity} · Lead {q.leadTimeHours}h ·{' '}
                        {terms
                          ? `${terms.freightTerm === 'delivered' ? 'Delivered Plant Gate' : 'Ex-Works MIDC'} · ${terms.creditTerm.replace('_', ' ').toUpperCase()} · Lock ${terms.stockLockHours}h`
                          : INVENTORY_STATUS_LABELS[q.availabilityStatus]}
                      </div>
                    </div>
                    <div className="text-right">
                      <div className="font-mono font-bold text-sm text-[#09090B] dark:text-[#F4F4F2]">
                        ₹{q.totalPriceInr.toLocaleString('en-IN')}
                      </div>
                      <div className="font-mono uppercase text-[#09090B] dark:text-[#B8F34A] font-semibold">
                        {q.status}
                      </div>
                    </div>
                  </div>

                  {offersThread.length > 0 && (
                    <div className="rounded-lg bg-zinc-50 dark:bg-[#09090B] border border-zinc-200 dark:border-zinc-800 p-2.5 space-y-1">
                      {offersThread.map((msg) => (
                        <div key={msg.id} className="flex items-center justify-between gap-2 text-[11px]">
                          <span>
                            <strong className="uppercase font-mono">{msg.byRole}:</strong> {msg.note || 'Revised quote'}
                          </span>
                          <span className="font-mono font-semibold text-sky-700 dark:text-[#B8F34A] tabular-nums">
                            ₹{msg.proposedUnitPriceInr.toLocaleString('en-IN')}/unit
                          </span>
                        </div>
                      ))}
                    </div>
                  )}

                  {q.status === 'submitted' && (
                    <div className="flex flex-wrap items-center gap-2">
                      <MessageSquare className="w-3.5 h-3.5 text-zinc-400" />
                      <input
                        type="number"
                        min={1}
                        value={draft.price}
                        onChange={(e) =>
                          setReplyDrafts((prev) => ({
                            ...prev,
                            [q.id]: { ...draft, price: e.target.value },
                          }))
                        }
                        placeholder="Revised ₹/unit"
                        className="w-28 rounded-lg border border-zinc-200 bg-zinc-50 px-2.5 py-1 font-mono dark:border-zinc-700 dark:bg-[#09090B]"
                      />
                      <input
                        type="text"
                        value={draft.note}
                        onChange={(e) =>
                          setReplyDrafts((prev) => ({
                            ...prev,
                            [q.id]: { ...draft, note: e.target.value },
                          }))
                        }
                        placeholder="Supplier counter-offer / delivery assurance..."
                        className="flex-1 min-w-[180px] rounded-lg border border-zinc-200 bg-zinc-50 px-2.5 py-1 dark:border-zinc-700 dark:bg-[#09090B]"
                      />
                      <button
                        type="button"
                        onClick={() => {
                          addCounterOffer(q.id, {
                            byRole: 'supplier',
                            senderName: q.supplierName,
                            proposedUnitPriceInr: Number(draft.price) || q.unitPriceInr,
                            note: draft.note || 'Confirmed revised commercial offer.',
                          });
                          setReplyDrafts((prev) => ({ ...prev, [q.id]: { ...draft, note: '' } }));
                          notify('Posted supplier counter-offer response.', 'success');
                        }}
                        className="px-3 py-1 rounded-lg bg-[#09090B] dark:bg-[#B8F34A] text-[#F4F4F2] dark:text-[#09090B] font-semibold cursor-pointer whitespace-nowrap"
                      >
                        Send Counter-Offer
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
          <h1 className="font-display text-2xl font-bold text-[#09090B] dark:text-[#F4F4F2]">
            Dispatch &amp; 3PL Fulfillment Orders ({orders.length})
          </h1>
          <div className="grid grid-cols-1 gap-4">
            {orders.map((ord) => {
              const ops = plantOps.orderOps[ord.id];
              const draft = dispatchDrafts[ord.id] ?? {
                vehicleNo: ops?.vehicleNo ?? 'MH-14-GU-4821',
                ewayBill: ops?.ewayBill ?? `EWB-${ord.id.slice(-6).toUpperCase()}`,
                pincode: ops?.pickupPincode ?? '411026',
              };
              return (
                <div
                  key={ord.id}
                  className="p-5 rounded-xl bg-white dark:bg-[#111317] border border-zinc-200 dark:border-zinc-800 space-y-3 text-xs"
                >
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                    <div>
                      <div className="font-mono font-semibold text-[#09090B] dark:text-[#B8F34A]">
                        {ord.orderNumber} · {(ops?.logisticsStage ?? ord.status).replace('_', ' ').toUpperCase()}
                        {ord.isDemo ? ' · DEMO' : ''}
                      </div>
                      <div className="font-display text-base font-bold text-[#09090B] dark:text-[#F4F4F2]">
                        {ord.partName} ({ord.quantity} qty)
                      </div>
                      <div className="text-zinc-500">
                        Buyer: {ord.buyerOrg} · {ord.deliveryDistrict} · ₹{ord.totalPriceInr.toLocaleString('en-IN')}
                        {ops?.ewayBill ? ` · e-Way: ${ops.ewayBill}` : ''}
                        {ops?.vehicleNo ? ` · Vehicle: ${ops.vehicleNo}` : ''}
                      </div>
                    </div>
                    <div className="flex flex-wrap items-center gap-2">
                      {(['packed', 'dispatched', 'in_transit', 'gate_in'] as const).map((stg) => (
                        <button
                          key={stg}
                          type="button"
                          onClick={() => {
                            upsertOrderOps(ord.id, {
                              logisticsStage: stg,
                              vehicleNo: draft.vehicleNo,
                              ewayBill: draft.ewayBill,
                              pickupPincode: draft.pincode,
                              etaLabel: stg === 'in_transit' ? 'ETA ~90 mins to Buyer Gate' : undefined,
                            });
                            if (!ord.isDemo && ord.supplierUid === user?.uid && (stg === 'dispatched' || stg === 'in_transit')) {
                              void advanceOrderStatus(ord.id, stg);
                            } else {
                              notify(`Order ${ord.orderNumber} marked ${stg.replace('_', ' ')}.`, 'success');
                            }
                          }}
                          className={`px-2.5 py-1.5 rounded-lg border font-semibold cursor-pointer whitespace-nowrap ${
                            ops?.logisticsStage === stg
                              ? 'border-sky-600 bg-sky-600 text-white dark:border-[#B8F34A] dark:bg-[#B8F34A] dark:text-[#09090B]'
                              : 'border-zinc-200 dark:border-zinc-700 hover:border-zinc-400'
                          }`}
                        >
                          {stg.replace('_', ' ')}
                        </button>
                      ))}
                      {ord.status === 'delivered' && (
                        <span className="inline-flex items-center gap-1 text-emerald-600 font-semibold">
                          <CheckCircle2 className="w-4 h-4" />
                          Fulfilled
                        </span>
                      )}
                    </div>
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-2 pt-2 border-t border-zinc-100 dark:border-zinc-800">
                    <input
                      type="text"
                      value={draft.vehicleNo}
                      onChange={(e) =>
                        setDispatchDrafts((prev) => ({
                          ...prev,
                          [ord.id]: { ...draft, vehicleNo: e.target.value },
                        }))
                      }
                      placeholder="Vehicle No (e.g. MH-14-GU-4821)"
                      className="rounded-lg border border-zinc-200 bg-zinc-50 px-2.5 py-1.5 font-mono dark:border-zinc-700 dark:bg-[#09090B]"
                    />
                    <input
                      type="text"
                      value={draft.ewayBill}
                      onChange={(e) =>
                        setDispatchDrafts((prev) => ({
                          ...prev,
                          [ord.id]: { ...draft, ewayBill: e.target.value },
                        }))
                      }
                      placeholder="e-Way Bill Ref"
                      className="rounded-lg border border-zinc-200 bg-zinc-50 px-2.5 py-1.5 font-mono dark:border-zinc-700 dark:bg-[#09090B]"
                    />
                    <input
                      type="text"
                      value={draft.pincode}
                      onChange={(e) =>
                        setDispatchDrafts((prev) => ({
                          ...prev,
                          [ord.id]: { ...draft, pincode: e.target.value },
                        }))
                      }
                      placeholder="Dispatch MIDC Pincode"
                      className="rounded-lg border border-zinc-200 bg-zinc-50 px-2.5 py-1.5 font-mono dark:border-zinc-700 dark:bg-[#09090B]"
                    />
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {activeTab === 'analytics' && (
        <div className="p-6 rounded-xl bg-white dark:bg-[#111317] border border-zinc-200 dark:border-zinc-800 space-y-4">
          <div>
            <h1 className="font-display text-xl font-bold text-[#09090B] dark:text-[#F4F4F2]">
              Listed Stock Units by Category
            </h1>
            <p className="text-xs text-zinc-500 mt-0.5">
              Aggregated strictly from active Firestore + labeled DEMO inventory records.
            </p>
          </div>
          <div className="h-72 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={categoryChartData}>
                <CartesianGrid strokeDasharray="3 3" stroke="#94A3B8" opacity={0.2} />
                <XAxis dataKey="name" tick={{ fontSize: 11 }} />
                <YAxis tick={{ fontSize: 11 }} />
                <Tooltip />
                <Bar dataKey="units" fill="#B8F34A" radius={[4, 4, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>
      )}

      {/* Submit Quotation Modal */}
      {quotingRfq && (
        <div className="fixed inset-0 z-50 bg-zinc-950/60 backdrop-blur-xs flex items-center justify-center p-4">
          <form
            onSubmit={handleSubmitQuote}
            className="bg-white dark:bg-[#111317] border border-zinc-200 dark:border-zinc-800 rounded-2xl max-w-md w-full p-6 space-y-4 shadow-2xl"
          >
            <div className="flex items-start justify-between gap-3">
              <div className="space-y-1.5 min-w-0">
                <div className="text-xs font-mono text-[#09090B] dark:text-[#B8F34A]">Quote for {quotingRfq.rfqNumber}</div>
                <h3 className="font-display font-bold text-base text-[#09090B] dark:text-[#F4F4F2]">
                  {quotingRfq.partName} ({quotingRfq.quantity} qty)
                </h3>
                <RfqSlaCountdownBadge rfq={quotingRfq} nowMs={slaNowMs} />
              </div>
              <button type="button" onClick={() => setQuotingRfq(null)} className="text-zinc-400 cursor-pointer shrink-0">
                <X className="w-5 h-5" />
              </button>
            </div>
            <div className="space-y-1.5 text-xs">
              <label className="block font-semibold text-zinc-600 dark:text-zinc-400">
                Explicit Stock Availability Confirmation
              </label>
              <select
                value={quoteAvailability}
                onChange={(e) => {
                  const next = e.target.value as SupplierAvailabilityConfirmation;
                  setQuoteAvailability(next);
                  if (next === 'partial_stock') {
                    setQuoteConfirmedQty(Math.max(1, Math.floor(quotingRfq.quantity / 2)));
                  } else if (next === 'unavailable') {
                    setQuoteConfirmedQty(0);
                  } else {
                    setQuoteConfirmedQty(quotingRfq.quantity);
                  }
                }}
                className="w-full px-3 py-2 rounded-lg bg-zinc-50 dark:bg-[#09090B] border border-zinc-200 dark:border-zinc-700 font-medium text-[#09090B] dark:text-[#F4F4F2]"
              >
                <option value="full_stock">Full quantity available in ready stock ({quotingRfq.quantity} units)</option>
                <option value="partial_stock">Partial quantity available now (enter confirmed qty)</option>
                <option value="source_to_order">Available after sourcing / order-in</option>
                <option value="unavailable">Currently unavailable (decline stock)</option>
              </select>
            </div>

            {quoteAvailability === 'partial_stock' && (
              <div className="text-xs">
                <label className="block font-semibold text-zinc-600 dark:text-zinc-400 mb-1">
                  Confirmed Ready Quantity (Requested: {quotingRfq.quantity})
                </label>
                <input
                  type="number"
                  min={1}
                  max={quotingRfq.quantity}
                  required
                  value={quoteConfirmedQty}
                  onChange={(e) =>
                    setQuoteConfirmedQty(
                      Math.max(1, Math.min(quotingRfq.quantity, Number(e.target.value) || 1))
                    )
                  }
                  className="w-full px-3 py-2 rounded-lg bg-zinc-50 dark:bg-[#09090B] border border-zinc-200 dark:border-zinc-700 font-mono"
                />
              </div>
            )}

            {quoteAvailability !== 'unavailable' && (
              <div className="grid grid-cols-3 gap-3 text-xs">
                <div>
                  <label className="block font-semibold text-zinc-600 dark:text-zinc-400 mb-1">
                    Unit Price (₹)
                  </label>
                  <input
                    type="number"
                    min={1}
                    required
                    value={quoteUnitPrice}
                    onChange={(e) => setQuoteUnitPrice(Number(e.target.value))}
                    className="w-full px-3 py-2 rounded-lg bg-zinc-50 dark:bg-[#09090B] border border-zinc-200 dark:border-zinc-700 font-mono"
                  />
                </div>
                <div>
                  <label className="block font-semibold text-zinc-600 dark:text-zinc-400 mb-1">
                    Lead Time (hrs)
                  </label>
                  <input
                    type="number"
                    min={1}
                    required
                    value={quoteLeadHours}
                    onChange={(e) => setQuoteLeadHours(Number(e.target.value))}
                    className="w-full px-3 py-2 rounded-lg bg-zinc-50 dark:bg-[#09090B] border border-zinc-200 dark:border-zinc-700 font-mono"
                  />
                </div>
                <div>
                  <label className="block font-semibold text-zinc-600 dark:text-zinc-400 mb-1">
                    Valid (days)
                  </label>
                  <input
                    type="number"
                    min={1}
                    max={60}
                    required
                    value={quoteValidDays}
                    onChange={(e) => setQuoteValidDays(Math.max(1, Math.min(60, Number(e.target.value) || 7)))}
                    className="w-full px-3 py-2 rounded-lg bg-zinc-50 dark:bg-[#09090B] border border-zinc-200 dark:border-zinc-700 font-mono"
                  />
                </div>
              </div>
            )}

            {quoteAvailability !== 'unavailable' && (
              <div className="grid grid-cols-3 gap-3 text-xs">
                <div>
                  <label className="block font-semibold text-zinc-600 dark:text-zinc-400 mb-1">
                    Stock Lock (hrs)
                  </label>
                  <select
                    value={quoteLockHours}
                    onChange={(e) => setQuoteLockHours(Number(e.target.value))}
                    className="w-full px-2.5 py-2 rounded-lg bg-zinc-50 dark:bg-[#09090B] border border-zinc-200 dark:border-zinc-700 font-mono"
                  >
                    <option value={6}>6h Express</option>
                    <option value={12}>12h Lock</option>
                    <option value={24}>24h Hold</option>
                    <option value={48}>48h Reserve</option>
                  </select>
                </div>
                <div>
                  <label className="block font-semibold text-zinc-600 dark:text-zinc-400 mb-1">
                    Freight
                  </label>
                  <select
                    value={quoteFreight}
                    onChange={(e) => setQuoteFreight(e.target.value as 'ex_works' | 'delivered')}
                    className="w-full px-2.5 py-2 rounded-lg bg-zinc-50 dark:bg-[#09090B] border border-zinc-200 dark:border-zinc-700"
                  >
                    <option value="ex_works">Ex-Works MIDC</option>
                    <option value="delivered">Delivered Gate</option>
                  </select>
                </div>
                <div>
                  <label className="block font-semibold text-zinc-600 dark:text-zinc-400 mb-1">
                    Credit Terms
                  </label>
                  <select
                    value={quoteCredit}
                    onChange={(e) => setQuoteCredit(e.target.value as 'advance' | 'net_15' | 'net_30')}
                    className="w-full px-2.5 py-2 rounded-lg bg-zinc-50 dark:bg-[#09090B] border border-zinc-200 dark:border-zinc-700"
                  >
                    <option value="advance">Advance</option>
                    <option value="net_15">Net 15 Days</option>
                    <option value="net_30">Net 30 Days</option>
                  </select>
                </div>
              </div>
            )}

            <div className="text-xs font-mono text-zinc-600 dark:text-zinc-300">
              {quoteAvailability === 'unavailable' ? (
                <span className="text-amber-700 dark:text-amber-400">
                  Buyer will be notified that stock is currently unavailable.
                </span>
              ) : (
                <>
                  Total Quote Value:{' '}
                  <strong>
                    ₹
                    {(
                      quoteUnitPrice *
                      (quoteAvailability === 'partial_stock' ? quoteConfirmedQty : quotingRfq.quantity)
                    ).toLocaleString('en-IN')}
                  </strong>
                </>
              )}
            </div>
            <div>
              <label className="block text-xs font-semibold text-zinc-600 dark:text-zinc-400 mb-1">
                Terms / Dispatch Notes
              </label>
              <textarea
                rows={3}
                value={quoteNotes}
                onChange={(e) => setQuoteNotes(e.target.value)}
                placeholder="Ex-works MIDC, GST extra, OEM batch certificate included..."
                className="w-full px-3 py-2 rounded-lg bg-zinc-50 dark:bg-[#09090B] border border-zinc-200 dark:border-zinc-700 text-xs"
              />
            </div>
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setQuotingRfq(null)}
                className="px-4 py-2 rounded-lg border border-zinc-200 dark:border-zinc-700 text-xs font-semibold cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={submittingQuote}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-[#09090B] dark:bg-[#B8F34A] text-[#F4F4F2] dark:text-[#09090B] text-xs font-semibold cursor-pointer"
              >
                {submittingQuote && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
                Confirm &amp; Submit Response
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}
