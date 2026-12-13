import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from 'react';
import { haversineDistanceKm, MAHARASHTRA_INDUSTRIAL_AREAS } from '../data/maharashtraAreas';

export type LocationSource = 'gps' | 'manual' | 'default';
export type LocationStatus = 'detecting' | 'ready' | 'denied' | 'unsupported';

export interface UserLocationState {
  lat: number;
  lng: number;
  label: string;
  district: string;
  areaId: string | null;
  source: LocationSource;
  status: LocationStatus;
  radiusKm: number;
  errorMessage: string | null;
}

interface LocationContextValue extends UserLocationState {
  detectCurrentLocation: () => void;
  setManualArea: (areaId: string) => void;
  setManualPinCode: (pin: string) => { ok: boolean; message: string };
  setRadiusKm: (km: number) => void;
  distanceFromUserKm: (lat: number, lng: number) => number;
  estimatePickupMinutes: (distanceKm: number) => number;
}

const DEFAULT_AREA =
  MAHARASHTRA_INDUSTRIAL_AREAS.find((a) => a.id === 'midc-mihan-nagpur') ??
  MAHARASHTRA_INDUSTRIAL_AREAS[0];

const STORAGE_KEY = 'indiq_location_prefs_v1';

// Major Maharashtra 3-digit PIN prefixes -> nearest industrial coordinates
const PIN_PREFIX_COORDS: Record<string, { lat: number; lng: number; label: string; district: string; areaId?: string }> = {
  '440': { lat: 21.1112, lng: 78.9835, label: 'Nagpur (Hingna / MIHAN)', district: 'Nagpur', areaId: 'midc-hingna' },
  '441': { lat: 20.9308, lng: 78.9522, label: 'Nagpur Rural (Butibori / Kalmeshwar)', district: 'Nagpur', areaId: 'midc-butibori' },
  '442': { lat: 20.7453, lng: 78.6022, label: 'Wardha / Chandrapur Belt', district: 'Wardha' },
  '444': { lat: 20.9320, lng: 77.7523, label: 'Amravati / Akola Industrial Belt', district: 'Amravati' },
  '411': { lat: 18.6298, lng: 73.7997, label: 'Pune (Pimpri-Chinchwad / Bhosari)', district: 'Pune', areaId: 'midc-pimpri-chinchwad' },
  '410': { lat: 18.7606, lng: 73.8636, label: 'Pune Corridor (Chakan / Talegaon)', district: 'Pune', areaId: 'midc-chakan' },
  '412': { lat: 18.7556, lng: 74.2650, label: 'Pune East (Ranjangaon / Hadapsar)', district: 'Pune', areaId: 'midc-ranjangaon' },
  '400': { lat: 19.1136, lng: 72.8697, label: 'Mumbai / Navi Mumbai (Andheri / TTC)', district: 'Mumbai Suburban', areaId: 'midc-andheri-seepz' },
  '401': { lat: 19.4199, lng: 72.8397, label: 'Palghar (Vasai / Boisar)', district: 'Palghar', areaId: 'midc-vasai-waliv' },
  '421': { lat: 19.2183, lng: 73.0867, label: 'Thane Belt (Dombivli / Ambernath / Bhiwandi)', district: 'Thane', areaId: 'midc-dombivli' },
  '422': { lat: 19.9615, lng: 73.7393, label: 'Nashik (Ambad / Satpur MIDC)', district: 'Nashik', areaId: 'midc-ambad-nashik' },
  '431': { lat: 19.8394, lng: 75.2392, label: 'Chhatrapati Sambhajinagar (Waluj / Shendra)', district: 'Chhatrapati Sambhajinagar', areaId: 'midc-waluj' },
  '416': { lat: 16.6650, lng: 74.3350, label: 'Kolhapur / Sangli (Kagal / Shiroli / Kupwad)', district: 'Kolhapur', areaId: 'midc-kagal-kolhapur' },
  '413': { lat: 17.7160, lng: 75.8180, label: 'Solapur (Chincholi MIDC)', district: 'Solapur', areaId: 'midc-chincholi-solapur' },
  '414': { lat: 19.0185, lng: 74.6612, label: 'Ahilyanagar (Supa MIDC)', district: 'Ahilyanagar', areaId: 'midc-supa-ahilyanagar' },
  '415': { lat: 17.7215, lng: 74.0220, label: 'Satara / Wai MIDC', district: 'Satara', areaId: 'midc-satara-wai' },
};

function findNearestArea(lat: number, lng: number) {
  let closest = DEFAULT_AREA;
  let minKm = Number.POSITIVE_INFINITY;
  for (const area of MAHARASHTRA_INDUSTRIAL_AREAS) {
    const km = haversineDistanceKm(lat, lng, area.lat, area.lng);
    if (km < minKm) {
      minKm = km;
      closest = area;
    }
  }
  return { area: closest, distanceKm: minKm };
}

function loadSavedPrefs(): Partial<UserLocationState> | null {
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return null;
    return JSON.parse(raw) as Partial<UserLocationState>;
  } catch {
    return null;
  }
}

const LocationContext = createContext<LocationContextValue | null>(null);

