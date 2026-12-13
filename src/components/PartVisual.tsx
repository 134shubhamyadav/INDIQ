import { useState } from 'react';
import { Camera, Ruler } from 'lucide-react';
import type { CatalogPart, PartImageKey } from '../types/indiq';
import { PartTechnicalDiagram } from './PartTechnicalDiagram';
import bearingImg from '../assets/images/part_precision_bearing_1797065645329.jpg';
import motorImg from '../assets/images/part_industrial_motor_1797065642969.jpg';
import hydraulicImg from '../assets/images/part_hydraulic_pump_1797065643516.jpg';
import gearboxImg from '../assets/images/part_industrial_gearbox_1797065646450.jpg';
import ashDomeValveImg from '../assets/images/part_ash_dome_valve_1797164314027.jpg';
import slurryImpellerImg from '../assets/images/part_slurry_pump_impeller_1797164315988.jpg';
import processValveImg from '../assets/images/part_process_industrial_valve_1797164315708.jpg';
import conveyorIdlerImg from '../assets/images/part_conveyor_idler_chain_1797164316843.jpg';
import boilerPulseValveImg from '../assets/images/part_boiler_pulse_valve_1797164315808.jpg';
import pneumaticSensorImg from '../assets/images/part_pneumatic_sensor_kit_1797164318182.jpg';

const IMAGE_MAP: Record<Exclude<PartImageKey, 'schematic'>, string> = {
  bearing: bearingImg,
  motor: motorImg,
  hydraulic: hydraulicImg,
  gearbox: gearboxImg,
  ash_dome_valve: ashDomeValveImg,
  slurry_impeller: slurryImpellerImg,
  process_valve: processValveImg,
  conveyor_idler: conveyorIdlerImg,
  boiler_pulse_valve: boilerPulseValveImg,
  pneumatic_sensor: pneumaticSensorImg,
};

interface PartVisualProps {
  part: Pick<
    CatalogPart,
    'name' | 'category' | 'department' | 'sku' | 'mpn' | 'imageKey' | 'dimensionsSummary' | 'specifications' | 'diagramType'
  >;
  className?: string;
  initialMode?: 'photo' | 'diagram';
  allowToggle?: boolean;
}

export function PartVisual({
  part,
  className = 'w-full h-44',
  initialMode = 'photo',
  allowToggle = true,
}: PartVisualProps) {
  const [imgFailed, setImgFailed] = useState(false);
  const [mode, setMode] = useState<'photo' | 'diagram'>(
    part.imageKey === 'schematic' ? 'diagram' : initialMode
  );

  const imageSrc =
    part.imageKey !== 'schematic' ? IMAGE_MAP[part.imageKey] : undefined;
  const showPhoto = mode === 'photo' && Boolean(imageSrc) && !imgFailed;

  return (
    <div className={`relative overflow-hidden bg-zinc-100 dark:bg-[#0B0C0F] ${className}`}>
      {showPhoto ? (
        <img
          src={imageSrc}
          alt={`${part.name} (${part.department ?? part.category})`}
          referrerPolicy="no-referrer"
          loading="lazy"
          onError={() => setImgFailed(true)}
          className="w-full h-full object-cover transition-transform duration-300 group-hover:scale-[1.02]"
        />
      ) : (
        <PartTechnicalDiagram part={part} className="w-full h-full" />
      )}

      {allowToggle && imageSrc && !imgFailed && (
        <div
          className="absolute bottom-2 right-2 z-10 inline-flex items-center rounded-md bg-white/95 dark:bg-[#09090B]/90 border border-zinc-200 dark:border-zinc-700 p-0.5 shadow-sm"
          onClick={(e) => e.stopPropagation()}
        >
          <button
            type="button"
            onClick={() => setMode('photo')}
            className={`inline-flex items-center gap-1 px-2 py-1 rounded text-[11px] font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
              mode === 'photo'
                ? 'bg-[#09090B] text-[#F4F4F2] dark:bg-[#B8F34A] dark:text-[#09090B]'
                : 'text-zinc-600 dark:text-zinc-400 hover:text-[#09090B] dark:hover:text-[#F4F4F2]'
            }`}
            aria-label="Show studio photo"
          >
            <Camera className="w-3 h-3" />
            Photo
          </button>
          <button
            type="button"
            onClick={() => setMode('diagram')}
            className={`inline-flex items-center gap-1 px-2 py-1 rounded text-[11px] font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
              mode === 'diagram'
                ? 'bg-[#09090B] text-[#F4F4F2] dark:bg-[#B8F34A] dark:text-[#09090B]'
                : 'text-zinc-600 dark:text-zinc-400 hover:text-[#09090B] dark:hover:text-[#F4F4F2]'
            }`}
            aria-label="Show 2D engineering diagram"
          >
            <Ruler className="w-3 h-3" />
            2D Diagram
          </button>
        </div>
      )}
    </div>
  );
}
