import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  Building2,
  Camera,
  CheckCircle2,
  Clock,
  ExternalLink,
  Factory,
  KeyRound,
  MapPin,
  RefreshCw,
  Search,
  ShieldCheck,
  TrendingUp,
  Wrench,
  Zap,
} from 'lucide-react';
import { useIndiq } from '../context/IndiqContext';
import { useUserLocation } from '../context/LocationContext';
import {
  haversineDistanceKm,
  MAHARASHTRA_DISTRICTS,
  MAHARASHTRA_INDUSTRIAL_AREAS,
} from '../data/maharashtraAreas';
import { apiFetch } from '../lib/apiClient';
import { runMultiStagePartMatching } from '../lib/matchingEngine';
import { usePlantOps } from '../lib/plantOpsStore';
import type {
  CatalogPart,
  ExpressHoldRecord,
  ExpressHoldStatus,
  NearbySupplierOffer,
} from '../types/indiq';
import { LocationRadiusBar } from './LocationRadiusBar';
import { MessyInventoryImporter } from './MessyInventoryImporter';

interface ClusterPilotHubViewProps {
  onOpenExpressHold: (part: CatalogPart, offer: NearbySupplierOffer, hourlyDowntimeInr: number) => void;
  onInspectPart: (part: CatalogPart) => void;
  onOpenUrgentBroadcast: () => void;
  onNavigateDirectory: () => void;
  onNavigateMaharashtraDb: () => void;
  expressHoldRefreshKey?: number;
}

const EMERGENCY_SCENARIOS = [
  {
    id: 'dome-valve-seal',
    label: 'Ash Dome Valve DN200 Seal Ruptured',
    query: 'DN200 dome valve inflatable EPDM seal ash handling',
  },
  {
    id: 'slurry-impeller',
    label: 'Cr27 Ash Slurry Impeller Worn',
    query: 'Cr27 high chrome ash slurry pump impeller',
  },
  {
    id: 'spindle-bearing',
    label: 'CNC Bearing 6205-2RS Seized',
    query: '6205 2RS bearing 25x52x15 urgent breakdown',
  },
  {
    id: 'hydraulic-valve',
    label: 'Hydraulic 4WE6 24V Valve Burnt',
    query: '4WE6 24V directional solenoid valve hydraulic',
  },
  {
    id: 'pulse-valve',
    label: '1.5" Baghouse Pulse Valve Stuck',
    query: '1.5 inch baghouse pulse jet diaphragm valve 24V',
  },
];

const HOLD_STATUS_LABELS: Record<ExpressHoldStatus, string> = {
  requested: 'Hold Requested',
  confirmed_held: 'Set Aside at Counter',
  runner_dispatched: 'Runner Dispatched',
  picked_up_line_restored: 'Picked Up · Line Restored',
  cancelled: 'Cancelled',
};

const GROWTH_STAGES = [
  {
    stage: 'Stage 01 · Local MIDC Intake',
    title: 'Zero-ERP Onboarding for Any District Cluster',
    scope: 'Works in every Maharashtra MIDC — from Konkan & Khandesh to Marathwada, Western MH & Vidarbha',
    mechanism:
      'Zero-ERP onboarding via photo of paper stock registers & WhatsApp forwards. Shared Gate-Pass OTP holds for 45-minute runner pickup.',
    proofMetric: 'Target: < 45 min request-to-pickup · live stock freshness timestamps',
  },
  {
    stage: 'Stage 02 · Cross-District Corridors',
    title: 'Division-Wide Surplus & Repair Federation',
    scope: 'Links neighboring MIDC estates, foundry associations, and specialist repair bays within 5–100 km',
    mechanism:
      'Cross-plant surplus sharing agreements, structured verification, and automated WhatsApp breakdown broadcasts across industrial corridors.',
    proofMetric: 'Coverage: 6 plant departments · factories, dealers & repair workshops',
  },
  {
    stage: 'Stage 03 · All 36 Districts Unified',
    title: 'Equal Statewide Industrial Coverage',
    scope: 'All 36 official Maharashtra districts indexed equally with verified registries & live GPS lookup',
    mechanism:
      'Shared plant-to-plant spare parts network linking factories, authorized dealers, and specialist repair workshops across every MIDC zone.',
    proofMetric: 'Live today: 36/36 districts · 2D blueprints · 5–100 km live GPS search',
  },
];

type PilotTab = 'lookup' | 'digitizer' | 'holds' | 'surplus' | 'ecosystem';

