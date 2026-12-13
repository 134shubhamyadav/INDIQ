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

  return (
    <Suspense
      fallback={
        <div
          className={`relative w-full ${
            props.heightClass ?? 'h-[420px] sm:h-[480px]'
          } rounded-lg overflow-hidden bg-[#0C0C0C] border border-[#F4F4F2]/12 flex flex-col justify-between p-5 text-[#F4F4F2]`}
        >
          <div className="space-y-1">
            <div className="font-mono text-[11px] text-[#B8F34A]">
              {meta.visualModelCode} · LOADING 3D ASSEMBLY
            </div>
            <div className="text-sm font-semibold">{meta.name}</div>
          </div>
          <div className="font-mono text-xs text-[#A1A1AA]">
            Lazy-loading {meta.familyLabel} WebGL PBR assembly...
          </div>
        </div>
      }
    >
      <LazyIndustrial3DCanvas {...props} />
    </Suspense>
  );
}
