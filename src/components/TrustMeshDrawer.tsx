import { AlertCircle, CheckCircle2, Database, HelpCircle, Info, ShieldCheck, X } from 'lucide-react';
import type { TrustMeshEvidenceField, TrustMeshProfile } from '../types/network';

interface TrustMeshDrawerProps {
  profile: TrustMeshProfile | null;
  onClose: () => void;
}

function EvidenceGroup({
  title,
  subtitle,
  items,
  tone,
}: {
  title: string;
  subtitle: string;
  items: TrustMeshEvidenceField[];
  tone: 'emerald' | 'sky' | 'zinc' | 'amber' | 'rose';
}) {
  const borderClass =
    tone === 'emerald'
      ? 'border-emerald-500/35 bg-emerald-500/[0.04]'
      : tone === 'sky'
      ? 'border-sky-500/30 bg-sky-500/[0.04]'
      : tone === 'amber'
      ? 'border-amber-500/35 bg-amber-500/[0.04]'
      : tone === 'rose'
      ? 'border-zinc-400/35 bg-zinc-500/[0.04]'
      : 'border-[#09090B]/12 dark:border-[#F4F4F2]/12';

  const Icon =
    tone === 'emerald'
      ? ShieldCheck
      : tone === 'sky'
      ? Info
      : tone === 'amber'
      ? AlertCircle
      : tone === 'rose'
      ? HelpCircle
      : Database;

  return (
    <section className={`rounded-md border p-4 space-y-3 ${borderClass}`}>
      <div className="flex items-start justify-between gap-2">
        <div>
          <h3 className="text-xs font-mono uppercase tracking-wider font-semibold text-[#09090B] dark:text-[#F4F4F2] flex items-center gap-1.5">
            <Icon className="w-3.5 h-3.5 shrink-0" />
            <span>{title}</span>
          </h3>
          <p className="text-[11px] text-zinc-500 dark:text-[#A1A1AA] mt-0.5">{subtitle}</p>
        </div>
        <span className="font-mono text-[11px] tabular-nums text-zinc-500 dark:text-[#A1A1AA]">
          {items.length}
        </span>
      </div>

      {items.length === 0 ? (
        <p className="text-xs text-zinc-500 dark:text-[#A1A1AA]">No records in this evidence bucket.</p>
      ) : (
        <div className="space-y-2.5">
          {items.map((field) => (
            <div
              key={field.key}
              className="rounded border border-[#09090B]/10 dark:border-[#F4F4F2]/10 bg-white/80 dark:bg-[#111114]/90 px-3 py-2"
            >
              <div className="flex flex-wrap items-baseline justify-between gap-2">
                <span className="text-xs font-semibold text-[#09090B] dark:text-[#F4F4F2]">
                  {field.label}
                </span>
                {field.observedAt && (
                  <span className="font-mono text-[10px] text-zinc-500 dark:text-[#A1A1AA] tabular-nums">
                    {field.observedAt.slice(0, 10)}
                  </span>
                )}
              </div>
              <p className="text-xs text-zinc-700 dark:text-zinc-200 mt-1 break-words">{field.value}</p>
              <p className="text-[11px] text-zinc-500 dark:text-[#A1A1AA] mt-1">{field.sourceNote}</p>
            </div>
          ))}
        </div>
      )}
    </section>
  );
}

export function TrustMeshDrawer({ profile, onClose }: TrustMeshDrawerProps) {
  if (!profile) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-[#09090B]/60 p-4"
      onClick={onClose}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-label={`TRUSTMESH Evidence Profile for ${profile.entityName}`}
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-3xl max-h-[88vh] flex flex-col rounded-md bg-[#F4F4F2] dark:bg-[#0D0D10] border border-[#09090B]/20 dark:border-[#F4F4F2]/20 shadow-2xl overflow-hidden"
      >
        {/* Header */}
        <div className="px-5 py-4 border-b border-[#09090B]/10 dark:border-[#F4F4F2]/10 bg-white dark:bg-[#111114] flex items-start justify-between gap-4">
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2">
              <span className="font-mono text-[10px] uppercase tracking-wider px-2 py-0.5 rounded-[4px] bg-[#09090B] dark:bg-[#B8F34A] text-[#B8F34A] dark:text-[#09090B] font-semibold">
                TRUSTMESH AUDIT
              </span>
              {profile.isDemo && (
                <span className="font-mono text-[10px] uppercase tracking-wider px-2 py-0.5 rounded-[4px] border border-amber-500/40 bg-amber-500/10 text-amber-700 dark:text-amber-300">
                  Demo Sandbox
                </span>
              )}
              {profile.isNewSupplierWithoutHistory && (
                <span className="font-mono text-[10px] uppercase tracking-wider px-2 py-0.5 rounded-[4px] border border-[#09090B]/15 dark:border-[#F4F4F2]/15 text-zinc-600 dark:text-zinc-300">
                  New / Unrated Neutral Baseline
                </span>
              )}
            </div>
            <h2 className="text-lg font-bold tracking-tight text-[#09090B] dark:text-[#F4F4F2] mt-1.5">
              {profile.entityName}
            </h2>
            <p className="text-xs text-zinc-500 dark:text-[#A1A1AA]">
              {profile.entityType} · {profile.industrialArea}, {profile.district}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close TRUSTMESH audit drawer"
            className="p-1.5 rounded-md border border-[#09090B]/15 dark:border-[#F4F4F2]/15 text-zinc-500 hover:text-[#09090B] dark:hover:text-[#F4F4F2] cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Body */}
        <div className="flex-1 overflow-y-auto p-5 space-y-4">
          <div className="rounded-md border border-[#09090B]/12 dark:border-[#F4F4F2]/12 bg-white dark:bg-[#111114] px-4 py-3 flex items-start gap-2.5">
            <CheckCircle2 className="w-4 h-4 text-[#4D7C0F] dark:text-[#B8F34A] shrink-0 mt-0.5" />
            <p className="text-xs text-zinc-700 dark:text-zinc-200 leading-relaxed">
              {profile.fairnessNotice}
            </p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <EvidenceGroup
              title="1. Verified Facts"
              subtitle="Corroborated records, uploaded docs, or official directories"
              items={profile.verifiedFacts}
              tone="emerald"
            />
            <EvidenceGroup
              title="2. Supplier-Declared"
              subtitle="Self-reported workshop capabilities, machines & standards"
              items={profile.supplierDeclared}
              tone="sky"
            />
            <EvidenceGroup
              title="3. Platform-Derived Metrics"
              subtitle="Computed strictly from real completed INDIQ workflows"
              items={profile.platformDerived}
              tone="zinc"
            />
            <EvidenceGroup
              title="4. Estimates & Unavailable Data"
              subtitle="Approximate distance anchors and unverified missing fields"
              items={[...profile.aiEstimates, ...profile.unavailableData]}
              tone="amber"
            />
          </div>
        </div>
      </div>
    </div>
  );
}
