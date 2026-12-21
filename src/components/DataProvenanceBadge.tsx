import React from 'react';
import {
  Building2,
  CheckCircle2,
  Database,
  FlaskConical,
  HelpCircle,
  ShieldCheck,
} from 'lucide-react';
import {
  DATA_CLASSIFICATION_META,
  type DataClassificationTier,
} from '../lib/dataProvenance';

interface DataProvenanceBadgeProps {
  tier: DataClassificationTier;
  compact?: boolean;
  className?: string;
}

function TierIcon({ tier, className }: { tier: DataClassificationTier; className: string }) {
  switch (tier) {
    case 'verified_supplier':
      return <ShieldCheck className={className} />;
    case 'supplier_confirmed_inventory':
      return <CheckCircle2 className={className} />;
    case 'verified_company':
      return <Building2 className={className} />;
    case 'reference_catalog':
      return <Database className={className} />;
    case 'synthetic_demo_supplier':
    case 'synthetic_demo_inventory':
      return <FlaskConical className={className} />;
    case 'unverified_directory':
    default:
      return <HelpCircle className={className} />;
  }
}

export function DataProvenanceBadge({
  tier,
  compact = false,
  className = '',
}: DataProvenanceBadgeProps) {
  const meta = DATA_CLASSIFICATION_META[tier];

  return (
    <span
      title={`${meta.fullLabel}: ${meta.description}`}
      className={`inline-flex items-center gap-1 whitespace-nowrap rounded border px-1.5 py-0.5 text-[10px] font-semibold tracking-tight ${meta.toneClass} ${className}`}
    >
      <TierIcon tier={tier} className="h-3 w-3 shrink-0" />
      <span>{compact ? meta.shortLabel : meta.fullLabel}</span>
    </span>
  );
}
