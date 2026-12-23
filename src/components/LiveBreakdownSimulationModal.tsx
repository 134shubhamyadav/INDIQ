import React, { useState } from 'react';
import {
  ArrowRight,
  Box,
  CheckCircle2,
  Clock,
  FileText,
  Mic,
  ShieldCheck,
  Sparkles,
  X,
} from 'lucide-react';

interface LiveBreakdownSimulationModalProps {
  open: boolean;
  onClose: () => void;
  onLaunchLineDown: () => void;
  onOpenExplorer3D: () => void;
  onOpenMachineQr: () => void;
}

const SIMULATION_STEPS = [
  {
    step: '01 · 02:14 AM',
    title: 'Shop-Floor QR Scan + Hinglish Voice Breakdown Note',
    badge: 'Shop-Floor Input',
    icon: Mic,
    summary:
      'Technician scans QR tag AHP-DV200-U2-04 on Boiler Ash Valve #4 and speaks: "200mm dome valve ka operating shaft aur 2 inch peetal guide toot gaya".',
    metrics: [
      'Nominal Size: DN200',
      'Spares Detected: Operating Shaft + 2" Bronze Guide',
      'Urgency: Breakdown Critical (₹48,000/hr loss)',
    ],
  },
  {
    step: '02 · 02:15 AM',
    title: '3D/2D Fitment Verification & Hard Compatibility Gate',
    badge: 'Zero Unsafe Substitutes',
    icon: Box,
    summary:
      'Hard engineering gate verifies shaft length 420 mm, keyway 12 mm, PB1 bronze guide OD/bore, and surfaces verified OEM cross-brand links (Clyde Bergemann ↔ Macawber).',
    metrics: [
      'Tolerance Check: ±0.02 mm ISO fitment gate',
      '2D CAD + 3D Cutaway: Interactive shaft, body & bonnet',
      'Cross-Brand Notice: Minor mod warning on 14mm keyway',
    ],
  },
  {
    step: '03 · 02:17 AM',
    title: 'Multi-Supplier Freshness Rank & Dead-Stock Liquidity Match',
    badge: '45-Min MIDC Pickup',
    icon: ShieldCheck,
    summary:
      'INDIQ ranks nearby Chakan & Bhosari MIDC stockists confirmed live today alongside a neighboring plant offering sealed dead-stock surplus at 32% savings.',
    metrics: [
      'Pickup ETA: ~35 mins vs 18h courier wait',
      'Stock Lock: 12h Ex-Works MIDC hold',
      'Estimated Downtime Avoided: ₹8,40,000+',
    ],
  },
  {
    step: '04 · 02:19 AM',
    title: 'Formal GST Purchase Order, Budget Guardrail & Gate QC',
    badge: 'ERP & Compliance Ready',
    icon: FileText,
    summary:
      'Auto-generates HSN 84818090 GST PO (CGST 9% + SGST 9%), routes above-cap spend to Plant Head sign-off, exports Tally/SAP CSV, and locks payment until Micrometer Gate QC passes.',
    metrics: [
      'HSN 84818090 · CGST + SGST 18%',
      'Budget Guardrail: Plant Head sign-off logged',
      'Tally / SAP XML-CSV + Micrometer Fitment QC',
    ],
  },
];

