import type * as THREE from 'three';
import {
  getIndustrialModelMeta,
  INDUSTRIAL_MODEL_MAP,
  INDUSTRIAL_MODEL_REGISTRY,
  resolveIndustrialModelId,
  type IndustrialModelFamily,
  type IndustrialModelId,
  type IndustrialModelKind,
  type IndustrialModelMeta,
  type IndustrialModelPartMeta,
  type LegacyIndustrialModelAlias,
} from './modelRegistry';
import { disposeObject3D } from './builders/sharedMaterials';

export {
  disposeObject3D,
  getIndustrialModelMeta,
  INDUSTRIAL_MODEL_MAP,
  INDUSTRIAL_MODEL_REGISTRY,
  resolveIndustrialModelId,
  type IndustrialModelFamily,
  type IndustrialModelId,
  type IndustrialModelKind,
  type IndustrialModelMeta,
  type IndustrialModelPartMeta,
  type LegacyIndustrialModelAlias,
};

export interface IndustrialModelSpec {
  id: IndustrialModelId;
  name: string;
  code: string;
  category: string;
  specLine: string;
  partsCount: number;
  fallbackImage: string;
  disclaimer: string;
}

function toLegacySpec(meta: IndustrialModelMeta): IndustrialModelSpec {
  return {
    id: meta.id,
    name: meta.name,
    code: meta.visualModelCode,
    category: meta.familyLabel,
    specLine: meta.summary,
    partsCount: meta.parts.length,
    fallbackImage: meta.fallbackImage,
    disclaimer: meta.proceduralDisclaimer,
  };
}

/**
 * Lookup map supporting both all 24 canonical model IDs and the 4 legacy aliases
 * ('bearing', 'motor', 'pump', 'gearbox') without breaking existing callers.
 */
export const INDUSTRIAL_MODEL_SPECS: Record<IndustrialModelKind, IndustrialModelSpec> = (() => {
  const map = {} as Record<IndustrialModelKind, IndustrialModelSpec>;
  for (const meta of INDUSTRIAL_MODEL_REGISTRY) {
    map[meta.id] = toLegacySpec(meta);
  }
  map.bearing = map['deep-groove-ball-bearing'];
  map.motor = map['three-phase-induction-motor'];
  map.pump = map['hydraulic-gear-pump'];
  map.gearbox = map['worm-gearbox'];
  return map;
})();

/**
 * Dynamically lazy-loads ONLY the builder chunk required for the active model family,
 * avoiding loading all 24 procedural builders simultaneously.
 */
export async function loadIndustrialModel(kind: IndustrialModelKind): Promise<THREE.Group> {
  const canonicalId = resolveIndustrialModelId(kind);
  const meta = INDUSTRIAL_MODEL_MAP[canonicalId];

  switch (meta.builderModule) {
    case 'bearings': {
      const mod = await import('./builders/bearingBuilders');
      return mod.buildBearingModel(canonicalId);
    }
    case 'power-transmission': {
      const mod = await import('./builders/transmissionBuilders');
      return mod.buildTransmissionModel(canonicalId);
    }
    case 'motors-pumps': {
      const mod = await import('./builders/motorPumpBuilders');
      return mod.buildMotorPumpModel(canonicalId);
    }
    case 'valve-internals': {
      const mod = await import('./builders/valveInternalsBuilders');
      return mod.buildValveInternalsModel(canonicalId);
    }
    case 'other-equipment':
    default: {
      const mod = await import('./builders/equipmentBuilders');
      return mod.buildEquipmentModel(canonicalId);
    }
  }
}
