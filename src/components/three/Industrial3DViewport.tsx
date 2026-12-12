import { lazy, Suspense } from 'react';
import {
  INDUSTRIAL_MODEL_SPECS,
  type IndustrialModelKind,
} from './industrialModels';

const LazyIndustrial3DCanvas = lazy(() => import('./Industrial3DCanvas'));

interface Industrial3DViewportProps {
  model: IndustrialModelKind;
  onChangeModel?: (model: IndustrialModelKind) => void;
  allowModelSwitch?: boolean;
  darkMode?: boolean;
  heightClass?: string;
  compact?: boolean;
}

export function Industrial3DViewport(props: Industrial3DViewportProps) {
  const spec = INDUSTRIAL_MODEL_SPECS[props.model];

  return (
    <Suspense
      fallback={
        <div
          className={`relative w-full ${
            props.heightClass ?? 'h-[420px] sm:h-[480px]'
          } rounded-lg overflow-hidden bg-[#09090B] border border-[#F4F4F2]/12 flex flex-col justify-between p-5 text-[#F4F4F2]`}
        >
          <div className="space-y-1">
            <div className="font-mono text-[11px] text-[#B8F34A]">
              {spec.code} · LOADING 3D ASSEMBLY
            </div>
            <div className="text-sm font-semibold">{spec.name}</div>
          </div>
          <div className="font-mono text-xs text-[#A1A1AA]">
            Initializing WebGL PBR studio viewport...
          </div>
        </div>
      }
    >
      <LazyIndustrial3DCanvas {...props} />
    </Suspense>
  );
}
