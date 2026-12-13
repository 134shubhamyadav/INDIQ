import { useState } from 'react';
import {
  CheckCircle2,
  Clock,
  Copy,
  ExternalLink,
  Factory,
  KeyRound,
  Loader2,
  MapPin,
  ShieldCheck,
  Truck,
  Wrench,
  X,
  Zap,
} from 'lucide-react';
import { useIndiq } from '../context/IndiqContext';
import type {
  CatalogPart,
  ExpressHoldRecord,
  ExpressHoldStatus,
  NearbySupplierOffer,
} from '../types/indiq';

interface ExpressHoldModalProps {
  part: CatalogPart;
  offer: NearbySupplierOffer;
  defaultHourlyDowntimeInr?: number;
  onClose: () => void;
  onHoldCreated?: (hold: ExpressHoldRecord) => void;
}

const STEP_SEQUENCE: Array<{ key: ExpressHoldStatus; label: string }> = [
  { key: 'requested', label: 'Hold Requested' },
  { key: 'confirmed_held', label: 'Stock Set Aside' },
  { key: 'runner_dispatched', label: 'Runner En Route' },
  { key: 'picked_up_line_restored', label: 'Line Restored' },
];

export function ExpressHoldModal({
  part,
  offer,
  defaultHourlyDowntimeInr = 15000,
  onClose,
  onHoldCreated,
}: ExpressHoldModalProps) {
  const { profile, notify } = useIndiq();

  const [quantity, setQuantity] = useState(Math.min(Math.max(1, offer.moq), Math.max(1, offer.quantity)));
  const [hourlyDowntimeCostInr, setHourlyDowntimeCostInr] = useState(defaultHourlyDowntimeInr);
  const [baselineCourierHours, setBaselineCourierHours] = useState<number>(18);
  const [pickupMode, setPickupMode] = useState<'self_pickup_runner' | 'local_tempo_porter'>('self_pickup_runner');
  const [requesterOrg, setRequesterOrg] = useState(
    profile?.organizationName ||
      (offer.district === 'Pune'
        ? 'Bhosari Sector-7 Auto Ancillary Unit'
        : 'MIHAN Precision Component Unit, Nagpur')
  );
  const [requesterContact, setRequesterContact] = useState(profile?.phone || 'Plant Maintenance Desk');
  const [machineLineNote, setMachineLineNote] = useState(
    `Line stopped — urgent replacement needed for ${part.sku}`
  );

  const [submitting, setSubmitting] = useState(false);
  const [updatingStatus, setUpdatingStatus] = useState(false);
  const [activeHold, setActiveHold] = useState<ExpressHoldRecord | null>(null);
  const [otpInput, setOtpInput] = useState('');
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const baseEta = pickupMode === 'self_pickup_runner' ? 30 : 48;
  const distMins = offer.distanceKm !== null ? Math.round(offer.distanceKm * 2.8) : 12;
  const previewEtaMinutes = Math.min(180, Math.max(15, baseEta + distMins));
  const savedHours = Math.max(1, baselineCourierHours - previewEtaMinutes / 60);
  const previewSavingsInr = Math.round(hourlyDowntimeCostInr * savedHours);
  const partsTotalInr = Math.round(offer.unitPriceInr * quantity);

  const handleCreateHold = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitting(true);
    setErrorMsg(null);
    try {
      const res = await fetch('/api/express-holds', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          partId: part.id,
          partSku: part.sku,
          partName: part.name,
          quantity,
          unitPriceInr: offer.unitPriceInr,
          supplierId: offer.supplierId,
          supplierName: offer.supplierName,
          supplierType: offer.supplierType,
          supplierArea: offer.industrialAreaName,
          supplierDistrict: offer.district,
          distanceKm: offer.distanceKm,
          requesterOrg: requesterOrg.trim(),
          requesterContact: requesterContact.trim(),
          machineLineNote: machineLineNote.trim(),
          pickupMode,
          hourlyDowntimeCostInr,
          baselineCourierHours,
        }),
      });
      const payload = (await res.json()) as { hold?: ExpressHoldRecord; error?: string };
      if (!res.ok || !payload.hold) {
        setErrorMsg(payload.error || 'Could not create Express Hold.');
        return;
      }
      setActiveHold(payload.hold);
      setOtpInput(payload.hold.pickupOtp);
      onHoldCreated?.(payload.hold);
      notify(`2-hour Express Hold ${payload.hold.holdCode} active — OTP ${payload.hold.pickupOtp}`, 'success');
    } catch {
      setErrorMsg('Network error creating Express Hold.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleAdvanceStatus = async (nextStatus: ExpressHoldStatus) => {
    if (!activeHold) return;
    setUpdatingStatus(true);
    setErrorMsg(null);
    try {
      const res = await fetch(`/api/express-holds/${encodeURIComponent(activeHold.id)}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          status: nextStatus,
          pickupOtp: nextStatus === 'picked_up_line_restored' ? otpInput : undefined,
        }),
      });
      const payload = (await res.json()) as { hold?: ExpressHoldRecord; error?: string };
      if (!res.ok || !payload.hold) {
        setErrorMsg(payload.error || 'Failed to update hold status.');
        return;
      }
      setActiveHold(payload.hold);
      onHoldCreated?.(payload.hold);
      notify(`Express Hold ${payload.hold.holdCode} updated: ${nextStatus.replace(/_/g, ' ')}.`, 'success');
    } catch {
      setErrorMsg('Network error updating hold status.');
    } finally {
      setUpdatingStatus(false);
    }
  };

  const buildWhatsappGatePassUrl = (hold: ExpressHoldRecord) => {
    const lines = [
      `INDIQ EXPRESS LINE-DOWN HOLD (${hold.holdCode})`,
      `Part: ${hold.partName} (${hold.partSku})`,
      `Qty: ${hold.quantity} · Price: Rs ${hold.totalPriceInr.toLocaleString('en-IN')}`,
      `Pickup From: ${hold.supplierName}, ${hold.supplierArea}`,
      `Requester: ${hold.requesterOrg}`,
      `Gate-Pass Pickup OTP: ${hold.pickupOtp} (Hold valid 2 hrs)`,
      `Mode: ${hold.pickupMode === 'self_pickup_runner' ? 'Factory Runner Pickup' : 'Local Tempo / Porter'} (~${hold.pickupEtaMinutes} min)`,
    ];
    return `https://wa.me/?text=${encodeURIComponent(lines.join('\n'))}`;
  };

  const currentStepIdx = activeHold
    ? STEP_SEQUENCE.findIndex((s) => s.key === activeHold.status)
    : -1;

  return (
    <div
      className="fixed inset-0 z-50 bg-black/70 backdrop-blur-[2px] flex items-center justify-center p-4 overflow-y-auto"
      role="dialog"
      aria-modal="true"
      aria-label="Express Line-Down Hold"
    >
      <div className="w-full max-w-2xl rounded-xl bg-white dark:bg-[#111317] border border-zinc-200 dark:border-zinc-800 overflow-hidden my-6">
        {/* Header */}
        <div className="px-6 py-4 border-b border-zinc-200 dark:border-zinc-800 flex items-start justify-between gap-4">
          <div>
            <div className="inline-flex items-center gap-1.5 font-mono text-[11px] uppercase tracking-[0.14em] text-zinc-500 dark:text-[#B8F34A]">
              <Zap className="w-3.5 h-3.5" />
              Express 2-Hour Stock Hold · Gate-Pass Pickup
            </div>
            <h2 className="font-display text-xl font-bold text-[#09090B] dark:text-[#F4F4F2] mt-0.5">
              {part.name}
            </h2>
            <p className="text-xs font-mono text-zinc-500 dark:text-zinc-400 mt-0.5">
              {part.sku} · {part.dimensionsSummary}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close modal"
            className="p-1.5 rounded-md text-zinc-400 hover:text-zinc-700 dark:hover:text-white cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Supplier Anchor Strip */}
        <div className="px-6 py-3 bg-[#F4F4F2]/70 dark:bg-[#09090B] border-b border-zinc-200 dark:border-zinc-800 flex flex-wrap items-center justify-between gap-3 text-xs">
          <div className="flex items-center gap-2 text-[#09090B] dark:text-[#F4F4F2] font-semibold">
            {offer.supplierType === 'repair_shop' ? (
              <Wrench className="w-4 h-4 text-emerald-600 dark:text-[#B8F34A] shrink-0" />
            ) : offer.supplierType === 'participating_factory' ? (
              <Factory className="w-4 h-4 text-amber-600 dark:text-amber-400 shrink-0" />
            ) : (
              <MapPin className="w-4 h-4 text-zinc-500 shrink-0" />
            )}
            <span>{offer.supplierName}</span>
          </div>
          <div className="font-mono text-zinc-600 dark:text-zinc-400 tabular-nums">
            {offer.industrialAreaName}, {offer.district}
            {offer.distanceKm !== null ? ` · ~${offer.distanceKm} km` : ''} · {offer.quantity} in stock
          </div>
        </div>

        {!activeHold ? (
          <form onSubmit={(e) => void handleCreateHold(e)} className="p-6 space-y-5">
            {/* Live Downtime Savings Preview Strip */}
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 p-4 rounded-lg bg-[#09090B] text-[#F4F4F2] border border-zinc-800">
              <div>
                <div className="text-[10px] font-mono uppercase tracking-wider text-zinc-400">
                  Local Pickup ETA
                </div>
                <div className="font-mono text-xl font-bold text-[#B8F34A] mt-0.5 tabular-nums">
                  ~{previewEtaMinutes} min
                </div>
                <div className="text-[11px] text-zinc-400">vs {baselineCourierHours}h standard courier</div>
              </div>
              <div>
                <div className="text-[10px] font-mono uppercase tracking-wider text-zinc-400">
                  Est. Downtime Saved
                </div>
                <div className="font-mono text-xl font-bold text-[#F4F4F2] mt-0.5 tabular-nums">
                  ₹{previewSavingsInr.toLocaleString('en-IN')}
                </div>
                <div className="text-[11px] text-zinc-400 tabular-nums">
                  {savedHours.toFixed(1)} hrs saved @ ₹{hourlyDowntimeCostInr.toLocaleString('en-IN')}/hr
                </div>
              </div>
              <div>
                <div className="text-[10px] font-mono uppercase tracking-wider text-zinc-400">
                  Part Payable at Gate
                </div>
                <div className="font-mono text-xl font-bold text-[#F4F4F2] mt-0.5 tabular-nums">
                  ₹{partsTotalInr.toLocaleString('en-IN')}
                </div>
                <div className="text-[11px] text-zinc-400 tabular-nums">
                  {quantity} × ₹{offer.unitPriceInr.toLocaleString('en-IN')}
                </div>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 text-xs">
              <div>
                <label className="block font-mono text-[10px] uppercase tracking-wider text-zinc-500 mb-1">
                  Qty Required (max {Math.max(1, offer.quantity)})
                </label>
                <input
                  type="number"
                  min={1}
                  max={Math.max(1, offer.quantity)}
                  value={quantity}
                  onChange={(e) =>
                    setQuantity(Math.min(Math.max(1, offer.quantity), Math.max(1, Number(e.target.value) || 1)))
                  }
                  className="w-full px-3 py-2 rounded-lg bg-[#F4F4F2]/60 dark:bg-[#09090B] border border-zinc-200 dark:border-zinc-800 font-mono tabular-nums text-[#09090B] dark:text-[#F4F4F2]"
                />
              </div>
              <div>
                <label className="block font-mono text-[10px] uppercase tracking-wider text-zinc-500 mb-1">
                  Line-Down Cost (₹ / hr)
                </label>
                <input
                  type="number"
                  min={500}
                  step={1000}
                  value={hourlyDowntimeCostInr}
                  onChange={(e) => setHourlyDowntimeCostInr(Math.max(500, Number(e.target.value) || 500))}
                  className="w-full px-3 py-2 rounded-lg bg-[#F4F4F2]/60 dark:bg-[#09090B] border border-zinc-200 dark:border-zinc-800 font-mono tabular-nums text-[#09090B] dark:text-[#F4F4F2]"
                />
              </div>
              <div>
                <label className="block font-mono text-[10px] uppercase tracking-wider text-zinc-500 mb-1">
                  Normal Courier Wait
                </label>
                <div className="grid grid-cols-4 rounded-lg border border-zinc-200 dark:border-zinc-800 overflow-hidden">
                  {[8, 18, 24, 48].map((hrs) => (
                    <button
                      key={hrs}
                      type="button"
                      onClick={() => setBaselineCourierHours(hrs)}
                      className={`py-2 font-mono text-[11px] font-semibold cursor-pointer ${
                        baselineCourierHours === hrs
                          ? 'bg-[#09090B] text-white dark:bg-[#B8F34A] dark:text-[#09090B]'
                          : 'bg-[#F4F4F2]/60 dark:bg-[#09090B] text-zinc-600 dark:text-zinc-400'
                      }`}
                    >
                      {hrs}h
                    </button>
                  ))}
                </div>
              </div>
            </div>

            {/* Pickup Mode Selector */}
            <div className="space-y-1.5 text-xs">
              <div className="font-mono text-[10px] uppercase tracking-wider text-zinc-500">
                Dispatch / Pickup Channel
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <button
                  type="button"
                  onClick={() => setPickupMode('self_pickup_runner')}
                  className={`p-3 rounded-lg border text-left transition-colors cursor-pointer ${
                    pickupMode === 'self_pickup_runner'
                      ? 'border-[#09090B] dark:border-[#B8F34A] bg-[#F4F4F2] dark:bg-[#09090B]'
                      : 'border-zinc-200 dark:border-zinc-800 hover:border-zinc-400'
                  }`}
                >
                  <div className="font-semibold text-[#09090B] dark:text-[#F4F4F2] flex items-center gap-1.5">
                    <Clock className="w-3.5 h-3.5" />
                    Plant Runner Self-Pickup
                  </div>
                  <div className="text-[11px] text-zinc-500 mt-0.5">
                    Send storekeeper on 2-wheeler with Gate-Pass OTP (~30–45 min)
                  </div>
                </button>
                <button
                  type="button"
                  onClick={() => setPickupMode('local_tempo_porter')}
                  className={`p-3 rounded-lg border text-left transition-colors cursor-pointer ${
                    pickupMode === 'local_tempo_porter'
                      ? 'border-[#09090B] dark:border-[#B8F34A] bg-[#F4F4F2] dark:bg-[#09090B]'
                      : 'border-zinc-200 dark:border-zinc-800 hover:border-zinc-400'
                  }`}
                >
                  <div className="font-semibold text-[#09090B] dark:text-[#F4F4F2] flex items-center gap-1.5">
                    <Truck className="w-3.5 h-3.5" />
                    Local Tempo / Porter Express
                  </div>
                  <div className="text-[11px] text-zinc-500 mt-0.5">
                    Heavy motor/valve dispatch via MIDC auto/tempo (~45–70 min)
                  </div>
                </button>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-xs">
              <div>
                <label className="block font-mono text-[10px] uppercase tracking-wider text-zinc-500 mb-1">
                  Requesting Factory / Maintenance Team
                </label>
                <input
                  type="text"
                  required
                  value={requesterOrg}
                  onChange={(e) => setRequesterOrg(e.target.value)}
                  className="w-full px-3 py-2 rounded-lg bg-[#F4F4F2]/60 dark:bg-[#09090B] border border-zinc-200 dark:border-zinc-800 text-[#09090B] dark:text-[#F4F4F2]"
                />
              </div>
              <div>
                <label className="block font-mono text-[10px] uppercase tracking-wider text-zinc-500 mb-1">
                  Maintenance Contact / Gate Desk
                </label>
                <input
                  type="text"
                  required
                  value={requesterContact}
                  onChange={(e) => setRequesterContact(e.target.value)}
                  className="w-full px-3 py-2 rounded-lg bg-[#F4F4F2]/60 dark:bg-[#09090B] border border-zinc-200 dark:border-zinc-800 text-[#09090B] dark:text-[#F4F4F2]"
                />
              </div>
            </div>

            <div className="text-xs">
              <label className="block font-mono text-[10px] uppercase tracking-wider text-zinc-500 mb-1">
                Stopped Machine / Technical Fitment Note
              </label>
              <input
                type="text"
                value={machineLineNote}
                onChange={(e) => setMachineLineNote(e.target.value)}
                className="w-full px-3 py-2 rounded-lg bg-[#F4F4F2]/60 dark:bg-[#09090B] border border-zinc-200 dark:border-zinc-800 text-[#09090B] dark:text-[#F4F4F2]"
              />
            </div>

            {errorMsg && (
              <div className="p-3 rounded-lg border border-red-500/40 bg-red-500/5 text-xs text-red-600 dark:text-red-400">
                {errorMsg}
              </div>
            )}

            <div className="flex items-center justify-end gap-3 pt-2 border-t border-zinc-200 dark:border-zinc-800">
              <button
                type="button"
                onClick={onClose}
                className="px-4 py-2 rounded-lg border border-zinc-200 dark:border-zinc-700 text-xs font-semibold text-zinc-600 dark:text-zinc-300 cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={submitting}
                className="inline-flex items-center gap-2 px-5 py-2.5 rounded-lg bg-[#B8F34A] text-[#09090B] text-xs font-bold hover:brightness-95 transition cursor-pointer disabled:opacity-60"
              >
                {submitting ? <Loader2 className="w-4 h-4 animate-spin" /> : <Zap className="w-4 h-4" />}
                Lock 2-Hour Hold &amp; Generate Gate-Pass OTP
              </button>
            </div>
          </form>
        ) : (
          /* Live Gate-Pass & 4-Step Fulfillment Tracker */
          <div className="p-6 space-y-5">
            <div className="p-5 rounded-xl bg-[#09090B] text-[#F4F4F2] border border-zinc-800 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
              <div className="space-y-1">
                <div className="font-mono text-[11px] uppercase tracking-wider text-zinc-400">
                  Active Gate-Pass Pickup OTP · {activeHold.holdCode}
                </div>
                <div className="font-mono text-3xl font-bold tracking-widest text-[#B8F34A] flex items-center gap-2.5">
                  <KeyRound className="w-6 h-6" />
                  {activeHold.pickupOtp}
                </div>
                <div className="text-xs text-zinc-400 tabular-nums">
                  {activeHold.quantity} qty · ₹{activeHold.totalPriceInr.toLocaleString('en-IN')} · ETA ~
                  {activeHold.pickupEtaMinutes} min · Est. ₹
                  {activeHold.estimatedDowntimeSavedInr.toLocaleString('en-IN')} downtime avoided
                </div>
              </div>

              <div className="flex flex-col gap-2 shrink-0">
                <a
                  href={buildWhatsappGatePassUrl(activeHold)}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center justify-center gap-1.5 px-3.5 py-2 rounded-lg bg-[#B8F34A] text-[#09090B] text-xs font-bold hover:brightness-95"
                >
                  <ExternalLink className="w-3.5 h-3.5" />
                  Share Gate-Pass on WhatsApp
                </a>
                <button
                  type="button"
                  onClick={() => {
                    void navigator.clipboard?.writeText(
                      `${activeHold.holdCode} | OTP: ${activeHold.pickupOtp} | ${activeHold.partSku} (${activeHold.quantity} qty) @ ${activeHold.supplierName}`
                    );
                    notify('Gate-Pass OTP copied to clipboard.', 'info');
                  }}
                  className="inline-flex items-center justify-center gap-1.5 px-3.5 py-2 rounded-lg border border-zinc-700 text-xs font-medium text-zinc-200 hover:bg-zinc-900 cursor-pointer"
                >
                  <Copy className="w-3.5 h-3.5" />
                  Copy Gate-Pass
                </button>
              </div>
            </div>

            {/* 4-Step Live Status Bar */}
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
              {STEP_SEQUENCE.map((step, idx) => {
                const reached = currentStepIdx >= idx;
                return (
                  <div
                    key={step.key}
                    className={`p-3 rounded-lg border text-xs ${
                      reached
                        ? 'border-[#09090B] dark:border-[#B8F34A] bg-[#F4F4F2] dark:bg-[#09090B] text-[#09090B] dark:text-[#F4F4F2]'
                        : 'border-zinc-200 dark:border-zinc-800 text-zinc-400'
                    }`}
                  >
                    <div className="font-mono text-[10px] uppercase tracking-wider opacity-70">
                      Step {idx + 1}
                    </div>
                    <div className="font-semibold mt-0.5 flex items-center gap-1.5">
                      {reached && <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600 dark:text-[#B8F34A] shrink-0" />}
                      <span>{step.label}</span>
                    </div>
                  </div>
                );
              })}
            </div>

            {/* Interactive Simulation Controls for Storekeeper / Runner */}
            {activeHold.status !== 'picked_up_line_restored' ? (
              <div className="p-4 rounded-lg border border-zinc-200 dark:border-zinc-800 bg-[#F4F4F2]/50 dark:bg-[#09090B]/60 space-y-3 text-xs">
                <div className="font-semibold text-[#09090B] dark:text-[#F4F4F2] flex items-center gap-1.5">
                  <ShieldCheck className="w-4 h-4 text-emerald-600 dark:text-[#B8F34A]" />
                  Live Pickup Handshake (Holder &amp; Runner Confirmation)
                </div>

                {activeHold.status === 'requested' && (
                  <button
                    type="button"
                    disabled={updatingStatus}
                    onClick={() => void handleAdvanceStatus('confirmed_held')}
                    className="px-4 py-2 rounded-lg bg-[#09090B] dark:bg-[#B8F34A] text-[#F4F4F2] dark:text-[#09090B] font-semibold cursor-pointer disabled:opacity-60"
                  >
                    1. Holder Confirms Stock Set Aside at Counter →
                  </button>
                )}

                {activeHold.status === 'confirmed_held' && (
                  <button
                    type="button"
                    disabled={updatingStatus}
                    onClick={() => void handleAdvanceStatus('runner_dispatched')}
                    className="px-4 py-2 rounded-lg bg-[#09090B] dark:bg-[#B8F34A] text-[#F4F4F2] dark:text-[#09090B] font-semibold cursor-pointer disabled:opacity-60"
                  >
                    2. Dispatch Plant Runner / Tempo Now →
                  </button>
                )}

                {activeHold.status === 'runner_dispatched' && (
                  <div className="flex flex-wrap items-center gap-2">
                    <input
                      type="text"
                      value={otpInput}
                      onChange={(e) => setOtpInput(e.target.value)}
                      placeholder="Enter Pickup OTP"
                      className="px-3 py-2 rounded-lg bg-white dark:bg-[#111317] border border-zinc-300 dark:border-zinc-700 font-mono text-xs text-[#09090B] dark:text-[#F4F4F2]"
                    />
                    <button
                      type="button"
                      disabled={updatingStatus}
                      onClick={() => void handleAdvanceStatus('picked_up_line_restored')}
                      className="px-4 py-2 rounded-lg bg-[#B8F34A] text-[#09090B] font-bold cursor-pointer disabled:opacity-60"
                    >
                      3. Verify OTP &amp; Mark Line Restored
                    </button>
                  </div>
                )}
              </div>
            ) : (
              <div className="p-4 rounded-lg border border-emerald-500/40 bg-emerald-500/10 text-xs text-emerald-800 dark:text-[#B8F34A] flex items-center gap-2 font-semibold">
                <CheckCircle2 className="w-4 h-4 shrink-0" />
                Gate-Pass OTP verified. Part handed over and production line recovery logged!
              </div>
            )}

            {errorMsg && (
              <div className="p-3 rounded-lg border border-red-500/40 bg-red-500/5 text-xs text-red-600 dark:text-red-400">
                {errorMsg}
              </div>
            )}

            <div className="flex justify-end pt-2 border-t border-zinc-200 dark:border-zinc-800">
              <button
                type="button"
                onClick={onClose}
                className="px-4 py-2 rounded-lg bg-[#09090B] dark:bg-zinc-800 text-white text-xs font-semibold cursor-pointer"
              >
                Done
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
