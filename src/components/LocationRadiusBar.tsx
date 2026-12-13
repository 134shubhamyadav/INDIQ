import { useState } from 'react';
import { ChevronDown, Crosshair, Loader2, MapPin, Navigation, SlidersHorizontal } from 'lucide-react';
import { useUserLocation } from '../context/LocationContext';
import { MAHARASHTRA_INDUSTRIAL_AREAS } from '../data/maharashtraAreas';

const RADIUS_STOPS = [10, 25, 50, 100];

const POPULAR_HUB_IDS = [
  'midc-mihan-nagpur',
  'midc-hingna',
  'midc-butibori',
  'midc-kalmeshwar',
  'midc-pimpri-chinchwad',
  'midc-chakan',
  'midc-ttc-navimumbai',
  'midc-andheri-seepz',
  'midc-ambad-nashik',
  'midc-waluj',
];

interface LocationRadiusBarProps {
  nearbyCount?: number;
  nearbyLabel?: string;
  compact?: boolean;
}

export function LocationRadiusBar({
  nearbyCount,
  nearbyLabel = 'sellers in range',
  compact = false,
}: LocationRadiusBarProps) {
  const {
    label,
    source,
    status,
    radiusKm,
    errorMessage,
    areaId,
    detectCurrentLocation,
    setManualArea,
    setManualPinCode,
    setRadiusKm,
  } = useUserLocation();

  const [switcherOpen, setSwitcherOpen] = useState(false);
  const [pinInput, setPinInput] = useState('');
  const [pinFeedback, setPinFeedback] = useState<string | null>(null);

  const popularAreas = POPULAR_HUB_IDS.map((id) =>
    MAHARASHTRA_INDUSTRIAL_AREAS.find((a) => a.id === id)
  ).filter((a): a is NonNullable<typeof a> => Boolean(a));

  const handlePinSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const res = setManualPinCode(pinInput);
    setPinFeedback(res.message);
    if (res.ok) {
      setPinInput('');
      setSwitcherOpen(false);
    }
  };

  return (
    <div
      className={`rounded-xl bg-white dark:bg-[#111317] border border-zinc-200 dark:border-zinc-800 ${
        compact ? 'px-4 py-3' : 'px-4 sm:px-5 py-3.5'
      }`}
    >
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        {/* Left: Live GPS & Manual Switcher */}
        <div className="flex flex-wrap items-center gap-2.5 min-w-0">
          <button
            type="button"
            onClick={detectCurrentLocation}
            disabled={status === 'detecting'}
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg bg-[#09090B] hover:bg-zinc-800 dark:bg-[#B8F34A] dark:hover:brightness-95 text-[#F4F4F2] dark:text-[#09090B] text-xs font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer disabled:opacity-60"
            title="Detect my current GPS location"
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
            onClick={() => setSwitcherOpen((o) => !o)}
            className="inline-flex items-center gap-2 px-3 py-2 rounded-lg bg-zinc-50 dark:bg-[#09090B] border border-zinc-200 dark:border-zinc-800 text-xs text-[#09090B] dark:text-[#F4F4F2] hover:border-zinc-400 dark:hover:border-zinc-600 transition-colors max-w-full cursor-pointer"
          >
            {source === 'gps' ? (
              <Navigation className="w-3.5 h-3.5 text-emerald-600 dark:text-[#B8F34A] shrink-0" />
            ) : (
              <MapPin className="w-3.5 h-3.5 text-zinc-500 shrink-0" />
            )}
            <span className="font-semibold truncate max-w-[230px] sm:max-w-[300px]">{label}</span>
            <ChevronDown className="w-3.5 h-3.5 text-zinc-400 shrink-0" />
          </button>

          {typeof nearbyCount === 'number' && (
            <span className="text-xs font-mono text-zinc-500 dark:text-zinc-400 tabular-nums whitespace-nowrap">
              <strong className="text-[#09090B] dark:text-[#B8F34A]">{nearbyCount}</strong> {nearbyLabel}
            </span>
          )}
        </div>

        {/* Right: 5–100 km Nearby Radius Slider */}
        <div className="flex flex-wrap sm:flex-nowrap items-center gap-3">
          <div className="flex items-center gap-2 text-xs text-zinc-600 dark:text-zinc-400 whitespace-nowrap shrink-0">
            <SlidersHorizontal className="w-3.5 h-3.5 text-zinc-400" />
            <span>Search Radius</span>
            <span className="font-mono font-bold text-[#09090B] dark:text-[#B8F34A] tabular-nums min-w-[44px]">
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
            className="w-32 sm:w-40 accent-[#09090B] dark:accent-[#B8F34A] cursor-pointer"
          />

          <div className="hidden sm:inline-flex items-center rounded-lg bg-zinc-100 dark:bg-[#09090B] border border-zinc-200 dark:border-zinc-800 p-0.5 text-[11px] font-mono">
            {RADIUS_STOPS.map((stop) => (
              <button
                key={stop}
                type="button"
                onClick={() => setRadiusKm(stop)}
                className={`px-2 py-1 rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer tabular-nums ${
                  radiusKm === stop
                    ? 'bg-[#09090B] text-[#F4F4F2] dark:bg-[#B8F34A] dark:text-[#09090B] font-bold'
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
        <div className="mt-2 text-xs text-zinc-500 dark:text-zinc-400">
          {errorMessage}
        </div>
      )}

      {/* Expandable Manual MIDC / PIN Selector */}
      {switcherOpen && (
        <div className="mt-3 pt-3 border-t border-zinc-200 dark:border-zinc-800 grid grid-cols-1 md:grid-cols-12 gap-3">
          <form onSubmit={handlePinSubmit} className="md:col-span-5 flex items-center gap-2">
            <input
              type="text"
              inputMode="numeric"
              maxLength={6}
              value={pinInput}
              onChange={(e) => setPinInput(e.target.value.replace(/\D/g, '').slice(0, 6))}
              placeholder="Enter 6-digit PIN (e.g. 440016)"
              className="flex-1 px-3 py-2 rounded-lg bg-zinc-50 dark:bg-[#09090B] border border-zinc-200 dark:border-zinc-700 text-xs font-mono text-[#09090B] dark:text-[#F4F4F2] focus:outline-none focus:border-[#09090B] dark:focus:border-[#B8F34A]"
            />
            <button
              type="submit"
              className="px-3 py-2 rounded-lg bg-[#09090B] dark:bg-[#B8F34A] text-[#F4F4F2] dark:text-[#09090B] text-xs font-semibold whitespace-nowrap shrink-0 cursor-pointer"
            >
              Set PIN
            </button>
          </form>

          <div className="md:col-span-7 flex flex-wrap items-center gap-1.5">
            {popularAreas.map((area) => (
              <button
                key={area.id}
                type="button"
                onClick={() => {
                  setManualArea(area.id);
                  setSwitcherOpen(false);
                }}
                className={`px-2.5 py-1.5 rounded-md text-xs font-medium border transition-colors whitespace-nowrap cursor-pointer ${
                  areaId === area.id
                    ? 'border-[#09090B] dark:border-[#B8F34A] bg-[#09090B] dark:bg-[#B8F34A] text-[#F4F4F2] dark:text-[#09090B]'
                    : 'border-zinc-200 dark:border-zinc-800 text-zinc-700 dark:text-zinc-300 hover:border-zinc-400 dark:hover:border-zinc-600'
                }`}
              >
                {area.name.split(' ')[0]} · {area.district}
              </button>
            ))}
          </div>

          {pinFeedback && (
            <div className="md:col-span-12 text-xs text-zinc-600 dark:text-zinc-400">
              {pinFeedback}
            </div>
          )}
        </div>
      )}
    </div>
  );
}
