import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  AlertTriangle,
  Building2,
  CheckCircle2,
  Compass,
  Factory,
  FileText,
  Layers,
  Loader2,
  MapPin,
  Package,
  Plus,
  RefreshCw,
  ShieldCheck,
  Truck,
  Wrench,
} from 'lucide-react';
import { MAHARASHTRA_DISTRICTS } from '../data/maharashtraAreas';
import { useDemo } from '../context/DemoContext';
import { useIndiq } from '../context/IndiqContext';
import { useUserLocation } from '../context/LocationContext';
import { apiFetch } from '../lib/apiClient';
import {
  INDUSTRIAL_MATERIAL_META,
  INITIAL_DEMO_LOGISTICS_LISTINGS,
  INITIAL_DEMO_RESOURCE_PROFILES,
  INITIAL_DEMO_SURPLUS_ITEMS,
  MANUFACTURING_PROCESS_META,
  REPAIR_CATEGORY_META,
  VEHICLE_TYPE_META,
} from '../lib/industrialTaxonomy';
import {
  analyzeRepairRequestAndMatch,
  matchLogisticsCapacity,
  matchManufacturingCapabilities,
  matchSurplusItems,
} from '../lib/networkMatchingEngine';
import {
  buildTrustMeshFromDirectoryCompany,
  buildTrustMeshFromResource,
  buildTrustMeshFromSupplier,
} from '../lib/trustMeshEngine';
import type { IndustrialCompanyRecord } from '../types/maharashtraDb';
import {
  INDIQ_MODULE_META,
  type CompanyResourceProfile,
  type IndiqModuleId,
  type IndustrialMaterialId,
  type LogisticsFleetListing,
  type ManufacturingProcessId,
  type RepairCategoryId,
  type RepairServiceRequest,
  type ServiceQuoteRecord,
  type ServiceRfqModule,
  type ServiceRfqRecord,
  type SurplusExchangeItem,
  type TrustMeshProfile,
  type UnifiedSearchResponse,
  type VehicleTypeId,
} from '../types/network';
import { TrustMeshDrawer } from './TrustMeshDrawer';
import { UnifiedIntentSearchBar } from './UnifiedIntentSearchBar';

async function fetchNetworkJson<T>(url: string, init?: RequestInit): Promise<T> {
  const res = await apiFetch(url, init);
  const body = (await res.json().catch(() => ({}))) as { error?: string } & T;
  if (!res.ok) {
    throw new Error(body.error || `Request failed (${res.status})`);
  }
  return body as T;
}

export type NetworkHubTab =
  | 'capacity'
  | 'jobwork'
  | 'surplus'
  | 'service'
  | 'logistics'
  | 'trustmesh'
  | 'rfqs';

interface NetworkModulesHubProps {
  initialTab?: NetworkHubTab;
  initialQuery?: string;
  onNavigatePartDna: (query?: string) => void;
  onNavigateAuth: () => void;
}

interface NetworkOverviewResponse {
  demoSandbox: boolean;
  mlServiceConfigured: boolean;
  mlServiceStatus: string;
  counts: {
    resources: number;
    realResources: number;
    surplusItems: number;
    logisticsListings: number;
    repairRequests: number;
    serviceRfqs: number;
  };
  resources: CompanyResourceProfile[];
  surplusItems: SurplusExchangeItem[];
  logisticsListings: LogisticsFleetListing[];
  repairRequests: RepairServiceRequest[];
  serviceRfqs: ServiceRfqRecord[];
  serviceQuotes: ServiceQuoteRecord[];
}