export function ClusterPilotHubView({
  onOpenExpressHold,
  onInspectPart,
  onOpenUrgentBroadcast,
  onNavigateDirectory,
  expressHoldRefreshKey = 0,
}: ClusterPilotHubViewProps) {
  const { catalogParts, suppliers, inventory, notify } = useIndiq();
  const { state: plantOps, addDeadStockListing, claimDeadStockTransfer } = usePlantOps();
  const {
    lat: userLat,
    lng: userLng,
    district: userDistrict,
    radiusKm,
    source: locationSource,
    estimatePickupMinutes,
  } = useUserLocation();

  // Default neutrally to All 36 Districts (or user's GPS/manual district when chosen)
  const [selectedDistrict, setSelectedDistrict] = useState<string>('All');
  const [activeTab, setActiveTab] = useState<PilotTab>('lookup');
  const [queryInput, setQueryInput] = useState(EMERGENCY_SCENARIOS[0].query);
  const [activeQuery, setActiveQuery] = useState(EMERGENCY_SCENARIOS[0].query);
  const [hourlyDowntimeInr, setHourlyDowntimeInr] = useState(15000);
  const [courierWaitHours, setCourierWaitHours] = useState<number>(18);
  const [sourceFilter, setSourceFilter] = useState<'all' | 'factory' | 'dealer' | 'repair_shop'>('all');

  const [holds, setHolds] = useState<ExpressHoldRecord[]>([]);
  const [loadingHolds, setLoadingHolds] = useState(false);
  const [otpDrafts, setOtpDrafts] = useState<Record<string, string>>({});

  // Dead-stock publish form state
  const [showPublishSurplus, setShowPublishSurplus] = useState(false);
  const [surplusPartId, setSurplusPartId] = useState('part-ahp-operating-shaft-dv200');
  const [surplusPlant, setSurplusPlant] = useState('');
  const [surplusMidc, setSurplusMidc] = useState('Chakan MIDC Phase II');
  const [surplusQty, setSurplusQty] = useState(2);
  const [surplusPrice, setSurplusPrice] = useState(7900);
  const [surplusReason, setSurplusReason] = useState('');

  // Sync automatically if user sets GPS or chooses a specific district in LocationRadiusBar
  useEffect(() => {
    if (locationSource !== 'default' && userDistrict && userDistrict !== 'All') {
      setSelectedDistrict(userDistrict);
    }
  }, [locationSource, userDistrict]);

  const activeArea = useMemo(() => {
    if (selectedDistrict === 'All') return null;
    return (
      MAHARASHTRA_INDUSTRIAL_AREAS.find((a) => a.district === selectedDistrict) ??
      null
    );
  }, [selectedDistrict]);

  const fetchExpressHolds = useCallback(async () => {
    setLoadingHolds(true);
    try {
      const res = await apiFetch('/api/express-holds');
      if (res.ok) {
        const data = (await res.json()) as { holds: ExpressHoldRecord[] };
        setHolds(data.holds ?? []);
      }
    } catch {
      // keep existing holds silently
    } finally {
      setLoadingHolds(false);
    }
  }, []);

  useEffect(() => {
    void fetchExpressHolds();
  }, [fetchExpressHolds, expressHoldRefreshKey]);

  const isStatewide = selectedDistrict === 'All' && locationSource === 'default';
  const activeOriginLat =
    locationSource === 'gps'
      ? userLat
      : activeArea
        ? activeArea.lat
        : userLat;
  const activeOriginLng =
    locationSource === 'gps'
      ? userLng
      : activeArea
        ? activeArea.lng
        : userLng;

  const clusterParticipants = useMemo(() => {
    const mapped = suppliers.map((s) => ({
      supplier: s,
      distanceKm: Number(haversineDistanceKm(activeOriginLat, activeOriginLng, s.lat, s.lng).toFixed(1)),
      skuCount: inventory.filter((inv) => inv.supplierId === s.id).length,
    }));
    if (isStatewide) {
      return mapped.sort((a, b) => a.supplier.district.localeCompare(b.supplier.district));
    }
    return mapped
      .filter((p) =>
        selectedDistrict !== 'All'
          ? p.supplier.district === selectedDistrict || p.distanceKm <= radiusKm
          : p.distanceKm <= radiusKm
      )
      .sort((a, b) => a.distanceKm - b.distanceKm);
  }, [suppliers, inventory, selectedDistrict, activeOriginLat, activeOriginLng, radiusKm, isStatewide]);

  const participantCounts = useMemo(() => {
    let factories = 0;
    let dealers = 0;
    let repairShops = 0;
    for (const p of clusterParticipants) {
      if (p.supplier.entityType === 'participating_factory') factories++;
      else if (p.supplier.entityType === 'repair_shop') repairShops++;
      else dealers++;
    }
    return { factories, dealers, repairShops, total: clusterParticipants.length };
  }, [clusterParticipants]);

  // Run matching engine anchored to live GPS, selected district, or statewide equally
  const matchOutput = useMemo(() => {
    return runMultiStagePartMatching({
      query: activeQuery,
      districtFilter: selectedDistrict,
      originLat: activeOriginLat,
      originLng: activeOriginLng,
      parts: catalogParts,
      suppliers,
      inventory,
      maxResults: 6,
    });
  }, [
    activeQuery,
    selectedDistrict,
    activeOriginLat,
    activeOriginLng,
    catalogParts,
    suppliers,
    inventory,
  ]);

  const primaryMatch = matchOutput.results[0] ?? null;

  const rankedLocalOffers = useMemo(() => {
    if (!primaryMatch) return [];
    const base = primaryMatch.nearbySuppliers.filter((o) => {
      if (sourceFilter === 'factory') return o.supplierType === 'participating_factory' || o.isSurplus;
      if (sourceFilter === 'repair_shop') return o.supplierType === 'repair_shop';
      if (sourceFilter === 'dealer')
        return o.supplierType === 'authorized_dealer' || o.supplierType === 'industrial_supplier';
      return true;
    });

    const inRadius = isStatewide
      ? base
      : base.filter((o) => o.distanceKm === null || o.distanceKm <= radiusKm);
    const chosen = inRadius.length > 0 ? inRadius : base;

    return chosen
      .map((offer) => {
        const km = offer.distanceKm ?? 4.5;
        const etaMins = estimatePickupMinutes(km);
        const savedHours = Math.max(1, courierWaitHours - etaMins / 60);
        const savedInr = Math.round(hourlyDowntimeInr * savedHours);
        return { offer, etaMins, savedInr };
      })
      .sort((a, b) =>
        isStatewide
          ? a.offer.district.localeCompare(b.offer.district)
          : a.etaMins - b.etaMins
      )
      .slice(0, 18);
  }, [
    primaryMatch,
    sourceFilter,
    radiusKm,
    estimatePickupMinutes,
    hourlyDowntimeInr,
    courierWaitHours,
    isStatewide,
  ]);

  const advanceHold = async (hold: ExpressHoldRecord, nextStatus: ExpressHoldStatus) => {
    try {
      const enteredOtp = otpDrafts[hold.id]?.trim();
      const res = await apiFetch(`/api/express-holds/${encodeURIComponent(hold.id)}`, {
        method: 'PATCH',
        body: JSON.stringify({
          status: nextStatus,
          pickupOtp: nextStatus === 'picked_up_line_restored' ? enteredOtp || hold.pickupOtp : undefined,
        }),
      });
      if (res.ok) {
        await fetchExpressHolds();
        notify(`Hold ${hold.holdCode} → ${HOLD_STATUS_LABELS[nextStatus]}`, 'success');
      } else {
        const errBody = (await res.json().catch(() => ({}))) as { error?: string };
        notify(errBody.error || 'Could not update Express Hold status.', 'error');
      }
    } catch {
      notify('Could not update Express Hold status.', 'error');
    }
  };

  return (
    <div className="max-w-7xl mx-auto px-6 lg:px-8 py-8 space-y-7">
      {/* Top Editorial Header + Pilot Cluster Switcher */}
      <section className="space-y-5">
        <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-5">
          <div className="max-w-2xl space-y-2">
            <div className="font-mono text-[11px] uppercase tracking-[0.16em] text-zinc-500 dark:text-[#B8F34A]">
              Hyper-Local Line-Down Response · All 36 Maharashtra Districts
            </div>
            <h1 className="font-serif text-3xl sm:text-4xl font-semibold tracking-tight text-[#09090B] dark:text-[#F4F4F2]">
              Find a stopped-line spare part nearby, not a day away.
            </h1>
            <p className="text-sm text-zinc-600 dark:text-zinc-400 leading-relaxed">
              Connects unused factory store surplus, local dealers, and nearby repair workshops across every Maharashtra district — even when stock starts on paper registers or WhatsApp lists.
            </p>
          </div>

          {/* All-36-District Selector */}
          <div className="flex items-center gap-2 self-start lg:self-auto shrink-0">
            <label htmlFor="hub-district-select" className="text-xs font-mono text-zinc-500 whitespace-nowrap">
              District:
            </label>
            <select
              id="hub-district-select"
              value={selectedDistrict}
              onChange={(e) => setSelectedDistrict(e.target.value)}
              className="px-3.5 py-2 rounded-lg border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-[#111317] text-xs font-semibold text-[#09090B] dark:text-[#F4F4F2] focus:outline-none focus:border-[#09090B] dark:focus:border-[#B8F34A] cursor-pointer"
            >
              <option value="All">All 36 Maharashtra Districts</option>
              {MAHARASHTRA_DISTRICTS.map((d) => (
                <option key={d} value={d}>
                  {d}
                </option>
              ))}
            </select>
          </div>
        </div>

        {/* Live GPS & 5–100 km Radius Bar */}
        <LocationRadiusBar
          compact
          nearbyCount={participantCounts.total}
          nearbyLabel={isStatewide ? 'stockists across 36 districts' : 'nearby stockists'}
        />

        {/* Cluster Snapshot Strip */}
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
          <div className="p-4 rounded-xl bg-white dark:bg-[#111317] border border-zinc-200 dark:border-zinc-800">
            <div className="text-[11px] font-mono uppercase tracking-wider text-zinc-500">
              Active Coverage Scope
            </div>
            <div className="font-display text-base font-bold text-[#09090B] dark:text-[#F4F4F2] mt-1">
              {selectedDistrict === 'All' ? 'All 36 Maharashtra Districts' : `${selectedDistrict} District`}
            </div>
            <div className="text-[11px] text-zinc-500 mt-0.5 truncate">
              {activeArea
                ? activeArea.primarySectors.join(' · ')
                : 'Equal coverage across all 6 administrative divisions'}
            </div>
          </div>
          <div className="p-4 rounded-xl bg-white dark:bg-[#111317] border border-zinc-200 dark:border-zinc-800">
            <div className="text-[11px] font-mono uppercase tracking-wider text-zinc-500">
              Nearby Stockists
            </div>
            <div className="font-mono text-2xl font-bold text-[#09090B] dark:text-[#F4F4F2] mt-1 tabular-nums">
              {participantCounts.total}
            </div>
            <div className="text-[11px] text-zinc-500 mt-0.5 tabular-nums">
              {participantCounts.factories} factories · {participantCounts.dealers} dealers · {participantCounts.repairShops} repair shops
            </div>
          </div>
          <div className="p-4 rounded-xl bg-white dark:bg-[#111317] border border-zinc-200 dark:border-zinc-800">
            <div className="text-[11px] font-mono uppercase tracking-wider text-zinc-500">
              Fastest Local Pickup
            </div>
            <div className="font-mono text-2xl font-bold text-emerald-700 dark:text-[#B8F34A] mt-1 tabular-nums">
              {rankedLocalOffers[0] ? `~${rankedLocalOffers[0].etaMins} min` : '~35 min'}
            </div>
            <div className="text-[11px] text-zinc-500 mt-0.5">
              2-hr Gate-Pass OTP hold vs {courierWaitHours}h courier
            </div>
          </div>
          <div className="p-4 rounded-xl bg-white dark:bg-[#111317] border border-zinc-200 dark:border-zinc-800">
            <div className="text-[11px] font-mono uppercase tracking-wider text-zinc-500">
              Est. Downtime Avoided
            </div>
            <div className="font-mono text-2xl font-bold text-[#09090B] dark:text-[#F4F4F2] mt-1 tabular-nums">
              ₹
              {(
                rankedLocalOffers[0]?.savedInr ?? Math.round(hourlyDowntimeInr * Math.max(1, courierWaitHours - 0.7))
              ).toLocaleString('en-IN')}
            </div>
            <div className="text-[11px] text-zinc-500 mt-0.5 tabular-nums">
              At ₹{hourlyDowntimeInr.toLocaleString('en-IN')}/hr · {courierWaitHours}h courier baseline
            </div>
          </div>
        </div>

        {/* Clean 4-Tab Workspace Navigation Bar (keeps every pillar 1 click away) */}
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-zinc-200 dark:border-zinc-800 pb-3">
          <div className="flex flex-wrap items-center gap-1.5">
            {(
              [
                ['lookup', '1. Line-Down Lookup', Search],
                ['digitizer', '2. Paper Register / Photo Intake', Camera],
                ['holds', `3. Express Hold Queue (${holds.length})`, KeyRound],
                ['surplus', `4. Dead-Stock Liquidation (${plantOps.deadStockListings.length})`, Factory],
                ['ecosystem', '5. Pilot Pool & 3-Stage Scale', TrendingUp],
              ] as const
            ).map(([tabId, label, Icon]) => {
              const isActive = activeTab === tabId;
              return (
                <button
                  key={tabId}
                  type="button"
                  onClick={() => setActiveTab(tabId)}
                  className={`inline-flex items-center gap-2 px-3.5 py-2 rounded-lg text-xs font-semibold transition-colors cursor-pointer ${
                    isActive
                      ? 'bg-[#09090B] text-[#F4F4F2] dark:bg-[#B8F34A] dark:text-[#09090B]'
                      : 'bg-white dark:bg-[#111317] border border-zinc-200 dark:border-zinc-800 text-zinc-700 dark:text-zinc-300 hover:border-zinc-400'
                  }`}
                >
                  <Icon className="w-3.5 h-3.5" />
                  <span>{label}</span>
                </button>
              );
            })}
          </div>

          <button
            type="button"
            onClick={onOpenUrgentBroadcast}
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border border-zinc-300 dark:border-zinc-700 text-xs font-semibold text-[#09090B] dark:text-[#F4F4F2] hover:border-[#09090B] dark:hover:border-[#B8F34A] cursor-pointer"
          >
            <Zap className="w-3.5 h-3.5 text-emerald-700 dark:text-[#B8F34A]" />
            WhatsApp Radius Alert
          </button>
        </div>
      </section>

      {/* TAB 1: LINE-DOWN EMERGENCY LOOKUP */}
      {activeTab === 'lookup' && (
        <section className="rounded-xl bg-white dark:bg-[#111317] border border-zinc-200 dark:border-zinc-800 overflow-hidden">
          <div className="p-6 space-y-5">
            {/* Quick Breakdown Presets */}
            <div className="flex flex-wrap items-center gap-2">
              <span className="text-[11px] font-mono uppercase tracking-wider text-zinc-500 mr-1">
                Breakdown Scenarios:
              </span>
              {EMERGENCY_SCENARIOS.map((sc) => {
                const isSelected = activeQuery === sc.query;
                return (
                  <button
                    key={sc.id}
                    type="button"
                    onClick={() => {
                      setQueryInput(sc.query);
                      setActiveQuery(sc.query);
                    }}
                    className={`px-2.5 py-1.5 rounded-md text-xs font-medium border transition-colors cursor-pointer ${
                      isSelected
                        ? 'border-[#09090B] dark:border-[#B8F34A] bg-[#09090B] text-[#F4F4F2] dark:bg-[#B8F34A] dark:text-[#09090B]'
                        : 'border-zinc-200 dark:border-zinc-800 text-zinc-700 dark:text-zinc-300 hover:border-zinc-400'
                    }`}
                  >
                    {sc.label}
                  </button>
                );
              })}
            </div>

            {/* Search + Hourly Downtime Cost + Courier Baseline Form */}
            <form
              onSubmit={(e) => {
                e.preventDefault();
                setActiveQuery(queryInput.trim());
              }}
              className="grid grid-cols-1 lg:grid-cols-12 gap-3"
            >
              <div className="lg:col-span-5 flex items-center rounded-lg bg-[#F4F4F2]/70 dark:bg-[#09090B] border border-zinc-200 dark:border-zinc-800 px-3">
                <Search className="w-4 h-4 text-zinc-400 shrink-0" />
                <input
                  type="text"
                  value={queryInput}
                  onChange={(e) => setQueryInput(e.target.value)}
                  placeholder="Type SKU, size, or breakdown query (e.g. 6205 2RS, 4WE6 24V, M18 sensor)…"
                  className="w-full px-3 py-2.5 bg-transparent text-sm text-[#09090B] dark:text-[#F4F4F2] focus:outline-none"
                />
              </div>

              <div className="lg:col-span-3 flex items-center justify-between gap-2 rounded-lg bg-[#F4F4F2]/70 dark:bg-[#09090B] border border-zinc-200 dark:border-zinc-800 px-3">
                <span className="text-[11px] font-mono text-zinc-500 whitespace-nowrap">Loss ₹/hr:</span>
                <input
                  type="number"
                  min={1000}
                  step={2500}
                  value={hourlyDowntimeInr}
                  onChange={(e) => setHourlyDowntimeInr(Math.max(1000, Number(e.target.value) || 1000))}
                  aria-label="Hourly line-down cost in INR"
                  className="w-full py-2.5 bg-transparent text-right font-mono text-sm font-semibold tabular-nums text-[#09090B] dark:text-[#F4F4F2] focus:outline-none"
                />
              </div>

              <div className="lg:col-span-2 flex items-center rounded-lg border border-zinc-200 dark:border-zinc-800 overflow-hidden bg-[#F4F4F2]/70 dark:bg-[#09090B]">
                {[8, 18, 24, 48].map((hrs) => (
                  <button
                    key={hrs}
                    type="button"
                    onClick={() => setCourierWaitHours(hrs)}
                    title={`Compare against ${hrs}-hour courier wait`}
                    className={`flex-1 py-2.5 font-mono text-[11px] font-semibold cursor-pointer ${
                      courierWaitHours === hrs
                        ? 'bg-[#09090B] text-white dark:bg-[#B8F34A] dark:text-[#09090B]'
                        : 'text-zinc-600 dark:text-zinc-400'
                    }`}
                  >
                    {hrs}h
                  </button>
                ))}
              </div>

              <button
                type="submit"
                className="lg:col-span-2 px-4 py-2.5 rounded-lg bg-[#09090B] dark:bg-[#B8F34A] text-[#F4F4F2] dark:text-[#09090B] text-sm font-semibold hover:opacity-90 cursor-pointer"
              >
                Find Nearby
              </button>
            </form>

            {/* Matched Part & Ranked Local Availability Table */}
            {primaryMatch ? (
              <div className="space-y-4">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pt-2 border-t border-zinc-200 dark:border-zinc-800">
                  <div>
                    <div className="text-xs font-mono text-zinc-500">
                      Top Match ({primaryMatch.matchPercentage}%) · {primaryMatch.part.sku} ·{' '}
                      {primaryMatch.part.dimensionsSummary}
                    </div>
                    <div className="flex items-center gap-3 mt-0.5">
                      <h3 className="font-display text-base font-bold text-[#09090B] dark:text-[#F4F4F2]">
                        {primaryMatch.part.name}
                      </h3>
                      <button
                        type="button"
                        onClick={() => onInspectPart(primaryMatch.part)}
                        className="text-xs font-semibold text-zinc-600 dark:text-[#B8F34A] hover:underline cursor-pointer"
                      >
                        Inspect Specs &amp; 3D →
                      </button>
                    </div>
                  </div>

                  {/* Source Type Filter */}
                  <div className="inline-flex rounded-md border border-zinc-200 dark:border-zinc-800 overflow-hidden text-xs self-start">
                    {(
                      [
                        ['all', 'All Sources'],
                        ['factory', 'Factory Surplus'],
                        ['repair_shop', 'Repair Shops'],
                        ['dealer', 'Local Dealers'],
                      ] as const
                    ).map(([key, label]) => (
                      <button
                        key={key}
                        type="button"
                        onClick={() => setSourceFilter(key)}
                        className={`px-2.5 py-1.5 font-medium cursor-pointer ${
                          sourceFilter === key
                            ? 'bg-[#09090B] text-white dark:bg-[#B8F34A] dark:text-[#09090B]'
                            : 'bg-white dark:bg-[#111317] text-zinc-600 dark:text-zinc-400'
                        }`}
                      >
                        {label}
                      </button>
                    ))}
                  </div>
                </div>

                {rankedLocalOffers.length === 0 ? (
                  <div className="p-6 rounded-lg border border-dashed border-zinc-300 dark:border-zinc-700 text-center text-xs text-zinc-500 space-y-2">
                    <p>
                      No {sourceFilter.replace('_', ' ')} stock currently listed for {primaryMatch.part.sku} in{' '}
                      {selectedDistrict === 'All' ? 'Maharashtra' : selectedDistrict}.
                    </p>
                    <button
                      type="button"
                      onClick={() => setSourceFilter('all')}
                      className="font-semibold text-[#09090B] dark:text-[#B8F34A] underline cursor-pointer"
                    >
                      Show all local source types
                    </button>
                  </div>
                ) : (
                  <div className="overflow-x-auto rounded-lg border border-zinc-200 dark:border-zinc-800">
                    <table className="w-full text-xs text-left">
                      <thead className="bg-[#F4F4F2] dark:bg-[#09090B] text-[10px] font-mono uppercase tracking-wider text-zinc-500">
                        <tr>
                          <th className="px-4 py-3">Nearby Holder (Factory / Dealer / Repair Shop)</th>
                          <th className="px-4 py-3">Zone &amp; District</th>
                          <th className="px-4 py-3">Pickup ETA</th>
                          <th className="px-4 py-3">Stock &amp; Freshness</th>
                          <th className="px-4 py-3 text-right">Unit Price</th>
                          <th className="px-4 py-3 text-right">Est. Saved ({courierWaitHours}h)</th>
                          <th className="px-4 py-3 text-right">Action</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-zinc-200 dark:divide-zinc-800">
                        {rankedLocalOffers.map(({ offer, etaMins, savedInr }) => (
                          <tr
                            key={offer.inventoryId}
                            className="hover:bg-[#F4F4F2]/50 dark:hover:bg-zinc-900/50 transition-colors"
                          >
                            <td className="px-4 py-3">
                              <div className="font-semibold text-[#09090B] dark:text-[#F4F4F2] flex items-center gap-1.5">
                                {offer.supplierType === 'repair_shop' ? (
                                  <Wrench className="w-3.5 h-3.5 text-emerald-600 dark:text-[#B8F34A] shrink-0" />
                                ) : offer.supplierType === 'participating_factory' ? (
                                  <Factory className="w-3.5 h-3.5 text-amber-600 dark:text-amber-400 shrink-0" />
                                ) : (
                                  <Building2 className="w-3.5 h-3.5 text-zinc-500 shrink-0" />
                                )}
                                <span>{offer.supplierName}</span>
                              </div>
                              <div className="font-mono text-[10px] text-zinc-500 mt-0.5">
                                {offer.supplierType === 'repair_shop'
                                  ? 'Local Repair Workshop'
                                  : offer.supplierType === 'participating_factory'
                                    ? 'Factory Surplus Stores'
                                    : 'Local Industrial Dealer'}{' '}
                                · Ready at Counter
                              </div>
                            </td>
                            <td className="px-4 py-3 text-zinc-600 dark:text-zinc-300">
                              <div>{offer.industrialAreaName}</div>
                              <div className="font-mono text-[11px] text-zinc-500 tabular-nums">
                                {isStatewide
                                  ? offer.district
                                  : offer.distanceKm !== null
                                    ? `${offer.district} · ~${offer.distanceKm} km away`
                                    : offer.district}
                              </div>
                            </td>
                            <td className="px-4 py-3 font-mono font-semibold text-emerald-700 dark:text-[#B8F34A] tabular-nums">
                              ~{etaMins} min
                            </td>
                            <td className="px-4 py-3 font-mono tabular-nums text-zinc-700 dark:text-zinc-300">
                              <div>{offer.quantity} qty ready</div>
                              <div className="text-[10px] text-zinc-500">{offer.freshnessLabel}</div>
                            </td>
                            <td className="px-4 py-3 text-right font-mono font-bold text-[#09090B] dark:text-[#F4F4F2] tabular-nums">
                              ₹{offer.unitPriceInr.toLocaleString('en-IN')}
                            </td>
                            <td className="px-4 py-3 text-right font-mono text-zinc-600 dark:text-zinc-300 tabular-nums">
                              ₹{savedInr.toLocaleString('en-IN')}
                            </td>
                            <td className="px-4 py-3 text-right">
                              <button
                                type="button"
                                onClick={() =>
                                  onOpenExpressHold(primaryMatch.part, offer, hourlyDowntimeInr)
                                }
                                className="inline-flex items-center gap-1 px-3 py-1.5 rounded-md bg-[#B8F34A] text-[#09090B] text-xs font-bold hover:brightness-95 transition cursor-pointer whitespace-nowrap"
                              >
                                <Zap className="w-3 h-3" />
                                45m Hold
                              </button>
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}
              </div>
            ) : null}
          </div>
        </section>
      )}

      {/* TAB 2: MESSY PAPER REGISTER / PHOTO / WHATSAPP DIGITIZER */}
      {activeTab === 'digitizer' && (
        <section>
          <MessyInventoryImporter
            defaultDistrict={selectedDistrict === 'All' ? 'Ahilyanagar' : selectedDistrict}
            defaultArea={activeArea?.name ?? 'MIDC Industrial Area'}
            defaultOrgName="Plant Maintenance Stores [Demo]"
            onPublished={() => {
              setActiveTab('lookup');
            }}
          />
        </section>
      )}

      {/* TAB 3: ACTIVE EXPRESS HOLDS & GATE-PASS QUEUE */}
      {activeTab === 'holds' && (
        <section className="rounded-xl bg-white dark:bg-[#111317] border border-zinc-200 dark:border-zinc-800 overflow-hidden">
          <div className="px-6 py-4 border-b border-zinc-200 dark:border-zinc-800 flex items-center justify-between gap-3">
            <div>
              <div className="text-[11px] font-mono uppercase tracking-[0.14em] text-zinc-500">
                Speed From Request to Gate Pickup
              </div>
              <h2 className="font-display text-lg font-bold text-[#09090B] dark:text-[#F4F4F2]">
                Active Express Holds &amp; Gate-Pass Pickups ({holds.length})
              </h2>
            </div>
            <button
              type="button"
              onClick={() => void fetchExpressHolds()}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md border border-zinc-200 dark:border-zinc-800 text-xs font-medium text-zinc-600 dark:text-zinc-300 hover:bg-zinc-50 dark:hover:bg-zinc-900 cursor-pointer"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${loadingHolds ? 'animate-spin' : ''}`} />
              Refresh
            </button>
          </div>

          <div className="divide-y divide-zinc-200 dark:divide-zinc-800">
            {holds.map((hold) => {
              const displayOtp = hold.pickupOtpMasked || 'INDQ-****';
              const whatsappUrl = `https://wa.me/?text=${encodeURIComponent(
                `INDIQ EXPRESS HOLD ${hold.holdCode} | ${hold.partName} (${hold.quantity} qty) @ ${hold.supplierName}, ${hold.supplierArea}`
              )}`;
              return (
                <div
                  key={hold.id}
                  className="px-6 py-4 flex flex-col lg:flex-row lg:items-center justify-between gap-4 text-xs"
                >
                  <div className="space-y-1">
                    <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
                      <span className="font-mono font-bold text-[#09090B] dark:text-[#F4F4F2]">
                        {hold.holdCode}
                      </span>
                      <span className="font-mono text-emerald-700 dark:text-[#B8F34A] inline-flex items-center gap-1 font-semibold">
                        <KeyRound className="w-3 h-3" />
                        OTP: {displayOtp}
                      </span>
                      <span className="font-mono text-zinc-500">
                        {HOLD_STATUS_LABELS[hold.status]}
                      </span>
                    </div>
                    <div className="font-semibold text-sm text-[#09090B] dark:text-[#F4F4F2]">
                      {hold.partName} ({hold.quantity} qty · ₹{hold.totalPriceInr.toLocaleString('en-IN')})
                    </div>
                    <div className="text-zinc-600 dark:text-zinc-400">
                      Pickup from <strong>{hold.supplierName}</strong> ({hold.supplierArea}, {hold.supplierDistrict}) ·
                      For {hold.requesterOrg}
                    </div>
                    <div className="font-mono text-[11px] text-zinc-500 tabular-nums">
                      ETA ~{hold.pickupEtaMinutes} min · Est. ₹
                      {hold.estimatedDowntimeSavedInr.toLocaleString('en-IN')} downtime avoided · {hold.machineLineNote}
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center gap-2 shrink-0">
                    {hold.status === 'requested' && (
                      <button
                        type="button"
                        onClick={() => void advanceHold(hold, 'confirmed_held')}
                        className="px-3 py-1.5 rounded-md bg-[#09090B] dark:bg-zinc-800 text-white font-semibold cursor-pointer"
                      >
                        Confirm Set Aside
                      </button>
                    )}
                    {hold.status === 'confirmed_held' && (
                      <button
                        type="button"
                        onClick={() => void advanceHold(hold, 'runner_dispatched')}
                        className="px-3 py-1.5 rounded-md bg-[#09090B] dark:bg-zinc-800 text-white font-semibold cursor-pointer"
                      >
                        Dispatch Runner
                      </button>
                    )}
                    {hold.status === 'runner_dispatched' && (
                      <div className="flex items-center gap-1.5">
                        <input
                          type="text"
                          value={otpDrafts[hold.id] || ''}
                          onChange={(e) =>
                            setOtpDrafts((prev) => ({ ...prev, [hold.id]: e.target.value }))
                          }
                          placeholder="Enter Gate-Pass OTP"
                          aria-label={`Enter Gate-Pass OTP for ${hold.holdCode}`}
                          className="w-32 rounded-md border border-zinc-300 bg-white px-2 py-1.5 font-mono text-xs dark:border-zinc-700 dark:bg-[#09090B]"
                        />
                        <button
                          type="button"
                          onClick={() => void advanceHold(hold, 'picked_up_line_restored')}
                          className="px-3 py-1.5 rounded-md bg-[#B8F34A] text-[#09090B] font-bold cursor-pointer whitespace-nowrap"
                        >
                          Verify OTP
                        </button>
                      </div>
                    )}
                    {hold.status === 'picked_up_line_restored' && (
                      <span className="inline-flex items-center gap-1 font-semibold text-emerald-700 dark:text-[#B8F34A]">
                        <CheckCircle2 className="w-4 h-4" />
                        Line Restored
                      </span>
                    )}
                    <a
                      href={whatsappUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-md border border-zinc-200 dark:border-zinc-700 text-zinc-700 dark:text-zinc-300 hover:bg-zinc-50 dark:hover:bg-zinc-900"
                    >
                      <ExternalLink className="w-3 h-3" />
                      WhatsApp
                    </a>
                  </div>
                </div>
              );
            })}
          </div>
        </section>
      )}

      {/* TAB 4: MIDC DEAD-STOCK & SURPLUS LIQUIDATION EXCHANGE */}
      {activeTab === 'surplus' && (
        <section className="space-y-5">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <div className="text-[11px] font-mono uppercase tracking-[0.14em] text-zinc-500">
                Peer-to-Peer MIDC Plant Store Liquidation · 45-Minute Transfer
              </div>
              <h2 className="font-display text-xl font-bold text-[#09090B] dark:text-[#F4F4F2]">
                Dead-Stock &amp; Unused OEM Surplus Exchange
              </h2>
            </div>
            <button
              type="button"
              onClick={() => setShowPublishSurplus((v) => !v)}
              className="px-3.5 py-2 rounded-lg bg-[#09090B] dark:bg-[#B8F34A] text-[#F4F4F2] dark:text-[#09090B] text-xs font-semibold cursor-pointer"
            >
              {showPublishSurplus ? 'Close Listing Form' : 'List Unused OEM Surplus'}
            </button>
          </div>

          {showPublishSurplus && (
            <form
              onSubmit={(e) => {
                e.preventDefault();
                const part = catalogParts.find((p) => p.id === surplusPartId) ?? catalogParts[0];
                if (!part) return;
                addDeadStockListing({
                  partId: part.id,
                  partSku: part.sku,
                  partName: part.name,
                  category: part.category,
                  plantName: surplusPlant.trim() || 'MIDC Neighboring Manufacturing Unit',
                  district: selectedDistrict === 'All' ? 'Pune' : selectedDistrict,
                  midcArea: surplusMidc.trim() || 'Chakan MIDC Phase II',
                  quantity: Math.max(1, surplusQty),
                  originalCostInr: part.referencePriceInr,
                  liquidationPriceInr: Math.max(100, surplusPrice),
                  condition: 'unused_sealed',
                  deadStockReason:
                    surplusReason.trim() || 'Slow-moving OEM stores balance — sealed genuine condition.',
                  contactPhone: '+91 20 2789 4410',
                  transferEtaMins: 40,
                });
                setShowPublishSurplus(false);
                setSurplusPlant('');
                setSurplusReason('');
                notify(`Published ${part.sku} to MIDC Dead-Stock Exchange.`, 'success');
              }}
              className="p-5 rounded-xl bg-white dark:bg-[#111317] border border-zinc-200 dark:border-zinc-800 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3 text-xs"
            >
              <label className="space-y-1">
                <span className="font-semibold text-zinc-500">Catalog Part</span>
                <select
                  value={surplusPartId}
                  onChange={(e) => {
                    setSurplusPartId(e.target.value);
                    const p = catalogParts.find((c) => c.id === e.target.value);
                    if (p) setSurplusPrice(Math.round(p.referencePriceInr * 0.72));
                  }}
                  className="w-full px-3 py-2 rounded-lg border border-zinc-200 bg-zinc-50 dark:border-zinc-700 dark:bg-[#09090B]"
                >
                  {catalogParts.slice(0, 20).map((p) => (
                    <option key={p.id} value={p.id}>
                      {p.sku} · {p.name}
                    </option>
                  ))}
                </select>
              </label>
              <label className="space-y-1">
                <span className="font-semibold text-zinc-500">Selling Plant / Factory Name</span>
                <input
                  type="text"
                  value={surplusPlant}
                  onChange={(e) => setSurplusPlant(e.target.value)}
                  placeholder="e.g. Chakan Precision Engineering Unit-2"
                  className="w-full px-3 py-2 rounded-lg border border-zinc-200 bg-zinc-50 dark:border-zinc-700 dark:bg-[#09090B]"
                />
              </label>
              <label className="space-y-1">
                <span className="font-semibold text-zinc-500">MIDC Zone</span>
                <input
                  type="text"
                  value={surplusMidc}
                  onChange={(e) => setSurplusMidc(e.target.value)}
                  className="w-full px-3 py-2 rounded-lg border border-zinc-200 bg-zinc-50 dark:border-zinc-700 dark:bg-[#09090B]"
                />
              </label>
              <label className="space-y-1">
                <span className="font-semibold text-zinc-500">Surplus Qty</span>
                <input
                  type="number"
                  min={1}
                  value={surplusQty}
                  onChange={(e) => setSurplusQty(Number(e.target.value))}
                  className="w-full px-3 py-2 rounded-lg border border-zinc-200 bg-zinc-50 font-mono dark:border-zinc-700 dark:bg-[#09090B]"
                />
              </label>
              <label className="space-y-1">
                <span className="font-semibold text-zinc-500">Liquidation Price (INR)</span>
                <input
                  type="number"
                  min={100}
                  value={surplusPrice}
                  onChange={(e) => setSurplusPrice(Number(e.target.value))}
                  className="w-full px-3 py-2 rounded-lg border border-zinc-200 bg-zinc-50 font-mono dark:border-zinc-700 dark:bg-[#09090B]"
                />
              </label>
              <label className="space-y-1">
                <span className="font-semibold text-zinc-500">Reason / Condition Note</span>
                <input
                  type="text"
                  value={surplusReason}
                  onChange={(e) => setSurplusReason(e.target.value)}
                  placeholder="Line upgraded; genuine factory-sealed OEM spare"
                  className="w-full px-3 py-2 rounded-lg border border-zinc-200 bg-zinc-50 dark:border-zinc-700 dark:bg-[#09090B]"
                />
              </label>
              <div className="sm:col-span-2 lg:col-span-3 flex justify-end">
                <button
                  type="submit"
                  className="px-4 py-2 rounded-lg bg-sky-700 text-white dark:bg-[#B8F34A] dark:text-[#09090B] font-semibold cursor-pointer"
                >
                  Publish Dead-Stock Transfer Listing
                </button>
              </div>
            </form>
          )}

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
            {plantOps.deadStockListings.map((ds) => {
              const discountPct = Math.max(
                5,
                Math.round(((ds.originalCostInr - ds.liquidationPriceInr) / Math.max(1, ds.originalCostInr)) * 100)
              );
              return (
                <div
                  key={ds.id}
                  className="p-5 rounded-xl bg-white dark:bg-[#111317] border border-zinc-200 dark:border-zinc-800 flex flex-col justify-between gap-4 text-xs"
                >
                  <div className="space-y-1.5">
                    <div className="flex items-center justify-between font-mono text-[11px]">
                      <span className="font-bold text-sky-700 dark:text-[#B8F34A]">{ds.partSku}</span>
                      <span className="font-semibold text-emerald-700 dark:text-[#B8F34A] tabular-nums">
                        {discountPct}% OFF · {ds.transferEtaMins}m pickup
                      </span>
                    </div>
                    <h3 className="font-display text-sm font-bold text-[#09090B] dark:text-[#F4F4F2]">
                      {ds.partName}
                    </h3>
                    <div className="text-zinc-600 dark:text-zinc-400">
                      {ds.plantName} · {ds.midcArea}, {ds.district}
                    </div>
                    <p className="text-zinc-500">{ds.deadStockReason}</p>
                  </div>
                  <div className="pt-3 border-t border-zinc-100 dark:border-zinc-800 flex items-center justify-between gap-2">
                    <div>
                      <div className="font-mono font-bold text-sm text-[#09090B] dark:text-[#F4F4F2] tabular-nums">
                        ₹{ds.liquidationPriceInr.toLocaleString('en-IN')}{' '}
                        <span className="line-through text-zinc-400 font-normal text-xs">
                          ₹{ds.originalCostInr.toLocaleString('en-IN')}
                        </span>
                      </div>
                      <div className="font-mono text-[11px] text-zinc-500">
                        {ds.quantity} qty · {ds.condition.replace('_', ' ')}
                      </div>
                    </div>
                    {ds.claimedByPlant ? (
                      <span className="inline-flex items-center gap-1 font-semibold text-emerald-700 dark:text-[#B8F34A]">
                        <CheckCircle2 className="w-3.5 h-3.5" />
                        Transfer Locked
                      </span>
                    ) : (
                      <button
                        type="button"
                        onClick={() => {
                          claimDeadStockTransfer(ds.id, 'Emergency Plant Maintenance Unit');
                          notify(`Reserved ${ds.partSku} from ${ds.midcArea} for 45-min transfer.`, 'success');
                        }}
                        className="px-3 py-1.5 rounded-lg bg-[#B8F34A] text-[#09090B] font-bold cursor-pointer whitespace-nowrap"
                      >
                        Request 45m Transfer
                      </button>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        </section>
      )}

      {/* TAB 5: CLUSTER ECOSYSTEM PARTICIPANTS & 3-STAGE SCALE PLAYBOOK */}
      {activeTab === 'ecosystem' && (
        <div className="space-y-10">
          <section className="space-y-4">
            <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3">
              <div>
                <div className="text-[11px] font-mono uppercase tracking-[0.14em] text-zinc-500">
                  Local Industrial Network · {selectedDistrict === 'All' ? 'All 36 Districts' : selectedDistrict}
                </div>
                <h2 className="font-display text-xl font-bold text-[#09090B] dark:text-[#F4F4F2]">
                  Participating Factories, Local Dealers &amp; Repair Workshops
                </h2>
              </div>
              <button
                type="button"
                onClick={onNavigateDirectory}
                className="text-xs font-semibold text-[#09090B] dark:text-[#B8F34A] hover:underline cursor-pointer self-start sm:self-auto"
              >
                Open Nearby Map &amp; Directory →
              </button>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
              {clusterParticipants.map(({ supplier: sup, distanceKm, skuCount }) => (
                <article
                  key={sup.id}
                  className="p-4 rounded-xl bg-white dark:bg-[#111317] border border-zinc-200 dark:border-zinc-800 flex flex-col justify-between gap-3"
                >
                  <div className="space-y-1.5">
                    <div className="flex items-center justify-between gap-2 text-[11px] font-mono text-zinc-500">
                      <span>
                        {sup.entityType === 'repair_shop'
                          ? 'Repair Workshop'
                          : sup.entityType === 'participating_factory'
                            ? 'Factory Stores'
                            : sup.entityType === 'authorized_dealer'
                              ? 'Authorized Dealer'
                              : 'Industrial Supplier'}
                      </span>
                      <span className="tabular-nums text-emerald-700 dark:text-[#B8F34A] font-semibold">
                        {isStatewide ? sup.district : `~${distanceKm} km · ~${estimatePickupMinutes(distanceKm)}m`}
                      </span>
                    </div>
                    <h3 className="font-display text-sm font-bold text-[#09090B] dark:text-[#F4F4F2] flex items-start gap-2">
                      {sup.entityType === 'repair_shop' ? (
                        <Wrench className="w-4 h-4 text-emerald-600 dark:text-[#B8F34A] shrink-0 mt-0.5" />
                      ) : sup.entityType === 'participating_factory' ? (
                        <Factory className="w-4 h-4 text-amber-600 dark:text-amber-400 shrink-0 mt-0.5" />
                      ) : (
                        <Building2 className="w-4 h-4 text-zinc-500 shrink-0 mt-0.5" />
                      )}
                      <span>{sup.businessName}</span>
                    </h3>
                    <div className="text-xs text-zinc-500 flex items-center gap-1">
                      <MapPin className="w-3 h-3 shrink-0" />
                      <span>{sup.industrialAreaName}</span>
                    </div>
                    <div className="text-[11px] text-zinc-500">{sup.categoriesSupplied.join(' · ')}</div>
                  </div>
                  <div className="pt-2.5 border-t border-zinc-100 dark:border-zinc-800 flex items-center justify-between text-[11px] font-mono text-zinc-500 tabular-nums">
                    <span>{skuCount} listed SKUs</span>
                    <span className="inline-flex items-center gap-1">
                      <Clock className="w-3 h-3" />~{sup.responseTimeHours}h reply
                    </span>
                  </div>
                </article>
              ))}
            </div>
          </section>

          <section className="space-y-4">
            <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3">
              <div>
                <div className="text-[11px] font-mono uppercase tracking-[0.14em] text-zinc-500">
                  Statewide Industrial Architecture · Equal 36-District Coverage
                </div>
                <h2 className="font-display text-xl font-bold text-[#09090B] dark:text-[#F4F4F2]">
                  How INDIQ Scales Rapid Spare-Part Pickup Across All 36 Maharashtra Districts
                </h2>
              </div>
              <button
                type="button"
                onClick={onNavigateDirectory}
                className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#09090B] dark:text-[#B8F34A] hover:underline cursor-pointer self-start sm:self-auto"
              >
                <TrendingUp className="w-3.5 h-3.5" />
                Explore All Industrial Hubs →
              </button>
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
              {GROWTH_STAGES.map((item) => (
                <div
                  key={item.stage}
                  className="p-5 rounded-xl bg-white dark:bg-[#111317] border border-zinc-200 dark:border-zinc-800 flex flex-col justify-between gap-4"
                >
                  <div className="space-y-2">
                    <div className="font-mono text-[11px] uppercase tracking-[0.14em] text-zinc-500 dark:text-[#B8F34A]">
                      {item.stage}
                    </div>
                    <h3 className="font-display text-base font-bold text-[#09090B] dark:text-[#F4F4F2]">
                      {item.title}
                    </h3>
                    <p className="text-xs text-zinc-600 dark:text-zinc-400 leading-relaxed">
                      {item.mechanism}
                    </p>
                  </div>
                  <div className="pt-3 border-t border-zinc-100 dark:border-zinc-800 space-y-1 text-[11px]">
                    <div className="text-zinc-500">{item.scope}</div>
                    <div className="font-mono font-semibold text-[#09090B] dark:text-[#F4F4F2] flex items-center gap-1.5">
                      <ShieldCheck className="w-3.5 h-3.5 text-emerald-600 dark:text-[#B8F34A] shrink-0" />
                      <span>{item.proofMetric}</span>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          </section>
        </div>
      )}
    </div>
  );
}
