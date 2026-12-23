import React, { useEffect, useState } from 'react';
import { CheckCircle2, Clock, Zap } from 'lucide-react';
import { computeRfqSlaCountdown } from '../lib/rfqSla';
import type { RfqRecord } from '../types/indiq';

const SESSION_MOUNT_MS = Date.now();

export function useSlaClockTick(intervalMs = 1000): number {
  const [nowMs, setNowMs] = useState(() => Date.now());
  useEffect(() => {
    const id = window.setInterval(() => setNowMs(Date.now()), intervalMs);
    return () => window.clearInterval(id);
  }, [intervalMs]);
  return nowMs;
}

interface RfqSlaCountdownBadgeProps {
  rfq: Pick<RfqRecord, 'id' | 'urgency' | 'createdAt' | 'status' | 'isDemo'>;
  nowMs?: number;
  compact?: boolean;
}

export const RfqSlaCountdownBadge: React.FC<RfqSlaCountdownBadgeProps> = ({
  rfq,
  nowMs,
  compact = false,
}) => {
  const localNow = useSlaClockTick(1000);
  const currentMs = nowMs ?? localNow;
  const sla = computeRfqSlaCountdown(rfq, currentMs, SESSION_MOUNT_MS);

  if (sla.isAlreadyQuoted) {
    return (
      <span
        className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md border border-emerald-500/30 bg-emerald-500/10 text-emerald-800 dark:text-[#B8F34A] text-[11px] font-mono font-semibold whitespace-nowrap shrink-0"
        title="Supplier quotation submitted against SLA target"
      >
        <CheckCircle2 className="w-3.5 h-3.5 shrink-0" />
        <span>Quoted · SLA Met</span>
      </span>
    );
  }

  if (sla.isBreached) {
    return (
      <span
        className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md border border-rose-500/35 bg-rose-500/10 text-rose-700 dark:text-rose-300 text-[11px] font-mono font-semibold tabular-nums whitespace-nowrap shrink-0"
        title="Target SLA window elapsed — immediate quotation still accepted"
      >
        <Clock className="w-3.5 h-3.5 shrink-0" />
        <span>00:00:00 · SLA Elapsed</span>
      </span>
    );
  }

  const tierTone =
    sla.tier === 'breakdown_critical' || sla.isCriticalFinalWindow
      ? 'border-rose-500/35 bg-rose-500/10 text-rose-700 dark:text-rose-300'
      : sla.tier === 'urgent_24h'
        ? 'border-amber-500/35 bg-amber-500/10 text-amber-800 dark:text-amber-300'
        : 'border-zinc-200 dark:border-zinc-700 bg-zinc-50 dark:bg-[#09090B] text-zinc-700 dark:text-zinc-300';

  const bonusTooltip = sla.bonusActive
    ? ` · Quote & dispatch within ${sla.formattedBonusRemaining} to unlock +${sla.bonusPct}% expedited dispatch bonus (up to ₹${sla.bonusCapInr.toLocaleString('en-IN')})`
    : '';

  return (
    <span
      className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md border text-[11px] font-mono font-semibold tabular-nums whitespace-nowrap shrink-0 ${tierTone}`}
      title={`${sla.usesDemoSessionWindow ? 'Live Demo SLA Countdown' : `SLA target from ${new Date(rfq.createdAt).toLocaleString('en-IN')}`}${bonusTooltip}`}
    >
      {sla.tier === 'breakdown_critical' ? (
        <Zap className="w-3.5 h-3.5 shrink-0" />
      ) : (
        <Clock className="w-3.5 h-3.5 shrink-0" />
      )}
      <span>SLA {sla.formattedRemaining}</span>
      {sla.bonusActive && (
        <>
          <span aria-hidden="true" className="opacity-45">
            ·
          </span>
          <span className="text-[#3A6806] dark:text-[#B8F34A]">
            {compact
              ? `+${sla.bonusPct}% Bonus`
              : `+${sla.bonusPct}% Expedited Bonus (${sla.formattedBonusRemaining})`}
          </span>
        </>
      )}
    </span>
  );
};
