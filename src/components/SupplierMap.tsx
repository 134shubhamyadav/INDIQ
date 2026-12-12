import { useEffect, useRef, useState } from 'react';
import * as maplibregl from 'maplibre-gl';
import { MAHARASHTRA_DISTRICTS, MAHARASHTRA_INDUSTRIAL_AREAS } from '../data/maharashtraAreas';
import {
  ensureMapLibreWorkerReady,
  loadIndiaAdminBoundaries,
  type IndiaBoundaryBundle,
} from '../lib/indiaGeoData';
import type { SupplierProfile } from '../types/indiq';

interface SupplierMapProps {
  suppliers: SupplierProfile[];
  selectedDistrict: string;
  darkMode: boolean;
  onSelectSupplier?: (supplier: SupplierProfile) => void;
  onSelectDistrict?: (district: string) => void;
  heightClass?: string;
}

type MapScopePreset = 'maharashtra' | 'india' | 'mmr';

interface HoveredRegion {
  district: string;
  state: string;
  indiqDistrict: string;
  isActiveIndiqDistrict: boolean;
}

const ACTIVE_INDIQ_DISTRICTS = new Set(MAHARASHTRA_DISTRICTS);

function buildIndiaMapStyle(
  darkMode: boolean,
  bundle: IndiaBoundaryBundle,
  options: {
    showStateBorders: boolean;
    showDistrictBorders: boolean;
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
    options.selectedDistrict === 'Navi Mumbai' ? 'Thane' : options.selectedDistrict;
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
          'background-color': darkMode ? '#071324' : '#DCEBF7',
        },
      },
      {
        id: 'esri-basemap-layer',
        type: 'raster',
        source: 'esri-basemap',
        minzoom: 0,
        maxzoom: 19,
        paint: {
          'raster-opacity': darkMode ? 0.78 : 0.88,
        },
      },
      // India 36 States & UTs land fill (high opacity at country/state zoom cleanly masks foreign lines; fades at street zoom)
      {
        id: 'india-states-fill',
        type: 'fill',
        source: 'india-states',
        paint: {
          'fill-color': [
            'case',
            ['==', ['get', 'isMaharashtra'], true],
            darkMode ? '#16325C' : '#DBEAFE',
            darkMode ? '#0F1D35' : '#F8FAFC',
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
            0.16,
          ],
        },
      },
      // Interactive district hit-test + hover highlight
      {
        id: 'india-districts-fill',
        type: 'fill',
        source: 'india-districts',
        paint: {
          'fill-color': darkMode ? '#38BDF8' : '#0284C7',
          'fill-opacity': [
            'case',
            ['boolean', ['feature-state', 'hover'], false],
            0.24,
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
          'fill-color': darkMode ? '#38BDF8' : '#0284C7',
          'fill-opacity': 0.25,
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
          'line-color': darkMode ? '#334155' : '#94A3B8',
          'line-width': ['interpolate', ['linear'], ['zoom'], 3.5, 0.45, 7, 0.9, 10, 1.3],
          'line-opacity': ['interpolate', ['linear'], ['zoom'], 3.5, 0.65, 6, 0.85],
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
          'line-color': darkMode ? '#38BDF8' : '#0284C7',
          'line-width': ['interpolate', ['linear'], ['zoom'], 5, 1.0, 8, 1.6, 11, 2.1],
          'line-opacity': 0.85,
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
          'line-color': darkMode ? '#94A3B8' : '#334155',
          'line-width': ['interpolate', ['linear'], ['zoom'], 3.2, 1.15, 6, 1.75, 9, 2.25],
          'line-opacity': 0.95,
        },
      },
      // Official India National Outer International Boundary (halo + crisp bold line)
      {
        id: 'india-national-halo',
        type: 'line',
        source: 'india-national-border',
        paint: {
          'line-color': darkMode ? '#020617' : '#FFFFFF',
          'line-width': ['interpolate', ['linear'], ['zoom'], 3.2, 4.2, 7, 5.4],
          'line-opacity': 0.85,
        },
      },
      {
        id: 'india-national-border',
        type: 'line',
        source: 'india-national-border',
        paint: {
          'line-color': darkMode ? '#38BDF8' : '#0F2C59',
          'line-width': ['interpolate', ['linear'], ['zoom'], 3.2, 2.2, 7, 3.0],
          'line-opacity': 1,
        },
      },
      // District Name Labels (726 districts, shown on zoom >= 6.0)
      {
        id: 'india-district-labels',
        type: 'symbol',
        source: 'india-district-labels',
        minzoom: 6.0,
        layout: {
          visibility: options.showLabels && options.showDistrictBorders ? 'visible' : 'none',
          'text-field': ['get', 'name'],
          'text-font': ['Noto Sans Regular'],
          'text-size': ['interpolate', ['linear'], ['zoom'], 6.0, 9.5, 9.5, 12],
          'text-max-width': 8,
          'text-allow-overlap': false,
        },
        paint: {
          'text-color': [
            'case',
            ['==', ['get', 'isMaharashtra'], true],
            darkMode ? '#BAE6FD' : '#0C4A6E',
            darkMode ? '#94A3B8' : '#475569',
          ],
          'text-halo-color': darkMode ? '#071324' : '#FFFFFF',
          'text-halo-width': 1.4,
        },
      },
      // State & UT Name Labels (36 states & UTs)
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
            ['case', ['==', ['get', 'isMaharashtra'], true], 14, 11],
          ],
          'text-letter-spacing': 0.05,
          'text-max-width': 9,
          'text-allow-overlap': false,
        },
        paint: {
          'text-color': [
            'case',
            ['==', ['get', 'isMaharashtra'], true],
            darkMode ? '#38BDF8' : '#0F2C59',
            darkMode ? '#CBD5E1' : '#1E293B',
          ],
          'text-halo-color': darkMode ? '#071324' : '#FFFFFF',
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
  heightClass = 'h-[460px] sm:h-[520px]',
}: SupplierMapProps) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const mapRef = useRef<maplibregl.Map | null>(null);
  const markersRef = useRef<maplibregl.Marker[]>([]);
  const onSelectDistrictRef = useRef(onSelectDistrict);
  onSelectDistrictRef.current = onSelectDistrict;

  const [bundle, setBundle] = useState<IndiaBoundaryBundle | null>(null);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [showStateBorders, setShowStateBorders] = useState(true);
  const [showDistrictBorders, setShowDistrictBorders] = useState(true);
  const [showLabels, setShowLabels] = useState(true);
  const [activePreset, setActivePreset] = useState<MapScopePreset>('maharashtra');
  const [hoveredRegion, setHoveredRegion] = useState<HoveredRegion | null>(null);
  const [mapReady, setMapReady] = useState(false);

  // Step 1: Load local India TopoJSON AND register in-memory MapLibre Blob worker before Map creation
  useEffect(() => {
    let cancelled = false;
    Promise.all([loadIndiaAdminBoundaries(), ensureMapLibreWorkerReady()])
      .then(([data]) => {
        if (!cancelled) setBundle(data);
      })
      .catch((err: unknown) => {
        if (!cancelled) {
          setLoadError(err instanceof Error ? err.message : 'Unable to initialize India boundary map');
        }
      });
    return () => {
      cancelled = true;
    };
  }, []);

  // Step 2: Initialize MapLibre GL JS with all India boundary layers baked directly into the style
  useEffect(() => {
    if (!containerRef.current || !bundle) return;

    const initialStyle = buildIndiaMapStyle(darkMode, bundle, {
      showStateBorders,
      showDistrictBorders,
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

  // Step 3: Update style atomically on dark/light theme change (all India layers included)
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
        showLabels,
        selectedDistrict,
      })
    );
  }, [darkMode, bundle, showStateBorders, showDistrictBorders, showLabels, selectedDistrict]);

  // Step 4: Toggle State/District border & label visibility + selected district highlight
  useEffect(() => {
    const map = mapRef.current;
    if (!map || !mapReady) return;

    if (map.getLayer('india-states-line')) {
      map.setLayoutProperty(
        'india-states-line',
        'visibility',
        showStateBorders ? 'visible' : 'none'
      );
    }
    if (map.getLayer('india-districts-line')) {
      map.setLayoutProperty(
        'india-districts-line',
        'visibility',
        showDistrictBorders ? 'visible' : 'none'
      );
    }
    if (map.getLayer('mh-districts-line')) {
      map.setLayoutProperty(
        'mh-districts-line',
        'visibility',
        showDistrictBorders ? 'visible' : 'none'
      );
    }
    if (map.getLayer('india-state-labels')) {
      map.setLayoutProperty('india-state-labels', 'visibility', showLabels ? 'visible' : 'none');
    }
    if (map.getLayer('india-district-labels')) {
      map.setLayoutProperty(
        'india-district-labels',
        'visibility',
        showLabels && showDistrictBorders ? 'visible' : 'none'
      );
    }
    if (map.getLayer('india-district-selected-fill')) {
      const highlightKey = selectedDistrict === 'Navi Mumbai' ? 'Thane' : selectedDistrict;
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
  }, [showStateBorders, showDistrictBorders, showLabels, selectedDistrict, mapReady]);

  // Step 5: Plot MIDC anchors + suppliers & handle district camera zoom
  useEffect(() => {
    const map = mapRef.current;
    if (!map || !bundle) return;

    markersRef.current.forEach((m) => m.remove());
    markersRef.current = [];

    for (const area of MAHARASHTRA_INDUSTRIAL_AREAS) {
      if (selectedDistrict !== 'All' && area.district !== selectedDistrict) continue;
      const el = document.createElement('div');
      el.className =
        'w-2 h-2 rounded-full bg-slate-700/90 border border-white shadow-xs cursor-pointer';
      el.title = `${area.name} (${area.district})`;

      const popup = new maplibregl.Popup({ offset: 12, closeButton: false }).setHTML(
        `<div style="font-family: 'Public Sans', sans-serif; font-size: 12px; line-height: 1.4;">
          <div style="font-weight: 700;">${area.name}</div>
          <div style="opacity: 0.8;">${area.city}, ${area.district}${area.corridorLabel ? ` · ${area.corridorLabel}` : ''}</div>
          <div style="margin-top: 4px; font-size: 11px; opacity: 0.75;">${area.primarySectors.join(' · ')}</div>
        </div>`
      );

      const marker = new maplibregl.Marker({ element: el })
        .setLngLat([area.lng, area.lat])
        .setPopup(popup)
        .addTo(map);
      markersRef.current.push(marker);
    }

    for (const sup of suppliers) {
      const isFactory = sup.entityType === 'participating_factory';
      const el = document.createElement('button');
      el.type = 'button';
      el.setAttribute('aria-label', sup.businessName);
      el.style.width = isFactory ? '14px' : '12px';
      el.style.height = isFactory ? '14px' : '12px';
      el.style.borderRadius = isFactory ? '3px' : '9999px';
      el.style.backgroundColor = isFactory ? '#D97706' : '#0284C7';
      el.style.border = '2px solid #FFFFFF';
      el.style.boxShadow = '0 1px 4px rgba(15, 23, 42, 0.35)';
      el.style.cursor = 'pointer';

      const popupNode = document.createElement('div');
      popupNode.style.fontFamily = "'Public Sans', sans-serif";
      popupNode.style.fontSize = '12px';
      popupNode.style.minWidth = '200px';

      const title = document.createElement('div');
      title.style.fontWeight = '700';
      title.style.marginBottom = '2px';
      title.textContent = sup.businessName;
      popupNode.appendChild(title);

      const meta = document.createElement('div');
      meta.style.opacity = '0.8';
      meta.style.marginBottom = '6px';
      meta.textContent = `${sup.industrialAreaName}, ${sup.district}${sup.corridorLabel ? ` · ${sup.corridorLabel}` : ''} · Level ${sup.verificationLevel}${sup.isDemo ? ' · DEMO' : ''}`;
      popupNode.appendChild(meta);

      const cats = document.createElement('div');
      cats.style.fontSize = '11px';
      cats.style.opacity = '0.85';
      cats.style.marginBottom = '8px';
      cats.textContent = sup.categoriesSupplied.slice(0, 3).join(' · ');
      popupNode.appendChild(cats);

      if (onSelectSupplier) {
        const btn = document.createElement('button');
        btn.type = 'button';
        btn.textContent = 'Inspect Profile →';
        btn.style.fontSize = '11px';
        btn.style.fontWeight = '600';
        btn.style.color = '#0284C7';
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
        const zoom = latSpan > 0.6 ? 8.4 : latSpan > 0.2 ? 9.9 : 10.5;
        setActivePreset('maharashtra');
        map.flyTo({ center: [avgLng, avgLat], zoom, duration: 750 });
      }
    } else if (activePreset === 'maharashtra') {
      map.flyTo({ center: [76.2, 19.35], zoom: 5.8, duration: 750 });
    }
  }, [suppliers, selectedDistrict, onSelectSupplier, bundle]);

  const flyToPreset = (preset: MapScopePreset) => {
    setActivePreset(preset);
    const map = mapRef.current;
    if (!map) return;
    if (preset === 'india') {
      map.fitBounds(
        [
          [68.0, 6.5],
          [97.5, 37.2],
        ],
        { padding: 24, duration: 800 }
      );
    } else if (preset === 'mmr') {
      map.flyTo({ center: [72.98, 19.12], zoom: 9.6, duration: 800 });
    } else {
      map.fitBounds(
        [
          [72.55, 15.6],
          [80.95, 22.1],
        ],
        { padding: 24, duration: 800 }
      );
    }
  };

  return (
    <div className="rounded-xl overflow-hidden border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0F172A]">
      {/* Dedicated Top Toolbar (never covers map canvas on mobile or desktop) */}
      <div className="px-3 py-2.5 border-b border-slate-200 dark:border-slate-800 bg-slate-50/90 dark:bg-[#0B1220] flex flex-wrap items-center justify-between gap-2.5 text-xs">
        <div className="inline-flex rounded-lg bg-white dark:bg-[#111A2E] border border-slate-200 dark:border-slate-700 overflow-hidden">
          <button
            type="button"
            onClick={() => flyToPreset('india')}
            className={`px-2.5 py-1.5 font-semibold cursor-pointer transition-colors whitespace-nowrap ${
              activePreset === 'india'
                ? 'bg-[#0F2C59] text-white dark:bg-[#0284C7]'
                : 'text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800'
            }`}
          >
            All India
          </button>
          <button
            type="button"
            onClick={() => flyToPreset('maharashtra')}
            className={`px-2.5 py-1.5 font-semibold cursor-pointer transition-colors border-l border-slate-200 dark:border-slate-700 whitespace-nowrap ${
              activePreset === 'maharashtra'
                ? 'bg-[#0F2C59] text-white dark:bg-[#0284C7]'
                : 'text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800'
            }`}
          >
            Maharashtra
          </button>
          <button
            type="button"
            onClick={() => flyToPreset('mmr')}
            className={`px-2.5 py-1.5 font-semibold cursor-pointer transition-colors border-l border-slate-200 dark:border-slate-700 whitespace-nowrap ${
              activePreset === 'mmr'
                ? 'bg-[#0F2C59] text-white dark:bg-[#0284C7]'
                : 'text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800'
            }`}
          >
            Mumbai–Thane–Navi Mumbai
          </button>
        </div>

        <div className="flex flex-wrap items-center gap-3 text-slate-700 dark:text-slate-200">
          <label className="inline-flex items-center gap-1.5 cursor-pointer select-none">
            <input
              type="checkbox"
              checked={showStateBorders}
              onChange={(e) => setShowStateBorders(e.target.checked)}
              className="rounded border-slate-300 text-[#0284C7]"
            />
            <span>States ({bundle?.stateCount ?? 36})</span>
          </label>
          <label className="inline-flex items-center gap-1.5 cursor-pointer select-none">
            <input
              type="checkbox"
              checked={showDistrictBorders}
              onChange={(e) => setShowDistrictBorders(e.target.checked)}
              className="rounded border-slate-300 text-[#0284C7]"
            />
            <span>Districts ({bundle?.districtCount ?? 726})</span>
          </label>
          <label className="inline-flex items-center gap-1.5 cursor-pointer select-none">
            <input
              type="checkbox"
              checked={showLabels}
              onChange={(e) => setShowLabels(e.target.checked)}
              className="rounded border-slate-300 text-[#0284C7]"
            />
            <span>Labels</span>
          </label>
        </div>
      </div>

      {/* Unobstructed Map Canvas */}
      <div className="relative bg-[#DCEBF7] dark:bg-[#071324]">
        {!bundle && !loadError && (
          <div
            className={`w-full ${heightClass} flex items-center justify-center text-xs font-mono text-slate-600 dark:text-slate-300`}
          >
            Loading India National, State (36) &amp; District (726) boundaries...
          </div>
        )}
        {loadError && (
          <div
            className={`w-full ${heightClass} flex items-center justify-center text-xs text-rose-600 dark:text-rose-400 p-4 text-center`}
          >
            {loadError}
          </div>
        )}
        <div
          ref={containerRef}
          className={`w-full ${heightClass} ${!bundle ? 'hidden' : ''}`}
        />

        {/* Compact Hover District / State Inspector HUD */}
        {hoveredRegion && (
          <div className="absolute top-3 left-3 bg-white/95 dark:bg-[#0F172A]/95 backdrop-blur-sm border border-slate-200 dark:border-slate-700 rounded-lg px-3 py-1.5 text-xs shadow-sm pointer-events-none">
            <div className="font-semibold text-[#0F172A] dark:text-white">
              {hoveredRegion.district} District
            </div>
            <div className="font-mono text-[11px] text-slate-500 dark:text-slate-400">
              {hoveredRegion.state}
              {hoveredRegion.isActiveIndiqDistrict ? ' · Click to filter' : ''}
            </div>
          </div>
        )}
      </div>

      {/* Dedicated Bottom Legend Bar (clean, never blocks India map on mobile) */}
      <div className="px-3 py-2 border-t border-slate-200 dark:border-slate-800 bg-slate-50/90 dark:bg-[#0B1220] text-xs flex flex-wrap items-center gap-x-4 gap-y-1.5 text-slate-700 dark:text-slate-200">
        <span className="inline-flex items-center gap-1.5 font-semibold">
          <span className="w-4 h-[2.5px] bg-[#0F2C59] dark:bg-[#38BDF8] inline-block" />
          India Border
        </span>
        <span className="inline-flex items-center gap-1.5">
          <span className="w-4 h-[1.5px] bg-slate-600 dark:bg-slate-400 inline-block" />
          States &amp; UTs (36)
        </span>
        <span className="inline-flex items-center gap-1.5">
          <span className="w-4 h-[1px] bg-[#0284C7] dark:bg-[#38BDF8] inline-block" />
          Districts (726)
        </span>
        <span className="inline-flex items-center gap-1.5">
          <span className="w-2.5 h-2.5 rounded-full bg-[#0284C7] inline-block" />
          Supplier / Dealer
        </span>
        <span className="inline-flex items-center gap-1.5">
          <span className="w-2.5 h-2.5 rounded-[2px] bg-[#D97706] inline-block" />
          Factory Surplus
        </span>
        <span className="inline-flex items-center gap-1.5">
          <span className="w-2 h-2 rounded-full bg-slate-700 inline-block" />
          MIDC Zone
        </span>
      </div>
    </div>
  );
}
