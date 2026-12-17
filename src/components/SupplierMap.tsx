import { useEffect, useRef, useState } from 'react';
import * as maplibregl from 'maplibre-gl';
import { Layers, RotateCcw } from 'lucide-react';
import { useUserLocation } from '../context/LocationContext';
import { MAHARASHTRA_DISTRICTS, MAHARASHTRA_INDUSTRIAL_AREAS } from '../data/maharashtraAreas';
import {
  ensureMapLibreWorkerReady,
  loadIndiaAdminBoundaries,
  type IndiaBoundaryBundle,
} from '../lib/indiaGeoData';
import type { SupplierProfile } from '../types/indiq';

function buildRadiusCircleGeoJson(lat: number, lng: number, radiusKm: number): GeoJSON.FeatureCollection {
  const steps = 64;
  const coords: [number, number][] = [];
  const latRad = (lat * Math.PI) / 180;
  const dLat = radiusKm / 111.32;
  const dLng = radiusKm / (111.32 * Math.max(0.2, Math.cos(latRad)));
  for (let i = 0; i <= steps; i++) {
    const theta = (i / steps) * 2 * Math.PI;
    coords.push([lng + dLng * Math.cos(theta), lat + dLat * Math.sin(theta)]);
  }
  return {
    type: 'FeatureCollection',
    features: [
      {
        type: 'Feature',
        properties: { radiusKm },
        geometry: {
          type: 'Polygon',
          coordinates: [coords],
        },
      },
    ],
  };
}

interface SupplierMapProps {
  suppliers: SupplierProfile[];
  selectedDistrict: string;
  darkMode: boolean;
  onSelectSupplier?: (supplier: SupplierProfile) => void;
  onSelectDistrict?: (district: string) => void;
  heightClass?: string;
}

type MapScopePreset = 'maharashtra' | 'nearby' | 'india';

interface HoveredRegion {
  district: string;
  state: string;
  indiqDistrict: string;
  isActiveIndiqDistrict: boolean;
}

const ACTIVE_INDIQ_DISTRICTS = new Set(MAHARASHTRA_DISTRICTS);

/**
 * Verified Maharashtra freight & industrial corridor centerlines connecting major MIDC belts.
 */
const MAHARASHTRA_CORRIDORS_GEOJSON: GeoJSON.FeatureCollection = {
  type: 'FeatureCollection',
  features: [
    {
      type: 'Feature',
      properties: { name: 'Mumbai–Pune–Kolhapur Industrial Axis' },
      geometry: {
        type: 'LineString',
        coordinates: [
          [72.88, 19.08],
          [73.11, 19.06],
          [73.85, 18.76],
          [74.0, 17.69],
          [74.28, 16.73],
        ],
      },
    },
    {
      type: 'Feature',
      properties: { name: 'Thane–Nashik–Sambhajinagar–Nagpur Industrial Corridor' },
      geometry: {
        type: 'LineString',
        coordinates: [
          [73.06, 19.29],
          [73.73, 20.0],
          [75.23, 19.83],
          [75.88, 19.84],
          [77.75, 20.93],
          [78.99, 20.92],
        ],
      },
    },
    {
      type: 'Feature',
      properties: { name: 'Pune–Ahilyanagar–Nashik Manufacturing Triangle' },
      geometry: {
        type: 'LineString',
        coordinates: [
          [73.85, 18.76],
          [74.73, 19.14],
          [73.73, 20.0],
        ],
      },
    },
    {
      type: 'Feature',
      properties: { name: 'Pune–Ranjangaon–Solapur Corridor' },
      geometry: {
        type: 'LineString',
        coordinates: [
          [73.85, 18.76],
          [74.26, 18.75],
          [75.84, 17.73],
        ],
      },
    },
  ],
};