export function LocationProvider({ children }: { children: ReactNode }) {
  const [state, setState] = useState<UserLocationState>(() => {
    const saved = loadSavedPrefs();
    return {
      lat: saved?.lat ?? DEFAULT_AREA.lat,
      lng: saved?.lng ?? DEFAULT_AREA.lng,
      label: saved?.label ?? `${DEFAULT_AREA.name}, ${DEFAULT_AREA.district}`,
      district: saved?.district ?? DEFAULT_AREA.district,
      areaId: saved?.areaId ?? DEFAULT_AREA.id,
      source: saved?.source ?? 'default',
      status: saved?.source === 'manual' ? 'ready' : 'detecting',
      radiusKm: typeof saved?.radiusKm === 'number' ? Math.min(100, Math.max(5, saved.radiusKm)) : 25,
      errorMessage: null,
    };
  });

  const persist = useCallback((next: UserLocationState) => {
    try {
      window.localStorage.setItem(
        STORAGE_KEY,
        JSON.stringify({
          lat: next.lat,
          lng: next.lng,
          label: next.label,
          district: next.district,
          areaId: next.areaId,
          source: next.source,
          radiusKm: next.radiusKm,
        })
      );
    } catch {
      // ignore storage quota failures
    }
  }, []);

  const detectCurrentLocation = useCallback(() => {
    if (typeof navigator === 'undefined' || !('geolocation' in navigator)) {
      setState((prev) => ({
        ...prev,
        status: 'unsupported',
        errorMessage: 'GPS unavailable on this browser — pick your MIDC or PIN.',
      }));
      return;
    }

    setState((prev) => ({ ...prev, status: 'detecting', errorMessage: null }));

    navigator.geolocation.getCurrentPosition(
      (pos) => {
        const { latitude, longitude } = pos.coords;
        const { area, distanceKm } = findNearestArea(latitude, longitude);
        const humanLabel =
          distanceKm <= 45
            ? `Near ${area.name}, ${area.district}`
            : `Your GPS (${latitude.toFixed(2)}°N, ${longitude.toFixed(2)}°E)`;

        setState((prev) => {
          const next: UserLocationState = {
            ...prev,
            lat: Number(latitude.toFixed(5)),
            lng: Number(longitude.toFixed(5)),
            label: humanLabel,
            district: distanceKm <= 60 ? area.district : prev.district,
            areaId: distanceKm <= 45 ? area.id : null,
            source: 'gps',
            status: 'ready',
            errorMessage: null,
          };
          persist(next);
          return next;
        });
      },
      () => {
        setState((prev) => ({
          ...prev,
          status: 'denied',
          errorMessage: 'Location access paused — showing nearest hub or switch MIDC / PIN.',
        }));
      },
      { enableHighAccuracy: false, timeout: 6000, maximumAge: 300_000 }
    );
  }, [persist]);

  // Auto-detect GPS once on mount unless user already pinned a manual hub
  useEffect(() => {
    const saved = loadSavedPrefs();
    if (saved?.source !== 'manual') {
      detectCurrentLocation();
    }
  }, [detectCurrentLocation]);

  const setManualArea = useCallback(
    (areaId: string) => {
      const area = MAHARASHTRA_INDUSTRIAL_AREAS.find((a) => a.id === areaId);
      if (!area) return;
      setState((prev) => {
        const next: UserLocationState = {
          ...prev,
          lat: area.lat,
          lng: area.lng,
          label: `${area.name}, ${area.district}`,
          district: area.district,
          areaId: area.id,
          source: 'manual',
          status: 'ready',
          errorMessage: null,
        };
        persist(next);
        return next;
      });
    },
    [persist]
  );

  const setManualPinCode = useCallback(
    (rawPin: string): { ok: boolean; message: string } => {
      const pin = rawPin.trim();
      if (!/^\d{6}$/.test(pin)) {
        return { ok: false, message: 'Enter a valid 6-digit PIN code (e.g. 440016).' };
      }
      const prefix = pin.slice(0, 3);
      const match = PIN_PREFIX_COORDS[prefix];
      if (!match) {
        return { ok: false, message: 'PIN outside Maharashtra coverage — pick a nearby MIDC hub.' };
      }
      setState((prev) => {
        const next: UserLocationState = {
          ...prev,
          lat: match.lat,
          lng: match.lng,
          label: `PIN ${pin} · ${match.label}`,
          district: match.district,
          areaId: match.areaId ?? null,
          source: 'manual',
          status: 'ready',
          errorMessage: null,
        };
        persist(next);
        return next;
      });
      return { ok: true, message: `Location set to ${match.label}.` };
    },
    [persist]
  );

  const setRadiusKm = useCallback(
    (km: number) => {
      const clamped = Math.min(100, Math.max(5, Math.round(km)));
      setState((prev) => {
        const next = { ...prev, radiusKm: clamped };
        persist(next);
        return next;
      });
    },
    [persist]
  );

  const distanceFromUserKm = useCallback(
    (lat: number, lng: number) => Number(haversineDistanceKm(state.lat, state.lng, lat, lng).toFixed(1)),
    [state.lat, state.lng]
  );

  const estimatePickupMinutes = useCallback((distanceKm: number) => {
    const roadKm = distanceKm * 1.28;
    return Math.max(10, Math.round((roadKm / 34) * 60 + 8));
  }, []);

  const value = useMemo<LocationContextValue>(
    () => ({
      ...state,
      detectCurrentLocation,
      setManualArea,
      setManualPinCode,
      setRadiusKm,
      distanceFromUserKm,
      estimatePickupMinutes,
    }),
    [
      state,
      detectCurrentLocation,
      setManualArea,
      setManualPinCode,
      setRadiusKm,
      distanceFromUserKm,
      estimatePickupMinutes,
    ]
  );

  return <LocationContext.Provider value={value}>{children}</LocationContext.Provider>;
}

export function useUserLocation() {
  const ctx = useContext(LocationContext);
  if (!ctx) throw new Error('useUserLocation must be used within LocationProvider');
  return ctx;
}
