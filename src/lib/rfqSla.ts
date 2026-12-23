import type { RfqRecord } from '../types/indiq';

export interface RfqSlaConfig {
  slaMinutes: number;
  bonusWindowMinutes: number;
  bonusLabel: string;
  bonusPct: number;
  bonusCapInr: number;
}

export interface RfqSlaSnapshot {
  tier: 'breakdown_critical' | 'urgent_24h' | 'standard';
  remainingMs: number;
  bonusRemainingMs: number;
  formattedRemaining: string;
  formattedBonusRemaining: string;
  isBreached: boolean;
  isCriticalFinalWindow: boolean;
  bonusActive: boolean;
  bonusLabel: string | null;
  bonusPct: number;
  bonusCapInr: number;
  isAlreadyQuoted: boolean;
  usesDemoSessionWindow: boolean;
}

export function getRfqSlaConfig(urgency: RfqRecord['urgency']): RfqSlaConfig {
  switch (urgency) {
    case 'breakdown_critical':
      return {
        slaMinutes: 120, // 2-hour breakdown SLA
        bonusWindowMinutes: 45, // 45-minute expedited dispatch bonus window
        bonusLabel: '+5% Expedited Dispatch Bonus',
        bonusPct: 5,
        bonusCapInr: 2500,
      };
    case 'urgent_24h':
      return {
        slaMinutes: 360, // 6-hour urgent response SLA
        bonusWindowMinutes: 120, // 2-hour expedited dispatch bonus window
        bonusLabel: '+3% Express Dispatch Bonus',
        bonusPct: 3,
        bonusCapInr: 1500,
      };
    default:
      return {
        slaMinutes: 1440, // 24-hour standard SLA
        bonusWindowMinutes: 0,
        bonusLabel: '',
        bonusPct: 0,
        bonusCapInr: 0,
      };
  }
}

export function formatCountdownDuration(ms: number): string {
  const clamped = Math.max(0, Math.floor(ms / 1000));
  const hrs = Math.floor(clamped / 3600);
  const mins = Math.floor((clamped % 3600) / 60);
  const secs = clamped % 60;
  return `${String(hrs).padStart(2, '0')}:${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
}

/**
 * Computes live SLA remaining time and expedited dispatch bonus eligibility for an incoming RFQ.
 * Real and newly submitted RFQs strictly track `rfq.createdAt`.
 * Historical static seed demo RFQs (`isDemo && elapsed > slaMinutes`) use a deterministic
 * session-anchored countdown so evaluators can inspect live SLA & bonus ticks immediately.
 */
export function computeRfqSlaCountdown(
  rfq: Pick<RfqRecord, 'id' | 'urgency' | 'createdAt' | 'status' | 'isDemo'>,
  nowMs: number,
  sessionStartMs?: number
): RfqSlaSnapshot {
  const cfg = getRfqSlaConfig(rfq.urgency);
  const totalSlaMs = cfg.slaMinutes * 60_000;
  const bonusTotalMs = cfg.bonusWindowMinutes * 60_000;
  const parsedCreatedMs = Date.parse(rfq.createdAt);
  const rawCreatedMs = Number.isFinite(parsedCreatedMs) ? parsedCreatedMs : nowMs;
  const rawElapsedMs = Math.max(0, nowMs - rawCreatedMs);

  let effectiveCreatedMs = rawCreatedMs;
  let usesDemoSessionWindow = false;

  // Historical static demo seed dates get a deterministic active demo SLA window anchored to session start
  if (rfq.isDemo && rawElapsedMs > totalSlaMs && typeof sessionStartMs === 'number') {
    usesDemoSessionWindow = true;
    const hashOffsetMin =
      rfq.urgency === 'breakdown_critical'
        ? 18
        : rfq.urgency === 'urgent_24h'
          ? 52
          : 180;
    effectiveCreatedMs = sessionStartMs - hashOffsetMin * 60_000;
  }

  const elapsedMs = Math.max(0, nowMs - effectiveCreatedMs);
  const remainingMs = Math.max(0, totalSlaMs - elapsedMs);
  const bonusRemainingMs = bonusTotalMs > 0 ? Math.max(0, bonusTotalMs - elapsedMs) : 0;
  const isAlreadyQuoted =
    rfq.status === 'quoted' || rfq.status === 'accepted' || rfq.status === 'fulfilled';
  const isBreached = !isAlreadyQuoted && remainingMs === 0;
  const isCriticalFinalWindow = !isAlreadyQuoted && remainingMs > 0 && remainingMs <= 30 * 60_000;
  const bonusActive = !isAlreadyQuoted && bonusRemainingMs > 0 && cfg.bonusPct > 0;

  return {
    tier: rfq.urgency,
    remainingMs,
    bonusRemainingMs,
    formattedRemaining: formatCountdownDuration(remainingMs),
    formattedBonusRemaining: formatCountdownDuration(bonusRemainingMs),
    isBreached,
    isCriticalFinalWindow,
    bonusActive,
    bonusLabel: cfg.bonusPct > 0 ? cfg.bonusLabel : null,
    bonusPct: cfg.bonusPct,
    bonusCapInr: cfg.bonusCapInr,
    isAlreadyQuoted,
    usesDemoSessionWindow,
  };
}
