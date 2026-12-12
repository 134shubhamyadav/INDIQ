import * as maplibregl from 'maplibre-gl';
import { feature, mesh } from 'topojson-client';
import type { GeometryCollection, Topology } from 'topojson-specification';
import type { Feature, FeatureCollection, MultiLineString, Point, Polygon, MultiPolygon } from 'geojson';

let workerReadyPromise: Promise<void> | null = null;

/**
 * Loads the self-contained MapLibre GL JS v6 worker via Vite's ES module pipeline
 * and registers an in-memory Blob URL with maplibregl.setWorkerUrl().
 * This completely avoids cross-origin / partitioned-cookie / Vite dev-bundle
 * worker fetch failures inside embedded preview iframes.
 */
export function ensureMapLibreWorkerReady(): Promise<void> {
  if (typeof window === 'undefined') return Promise.resolve();
  if (workerReadyPromise) return workerReadyPromise;

  workerReadyPromise = (async () => {
    const mod = await import('maplibre-gl/dist/maplibre-gl-worker.mjs?raw');
    const workerCode = mod.default;
    const blob = new Blob([workerCode], { type: 'text/javascript' });
    const blobUrl = URL.createObjectURL(blob);
    maplibregl.setWorkerUrl(blobUrl);
  })().catch((err) => {
    workerReadyPromise = null;
    throw err;
  });

  return workerReadyPromise;
}

interface RawStateProps {
  st_nm?: string;
  st_code?: string;
}

interface RawDistrictProps {
  district?: string;
  dt_code?: string;
  st_nm?: string;
  st_code?: string;
}

export interface IndiaBoundaryBundle {
  nationalBorder: Feature<MultiLineString>;
  internalStateBorders: Feature<MultiLineString>;
  statesFc: FeatureCollection<Polygon | MultiPolygon>;
  districtsFc: FeatureCollection<Polygon | MultiPolygon>;
  districtBorders: Feature<MultiLineString>;
  maharashtraDistrictBorders: Feature<MultiLineString>;
  stateLabelsFc: FeatureCollection<Point>;
  districtLabelsFc: FeatureCollection<Point>;
  stateCount: number;
  districtCount: number;
}

let cachedBundlePromise: Promise<IndiaBoundaryBundle> | null = null;

/**
 * Normalize legacy Census 2011 district spellings in Maharashtra to current
 * official names and INDIQ district keys.
 */
function normalizeMaharashtraDistrict(rawDistrict: string, stateName: string): {
  displayDistrict: string;
  indiqDistrict: string;
} {
  if (stateName !== 'Maharashtra') {
    return { displayDistrict: rawDistrict, indiqDistrict: rawDistrict };
  }
  const key = rawDistrict.trim().toLowerCase();
  if (key === 'aurangabad') {
    return {
      displayDistrict: 'Chhatrapati Sambhajinagar',
      indiqDistrict: 'Chhatrapati Sambhajinagar',
    };
  }
  if (key === 'ahmednagar' || key === 'ahmadnagar') {
    return {
      displayDistrict: 'Ahilyanagar',
      indiqDistrict: 'Ahilyanagar',
    };
  }
  if (key === 'osmanabad') {
    return {
      displayDistrict: 'Dharashiv',
      indiqDistrict: 'Dharashiv',
    };
  }
  if (key === 'mumbai' || key === 'mumbai suburban' || key === 'mumbai city') {
    return {
      displayDistrict: 'Mumbai',
      indiqDistrict: 'Mumbai',
    };
  }
  if (key === 'raigarh') {
    return {
      displayDistrict: 'Raigad',
      indiqDistrict: 'Raigad',
    };
  }
  return { displayDistrict: rawDistrict, indiqDistrict: rawDistrict };
}

/**
 * Compute an approximate visual center (largest ring bbox center) for clean
 * label placement without external centroid libraries.
 */
