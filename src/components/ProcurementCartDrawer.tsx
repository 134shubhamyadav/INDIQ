import { useState } from 'react';
import {
  AlertTriangle,
  Bookmark,
  CheckCircle2,
  MapPin,
  Minus,
  Plus,
  RotateCcw,
  Send,
  ShoppingCart,
  Trash2,
  X,
} from 'lucide-react';
import { OFFICIAL_36_MAHARASHTRA_DISTRICTS } from '../data/maharashtra36Districts';
import { useCart, type CartRfqFailure } from '../context/CartContext';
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
  const [lastFailures, setLastFailures] = useState<CartRfqFailure[]>([]);

  if (!isDrawerOpen) return null;

  const handleCheckoutRfq = async () => {
    const result = await submitCartAsRfqs(urgency);
    if (result.submittedCount > 0) {
      setLastSubmitted(result.rfqNumbers);
    }
    setLastFailures(result.failedItems);
  };

  return (
    <div
      className="fixed inset-0 z-50 flex justify-end bg-[#09090B]/60 backdrop-blur-[2px]"
      role="dialog"
      aria-modal="true"
      aria-label="B2B Procurement Cart"
    >
      <div className="absolute inset-0" onClick={closeDrawer} aria-hidden="true" />
      <aside className="relative z-10 flex h-full w-full max-w-xl flex-col border-l border-[#09090B]/12 bg-white shadow-2xl dark:border-[#F4F4F2]/12 dark:bg-[#0D0D10]">
        {/* Header */}
        <div className="flex items-center justify-between border-b border-[#09090B]/10 px-5 py-4 dark:border-[#F4F4F2]/10">
          <div className="flex items-center gap-2.5">
            <span className="inline-flex h-8 w-8 items-center justify-center rounded-md bg-[#09090B] text-[#B8F34A] dark:bg-[#B8F34A] dark:text-[#09090B]">
              <ShoppingCart className="h-4 w-4" />
            </span>
            <div>
              <h2 className="font-display text-base font-bold tracking-tight text-[#09090B] dark:text-[#F4F4F2]">
                Procurement Cart
              </h2>
              <p className="font-mono text-[11px] text-zinc-500 dark:text-[#A1A1AA] tabular-nums">
                {totalLines} line item{totalLines === 1 ? '' : 's'} · {totalUnits} total units
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={closeDrawer}
            aria-label="Close procurement cart"
            className="rounded-md p-2 text-zinc-500 transition hover:bg-zinc-100 hover:text-[#09090B] dark:text-zinc-400 dark:hover:bg-[#18181B] dark:hover:text-[#F4F4F2] cursor-pointer"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Sub-tabs */}
        <div className="flex items-center justify-between border-b border-[#09090B]/10 bg-[#F4F4F2] px-5 py-2 dark:border-[#F4F4F2]/10 dark:bg-[#111114]">
          <div className="flex items-center gap-1">
            <button
              type="button"
              onClick={() => setTab('cart')}
              className={`rounded-md px-3 py-1.5 text-xs font-semibold whitespace-nowrap transition cursor-pointer ${
                tab === 'cart'
                  ? 'bg-[#09090B] text-[#F4F4F2] dark:bg-[#B8F34A] dark:text-[#09090B]'
                  : 'text-zinc-600 hover:bg-zinc-200/70 dark:text-zinc-300 dark:hover:bg-[#18181B]'
              }`}
            >
              Active Cart ({items.length})
            </button>
            <button
              type="button"
              onClick={() => setTab('saved')}
              className={`rounded-md px-3 py-1.5 text-xs font-semibold whitespace-nowrap transition cursor-pointer ${
                tab === 'saved'
                  ? 'bg-[#09090B] text-[#F4F4F2] dark:bg-[#B8F34A] dark:text-[#09090B]'
                  : 'text-zinc-600 hover:bg-zinc-200/70 dark:text-zinc-300 dark:hover:bg-[#18181B]'
              }`}
            >
              Saved for Later ({savedForLater.length})
            </button>
          </div>
          {items.length > 0 && tab === 'cart' && (
            <button
              type="button"
              onClick={() => {
                clearCart();
                setLastFailures([]);
              }}
              className="text-xs font-medium text-zinc-500 hover:text-rose-600 dark:text-zinc-400 dark:hover:text-rose-400 cursor-pointer"
            >
              Clear all
            </button>
          )}
        </div>

        {/* Success Confirmation Banner */}
        {lastSubmitted && lastSubmitted.length > 0 && (
          <div className="mx-5 mt-4 rounded-lg border border-emerald-200 bg-emerald-50 p-3.5 dark:border-emerald-800/70 dark:bg-emerald-950/35">
            <div className="flex items-start gap-2.5">
              <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-emerald-700 dark:text-[#B8F34A]" />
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
                  className="mt-2 font-semibold text-emerald-800 underline hover:text-emerald-950 dark:text-[#B8F34A] cursor-pointer"
                >
                  Open Buyer RFQ &amp; Quotations Board
                </button>
              </div>
            </div>
          </div>
        )}

        {/* Partial Failure Recovery Banner */}
        {lastFailures.length > 0 && (
          <div className="mx-5 mt-3 rounded-lg border border-rose-200 bg-rose-50 p-3.5 dark:border-rose-900/60 dark:bg-rose-950/35">
            <div className="flex items-start gap-2.5 text-xs">
              <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-rose-600 dark:text-rose-400" />
              <div className="flex-1 space-y-1.5">
                <p className="font-semibold text-rose-900 dark:text-rose-200">
                  {lastFailures.length} line{lastFailures.length === 1 ? '' : 's'} failed to submit and stayed in your cart:
                </p>
                <ul className="space-y-0.5 text-rose-800 dark:text-rose-300">
                  {lastFailures.map((f) => (
                    <li key={f.itemId}>
                      <span className="font-semibold">{f.partName}:</span> {f.reason}
                    </li>
                  ))}
                </ul>
                {items.length > 0 && (
                  <button
                    type="button"
                    disabled={submittingCartRfq}
                    onClick={() => void handleCheckoutRfq()}
                    className="inline-flex items-center gap-1.5 mt-1 px-2.5 py-1 rounded bg-rose-700 text-white font-semibold hover:bg-rose-800 cursor-pointer disabled:opacity-50"
                  >
                    <RotateCcw className="w-3 h-3" />
                    Retry Failed Line{items.length === 1 ? '' : 's'}
                  </button>
                )}
              </div>
            </div>
          </div>
        )}

        {/* Body */}
        <div className="flex-1 overflow-y-auto px-5 py-4 space-y-4">
          {tab === 'cart' ? (
            items.length === 0 ? (
              <div className="flex flex-col items-center justify-center rounded-xl border border-dashed border-[#09090B]/20 py-14 px-6 text-center dark:border-[#F4F4F2]/20">
                <ShoppingCart className="h-9 w-9 text-zinc-400" />
                <p className="mt-3 text-sm font-semibold text-[#09090B] dark:text-[#F4F4F2]">
                  Your procurement cart is empty
                </p>
                <p className="mt-1 max-w-xs text-xs text-zinc-500 dark:text-[#A1A1AA]">
                  Add bearings, valves, seals, sensors, or spares from Find Spares or 3D Assemblies
                  to submit a consolidated multi-line RFQ.
                </p>
              </div>
            ) : (
              <>
                {items.map((item) => (
                  <div
                    key={item.id}
                    className="rounded-lg border border-[#09090B]/10 bg-white p-3.5 dark:border-[#F4F4F2]/12 dark:bg-[#111114]"
                  >
                    <div className="flex items-start justify-between gap-3">
                      <div className="min-w-0">
                        <p className="text-[11px] font-mono font-medium text-[#4D7307] dark:text-[#B8F34A]">
                          {item.partSku} · {item.manufacturer}
                        </p>
                        <h3 className="mt-0.5 text-sm font-semibold text-[#09090B] dark:text-[#F4F4F2] leading-snug">
                          {item.partName}
                        </h3>
                        {item.preferredSupplierName && (
                          <p className="mt-0.5 text-xs text-zinc-500 dark:text-[#A1A1AA]">
                            Preferred stockist:{' '}
                            <span className="font-medium text-zinc-700 dark:text-zinc-200">
                              {item.preferredSupplierName}
                            </span>
                          </p>
                        )}
                      </div>
                      <p className="shrink-0 text-right font-mono text-sm font-bold text-[#09090B] dark:text-[#F4F4F2] tabular-nums">
                        ₹{(item.referencePriceInr * item.quantity).toLocaleString('en-IN')}
                        <span className="block text-[11px] font-normal text-zinc-500">
                          ₹{item.referencePriceInr.toLocaleString('en-IN')}/{item.unit}
                        </span>
                      </p>
                    </div>

                    <div className="mt-3 flex flex-wrap items-center justify-between gap-2">
                      <div className="flex items-center gap-1.5">
                        <span className="text-xs text-zinc-500 dark:text-[#A1A1AA]">Qty:</span>
                        <div className="inline-flex items-center rounded-md border border-[#09090B]/15 dark:border-[#F4F4F2]/18">
                          <button
                            type="button"
                            onClick={() => updateItemQuantity(item.id, Math.max(1, item.quantity - 1))}
                            aria-label={`Decrease quantity for ${item.partName}`}
                            className="px-2 py-1 text-zinc-700 hover:bg-zinc-100 dark:text-zinc-300 dark:hover:bg-[#18181B] cursor-pointer"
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
                            className="w-14 border-x border-[#09090B]/15 bg-transparent py-1 text-center font-mono text-xs font-semibold text-[#09090B] tabular-nums focus:outline-none dark:border-[#F4F4F2]/18 dark:text-[#F4F4F2]"
                          />
                          <button
                            type="button"
                            onClick={() => updateItemQuantity(item.id, item.quantity + 1)}
                            aria-label={`Increase quantity for ${item.partName}`}
                            className="px-2 py-1 text-zinc-700 hover:bg-zinc-100 dark:text-zinc-300 dark:hover:bg-[#18181B] cursor-pointer"
                          >
                            <Plus className="h-3.5 w-3.5" />
                          </button>
                        </div>
                        <span className="font-mono text-[11px] text-zinc-500">MOQ {item.moq}</span>
                      </div>

                      <div className="flex items-center gap-2">
                        <button
                          type="button"
                          onClick={() => moveToSavedForLater(item.id)}
                          className="inline-flex items-center gap-1 rounded px-2 py-1 text-xs font-medium text-zinc-600 hover:bg-zinc-100 dark:text-zinc-300 dark:hover:bg-[#18181B] cursor-pointer"
                        >
                          <Bookmark className="h-3.5 w-3.5" />
                          Save
                        </button>
                        <button
                          type="button"
                          onClick={() => removeItem(item.id)}
                          aria-label={`Remove ${item.partName}`}
                          className="inline-flex items-center gap-1 rounded px-2 py-1 text-xs font-medium text-rose-600 hover:bg-rose-50 dark:text-rose-400 dark:hover:bg-rose-950/40 cursor-pointer"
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
                        className="w-full rounded-md border border-[#09090B]/12 bg-[#F4F4F2]/60 px-2.5 py-1.5 text-xs text-[#09090B] placeholder:text-zinc-400 focus:border-[#09090B] focus:bg-white focus:outline-none dark:border-[#F4F4F2]/15 dark:bg-[#09090B] dark:text-[#F4F4F2]"
                      />
                    </div>
                  </div>
                ))}

                {/* Delivery Destination & Urgency */}
                <div className="rounded-lg border border-[#09090B]/10 bg-[#F4F4F2] p-4 space-y-3 dark:border-[#F4F4F2]/12 dark:bg-[#111114]">
                  <div className="flex items-center gap-1.5 font-mono text-xs font-semibold text-[#09090B] dark:text-[#F4F4F2]">
                    <MapPin className="h-3.5 w-3.5 text-[#4D7307] dark:text-[#B8F34A]" />
                    Delivery Plant &amp; Priority
                  </div>
                  <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                    <div>
                      <label className="block text-[11px] font-medium text-zinc-600 dark:text-[#A1A1AA]">
                        Maharashtra District
                      </label>
                      <select
                        value={deliveryDistrict}
                        onChange={(e) => setDeliveryDistrict(e.target.value)}
                        className="mt-1 w-full rounded-md border border-[#09090B]/15 bg-white px-2.5 py-1.5 text-xs text-[#09090B] dark:border-[#F4F4F2]/15 dark:bg-[#09090B] dark:text-[#F4F4F2]"
                      >
                        {OFFICIAL_36_MAHARASHTRA_DISTRICTS.map((d) => (
                          <option key={d.districtId} value={d.districtName}>
                            {d.districtName}
                          </option>
                        ))}
                      </select>
                    </div>
                    <div>
                      <label className="block text-[11px] font-medium text-zinc-600 dark:text-[#A1A1AA]">
                        MIDC / Industrial Area
                      </label>
                      <input
                        type="text"
                        value={deliveryIndustrialArea}
                        onChange={(e) => setDeliveryIndustrialArea(e.target.value)}
                        placeholder="e.g. Plant MIDC / Industrial Estate"
                        className="mt-1 w-full rounded-md border border-[#09090B]/15 bg-white px-2.5 py-1.5 text-xs text-[#09090B] dark:border-[#F4F4F2]/15 dark:bg-[#09090B] dark:text-[#F4F4F2]"
                      />
                    </div>
                  </div>
                  <div>
                    <label className="block text-[11px] font-medium text-zinc-600 dark:text-[#A1A1AA] mb-1.5">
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
                          className={`rounded-md border px-2 py-1.5 text-xs font-semibold transition cursor-pointer ${
                            urgency === opt.id
                              ? opt.id === 'breakdown_critical'
                                ? 'border-rose-600 bg-rose-600 text-white'
                                : 'border-[#09090B] bg-[#09090B] text-[#B8F34A] dark:border-[#B8F34A] dark:bg-[#B8F34A] dark:text-[#09090B]'
                              : 'border-[#09090B]/15 bg-white text-zinc-700 hover:border-[#09090B] dark:border-[#F4F4F2]/15 dark:bg-[#09090B] dark:text-zinc-300'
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
            <div className="rounded-xl border border-dashed border-[#09090B]/20 py-12 px-6 text-center dark:border-[#F4F4F2]/20">
              <Bookmark className="mx-auto h-8 w-8 text-zinc-400" />
              <p className="mt-2 text-sm font-medium text-[#09090B] dark:text-[#F4F4F2]">
                No items saved for later
              </p>
            </div>
          ) : (
            <div className="space-y-3">
              {savedForLater.map((item) => (
                <div
                  key={item.id}
                  className="flex items-center justify-between gap-3 rounded-lg border border-[#09090B]/10 p-3 dark:border-[#F4F4F2]/12"
                >
                  <div className="min-w-0">
                    <p className="text-[11px] font-mono text-zinc-500">{item.partSku}</p>
                    <p className="truncate text-sm font-medium text-[#09090B] dark:text-[#F4F4F2]">
                      {item.partName}
                    </p>
                    <p className="text-xs text-zinc-500 tabular-nums">
                      Qty {item.quantity} · ₹{item.referencePriceInr.toLocaleString('en-IN')}/{item.unit}
                    </p>
                  </div>
                  <div className="flex shrink-0 items-center gap-2">
                    <button
                      type="button"
                      onClick={() => moveSavedToCart(item.id)}
                      className="rounded-md bg-[#09090B] px-2.5 py-1.5 text-xs font-semibold text-[#F4F4F2] hover:opacity-90 dark:bg-[#B8F34A] dark:text-[#09090B] cursor-pointer"
                    >
                      Move to Cart
                    </button>
                    <button
                      type="button"
                      onClick={() => removeSavedItem(item.id)}
                      aria-label={`Delete saved item ${item.partName}`}
                      className="p-1.5 text-zinc-400 hover:text-rose-600 cursor-pointer"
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
          <div className="border-t border-[#09090B]/10 bg-white px-5 py-4 dark:border-[#F4F4F2]/10 dark:bg-[#0D0D10]">
            <div className="flex items-center justify-between text-sm">
              <span className="text-zinc-600 dark:text-[#A1A1AA]">
                Reference Estimate (Excl. GST)
              </span>
              <span className="font-mono text-lg font-bold text-[#09090B] dark:text-[#F4F4F2] tabular-nums">
                ₹{estimatedSubtotalInr.toLocaleString('en-IN')}
              </span>
            </div>
            <p className="mt-1 text-[11px] text-zinc-500 dark:text-[#A1A1AA]">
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
                  className="mt-2.5 w-full rounded-md bg-[#09090B] px-4 py-2 text-xs font-semibold text-[#F4F4F2] hover:opacity-90 dark:bg-[#B8F34A] dark:text-[#09090B] cursor-pointer"
                >
                  Sign In or Activate Demo Mode
                </button>
              </div>
            ) : (
              <button
                type="button"
                disabled={submittingCartRfq}
                onClick={() => void handleCheckoutRfq()}
                className="mt-3 inline-flex w-full items-center justify-center gap-2 rounded-md bg-[#09090B] dark:bg-[#B8F34A] px-4 py-2.5 text-sm font-semibold text-[#F4F4F2] dark:text-[#09090B] transition hover:opacity-90 disabled:opacity-60 cursor-pointer"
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