function buildIndiaMapStyle(
  darkMode: boolean,
  bundle: IndiaBoundaryBundle,
  options: {
    showStateBorders: boolean;
    showDistrictBorders: boolean;
    showCorridors: boolean;
    showLabels: boolean;
    selectedDistrict: string;
  }
): maplibregl.StyleSpecification {
  // Free, no-API-key Esri World Light/Dark Gray Canvas tiles ({z}/{y}/{x} order)
  const tiles = darkMode
    ? [
        'https://server.arcgisonline.com/ArcGIS/rest/services/Canvas/World_Dark_Gray_Base/MapServer/tile/{z}/{y}/{x}',
      ]
    : [
        'https://server.arcgisonline.com/ArcGIS/rest/services/Canvas/World_Light_Gray_Base/MapServer/tile/{z}/{y}/{x}',
      ];

  const highlightKey =
    options.selectedDistrict === 'Navi Mumbai'
      ? 'Thane'
      : options.selectedDistrict === 'Mumbai City' || options.selectedDistrict === 'Mumbai Suburban'
        ? 'Mumbai'
        : options.selectedDistrict;
  const selectedFilter: maplibregl.FilterSpecification =
    options.selectedDistrict !== 'All'
      ? [
          'all',
          ['==', ['get', 'st_nm'], 'Maharashtra'],
          ['==', ['get', 'indiqDistrict'], highlightKey],
        ]
      : ['==', ['get', 'indiqDistrict'], '___NONE___'];

  return {
    version: 8,
    glyphs: 'https://tiles.openfreemap.org/fonts/{fontstack}/{range}.pbf',
    sources: {
      'esri-basemap': {
        type: 'raster',
        tiles,
        tileSize: 256,
        maxzoom: 16,
        attribution: '© Esri · India Administrative Boundaries (States & Districts)',
      },
      'india-states': {
        type: 'geojson',
        data: bundle.statesFc as GeoJSON.GeoJSON,
      },
      'india-districts': {
        type: 'geojson',
        data: bundle.districtsFc as GeoJSON.GeoJSON,
      },
      'india-district-borders': {
        type: 'geojson',
        data: bundle.districtBorders as GeoJSON.GeoJSON,
      },
      'mh-district-borders': {
        type: 'geojson',
        data: bundle.maharashtraDistrictBorders as GeoJSON.GeoJSON,
      },
      'mh-corridors': {
        type: 'geojson',
        data: MAHARASHTRA_CORRIDORS_GEOJSON,
      },
      'india-state-borders': {
        type: 'geojson',
        data: bundle.internalStateBorders as GeoJSON.GeoJSON,
      },
      'india-national-border': {
        type: 'geojson',
        data: bundle.nationalBorder as GeoJSON.GeoJSON,
      },
      'india-state-labels': {
        type: 'geojson',
        data: bundle.stateLabelsFc as GeoJSON.GeoJSON,
      },
      'india-district-labels': {
        type: 'geojson',
        data: bundle.districtLabelsFc as GeoJSON.GeoJSON,
      },
    },
    layers: [
      {
        id: 'ocean-bg',
        type: 'background',
        paint: {
          'background-color': darkMode ? '#09090B' : '#EAEAE5',
        },
      },
      {
        id: 'esri-basemap-layer',
        type: 'raster',
        source: 'esri-basemap',
        minzoom: 0,
        maxzoom: 19,
        paint: {
          'raster-opacity': darkMode ? 0.62 : 0.85,
          'raster-saturation': -0.85,
        },
      },
      // India 36 States & UTs land fill (monochrome Obsidian/Ivory with subtle Maharashtra emphasis)
      {
        id: 'india-states-fill',
        type: 'fill',
        source: 'india-states',
        paint: {
          'fill-color': [
            'case',
            ['==', ['get', 'isMaharashtra'], true],
            darkMode ? '#18181B' : '#FFFFFF',
            darkMode ? '#101013' : '#F4F4F2',
          ],
          'fill-opacity': [
            'interpolate',
            ['linear'],
            ['zoom'],
            3.5,
            0.94,
            6.5,
            0.84,
            8.8,
            0.35,
            10.8,
            0.14,
          ],
        },
      },
      // Interactive district hit-test + hover highlight
      {
        id: 'india-districts-fill',
        type: 'fill',
        source: 'india-districts',
        paint: {
          'fill-color': darkMode ? '#B8F34A' : '#09090B',
          'fill-opacity': [
            'case',
            ['boolean', ['feature-state', 'hover'], false],
            darkMode ? 0.16 : 0.08,
            0,
          ],
        },
      },
      // Selected Maharashtra district polygon highlight
      {
        id: 'india-district-selected-fill',
        type: 'fill',
        source: 'india-districts',
        filter: selectedFilter,
        paint: {
          'fill-color': '#B8F34A',
          'fill-opacity': darkMode ? 0.24 : 0.32,
        },
      },
      // All 726 Indian District borders
      {
        id: 'india-districts-line',
        type: 'line',
        source: 'india-district-borders',
        layout: {
          visibility: options.showDistrictBorders ? 'visible' : 'none',
        },
        paint: {
          'line-color': darkMode ? '#27272A' : '#D4D4D8',
          'line-width': ['interpolate', ['linear'], ['zoom'], 3.5, 0.45, 7, 0.85, 10, 1.25],
          'line-opacity': ['interpolate', ['linear'], ['zoom'], 3.5, 0.6, 6, 0.85],
        },
      },
      // Maharashtra District borders emphasized
      {
        id: 'mh-districts-line',
        type: 'line',
        source: 'mh-district-borders',
        layout: {
          visibility: options.showDistrictBorders ? 'visible' : 'none',
        },
        paint: {
          'line-color': darkMode ? '#52525B' : '#71717A',
          'line-width': ['interpolate', ['linear'], ['zoom'], 5, 0.9, 8, 1.4, 11, 1.9],
          'line-opacity': 0.9,
        },
      },
      // Maharashtra Industrial Corridors Layer (Signal Lime / Olive dashed freight axes)
      {
        id: 'mh-corridors-casing',
        type: 'line',
        source: 'mh-corridors',
        layout: {
          visibility: options.showCorridors ? 'visible' : 'none',
          'line-cap': 'round',
          'line-join': 'round',
        },
        paint: {
          'line-color': darkMode ? '#09090B' : '#FFFFFF',
          'line-width': ['interpolate', ['linear'], ['zoom'], 5, 3.6, 9, 5.0],
          'line-opacity': 0.7,
        },
      },
      {
        id: 'mh-corridors-line',
        type: 'line',
        source: 'mh-corridors',
        layout: {
          visibility: options.showCorridors ? 'visible' : 'none',
          'line-cap': 'round',
          'line-join': 'round',
        },
        paint: {
          'line-color': darkMode ? '#B8F34A' : '#4D7C0F',
          'line-width': ['interpolate', ['linear'], ['zoom'], 5, 1.8, 9, 2.6],
          'line-dasharray': [2.5, 2],
          'line-opacity': 0.92,
        },
      },
      // All 36 State & UT internal borders
      {
        id: 'india-states-line',
        type: 'line',
        source: 'india-state-borders',
        layout: {
          visibility: options.showStateBorders ? 'visible' : 'none',
        },
        paint: {
          'line-color': darkMode ? '#52525B' : '#52525B',
          'line-width': ['interpolate', ['linear'], ['zoom'], 3.2, 1.0, 6, 1.6, 9, 2.0],
          'line-opacity': 0.9,
        },
      },
      // Official India National Outer International Boundary
      {
        id: 'india-national-halo',
        type: 'line',
        source: 'india-national-border',
        paint: {
          'line-color': darkMode ? '#09090B' : '#FFFFFF',
          'line-width': ['interpolate', ['linear'], ['zoom'], 3.2, 4.0, 7, 5.0],
          'line-opacity': 0.85,
        },
      },
      {
        id: 'india-national-border',
        type: 'line',
        source: 'india-national-border',
        paint: {
          'line-color': darkMode ? '#F4F4F2' : '#09090B',
          'line-width': ['interpolate', ['linear'], ['zoom'], 3.2, 1.9, 7, 2.7],
          'line-opacity': 0.95,
        },
      },
      // District Name Labels
      {
        id: 'india-district-labels',
        type: 'symbol',
        source: 'india-district-labels',
        minzoom: 6.0,
        layout: {
          visibility: options.showLabels && options.showDistrictBorders ? 'visible' : 'none',
          'text-field': ['get', 'name'],
          'text-font': ['Noto Sans Regular'],
          'text-size': ['interpolate', ['linear'], ['zoom'], 6.0, 9.5, 9.5, 11.5],
          'text-max-width': 8,
          'text-allow-overlap': false,
        },
        paint: {
          'text-color': [
            'case',
            ['==', ['get', 'isMaharashtra'], true],
            darkMode ? '#F4F4F2' : '#09090B',
            darkMode ? '#71717A' : '#71717A',
          ],
          'text-halo-color': darkMode ? '#09090B' : '#FFFFFF',
          'text-halo-width': 1.4,
        },
      },
      // State & UT Name Labels
      {
        id: 'india-state-labels',
        type: 'symbol',
        source: 'india-state-labels',
        minzoom: 3.0,
        maxzoom: 8.0,
        layout: {
          visibility: options.showLabels ? 'visible' : 'none',
          'text-field': ['upcase', ['get', 'name']],
          'text-font': ['Noto Sans Bold'],
          'text-size': [
            'interpolate',
            ['linear'],
            ['zoom'],
            3.2,
            ['case', ['==', ['get', 'isMaharashtra'], true], 11, 8.5],
            6.5,
            ['case', ['==', ['get', 'isMaharashtra'], true], 13.5, 10.5],
          ],
          'text-letter-spacing': 0.08,
          'text-max-width': 9,
          'text-allow-overlap': false,
        },
        paint: {
          'text-color': [
            'case',
            ['==', ['get', 'isMaharashtra'], true],
            darkMode ? '#B8F34A' : '#09090B',
            darkMode ? '#A1A1AA' : '#52525B',
          ],
          'text-halo-color': darkMode ? '#09090B' : '#FFFFFF',
          'text-halo-width': 1.6,
        },
      },
    ],
  };
}