function computeVisualCenter(geom: Polygon | MultiPolygon): [number, number] | null {
  const rings: number[][][] =
    geom.type === 'Polygon'
      ? [geom.coordinates[0]]
      : geom.coordinates.map((poly) => poly[0]);

  let bestRing: number[][] | null = null;
  let bestScore = -1;

  for (const ring of rings) {
    if (!ring || ring.length === 0) continue;
    let minLng = Infinity;
    let maxLng = -Infinity;
    let minLat = Infinity;
    let maxLat = -Infinity;
    for (const pt of ring) {
      if (pt[0] < minLng) minLng = pt[0];
      if (pt[0] > maxLng) maxLng = pt[0];
      if (pt[1] < minLat) minLat = pt[1];
      if (pt[1] > maxLat) maxLat = pt[1];
    }
    const areaApprox = (maxLng - minLng) * (maxLat - minLat);
    if (areaApprox > bestScore) {
      bestScore = areaApprox;
      bestRing = ring;
    }
  }

  if (!bestRing) return null;
  let minLng = Infinity;
  let maxLng = -Infinity;
  let minLat = Infinity;
  let maxLat = -Infinity;
  for (const pt of bestRing) {
    if (pt[0] < minLng) minLng = pt[0];
    if (pt[0] > maxLng) maxLng = pt[0];
    if (pt[1] < minLat) minLat = pt[1];
    if (pt[1] > maxLat) maxLat = pt[1];
  }
  return [(minLng + maxLng) / 2, (minLat + maxLat) / 2];
}

// Hand-tuned visual label coordinates for key Indian states/UTs where bbox centers drift slightly
const STATE_LABEL_OVERRIDES: Record<string, [number, number]> = {
  Maharashtra: [75.8, 19.45],
  'Jammu and Kashmir': [74.9, 33.85],
  Ladakh: [77.6, 34.55],
  'Arunachal Pradesh': [94.7, 28.1],
  Gujarat: [71.5, 22.4],
  Rajasthan: [73.8, 26.7],
  'Madhya Pradesh': [78.4, 23.4],
  'Uttar Pradesh': [80.8, 26.85],
  'West Bengal': [87.85, 23.4],
  Assam: [92.8, 26.2],
  'Andhra Pradesh': [79.8, 15.8],
  Telangana: [79.05, 17.95],
  Karnataka: [75.8, 14.6],
  'Tamil Nadu': [78.4, 11.1],
  Kerala: [76.5, 10.45],
  Odisha: [84.4, 20.4],
  Bihar: [85.7, 25.7],
  Jharkhand: [85.5, 23.6],
  Chhattisgarh: [82.0, 21.3],
  Punjab: [75.4, 31.1],
  Haryana: [76.3, 29.1],
  'Himachal Pradesh': [77.2, 31.9],
  Uttarakhand: [79.2, 30.1],
  Delhi: [77.15, 28.65],
  Goa: [74.05, 15.35],
  'Andaman and Nicobar Islands': [92.85, 11.7],
  Lakshadweep: [72.65, 10.6],
};

