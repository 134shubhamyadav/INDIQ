import { useEffect, useState } from 'react';
import { ChevronDown, Crosshair, Globe2, Loader2, MapPin, Navigation, SlidersHorizontal } from 'lucide-react';
import { useUserLocation } from '../context/LocationContext';
import { MAHARASHTRA_INDUSTRIAL_AREAS } from '../data/maharashtraAreas';

const RADIUS_STOPS = [10, 25, 50, 100];

interface LocationRadiusBarProps {
  nearbyCount?: number;
  nearbyLabel?: string;
  compact?: boolean;
  variant?: 'default' | 'dark';
}

export function LocationRadiusBar({
  nearbyCount,
  nearbyLabel = 'sellers in range',
  compact = false,
  variant = 'default',
}: LocationRadiusBarProps) {
  const {
    label,
    source,
    status,
    radiusKm,
    errorMessage,
    needsManualFallback,
    areaId,
    district: activeDistrict,
    detectCurrentLocation,
    clearManualFallbackPrompt,
    setManualArea,
    setManualPinCode,
    resetToStatewide,
    setRadiusKm,
  } = useUserLocation();

  const [switcherOpen, setSwitcherOpen] = useState(false);
  const [pinInput, setPinInput] = useState('');
  const [pinFeedback, setPinFeedback] = useState<string | null>(null);

  // Automatically reveal the 6-digit PIN & 36-District selector when user explicitly clicked Use My GPS and browser/IP couldn't lock
  useEffect(() => {
    if (needsManualFallback) {
      setSwitcherOpen(true);
    }
  }, [needsManualFallback]);

  const areasSorted = [...MAHARASHTRA_INDUSTRIAL_AREAS].sort((a, b) =>
    a.district !== b.district ? a.district.localeCompare(b.district) : a.name.localeCompare(b.name)
  );

  const handlePinSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const res = setManualPinCode(pinInput);
    setPinFeedback(res.message);
    if (res.ok) {
      setPinInput('');
      setSwitcherOpen(false);
    }
  };

  const handleGpsClick = async () => {
    setPinFeedback(null);
    const resolved = await detectCurrentLocation(true);
    if (!resolved) {
      setSwitcherOpen(true);
    }
  };

  const isDarkSurface = variant === 'dark';

  return (
    <div
      className={`rounded-xl border transition-colors ${
        isDarkSurface
          ? 'bg-[#14161A]/95 border-zinc-800 text-[#F4F4F2]'
          : 'bg-white dark:bg-[#111317] border-zinc-200 dark:border-zinc-800'
      } ${compact ? 'px-4 py-3' : 'px-4 sm:px-5 py-3.5'}`}
    >
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        {/* Left: Live GPS & Manual Switcher */}
        <div className="flex flex-wrap items-center gap-2.5 min-w-0">
          <button
            type="button"
            onClick={() => void handleGpsClick()}
            disabled={status === 'detecting'}
            className={`inline-flex items-center gap-1.5 px-3 py-2 rounded-lg text-xs font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer disabled:opacity-60 ${
              isDarkSurface
                ? 'bg-[#B8F34A] hover:brightness-95 text-[#09090B]'
                : 'bg-[#09090B] hover:bg-zinc-800 dark:bg-[#B8F34A] dark:hover:brightness-95 text-[#F4F4F2] dark:text-[#09090B]'
            }`}
            title="Detect my current GPS location (with automatic network & PIN fallback)"
          >
            {status === 'detecting' ? (
              <Loader2 className="w-3.5 h-3.5 animate-spin" />
            ) : (
              <Crosshair className="w-3.5 h-3.5" />
            )}
            {status === 'detecting' ? 'Locating…' : 'Use My GPS'}
          </button>

          <button
            type="button"
            onClick={() => {
              setSwitcherOpen((o) => !o);
              if (needsManualFallback) clearManualFallbackPrompt();
            }}
            className={`inline-flex items-center gap-2 px-3 py-2 rounded-lg border text-xs transition-colors max-w-full cursor-pointer ${
              isDarkSurface
                ? 'bg-[#0C0C0C] border-zinc-800 text-[#F4F4F2] hover:border-zinc-600'
                : 'bg-zinc-50 dark:bg-[#09090B] border-zinc-200 dark:border-zinc-800 text-[#09090B] dark:text-[#F4F4F2] hover:border-zinc-400 dark:hover:border-zinc-600'
            }`}
          >
            {source === 'gps' ? (
              <Navigation
                className={`w-3.5 h-3.5 shrink-0 ${
                  isDarkSurface ? 'text-[#B8F34A]' : 'text-emerald-600 dark:text-[#B8F34A]'
                }`}
              />
            ) : source === 'ip' ? (
              <Globe2
                className={`w-3.5 h-3.5 shrink-0 ${
                  isDarkSurface ? 'text-sky-400' : 'text-sky-600 dark:text-sky-400'
                }`}
              />
            ) : (
              <MapPin className="w-3.5 h-3.5 text-zinc-500 shrink-0" />
            )}
            <span className="font-semibold truncate max-w-[230px] sm:max-w-[300px]">{label}</span>
            <ChevronDown
              className={`w-3.5 h-3.5 text-zinc-400 shrink-0 transition-transform ${
                switcherOpen ? 'rotate-180' : ''
              }`}
            />
          </button>

          {typeof nearbyCount === 'number' && (
            <span
              className={`text-xs font-mono tabular-nums whitespace-nowrap ${
                isDarkSurface ? 'text-zinc-400' : 'text-zinc-500 dark:text-zinc-400'
              }`}
            >
              <strong className={isDarkSurface ? 'text-[#B8F34A]' : 'text-[#09090B] dark:text-[#B8F34A]'}>
                {nearbyCount}
              </strong>{' '}
              {nearbyLabel}
            </span>
          )}
        </div>

        {/* Right: 5–100 km Nearby Radius Slider */}
        <div className="flex flex-wrap sm:flex-nowrap items-center gap-3">
          <div
            className={`flex items-center gap-2 text-xs whitespace-nowrap shrink-0 ${
              isDarkSurface ? 'text-zinc-400' : 'text-zinc-600 dark:text-zinc-400'
            }`}
          >
            <SlidersHorizontal className="w-3.5 h-3.5 text-zinc-400" />
            <span>Search Radius</span>
            <span
              className={`font-mono font-bold tabular-nums min-w-[44px] ${
                isDarkSurface ? 'text-[#B8F34A]' : 'text-[#09090B] dark:text-[#B8F34A]'
              }`}
            >
              {radiusKm} km
            </span>
          </div>

          <input
            type="range"
            min={5}
            max={100}
            step={5}
            value={radiusKm}
            onChange={(e) => setRadiusKm(Number(e.target.value))}
            aria-label="Nearby search radius in kilometers"
            className={`w-32 sm:w-40 cursor-pointer ${
              isDarkSurface ? 'accent-[#B8F34A]' : 'accent-[#09090B] dark:accent-[#B8F34A]'
            }`}
          />

          <div
            className={`hidden sm:inline-flex items-center rounded-lg border p-0.5 text-[11px] font-mono ${
              isDarkSurface
                ? 'bg-[#0C0C0C] border-zinc-800'
                : 'bg-zinc-100 dark:bg-[#09090B] border-zinc-200 dark:border-zinc-800'
            }`}
          >
            {RADIUS_STOPS.map((stop) => (
              <button
                key={stop}
                type="button"
                onClick={() => setRadiusKm(stop)}
                className={`px-2 py-1 rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer tabular-nums ${
                  radiusKm === stop
                    ? isDarkSurface
                      ? 'bg-[#B8F34A] text-[#09090B] font-bold'
                      : 'bg-[#09090B] text-[#F4F4F2] dark:bg-[#B8F34A] dark:text-[#09090B] font-bold'
                    : isDarkSurface
                      ? 'text-zinc-400 hover:text-[#F4F4F2]'
                      : 'text-zinc-500 dark:text-zinc-400 hover:text-[#09090B] dark:hover:text-[#F4F4F2]'
                }`}
              >
                {stop}k
              </button>
            ))}
          </div>
        </div>
      </div>

      {errorMessage && (
        <div
          className={`mt-2.5 text-xs ${
            isDarkSurface ? 'text-amber-300/90' : 'text-amber-700 dark:text-amber-300/90'
          }`}
        >
          {errorMessage}
        </div>
      )}

      {/* Expandable Manual 36-District MIDC / PIN Selector */}
      {switcherOpen && (
        <div
          className={`mt-3 pt-3 border-t grid grid-cols-1 md:grid-cols-12 gap-3 items-center ${
            isDarkSurface ? 'border-zinc-800' : 'border-zinc-200 dark:border-zinc-800'
          }`}
        >
          <form onSubmit={handlePinSubmit} className="md:col-span-5 flex items-center gap-2">
            <input
              type="text"
              inputMode="numeric"
              maxLength={6}
              value={pinInput}
              onChange={(e) => setPinInput(e.target.value.replace(/\D/g, '').slice(0, 6))}
              placeholder="Enter 6-digit MH PIN (400001–445999)"
              className={`flex-1 px-3 py-2 rounded-lg border text-xs font-mono focus:outline-none ${
                isDarkSurface
                  ? 'bg-[#0C0C0C] border-zinc-700 text-[#F4F4F2] placeholder:text-zinc-500 focus:border-[#B8F34A]'
                  : 'bg-zinc-50 dark:bg-[#09090B] border-zinc-200 dark:border-zinc-700 text-[#09090B] dark:text-[#F4F4F2] focus:border-[#09090B] dark:focus:border-[#B8F34A]'
              }`}
            />
            <button
              type="submit"
              className={`px-3 py-2 rounded-lg text-xs font-semibold whitespace-nowrap shrink-0 cursor-pointer ${
                isDarkSurface
                  ? 'bg-[#B8F34A] text-[#09090B]'
                  : 'bg-[#09090B] dark:bg-[#B8F34A] text-[#F4F4F2] dark:text-[#09090B]'
              }`}
            >
              Set PIN
            </button>
          </form>

          <div className="md:col-span-7 flex flex-wrap sm:flex-nowrap items-center gap-2">
            <select
              aria-label="Choose any Maharashtra district or MIDC hub"
              value={areaId ?? ''}
              onChange={(e) => {
                if (!e.target.value) {
                  resetToStatewide();
                } else {
                  setManualArea(e.target.value);
                }
                setSwitcherOpen(false);
              }}
              className={`flex-1 min-w-0 px-3 py-2 rounded-lg border text-xs focus:outline-none ${
                isDarkSurface
                  ? 'bg-[#0C0C0C] border-zinc-700 text-[#F4F4F2] focus:border-[#B8F34A]'
                  : 'bg-zinc-50 dark:bg-[#09090B] border-zinc-200 dark:border-zinc-700 text-[#09090B] dark:text-[#F4F4F2] focus:border-[#09090B] dark:focus:border-[#B8F34A]'
              }`}
            >
              <option value="">All 36 Maharashtra Districts (Statewide)</option>
              {areasSorted.map((area) => (
                <option key={area.id} value={area.id}>
                  {area.district} — {area.name}
                </option>
              ))}
            </select>
            {activeDistrict !== 'All' && (
              <button
                type="button"
                onClick={() => {
                  resetToStatewide();
                  setSwitcherOpen(false);
                }}
                className={`px-3 py-2 rounded-lg border text-xs font-semibold whitespace-nowrap shrink-0 cursor-pointer ${
                  isDarkSurface
                    ? 'border-zinc-700 text-zinc-200 hover:border-[#B8F34A]'
                    : 'border-zinc-200 dark:border-zinc-700 text-zinc-700 dark:text-zinc-300 hover:border-[#09090B] dark:hover:border-[#B8F34A]'
                }`}
              >
                All 36 Districts
              </button>
            )}
          </div>

          {pinFeedback && (
            <div
              className={`md:col-span-12 text-xs ${
                isDarkSurface ? 'text-zinc-300' : 'text-zinc-600 dark:text-zinc-400'
              }`}
            >
              {pinFeedback}
            </div>
          )}
        </div>
      )}
    </div>
  );
}
