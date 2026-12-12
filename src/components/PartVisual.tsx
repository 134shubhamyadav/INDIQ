import { useState } from 'react';
import type { CatalogPart } from '../types/indiq';

const IMAGE_MAP: Record<Exclude<CatalogPart['imageKey'], 'schematic'>, string> = {
  bearing: '/src/assets/images/part_precision_bearing_1797065645329.jpg',
  motor: '/src/assets/images/part_industrial_motor_1797065642969.jpg',
  hydraulic: '/src/assets/images/part_hydraulic_pump_1797065643516.jpg',
  gearbox: '/src/assets/images/part_industrial_gearbox_1797065646450.jpg',
};

interface PartVisualProps {
  part: Pick<CatalogPart, 'name' | 'category' | 'sku' | 'imageKey' | 'dimensionsSummary'>;
  className?: string;
}

export function PartVisual({ part, className = 'w-full h-40' }: PartVisualProps) {
  const [imgFailed, setImgFailed] = useState(false);

  if (part.imageKey !== 'schematic' && !imgFailed) {
    return (
      <div className={`relative overflow-hidden bg-slate-100 dark:bg-slate-900 ${className}`}>
        <img
          src={IMAGE_MAP[part.imageKey]}
          alt={`${part.name} (${part.category})`}
          referrerPolicy="no-referrer"
          loading="lazy"
          onError={() => setImgFailed(true)}
          className="w-full h-full object-cover"
        />
      </div>
    );
  }

  return (
    <div
      className={`relative overflow-hidden bg-slate-50 dark:bg-[#0D1628] border-b border-slate-200/70 dark:border-slate-800/80 flex items-center justify-center p-4 ${className}`}
      aria-label={`Technical schematic for ${part.name}`}
    >
      <svg
        viewBox="0 0 240 120"
        className="w-full h-full max-h-32 text-slate-400 dark:text-slate-600"
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
      >
        <defs>
          <pattern id={`grid-${part.sku}`} width="16" height="16" patternUnits="userSpaceOnUse">
            <path d="M 16 0 L 0 0 0 16" fill="none" stroke="currentColor" strokeOpacity="0.16" strokeWidth="0.6" />
          </pattern>
        </defs>
        <rect width="240" height="120" fill={`url(#grid-${part.sku})`} />
        <line x1="20" y1="60" x2="220" y2="60" stroke="#0284C7" strokeOpacity="0.35" strokeDasharray="4 4" strokeWidth="1" />
        <line x1="120" y1="12" x2="120" y2="108" stroke="#0284C7" strokeOpacity="0.35" strokeDasharray="4 4" strokeWidth="1" />
        <circle cx="120" cy="60" r="34" stroke="currentColor" strokeWidth="1.5" />
        <circle cx="120" cy="60" r="18" stroke="#0284C7" strokeWidth="1.5" />
        <rect x="64" y="42" width="112" height="36" rx="2" stroke="currentColor" strokeWidth="1.1" strokeOpacity="0.55" />
        <text
          x="120"
          y="108"
          textAnchor="middle"
          fill="currentColor"
          fontSize="8.5"
          fontFamily="JetBrains Mono, monospace"
        >
          {part.sku}
        </text>
      </svg>
    </div>
  );
}