export function loadIndiaAdminBoundaries(): Promise<IndiaBoundaryBundle> {
  if (cachedBundlePromise) return cachedBundlePromise;

  const promise: Promise<IndiaBoundaryBundle> = (async (): Promise<IndiaBoundaryBundle> => {
    const topoMod = await import('../data/indiaAdminBoundaries.topo.json');
    const topology = ((topoMod as { default?: unknown }).default ?? topoMod) as unknown as Topology<{
      states: GeometryCollection<RawStateProps>;
      districts: GeometryCollection<RawDistrictProps>;
    }>;

    // 1. Official outer international border of India (seamless outer mesh, no internal lines)
    const outerMesh = mesh(topology, topology.objects.states, (a, b) => a === b);
    const nationalBorder: Feature<MultiLineString> = {
      type: 'Feature',
      properties: { boundaryType: 'international' },
      geometry: outerMesh,
    };

    // 2. All internal state/UT borders (shared borders between adjacent Indian states)
    const stateMesh = mesh(topology, topology.objects.states, (a, b) => a !== b);
    const internalStateBorders: Feature<MultiLineString> = {
      type: 'Feature',
      properties: { boundaryType: 'state' },
      geometry: stateMesh,
    };

    // 3. State polygons + state label centroids
    const rawStatesFc = feature(topology, topology.objects.states) as FeatureCollection<
      Polygon | MultiPolygon,
      RawStateProps
    >;

    const stateLabels: Feature<Point>[] = [];
    const statesFc: FeatureCollection<Polygon | MultiPolygon> = {
      type: 'FeatureCollection',
      features: rawStatesFc.features.map((f, idx) => {
        const stNm = f.properties?.st_nm ?? 'India';
        const center = STATE_LABEL_OVERRIDES[stNm] ?? computeVisualCenter(f.geometry);
        if (center) {
          stateLabels.push({
            type: 'Feature',
            id: idx,
            properties: {
              name: stNm,
              isMaharashtra: stNm === 'Maharashtra',
            },
            geometry: { type: 'Point', coordinates: center },
          });
        }
        return {
          ...f,
          id: idx,
          properties: {
            ...f.properties,
            st_nm: stNm,
            isMaharashtra: stNm === 'Maharashtra',
          },
        };
      }),
    };

    // 4. All 726 District polygons + district label centroids
    const rawDistrictsFc = feature(topology, topology.objects.districts) as FeatureCollection<
      Polygon | MultiPolygon,
      RawDistrictProps
    >;

    const districtLabels: Feature<Point>[] = [];
    const districtsFc: FeatureCollection<Polygon | MultiPolygon> = {
      type: 'FeatureCollection',
      features: rawDistrictsFc.features.map((f, idx) => {
        const stateName = f.properties?.st_nm ?? '';
        const rawDist = f.properties?.district ?? '';
        const { displayDistrict, indiqDistrict } = normalizeMaharashtraDistrict(rawDist, stateName);
        const center = computeVisualCenter(f.geometry);
        if (center && displayDistrict) {
          districtLabels.push({
            type: 'Feature',
            id: idx,
            properties: {
              name: displayDistrict,
              state: stateName,
              isMaharashtra: stateName === 'Maharashtra',
            },
            geometry: { type: 'Point', coordinates: center },
          });
        }
        return {
          ...f,
          id: idx,
          properties: {
            ...f.properties,
            st_nm: stateName,
            district: rawDist,
            displayDistrict,
            indiqDistrict,
            isMaharashtra: stateName === 'Maharashtra',
          },
        };
      }),
    };

    // 5. Internal district borders (All India + Maharashtra emphasized)
    const allDistMesh = mesh(topology, topology.objects.districts, (a, b) => a !== b);
    const districtBorders: Feature<MultiLineString> = {
      type: 'Feature',
      properties: { boundaryType: 'district' },
      geometry: allDistMesh,
    };

    const mhDistMesh = mesh(topology, topology.objects.districts, (a, b) => {
      const pa = a.properties as RawDistrictProps | undefined;
      const pb = b.properties as RawDistrictProps | undefined;
      return a !== b && (pa?.st_nm === 'Maharashtra' || pb?.st_nm === 'Maharashtra');
    });
    const maharashtraDistrictBorders: Feature<MultiLineString> = {
      type: 'Feature',
      properties: { boundaryType: 'maharashtra_district' },
      geometry: mhDistMesh,
    };

    const stateLabelsFc: FeatureCollection<Point> = {
      type: 'FeatureCollection',
      features: stateLabels,
    };

    const districtLabelsFc: FeatureCollection<Point> = {
      type: 'FeatureCollection',
      features: districtLabels,
    };

    return {
      nationalBorder,
      internalStateBorders,
      statesFc,
      districtsFc,
      districtBorders,
      maharashtraDistrictBorders,
      stateLabelsFc,
      districtLabelsFc,
      stateCount: statesFc.features.length,
      districtCount: districtsFc.features.length,
    };
  })().catch((err) => {
    cachedBundlePromise = null;
    throw err;
  });

  cachedBundlePromise = promise;
  return promise;
}
