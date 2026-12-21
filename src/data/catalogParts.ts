import type { CatalogPart, PartDiagramType, PartImageKey, PlantDepartment } from '../types/indiq';
import { CORE_PARTS_SEED } from './catalogPartsCore';
import { EXTENDED_PARTS_SEED, buildStandardSeriesVariants } from './catalogPartsExtended';
import { DEPARTMENT_PARTS_SEED } from './departmentPartsSeed';

export function inferPlantDepartment(part: Pick<CatalogPart, 'department' | 'category' | 'name' | 'subType'>): PlantDepartment {
  if (part.department) return part.department;
  switch (part.category) {
    case 'Ash Handling Spares':
      return 'Ash Handling Plant';
    case 'Industrial Valves':
      return 'Process Valves & Piping';
    case 'Bearings':
    case 'Motors':
    case 'Pumps':
    case 'Gearboxes':
    case 'Couplings':
      return 'Rotating Equipment';
    case 'Hydraulic Components':
    case 'Pneumatic Components':
    case 'Electrical Components':
    case 'Sensors':
    case 'Machine Accessories':
      return 'Electrical, Hydraulics & Pneumatics';
    case 'Material Handling':
    case 'Belts & Pulleys':
    case 'Fasteners':
      return 'Material Handling';
    case 'Boiler & Steam Spares':
    case 'Compressors':
    case 'Filters':
      return 'Boiler, Steam & Utility';
    default:
      return 'Rotating Equipment';
  }
}

function inferImageKey(part: Pick<CatalogPart, 'imageKey' | 'category' | 'name' | 'subType'>): PartImageKey {
  if (part.imageKey && part.imageKey !== 'schematic') return part.imageKey;
  const text = `${part.name} ${part.subType}`.toLowerCase();
  if (part.category === 'Ash Handling Spares') {
    if (text.includes('impeller') || text.includes('liner') || text.includes('elbow')) return 'slurry_impeller';
    return 'ash_dome_valve';
  }
  if (part.category === 'Industrial Valves') return 'process_valve';
  if (part.category === 'Material Handling' || part.category === 'Belts & Pulleys') return 'conveyor_idler';
  if (part.category === 'Boiler & Steam Spares' || part.category === 'Filters' || part.category === 'Compressors') {
    return 'boiler_pulse_valve';
  }
  if (part.category === 'Bearings') return 'bearing';
  if (part.category === 'Motors') return 'motor';
  if (part.category === 'Gearboxes' || part.category === 'Couplings') return 'gearbox';
  if (part.category === 'Pumps' || part.category === 'Hydraulic Components') return 'hydraulic';
  if (
    part.category === 'Pneumatic Components' ||
    part.category === 'Sensors' ||
    part.category === 'Electrical Components' ||
    part.category === 'Fasteners' ||
    part.category === 'Machine Accessories'
  ) {
    return 'pneumatic_sensor';
  }
  return 'process_valve';
}

function inferDiagramType(part: Pick<CatalogPart, 'diagramType' | 'category' | 'name' | 'subType'>): PartDiagramType {
  if (part.diagramType) return part.diagramType;
  const text = `${part.name} ${part.subType}`.toLowerCase();
  if (text.includes('dome') && text.includes('seal')) return 'inflatable_seal';
  if (text.includes('operating shaft') || (text.includes('valve') && text.includes('shaft'))) return 'operating_shaft';
  if ((text.includes('1.5"') || text.includes('1.5 inch') || text.includes('dn40')) && text.includes('guide')) {
    return 'valve_guide_1_5in';
  }
  if ((text.includes('2"') || text.includes('2 inch') || text.includes('dn50')) && text.includes('guide')) {
    return 'valve_guide_2in';
  }
  if (text.includes('bonnet') || text.includes('stuffing box')) return 'valve_bonnet';
  if (text.includes('valve body') || text.includes('body casting')) return 'valve_body';
  if (text.includes('dome')) return 'dome_valve';
  if (text.includes('knife gate')) return 'knife_gate_valve';
  if (text.includes('slurry') || text.includes('impeller') || text.includes('liner')) return 'slurry_impeller';
  if (text.includes('airlock') || text.includes('rotary')) return 'rotary_airlock';
  if (text.includes('elbow') || text.includes('bend')) return 'wear_elbow';
  if (text.includes('butterfly')) return 'butterfly_valve';
  if (text.includes('globe')) return 'globe_valve';
  if (text.includes('check') || text.includes('nrv')) return 'check_valve';
  if (text.includes('gate valve')) return 'gate_valve';
  if (text.includes('gasket')) return 'flange_gasket';
  if (text.includes('pulse')) return 'pulse_jet_valve';
  if (text.includes('steam trap')) return 'steam_trap';
  if (text.includes('safety') || text.includes('relief')) return 'safety_relief_valve';
  if (text.includes('idler') || text.includes('roller')) return 'conveyor_idler';
  if (text.includes('chain') || text.includes('hammer')) return 'scraper_chain';
  if (text.includes('pillow') || text.includes('ucp')) return 'pillow_block';
  if (text.includes('taper') || text.includes('spherical') || text.includes('cylindrical') || text.includes('needle')) {
    return 'roller_bearing';
  }
  if (part.category === 'Bearings') return 'ball_bearing';
  if (part.category === 'Motors') return 'induction_motor';
  if (part.category === 'Pumps') return 'centrifugal_pump';
  if (part.category === 'Gearboxes') return 'worm_gearbox';
  if (part.category === 'Belts & Pulleys') return 'v_belt_pulley';
  if (part.category === 'Hydraulic Components' || text.includes('solenoid')) return 'solenoid_valve';
  if (part.category === 'Pneumatic Components' || text.includes('cylinder')) return 'pneumatic_cylinder';
  if (part.category === 'Sensors' || part.category === 'Electrical Components') return 'proximity_sensor';
  if (part.category === 'Filters' || part.category === 'Compressors') return 'filter_element';
  if (part.category === 'Industrial Valves') return 'gate_valve';
  return 'coupling_fastener';
}

function buildAutoFitmentChecklist(part: Pick<CatalogPart, 'fitmentChecklist' | 'dimensionsSummary' | 'specifications' | 'compatibilityNotes'>): string[] {
  if (part.fitmentChecklist && part.fitmentChecklist.length > 0) return part.fitmentChecklist;
  const items: string[] = [part.dimensionsSummary];
  const specEntries = Object.entries(part.specifications ?? {}).slice(0, 3);
  for (const [k, v] of specEntries) {
    const label = k.replace(/([A-Z])/g, ' $1').replace(/^./, (c) => c.toUpperCase());
    items.push(`${label}: ${String(v)}`);
  }
  return items.slice(0, 4);
}

export const INITIAL_CATALOG_PARTS: CatalogPart[] = [
  ...DEPARTMENT_PARTS_SEED,
  ...CORE_PARTS_SEED,
  ...EXTENDED_PARTS_SEED,
  ...buildStandardSeriesVariants(),
].map((p) => ({
  ...p,
  department: inferPlantDepartment(p),
  imageKey: inferImageKey(p),
  diagramType: inferDiagramType(p),
  fitmentChecklist: buildAutoFitmentChecklist(p),
  provenance: 'synthetic_demo',
  sourceName: 'Industrial Engineering Catalog Reference',
  lastUpdated: '2026-12-01',
  isDemo: true,
}));