export function SupplierMap({
  suppliers,
  selectedDistrict,
  darkMode,
  onSelectSupplier,
  onSelectDistrict,
  heightClass = 'h-[440px] sm:h-[520px]',
}: SupplierMapProps) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const mapRef = useRef<maplibregl.Map | null>(null);
  const markersRef = useRef<maplibregl.Marker[]>([]);
  const onSelectDistrictRef = useRef(onSelectDistrict);
  onSelectDistrictRef.current = onSelectDistrict;

  const [bundle, setBundle] = useState<IndiaBoundaryBundle | null>(null);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [reloadNonce, setReloadNonce] = useState(0);
  const [showStateBorders, setShowStateBorders] = useState(true);
  const [showDistrictBorders, setShowDistrictBorders] = useState(true);
  const [showCorridors, setShowCorridors] = useState(true);
  const [showLabels, setShowLabels] = useState(true);
  const [mobileLayersOpen, setMobileLayersOpen] = useState(false);
  const [activePreset, setActivePreset] = useState<MapScopePreset>('maharashtra');
  const [hoveredRegion, setHoveredRegion] = useState<HoveredRegion | null>(null);
  const [mapReady, setMapReady] = useState(false);

  // Step 1: Load local India TopoJSON AND register in-memory MapLibre Blob worker
  useEffect(() => {
    let cancelled = false;
    setLoadError(null);
    Promise.all([loadIndiaAdminBoundaries(), ensureMapLibreWorkerReady()])
      .then(([data]) => {
        if (!cancelled) setBundle(data);
      })
      .catch((err: unknown) => {
        if (!cancelled) {
          setLoadError(
            err instanceof Error ? err.message : 'Unable to initialize Maharashtra boundary map'
          );
        }
      });
    return () => {
      cancelled = true;
    };
  }, [reloadNonce]);

  // Step 2: Initialize MapLibre GL JS
  useEffect(() => {
    if (!containerRef.current || !bundle) return;

    const initialStyle = buildIndiaMapStyle(darkMode, bundle, {
      showStateBorders,
      showDistrictBorders,
      showCorridors,
      showLabels,
      selectedDistrict,
    });

    const map = new maplibregl.Map({
      container: containerRef.current,
      style: initialStyle,
      center: [76.2, 19.35],
      zoom: 5.8,
      minZoom: 3.0,
      maxZoom: 16,
      attributionControl: { compact: true },
    });

    map.addControl(new maplibregl.NavigationControl({ showCompass: false }), 'top-right');
    mapRef.current = map;

    let hoveredId: string | number | null = null;

    map.on('load', () => {
      setMapReady(true);
    });

    map.on('mousemove', 'india-districts-fill', (e) => {
      const feat = e.features?.[0];
      if (!feat) return;
      if (hoveredId !== null && hoveredId !== feat.id) {
        map.setFeatureState({ source: 'india-districts', id: hoveredId }, { hover: false });
      }
      if (feat.id !== undefined) {
        hoveredId = feat.id;
        map.setFeatureState({ source: 'india-districts', id: hoveredId }, { hover: true });
      }
      const props = feat.properties as Record<string, string | undefined>;
      const displayDistrict = props.displayDistrict || props.district || '';
      const state = props.st_nm || '';
      const indiqDistrict = props.indiqDistrict || displayDistrict;
      const isActive = state === 'Maharashtra' && ACTIVE_INDIQ_DISTRICTS.has(indiqDistrict);
      map.getCanvas().style.cursor = isActive ? 'pointer' : '';
      setHoveredRegion({
        district: displayDistrict,
        state,
        indiqDistrict,
        isActiveIndiqDistrict: isActive,
      });
    });

    map.on('mouseleave', 'india-districts-fill', () => {
      if (hoveredId !== null) {
        map.setFeatureState({ source: 'india-districts', id: hoveredId }, { hover: false });
        hoveredId = null;
      }
      map.getCanvas().style.cursor = '';
      setHoveredRegion(null);
    });

    map.on('click', 'india-districts-fill', (e) => {
      const feat = e.features?.[0];
      if (!feat) return;
      const props = feat.properties as Record<string, string | undefined>;
      const state = props.st_nm || '';
      const indiqDistrict = props.indiqDistrict || props.displayDistrict || '';
      if (state === 'Maharashtra' && ACTIVE_INDIQ_DISTRICTS.has(indiqDistrict)) {
        onSelectDistrictRef.current?.(indiqDistrict);
      }
    });

    return () => {
      setMapReady(false);
      markersRef.current.forEach((m) => m.remove());
      markersRef.current = [];
      map.remove();
      mapRef.current = null;
    };
  }, [bundle]);

  // Step 3: Update style atomically on dark/light theme change
  const prevDarkRef = useRef(darkMode);
  useEffect(() => {
    if (prevDarkRef.current === darkMode) return;
    prevDarkRef.current = darkMode;
    const map = mapRef.current;
    if (!map || !bundle) return;
    map.setStyle(
      buildIndiaMapStyle(darkMode, bundle, {
        showStateBorders,
        showDistrictBorders,
        showCorridors,
        showLabels,
        selectedDistrict,
      })
    );
  }, [darkMode, bundle, showStateBorders, showDistrictBorders, showCorridors, showLabels, selectedDistrict]);

  // Step 4: Toggle State/District/Corridor/Label visibility + selected district highlight
  useEffect(() => {
    const map = mapRef.current;
    if (!map || !mapReady) return;

    const setVis = (id: string, visible: boolean) => {
      if (map.getLayer(id)) {
        map.setLayoutProperty(id, 'visibility', visible ? 'visible' : 'none');
      }
    };

    setVis('india-states-line', showStateBorders);
    setVis('india-districts-line', showDistrictBorders);
    setVis('mh-districts-line', showDistrictBorders);
    setVis('mh-corridors-casing', showCorridors);
    setVis('mh-corridors-line', showCorridors);
    setVis('india-state-labels', showLabels);
    setVis('india-district-labels', showLabels && showDistrictBorders);

    if (map.getLayer('india-district-selected-fill')) {
      const highlightKey =
        selectedDistrict === 'Navi Mumbai'
          ? 'Thane'
          : selectedDistrict === 'Mumbai City' || selectedDistrict === 'Mumbai Suburban'
            ? 'Mumbai'
            : selectedDistrict;
      map.setFilter(
        'india-district-selected-fill',
        selectedDistrict !== 'All'
          ? [
              'all',
              ['==', ['get', 'st_nm'], 'Maharashtra'],
              ['==', ['get', 'indiqDistrict'], highlightKey],
            ]
          : ['==', ['get', 'indiqDistrict'], '___NONE___']
      );
    }
  }, [showStateBorders, showDistrictBorders, showCorridors, showLabels, selectedDistrict, mapReady]);

  const {
    lat: userLat,
    lng: userLng,
    label: userLabel,
    source: locationSource,
    radiusKm,
  } = useUserLocation();
  const hasSpecificLocation = locationSource !== 'default';

  // Live GPS Radius Ring Layer (shown only once user enables GPS or picks a specific district/MIDC)
  useEffect(() => {
    const map = mapRef.current;
    if (!map || !mapReady) return;
    const circleData: GeoJSON.FeatureCollection = hasSpecificLocation
      ? buildRadiusCircleGeoJson(userLat, userLng, radiusKm)
      : { type: 'FeatureCollection', features: [] };
    const existing = map.getSource('user-gps-radius') as maplibregl.GeoJSONSource | undefined;
    if (existing) {
      existing.setData(circleData);
    } else {
      map.addSource('user-gps-radius', { type: 'geojson', data: circleData });
      map.addLayer({
        id: 'user-gps-radius-fill',
        type: 'fill',
        source: 'user-gps-radius',
        paint: {
          'fill-color': '#B8F34A',
          'fill-opacity': darkMode ? 0.12 : 0.18,
        },
      });
      map.addLayer({
        id: 'user-gps-radius-line',
        type: 'line',
        source: 'user-gps-radius',
        paint: {
          'line-color': darkMode ? '#B8F34A' : '#3F6212',
          'line-width': 2,
          'line-dasharray': [3, 2],
        },
      });
    }
  }, [userLat, userLng, radiusKm, hasSpecificLocation, mapReady, darkMode]);

  // Step 5: Plot user location marker, MIDC anchors & supplier pins
  useEffect(() => {
    const map = mapRef.current;
    if (!map || !bundle) return;

    markersRef.current.forEach((m) => m.remove());
    markersRef.current = [];

    // User's live GPS / Selected Plant Location marker (only when user picked a location or enabled GPS)
    if (hasSpecificLocation) {
      const userPin = document.createElement('div');
      userPin.style.width = '16px';
      userPin.style.height = '16px';
      userPin.style.borderRadius = '9999px';
      userPin.style.backgroundColor = '#B8F34A';
      userPin.style.border = '3px solid #09090B';
      userPin.style.boxShadow = '0 0 0 4px rgba(184, 243, 74, 0.35)';
      userPin.title = `${userLabel} (${radiusKm} km radius)`;
      const userPopup = new maplibregl.Popup({ offset: 14, closeButton: false }).setText(
        `Your Location · ${userLabel} (${radiusKm} km radius)`
      );
      const userMarker = new maplibregl.Marker({ element: userPin })
        .setLngLat([userLng, userLat])
        .setPopup(userPopup)
        .addTo(map);
      markersRef.current.push(userMarker);
    }

    // Verified MIDC zone anchors
    for (const area of MAHARASHTRA_INDUSTRIAL_AREAS) {
      if (selectedDistrict !== 'All' && area.district !== selectedDistrict) continue;
      const el = document.createElement('div');
      el.style.width = '7px';
      el.style.height = '7px';
      el.style.borderRadius = '9999px';
      el.style.backgroundColor = darkMode ? '#A1A1AA' : '#52525B';
      el.style.border = `1.5px solid ${darkMode ? '#09090B' : '#FFFFFF'}`;
      el.style.cursor = 'pointer';
      el.title = `${area.name} (${area.district})`;

      const popupNode = document.createElement('div');
      popupNode.style.fontFamily = "'Plus Jakarta Sans', sans-serif";
      popupNode.style.fontSize = '12px';
      popupNode.style.lineHeight = '1.45';

      const nameEl = document.createElement('div');
      nameEl.style.fontWeight = '600';
      nameEl.textContent = area.name;
      popupNode.appendChild(nameEl);

      const subEl = document.createElement('div');
      subEl.style.opacity = '0.78';
      subEl.style.fontSize = '11px';
      subEl.textContent = `${area.city}, ${area.district}${area.corridorLabel ? ` · ${area.corridorLabel}` : ''}`;
      popupNode.appendChild(subEl);

      const sectorsEl = document.createElement('div');
      sectorsEl.style.marginTop = '4px';
      sectorsEl.style.fontSize = '11px';
      sectorsEl.style.fontFamily = "'DM Sans', 'Plus Jakarta Sans', sans-serif";
      sectorsEl.style.opacity = '0.8';
      sectorsEl.textContent = area.primarySectors.join(' · ');
      popupNode.appendChild(sectorsEl);

      const popup = new maplibregl.Popup({ offset: 12, closeButton: false }).setDOMContent(popupNode);

      const marker = new maplibregl.Marker({ element: el })
        .setLngLat([area.lng, area.lat])
        .setPopup(popup)
        .addTo(map);
      markersRef.current.push(marker);
    }

    // Supplier, participating factory & repair shop markers
    for (const sup of suppliers) {
      const isFactory = sup.entityType === 'participating_factory';
      const isRepairShop = sup.entityType === 'repair_shop';
      const el = document.createElement('button');
      el.type = 'button';
      el.setAttribute('aria-label', `${sup.businessName}${sup.isDemo ? ' (Demo record)' : ''}`);
      el.style.width = isFactory || isRepairShop ? '13px' : '12px';
      el.style.height = isFactory || isRepairShop ? '13px' : '12px';
      el.style.borderRadius = isFactory ? '2px' : isRepairShop ? '3px' : '9999px';
      if (isFactory) {
        el.style.backgroundColor = '#F59E0B';
      } else if (isRepairShop) {
        el.style.backgroundColor = '#10B981';
      } else if (sup.isDemo) {
        el.style.backgroundColor = darkMode ? '#F4F4F2' : '#09090B';
      } else {
        el.style.backgroundColor = '#B8F34A';
      }
      el.style.border = `2px solid ${sup.isDemo ? '#F59E0B' : '#09090B'}`;
      el.style.boxShadow = '0 1px 4px rgba(9, 9, 11, 0.4)';
      el.style.cursor = 'pointer';

      const popupNode = document.createElement('div');
      popupNode.style.fontFamily = "'Plus Jakarta Sans', sans-serif";
      popupNode.style.fontSize = '12px';
      popupNode.style.minWidth = '210px';

      const headerRow = document.createElement('div');
      headerRow.style.display = 'flex';
      headerRow.style.alignItems = 'center';
      headerRow.style.justifyContent = 'space-between';
      headerRow.style.gap = '6px';
      headerRow.style.marginBottom = '3px';

      const title = document.createElement('div');
      title.style.fontWeight = '600';
      title.textContent = sup.businessName;
      headerRow.appendChild(title);

      const tag = document.createElement('span');
      tag.style.fontFamily = "'DM Sans', 'Plus Jakarta Sans', sans-serif";
      tag.style.fontSize = '10px';
      tag.style.padding = '1px 5px';
      tag.style.borderRadius = '3px';
      tag.style.whiteSpace = 'nowrap';
      if (sup.isDemo) {
        tag.textContent = 'DEMO';
        tag.style.backgroundColor = 'rgba(245, 158, 11, 0.18)';
        tag.style.color = '#D97706';
        tag.style.border = '1px solid rgba(245, 158, 11, 0.45)';
      } else {
        tag.textContent = `L${sup.verificationLevel}`;
        tag.style.backgroundColor = 'rgba(184, 243, 74, 0.22)';
        tag.style.color = darkMode ? '#B8F34A' : '#365314';
        tag.style.border = '1px solid rgba(101, 163, 13, 0.4)';
      }
      headerRow.appendChild(tag);
      popupNode.appendChild(headerRow);

      const meta = document.createElement('div');
      meta.style.opacity = '0.8';
      meta.style.fontSize = '11px';
      meta.style.marginBottom = '6px';
      meta.textContent = `${sup.industrialAreaName}, ${sup.district}${sup.corridorLabel ? ` · ${sup.corridorLabel}` : ''}`;
      popupNode.appendChild(meta);

      const cats = document.createElement('div');
      cats.style.fontSize = '11px';
      cats.style.fontFamily = "'DM Sans', 'Plus Jakarta Sans', sans-serif";
      cats.style.opacity = '0.85';
      cats.style.marginBottom = '8px';
      cats.textContent = sup.categoriesSupplied.slice(0, 3).join(' · ');
      popupNode.appendChild(cats);

      if (onSelectSupplier) {
        const btn = document.createElement('button');
        btn.type = 'button';
        btn.textContent = 'Inspect Supplier Profile →';
        btn.style.fontSize = '11px';
        btn.style.fontWeight = '600';
        btn.style.fontFamily = "'DM Sans', 'Plus Jakarta Sans', sans-serif";
        btn.style.color = darkMode ? '#B8F34A' : '#09090B';
        btn.style.textDecoration = 'underline';
        btn.style.cursor = 'pointer';
        btn.onclick = () => onSelectSupplier(sup);
        popupNode.appendChild(btn);
      }

      const popup = new maplibregl.Popup({ offset: 14 }).setDOMContent(popupNode);

      const marker = new maplibregl.Marker({ element: el })
        .setLngLat([sup.lng, sup.lat])
        .setPopup(popup)
        .addTo(map);
      markersRef.current.push(marker);
    }

    if (selectedDistrict !== 'All') {
      const areas = MAHARASHTRA_INDUSTRIAL_AREAS.filter((a) => a.district === selectedDistrict);
      if (areas.length > 0) {
        const avgLat = areas.reduce((acc, a) => acc + a.lat, 0) / areas.length;
        const avgLng = areas.reduce((acc, a) => acc + a.lng, 0) / areas.length;
        const latSpan = Math.max(...areas.map((a) => a.lat)) - Math.min(...areas.map((a) => a.lat));
        const zoom = latSpan > 0.6 ? 8.4 : latSpan > 0.2 ? 9.8 : 10.4;
        setActivePreset('maharashtra');
        map.flyTo({ center: [avgLng, avgLat], zoom, duration: 750 });
      }
    } else if (activePreset === 'maharashtra') {
      map.flyTo({ center: [76.2, 19.35], zoom: 5.8, duration: 750 });
    }
  }, [suppliers, selectedDistrict, onSelectSupplier, bundle, darkMode, userLat, userLng, userLabel, radiusKm, hasSpecificLocation]);

  const flyToPreset = (preset: MapScopePreset) => {
    setActivePreset(preset);
    const map = mapRef.current;
    if (!map) return;
    if (preset === 'nearby' && hasSpecificLocation) {
      const zoom = radiusKm <= 15 ? 11.2 : radiusKm <= 35 ? 10.1 : radiusKm <= 65 ? 9.2 : 8.5;
      map.flyTo({ center: [userLng, userLat], zoom, duration: 750 });
    } else if (preset === 'india') {
      map.fitBounds(
        [
          [68.0, 6.5],
          [97.5, 37.2],
        ],
        { padding: 24, duration: 750 }
      );
    } else {
      map.fitBounds(
        [
          [72.55, 15.6],
          [80.95, 22.1],
        ],
        { padding: 24, duration: 750 }
      );
    }
  };

  return (
    <div className="rounded-lg overflow-hidden border border-[#09090B]/12 dark:border-[#F4F4F2]/12 bg-white dark:bg-[#09090B]">
      {/* Dedicated Top Toolbar (mobile-safe, never covers map canvas) */}
      <div className="px-3 py-2.5 border-b border-[#09090B]/10 dark:border-[#F4F4F2]/10 bg-[#F4F4F2]/80 dark:bg-[#111114] flex flex-wrap items-center justify-between gap-2.5 text-xs">
        <div className="inline-flex rounded-md bg-white dark:bg-[#18181B] border border-[#09090B]/12 dark:border-[#F4F4F2]/12 overflow-hidden">
          {[
            ['maharashtra', 'All 36 Districts'],
            ['nearby', hasSpecificLocation ? `Near Me (${radiusKm} km)` : 'State Center'],
            ['india', 'India View'],
          ].map(([id, label], idx) => (
            <button
              key={id}
              type="button"
              onClick={() => flyToPreset(id as MapScopePreset)}
              className={`px-2.5 py-1.5 font-mono text-[11px] font-medium cursor-pointer transition-colors whitespace-nowrap ${
                idx > 0 ? 'border-l border-[#09090B]/10 dark:border-[#F4F4F2]/10' : ''
              } ${
                activePreset === id
                  ? 'bg-[#09090B] text-[#F4F4F2] dark:bg-[#B8F34A] dark:text-[#09090B] font-semibold'
                  : 'text-zinc-600 dark:text-[#A1A1AA] hover:text-[#09090B] dark:hover:text-[#F4F4F2]'
              }`}
            >
              {label}
            </button>
          ))}
        </div>

        {/* Mobile layers collapse trigger */}
        <button
          type="button"
          onClick={() => setMobileLayersOpen((v) => !v)}
          className="sm:hidden inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-md bg-white dark:bg-[#18181B] border border-[#09090B]/12 dark:border-[#F4F4F2]/12 font-mono text-[11px] text-[#09090B] dark:text-[#F4F4F2] cursor-pointer"
        >
          <Layers className="w-3.5 h-3.5" />
          Layers
        </button>

        {/* Layer Controls */}
        <div
          className={`${
            mobileLayersOpen ? 'flex w-full pt-1' : 'hidden sm:flex'
          } flex-wrap items-center gap-3 text-zinc-700 dark:text-[#A1A1AA] font-mono text-[11px]`}
        >
          <label className="inline-flex items-center gap-1.5 cursor-pointer select-none">
            <input
              type="checkbox"
              checked={showCorridors}
              onChange={(e) => setShowCorridors(e.target.checked)}
              className="rounded border-zinc-400 accent-[#09090B] dark:accent-[#B8F34A]"
            />
            <span>Corridors</span>
          </label>
          <label className="inline-flex items-center gap-1.5 cursor-pointer select-none">
            <input
              type="checkbox"
              checked={showDistrictBorders}
              onChange={(e) => setShowDistrictBorders(e.target.checked)}
              className="rounded border-zinc-400 accent-[#09090B] dark:accent-[#B8F34A]"
            />
            <span>Districts ({bundle?.districtCount ?? 726})</span>
          </label>
          <label className="inline-flex items-center gap-1.5 cursor-pointer select-none">
            <input
              type="checkbox"
              checked={showStateBorders}
              onChange={(e) => setShowStateBorders(e.target.checked)}
              className="rounded border-zinc-400 accent-[#09090B] dark:accent-[#B8F34A]"
            />
            <span>States ({bundle?.stateCount ?? 36})</span>
          </label>
          <label className="inline-flex items-center gap-1.5 cursor-pointer select-none">
            <input
              type="checkbox"
              checked={showLabels}
              onChange={(e) => setShowLabels(e.target.checked)}
              className="rounded border-zinc-400 accent-[#09090B] dark:accent-[#B8F34A]"
            />
            <span>Labels</span>
          </label>
        </div>
      </div>

      {/* Map Canvas */}
      <div className="relative bg-[#EAEAE5] dark:bg-[#09090B]">
        {!bundle && !loadError && (
          <div
            className={`w-full ${heightClass} flex flex-col items-center justify-center gap-2 text-xs font-mono text-zinc-600 dark:text-[#A1A1AA]`}
          >
            <div className="w-6 h-6 rounded-full border-2 border-[#09090B]/20 dark:border-[#B8F34A]/30 border-t-[#09090B] dark:border-t-[#B8F34A] animate-spin" />
            <span>Loading India National, State (36) &amp; District (726) boundaries...</span>
          </div>
        )}
        {loadError && (
          <div
            className={`w-full ${heightClass} flex flex-col items-center justify-center gap-3 text-xs text-rose-600 dark:text-rose-400 p-6 text-center`}
          >
            <span>{loadError}</span>
            <button
              type="button"
              onClick={() => setReloadNonce((n) => n + 1)}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md border border-[#09090B]/15 dark:border-[#F4F4F2]/20 text-[#09090B] dark:text-[#F4F4F2] font-mono cursor-pointer"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              Retry Map Load
            </button>
          </div>
        )}
        <div ref={containerRef} className={`w-full ${heightClass} ${!bundle ? 'hidden' : ''}`} />

        {/* Compact Hover District / State Inspector HUD */}
        {hoveredRegion && (
          <div className="absolute top-3 left-3 bg-[#F4F4F2]/95 dark:bg-[#09090B]/95 border border-[#09090B]/15 dark:border-[#F4F4F2]/18 rounded-md px-3 py-1.5 text-xs pointer-events-none">
            <div className="font-semibold text-[#09090B] dark:text-[#F4F4F2]">
              {hoveredRegion.district} District
            </div>
            <div className="font-mono text-[11px] text-zinc-600 dark:text-[#A1A1AA]">
              {hoveredRegion.state}
              {hoveredRegion.isActiveIndiqDistrict ? ' · Click to filter' : ''}
            </div>
          </div>
        )}

        {/* Non-blocking empty-filter notice */}
        {bundle && suppliers.length === 0 && (
          <div className="absolute bottom-3 left-3 bg-[#09090B]/90 text-[#F4F4F2] border border-[#F4F4F2]/15 rounded-md px-3 py-1.5 text-xs font-mono">
            No supplier pins match current filters · MIDC zone anchors remain visible
          </div>
        )}
      </div>

      {/* Dedicated Bottom Legend Bar */}
      <div className="px-3 py-2 border-t border-[#09090B]/10 dark:border-[#F4F4F2]/10 bg-[#F4F4F2]/80 dark:bg-[#111114] text-[11px] font-mono flex flex-wrap items-center gap-x-4 gap-y-1.5 text-zinc-700 dark:text-[#A1A1AA]">
        <span className="inline-flex items-center gap-1.5">
          <span className="w-3 h-3 rounded-full bg-[#B8F34A] border-2 border-[#09090B] inline-block" />
          Your Location ({radiusKm} km)
        </span>
        <span className="inline-flex items-center gap-1.5">
          <span className="w-2.5 h-2.5 rounded-full bg-[#09090B] dark:bg-[#F4F4F2] border-2 border-[#F59E0B] inline-block" />
          Local Dealer
        </span>
        <span className="inline-flex items-center gap-1.5">
          <span className="w-2.5 h-2.5 rounded-[2px] bg-[#F59E0B] border border-[#09090B] inline-block" />
          Factory Surplus
        </span>
        <span className="inline-flex items-center gap-1.5">
          <span className="w-2.5 h-2.5 rounded-[3px] bg-[#10B981] border border-[#09090B] inline-block" />
          Repair Bay
        </span>
        <span className="inline-flex items-center gap-1.5">
          <span className="w-2 h-2 rounded-full bg-zinc-500 inline-block" />
          MIDC / MIHAN Hub
        </span>
      </div>
    </div>
  );
}
