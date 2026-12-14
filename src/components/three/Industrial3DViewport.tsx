import { lazy, Suspense } from 'react';
import {
  getIndustrialModelMeta,
  type IndustrialModelKind,
} from './industrialModels';

const LazyIndustrial3DCanvas = lazy(() => import('./Industrial3DCanvas'));

export interface Industrial3DViewportProps {
  model: IndustrialModelKind;
  onChangeModel?: (model: IndustrialModelKind) => void;
  allowModelSwitch?: boolean;
  darkMode?: boolean;
  heightClass?: string;
  compact?: boolean;
  autoRotate?: boolean;
  heroShowcase?: boolean;
  selectedPartId?: string | null;
  onSelectPart?: (partId: string | null) => void;
}

export function Industrial3DViewport(props: Industrial3DViewportProps) {
  const meta = getIndustrialModelMeta(props.model);
  const isDark = Boolean(props.darkMode);

  return (
    <Suspense
      fallback={
        <div
          className={`relative w-full ${
            props.heightClass ?? 'h-[420px] sm:h-[480px]'
          } rounded-xl overflow-hidden border flex flex-col justify-between p-5 ${
            isDark
              ? 'bg-[#09090B] border-[#F4F4F2]/12 text-[#F4F4F2]'
              : 'bg-[#F4F4F2] border-[#09090B]/12 text-[#09090B]'
          }`}
        >
          <div className="space-y-1">
            <div className={`font-mono text-[11px] ${isDark ? 'text-[#B8F34A]' : 'text-[#4D7307] font-semibold'}`}>
              {meta.visualModelCode} · LOADING 3D ASSEMBLY
            </div>
            <div className="text-sm font-semibold">{meta.name}</div>
          </div>
          <div className={`font-mono text-xs ${isDark ? 'text-[#A1A1AA]' : 'text-zinc-500'}`}>
            Loading {meta.familyLabel} 3D procedural assembly...
          </div>
        </div>
      }
    >
      <LazyIndustrial3DCanvas {...props} />
    </Suspense>
  );
}
