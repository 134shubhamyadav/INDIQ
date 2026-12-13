import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { haversineDistanceKm, MAHARASHTRA_INDUSTRIAL_AREAS } from '../data/maharashtraAreas';

export type LocationSource = 'gps' | 'ip' | 'manual' | 'default';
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
  needsManualFallback: boolean;
}

interface LocationContextValue extends UserLocationState {
  detectCurrentLocation: (isUserClick?: boolean) => Promise<boolean>;
  clearManualFallbackPrompt: () => void;
  setManualArea: (areaId: string) => void;
  setManualPinCode: (pin: string) => { ok: boolean; message: string };
  resetToStatewide: () => void;
  setRadiusKm: (km: number) => void;
  distanceFromUserKm: (lat: number, lng: number) => number;
  estimatePickupMinutes: (distanceKm: number) => number;
}

const STATEWIDE_DEFAULT = {
  lat: 19.7515,
  lng: 75.7139,
  label: 'All 36 Maharashtra Districts',
  district: 'All',
  areaId: null as string | null,
};

const STORAGE_KEY = 'indiq_location_prefs_v2';

// Complete Maharashtra 3-digit PIN prefixes (400–445) -> nearest industrial coordinates
const PIN_PREFIX_COORDS: Record<string, { lat: number; lng: number; label: string; district: string; areaId?: string }> = {
  '400': { lat: 19.1243, lng: 72.8742, label: 'Mumbai City / Suburban (Andheri / Nagdevi)', district: 'Mumbai Suburban', areaId: 'midc-andheri-seepz' },
  '401': { lat: 19.4025, lng: 72.8620, label: 'Palghar (Vasai / Boisar Tarapur MIDC)', district: 'Palghar', areaId: 'midc-vasai-waliv' },
  '402': { lat: 18.4368, lng: 73.1285, label: 'Raigad (Roha / Mahad / Patalganga MIDC)', district: 'Raigad', areaId: 'midc-roha' },
  '410': { lat: 19.0520, lng: 73.1120, label: 'Raigad / Pune Corridor (Taloja / Chakan)', district: 'Raigad', areaId: 'midc-taloja' },
  '411': { lat: 18.6298, lng: 73.7997, label: 'Pune (Pimpri-Chinchwad / Bhosari MIDC)', district: 'Pune', areaId: 'midc-pimpri-chinchwad' },
  '412': { lat: 18.7580, lng: 74.2485, label: 'Pune Rural (Ranjangaon / Talegaon MIDC)', district: 'Pune', areaId: 'midc-ranjangaon' },
  '413': { lat: 17.7340, lng: 75.8142, label: 'Solapur / Dharashiv / Latur Belt', district: 'Solapur', areaId: 'midc-chincholi-solapur' },
  '414': { lat: 19.1245, lng: 74.7380, label: 'Ahilyanagar / Beed Belt (Supa MIDC)', district: 'Ahilyanagar', areaId: 'midc-supa-ahilyanagar' },
  '415': { lat: 17.6914, lng: 74.0185, label: 'Satara / Ratnagiri Belt (Satara / Lote MIDC)', district: 'Satara', areaId: 'midc-satara-wai' },
  '416': { lat: 16.6485, lng: 74.2775, label: 'Kolhapur / Sangli / Sindhudurg Belt', district: 'Kolhapur', areaId: 'midc-gokul-shirgaon' },
  '421': { lat: 19.2112, lng: 73.0958, label: 'Thane Belt (Wagle / Dombivli / TTC MIDC)', district: 'Thane', areaId: 'midc-dombivli' },
  '422': { lat: 19.9562, lng: 73.7485, label: 'Nashik (Ambad / Satpur / Sinnar MIDC)', district: 'Nashik', areaId: 'midc-ambad-nashik' },
  '423': { lat: 19.9975, lng: 73.7329, label: 'North Nashik / Malegaon Corridor', district: 'Nashik', areaId: 'midc-satpur-nashik' },
  '424': { lat: 20.8695, lng: 74.7749, label: 'Dhule / Jalgaon Belt (Avdhan MIDC)', district: 'Dhule', areaId: 'midc-dhule-avdhan' },
  '425': { lat: 21.0077, lng: 75.5626, label: 'Jalgaon / Nandurbar Belt (Jalgaon MIDC)', district: 'Jalgaon', areaId: 'midc-jalgaon-bhusawal' },
  '431': { lat: 19.8075, lng: 75.2334, label: 'Marathwada Belt (Sambhajinagar / Jalna / Nanded / Parbhani / Hingoli)', district: 'Chhatrapati Sambhajinagar', areaId: 'midc-waluj' },
  '440': { lat: 21.1112, lng: 78.9835, label: 'Nagpur (Hingna / MIHAN / Butibori MIDC)', district: 'Nagpur', areaId: 'midc-hingna' },
  '441': { lat: 21.1702, lng: 79.6489, label: 'Bhandara / Gondia / Nagpur Rural Belt', district: 'Bhandara', areaId: 'midc-bhandara-gadegaon' },
  '442': { lat: 19.9615, lng: 79.2961, label: 'Wardha / Chandrapur / Gadchiroli Belt', district: 'Chandrapur', areaId: 'midc-chandrapur-tadali' },
  '443': { lat: 20.7096, lng: 76.5665, label: 'Buldhana Belt (Khamgaon / Malkapur MIDC)', district: 'Buldhana', areaId: 'midc-buldhana-khamgaon' },
  '444': { lat: 20.9965, lng: 77.7985, label: 'Amravati / Akola / Washim Industrial Belt', district: 'Amravati', areaId: 'midc-amravati-nandgaon' },
  '445': { lat: 20.3888, lng: 78.1204, label: 'Yavatmal Belt (Lohara / Wani MIDC)', district: 'Yavatmal', areaId: 'midc-yavatmal-lohara' },
};