export const LiveBreakdownSimulationModal: React.FC<LiveBreakdownSimulationModalProps> = ({
  open,
  onClose,
  onLaunchLineDown,
  onOpenExplorer3D,
  onOpenMachineQr,
}) => {
  const [activeIdx, setActiveIdx] = useState(0);

  if (!open) return null;

  const current = SIMULATION_STEPS[activeIdx];
  const Icon = current.icon;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="INDIQ Live Breakdown Simulation"
      className="fixed inset-0 z-50 bg-zinc-950/70 backdrop-blur-xs flex items-center justify-center p-4"
    >
      <div className="bg-white dark:bg-[#111317] border border-zinc-200 dark:border-zinc-800 rounded-2xl max-w-3xl w-full p-6 sm:p-7 space-y-5 shadow-2xl">
        <div className="flex items-start justify-between gap-4">
          <div className="space-y-1">
            <div className="inline-flex items-center gap-1.5 font-mono text-xs font-semibold uppercase tracking-wider text-sky-700 dark:text-[#B8F34A]">
              <Sparkles className="w-3.5 h-3.5" />
              <span>INDIQ Read-Only Case Audit · 60-Second End-to-End Walkthrough</span>
            </div>
            <h2 className="font-display text-xl font-bold text-[#09090B] dark:text-[#F4F4F2]">
              Unit-2 Ash Handling Dome Valve #4 — Breakdown to GST Dispatch
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close simulation modal"
            className="p-1 text-zinc-400 hover:text-zinc-700 dark:hover:text-zinc-200 cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Step selector pills */}
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
          {SIMULATION_STEPS.map((st, idx) => (
            <button
              key={st.step}
              type="button"
              onClick={() => setActiveIdx(idx)}
              className={`p-2.5 rounded-xl border text-left transition-colors cursor-pointer ${
                activeIdx === idx
                  ? 'border-[#09090B] bg-[#09090B] text-white dark:border-[#B8F34A] dark:bg-[#B8F34A] dark:text-[#09090B]'
                  : 'border-zinc-200 bg-zinc-50 text-zinc-700 hover:border-zinc-400 dark:border-zinc-800 dark:bg-[#09090B] dark:text-zinc-300'
              }`}
            >
              <div className="font-mono text-[10px] opacity-80">{st.step}</div>
              <div className="text-xs font-bold truncate mt-0.5">{st.badge}</div>
            </button>
          ))}
        </div>

        {/* Active Step Detail */}
        <div className="rounded-xl border border-zinc-200 bg-zinc-50 p-5 dark:border-zinc-800 dark:bg-[#09090B] space-y-4">
          <div className="flex items-start gap-3">
            <div className="p-2.5 rounded-lg bg-white dark:bg-[#111317] border border-zinc-200 dark:border-zinc-800 shrink-0">
              <Icon className="w-5 h-5 text-sky-700 dark:text-[#B8F34A]" />
            </div>
            <div className="space-y-1">
              <div className="font-mono text-[11px] text-zinc-500 flex items-center gap-1.5">
                <Clock className="w-3 h-3" /> {current.step}
              </div>
              <h3 className="font-display text-base font-bold text-[#09090B] dark:text-[#F4F4F2]">
                {current.title}
              </h3>
              <p className="text-xs sm:text-sm text-zinc-600 dark:text-zinc-300 leading-relaxed">
                {current.summary}
              </p>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5 pt-2 border-t border-zinc-200 dark:border-zinc-800">
            {current.metrics.map((m) => (
              <div
                key={m}
                className="flex items-center gap-1.5 rounded-lg bg-white dark:bg-[#111317] border border-zinc-200 dark:border-zinc-800 px-3 py-2 text-[11px] font-mono text-zinc-700 dark:text-zinc-200"
              >
                <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600 dark:text-[#B8F34A] shrink-0" />
                <span>{m}</span>
              </div>
            ))}
          </div>
        </div>

        {/* Interactive Jumps */}
        <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => {
                onClose();
                onLaunchLineDown();
              }}
              className="inline-flex items-center gap-1.5 rounded-lg bg-[#09090B] px-3.5 py-2 text-xs font-semibold text-[#F4F4F2] dark:bg-[#B8F34A] dark:text-[#09090B] cursor-pointer"
            >
              <span>Try Live in LineDown</span>
              <ArrowRight className="w-3.5 h-3.5" />
            </button>
            <button
              type="button"
              onClick={() => {
                onClose();
                onOpenExplorer3D();
              }}
              className="rounded-lg border border-zinc-200 px-3 py-2 text-xs font-semibold hover:border-sky-600 dark:border-zinc-700 cursor-pointer"
            >
              Open 3D / 2D Split
            </button>
            <button
              type="button"
              onClick={() => {
                onClose();
                onOpenMachineQr();
              }}
              className="rounded-lg border border-zinc-200 px-3 py-2 text-xs font-semibold hover:border-sky-600 dark:border-zinc-700 cursor-pointer"
            >
              Inspect QR Asset Tag
            </button>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              disabled={activeIdx === 0}
              onClick={() => setActiveIdx((i) => Math.max(0, i - 1))}
              className="rounded-lg border border-zinc-200 px-3 py-1.5 text-xs font-semibold disabled:opacity-40 dark:border-zinc-700 cursor-pointer"
            >
              Prev
            </button>
            <button
              type="button"
              onClick={() =>
                activeIdx < SIMULATION_STEPS.length - 1
                  ? setActiveIdx((i) => i + 1)
                  : onClose()
              }
              className="rounded-lg border border-zinc-200 px-3 py-1.5 text-xs font-semibold hover:border-zinc-400 dark:border-zinc-700 cursor-pointer"
            >
              {activeIdx < SIMULATION_STEPS.length - 1 ? 'Next Step' : 'Done'}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