export function NetworkModulesHub({
  initialTab = 'capacity',
  initialQuery = '',
  onNavigatePartDna,
  onNavigateAuth,
}: NetworkModulesHubProps) {
  const { user, profile, suppliers, notify } = useIndiq();
  const { activeDemoAccount, isDemoMode } = useDemo();
  const { lat: userLat, lng: userLng } = useUserLocation();
  const canMutate = Boolean(user || isDemoMode);

  const [activeTab, setActiveTab] = useState<NetworkHubTab>(initialTab);
  const [loading, setLoading] = useState(true);
  const [resources, setResources] = useState<CompanyResourceProfile[]>(INITIAL_DEMO_RESOURCE_PROFILES);
  const [surplusItems, setSurplusItems] = useState<SurplusExchangeItem[]>(INITIAL_DEMO_SURPLUS_ITEMS);
  const [logisticsListings, setLogisticsListings] = useState<LogisticsFleetListing[]>(
    INITIAL_DEMO_LOGISTICS_LISTINGS
  );
  const [repairRequests, setRepairRequests] = useState<RepairServiceRequest[]>([]);
  const [serviceRfqs, setServiceRfqs] = useState<ServiceRfqRecord[]>([]);
  const [serviceQuotes, setServiceQuotes] = useState<ServiceQuoteRecord[]>([]);
  const [directoryCompanies, setDirectoryCompanies] = useState<IndustrialCompanyRecord[]>([]);
  const [mlStatusLabel, setMlStatusLabel] = useState('deterministic_typescript_fallback');
  const [trustModalProfile, setTrustModalProfile] = useState<TrustMeshProfile | null>(null);

  // CAPACITYX / JOBBRIDGE constraint filters
  const [selectedProcess, setSelectedProcess] = useState<ManufacturingProcessId | ''>('');
  const [selectedMaterial, setSelectedMaterial] = useState<IndustrialMaterialId | ''>('');
  const [reqLengthMm, setReqLengthMm] = useState('');
  const [reqWidthMm, setReqWidthMm] = useState('');
  const [reqToleranceMm, setReqToleranceMm] = useState('');
  const [reqQty, setReqQty] = useState('');
  const [capDistrict, setCapDistrict] = useState('All');
  const [showAddCapForm, setShowAddCapForm] = useState(false);

  // Add Workshop Capability form state
  const [capFormName, setCapFormName] = useState('');
  const [capFormDistrict, setCapFormDistrict] = useState('Pune');
  const [capFormArea, setCapFormArea] = useState('Chakan MIDC Phase II');
  const [capFormProcess, setCapFormProcess] = useState<ManufacturingProcessId>('cnc_turning');
  const [capFormMaterial, setCapFormMaterial] = useState<IndustrialMaterialId>('ss316');
  const [capFormMaxL, setCapFormMaxL] = useState('1200');
  const [capFormTol, setCapFormTol] = useState('0.02');
  const [capFormHours, setCapFormHours] = useState('40');

  // SURPLUSX state
  const [surplusQuery, setSurplusQuery] = useState(initialQuery);
  const [surplusKind, setSurplusKind] = useState<SurplusExchangeItem['itemKind'] | 'all'>('all');
  const [surplusDistrict, setSurplusDistrict] = useState('All');
  const [showAddSurplusForm, setShowAddSurplusForm] = useState(false);
  const [surpTitle, setSurpTitle] = useState('');
  const [surpCode, setSurpCode] = useState('');
  const [surpSpec, setSurpSpec] = useState('');
  const [surpQty, setSurpQty] = useState('10');
  const [surpPrice, setSurpPrice] = useState('1200');
  const [surpDistrict, setSurpDistrict] = useState('Pune');

  // SERVICEGRAPH state
  const [faultMaker, setFaultMaker] = useState('');
  const [faultModel, setFaultModel] = useState('');
  const [faultSymptoms, setFaultSymptoms] = useState(
    'Hydraulic press pressure drops under hold and 4WE6 24V solenoid coil overheats'
  );
  const [faultDistrict, setFaultDistrict] = useState('All');

  // LOADMESH state
  const [logOrigin, setLogOrigin] = useState('Bhosari');
  const [logDest, setLogDest] = useState('Nashik');
  const [logWeightKg, setLogWeightKg] = useState('2000');
  const [logReturnOnly, setLogReturnOnly] = useState(false);
  const [showAddFleetForm, setShowAddFleetForm] = useState(false);
  const [fleetName, setFleetName] = useState('');
  const [fleetOrigin, setFleetOrigin] = useState('Pune (Bhosari / Chakan)');
  const [fleetDest, setFleetDest] = useState('Nashik (Ambad / Satpur)');
  const [fleetVehicle, setFleetVehicle] = useState<VehicleTypeId>('eicher_7t_open');
  const [fleetMaxKg, setFleetMaxKg] = useState('7000');

  // TRUSTMESH directory search
  const [trustQuery, setTrustQuery] = useState('');

  // Inline Quote Composer for open Service RFQs
  const [quotingRfqId, setQuotingRfqId] = useState<string | null>(null);
  const [quotePrice, setQuotePrice] = useState('15000');
  const [quoteLead, setQuoteLead] = useState('3 working days');
  const [quoteNotes, setQuoteNotes] = useState('');

  useEffect(() => {
    setActiveTab(initialTab);
  }, [initialTab]);

  const loadOverview = useCallback(async () => {
    setLoading(true);
    try {
      const data = await fetchNetworkJson<NetworkOverviewResponse>('/api/network-ops/overview?includeDemo=true');
      setResources(data.resources);
      setSurplusItems(data.surplusItems);
      setLogisticsListings(data.logisticsListings);
      setRepairRequests(data.repairRequests);
      setServiceRfqs(data.serviceRfqs);
      setServiceQuotes(data.serviceQuotes);
      setMlStatusLabel(data.mlServiceStatus);
    } catch {
      // Fallback safely to seeded taxonomy arrays when offline
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadOverview();
  }, [loadOverview, user?.uid, activeDemoAccount?.roleId]);

  useEffect(() => {
    if (activeTab !== 'trustmesh' || directoryCompanies.length > 0) return;
    void fetchNetworkJson<{ companies: IndustrialCompanyRecord[] }>('/api/maharashtra-db/companies?limit=24')
      .then((res) => setDirectoryCompanies(res.companies || []))
      .catch(() => setDirectoryCompanies([]));
  }, [activeTab, directoryCompanies.length]);

  const capabilityMatches = useMemo(() => {
    return matchManufacturingCapabilities(resources, {
      moduleMode: activeTab === 'jobwork' ? 'jobbridge' : activeTab === 'capacity' ? 'capacityx' : 'both',
      processId: selectedProcess || null,
      materialId: selectedMaterial || null,
      requiredLengthMm: reqLengthMm ? Number(reqLengthMm) : null,
      requiredWidthMm: reqWidthMm ? Number(reqWidthMm) : null,
      requiredToleranceMm: reqToleranceMm ? Number(reqToleranceMm) : null,
      quantity: reqQty ? Number(reqQty) : null,
      district: capDistrict,
      buyerLat: userLat,
      buyerLng: userLng,
    });
  }, [
    resources,
    activeTab,
    selectedProcess,
    selectedMaterial,
    reqLengthMm,
    reqWidthMm,
    reqToleranceMm,
    reqQty,
    capDistrict,
    userLat,
    userLng,
  ]);

  const surplusMatches = useMemo(() => {
    return matchSurplusItems(surplusItems, surplusQuery, {
      district: surplusDistrict,
      itemKind: surplusKind,
      buyerLat: userLat,
      buyerLng: userLng,
    });
  }, [surplusItems, surplusQuery, surplusDistrict, surplusKind, userLat, userLng]);

  const repairAdvice = useMemo(() => {
    return analyzeRepairRequestAndMatch(resources, {
      symptomText: faultSymptoms || 'hydraulic repair',
      district: faultDistrict,
      buyerLat: userLat,
      buyerLng: userLng,
    });
  }, [resources, faultSymptoms, faultDistrict, userLat, userLng]);

  const logisticsMatches = useMemo(() => {
    return matchLogisticsCapacity(logisticsListings, {
      origin: logOrigin,
      destination: logDest,
      weightKg: logWeightKg ? Number(logWeightKg) : null,
      returnLoadOnly: logReturnOnly,
    });
  }, [logisticsListings, logOrigin, logDest, logWeightKg, logReturnOnly]);

  const handleIntentNavigate = (
    moduleId: IndiqModuleId,
    rawQuery: string,
    searchRes: UnifiedSearchResponse
  ) => {
    if (moduleId === 'partdna') {
      onNavigatePartDna(rawQuery);
      return;
    }
    if (moduleId === 'capacityx') {
      setActiveTab('capacity');
      if (searchRes.detection.detectedProcess) setSelectedProcess(searchRes.detection.detectedProcess);
      if (searchRes.detection.detectedMaterial) setSelectedMaterial(searchRes.detection.detectedMaterial);
      if (searchRes.detection.detectedLocation) setCapDistrict(searchRes.detection.detectedLocation.district);
    } else if (moduleId === 'jobbridge') {
      setActiveTab('jobwork');
      if (searchRes.detection.detectedProcess) setSelectedProcess(searchRes.detection.detectedProcess);
      if (searchRes.detection.detectedMaterial) setSelectedMaterial(searchRes.detection.detectedMaterial);
      if (searchRes.detection.detectedLocation) setCapDistrict(searchRes.detection.detectedLocation.district);
    } else if (moduleId === 'surplusx') {
      setActiveTab('surplus');
      setSurplusQuery(rawQuery);
      if (searchRes.detection.detectedLocation) setSurplusDistrict(searchRes.detection.detectedLocation.district);
    } else if (moduleId === 'servicegraph') {
      setActiveTab('service');
      setFaultSymptoms(rawQuery);
      if (searchRes.detection.detectedLocation) setFaultDistrict(searchRes.detection.detectedLocation.district);
    } else if (moduleId === 'loadmesh') {
      setActiveTab('logistics');
      if (searchRes.detection.detectedLocation) setLogOrigin(searchRes.detection.detectedLocation.district);
      if (searchRes.detection.detectedDestination) setLogDest(searchRes.detection.detectedDestination.district);
      if (searchRes.detection.detectedWeightKg) setLogWeightKg(String(searchRes.detection.detectedWeightKg));
    } else if (moduleId === 'trustmesh') {
      setActiveTab('trustmesh');
    }
  };

  const requireSignedInAction = (): boolean => {
    if (!canMutate) {
      notify('Sign in or activate a Demo Sandbox account to submit RFQs or publish capabilities.', 'warning');
      onNavigateAuth();
      return false;
    }
    return true;
  };

  const submitServiceRfq = async (payload: {
    module: ServiceRfqModule;
    title: string;
    summarySpecs: Record<string, string | number | boolean>;
    targetDistrict: string;
    targetIndustrialArea: string;
    quantity: number;
    unit: string;
    urgency: 'standard' | 'urgent_24h' | 'breakdown_critical';
    targetProviderIds: string[];
    notes: string;
  }) => {
    if (!requireSignedInAction()) return;
    try {
      const res = await fetchNetworkJson<{ rfq: ServiceRfqRecord }>('/api/network-ops/rfqs', {
        method: 'POST',
        body: JSON.stringify({
          ...payload,
          buyerOrg:
            activeDemoAccount?.organizationName || profile?.organizationName || 'INDIQ Industrial Buyer',
        }),
      });
      setServiceRfqs((prev) => [res.rfq, ...prev]);
      notify(`Submitted ${res.rfq.rfqNumber} (${payload.module.toUpperCase()}).`, 'success');
      setActiveTab('rfqs');
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Unable to create service RFQ.', 'error');
    }
  };

  const handleAddCapability = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!requireSignedInAction()) return;
    try {
      const res = await fetchNetworkJson<{ resource: CompanyResourceProfile }>('/api/network-ops/capabilities', {
        method: 'POST',
        body: JSON.stringify({
          companyName: capFormName.trim(),
          district: capFormDistrict,
          industrialArea: capFormArea.trim(),
          supportsCapacityX: true,
          supportsJobBridge: true,
          processes: [capFormProcess],
          materials: [capFormMaterial],
          maxLengthMm: Number(capFormMaxL) || 1000,
          tightestToleranceMm: Number(capFormTol) || 0.05,
          weeklyAvailableMachineHours: Number(capFormHours) || 40,
        }),
      });
      setResources((prev) => [res.resource, ...prev]);
      setShowAddCapForm(false);
      setCapFormName('');
      notify('Published shared capability listing to CAPACITYX & JOBBRIDGE.', 'success');
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Failed to publish capability.', 'error');
    }
  };

  const handleAddSurplus = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!requireSignedInAction()) return;
    try {
      const res = await fetchNetworkJson<{ item: SurplusExchangeItem }>('/api/network-ops/surplus', {
        method: 'POST',
        body: JSON.stringify({
          sellerName:
            activeDemoAccount?.organizationName || profile?.organizationName || 'Registered Plant Store',
          district: surpDistrict,
          industrialArea: `${surpDistrict} MIDC`,
          itemKind: 'unused_spare',
          title: surpTitle.trim(),
          partNumberOrGrade: surpCode.trim() || 'GENERAL-SURPLUS',
          materialOrSpec: surpSpec.trim() || 'Standard Industrial Grade',
          condition: 'unused_sealed',
          quantityAvailable: Number(surpQty) || 1,
          unit: 'pcs',
          askingPriceInr: Number(surpPrice) || 500,
        }),
      });
      setSurplusItems((prev) => [res.item, ...prev]);
      setShowAddSurplusForm(false);
      setSurpTitle('');
      setSurpCode('');
      setSurpSpec('');
      notify('Listed industrial surplus batch to SURPLUSX.', 'success');
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Failed to list surplus batch.', 'error');
    }
  };

  const handleSubmitRepairDispatch = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!requireSignedInAction()) return;
    try {
      const res = await fetchNetworkJson<{ repairRequest: RepairServiceRequest }>('/api/network-ops/repairs', {
        method: 'POST',
        body: JSON.stringify({
          requesterOrg:
            activeDemoAccount?.organizationName || profile?.organizationName || 'Plant Maintenance Desk',
          district: faultDistrict === 'All' ? 'Pune' : faultDistrict,
          industrialArea: 'MIDC Cluster',
          machineManufacturer: faultMaker.trim() || 'Industrial OEM',
          machineModel: faultModel.trim() || 'Plant Asset',
          symptomNotes: faultSymptoms.trim(),
          urgency: 'urgent_24h',
          targetProviderIds: repairAdvice.matchedProviders.slice(0, 3).map((m) => m.provider.id),
        }),
      });
      setRepairRequests((prev) => [res.repairRequest, ...prev]);
      notify('Repair dispatch request & advisory triage saved to SERVICEGRAPH.', 'success');
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Unable to submit repair request.', 'error');
    }
  };

  const handleAddFleet = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!requireSignedInAction()) return;
    try {
      const res = await fetchNetworkJson<{ listing: LogisticsFleetListing }>('/api/network-ops/logistics', {
        method: 'POST',
        body: JSON.stringify({
          providerName: fleetName.trim(),
          baseDistrict: 'Pune',
          baseIndustrialArea: 'MIDC Corridor',
          originCorridor: fleetOrigin.trim(),
          destinationCorridor: fleetDest.trim(),
          vehicleType: fleetVehicle,
          maxPayloadKg: Number(fleetMaxKg) || 3500,
          isReturnLoadAvailable: true,
          spareCapacityPercent: 60,
          availableFromDate: new Date().toISOString().slice(0, 10),
        }),
      });
      setLogisticsListings((prev) => [res.listing, ...prev]);
      setShowAddFleetForm(false);
      setFleetName('');
      notify('Published transport capacity to LOADMESH.', 'success');
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Failed to list transport fleet.', 'error');
    }
  };

  const handleSendServiceQuote = async (rfq: ServiceRfqRecord) => {
    if (!requireSignedInAction()) return;
    try {
      const res = await fetchNetworkJson<{ quote: ServiceQuoteRecord; rfq: ServiceRfqRecord }>(
        `/api/network-ops/rfqs/${rfq.id}/quotes`,
        {
          method: 'POST',
          body: JSON.stringify({
            providerId: activeDemoAccount?.roleId || user?.uid || 'provider-direct',
            providerName:
              activeDemoAccount?.organizationName || profile?.organizationName || 'INDIQ Industrial Partner',
            quotedPriceInr: Number(quotePrice) || 10000,
            leadTimeDescription: quoteLead.trim() || '3 working days',
            technicalNotes: quoteNotes.trim(),
          }),
        }
      );
      setServiceQuotes((prev) => [res.quote, ...prev]);
      setServiceRfqs((prev) => prev.map((r) => (r.id === res.rfq.id ? res.rfq : r)));
      setQuotingRfqId(null);
      setQuoteNotes('');
      notify(`Submitted quote for ${rfq.rfqNumber}.`, 'success');
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Failed to submit quote.', 'error');
    }
  };

  const handleAcceptServiceQuote = async (quoteId: string) => {
    if (!requireSignedInAction()) return;
    try {
      const res = await fetchNetworkJson<{ quote: ServiceQuoteRecord; rfq: ServiceRfqRecord }>(
        `/api/network-ops/quotes/${quoteId}/accept`,
        { method: 'PATCH' }
      );
      setServiceQuotes((prev) => prev.map((q) => (q.id === res.quote.id ? res.quote : q)));
      setServiceRfqs((prev) => prev.map((r) => (r.id === res.rfq.id ? res.rfq : r)));
      notify(`Accepted quote for ${res.rfq.rfqNumber}.`, 'success');
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Could not accept quote.', 'error');
    }
  };

  const hubTabs: Array<{ id: NetworkHubTab; code: string; label: string; icon: typeof Factory }> = [
    { id: 'capacity', code: 'CAPACITYX', label: 'Mfg Capacity', icon: Factory },
    { id: 'jobwork', code: 'JOBBRIDGE', label: 'Job Work', icon: Layers },
    { id: 'surplus', code: 'SURPLUSX', label: 'Surplus Exchange', icon: Package },
    { id: 'service', code: 'SERVICEGRAPH', label: 'Repair Network', icon: Wrench },
    { id: 'logistics', code: 'LOADMESH', label: 'Freight & Return Load', icon: Truck },
    { id: 'trustmesh', code: 'TRUSTMESH', label: 'Evidence Audit', icon: ShieldCheck },
    { id: 'rfqs', code: 'RFQS', label: `Service RFQs (${serviceRfqs.length})`, icon: FileText },
  ];

  const activeModuleMeta =
    activeTab === 'capacity'
      ? INDIQ_MODULE_META.capacityx
      : activeTab === 'jobwork'
      ? INDIQ_MODULE_META.jobbridge
      : activeTab === 'surplus'
      ? INDIQ_MODULE_META.surplusx
      : activeTab === 'service'
      ? INDIQ_MODULE_META.servicegraph
      : activeTab === 'logistics'
      ? INDIQ_MODULE_META.loadmesh
      : activeTab === 'trustmesh'
      ? INDIQ_MODULE_META.trustmesh
      : null;

  return (
    <div className="max-w-[1380px] mx-auto px-4 sm:px-6 lg:px-8 py-6 space-y-6">
      {/* Header & Unified Intent Search */}
      <div className="rounded-md border border-[#09090B]/12 dark:border-[#F4F4F2]/12 bg-white dark:bg-[#111114] p-5 space-y-4">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <span className="font-mono text-[10px] uppercase tracking-wider px-2 py-0.5 rounded-[4px] bg-[#09090B] dark:bg-[#B8F34A] text-[#B8F34A] dark:text-[#09090B] font-semibold">
                INDUSTRIAL INTELLIGENCE NETWORK
              </span>
              <span className="font-mono text-[11px] text-zinc-500 dark:text-[#A1A1AA]">
                Matcher Engine: {mlStatusLabel.replace(/_/g, ' ')}
              </span>
            </div>
            <h1 className="text-2xl font-bold tracking-tight text-[#09090B] dark:text-[#F4F4F2] mt-2">
              Find. Match. Manufacture. Repair. Move.
            </h1>
            <p className="text-xs text-zinc-600 dark:text-[#A1A1AA] mt-1 max-w-3xl">
              Unified cross-module discovery connecting PARTDNA spares, shared CAPACITYX &amp; JOBBRIDGE machining
              resources, SURPLUSX inventory recovery, SERVICEGRAPH repairs, LOADMESH logistics, and TRUSTMESH evidence.
            </p>
          </div>
          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={() => onNavigatePartDna()}
              className="px-3 py-1.5 rounded border border-[#09090B]/15 dark:border-[#F4F4F2]/15 text-xs font-semibold text-[#09090B] dark:text-[#F4F4F2] hover:border-[#09090B]/40 whitespace-nowrap cursor-pointer"
            >
              Open PARTDNA Spares
            </button>
            <button
              type="button"
              onClick={() => void loadOverview()}
              aria-label="Refresh network workspace"
              className="p-2 rounded border border-[#09090B]/15 dark:border-[#F4F4F2]/15 text-zinc-600 dark:text-[#A1A1AA] hover:text-[#09090B] dark:hover:text-[#F4F4F2] cursor-pointer"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
            </button>
          </div>
        </div>

        <UnifiedIntentSearchBar onNavigateModule={handleIntentNavigate} compact />
      </div>

      {/* Horizontal Module Switcher */}
      <div className="flex items-center gap-1.5 overflow-x-auto pb-1">
        {hubTabs.map((tab) => {
          const Icon = tab.icon;
          const active = activeTab === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              onClick={() => setActiveTab(tab.id)}
              className={`inline-flex items-center gap-2 px-3.5 py-2 rounded-md border text-xs font-semibold whitespace-nowrap transition-colors cursor-pointer ${
                active
                  ? 'bg-[#09090B] dark:bg-[#B8F34A] text-[#F4F4F2] dark:text-[#09090B] border-transparent'
                  : 'bg-white dark:bg-[#111114] text-zinc-700 dark:text-zinc-300 border-[#09090B]/12 dark:border-[#F4F4F2]/12 hover:border-[#09090B]/35'
              }`}
            >
              <Icon className="w-3.5 h-3.5 shrink-0" />
              <span className="font-mono text-[10px] opacity-75">{tab.code}</span>
              <span>{tab.label}</span>
            </button>
          );
        })}
      </div>

      {activeModuleMeta && (
        <div className="rounded-md border border-[#09090B]/10 dark:border-[#F4F4F2]/10 bg-white/70 dark:bg-[#111114]/70 px-4 py-3 flex flex-wrap items-center justify-between gap-2">
          <div>
            <span className="font-mono text-[11px] font-semibold text-[#09090B] dark:text-[#B8F34A]">
              {activeModuleMeta.code} · {activeModuleMeta.title}
            </span>
            <p className="text-xs text-zinc-600 dark:text-[#A1A1AA] mt-0.5">{activeModuleMeta.description}</p>
          </div>
          {(activeTab === 'capacity' || activeTab === 'jobwork') && (
            <span className="font-mono text-[11px] text-zinc-500 dark:text-[#A1A1AA]">
              Shared Capability Graph (Zero duplicate provider records)
            </span>
          )}
        </div>
      )}

      {/* ==================== TAB 1 & 2: CAPACITYX & JOBBRIDGE (SHARED PROVIDER GRAPH) ==================== */}
      {(activeTab === 'capacity' || activeTab === 'jobwork') && (
        <div className="space-y-4">
          <div className="rounded-md border border-[#09090B]/12 dark:border-[#F4F4F2]/12 bg-white dark:bg-[#111114] p-4 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h2 className="text-sm font-bold text-[#09090B] dark:text-[#F4F4F2]">
                Engineering Constraint Matcher ({activeTab === 'capacity' ? 'Batch Production Capacity' : 'Precision Job-Work'})
              </h2>
              <button
                type="button"
                onClick={() => setShowAddCapForm((v) => !v)}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded bg-[#09090B] dark:bg-[#B8F34A] text-[#F4F4F2] dark:text-[#09090B] text-xs font-semibold whitespace-nowrap cursor-pointer"
              >
                <Plus className="w-3.5 h-3.5" />
                <span>{showAddCapForm ? 'Close Form' : 'Publish Machine Capability'}</span>
              </button>
            </div>

            {showAddCapForm && (
              <form
                onSubmit={(e) => void handleAddCapability(e)}
                className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 pt-3 border-t border-[#09090B]/10 dark:border-[#F4F4F2]/10"
              >
                <input
                  required
                  value={capFormName}
                  onChange={(e) => setCapFormName(e.target.value)}
                  placeholder="Workshop / Factory Name"
                  className="px-3 py-2 rounded border border-[#09090B]/15 dark:border-[#F4F4F2]/15 bg-transparent text-xs"
                />
                <select
                  value={capFormDistrict}
                  onChange={(e) => setCapFormDistrict(e.target.value)}
                  className="px-3 py-2 rounded border border-[#09090B]/15 dark:border-[#F4F4F2]/15 bg-white dark:bg-[#111114] text-xs"
                >
                  {MAHARASHTRA_DISTRICTS.map((d) => (
                    <option key={d} value={d}>{d}</option>
                  ))}
                </select>
                <input
                  required
                  value={capFormArea}
                  onChange={(e) => setCapFormArea(e.target.value)}
                  placeholder="MIDC Industrial Area"
                  className="px-3 py-2 rounded border border-[#09090B]/15 dark:border-[#F4F4F2]/15 bg-transparent text-xs"
                />
                <select
                  value={capFormProcess}
                  onChange={(e) => setCapFormProcess(e.target.value as ManufacturingProcessId)}
                  className="px-3 py-2 rounded border border-[#09090B]/15 dark:border-[#F4F4F2]/15 bg-white dark:bg-[#111114] text-xs"
                >
                  {Object.values(MANUFACTURING_PROCESS_META).map((p) => (
                    <option key={p.id} value={p.id}>{p.label}</option>
                  ))}
                </select>
                <select
                  value={capFormMaterial}
                  onChange={(e) => setCapFormMaterial(e.target.value as IndustrialMaterialId)}
                  className="px-3 py-2 rounded border border-[#09090B]/15 dark:border-[#F4F4F2]/15 bg-white dark:bg-[#111114] text-xs"
                >
                  {Object.values(INDUSTRIAL_MATERIAL_META).map((m) => (
                    <option key={m.id} value={m.id}>{m.label}</option>
                  ))}
                </select>
                <input
                  type="number"
                  value={capFormMaxL}
                  onChange={(e) => setCapFormMaxL(e.target.value)}
                  placeholder="Max Length (mm)"
                  className="px-3 py-2 rounded border border-[#09090B]/15 dark:border-[#F4F4F2]/15 bg-transparent text-xs"
                />
                <input
                  type="number"
                  step="0.005"
                  value={capFormTol}
                  onChange={(e) => setCapFormTol(e.target.value)}
                  placeholder="Tightest Tolerance (±mm)"
                  className="px-3 py-2 rounded border border-[#09090B]/15 dark:border-[#F4F4F2]/15 bg-transparent text-xs"
                />
                <button
                  type="submit"
                  className="px-4 py-2 rounded bg-[#09090B] dark:bg-[#B8F34A] text-[#F4F4F2] dark:text-[#09090B] text-xs font-semibold cursor-pointer"
                >
                  Save to Unified Network
                </button>
              </form>
            )}

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-6 gap-2.5">
              <select
                aria-label="Filter process"
                value={selectedProcess}
                onChange={(e) => setSelectedProcess(e.target.value as ManufacturingProcessId | '')}
                className="px-3 py-2 rounded border border-[#09090B]/15 dark:border-[#F4F4F2]/15 bg-white dark:bg-[#111114] text-xs"
              >
                <option value="">All Processes</option>
                {Object.values(MANUFACTURING_PROCESS_META).map((p) => (
                  <option key={p.id} value={p.id}>{p.label}</option>
                ))}
              </select>
              <select
                aria-label="Filter material"
                value={selectedMaterial}
                onChange={(e) => setSelectedMaterial(e.target.value as IndustrialMaterialId | '')}
                className="px-3 py-2 rounded border border-[#09090B]/15 dark:border-[#F4F4F2]/15 bg-white dark:bg-[#111114] text-xs"
              >
                <option value="">All Materials</option>
                {Object.values(INDUSTRIAL_MATERIAL_META).map((m) => (
                  <option key={m.id} value={m.id}>{m.label}</option>
                ))}
              </select>
              <input
                type="number"
                value={reqLengthMm}
                onChange={(e) => setReqLengthMm(e.target.value)}
                placeholder="Job Length (mm)"
                className="px-3 py-2 rounded border border-[#09090B]/15 dark:border-[#F4F4F2]/15 bg-transparent text-xs tabular-nums"
              />
              <input
                type="number"
                step="0.005"
                value={reqToleranceMm}
                onChange={(e) => setReqToleranceMm(e.target.value)}
                placeholder="Req. Tolerance (±mm)"
                className="px-3 py-2 rounded border border-[#09090B]/15 dark:border-[#F4F4F2]/15 bg-transparent text-xs tabular-nums"
              />
              <input
                type="number"
                value={reqQty}
                onChange={(e) => setReqQty(e.target.value)}
                placeholder="Batch Qty"
                className="px-3 py-2 rounded border border-[#09090B]/15 dark:border-[#F4F4F2]/15 bg-transparent text-xs tabular-nums"
              />
              <select
                aria-label="Filter district"
                value={capDistrict}
                onChange={(e) => setCapDistrict(e.target.value)}
                className="px-3 py-2 rounded border border-[#09090B]/15 dark:border-[#F4F4F2]/15 bg-white dark:bg-[#111114] text-xs"
              >
                <option value="All">All Maharashtra Districts</option>
                {MAHARASHTRA_DISTRICTS.map((d) => (
                  <option key={d} value={d}>{d}</option>
                ))}
              </select>
            </div>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
            {capabilityMatches.map((match) => (
              <div
                key={match.provider.id}
                className={`rounded-md border p-4 space-y-3 bg-white dark:bg-[#111114] ${
                  match.eligible
                    ? 'border-[#09090B]/15 dark:border-[#F4F4F2]/15'
                    : 'border-amber-500/35 opacity-85'
                }`}
              >
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <div className="flex flex-wrap items-center gap-1.5">
                      <span
                        className={`font-mono text-[10px] px-2 py-0.5 rounded-[4px] font-semibold ${
                          match.eligible
                            ? 'bg-emerald-500/15 text-emerald-700 dark:text-[#B8F34A]'
                            : 'bg-amber-500/15 text-amber-700 dark:text-amber-300'
                        }`}
                      >
                        {match.eligible ? `ELIGIBLE · ${match.score}%` : 'CONSTRAINT MISMATCH'}
                      </span>
                      {match.provider.isDemo && (
                        <span className="font-mono text-[10px] px-2 py-0.5 rounded-[4px] border border-[#09090B]/15 dark:border-[#F4F4F2]/15 text-zinc-500">
                          Demo Sandbox
                        </span>
                      )}
                    </div>
                    <h3 className="text-base font-bold text-[#09090B] dark:text-[#F4F4F2] mt-1.5">
                      {match.provider.companyName}
                    </h3>
                    <p className="text-xs text-zinc-500 dark:text-[#A1A1AA] flex items-center gap-1 mt-0.5">
                      <MapPin className="w-3 h-3 shrink-0" />
                      <span>
                        {match.provider.industrialArea}, {match.provider.district}
                        {match.distanceKm !== null ? ` · ~${match.distanceKm} km` : ''}
                      </span>
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => setTrustModalProfile(buildTrustMeshFromResource(match.provider))}
                    className="px-2.5 py-1 rounded border border-[#09090B]/15 dark:border-[#F4F4F2]/15 text-[11px] font-mono text-[#09090B] dark:text-[#B8F34A] hover:border-[#09090B]/40 whitespace-nowrap cursor-pointer"
                  >
                    TRUSTMESH Audit
                  </button>
                </div>

                <p className="text-xs text-zinc-600 dark:text-zinc-300">{match.explanation}</p>

                <div className="grid grid-cols-3 gap-2 text-[11px] font-mono bg-[#F4F4F2] dark:bg-[#18181B] p-2.5 rounded">
                  <div>
                    <span className="text-zinc-500 block">Envelope Max</span>
                    <span className="font-semibold tabular-nums">
                      {match.provider.maxEnvelopeMm.length}×{match.provider.maxEnvelopeMm.width} mm
                    </span>
                  </div>
                  <div>
                    <span className="text-zinc-500 block">Tolerance</span>
                    <span className="font-semibold tabular-nums">±{match.provider.tightestToleranceMm} mm</span>
                  </div>
                  <div>
                    <span className="text-zinc-500 block">Open Hours / Wk</span>
                    <span className="font-semibold tabular-nums">
                      {match.provider.weeklyAvailableMachineHours !== null
                        ? `${match.provider.weeklyAvailableMachineHours} hrs`
                        : 'On RFQ'}
                    </span>
                  </div>
                </div>

                {match.rejectionReasons.length > 0 && (
                  <div className="rounded bg-amber-500/10 border border-amber-500/30 px-3 py-2 text-xs text-amber-800 dark:text-amber-300 space-y-1">
                    {match.rejectionReasons.map((r) => (
                      <div key={r} className="flex items-start gap-1.5">
                        <AlertTriangle className="w-3.5 h-3.5 shrink-0 mt-0.5" />
                        <span>{r}</span>
                      </div>
                    ))}
                  </div>
                )}

                <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-[#09090B]/10 dark:border-[#F4F4F2]/10">
                  <span className="text-[11px] text-zinc-500 dark:text-[#A1A1AA]">
                    Processes: {match.provider.processes.map((p) => MANUFACTURING_PROCESS_META[p].shortLabel).join(', ')}
                  </span>
                  <button
                    type="button"
                    onClick={() =>
                      void submitServiceRfq({
                        module: activeTab === 'jobwork' ? 'job_work' : 'manufacturing',
                        title: `${activeTab === 'jobwork' ? 'Job Work' : 'Production Batch'} @ ${match.provider.companyName}`,
                        summarySpecs: {
                          process: selectedProcess || match.provider.processes[0],
                          material: selectedMaterial || match.provider.materials[0],
                          toleranceMm: reqToleranceMm || match.provider.tightestToleranceMm,
                        },
                        targetDistrict: match.provider.district,
                        targetIndustrialArea: match.provider.industrialArea,
                        quantity: Number(reqQty) || 10,
                        unit: 'pcs',
                        urgency: 'standard',
                        targetProviderIds: [match.provider.id],
                        notes: `Sent via ${activeTab === 'jobwork' ? 'JOBBRIDGE' : 'CAPACITYX'} matcher.`,
                      })
                    }
                    className="px-3 py-1.5 rounded bg-[#09090B] dark:bg-[#B8F34A] text-[#F4F4F2] dark:text-[#09090B] text-xs font-semibold whitespace-nowrap cursor-pointer"
                  >
                    Request {activeTab === 'jobwork' ? 'Job-Work' : 'Capacity'} RFQ
                  </button>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* ==================== TAB 3: SURPLUSX ==================== */}
      {activeTab === 'surplus' && (
        <div className="space-y-4">
          <div className="rounded-md border border-[#09090B]/12 dark:border-[#F4F4F2]/12 bg-white dark:bg-[#111114] p-4 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex flex-wrap items-center gap-2 flex-1">
                <input
                  value={surplusQuery}
                  onChange={(e) => setSurplusQuery(e.target.value)}
                  placeholder="Search unused bearings, SS316L offcuts, valve shafts..."
                  className="flex-1 min-w-[220px] px-3 py-2 rounded border border-[#09090B]/15 dark:border-[#F4F4F2]/15 bg-transparent text-xs"
                />
                <select
                  value={surplusKind}
                  onChange={(e) => setSurplusKind(e.target.value as SurplusExchangeItem['itemKind'] | 'all')}
                  className="px-3 py-2 rounded border border-[#09090B]/15 dark:border-[#F4F4F2]/15 bg-white dark:bg-[#111114] text-xs"
                >
                  <option value="all">All Surplus Categories</option>
                  <option value="unused_spare">Unused Spare Parts</option>
                  <option value="excess_raw_material">Excess Raw Material</option>
                  <option value="dead_stock_batch">Dead-Stock Batch</option>
                  <option value="factory_accessory">Factory Accessories</option>
                </select>
                <select
                  value={surplusDistrict}
                  onChange={(e) => setSurplusDistrict(e.target.value)}
                  className="px-3 py-2 rounded border border-[#09090B]/15 dark:border-[#F4F4F2]/15 bg-white dark:bg-[#111114] text-xs"
                >
                  <option value="All">All Districts</option>
                  {MAHARASHTRA_DISTRICTS.map((d) => (
                    <option key={d} value={d}>{d}</option>
                  ))}
                </select>
              </div>
              <button
                type="button"
                onClick={() => setShowAddSurplusForm((v) => !v)}
                className="inline-flex items-center gap-1.5 px-3 py-2 rounded bg-[#09090B] dark:bg-[#B8F34A] text-[#F4F4F2] dark:text-[#09090B] text-xs font-semibold whitespace-nowrap cursor-pointer"
              >
                <Plus className="w-3.5 h-3.5" />
                <span>{showAddSurplusForm ? 'Cancel' : 'List Surplus Stock'}</span>
              </button>
            </div>

            {showAddSurplusForm && (
              <form
                onSubmit={(e) => void handleAddSurplus(e)}
                className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5 pt-3 border-t border-[#09090B]/10 dark:border-[#F4F4F2]/10"
              >
                <input
                  required
                  value={surpTitle}
                  onChange={(e) => setSurpTitle(e.target.value)}
                  placeholder="Surplus Title (e.g. Unused SKF 6308 Bearings)"
                  className="px-3 py-2 rounded border border-[#09090B]/15 dark:border-[#F4F4F2]/15 bg-transparent text-xs"
                />
                <input
                  required
                  value={surpCode}
                  onChange={(e) => setSurpCode(e.target.value)}
                  placeholder="Part No. / Material Grade"
                  className="px-3 py-2 rounded border border-[#09090B]/15 dark:border-[#F4F4F2]/15 bg-transparent text-xs"
                />
                <input
                  value={surpSpec}
                  onChange={(e) => setSurpSpec(e.target.value)}
                  placeholder="Spec / Dimensions"
                  className="px-3 py-2 rounded border border-[#09090B]/15 dark:border-[#F4F4F2]/15 bg-transparent text-xs"
                />
                <input
                  type="number"
                  value={surpQty}
                  onChange={(e) => setSurpQty(e.target.value)}
                  placeholder="Quantity"
                  className="px-3 py-2 rounded border border-[#09090B]/15 dark:border-[#F4F4F2]/15 bg-transparent text-xs"
                />
                <input
                  type="number"
                  value={surpPrice}
                  onChange={(e) => setSurpPrice(e.target.value)}
                  placeholder="Asking Price (INR)"
                  className="px-3 py-2 rounded border border-[#09090B]/15 dark:border-[#F4F4F2]/15 bg-transparent text-xs"
                />
                <div className="flex gap-2">
                  <select
                    value={surpDistrict}
                    onChange={(e) => setSurpDistrict(e.target.value)}
                    className="flex-1 px-3 py-2 rounded border border-[#09090B]/15 dark:border-[#F4F4F2]/15 bg-white dark:bg-[#111114] text-xs"
                  >
                    {MAHARASHTRA_DISTRICTS.map((d) => (
                      <option key={d} value={d}>{d}</option>
                    ))}
                  </select>
                  <button
                    type="submit"
                    className="px-4 py-2 rounded bg-[#09090B] dark:bg-[#B8F34A] text-[#F4F4F2] dark:text-[#09090B] text-xs font-semibold cursor-pointer"
                  >
                    Publish
                  </button>
                </div>
              </form>
            )}
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
            {surplusMatches.map(({ item, distanceKm, reasons }) => (
              <div
                key={item.id}
                className="rounded-md border border-[#09090B]/12 dark:border-[#F4F4F2]/12 bg-white dark:bg-[#111114] p-4 flex flex-col justify-between gap-3"
              >
                <div className="space-y-2">
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-mono text-[10px] uppercase tracking-wider px-2 py-0.5 rounded-[4px] bg-[#F4F4F2] dark:bg-[#18181B] text-[#09090B] dark:text-[#B8F34A]">
                      {item.condition.replace(/_/g, ' ')}
                    </span>
                    {item.isDemo && (
                      <span className="font-mono text-[10px] text-zinc-500">Demo Sandbox</span>
                    )}
                  </div>
                  <h3 className="text-sm font-bold text-[#09090B] dark:text-[#F4F4F2]">{item.title}</h3>
                  <p className="text-xs text-zinc-500 dark:text-[#A1A1AA]">
                    {item.sellerName} · {item.industrialArea}, {item.district}
                    {distanceKm !== null ? ` (~${distanceKm} km)` : ''}
                  </p>
                  <div className="text-xs bg-[#F4F4F2] dark:bg-[#18181B] p-2.5 rounded space-y-1 font-mono">
                    <div>Spec: {item.materialOrSpec}</div>
                    <div>Dim: {item.dimensionsSummary}</div>
                    <div className="tabular-nums">
                      Qty: {item.quantityAvailable} {item.unit} · Asking ₹{item.askingPriceInr.toLocaleString('en-IN')}/{item.unit}
                    </div>
                  </div>
                  {reasons.length > 0 && (
                    <p className="text-[11px] text-emerald-700 dark:text-[#B8F34A]">{reasons.join(' · ')}</p>
                  )}
                </div>

                <button
                  type="button"
                  onClick={() =>
                    void submitServiceRfq({
                      module: 'surplus',
                      title: `Surplus Offer: ${item.title}`,
                      summarySpecs: {
                        partOrGrade: item.partNumberOrGrade,
                        askingPriceInr: item.askingPriceInr,
                        condition: item.condition,
                      },
                      targetDistrict: item.district,
                      targetIndustrialArea: item.industrialArea,
                      quantity: Math.min(item.quantityAvailable, 5),
                      unit: item.unit,
                      urgency: 'urgent_24h',
                      targetProviderIds: [item.id],
                      notes: `Pickup/negotiation inquiry for ${item.title}.`,
                    })
                  }
                  className="w-full py-2 rounded bg-[#09090B] dark:bg-[#B8F34A] text-[#F4F4F2] dark:text-[#09090B] text-xs font-semibold cursor-pointer"
                >
                  Request Surplus Quote / Pickup
                </button>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* ==================== TAB 4: SERVICEGRAPH ==================== */}
      {activeTab === 'service' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
          <form
            onSubmit={(e) => void handleSubmitRepairDispatch(e)}
            className="lg:col-span-5 rounded-md border border-[#09090B]/12 dark:border-[#F4F4F2]/12 bg-white dark:bg-[#111114] p-4 space-y-3"
          >
            <h2 className="text-sm font-bold text-[#09090B] dark:text-[#F4F4F2]">
              Breakdown Fault Intake &amp; Repair Dispatch
            </h2>
            <div className="rounded border border-amber-500/40 bg-amber-500/10 p-2.5 text-[11px] text-amber-800 dark:text-amber-300 flex items-start gap-2">
              <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" />
              <span>{repairAdvice.advisoryNotice}</span>
            </div>
            <div className="grid grid-cols-2 gap-2">
              <input
                value={faultMaker}
                onChange={(e) => setFaultMaker(e.target.value)}
                placeholder="Machine Make (e.g. Mazak / Clyde)"
                className="px-3 py-2 rounded border border-[#09090B]/15 dark:border-[#F4F4F2]/15 bg-transparent text-xs"
              />
              <input
                value={faultModel}
                onChange={(e) => setFaultModel(e.target.value)}
                placeholder="Model / Asset ID"
                className="px-3 py-2 rounded border border-[#09090B]/15 dark:border-[#F4F4F2]/15 bg-transparent text-xs"
              />
            </div>
            <textarea
              required
              rows={3}
              value={faultSymptoms}
              onChange={(e) => setFaultSymptoms(e.target.value)}
              placeholder="Describe symptoms: e.g. 5 HP motor tripping overload / hydraulic valve leaking..."
              className="w-full px-3 py-2 rounded border border-[#09090B]/15 dark:border-[#F4F4F2]/15 bg-transparent text-xs"
            />
            <select
              value={faultDistrict}
              onChange={(e) => setFaultDistrict(e.target.value)}
              className="w-full px-3 py-2 rounded border border-[#09090B]/15 dark:border-[#F4F4F2]/15 bg-white dark:bg-[#111114] text-xs"
            >
              <option value="All">All Maharashtra Clusters</option>
              {MAHARASHTRA_DISTRICTS.map((d) => (
                <option key={d} value={d}>{d}</option>
              ))}
            </select>

            <div className="rounded bg-[#F4F4F2] dark:bg-[#18181B] p-3 space-y-2 text-xs">
              <div className="font-mono text-[10px] uppercase tracking-wider text-zinc-500">
                Advisory Triage Category: {repairAdvice.categoryLabel}
              </div>
              <ul className="list-disc pl-4 space-y-1 text-zinc-700 dark:text-zinc-300 text-[11px]">
                {repairAdvice.inspectionChecklist.map((step) => (
                  <li key={step}>{step}</li>
                ))}
              </ul>
            </div>

            <button
              type="submit"
              className="w-full py-2 rounded bg-[#09090B] dark:bg-[#B8F34A] text-[#F4F4F2] dark:text-[#09090B] text-xs font-semibold cursor-pointer"
            >
              Log Repair Request &amp; Notify Matched Workshops
            </button>
          </form>

          <div className="lg:col-span-7 space-y-3">
            <h2 className="text-sm font-bold text-[#09090B] dark:text-[#F4F4F2]">
              Matched Repair Specialists ({repairAdvice.matchedProviders.length})
            </h2>
            {repairAdvice.matchedProviders.map(({ provider, distanceKm, score, reasons }) => (
              <div
                key={provider.id}
                className="rounded-md border border-[#09090B]/12 dark:border-[#F4F4F2]/12 bg-white dark:bg-[#111114] p-4 space-y-2.5"
              >
                <div className="flex flex-wrap items-start justify-between gap-2">
                  <div>
                    <div className="flex items-center gap-2">
                      <span className="font-mono text-[10px] px-2 py-0.5 rounded-[4px] bg-emerald-500/15 text-emerald-700 dark:text-[#B8F34A] font-semibold">
                        MATCH {score}%
                      </span>
                      {provider.onSiteFieldVisit && (
                        <span className="font-mono text-[10px] text-zinc-500">On-Site Visit</span>
                      )}
                      {provider.isDemo && (
                        <span className="font-mono text-[10px] text-zinc-500">Demo Sandbox</span>
                      )}
                    </div>
                    <h3 className="text-sm font-bold text-[#09090B] dark:text-[#F4F4F2] mt-1">
                      {provider.companyName}
                    </h3>
                    <p className="text-xs text-zinc-500 dark:text-[#A1A1AA]">
                      {provider.industrialArea}, {provider.district}
                      {distanceKm !== null ? ` · ~${distanceKm} km` : ''}
                    </p>
                  </div>
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => setTrustModalProfile(buildTrustMeshFromResource(provider))}
                      className="px-2.5 py-1 rounded border border-[#09090B]/15 dark:border-[#F4F4F2]/15 text-[11px] font-mono cursor-pointer"
                    >
                      TRUSTMESH
                    </button>
                    <button
                      type="button"
                      onClick={() =>
                        void submitServiceRfq({
                          module: 'repair',
                          title: `Repair Service: ${repairAdvice.categoryLabel}`,
                          summarySpecs: {
                            maker: faultMaker || 'Plant Equipment',
                            symptoms: faultSymptoms.slice(0, 120),
                          },
                          targetDistrict: provider.district,
                          targetIndustrialArea: provider.industrialArea,
                          quantity: 1,
                          unit: 'visit',
                          urgency: 'breakdown_critical',
                          targetProviderIds: [provider.id],
                          notes: faultSymptoms,
                        })
                      }
                      className="px-3 py-1.5 rounded bg-[#09090B] dark:bg-[#B8F34A] text-[#F4F4F2] dark:text-[#09090B] text-xs font-semibold cursor-pointer"
                    >
                      Send Repair RFQ
                    </button>
                  </div>
                </div>
                <p className="text-xs text-zinc-600 dark:text-zinc-300">{reasons.join(' · ')}</p>
              </div>
            ))}

            {repairRequests.length > 0 && (
              <div className="rounded-md border border-[#09090B]/12 dark:border-[#F4F4F2]/12 bg-white dark:bg-[#111114] p-4 space-y-2">
                <h3 className="text-xs font-mono uppercase tracking-wider text-zinc-500">
                  Submitted Repair Dispatch Logs ({repairRequests.length})
                </h3>
                {repairRequests.slice(0, 4).map((rr) => (
                  <div key={rr.id} className="text-xs border-t border-[#09090B]/10 dark:border-[#F4F4F2]/10 pt-2">
                    <span className="font-semibold">{rr.machineManufacturer} {rr.machineModel}</span> · {rr.district} ·{' '}
                    <span className="font-mono text-[11px] text-emerald-700 dark:text-[#B8F34A]">{rr.status}</span>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      )}

      {/* ==================== TAB 5: LOADMESH ==================== */}
      {activeTab === 'logistics' && (
        <div className="space-y-4">
          <div className="rounded-md border border-[#09090B]/12 dark:border-[#F4F4F2]/12 bg-white dark:bg-[#111114] p-4 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h2 className="text-sm font-bold text-[#09090B] dark:text-[#F4F4F2]">
                Corridor Freight &amp; Return-Load Capacity Matcher
              </h2>
              <button
                type="button"
                onClick={() => setShowAddFleetForm((v) => !v)}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded bg-[#09090B] dark:bg-[#B8F34A] text-[#F4F4F2] dark:text-[#09090B] text-xs font-semibold cursor-pointer"
              >
                <Plus className="w-3.5 h-3.5" />
                <span>{showAddFleetForm ? 'Close' : 'Register Truck / Return Load'}</span>
              </button>
            </div>

            {showAddFleetForm && (
              <form
                onSubmit={(e) => void handleAddFleet(e)}
                className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-6 gap-2.5 pt-3 border-t border-[#09090B]/10 dark:border-[#F4F4F2]/10"
              >
                <input
                  required
                  value={fleetName}
                  onChange={(e) => setFleetName(e.target.value)}
                  placeholder="Transporter Name"
                  className="px-3 py-2 rounded border border-[#09090B]/15 dark:border-[#F4F4F2]/15 bg-transparent text-xs"
                />
                <input
                  required
                  value={fleetOrigin}
                  onChange={(e) => setFleetOrigin(e.target.value)}
                  placeholder="Origin Corridor"
                  className="px-3 py-2 rounded border border-[#09090B]/15 dark:border-[#F4F4F2]/15 bg-transparent text-xs"
                />
                <input
                  required
                  value={fleetDest}
                  onChange={(e) => setFleetDest(e.target.value)}
                  placeholder="Destination Corridor"
                  className="px-3 py-2 rounded border border-[#09090B]/15 dark:border-[#F4F4F2]/15 bg-transparent text-xs"
                />
                <select
                  value={fleetVehicle}
                  onChange={(e) => setFleetVehicle(e.target.value as VehicleTypeId)}
                  className="px-3 py-2 rounded border border-[#09090B]/15 dark:border-[#F4F4F2]/15 bg-white dark:bg-[#111114] text-xs"
                >
                  {Object.values(VEHICLE_TYPE_META).map((v) => (
                    <option key={v.id} value={v.id}>{v.label}</option>
                  ))}
                </select>
                <input
                  type="number"
                  value={fleetMaxKg}
                  onChange={(e) => setFleetMaxKg(e.target.value)}
                  placeholder="Payload (kg)"
                  className="px-3 py-2 rounded border border-[#09090B]/15 dark:border-[#F4F4F2]/15 bg-transparent text-xs"
                />
                <button
                  type="submit"
                  className="px-4 py-2 rounded bg-[#09090B] dark:bg-[#B8F34A] text-[#F4F4F2] dark:text-[#09090B] text-xs font-semibold cursor-pointer"
                >
                  Publish Fleet
                </button>
              </form>
            )}

            <div className="grid grid-cols-1 sm:grid-cols-4 gap-2.5">
              <input
                value={logOrigin}
                onChange={(e) => setLogOrigin(e.target.value)}
                placeholder="Origin MIDC / District (e.g. Bhosari)"
                className="px-3 py-2 rounded border border-[#09090B]/15 dark:border-[#F4F4F2]/15 bg-transparent text-xs"
              />
              <input
                value={logDest}
                onChange={(e) => setLogDest(e.target.value)}
                placeholder="Destination (e.g. Nashik)"
                className="px-3 py-2 rounded border border-[#09090B]/15 dark:border-[#F4F4F2]/15 bg-transparent text-xs"
              />
              <input
                type="number"
                value={logWeightKg}
                onChange={(e) => setLogWeightKg(e.target.value)}
                placeholder="Shipment Weight (kg)"
                className="px-3 py-2 rounded border border-[#09090B]/15 dark:border-[#F4F4F2]/15 bg-transparent text-xs tabular-nums"
              />
              <label className="flex items-center gap-2 px-3 py-2 rounded border border-[#09090B]/15 dark:border-[#F4F4F2]/15 text-xs cursor-pointer">
                <input
                  type="checkbox"
                  checked={logReturnOnly}
                  onChange={(e) => setLogReturnOnly(e.target.checked)}
                />
                <span>Return / Spare Capacity Only</span>
              </label>
            </div>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
            {logisticsMatches.map((m) => (
              <div
                key={m.listing.id}
                className={`rounded-md border bg-white dark:bg-[#111114] p-4 space-y-3 ${
                  m.eligible ? 'border-[#09090B]/15 dark:border-[#F4F4F2]/15' : 'border-amber-500/35 opacity-80'
                }`}
              >
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <div className="flex flex-wrap items-center gap-1.5">
                      <span
                        className={`font-mono text-[10px] px-2 py-0.5 rounded-[4px] font-semibold ${
                          m.eligible
                            ? 'bg-emerald-500/15 text-emerald-700 dark:text-[#B8F34A]'
                            : 'bg-amber-500/15 text-amber-700 dark:text-amber-300'
                        }`}
                      >
                        {m.eligible ? `FIT · ${m.score}%` : 'OVER CAPACITY'}
                      </span>
                      {m.listing.isReturnLoadAvailable && (
                        <span className="font-mono text-[10px] text-zinc-500">
                          Spare Space {m.listing.spareCapacityPercent ?? 100}%
                        </span>
                      )}
                      {m.listing.isDemo && (
                        <span className="font-mono text-[10px] text-zinc-500">Demo Sandbox</span>
                      )}
                    </div>
                    <h3 className="text-sm font-bold text-[#09090B] dark:text-[#F4F4F2] mt-1">
                      {m.listing.providerName}
                    </h3>
                    <p className="text-xs text-zinc-500 dark:text-[#A1A1AA]">
                      {m.listing.originCorridor} → {m.listing.destinationCorridor}
                      {m.estimatedRouteDistanceKm ? ` (~${m.estimatedRouteDistanceKm} km straight-line)` : ''}
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() =>
                      void submitServiceRfq({
                        module: 'logistics',
                        title: `Freight Quote: ${logOrigin || m.listing.originCorridor} → ${logDest || m.listing.destinationCorridor} (${logWeightKg || m.listing.maxPayloadKg} kg)`,
                        summarySpecs: {
                          vehicleType: VEHICLE_TYPE_META[m.listing.vehicleType].label,
                          weightKg: Number(logWeightKg) || 1000,
                        },
                        targetDistrict: m.listing.baseDistrict,
                        targetIndustrialArea: m.listing.baseIndustrialArea,
                        quantity: 1,
                        unit: 'trip',
                        urgency: 'standard',
                        targetProviderIds: [m.listing.id],
                        notes: m.listing.rateBasisNote,
                      })
                    }
                    className="px-3 py-1.5 rounded bg-[#09090B] dark:bg-[#B8F34A] text-[#F4F4F2] dark:text-[#09090B] text-xs font-semibold whitespace-nowrap cursor-pointer"
                  >
                    Request Freight Quote
                  </button>
                </div>

                <div className="text-[11px] font-mono bg-[#F4F4F2] dark:bg-[#18181B] p-2.5 rounded">
                  Vehicle: {VEHICLE_TYPE_META[m.listing.vehicleType].label} · Max {m.listing.maxPayloadKg.toLocaleString('en-IN')} kg · Bed {m.listing.cargoBedLengthMm}×{m.listing.cargoBedWidthMm} mm
                </div>

                {m.rejectionReasons.length > 0 && (
                  <p className="text-xs text-amber-700 dark:text-amber-300">{m.rejectionReasons.join(' ')}</p>
                )}
                <p className="text-[11px] text-zinc-500 dark:text-[#A1A1AA]">{m.disclaimer}</p>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* ==================== TAB 6: TRUSTMESH ==================== */}
      {activeTab === 'trustmesh' && (
        <div className="space-y-4">
          <div className="rounded-md border border-[#09090B]/12 dark:border-[#F4F4F2]/12 bg-white dark:bg-[#111114] p-4 flex flex-wrap items-center justify-between gap-3">
            <div>
              <h2 className="text-sm font-bold text-[#09090B] dark:text-[#F4F4F2]">
                TRUSTMESH Verification &amp; Provenance Ledger
              </h2>
              <p className="text-xs text-zinc-500 dark:text-[#A1A1AA]">
                Inspect any partner to separate Verified Facts from Supplier-Declared specs and missing records.
              </p>
            </div>
            <input
              value={trustQuery}
              onChange={(e) => setTrustQuery(e.target.value)}
              placeholder="Filter companies or workshops..."
              className="w-full sm:w-64 px-3 py-2 rounded border border-[#09090B]/15 dark:border-[#F4F4F2]/15 bg-transparent text-xs"
            />
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
            {directoryCompanies
              .filter((c) =>
                trustQuery.trim()
                  ? `${c.company_name} ${c.district} ${c.industrial_area || c.MIDC_name || c.city}`
                      .toLowerCase()
                      .includes(trustQuery.toLowerCase())
                  : true
              )
              .slice(0, 9)
              .map((comp) => (
                <div
                  key={comp.company_id}
                  className="rounded-md border border-[#09090B]/12 dark:border-[#F4F4F2]/12 bg-white dark:bg-[#111114] p-4 flex flex-col justify-between gap-3"
                >
                  <div>
                    <span className="font-mono text-[10px] text-emerald-700 dark:text-[#B8F34A]">
                      VERIFIED DIRECTORY · L{comp.verification_level}
                    </span>
                    <h3 className="text-sm font-bold text-[#09090B] dark:text-[#F4F4F2] mt-1">
                      {comp.company_name}
                    </h3>
                    <p className="text-xs text-zinc-500 dark:text-[#A1A1AA]">
                      {comp.industrial_area || comp.MIDC_name || comp.city}, {comp.district}
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => setTrustModalProfile(buildTrustMeshFromDirectoryCompany(comp))}
                    className="w-full py-1.5 rounded border border-[#09090B]/20 dark:border-[#F4F4F2]/20 text-xs font-semibold hover:bg-[#09090B]/[0.04] cursor-pointer"
                  >
                    Inspect Evidence Breakdown
                  </button>
                </div>
              ))}

            {resources
              .filter((r) =>
                trustQuery.trim()
                  ? `${r.companyName} ${r.district}`.toLowerCase().includes(trustQuery.toLowerCase())
                  : true
              )
              .map((res) => (
                <div
                  key={res.id}
                  className="rounded-md border border-[#09090B]/12 dark:border-[#F4F4F2]/12 bg-white dark:bg-[#111114] p-4 flex flex-col justify-between gap-3"
                >
                  <div>
                    <span className="font-mono text-[10px] text-zinc-500">
                      CAPABILITY NODE {res.isDemo ? '· DEMO' : '· LIVE'}
                    </span>
                    <h3 className="text-sm font-bold text-[#09090B] dark:text-[#F4F4F2] mt-1">
                      {res.companyName}
                    </h3>
                    <p className="text-xs text-zinc-500 dark:text-[#A1A1AA]">
                      {res.industrialArea}, {res.district}
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => setTrustModalProfile(buildTrustMeshFromResource(res))}
                    className="w-full py-1.5 rounded border border-[#09090B]/20 dark:border-[#F4F4F2]/20 text-xs font-semibold hover:bg-[#09090B]/[0.04] cursor-pointer"
                  >
                    Inspect Evidence Breakdown
                  </button>
                </div>
              ))}

            {suppliers.slice(0, 3).map((sup) => (
              <div
                key={sup.id}
                className="rounded-md border border-[#09090B]/12 dark:border-[#F4F4F2]/12 bg-white dark:bg-[#111114] p-4 flex flex-col justify-between gap-3"
              >
                <div>
                  <span className="font-mono text-[10px] text-zinc-500">
                    PARTDNA SUPPLIER {sup.isDemo ? '· DEMO' : '· LIVE'}
                  </span>
                  <h3 className="text-sm font-bold text-[#09090B] dark:text-[#F4F4F2] mt-1">
                    {sup.businessName}
                  </h3>
                  <p className="text-xs text-zinc-500 dark:text-[#A1A1AA]">
                    {sup.industrialAreaName}, {sup.district}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setTrustModalProfile(buildTrustMeshFromSupplier(sup))}
                  className="w-full py-1.5 rounded border border-[#09090B]/20 dark:border-[#F4F4F2]/20 text-xs font-semibold hover:bg-[#09090B]/[0.04] cursor-pointer"
                >
                  Inspect Evidence Breakdown
                </button>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* ==================== TAB 7: UNIFIED SERVICE RFQS & QUOTES ==================== */}
      {activeTab === 'rfqs' && (
        <div className="space-y-4">
          {loading ? (
            <div className="py-12 flex items-center justify-center gap-2 text-xs text-zinc-500">
              <Loader2 className="w-4 h-4 animate-spin" />
              <span>Loading cross-module RFQs...</span>
            </div>
          ) : serviceRfqs.length === 0 ? (
            <div className="rounded-md border border-[#09090B]/12 dark:border-[#F4F4F2]/12 bg-white dark:bg-[#111114] p-8 text-center text-xs text-zinc-500">
              No cross-module service RFQs submitted yet. Send an RFQ from CAPACITYX, JOBBRIDGE, SURPLUSX, SERVICEGRAPH, or LOADMESH.
            </div>
          ) : (
            <div className="space-y-3">
              {serviceRfqs.map((rfq) => {
                const quotesForRfq = serviceQuotes.filter((q) => q.rfqId === rfq.id);
                return (
                  <div
                    key={rfq.id}
                    className="rounded-md border border-[#09090B]/12 dark:border-[#F4F4F2]/12 bg-white dark:bg-[#111114] p-4 space-y-3"
                  >
                    <div className="flex flex-wrap items-start justify-between gap-3">
                      <div>
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="font-mono text-[10px] uppercase tracking-wider px-2 py-0.5 rounded-[4px] bg-[#09090B] dark:bg-[#B8F34A] text-[#B8F34A] dark:text-[#09090B] font-semibold">
                            {rfq.module.replace('_', ' ')}
                          </span>
                          <span className="font-mono text-xs font-bold">{rfq.rfqNumber}</span>
                          <span className="font-mono text-[11px] text-zinc-500 uppercase">{rfq.status}</span>
                        </div>
                        <h3 className="text-sm font-bold text-[#09090B] dark:text-[#F4F4F2] mt-1">
                          {rfq.title}
                        </h3>
                        <p className="text-xs text-zinc-500 dark:text-[#A1A1AA]">
                          {rfq.buyerOrg} · {rfq.targetIndustrialArea}, {rfq.targetDistrict} · Qty {rfq.quantity} {rfq.unit}
                        </p>
                      </div>

                      <button
                        type="button"
                        onClick={() => setQuotingRfqId(quotingRfqId === rfq.id ? null : rfq.id)}
                        className="px-3 py-1.5 rounded border border-[#09090B]/20 dark:border-[#F4F4F2]/20 text-xs font-semibold cursor-pointer"
                      >
                        {quotingRfqId === rfq.id ? 'Close Quote Box' : 'Submit Partner Quote'}
                      </button>
                    </div>

                    {quotingRfqId === rfq.id && (
                      <div className="grid grid-cols-1 sm:grid-cols-4 gap-2 pt-2 border-t border-[#09090B]/10 dark:border-[#F4F4F2]/10">
                        <input
                          type="number"
                          value={quotePrice}
                          onChange={(e) => setQuotePrice(e.target.value)}
                          placeholder="Quote Total (INR)"
                          className="px-3 py-1.5 rounded border border-[#09090B]/15 dark:border-[#F4F4F2]/15 bg-transparent text-xs"
                        />
                        <input
                          value={quoteLead}
                          onChange={(e) => setQuoteLead(e.target.value)}
                          placeholder="Lead Time / Dispatch"
                          className="px-3 py-1.5 rounded border border-[#09090B]/15 dark:border-[#F4F4F2]/15 bg-transparent text-xs"
                        />
                        <input
                          value={quoteNotes}
                          onChange={(e) => setQuoteNotes(e.target.value)}
                          placeholder="Technical remarks"
                          className="px-3 py-1.5 rounded border border-[#09090B]/15 dark:border-[#F4F4F2]/15 bg-transparent text-xs"
                        />
                        <button
                          type="button"
                          onClick={() => void handleSendServiceQuote(rfq)}
                          className="px-3 py-1.5 rounded bg-[#09090B] dark:bg-[#B8F34A] text-[#F4F4F2] dark:text-[#09090B] text-xs font-semibold cursor-pointer"
                        >
                          Send Quote
                        </button>
                      </div>
                    )}

                    {quotesForRfq.length > 0 && (
                      <div className="space-y-2 pt-2 border-t border-[#09090B]/10 dark:border-[#F4F4F2]/10">
                        {quotesForRfq.map((qt) => (
                          <div
                            key={qt.id}
                            className="flex flex-wrap items-center justify-between gap-2 rounded bg-[#F4F4F2] dark:bg-[#18181B] px-3 py-2 text-xs"
                          >
                            <div>
                              <span className="font-semibold">{qt.providerName}</span> ·{' '}
                              <span className="font-mono font-bold tabular-nums">
                                ₹{qt.quotedPriceInr.toLocaleString('en-IN')}
                              </span>{' '}
                              · {qt.leadTimeDescription}
                            </div>
                            {qt.status === 'accepted' ? (
                              <span className="inline-flex items-center gap-1 font-mono text-[11px] text-emerald-700 dark:text-[#B8F34A] font-semibold">
                                <CheckCircle2 className="w-3.5 h-3.5" /> Accepted
                              </span>
                            ) : (
                              <button
                                type="button"
                                onClick={() => void handleAcceptServiceQuote(qt.id)}
                                className="px-2.5 py-1 rounded bg-[#09090B] dark:bg-[#B8F34A] text-[#F4F4F2] dark:text-[#09090B] text-[11px] font-semibold cursor-pointer"
                              >
                                Accept Quote
                              </button>
                            )}
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          )}
        </div>
      )}

      <TrustMeshDrawer profile={trustModalProfile} onClose={() => setTrustModalProfile(null)} />
    </div>
  );
}
