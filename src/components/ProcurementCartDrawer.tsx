import React, { useState } from 'react';
import {
  Bookmark,
  CheckCircle2,
  MapPin,
  Minus,
  Plus,
  Send,
  ShoppingCart,
  Trash2,
  X,
  AlertTriangle,
} from 'lucide-react';
import { OFFICIAL_36_MAHARASHTRA_DISTRICTS } from '../data/maharashtra36Districts';
import { useCart } from '../context/CartContext';
import { useDemo } from '../context/DemoContext';
import { useIndiq } from '../context/IndiqContext';

interface ProcurementCartDrawerProps {
  onNavigateAuth: () => void;
  onNavigateRfqs: () => void;
}

export function ProcurementCartDrawer({
  onNavigateAuth,
  onNavigateRfqs,
}: ProcurementCartDrawerProps) {
  const { user } = useIndiq();
  const { isDemoMode } = useDemo();
  const {
    items,
    savedForLater,
    isDrawerOpen,
    closeDrawer,
    deliveryDistrict,
    setDeliveryDistrict,
    deliveryIndustrialArea,
    setDeliveryIndustrialArea,
    totalLines,
    totalUnits,
    estimatedSubtotalInr,
    updateItemQuantity,
    updateItemNotes,
    removeItem,
    moveToSavedForLater,
    moveSavedToCart,
    removeSavedItem,
    clearCart,
    submittingCartRfq,
    submitCartAsRfqs,
  } = useCart();

  const [tab, setTab] = useState<'cart' | 'saved'>('cart');
  const [urgency, setUrgency] = useState<'standard' | 'urgent_24h' | 'breakdown_critical'>(
    'urgent_24h'
  );
  const [lastSubmitted, setLastSubmitted] = useState<string[] | null>(null);

  if (!isDrawerOpen) return null;

  const handleCheckoutRfq = async () => {
    const result = await submitCartAsRfqs(urgency);
    if (result.submittedCount > 0) {
      setLastSubmitted(result.rfqNumbers);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex justify-end bg-slate-950/55 backdrop-blur-[2px]"
      role="dialog"
      aria-modal="true"
      aria-label="B2B Procurement Cart"
    >
      <div className="absolute inset-0" onClick={closeDrawer} aria-hidden="true" />
      <aside className="relative z-10 flex h-full w-full max-w-xl flex-col border-l border-slate-200 bg-white shadow-2xl dark:border-slate-800 dark:bg-slate-950">
        {/* Header */}
        <div className="flex items-center justify-between border-b border-slate-200 px-5 py-4 dark:border-slate-800">
          <div className="flex items-center gap-2.5">
            <ShoppingCart className="h-5 w-5 text-sky-600 dark:text-sky-400" />
            <div>
              <h2 className="text-base font-semibold tracking-tight text-slate-900 dark:text-slate-100">
                Procurement Cart
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400 tabular-nums">
                {totalLines} line item{totalLines === 1 ? '' : 's'} · {totalUnits} total units
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={closeDrawer}
            aria-label="Close procurement cart"
            className="rounded-md p-2 text-slate-500 transition hover:bg-slate-100 hover:text-slate-900 focus:outline-none focus:ring-2 focus:ring-sky-500 dark:text-slate-400 dark:hover:bg-slate-800 dark:hover:text-white"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Sub-tabs */}
        <div className="flex items-center justify-between border-b border-slate-200 bg-slate-50 px-5 py-2 dark:border-slate-800 dark:bg-slate-900/60">
          <div className="flex items-center gap-1">
            <button
              type="button"
              onClick={() => setTab('cart')}
              className={`rounded-md px-3 py-1.5 text-xs font-medium whitespace-nowrap transition ${
                tab === 'cart'
                  ? 'bg-slate-900 text-white dark:bg-sky-500 dark:text-slate-950'
                  : 'text-slate-600 hover:bg-slate-200/70 dark:text-slate-300 dark:hover:bg-slate-800'
              }`}
            >
              Active Cart ({items.length})
            </button>
            <button
              type="button"
              onClick={() => setTab('saved')}
              className={`rounded-md px-3 py-1.5 text-xs font-medium whitespace-nowrap transition ${
                tab === 'saved'
                  ? 'bg-slate-900 text-white dark:bg-sky-500 dark:text-slate-950'
                  : 'text-slate-600 hover:bg-slate-200/70 dark:text-slate-300 dark:hover:bg-slate-800'
              }`}
            >
              Saved for Later ({savedForLater.length})
            </button>
          </div>
          {items.length > 0 && tab === 'cart' && (
            <button
              type="button"
              onClick={clearCart}
              className="text-xs font-medium text-slate-500 hover:text-rose-600 dark:text-slate-400 dark:hover:text-rose-400"
            >
              Clear all
            </button>
          )}
        </div>

        {/* Success Confirmation Banner */}
        {lastSubmitted && (
          <div className="mx-5 mt-4 rounded-lg border border-emerald-200 bg-emerald-50 p-3.5 dark:border-emerald-800/70 dark:bg-emerald-950/40">
            <div className="flex items-start gap-2.5">
              <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-emerald-600 dark:text-emerald-400" />
              <div className="flex-1 text-xs">
                <p className="font-semibold text-emerald-900 dark:text-emerald-200">
                  Submitted {lastSubmitted.length} Multi-Line RFQ{lastSubmitted.length === 1 ? '' : 's'}
                </p>
                <p className="mt-0.5 text-emerald-800 dark:text-emerald-300 font-mono">
                  {lastSubmitted.join(' · ')}
                </p>
                <button
                  type="button"
                  onClick={() => {
                    setLastSubmitted(null);
                    closeDrawer();
                    onNavigateRfqs();
                  }}
                  className="mt-2 font-semibold text-emerald-700 underline hover:text-emerald-900 dark:text-emerald-300"
                >
                  Open RFQ & Quotations Board
                </button>
              </div>
            </div>
          </div>
        )}

        {/* Body */}
        <div className="flex-1 overflow-y-auto px-5 py-4 space-y-4">
          {tab === 'cart' ? (
            items.length === 0 ? (
              <div className="flex flex-col items-center justify-center rounded-xl border border-dashed border-slate-300 py-14 px-6 text-center dark:border-slate-700">
                <ShoppingCart className="h-9 w-9 text-slate-400" />
                <p className="mt-3 text-sm font-semibold text-slate-900 dark:text-slate-100">
                  Your procurement cart is empty
                </p>
                <p className="mt-1 max-w-xs text-xs text-slate-500 dark:text-slate-400">
                  Add bearings, dome valves, seals, sensors, or spares from Part Discovery or the 3D Catalog to submit a consolidated multi-line RFQ.
                </p>
              </div>
            ) : (
              <>
                {items.map((item) => (
                  <div
                    key={item.id}
                    className="rounded-lg border border-slate-200 bg-white p-3.5 dark:border-slate-800 dark:bg-slate-900"
                  >
                    <div className="flex items-start justify-between gap-3">
                      <div className="min-w-0">
                        <p className="text-[11px] font-mono font-medium text-sky-700 dark:text-sky-400">
                          {item.partSku} · {item.manufacturer}
                        </p>
                        <h3 className="mt-0.5 text-sm font-semibold text-slate-900 dark:text-slate-100 leading-snug">
                          {item.partName}
                        </h3>
                        {item.preferredSupplierName && (
                          <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
                            Preferred supplier: <span className="font-medium text-slate-700 dark:text-slate-300">{item.preferredSupplierName}</span>
                          </p>
                        )}
                      </div>
                      <p className="shrink-0 text-right text-sm font-semibold text-slate-900 dark:text-slate-100 tabular-nums">
                        ₹{(item.referencePriceInr * item.quantity).toLocaleString('en-IN')}
                        <span className="block text-[11px] font-normal text-slate-500">
                          ₹{item.referencePriceInr.toLocaleString('en-IN')}/{item.unit}
                        </span>
                      </p>
                    </div>

                    <div className="mt-3 flex flex-wrap items-center justify-between gap-2">
                      <div className="flex items-center gap-1.5">
                        <span className="text-xs text-slate-500 dark:text-slate-400">Qty:</span>
                        <div className="inline-flex items-center rounded-md border border-slate-300 dark:border-slate-700">
                          <button
                            type="button"
                            onClick={() => updateItemQuantity(item.id, Math.max(1, item.quantity - 1))}
                            aria-label={`Decrease quantity for ${item.partName}`}
                            className="px-2 py-1 text-slate-600 hover:bg-slate-100 dark:text-slate-300 dark:hover:bg-slate-800"
                          >
                            <Minus className="h-3.5 w-3.5" />
                          </button>
                          <input
                            type="number"
                            min={1}
                            max={100000}
                            value={item.quantity}
                            onChange={(e) => updateItemQuantity(item.id, Number(e.target.value))}
                            aria-label={`Quantity for ${item.partName}`}
                            className="w-14 border-x border-slate-300 bg-transparent py-1 text-center text-xs font-semibold text-slate-900 tabular-nums focus:outline-none dark:border-slate-700 dark:text-slate-100"
                          />
                          <button
                            type="button"
                            onClick={() => updateItemQuantity(item.id, item.quantity + 1)}
                            aria-label={`Increase quantity for ${item.partName}`}
                            className="px-2 py-1 text-slate-600 hover:bg-slate-100 dark:text-slate-300 dark:hover:bg-slate-800"
                          >
                            <Plus className="h-3.5 w-3.5" />
                          </button>
                        </div>
                        <span className="text-[11px] text-slate-500">MOQ {item.moq}</span>
                      </div>

                      <div className="flex items-center gap-2">
                        <button
                          type="button"
                          onClick={() => moveToSavedForLater(item.id)}
                          className="inline-flex items-center gap-1 rounded px-2 py-1 text-xs font-medium text-slate-600 hover:bg-slate-100 dark:text-slate-300 dark:hover:bg-slate-800"
                        >
                          <Bookmark className="h-3.5 w-3.5" />
                          Save
                        </button>
                        <button
                          type="button"
                          onClick={() => removeItem(item.id)}
                          aria-label={`Remove ${item.partName}`}
                          className="inline-flex items-center gap-1 rounded px-2 py-1 text-xs font-medium text-rose-600 hover:bg-rose-50 dark:text-rose-400 dark:hover:bg-rose-950/40"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                          Remove
                        </button>
                      </div>
                    </div>

                    <div className="mt-2.5">
                      <input
                        type="text"
                        value={item.notes}
                        onChange={(e) => updateItemNotes(item.id, e.target.value)}
                        placeholder="Line spec note (e.g. C3 clearance, Viton seal, test cert required)..."
                        className="w-full rounded-md border border-slate-200 bg-slate-50 px-2.5 py-1.5 text-xs text-slate-800 placeholder:text-slate-400 focus:border-sky-500 focus:bg-white focus:outline-none dark:border-slate-700 dark:bg-slate-950 dark:text-slate-200"
                      />
                    </div>
                  </div>
                ))}

                {/* Delivery Destination & Urgency */}
                <div className="rounded-lg border border-slate-200 bg-slate-50 p-4 space-y-3 dark:border-slate-800 dark:bg-slate-900/70">
                  <div className="flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wide text-slate-700 dark:text-slate-300">
                    <MapPin className="h-3.5 w-3.5 text-sky-600 dark:text-sky-400" />
                    Delivery Plant & Urgency
                  </div>
                  <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                    <div>
                      <label className="block text-[11px] font-medium text-slate-600 dark:text-slate-400">
                        Maharashtra District
                      </label>
                      <select
                        value={deliveryDistrict}
                        onChange={(e) => setDeliveryDistrict(e.target.value)}
                        className="mt-1 w-full rounded-md border border-slate-300 bg-white px-2.5 py-1.5 text-xs text-slate-900 focus:border-sky-500 focus:outline-none dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
                      >
                        {OFFICIAL_36_MAHARASHTRA_DISTRICTS.map((d) => (
                          <option key={d.districtId} value={d.districtName}>
                            {d.districtName}
                          </option>
                        ))}
                      </select>
                    </div>
                    <div>
                      <label className="block text-[11px] font-medium text-slate-600 dark:text-slate-400">
                        MIDC / Industrial Area
                      </label>
                      <input
                        type="text"
                        value={deliveryIndustrialArea}
                        onChange={(e) => setDeliveryIndustrialArea(e.target.value)}
                        placeholder="e.g. Plant MIDC / Industrial Estate"
                        className="mt-1 w-full rounded-md border border-slate-300 bg-white px-2.5 py-1.5 text-xs text-slate-900 focus:border-sky-500 focus:outline-none dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
                      />
                    </div>
                  </div>
                  <div>
                    <label className="block text-[11px] font-medium text-slate-600 dark:text-slate-400 mb-1.5">
                      Dispatch Priority
                    </label>
                    <div className="grid grid-cols-3 gap-2">
                      {(
                        [
                          { id: 'standard', label: 'Standard' },
                          { id: 'urgent_24h', label: 'Urgent 24h' },
                          { id: 'breakdown_critical', label: 'Line Down' },
                        ] as const
                      ).map((opt) => (
                        <button
                          key={opt.id}
                          type="button"
                          onClick={() => setUrgency(opt.id)}
                          className={`rounded-md border px-2 py-1.5 text-xs font-medium transition ${
                            urgency === opt.id
                              ? opt.id === 'breakdown_critical'
                                ? 'border-rose-600 bg-rose-600 text-white'
                                : 'border-sky-600 bg-sky-600 text-white'
                              : 'border-slate-300 bg-white text-slate-700 hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-300'
                          }`}
                        >
                          {opt.label}
                        </button>
                      ))}
                    </div>
                  </div>
                </div>
              </>
            )
          ) : savedForLater.length === 0 ? (
            <div className="rounded-xl border border-dashed border-slate-300 py-12 px-6 text-center dark:border-slate-700">
              <Bookmark className="mx-auto h-8 w-8 text-slate-400" />
              <p className="mt-2 text-sm font-medium text-slate-800 dark:text-slate-200">
                No items saved for later
              </p>
            </div>
          ) : (
            <div className="space-y-3">
              {savedForLater.map((item) => (
                <div
                  key={item.id}
                  className="flex items-center justify-between gap-3 rounded-lg border border-slate-200 p-3 dark:border-slate-800"
                >
                  <div className="min-w-0">
                    <p className="text-[11px] font-mono text-slate-500">{item.partSku}</p>
                    <p className="truncate text-sm font-medium text-slate-900 dark:text-slate-100">
                      {item.partName}
                    </p>
                    <p className="text-xs text-slate-500 tabular-nums">
                      Qty {item.quantity} · ₹{item.referencePriceInr.toLocaleString('en-IN')}/{item.unit}
                    </p>
                  </div>
                  <div className="flex shrink-0 items-center gap-2">
                    <button
                      type="button"
                      onClick={() => moveSavedToCart(item.id)}
                      className="rounded-md bg-slate-900 px-2.5 py-1.5 text-xs font-medium text-white hover:bg-slate-800 dark:bg-sky-500 dark:text-slate-950"
                    >
                      Move to Cart
                    </button>
                    <button
                      type="button"
                      onClick={() => removeSavedItem(item.id)}
                      aria-label={`Delete saved item ${item.partName}`}
                      className="p-1.5 text-slate-400 hover:text-rose-600"
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>

        {/* Footer Checkout Summary */}
        {tab === 'cart' && items.length > 0 && (
          <div className="border-t border-slate-200 bg-white px-5 py-4 dark:border-slate-800 dark:bg-slate-950">
            <div className="flex items-center justify-between text-sm">
              <span className="text-slate-600 dark:text-slate-400">
                Reference Estimate (Excl. GST)
              </span>
              <span className="text-lg font-bold text-slate-900 dark:text-white tabular-nums">
                ₹{estimatedSubtotalInr.toLocaleString('en-IN')}
              </span>
            </div>
            <p className="mt-1 text-[11px] text-slate-500 dark:text-slate-400">
              Final landed pricing, GST invoice terms, and dispatch lead times are confirmed via supplier quotations.
            </p>

            {!user && !isDemoMode ? (
              <div className="mt-3 rounded-lg border border-amber-200 bg-amber-50 p-3 dark:border-amber-800/60 dark:bg-amber-950/30">
                <div className="flex items-center gap-2 text-xs text-amber-900 dark:text-amber-200">
                  <AlertTriangle className="h-4 w-4 shrink-0" />
                  <span>Your cart is saved locally. Sign in or open Demo Sandbox to dispatch RFQs.</span>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    closeDrawer();
                    onNavigateAuth();
                  }}
                  className="mt-2.5 w-full rounded-md bg-slate-900 px-4 py-2 text-xs font-semibold text-white hover:bg-slate-800 dark:bg-sky-500 dark:text-slate-950"
                >
                  Sign In or Activate Demo Mode
                </button>
              </div>
            ) : (
              <button
                type="button"
                disabled={submittingCartRfq}
                onClick={handleCheckoutRfq}
                className="mt-3 inline-flex w-full items-center justify-center gap-2 rounded-md bg-sky-600 px-4 py-2.5 text-sm font-semibold text-white shadow-sm transition hover:bg-sky-700 disabled:opacity-60"
              >
                <Send className="h-4 w-4" />
                {submittingCartRfq
                  ? 'Dispatching Multi-Line RFQs...'
                  : `Submit Multi-Line RFQ (${totalLines} ${totalLines === 1 ? 'Part' : 'Parts'})`}
              </button>
            )}
          </div>
        )}
      </aside>
    </div>
  );
}