function findNearestArea(lat: number, lng: number) {
  let closest = MAHARASHTRA_INDUSTRIAL_AREAS[0];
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

interface IpDetectResponse {
  ok: boolean;
  lat?: number;
  lng?: number;
  city?: string;
  region?: string;
  country?: string;
  nearestArea?: {
    id: string;
    name: string;
    district: string;
    distanceKm: number;
  } | null;
}

function requestBrowserGeolocation(highAccuracy: boolean, timeoutMs: number): Promise<GeolocationPosition> {
  return new Promise((resolve, reject) => {
    if (typeof navigator === 'undefined' || !('geolocation' in navigator)) {
      reject(new Error('UNSUPPORTED'));
      return;
    }
    let settled = false;
    const hardTimer = window.setTimeout(() => {
      if (!settled) {
        settled = true;
        reject(new Error('TIMEOUT'));
      }
    }, timeoutMs + 500);

    try {
      navigator.geolocation.getCurrentPosition(
        (pos) => {
          if (settled) return;
          settled = true;
          window.clearTimeout(hardTimer);
          resolve(pos);
        },
        (err) => {
          if (settled) return;
          settled = true;
          window.clearTimeout(hardTimer);
          reject(err);
        },
        { enableHighAccuracy: highAccuracy, timeout: timeoutMs, maximumAge: highAccuracy ? 60_000 : 300_000 }
      );
    } catch (err) {
      if (!settled) {
        settled = true;
        window.clearTimeout(hardTimer);
        reject(err);
      }
    }
  });
}

async function fetchIpLocationFallback(): Promise<IpDetectResponse | null> {
  const controller = new AbortController();
  const timer = window.setTimeout(() => controller.abort(), 3500);
  try {
    const res = await fetch('/api/location/detect', {
      signal: controller.signal,
      headers: { Accept: 'application/json' },
    });
    if (!res.ok) return null;
    return (await res.json()) as IpDetectResponse;
  } catch {
    return null;
  } finally {
    window.clearTimeout(timer);
  }
}

const LocationContext = createContext<LocationContextValue | null>(null);

export function LocationProvider({ children }: { children: ReactNode }) {
  const [state, setState] = useState<UserLocationState>(() => {
    const saved = loadSavedPrefs();
    return {
      lat: saved?.lat ?? STATEWIDE_DEFAULT.lat,
      lng: saved?.lng ?? STATEWIDE_DEFAULT.lng,
      label: saved?.label ?? STATEWIDE_DEFAULT.label,
      district: saved?.district ?? STATEWIDE_DEFAULT.district,
      areaId: saved?.areaId ?? STATEWIDE_DEFAULT.areaId,
      source: saved?.source ?? 'default',
      status: saved?.source === 'manual' ? 'ready' : 'ready',
      radiusKm: typeof saved?.radiusKm === 'number' ? Math.min(100, Math.max(5, saved.radiusKm)) : 50,
      errorMessage: null,
      needsManualFallback: false,
    };
  });

  const requestSeqRef = useRef(0);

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

  const clearManualFallbackPrompt = useCallback(() => {
    setState((prev) => ({ ...prev, needsManualFallback: false }));
  }, []);

  const detectCurrentLocation = useCallback(
    async (isUserClick = true): Promise<boolean> => {
      const seq = ++requestSeqRef.current;
      setState((prev) => ({
        ...prev,
        status: 'detecting',
        errorMessage: null,
        needsManualFallback: false,
      }));

      // Tier 1: Browser GPS (high-accuracy attempt on explicit click, fast coarse on background mount)
      let gpsDeniedReason: 'denied' | 'blocked_iframe' | 'timeout' | 'unsupported' = 'timeout';
      try {
        const pos = await requestBrowserGeolocation(isUserClick, isUserClick ? 6500 : 4000);
        if (seq !== requestSeqRef.current) return false;
        const { latitude, longitude } = pos.coords;
        const { area, distanceKm } = findNearestArea(latitude, longitude);
        const humanLabel =
          distanceKm <= 65
            ? `Near ${area.name}, ${area.district}`
            : `Live GPS (${latitude.toFixed(2)}°N, ${longitude.toFixed(2)}°E)`;

        setState((prev) => {
          const next: UserLocationState = {
            ...prev,
            lat: Number(latitude.toFixed(5)),
            lng: Number(longitude.toFixed(5)),
            label: humanLabel,
            district: distanceKm <= 90 ? area.district : 'All',
            areaId: distanceKm <= 65 ? area.id : null,
            source: 'gps',
            status: 'ready',
            errorMessage: null,
            needsManualFallback: false,
          };
          persist(next);
          return next;
        });
        return true;
      } catch (err: unknown) {
        if (err instanceof Error && err.message === 'UNSUPPORTED') {
          gpsDeniedReason = 'unsupported';
        } else if (typeof err === 'object' && err !== null && 'code' in err) {
          const geoErr = err as GeolocationPositionError;
          if (geoErr.code === 1) {
            const msg = (geoErr.message || '').toLowerCase();
            gpsDeniedReason =
              msg.includes('permissions policy') || msg.includes('disabled in this document')
                ? 'blocked_iframe'
                : 'denied';
          } else {
            gpsDeniedReason = 'timeout';
          }
        }
      }

      if (seq !== requestSeqRef.current) return false;

      // Tier 2: Server-side Network IP Geolocation fallback
      const ipGeo = await fetchIpLocationFallback();
      if (seq !== requestSeqRef.current) return false;

      if (ipGeo?.ok && typeof ipGeo.lat === 'number' && typeof ipGeo.lng === 'number') {
        const nearest = ipGeo.nearestArea;
        const cityLabel = [ipGeo.city, ipGeo.region].filter(Boolean).join(', ');
        const humanLabel = nearest
          ? `Approx. ${nearest.name}, ${nearest.district}`
          : cityLabel
            ? `Approx. ${cityLabel}`
            : `Approx. (${ipGeo.lat.toFixed(2)}°N, ${ipGeo.lng.toFixed(2)}°E)`;

        setState((prev) => {
          const next: UserLocationState = {
            ...prev,
            lat: ipGeo.lat!,
            lng: ipGeo.lng!,
            label: humanLabel,
            district: nearest ? nearest.district : 'All',
            areaId: nearest ? nearest.id : null,
            source: 'ip',
            status: 'ready',
            errorMessage: isUserClick
              ? 'Browser GPS was restricted — matched via network region. Refine by PIN or district anytime.'
              : null,
            needsManualFallback: false,
          };
          persist(next);
          return next;
        });
        return true;
      }

      // Tier 3: Clean actionable fallback to 6-digit PIN / 36-District selector
      const friendlyMessage = isUserClick
        ? gpsDeniedReason === 'blocked_iframe'
          ? 'Live GPS is restricted in embedded preview — pick any of the 36 districts or enter your 6-digit Maharashtra PIN below.'
          : gpsDeniedReason === 'denied'
            ? 'Browser location permission was denied — choose a district or enter your 6-digit Maharashtra PIN below.'
            : 'Could not lock GPS signal right now — choose your district or 6-digit PIN below.'
        : null;

      setState((prev) => ({
        ...prev,
        status: gpsDeniedReason === 'unsupported' ? 'unsupported' : 'denied',
        errorMessage: friendlyMessage,
        needsManualFallback: isUserClick,
      }));
      return false;
    },
    [persist]
  );

  // Silent background detection once on mount unless user already pinned a manual hub
  useEffect(() => {
    const saved = loadSavedPrefs();
    if (saved?.source !== 'manual') {
      void detectCurrentLocation(false);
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
          needsManualFallback: false,
        };
        persist(next);
        return next;
      });
    },
    [persist]
  );

  const resetToStatewide = useCallback(() => {
    setState((prev) => {
      const next: UserLocationState = {
        ...prev,
        lat: STATEWIDE_DEFAULT.lat,
        lng: STATEWIDE_DEFAULT.lng,
        label: STATEWIDE_DEFAULT.label,
        district: STATEWIDE_DEFAULT.district,
        areaId: STATEWIDE_DEFAULT.areaId,
        source: 'default',
        status: 'ready',
        errorMessage: null,
        needsManualFallback: false,
      };
      persist(next);
      return next;
    });
  }, [persist]);

  const setManualPinCode = useCallback(
    (rawPin: string): { ok: boolean; message: string } => {
      const pin = rawPin.trim();
      if (!/^\d{6}$/.test(pin)) {
        return { ok: false, message: 'Enter a valid 6-digit Maharashtra PIN code (400001–445999).' };
      }
      const prefix = pin.slice(0, 3);
      const match = PIN_PREFIX_COORDS[prefix];
      if (!match) {
        return { ok: false, message: 'PIN outside Maharashtra range — pick any of the 36 districts below.' };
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
          needsManualFallback: false,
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
      clearManualFallbackPrompt,
      setManualArea,
      setManualPinCode,
      resetToStatewide,
      setRadiusKm,
      distanceFromUserKm,
      estimatePickupMinutes,
    }),
    [
      state,
      detectCurrentLocation,
      clearManualFallbackPrompt,
      setManualArea,
      setManualPinCode,
      resetToStatewide,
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
