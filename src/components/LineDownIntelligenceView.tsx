import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertTriangle,
  ArrowRight,
  Calculator,
  CheckCircle2,
  Clock,
  Database,
  FileText,
  FlaskConical,
  Image as ImageIcon,
  Loader2,
  MapPin,
  Mic,
  MicOff,
  PackageCheck,
  RefreshCw,
  RotateCcw,
  ShieldAlert,
  ShieldCheck,
  Sparkles,
  Truck,
  Upload,
  Wrench,
  XCircle,
  Zap,
} from 'lucide-react';
import { useDemo } from '../context/DemoContext';
import { useIndiq } from '../context/IndiqContext';
import { INITIAL_CATALOG_PARTS } from '../data/catalogParts';
import { INITIAL_DEMO_INVENTORY, INITIAL_DEMO_SUPPLIERS } from '../data/demoSuppliersAndInventory';
import { OFFICIAL_36_MAHARASHTRA_DISTRICTS } from '../data/maharashtra36Districts';
import { MAHARASHTRA_INDUSTRIAL_AREAS } from '../data/maharashtraAreas';
import { apiFetch } from '../lib/apiClient';
import {
  calculateDowntimeExposure,
  rankOffersByTotalExposure,
} from '../lib/downtimeEstimator';
import {
  acceptQuotationAndCreateOrderTransaction,
  createRfq,
  fetchLiveOrders,
  fetchLiveQuotations,
  fetchLiveRfqs,
  respondToQuotation,
  submitQuotation,
  updateOrderStatus,
} from '../lib/firestoreService';
import { runMultiStagePartMatching } from '../lib/matchingEngine';
import { extractSpecsDeterministically } from '../lib/specParser';
import type {
  CatalogPart,
  CompatibilityClassification,
  ExtractedSpecProfile,
  NearbySupplierOffer,
  PartMatchResult,
  ProcurementOrder,
  QuotationRecord,
  RfqRecord,
  SpecFieldEntry,
} from '../types/indiq';
import { DataProvenanceBadge } from './DataProvenanceBadge';

interface LineDownIntelligenceViewProps {
  onOpenExpressHold: (part: CatalogPart, offer: NearbySupplierOffer, hourlyDowntimeInr?: number) => void;
  onInspectPart: (part: CatalogPart) => void;
  onOpenAuth: () => void;
}

type WorkflowStep = 1 | 2 | 3 | 4 | 5 | 6;

const STEP_META: Array<{ id: WorkflowStep; label: string; short: string }> = [
  { id: 1, label: 'Identify Component', short: 'Identify' },
  { id: 2, label: 'Verify Specifications', short: 'Verify Specs' },
  { id: 3, label: 'Compatibility Gate', short: 'Compatibility' },
  { id: 4, label: 'Supplier Discovery', short: 'Suppliers' },
  { id: 5, label: 'Downtime Cost', short: 'Downtime' },
  { id: 6, label: 'Emergency Procurement', short: 'Procure' },
];

const DEMO_SCENARIO_INPUT = {
  text: 'LineDown Emergency — Shot-blasting conveyor drive motor bearing seized at Kolhapur Shiroli MIDC. Need SKF 6205-2RSH (25x52x15 mm, 2RS rubber seal, C3 clearance). Do NOT substitute ZZ metal shield because foundry dust ingress will fail the shaft within days.',
  district: 'Kolhapur',
  qty: 4,
};

const CLASSIFICATION_STYLES: Record<
  CompatibilityClassification,
  { label: string; badge: string; border: string }
> = {
  exact_match: {
    label: 'Exact Match · Safe Drop-In',
    badge: 'bg-emerald-100 text-emerald-900 border-emerald-300 dark:bg-emerald-950/60 dark:text-emerald-300 dark:border-emerald-800',
    border: 'border-emerald-300 dark:border-emerald-800',
  },
  exact_model_match: {
    label: 'Exact Model Match · Safe Drop-In',
    badge: 'bg-emerald-100 text-emerald-900 border-emerald-300 dark:bg-emerald-950/60 dark:text-emerald-300 dark:border-emerald-800',
    border: 'border-emerald-300 dark:border-emerald-800',
  },
  compatible_dimensional_match: {
    label: 'Dimensional Match · Verified',
    badge: 'bg-sky-100 text-sky-900 border-sky-300 dark:bg-sky-950/60 dark:text-sky-300 dark:border-sky-800',
    border: 'border-sky-300 dark:border-sky-800',
  },
  functional_alternative: {
    label: 'Alternative · Review Required',
    badge: 'bg-amber-100 text-amber-900 border-amber-300 dark:bg-amber-950/60 dark:text-amber-300 dark:border-amber-800',
    border: 'border-amber-300 dark:border-amber-800',
  },
  partial_review_required: {
    label: 'Partial Match · Engineer Review',
    badge: 'bg-amber-100 text-amber-900 border-amber-300 dark:bg-amber-950/60 dark:text-amber-300 dark:border-amber-800',
    border: 'border-amber-300 dark:border-amber-800',
  },
  incompatible: {
    label: 'INCOMPATIBLE · Rejected',
    badge: 'bg-rose-100 text-rose-900 border-rose-300 dark:bg-rose-950/60 dark:text-rose-300 dark:border-rose-800',
    border: 'border-rose-300 dark:border-rose-800',
  },
};

const SPEC_STATUS_STYLE: Record<SpecFieldEntry['status'], string> = {
  explicit: 'bg-emerald-50 text-emerald-800 border-emerald-300 dark:bg-emerald-950/40 dark:text-emerald-300 dark:border-emerald-800',
  inferred: 'bg-sky-50 text-sky-800 border-sky-300 dark:bg-sky-950/40 dark:text-sky-300 dark:border-sky-800',
  missing: 'bg-amber-50 text-amber-800 border-amber-300 dark:bg-amber-950/40 dark:text-amber-300 dark:border-amber-800',
  conflicting: 'bg-rose-50 text-rose-800 border-rose-300 dark:bg-rose-950/40 dark:text-rose-300 dark:border-rose-800',
};

interface DemoInventoryConfirmation {
  inventoryId: string;
  partId: string;
  supplierId: string;
  supplierName: string;
  quantity: number;
  unitPriceInr: number;
  moq: number;
  leadTimeHours: number;
  availabilityStatus: string;
  lastConfirmedAt: string;
  confirmedBy: string;
}

export function LineDownIntelligenceView({
  onOpenExpressHold,
  onInspectPart,
  onOpenAuth,
}: LineDownIntelligenceViewProps) {
  const { user, profile: userProfile, notify } = useIndiq();
  const { isDemoMode, activeDemoAccount, loginAsDemoRole, resetDemoSandbox, demoResetCount } = useDemo();
  const isLiveFirestore = Boolean(user) && !isDemoMode;

  const [step, setStep] = useState<WorkflowStep>(1);
  const [inputText, setInputText] = useState('');
  const [targetDistrict, setTargetDistrict] = useState('Kolhapur');
  const [requiredQty, setRequiredQty] = useState(4);
  const [identifying, setIdentifying] = useState(false);
  const [guidedBanner, setGuidedBanner] = useState<{
    title: string;
    safeCount: number;
    rejectedCount: number;
    conflictCount: number;
  } | null>(null);
  const [pdfFileName, setPdfFileName] = useState<string | null>(null);
  const [pdfBase64, setPdfBase64] = useState<string | null>(null);
  const [imageFileName, setImageFileName] = useState<string | null>(null);
  const [imageBase64, setImageBase64] = useState<string | null>(null);
  const [imageMimeType, setImageMimeType] = useState<'image/jpeg' | 'image/png' | 'image/webp' | undefined>(undefined);

  const [profile, setProfile] = useState<ExtractedSpecProfile | null>(null);
  const [editableSpecs, setEditableSpecs] = useState({
    mpn: '',
    category: '',
    manufacturer: '',
    innerDiameterMm: '',
    outerDiameterMm: '',
    widthMm: '',
    sealType: '',
    clearance: '',
    voltage: '',
    powerKw: '',
    pressureBar: '',
    ratio: '',
    material: '',
  });
  const [matchResults, setMatchResults] = useState<PartMatchResult[]>([]);
  const [selectedMatch, setSelectedMatch] = useState<PartMatchResult | null>(null);

  // Downtime estimator state (all editable, transparent assumptions)
  const [unitsPerHour, setUnitsPerHour] = useState(120);
  const [marginPerUnitInr, setMarginPerUnitInr] = useState(150);
  const [directHourlyLossInr, setDirectHourlyLossInr] = useState('');
  const [baselineDowntimeHrs, setBaselineDowntimeHrs] = useState(14);
  const [expeditedLogisticsInr, setExpeditedLogisticsInr] = useState(450);
  const [otherOpsCostInr, setOtherOpsCostInr] = useState(1200);

  // Procurement state: live Firestore when signed in, isolated /api/procurement/* in demo mode
  const [procLoading, setProcLoading] = useState(false);
  const [procBusy, setProcBusy] = useState(false);
  const [procError, setProcError] = useState<string | null>(null);
  const [rfqs, setRfqs] = useState<RfqRecord[]>([]);
  const [quotations, setQuotations] = useState<QuotationRecord[]>([]);
  const [orders, setOrders] = useState<ProcurementOrder[]>([]);
  const [confirmations, setConfirmations] = useState<DemoInventoryConfirmation[]>([]);
  const [newRfqNotes, setNewRfqNotes] = useState('Verify seal type, radial clearance, and gate-pass pickup readiness before dispatch.');
  const [quoteDraftRfqId, setQuoteDraftRfqId] = useState<string | null>(null);
  const [quoteUnitPrice, setQuoteUnitPrice] = useState(365);
  const [quoteLeadHours, setQuoteLeadHours] = useState(2);
  const [quoteValidDays, setQuoteValidDays] = useState(2);
  const [quoteNotes, setQuoteNotes] = useState('Ready at dispatch counter — seal and clearance verified.');
  const [voiceListening, setVoiceListening] = useState(false);

  const pdfInputRef = useRef<HTMLInputElement>(null);
  const imgInputRef = useRef<HTMLInputElement>(null);

  const handleToggleVoiceInput = () => {
    const win = window as unknown as {
      SpeechRecognition?: new () => {
        lang: string;
        interimResults: boolean;
        onresult: (ev: { results: ArrayLike<ArrayLike<{ transcript: string }>> }) => void;
        onerror: () => void;
        onend: () => void;
        start: () => void;
        stop: () => void;
      };
      webkitSpeechRecognition?: new () => {
        lang: string;
        interimResults: boolean;
        onresult: (ev: { results: ArrayLike<ArrayLike<{ transcript: string }>> }) => void;
        onerror: () => void;
        onend: () => void;
        start: () => void;
        stop: () => void;
      };
    };
    const Rec = win.SpeechRecognition || win.webkitSpeechRecognition;
    if (!Rec) {
      notify('Browser voice dictation unavailable here — try the Hinglish preset note on the right.', 'info');
      return;
    }
    try {
      const rec = new Rec();
      rec.lang = 'en-IN';
      rec.interimResults = false;
      setVoiceListening(true);
      rec.onresult = (ev) => {
        const transcript = ev.results?.[0]?.[0]?.transcript ?? '';
        if (transcript) {
          setInputText((prev) => (prev.trim() ? `${prev.trim()} ${transcript}` : transcript));
          notify('Voice transcript captured for deterministic spec extraction.', 'success');
        }
      };
      rec.onerror = () => setVoiceListening(false);
      rec.onend = () => setVoiceListening(false);
      rec.start();
    } catch {
      setVoiceListening(false);
      notify('Could not initialize microphone dictation.', 'warning');
    }
  };

  const loadProcurementState = useCallback(async () => {
    setProcError(null);
    if (isLiveFirestore && user) {
      setProcLoading(true);
      try {
        const [liveRfqs, liveQuotes, liveOrders] = await Promise.all([
          fetchLiveRfqs(user.uid),
          fetchLiveQuotations(user.uid),
          fetchLiveOrders(user.uid),
        ]);
        setRfqs(liveRfqs);
        setQuotations(liveQuotes);
        setOrders(liveOrders);
        setConfirmations([]);
      } catch (err) {
        const message = err instanceof Error ? err.message : 'Unable to load Firestore procurement records.';
        setProcError(message.includes('permission') ? 'Firestore permission denied — verify your email address or sign in again.' : 'Could not load live procurement records from Firestore.');
      } finally {
        setProcLoading(false);
      }
      return;
    }

    if (!isDemoMode) return;
    setProcLoading(true);
    try {
      const res = await apiFetch('/api/procurement/state');
      if (res.ok) {
        const data = (await res.json()) as {
          rfqs: RfqRecord[];
          quotations: QuotationRecord[];
          orders: ProcurementOrder[];
          inventoryConfirmations: DemoInventoryConfirmation[];
        };
        setRfqs(data.rfqs ?? []);
        setQuotations(data.quotations ?? []);
        setOrders(data.orders ?? []);
        setConfirmations(data.inventoryConfirmations ?? []);
      }
    } finally {
      setProcLoading(false);
    }
  }, [isDemoMode, isLiveFirestore, user]);

  useEffect(() => {
    void loadProcurementState();
  }, [loadProcurementState, demoResetCount]);

  const populateEditableSpecs = (p: ExtractedSpecProfile) => {
    setEditableSpecs({
      mpn: p.mpn ?? '',
      category: p.category ?? '',
      manufacturer: p.manufacturer ?? '',
      innerDiameterMm: p.dimensionsMm?.innerDiameterMm ? String(p.dimensionsMm.innerDiameterMm) : '',
      outerDiameterMm: p.dimensionsMm?.outerDiameterMm ? String(p.dimensionsMm.outerDiameterMm) : '',
      widthMm: p.dimensionsMm?.widthMm ? String(p.dimensionsMm.widthMm) : '',
      sealType: p.specs.sealType ?? '',
      clearance: p.specs.clearance ?? '',
      voltage: p.specs.voltage ?? '',
      powerKw: p.specs.powerKw ?? '',
      pressureBar: p.specs.pressureBar ?? '',
      ratio: p.specs.ratio ?? '',
      material: p.specs.material ?? '',
    });
  };

  const runMatchFromEditable = useCallback(
    (overrideSpecs = editableSpecs, districtOverride = targetDistrict) => {
      const bits: string[] = [];
      if (overrideSpecs.mpn.trim()) bits.push(overrideSpecs.mpn.trim());
      if (overrideSpecs.manufacturer.trim()) bits.push(overrideSpecs.manufacturer.trim());
      if (overrideSpecs.innerDiameterMm && overrideSpecs.outerDiameterMm && overrideSpecs.widthMm) {
        bits.push(`${overrideSpecs.innerDiameterMm}x${overrideSpecs.outerDiameterMm}x${overrideSpecs.widthMm}`);
      }
      if (overrideSpecs.category.trim()) bits.push(overrideSpecs.category.trim());
      if (overrideSpecs.sealType.trim()) bits.push(overrideSpecs.sealType.trim());
      if (overrideSpecs.clearance.trim()) bits.push(overrideSpecs.clearance.trim());
      if (overrideSpecs.voltage.trim()) bits.push(overrideSpecs.voltage.trim());
      if (overrideSpecs.powerKw.trim()) bits.push(overrideSpecs.powerKw.trim());
      if (overrideSpecs.pressureBar.trim()) bits.push(overrideSpecs.pressureBar.trim());
      if (overrideSpecs.ratio.trim()) bits.push(`ratio ${overrideSpecs.ratio.trim()}`);
      if (overrideSpecs.material.trim()) bits.push(overrideSpecs.material.trim());

      const synthesized = bits.join(' ') || inputText.trim();
      const area = MAHARASHTRA_INDUSTRIAL_AREAS.find((a) => a.district === districtOverride);

      const { results } = runMultiStagePartMatching({
        query: synthesized,
        originLat: area?.lat,
        originLng: area?.lng,
        parts: INITIAL_CATALOG_PARTS,
        suppliers: INITIAL_DEMO_SUPPLIERS,
        inventory: INITIAL_DEMO_INVENTORY,
        includeIncompatible: true,
        maxResults: 12,
      });

      setMatchResults(results);
      const firstSafe = results.find((r) => r.compatibilityClassification !== 'incompatible') ?? results[0] ?? null;
      setSelectedMatch(firstSafe);
      return results;
    },
    [editableSpecs, inputText, targetDistrict]
  );

  const handleFileUpload = (
    file: File | undefined,
    kind: 'pdf' | 'image'
  ) => {
    if (!file) return;
    if (file.size > 4.5 * 1024 * 1024) {
      notify('File exceeds 4.5 MB limit.', 'error');
      return;
    }
    const reader = new FileReader();
    reader.onload = () => {
      const dataUrl = String(reader.result || '');
      if (kind === 'pdf') {
        setPdfFileName(file.name);
        setPdfBase64(dataUrl);
      } else {
        const mime =
          file.type === 'image/png'
            ? 'image/png'
            : file.type === 'image/webp'
              ? 'image/webp'
              : 'image/jpeg';
        setImageFileName(file.name);
        setImageMimeType(mime);
        setImageBase64(dataUrl);
      }
      notify(`Loaded ${file.name} for specification extraction.`, 'info');
    };
    reader.readAsDataURL(file);
  };

  const handleIdentifyComponent = async (overrideText?: string, overrideDistrict?: string) => {
    const queryText = (overrideText ?? inputText).trim();
    const dist = overrideDistrict ?? targetDistrict;
    if (!queryText && !pdfBase64 && !imageBase64) {
      notify('Enter a part number, breakdown description, or upload a PDF/image first.', 'error');
      return;
    }
    setIdentifying(true);
    try {
      const res = await fetch('/api/linedown/identify', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          inputText: queryText,
          pdfBase64: pdfBase64 ?? undefined,
          imageBase64: imageBase64 ?? undefined,
          imageMimeType,
          district: dist,
        }),
      });
      if (res.ok) {
        const data = (await res.json()) as { profile: ExtractedSpecProfile };
        setProfile(data.profile);
        populateEditableSpecs(data.profile);
        setStep(2);
        notify('Specifications extracted. Review explicit, inferred, missing, and conflicting fields before matching.', 'success');
      } else {
        const err = (await res.json().catch(() => ({}))) as { error?: string };
        // Fall back to deterministic local text parser if text was supplied
        if (queryText) {
          const local = extractSpecsDeterministically(queryText, 'text');
          setProfile(local);
          populateEditableSpecs(local);
          setStep(2);
          notify('Extracted locally via deterministic engineering parser.', 'info');
        } else {
          notify(err.error || 'Could not extract specs from upload.', 'error');
        }
      }
    } catch {
      const local = extractSpecsDeterministically(queryText, 'text');
      setProfile(local);
      populateEditableSpecs(local);
      setStep(2);
      notify('Extracted locally via deterministic engineering parser.', 'info');
    } finally {
      setIdentifying(false);
    }
  };

  const handleRunGuidedDemo = async (
    overrideText = DEMO_SCENARIO_INPUT.text,
    overrideDistrict = DEMO_SCENARIO_INPUT.district,
    overrideQty = DEMO_SCENARIO_INPUT.qty,
    label = 'Kolhapur 6205-2RSH Bearing Failure'
  ) => {
    setInputText(overrideText);
    setTargetDistrict(overrideDistrict);
    setRequiredQty(overrideQty);
    setPdfBase64(null);
    setPdfFileName(null);
    setImageBase64(null);
    setImageFileName(null);
    setIdentifying(true);
    try {
      if (!user && !isDemoMode) {
        await loginAsDemoRole('industrial_buyer');
      }
      let extracted: ExtractedSpecProfile;
      try {
        const res = await fetch('/api/linedown/identify', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ inputText: overrideText, district: overrideDistrict }),
        });
        if (res.ok) {
          const data = (await res.json()) as { profile: ExtractedSpecProfile };
          extracted = data.profile;
        } else {
          extracted = extractSpecsDeterministically(overrideText, 'text');
        }
      } catch {
        extracted = extractSpecsDeterministically(overrideText, 'text');
      }

      setProfile(extracted);
      const nextEditable = {
        mpn: extracted.mpn ?? '',
        category: extracted.category ?? '',
        manufacturer: extracted.manufacturer ?? '',
        innerDiameterMm: extracted.dimensionsMm?.innerDiameterMm ? String(extracted.dimensionsMm.innerDiameterMm) : '',
        outerDiameterMm: extracted.dimensionsMm?.outerDiameterMm ? String(extracted.dimensionsMm.outerDiameterMm) : '',
        widthMm: extracted.dimensionsMm?.widthMm ? String(extracted.dimensionsMm.widthMm) : '',
        sealType: extracted.specs.sealType ?? '',
        clearance: extracted.specs.clearance ?? '',
        voltage: extracted.specs.voltage ?? '',
        powerKw: extracted.specs.powerKw ?? '',
        pressureBar: extracted.specs.pressureBar ?? '',
        ratio: extracted.specs.ratio ?? '',
        material: extracted.specs.material ?? '',
      };
      setEditableSpecs(nextEditable);

      const results = runMatchFromEditable(nextEditable, overrideDistrict);
      const rejectedCount = results.filter((r) => r.compatibilityClassification === 'incompatible').length;
      const safeCount = results.length - rejectedCount;
      setGuidedBanner({
        title: label,
        safeCount,
        rejectedCount,
        conflictCount: extracted.conflicts?.length ?? 0,
      });
      setStep(extracted.conflicts && extracted.conflicts.length > 0 ? 2 : 3);
      notify(
        extracted.conflicts && extracted.conflicts.length > 0
          ? `Caught ${extracted.conflicts.length} conflicting spec(s) — review Step 2 before sourcing.`
          : `Guided demo ready: ${safeCount} candidate(s) matched, ${rejectedCount} unsafe substitute(s) blocked.`,
        'success'
      );
    } finally {
      setIdentifying(false);
    }
  };

  const handleLoadDemoScenario = async () => {
    await handleRunGuidedDemo();
  };

  const compatibleMatches = useMemo(
    () => matchResults.filter((r) => r.compatibilityClassification !== 'incompatible'),
    [matchResults]
  );
  const rejectedMatches = useMemo(
    () => matchResults.filter((r) => r.compatibilityClassification === 'incompatible'),
    [matchResults]
  );

  // Merge supplier-confirmed demo overrides cleanly into offers for Step 4
  const selectedOffersWithConfirmations = useMemo(() => {
    if (!selectedMatch) return [];
    return selectedMatch.nearbySuppliers.map((offer) => {
      const conf = confirmations.find(
        (c) => c.partId === selectedMatch.part.id && c.supplierId === offer.supplierId
      );
      if (!conf) return offer;
      return {
        ...offer,
        quantity: conf.quantity,
        unitPriceInr: conf.unitPriceInr,
        leadTimeHours: conf.leadTimeHours,
        lastConfirmedAt: conf.lastConfirmedAt,
        freshnessLabel: 'Confirmed in active demo session',
        freshnessState: 'confirmed_recently' as const,
        provenanceTier: 'supplier_confirmed_inventory' as const,
      };
    });
  }, [selectedMatch, confirmations]);

  const downtimeRankedOffers = useMemo(() => {
    if (!selectedMatch || selectedOffersWithConfirmations.length === 0) return [];
    const directOverride = directHourlyLossInr.trim() ? Number(directHourlyLossInr) : 0;
    const effectiveHourlyLoss =
      directOverride > 0 ? directOverride : Math.max(0, unitsPerHour * marginPerUnitInr);
    return rankOffersByTotalExposure(
      selectedOffersWithConfirmations.slice(0, 6).map((o) => ({
        supplierId: o.inventoryId,
        supplierName: o.supplierName,
        unitPriceInr: o.unitPriceInr,
        quantity: requiredQty,
        deliveryHours: o.leadTimeHours,
        logisticsInr: expeditedLogisticsInr,
      })),
      effectiveHourlyLoss,
      baselineDowntimeHrs,
      otherOpsCostInr
    );
  }, [
    selectedMatch,
    selectedOffersWithConfirmations,
    unitsPerHour,
    marginPerUnitInr,
    directHourlyLossInr,
    baselineDowntimeHrs,
    expeditedLogisticsInr,
    otherOpsCostInr,
    requiredQty,
  ]);

  const currentExposureEstimate = useMemo(() => {
    if (!selectedMatch) return null;
    const directOverride = directHourlyLossInr.trim() ? Number(directHourlyLossInr) : 0;
    const bestEta = selectedOffersWithConfirmations[0]?.leadTimeHours ?? 3;
    const unitPrice = selectedOffersWithConfirmations[0]?.unitPriceInr ?? selectedMatch.part.referencePriceInr;
    return calculateDowntimeExposure({
      productionOutputPerHour: unitsPerHour,
      contributionLossPerUnitInr: marginPerUnitInr,
      directHourlyLossOverrideInr: directOverride > 0 ? directOverride : undefined,
      baselineDowntimeHours: baselineDowntimeHrs,
      alternativeDeliveryHours: bestEta,
      componentCostInr: unitPrice * requiredQty,
      expeditedLogisticsCostInr: expeditedLogisticsInr,
      otherOperationalCostsInr: otherOpsCostInr,
    });
  }, [
    selectedMatch,
    selectedOffersWithConfirmations,
    unitsPerHour,
    marginPerUnitInr,
    directHourlyLossInr,
    baselineDowntimeHrs,
    requiredQty,
    expeditedLogisticsInr,
    otherOpsCostInr,
  ]);

  const ensureDemoBuyerOrPrompt = async (): Promise<boolean> => {
    if (isLiveFirestore || isDemoMode) return true;
    const started = await loginAsDemoRole('industrial_buyer');
    if (!started) {
      notify('Start a Demo Sandbox session or sign in to execute procurement actions.', 'error');
      return false;
    }
    return true;
  };

  const handleCreateDemoRfq = async () => {
    if (!selectedMatch) return;
    if (!(await ensureDemoBuyerOrPrompt())) return;
    setProcBusy(true);
    setProcError(null);
    try {
      if (isLiveFirestore && user) {
        if (!user.emailVerified) {
          setProcError('Verify your email address before creating live Firestore RFQs.');
          notify('Email verification required for live Firestore writes.', 'error');
          return;
        }
        const created = await createRfq({
          buyerName: userProfile?.displayName || user.displayName || 'Plant Engineer',
          buyerOrg: userProfile?.organizationName || 'Maharashtra Industrial Unit',
          partId: selectedMatch.part.id,
          partSku: selectedMatch.part.sku,
          partName: selectedMatch.part.name,
          category: selectedMatch.part.category,
          quantity: requiredQty,
          urgency: 'breakdown_critical',
          targetDistrict,
          targetIndustrialArea: `${targetDistrict} MIDC`,
          technicalNotes: newRfqNotes,
          status: 'submitted',
        });
        notify(`Saved ${created.rfqNumber} to Firestore.`, 'success');
        await loadProcurementState();
        return;
      }

      const res = await apiFetch('/api/procurement/rfqs', {
        method: 'POST',
        body: JSON.stringify({
          partId: selectedMatch.part.id,
          partSku: selectedMatch.part.sku,
          partName: selectedMatch.part.name,
          category: selectedMatch.part.category,
          quantity: requiredQty,
          urgency: 'breakdown_critical',
          targetDistrict,
          targetIndustrialArea: `${targetDistrict} MIDC`,
          targetSupplierIds: selectedOffersWithConfirmations.slice(0, 3).map((o) => o.supplierId),
          technicalNotes: newRfqNotes,
        }),
      });
      const body = (await res.json().catch(() => ({}))) as { rfq?: RfqRecord; error?: string };
      if (!res.ok || !body.rfq) {
        notify(body.error || 'Could not create RFQ.', 'error');
        return;
      }
      notify(`Created ${body.rfq.rfqNumber} in isolated demo sandbox.`, 'success');
      await loadProcurementState();
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Could not create RFQ.';
      setProcError(msg.includes('permission') ? 'Firestore rules blocked this RFQ write — ensure your email is verified.' : msg);
      notify('Could not save RFQ.', 'error');
    } finally {
      setProcBusy(false);
    }
  };

  const handleSubmitLiveQuote = async (rfq: RfqRecord) => {
    if (!isLiveFirestore || !user) return;
    if (!user.emailVerified) {
      setProcError('Verify your email address before submitting live Firestore quotations.');
      return;
    }
    setProcBusy(true);
    setProcError(null);
    try {
      const validUntil = new Date(Date.now() + Math.max(1, quoteValidDays) * 86_400_000)
        .toISOString()
        .slice(0, 10);
      await submitQuotation({
        rfqId: rfq.id,
        rfqNumber: rfq.rfqNumber,
        partId: rfq.partId,
        partSku: rfq.partSku,
        partName: rfq.partName,
        buyerUid: rfq.buyerUid,
        supplierName: userProfile?.organizationName || user.displayName || 'Verified Supplier',
        unitPriceInr: Math.max(1, Number(quoteUnitPrice) || 1),
        quantity: rfq.quantity,
        confirmedQuantity: rfq.quantity,
        leadTimeHours: Math.max(1, Number(quoteLeadHours) || 1),
        availabilityStatus: 'in_stock',
        availabilityConfirmation: 'full_stock',
        validUntil,
        notes: quoteNotes.trim() || 'Stock confirmed for immediate dispatch.',
      });
      setQuoteDraftRfqId(null);
      notify(`Quotation saved to Firestore for ${rfq.rfqNumber}.`, 'success');
      await loadProcurementState();
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Could not save quotation to Firestore.';
      setProcError(msg);
      notify('Could not submit quotation.', 'error');
    } finally {
      setProcBusy(false);
    }
  };

  const handleAcceptQuote = async (quoteId: string) => {
    setProcBusy(true);
    setProcError(null);
    try {
      if (isLiveFirestore && user) {
        const quote = quotations.find((q) => q.id === quoteId);
        if (!quote) return;
        const rfq = rfqs.find((r) => r.id === quote.rfqId);
        const order = await acceptQuotationAndCreateOrderTransaction({
          quote,
          rfq,
          buyerOrg: userProfile?.organizationName || user.displayName || 'Maharashtra Industrial Unit',
          deliveryDistrict: rfq?.targetDistrict || targetDistrict,
          expectedDeliveryDate: new Date(Date.now() + quote.leadTimeHours * 3_600_000)
            .toISOString()
            .slice(0, 10),
        });
        notify(`Order ${order.orderNumber} atomically saved to Firestore.`, 'success');
        await loadProcurementState();
        return;
      }

      const res = await apiFetch(`/api/procurement/quotations/${encodeURIComponent(quoteId)}/accept`, {
        method: 'POST',
      });
      const body = (await res.json().catch(() => ({}))) as { order?: ProcurementOrder; error?: string };
      if (!res.ok) {
        notify(body.error || 'Quotation could not be accepted.', 'error');
        return;
      }
      notify(`Order ${body.order?.orderNumber ?? ''} confirmed in demo sandbox.`, 'success');
      await loadProcurementState();
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Quotation could not be accepted.';
      setProcError(msg);
      notify(msg.slice(0, 120), 'error');
    } finally {
      setProcBusy(false);
    }
  };

  const handleRejectQuote = async (quoteId: string) => {
    setProcBusy(true);
    setProcError(null);
    try {
      if (isLiveFirestore && user) {
        await respondToQuotation(quoteId, 'rejected');
        notify('Quotation marked rejected in Firestore.', 'info');
        await loadProcurementState();
        return;
      }
      const res = await apiFetch(`/api/procurement/quotations/${encodeURIComponent(quoteId)}/reject`, {
        method: 'POST',
      });
      if (res.ok) {
        notify('Quotation rejected in demo sandbox.', 'info');
        await loadProcurementState();
      }
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Could not reject quotation.';
      setProcError(msg);
    } finally {
      setProcBusy(false);
    }
  };

  const handleAdvanceOrder = async (order: ProcurementOrder) => {
    const nextMap: Record<
      ProcurementOrder['status'],
      'dispatched' | 'in_transit' | 'delivered' | null
    > = {
      confirmed: 'dispatched',
      dispatched: 'in_transit',
      in_transit: 'delivered',
      delivered: null,
    };
    const nextStatus = nextMap[order.status];
    if (!nextStatus) return;
    setProcBusy(true);
    setProcError(null);
    try {
      if (isLiveFirestore && user) {
        await updateOrderStatus(order.id, nextStatus);
        notify(`Order ${order.orderNumber} updated to ${nextStatus.replace('_', ' ')} in Firestore.`, 'success');
        await loadProcurementState();
        return;
      }
      const res = await apiFetch(`/api/procurement/orders/${encodeURIComponent(order.id)}/status`, {
        method: 'PATCH',
        body: JSON.stringify({ status: nextStatus }),
      });
      const body = (await res.json().catch(() => ({}))) as { error?: string };
      if (!res.ok) {
        notify(body.error || 'Could not advance order status.', 'error');
        return;
      }
      notify(`Order ${order.orderNumber} updated to ${nextStatus.replace('_', ' ')}.`, 'success');
      await loadProcurementState();
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Could not advance order status.';
      setProcError(msg);
    } finally {
      setProcBusy(false);
    }
  };

  const handleQuickConfirmStock = async (offer: NearbySupplierOffer) => {
    if (!selectedMatch) return;
    if (isLiveFirestore) {
      notify('Live supplier inventory confirmation is managed inside Seller Stock & Quotes.', 'info');
      return;
    }
    if (!isDemoMode) {
      await loginAsDemoRole('supplier');
    }
    setProcBusy(true);
    try {
      const res = await apiFetch('/api/procurement/inventory/confirm', {
        method: 'POST',
        body: JSON.stringify({
          inventoryId: offer.inventoryId,
          partId: selectedMatch.part.id,
          supplierId: offer.supplierId,
          supplierName: offer.supplierName,
          quantity: Math.max(offer.quantity, requiredQty + 4),
          unitPriceInr: offer.unitPriceInr,
          moq: offer.moq,
          leadTimeHours: offer.leadTimeHours,
          availabilityStatus: 'in_stock',
        }),
      });
      const body = (await res.json().catch(() => ({}))) as { error?: string };
      if (!res.ok) {
        notify(body.error || 'Switch to Supplier or Admin Sandbox role to confirm stock.', 'error');
        return;
      }
      notify(`Stock confirmed for ${offer.supplierName} in demo sandbox.`, 'success');
      await loadProcurementState();
    } finally {
      setProcBusy(false);
    }
  };

  const handleResetDemo = async () => {
    const ok = await resetDemoSandbox();
    if (ok) {
      notify('Demo sandbox reset to initial Kolhapur 6205-2RSH bearing failure scenario.', 'success');
      await loadProcurementState();
    }
  };

  return (
    <div className="mx-auto max-w-7xl px-4 py-6 sm:px-6 lg:px-8 space-y-6">
      {/* Header */}
      <div className="flex flex-col gap-4 border-b border-zinc-200 pb-5 dark:border-zinc-800 md:flex-row md:items-end md:justify-between">
        <div className="space-y-1.5">
          <div className="inline-flex items-center gap-1.5 font-mono text-[11px] font-semibold uppercase tracking-[0.14em] text-sky-700 dark:text-[#B8F34A]">
            <Wrench className="h-3.5 w-3.5" />
            INDIQ LineDown Intelligence · Flagship Workflow
          </div>
          <h1 className="font-display text-2xl font-bold tracking-tight text-[#09090B] dark:text-[#F4F4F2] sm:text-3xl">
            From machine breakdown to technically validated sourcing
          </h1>
          <p className="max-w-3xl text-sm text-zinc-600 dark:text-zinc-400">
            Identify a failed spare part, verify extracted engineering specs, block unsafe mismatches with hard constraints, inspect stock freshness & provenance, estimate downtime exposure, and complete RFQ → Order procurement.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            disabled={identifying}
            onClick={() => void handleLoadDemoScenario()}
            className="inline-flex items-center gap-1.5 rounded-lg bg-[#09090B] px-3.5 py-2 text-xs font-semibold text-white hover:bg-zinc-800 disabled:opacity-60 dark:bg-[#B8F34A] dark:text-[#09090B] cursor-pointer"
          >
            {identifying ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Zap className="h-3.5 w-3.5" />}
            Run Guided Demo: 6205-2RSH
          </button>
          {isDemoMode && (
            <button
              type="button"
              onClick={() => void handleResetDemo()}
              className="inline-flex items-center gap-1.5 rounded-lg border border-zinc-300 bg-white px-3 py-2 text-xs font-semibold text-zinc-700 hover:bg-zinc-50 dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-300 cursor-pointer"
            >
              <RotateCcw className="h-3.5 w-3.5" />
              Reset Sandbox
            </button>
          )}
        </div>
      </div>

      {guidedBanner && (
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-sky-300 bg-sky-50/80 px-4 py-3 text-xs text-sky-950 dark:border-sky-800 dark:bg-sky-950/35 dark:text-sky-200">
          <div className="flex flex-wrap items-center gap-2">
            <Sparkles className="h-4 w-4 text-sky-700 dark:text-sky-300 shrink-0" />
            <span className="font-semibold">Guided Breakdown Run:</span>
            <span>{guidedBanner.title}</span>
            <span className="font-mono text-[11px] opacity-80">
              · {guidedBanner.safeCount} matched · {guidedBanner.rejectedCount} unsafe blocked
              {guidedBanner.conflictCount > 0 ? ` · ${guidedBanner.conflictCount} spec conflict(s)` : ''}
            </span>
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => setStep(2)}
              className="rounded border border-sky-400/60 px-2.5 py-1 text-[11px] font-semibold hover:bg-sky-100 dark:hover:bg-sky-900/50 cursor-pointer"
            >
              Review Specs
            </button>
            <button
              type="button"
              onClick={() => setStep(6)}
              className="rounded bg-[#09090B] px-2.5 py-1 text-[11px] font-semibold text-white dark:bg-[#B8F34A] dark:text-[#09090B] cursor-pointer"
            >
              Jump to Procurement →
            </button>
            <button
              type="button"
              onClick={() => setGuidedBanner(null)}
              className="text-[11px] opacity-70 hover:opacity-100 cursor-pointer"
            >
              Dismiss
            </button>
          </div>
        </div>
      )}

      {/* Stepper */}
      <nav aria-label="LineDown workflow steps" className="grid grid-cols-2 gap-2 sm:grid-cols-3 lg:grid-cols-6">
        {STEP_META.map((s) => {
          const isCurrent = step === s.id;
          const isReached =
            s.id === 1 ||
            (s.id === 2 && Boolean(profile)) ||
            (s.id >= 3 && matchResults.length > 0) ||
            (s.id === 6 && true);
          return (
            <button
              key={s.id}
              type="button"
              disabled={!isReached}
              onClick={() => isReached && setStep(s.id)}
              className={`flex items-center gap-2 rounded-lg border px-3 py-2.5 text-left transition cursor-pointer disabled:opacity-45 disabled:cursor-not-allowed ${
                isCurrent
                  ? 'border-[#09090B] bg-[#09090B] text-white dark:border-[#B8F34A] dark:bg-[#B8F34A] dark:text-[#09090B]'
                  : 'border-zinc-200 bg-white text-zinc-700 hover:border-zinc-400 dark:border-zinc-800 dark:bg-[#111317] dark:text-zinc-300'
              }`}
            >
              <span className="font-mono text-xs font-bold opacity-75">0{s.id}</span>
              <span className="truncate text-xs font-semibold">{s.short}</span>
            </button>
          );
        })}
      </nav>

      {/* STEP 1 — Component Identification */}
      {step === 1 && (
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
          <div className="rounded-xl border border-zinc-200 bg-white p-6 dark:border-zinc-800 dark:bg-[#111317] lg:col-span-8 space-y-5">
            <div>
              <h2 className="text-base font-bold text-[#09090B] dark:text-[#F4F4F2]">
                Step 1 · Identify the missing or failed component
              </h2>
              <p className="mt-1 text-xs text-zinc-600 dark:text-zinc-400">
                Paste a part number, maintenance note, WhatsApp message, or upload a PDF technical drawing or nameplate photo. No missing specifications are invented.
              </p>
            </div>

            <div>
              <div className="flex items-center justify-between gap-2">
                <label className="block text-xs font-semibold text-zinc-700 dark:text-zinc-300">
                  Part number, manufacturer, or Hinglish shop-floor breakdown note
                </label>
                <button
                  type="button"
                  onClick={handleToggleVoiceInput}
                  className={`inline-flex items-center gap-1 rounded-md border px-2.5 py-1 text-[11px] font-semibold cursor-pointer ${
                    voiceListening
                      ? 'border-rose-500 bg-rose-50 text-rose-700 dark:bg-rose-950/40 dark:text-rose-300'
                      : 'border-zinc-300 bg-zinc-50 text-zinc-700 hover:border-sky-600 dark:border-zinc-700 dark:bg-[#09090B] dark:text-zinc-300'
                  }`}
                >
                  {voiceListening ? <MicOff className="h-3 w-3" /> : <Mic className="h-3 w-3" />}
                  <span>{voiceListening ? 'Listening...' : 'Voice Input (EN / Hinglish)'}</span>
                </button>
              </div>
              <textarea
                rows={4}
                value={inputText}
                onChange={(e) => setInputText(e.target.value)}
                placeholder='e.g. SKF 6205-2RSH 25x52x15mm C3 OR "200mm dome valve ka operating shaft aur 2 inch peetal guide toot gaya"'
                className="mt-1.5 w-full rounded-lg border border-zinc-300 bg-zinc-50 px-3.5 py-2.5 text-sm text-zinc-900 focus:border-sky-500 focus:bg-white focus:outline-none dark:border-zinc-700 dark:bg-[#09090B] dark:text-zinc-100"
              />
            </div>

            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <div>
                <label className="block text-xs font-semibold text-zinc-700 dark:text-zinc-300">
                  Breakdown District (Maharashtra)
                </label>
                <select
                  value={targetDistrict}
                  onChange={(e) => setTargetDistrict(e.target.value)}
                  className="mt-1 w-full rounded-lg border border-zinc-300 bg-zinc-50 px-3 py-2 text-sm dark:border-zinc-700 dark:bg-[#09090B]"
                >
                  {OFFICIAL_36_MAHARASHTRA_DISTRICTS.map((d) => (
                    <option key={d.districtId} value={d.districtName}>
                      {d.districtName}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-xs font-semibold text-zinc-700 dark:text-zinc-300">
                  Required Quantity
                </label>
                <input
                  type="number"
                  min={1}
                  max={1000}
                  value={requiredQty}
                  onChange={(e) => setRequiredQty(Math.max(1, Number(e.target.value) || 1))}
                  className="mt-1 w-full rounded-lg border border-zinc-300 bg-zinc-50 px-3 py-2 font-mono text-sm dark:border-zinc-700 dark:bg-[#09090B]"
                />
              </div>
            </div>

            {/* PDF & Image uploads */}
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <div className="rounded-lg border border-dashed border-zinc-300 bg-zinc-50 p-3.5 dark:border-zinc-700 dark:bg-[#09090B]">
                <input
                  ref={pdfInputRef}
                  type="file"
                  accept="application/pdf"
                  className="hidden"
                  onChange={(e) => handleFileUpload(e.target.files?.[0], 'pdf')}
                />
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2 min-w-0">
                    <FileText className="h-4 w-4 shrink-0 text-sky-600" />
                    <span className="truncate text-xs font-medium text-zinc-700 dark:text-zinc-300">
                      {pdfFileName ?? 'PDF Drawing / Manual (≤ 4.5 MB)'}
                    </span>
                  </div>
                  <button
                    type="button"
                    onClick={() => pdfInputRef.current?.click()}
                    className="inline-flex shrink-0 items-center gap-1 rounded border border-zinc-300 bg-white px-2.5 py-1 text-[11px] font-semibold hover:bg-zinc-100 dark:border-zinc-700 dark:bg-zinc-900 cursor-pointer"
                  >
                    <Upload className="h-3 w-3" /> Upload
                  </button>
                </div>
              </div>

              <div className="rounded-lg border border-dashed border-zinc-300 bg-zinc-50 p-3.5 dark:border-zinc-700 dark:bg-[#09090B]">
                <input
                  ref={imgInputRef}
                  type="file"
                  accept="image/jpeg,image/png,image/webp"
                  className="hidden"
                  onChange={(e) => handleFileUpload(e.target.files?.[0], 'image')}
                />
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2 min-w-0">
                    <ImageIcon className="h-4 w-4 shrink-0 text-emerald-600" />
                    <span className="truncate text-xs font-medium text-zinc-700 dark:text-zinc-300">
                      {imageFileName ?? 'Nameplate / Part Photo (JPEG/PNG/WEBP)'}
                    </span>
                  </div>
                  <button
                    type="button"
                    onClick={() => imgInputRef.current?.click()}
                    className="inline-flex shrink-0 items-center gap-1 rounded border border-zinc-300 bg-white px-2.5 py-1 text-[11px] font-semibold hover:bg-zinc-100 dark:border-zinc-700 dark:bg-zinc-900 cursor-pointer"
                  >
                    <Upload className="h-3 w-3" /> Upload
                  </button>
                </div>
              </div>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
              <div className="text-[11px] text-zinc-500">
                File headers are validated server-side. Extraction uses deterministic local parsing first.
              </div>
              <button
                type="button"
                disabled={identifying}
                onClick={() => void handleIdentifyComponent()}
                className="inline-flex items-center gap-2 rounded-lg bg-[#09090B] px-5 py-2.5 text-sm font-semibold text-white hover:bg-zinc-800 disabled:opacity-60 dark:bg-[#B8F34A] dark:text-[#09090B] cursor-pointer"
              >
                {identifying ? <Loader2 className="h-4 w-4 animate-spin" /> : <Sparkles className="h-4 w-4" />}
                Extract & Verify Specs
                <ArrowRight className="h-4 w-4" />
              </button>
            </div>
          </div>

          {/* Quick Scenario Starters */}
          <div className="rounded-xl border border-zinc-200 bg-white p-5 dark:border-zinc-800 dark:bg-[#111317] lg:col-span-4 space-y-3">
            <h3 className="text-xs font-mono font-semibold uppercase tracking-wider text-zinc-500">
              One-Click Breakdown Scenarios
            </h3>
            {[
              {
                title: '6205-2RSH Bearing Failure (Guided)',
                detail: 'Blocks ZZ metal shield conflict & sources near Kolhapur Shiroli MIDC',
                text: DEMO_SCENARIO_INPUT.text,
                district: 'Kolhapur',
                qty: 4,
              },
              {
                title: 'Hydraulic Solenoid 4WE6 24V',
                detail: 'Tests voltage mismatch rejection (24V DC vs 230V AC) in Jalgaon',
                text: 'Urgent Bosch Rexroth 4WE6 directional solenoid valve 24V DC 315 bar CETOP-3 for Jalgaon press breakdown',
                district: 'Jalgaon',
                qty: 2,
              },
              {
                title: 'Hinglish Note: Dome Valve Shaft & 2" Guide',
                detail: 'Tests Hindi-English shop-floor phrase normalization & valve BOM match',
                text: '200mm dome valve ka operating shaft aur 2 inch peetal guide toot gaya Kolhapur mein turant chahiye',
                district: 'Kolhapur',
                qty: 1,
              },
              {
                title: 'Conflicting Spec Guardrail Test',
                detail: 'Intentionally passes 6205 with wrong bore 30mm + 2RS/ZZ conflict',
                text: 'Need 6205 bearing ID 30mm OD 52mm width 15mm 2RS and ZZ shielded',
                district: 'Pune',
                qty: 2,
              },
            ].map((sample) => (
              <button
                key={sample.title}
                type="button"
                disabled={identifying}
                onClick={() =>
                  void handleRunGuidedDemo(sample.text, sample.district, sample.qty, sample.title)
                }
                className="w-full rounded-lg border border-zinc-200 bg-zinc-50 p-3 text-left transition hover:border-sky-400 hover:bg-sky-50/40 disabled:opacity-60 dark:border-zinc-800 dark:bg-[#09090B] dark:hover:border-sky-700 cursor-pointer"
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs font-bold text-[#09090B] dark:text-[#F4F4F2]">
                    {sample.title}
                  </span>
                  <span className="font-mono text-[10px] font-semibold text-sky-700 dark:text-[#B8F34A] shrink-0">
                    Run →
                  </span>
                </div>
                <div className="mt-0.5 text-[11px] text-zinc-600 dark:text-zinc-400">
                  {sample.detail}
                </div>
              </button>
            ))}
          </div>
        </div>
      )}

      {/* STEP 2 — Verify & Edit Extracted Specifications */}
      {step === 2 && profile && (
        <div className="space-y-5">
          <div className="rounded-xl border border-zinc-200 bg-white p-6 dark:border-zinc-800 dark:bg-[#111317] space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <h2 className="text-base font-bold text-[#09090B] dark:text-[#F4F4F2]">
                  Step 2 · Verify & correct extracted specifications
                </h2>
                <p className="text-xs text-zinc-600 dark:text-zinc-400">
                  {profile.summary} Extraction confidence:{' '}
                  <span className="font-mono font-semibold">
                    {Math.round((profile.extractionConfidence ?? 0.65) * 100)}%
                  </span>
                </p>
              </div>
              <button
                type="button"
                onClick={() => {
                  runMatchFromEditable();
                  setStep(3);
                }}
                className="inline-flex items-center gap-2 rounded-lg bg-[#09090B] px-5 py-2.5 text-sm font-semibold text-white hover:bg-zinc-800 dark:bg-[#B8F34A] dark:text-[#09090B] cursor-pointer"
              >
                Run Compatibility Gate
                <ArrowRight className="h-4 w-4" />
              </button>
            </div>

            {/* Conflicts & Missing Critical Warnings */}
            {profile.conflicts && profile.conflicts.length > 0 && (
              <div className="rounded-lg border border-rose-300 bg-rose-50 p-4 dark:border-rose-800 dark:bg-rose-950/40">
                <div className="flex items-center gap-2 text-xs font-bold text-rose-900 dark:text-rose-200">
                  <ShieldAlert className="h-4 w-4" />
                  Conflicting specifications detected — resolve before sourcing
                </div>
                <ul className="mt-2 space-y-1 text-xs text-rose-800 dark:text-rose-300">
                  {profile.conflicts.map((c, idx) => (
                    <li key={idx}>
                      <span className="font-semibold">{c.label}:</span> {c.values.join(' vs ')} — {c.reason}
                    </li>
                  ))}
                </ul>
              </div>
            )}

            {/* Structured Field Provenance Matrix */}
            {profile.specEntries && profile.specEntries.length > 0 && (
              <div className="overflow-x-auto rounded-lg border border-zinc-200 dark:border-zinc-800">
                <table className="w-full text-left text-xs">
                  <thead className="bg-zinc-50 font-mono text-[10px] uppercase text-zinc-500 dark:bg-[#09090B]">
                    <tr>
                      <th className="px-3 py-2">Specification</th>
                      <th className="px-3 py-2">Value</th>
                      <th className="px-3 py-2">Status</th>
                      <th className="px-3 py-2">Source</th>
                      <th className="px-3 py-2">Conf.</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-zinc-200 dark:divide-zinc-800">
                    {profile.specEntries.map((entry) => (
                      <tr key={entry.field}>
                        <td className="px-3 py-2 font-medium text-zinc-800 dark:text-zinc-200">{entry.label}</td>
                        <td className="px-3 py-2 font-mono">{entry.value ?? '— not provided —'}</td>
                        <td className="px-3 py-2">
                          <span className={`inline-block rounded border px-1.5 py-0.5 text-[10px] font-semibold uppercase ${SPEC_STATUS_STYLE[entry.status]}`}>
                            {entry.status}
                          </span>
                        </td>
                        <td className="px-3 py-2 font-mono text-[11px] text-zinc-500">{entry.source}</td>
                        <td className="px-3 py-2 font-mono text-[11px]">
                          {entry.confidence > 0 ? `${Math.round(entry.confidence * 100)}%` : '—'}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}

            {/* Editable override inputs */}
            <div className="pt-2">
              <div className="mb-2 text-xs font-semibold text-zinc-700 dark:text-zinc-300">
                Engineer override / correction inputs (used directly by compatibility gate)
              </div>
              <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-5">
                {(
                  [
                    ['mpn', 'MPN / Code'],
                    ['manufacturer', 'Manufacturer'],
                    ['innerDiameterMm', 'Bore / ID (mm)'],
                    ['outerDiameterMm', 'OD (mm)'],
                    ['widthMm', 'Width (mm)'],
                    ['sealType', 'Seal (2RS / ZZ)'],
                    ['clearance', 'Clearance (CN / C3)'],
                    ['voltage', 'Voltage (24V / 415V)'],
                    ['powerKw', 'Power (kW)'],
                    ['pressureBar', 'Pressure (bar)'],
                    ['ratio', 'Gear Ratio'],
                    ['material', 'Material'],
                  ] as const
                ).map(([field, label]) => (
                  <div key={field}>
                    <label className="block text-[10px] font-semibold uppercase tracking-wide text-zinc-500">
                      {label}
                    </label>
                    <input
                      type="text"
                      value={editableSpecs[field]}
                      onChange={(e) =>
                        setEditableSpecs((prev) => ({ ...prev, [field]: e.target.value }))
                      }
                      className="mt-1 w-full rounded-md border border-zinc-300 bg-zinc-50 px-2.5 py-1.5 font-mono text-xs dark:border-zinc-700 dark:bg-[#09090B]"
                    />
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>
      )}

      {/* STEP 3 — Explainable Compatibility Gate */}
      {step === 3 && (
        <div className="space-y-5">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h2 className="text-base font-bold text-[#09090B] dark:text-[#F4F4F2]">
                Step 3 · Explainable Compatibility Results ({compatibleMatches.length} viable, {rejectedMatches.length} rejected)
              </h2>
              <p className="text-xs text-zinc-600 dark:text-zinc-400">
                Hard engineering constraints strictly block incompatible candidates — text similarity can never override dimensional, seal, voltage, pressure, or ratio mismatches.
              </p>
            </div>
            <button
              type="button"
              onClick={() => setStep(2)}
              className="rounded-lg border border-zinc-300 px-3 py-1.5 text-xs font-semibold hover:bg-zinc-100 dark:border-zinc-700 dark:hover:bg-zinc-800 cursor-pointer"
            >
              Edit Specs
            </button>
          </div>

          <div className="space-y-3">
            {compatibleMatches.map((res) => {
              const cls = res.compatibilityClassification ?? 'partial_review_required';
              const style = CLASSIFICATION_STYLES[cls];
              const isSelected = selectedMatch?.part.id === res.part.id;
              return (
                <div
                  key={res.part.id}
                  className={`rounded-xl border bg-white p-5 transition dark:bg-[#111317] ${
                    isSelected ? 'ring-2 ring-[#09090B] dark:ring-[#B8F34A]' : ''
                  } ${style.border}`}
                >
                  <div className="flex flex-col gap-3 md:flex-row md:items-start md:justify-between">
                    <div className="space-y-1.5">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className={`inline-flex items-center gap-1 rounded border px-2 py-0.5 text-[10px] font-bold uppercase ${style.badge}`}>
                          {res.safeToInstall ? <CheckCircle2 className="h-3 w-3" /> : <AlertTriangle className="h-3 w-3" />}
                          {style.label}
                        </span>
                        <DataProvenanceBadge tier="reference_catalog" compact />
                        <span className="font-mono text-[11px] text-zinc-500">
                          Eng: {res.engineeringScore ?? 0}% · Text: {res.textSimilarityScore ?? 0}%
                        </span>
                      </div>
                      <h3 className="text-base font-bold text-[#09090B] dark:text-[#F4F4F2]">
                        {res.part.name}
                      </h3>
                      <p className="font-mono text-xs text-zinc-600 dark:text-zinc-400">
                        {res.part.manufacturer} · MPN {res.part.mpn} · {res.part.dimensionsSummary}
                      </p>
                      <p className="text-xs text-zinc-700 dark:text-zinc-300">
                        {res.confidenceBasis || res.explanation}
                      </p>
                      {res.differences.length > 0 && (
                        <div className="flex flex-wrap gap-1.5 pt-1">
                          {res.differences.map((d, i) => (
                            <span key={i} className="rounded bg-amber-50 px-2 py-0.5 text-[10px] font-semibold text-amber-900 dark:bg-amber-950/50 dark:text-amber-300">
                              Δ {d.attribute}: {d.actual} (req {d.requested})
                            </span>
                          ))}
                        </div>
                      )}
                      {res.oemEquivalents && res.oemEquivalents.length > 0 && (
                        <div className="flex flex-wrap gap-1.5 pt-1">
                          {res.oemEquivalents.slice(0, 2).map((eq) => (
                            <span
                              key={eq.id}
                              title={eq.equivalenceNote}
                              className={`inline-flex items-center gap-1 rounded border px-2 py-0.5 text-[10px] font-mono ${
                                eq.equivalenceLevel === 'exact_drop_in'
                                  ? 'border-emerald-300 bg-emerald-50 text-emerald-800 dark:border-emerald-800 dark:bg-emerald-950/40 dark:text-emerald-300'
                                  : 'border-amber-300 bg-amber-50 text-amber-900 dark:border-amber-800 dark:bg-amber-950/40 dark:text-amber-300'
                              }`}
                            >
                              {eq.equivalenceLevel === 'exact_drop_in' ? 'OEM Drop-In:' : 'Minor Mod:'}{' '}
                              {eq.targetBrand} ({eq.targetCode})
                            </span>
                          ))}
                        </div>
                      )}
                    </div>

                    <div className="flex shrink-0 flex-wrap gap-2">
                      <button
                        type="button"
                        onClick={() => onInspectPart(res.part)}
                        className="rounded-lg border border-zinc-300 px-3 py-2 text-xs font-semibold hover:bg-zinc-100 dark:border-zinc-700 cursor-pointer"
                      >
                        Full Specs
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          setSelectedMatch(res);
                          setStep(4);
                        }}
                        className="inline-flex items-center gap-1.5 rounded-lg bg-[#09090B] px-4 py-2 text-xs font-semibold text-white hover:bg-zinc-800 dark:bg-[#B8F34A] dark:text-[#09090B] cursor-pointer"
                      >
                        Select & Find Suppliers ({res.nearbySuppliers.length})
                        <ArrowRight className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>

          {/* Hard-Rejected Incompatible Candidates */}
          {rejectedMatches.length > 0 && (
            <div className="space-y-3 pt-2">
              <div className="flex items-center gap-2 text-xs font-mono font-bold uppercase tracking-wider text-rose-700 dark:text-rose-400">
                <XCircle className="h-4 w-4" />
                Blocked by Hard Engineering Constraints ({rejectedMatches.length})
              </div>
              {rejectedMatches.map((res) => (
                <div
                  key={res.part.id}
                  className="rounded-xl border border-rose-300 bg-rose-50/60 p-4 dark:border-rose-900 dark:bg-rose-950/30"
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div>
                      <span className="inline-flex items-center gap-1 rounded border border-rose-300 bg-rose-100 px-1.5 py-0.5 text-[10px] font-bold uppercase text-rose-900 dark:border-rose-800 dark:bg-rose-950 dark:text-rose-300">
                        <XCircle className="h-3 w-3" /> Incompatible · Safe-to-Install: NO
                      </span>
                      <div className="mt-1 text-sm font-bold text-zinc-900 dark:text-zinc-100">
                        {res.part.name} <span className="font-mono text-xs font-normal text-zinc-500">({res.part.mpn})</span>
                      </div>
                    </div>
                    <div className="font-mono text-[11px] text-rose-800 dark:text-rose-300">
                      Text Similarity: {res.textSimilarityScore ?? 0}% (overridden)
                    </div>
                  </div>
                  <ul className="mt-2 space-y-0.5 text-xs text-rose-900 dark:text-rose-200">
                    {(res.rejectionReasons ?? []).map((reason, idx) => (
                      <li key={idx}>• {reason}</li>
                    ))}
                  </ul>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* STEP 4 — Nearby Supplier Discovery & Stock Confirmation */}
      {step === 4 && selectedMatch && (
        <div className="space-y-5">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h2 className="text-base font-bold text-[#09090B] dark:text-[#F4F4F2]">
                Step 4 · Supplier Discovery for {selectedMatch.part.name}
              </h2>
              <p className="text-xs text-zinc-600 dark:text-zinc-400">
                Ranked transparently by freshness, stock status, distance, verification level, and reference price. Demo ratings/ISO badges are clearly labeled as simulated metrics.
              </p>
            </div>
            <div className="flex gap-2">
              <button
                type="button"
                onClick={() => setStep(5)}
                className="inline-flex items-center gap-1.5 rounded-lg bg-[#09090B] px-4 py-2 text-xs font-semibold text-white hover:bg-zinc-800 dark:bg-[#B8F34A] dark:text-[#09090B] cursor-pointer"
              >
                Estimate Downtime Cost <ArrowRight className="h-3.5 w-3.5" />
              </button>
            </div>
          </div>

          <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
            {selectedOffersWithConfirmations.slice(0, 8).map((offer) => (
              <div
                key={offer.inventoryId}
                className="flex flex-col justify-between rounded-xl border border-zinc-200 bg-white p-4 dark:border-zinc-800 dark:bg-[#111317] space-y-3"
              >
                <div className="space-y-2">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <DataProvenanceBadge
                      tier={offer.provenanceTier ?? (offer.isDemo ? 'synthetic_demo_inventory' : 'supplier_confirmed_inventory')}
                      compact
                    />
                    <span className="font-mono text-[11px] font-semibold text-zinc-700 dark:text-zinc-300">
                      Rank {offer.rankingScore ?? 0}/100
                    </span>
                  </div>
                  <div>
                    <div className="text-sm font-bold text-[#09090B] dark:text-[#F4F4F2]">
                      {offer.supplierName}
                    </div>
                    <div className="flex items-center gap-1 text-xs text-zinc-500">
                      <MapPin className="h-3 w-3" />
                      {offer.industrialAreaName}, {offer.district}
                      {offer.distanceKm !== null ? ` · ~${offer.distanceKm} km` : ''}
                    </div>
                  </div>
                  <div className="grid grid-cols-3 gap-2 rounded-lg bg-zinc-50 p-2.5 font-mono text-[11px] dark:bg-[#09090B]">
                    <div>
                      <div className="text-[10px] text-zinc-500">Unit Price</div>
                      <div className="font-bold">₹{offer.unitPriceInr.toLocaleString('en-IN')}</div>
                    </div>
                    <div>
                      <div className="text-[10px] text-zinc-500">Qty / MOQ</div>
                      <div className="font-bold">{offer.quantity} / {offer.moq}</div>
                    </div>
                    <div>
                      <div className="text-[10px] text-zinc-500">Lead Time</div>
                      <div className="font-bold">{offer.leadTimeHours} hrs</div>
                    </div>
                  </div>
                  <div className="text-[11px] text-zinc-600 dark:text-zinc-400">
                    <span className="font-semibold">Freshness:</span> {offer.freshnessLabel}
                    {offer.isDemoSimulatedMetric && (
                      <span className="ml-2 text-amber-700 dark:text-amber-400">
                        · Rating {offer.qualityRating}★ & ISO tags are simulated demo metrics
                      </span>
                    )}
                  </div>
                  {offer.rankingReasons && offer.rankingReasons.length > 0 && (
                    <div className="text-[10px] font-mono text-zinc-500">
                      {offer.rankingReasons.slice(0, 4).join(' · ')}
                    </div>
                  )}
                </div>
                <div className="flex flex-wrap gap-2 pt-1">
                  <button
                    type="button"
                    disabled={procBusy}
                    onClick={() => void handleQuickConfirmStock(offer)}
                    className="inline-flex items-center gap-1 rounded-md border border-emerald-300 bg-emerald-50 px-2.5 py-1.5 text-[11px] font-semibold text-emerald-900 hover:bg-emerald-100 dark:border-emerald-800 dark:bg-emerald-950/50 dark:text-emerald-300 cursor-pointer"
                  >
                    <PackageCheck className="h-3.5 w-3.5" /> Confirm Stock (Demo)
                  </button>
                  <button
                    type="button"
                    onClick={() =>
                      onOpenExpressHold(
                        selectedMatch.part,
                        offer,
                        currentExposureEstimate?.effectiveHourlyLossInr
                      )
                    }
                    className="inline-flex items-center gap-1 rounded-md bg-amber-600 px-2.5 py-1.5 text-[11px] font-semibold text-white hover:bg-amber-700 cursor-pointer"
                  >
                    <Zap className="h-3.5 w-3.5" /> 45m Express Hold
                  </button>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* STEP 5 — Downtime Cost Intelligence */}
      {step === 5 && selectedMatch && currentExposureEstimate && (
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
          <div className="rounded-xl border border-zinc-200 bg-white p-6 dark:border-zinc-800 dark:bg-[#111317] lg:col-span-5 space-y-4">
            <div className="flex items-center justify-between gap-2">
              <h2 className="text-base font-bold text-[#09090B] dark:text-[#F4F4F2]">
                Step 5 · Downtime Cost Estimator
              </h2>
              <span className="rounded border border-amber-300 bg-amber-50 px-2 py-0.5 font-mono text-[10px] font-bold uppercase text-amber-900 dark:border-amber-800 dark:bg-amber-950/50 dark:text-amber-300">
                Estimate
              </span>
            </div>
            <p className="text-xs text-zinc-600 dark:text-zinc-400">
              {currentExposureEstimate.disclaimer}
            </p>
            <div className="grid grid-cols-2 gap-3 text-xs">
              <div>
                <label className="block font-semibold text-zinc-600 dark:text-zinc-400">Output (units / hr)</label>
                <input
                  type="number"
                  min={0}
                  value={unitsPerHour}
                  onChange={(e) => setUnitsPerHour(Math.max(0, Number(e.target.value) || 0))}
                  className="mt-1 w-full rounded-md border border-zinc-300 bg-zinc-50 px-2.5 py-1.5 font-mono dark:border-zinc-700 dark:bg-[#09090B]"
                />
              </div>
              <div>
                <label className="block font-semibold text-zinc-600 dark:text-zinc-400">Margin / unit (₹)</label>
                <input
                  type="number"
                  min={0}
                  value={marginPerUnitInr}
                  onChange={(e) => setMarginPerUnitInr(Math.max(0, Number(e.target.value) || 0))}
                  className="mt-1 w-full rounded-md border border-zinc-300 bg-zinc-50 px-2.5 py-1.5 font-mono dark:border-zinc-700 dark:bg-[#09090B]"
                />
              </div>
              <div className="col-span-2">
                <label className="block font-semibold text-zinc-600 dark:text-zinc-400">
                  Direct hourly loss override (₹/hr, optional)
                </label>
                <input
                  type="number"
                  min={0}
                  placeholder={`Computed: ₹${(unitsPerHour * marginPerUnitInr).toLocaleString('en-IN')}/hr`}
                  value={directHourlyLossInr}
                  onChange={(e) => setDirectHourlyLossInr(e.target.value)}
                  className="mt-1 w-full rounded-md border border-zinc-300 bg-zinc-50 px-2.5 py-1.5 font-mono dark:border-zinc-700 dark:bg-[#09090B]"
                />
              </div>
              <div>
                <label className="block font-semibold text-zinc-600 dark:text-zinc-400">Baseline courier (hrs)</label>
                <input
                  type="number"
                  min={1}
                  value={baselineDowntimeHrs}
                  onChange={(e) => setBaselineDowntimeHrs(Math.max(1, Number(e.target.value) || 1))}
                  className="mt-1 w-full rounded-md border border-zinc-300 bg-zinc-50 px-2.5 py-1.5 font-mono dark:border-zinc-700 dark:bg-[#09090B]"
                />
              </div>
              <div>
                <label className="block font-semibold text-zinc-600 dark:text-zinc-400">Expedited freight (₹)</label>
                <input
                  type="number"
                  min={0}
                  value={expeditedLogisticsInr}
                  onChange={(e) => setExpeditedLogisticsInr(Math.max(0, Number(e.target.value) || 0))}
                  className="mt-1 w-full rounded-md border border-zinc-300 bg-zinc-50 px-2.5 py-1.5 font-mono dark:border-zinc-700 dark:bg-[#09090B]"
                />
              </div>
              <div className="col-span-2">
                <label className="block font-semibold text-zinc-600 dark:text-zinc-400">Other operational costs (₹)</label>
                <input
                  type="number"
                  min={0}
                  value={otherOpsCostInr}
                  onChange={(e) => setOtherOpsCostInr(Math.max(0, Number(e.target.value) || 0))}
                  className="mt-1 w-full rounded-md border border-zinc-300 bg-zinc-50 px-2.5 py-1.5 font-mono dark:border-zinc-700 dark:bg-[#09090B]"
                />
              </div>
            </div>
            <button
              type="button"
              onClick={() => setStep(6)}
              className="inline-flex w-full items-center justify-center gap-2 rounded-lg bg-[#09090B] px-4 py-2.5 text-sm font-semibold text-white hover:bg-zinc-800 dark:bg-[#B8F34A] dark:text-[#09090B] cursor-pointer"
            >
              Proceed to Emergency Procurement <ArrowRight className="h-4 w-4" />
            </button>
          </div>

          <div className="lg:col-span-7 space-y-4">
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
              <div className="rounded-xl border border-zinc-200 bg-white p-4 dark:border-zinc-800 dark:bg-[#111317]">
                <div className="font-mono text-[10px] uppercase text-zinc-500">Baseline Exposure</div>
                <div className="mt-1 font-mono text-xl font-bold text-zinc-900 dark:text-zinc-100">
                  ₹{currentExposureEstimate.baselineDowntimeLossInr.toLocaleString('en-IN')}
                </div>
                <div className="text-[11px] text-zinc-500">{baselineDowntimeHrs} hrs × ₹{currentExposureEstimate.effectiveHourlyLossInr.toLocaleString('en-IN')}/hr</div>
              </div>
              <div className="rounded-xl border border-emerald-300 bg-emerald-50/70 p-4 dark:border-emerald-800 dark:bg-emerald-950/30">
                <div className="font-mono text-[10px] uppercase text-emerald-800 dark:text-emerald-300">Fastest Option Total</div>
                <div className="mt-1 font-mono text-xl font-bold text-emerald-900 dark:text-emerald-200">
                  ₹{currentExposureEstimate.totalAlternativeExposureInr.toLocaleString('en-IN')}
                </div>
                <div className="text-[11px] text-emerald-700 dark:text-emerald-400">
                  Parts + Freight + Downtime
                </div>
              </div>
              <div className="rounded-xl border border-sky-300 bg-sky-50/70 p-4 dark:border-sky-800 dark:bg-sky-950/30">
                <div className="font-mono text-[10px] uppercase text-sky-800 dark:text-sky-300">Est. Loss Avoided</div>
                <div className="mt-1 font-mono text-xl font-bold text-sky-900 dark:text-sky-200">
                  ₹{currentExposureEstimate.netEstimatedImpactInr.toLocaleString('en-IN')}
                </div>
                <div className="text-[11px] text-sky-700 dark:text-sky-400">
                  ~{currentExposureEstimate.potentialAvoidedDowntimeHours} hrs recovered (estimate)
                </div>
              </div>
            </div>

            <div className="rounded-xl border border-zinc-200 bg-white p-5 dark:border-zinc-800 dark:bg-[#111317] space-y-2">
              <div className="flex items-center gap-2 text-xs font-bold">
                <Calculator className="h-4 w-4 text-sky-600" /> Transparent Calculation Steps
              </div>
              <ul className="space-y-1 font-mono text-[11px] text-zinc-600 dark:text-zinc-400">
                {currentExposureEstimate.formulaSteps.map((s, i) => (
                  <li key={i}>{s}</li>
                ))}
              </ul>
            </div>

            {downtimeRankedOffers.length > 0 && (
              <div className="rounded-xl border border-zinc-200 bg-white p-5 dark:border-zinc-800 dark:bg-[#111317] space-y-2">
                <div className="text-xs font-bold">Total Exposure Sensitivity by Supplier ETA</div>
                <div className="overflow-x-auto">
                  <table className="w-full text-left text-xs">
                    <thead className="font-mono text-[10px] uppercase text-zinc-500">
                      <tr>
                        <th className="py-2 pr-3">Supplier</th>
                        <th className="py-2 pr-3">ETA</th>
                        <th className="py-2 pr-3">Parts Cost</th>
                        <th className="py-2 pr-3">Total Exposure</th>
                        <th className="py-2">Est. Avoided</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-zinc-200 dark:divide-zinc-800">
                      {downtimeRankedOffers.map((row) => (
                        <tr key={row.supplierId}>
                          <td className="py-2 pr-3 font-medium">{row.supplierName}</td>
                          <td className="py-2 pr-3 font-mono">{row.deliveryHours}h</td>
                          <td className="py-2 pr-3 font-mono">₹{row.partTotalInr.toLocaleString('en-IN')}</td>
                          <td className="py-2 pr-3 font-mono font-bold">₹{row.totalExposureInr.toLocaleString('en-IN')}</td>
                          <td className="py-2 font-mono text-emerald-700 dark:text-emerald-400">
                            ₹{row.avoidedVsBaselineInr.toLocaleString('en-IN')}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            )}
          </div>
        </div>
      )}

      {/* STEP 6 — End-to-End Emergency Procurement (Demo Sandbox API) */}
      {step === 6 && (
        <div className="space-y-6">
          {!isDemoMode && !isLiveFirestore && (
            <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-amber-300 bg-amber-50 p-4 text-xs text-amber-950 dark:border-amber-800 dark:bg-amber-950/40 dark:text-amber-200">
              <span>
                Sign in with your verified account to persist RFQs, quotations, and orders in <strong>Firestore</strong>, or launch the isolated server-signed Demo Sandbox for instant evaluation.
              </span>
              <div className="flex gap-2">
                <button
                  type="button"
                  onClick={onOpenAuth}
                  className="rounded-md bg-[#09090B] px-3 py-1.5 font-semibold text-white cursor-pointer"
                >
                  Sign In (Firestore Live)
                </button>
                <button
                  type="button"
                  onClick={() => void loginAsDemoRole('industrial_buyer')}
                  className="rounded-md border border-amber-700 px-3 py-1.5 font-semibold cursor-pointer"
                >
                  Start Demo Sandbox
                </button>
              </div>
            </div>
          )}

          {(isDemoMode || isLiveFirestore) && (
            <>
              <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-zinc-200 bg-white p-5 dark:border-zinc-800 dark:bg-[#111317]">
                <div>
                  <div
                    className={`flex items-center gap-2 text-xs font-mono uppercase ${
                      isLiveFirestore
                        ? 'text-emerald-700 dark:text-[#B8F34A]'
                        : 'text-amber-700 dark:text-amber-400'
                    }`}
                  >
                    {isLiveFirestore ? (
                      <>
                        <Database className="h-3.5 w-3.5" />
                        Firestore Live Mode · {user?.email}
                      </>
                    ) : (
                      <>
                        <FlaskConical className="h-3.5 w-3.5" />
                        Isolated Demo Procurement Sandbox · {activeDemoAccount?.roleLabel}
                      </>
                    )}
                  </div>
                  <h2 className="mt-1 text-base font-bold text-[#09090B] dark:text-[#F4F4F2]">
                    Step 6 · RFQ → Quotation Comparison → Order → Delivery
                  </h2>
                </div>
                <div className="flex flex-wrap gap-2">
                  <button
                    type="button"
                    disabled={procLoading}
                    onClick={() => void loadProcurementState()}
                    className="inline-flex items-center gap-1 rounded-md border border-zinc-300 px-3 py-1.5 text-xs font-semibold hover:bg-zinc-50 dark:border-zinc-700 cursor-pointer"
                  >
                    <RefreshCw className={`h-3.5 w-3.5 ${procLoading ? 'animate-spin' : ''}`} /> Refresh
                  </button>
                  {selectedMatch && (
                    <button
                      type="button"
                      disabled={procBusy}
                      onClick={() => void handleCreateDemoRfq()}
                      className="inline-flex items-center gap-1.5 rounded-md bg-[#09090B] px-3.5 py-1.5 text-xs font-semibold text-white hover:bg-zinc-800 dark:bg-[#B8F34A] dark:text-[#09090B] cursor-pointer"
                    >
                      {isLiveFirestore ? `Save RFQ to Firestore (${selectedMatch.part.sku})` : `Create RFQ for ${selectedMatch.part.sku}`}
                    </button>
                  )}
                </div>
              </div>

              {procError && (
                <div className="flex items-start gap-2 rounded-xl border border-rose-300 bg-rose-50 px-4 py-3 text-xs text-rose-900 dark:border-rose-900 dark:bg-rose-950/40 dark:text-rose-200">
                  <AlertTriangle className="h-4 w-4 shrink-0 mt-0.5" />
                  <span>{procError}</span>
                </div>
              )}

              {selectedMatch && (
                <div className="rounded-xl border border-zinc-200 bg-white p-4 dark:border-zinc-800 dark:bg-[#111317]">
                  <label className="block text-[11px] font-semibold text-zinc-600 dark:text-zinc-400">
                    Technical Notes for New RFQ
                  </label>
                  <input
                    type="text"
                    value={newRfqNotes}
                    onChange={(e) => setNewRfqNotes(e.target.value)}
                    className="mt-1 w-full rounded-md border border-zinc-300 bg-zinc-50 px-3 py-1.5 text-xs dark:border-zinc-700 dark:bg-[#09090B]"
                  />
                </div>
              )}

              {/* Active RFQs */}
              <div className="space-y-2">
                <h3 className="text-xs font-mono font-bold uppercase tracking-wider text-zinc-500">
                  Emergency RFQs ({rfqs.length})
                </h3>
                {rfqs.length === 0 ? (
                  <div className="rounded-xl border border-dashed border-zinc-300 p-6 text-center text-xs text-zinc-500 dark:border-zinc-700">
                    {isLiveFirestore
                      ? 'No live RFQs in Firestore yet. Select a compatible spare part in Steps 1–3 and save an RFQ above.'
                      : 'No RFQs in the sandbox yet.'}
                  </div>
                ) : (
                  <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
                    {rfqs.map((rfq) => (
                      <div key={rfq.id} className="rounded-xl border border-zinc-200 bg-white p-4 dark:border-zinc-800 dark:bg-[#111317] space-y-2">
                        <div className="flex items-center justify-between">
                          <span className="font-mono text-xs font-bold">{rfq.rfqNumber}</span>
                          <span className="rounded bg-sky-100 px-2 py-0.5 text-[10px] font-bold uppercase text-sky-900 dark:bg-sky-950 dark:text-sky-300">
                            {rfq.status}
                          </span>
                        </div>
                        <div className="text-sm font-semibold">{rfq.partName}</div>
                        <div className="text-xs text-zinc-500">
                          Qty {rfq.quantity} · {rfq.targetIndustrialArea}, {rfq.targetDistrict} · {rfq.urgency}
                        </div>
                        {isLiveFirestore && !['fulfilled', 'cancelled', 'accepted'].includes(rfq.status) && (
                          quoteDraftRfqId === rfq.id ? (
                            <div className="mt-2 space-y-2 rounded-lg border border-zinc-200 bg-zinc-50 p-3 dark:border-zinc-700 dark:bg-[#09090B]">
                              <div className="grid grid-cols-3 gap-2">
                                <label className="text-[10px] text-zinc-500">
                                  Unit ₹
                                  <input
                                    type="number"
                                    min={1}
                                    value={quoteUnitPrice}
                                    onChange={(e) => setQuoteUnitPrice(Math.max(1, Number(e.target.value) || 1))}
                                    className="mt-0.5 w-full rounded border border-zinc-300 bg-white px-2 py-1 font-mono text-xs dark:border-zinc-700 dark:bg-zinc-900"
                                  />
                                </label>
                                <label className="text-[10px] text-zinc-500">
                                  Lead (hrs)
                                  <input
                                    type="number"
                                    min={1}
                                    value={quoteLeadHours}
                                    onChange={(e) => setQuoteLeadHours(Math.max(1, Number(e.target.value) || 1))}
                                    className="mt-0.5 w-full rounded border border-zinc-300 bg-white px-2 py-1 font-mono text-xs dark:border-zinc-700 dark:bg-zinc-900"
                                  />
                                </label>
                                <label className="text-[10px] text-zinc-500">
                                  Valid (days)
                                  <input
                                    type="number"
                                    min={1}
                                    value={quoteValidDays}
                                    onChange={(e) => setQuoteValidDays(Math.max(1, Number(e.target.value) || 1))}
                                    className="mt-0.5 w-full rounded border border-zinc-300 bg-white px-2 py-1 font-mono text-xs dark:border-zinc-700 dark:bg-zinc-900"
                                  />
                                </label>
                              </div>
                              <input
                                type="text"
                                value={quoteNotes}
                                onChange={(e) => setQuoteNotes(e.target.value)}
                                className="w-full rounded border border-zinc-300 bg-white px-2 py-1 text-xs dark:border-zinc-700 dark:bg-zinc-900"
                              />
                              <div className="flex gap-2">
                                <button
                                  type="button"
                                  disabled={procBusy}
                                  onClick={() => void handleSubmitLiveQuote(rfq)}
                                  className="rounded bg-emerald-600 px-3 py-1 text-[11px] font-semibold text-white hover:bg-emerald-700 cursor-pointer"
                                >
                                  Save Quote to Firestore
                                </button>
                                <button
                                  type="button"
                                  onClick={() => setQuoteDraftRfqId(null)}
                                  className="rounded border border-zinc-300 px-2.5 py-1 text-[11px] dark:border-zinc-700 cursor-pointer"
                                >
                                  Cancel
                                </button>
                              </div>
                            </div>
                          ) : (
                            <button
                              type="button"
                              onClick={() => {
                                setQuoteDraftRfqId(rfq.id);
                                setQuoteUnitPrice(Math.max(1, Math.round((selectedMatch?.part.referencePriceInr ?? 365))));
                              }}
                              className="inline-flex items-center gap-1 rounded border border-zinc-300 px-2.5 py-1 text-[11px] font-semibold hover:bg-zinc-50 dark:border-zinc-700 dark:hover:bg-zinc-900 cursor-pointer"
                            >
                              Submit Supplier Quotation
                            </button>
                          )
                        )}
                      </div>
                    ))}
                  </div>
                )}
              </div>

              {/* Competing Quotations Comparison */}
              <div className="space-y-2">
                <h3 className="text-xs font-mono font-bold uppercase tracking-wider text-zinc-500">
                  Competing Quotations ({quotations.length})
                </h3>
                {quotations.length === 0 ? (
                  <div className="rounded-xl border border-dashed border-zinc-300 p-6 text-center text-xs text-zinc-500 dark:border-zinc-700">
                    {isLiveFirestore
                      ? 'No quotations in Firestore yet. Submit a quotation on an open RFQ above to compare offers.'
                      : 'No quotations in the sandbox yet.'}
                  </div>
                ) : (
                  <div className="grid grid-cols-1 gap-3 lg:grid-cols-3">
                    {quotations.map((q) => {
                      const isExpired = Date.parse(q.validUntil) <= Date.now();
                      return (
                        <div
                          key={q.id}
                          className={`flex flex-col justify-between rounded-xl border p-4 space-y-3 ${
                            isExpired
                              ? 'border-rose-300 bg-rose-50/40 dark:border-rose-900 dark:bg-rose-950/20'
                              : q.status === 'accepted'
                                ? 'border-emerald-400 bg-emerald-50/40 dark:border-emerald-800 dark:bg-emerald-950/20'
                                : 'border-zinc-200 bg-white dark:border-zinc-800 dark:bg-[#111317]'
                          }`}
                        >
                          <div className="space-y-1.5">
                            <div className="flex items-center justify-between gap-2">
                              <span className="font-mono text-[10px] font-semibold uppercase text-zinc-500">
                                {q.rfqNumber}
                              </span>
                              <span
                                className={`rounded px-1.5 py-0.5 text-[10px] font-bold uppercase ${
                                  isExpired && q.status === 'submitted'
                                    ? 'bg-rose-200 text-rose-900'
                                    : q.status === 'accepted'
                                      ? 'bg-emerald-200 text-emerald-900'
                                      : q.status === 'rejected'
                                        ? 'bg-zinc-200 text-zinc-700'
                                        : 'bg-sky-100 text-sky-900'
                                }`}
                              >
                                {isExpired && q.status === 'submitted' ? 'expired' : q.status}
                              </span>
                            </div>
                            <div className="text-sm font-bold">{q.supplierName}</div>
                            <div className="grid grid-cols-2 gap-2 rounded bg-zinc-50 p-2 font-mono text-xs dark:bg-[#09090B]">
                              <div>
                                <span className="block text-[10px] text-zinc-500">Total</span>
                                <span className="font-bold">₹{q.totalPriceInr.toLocaleString('en-IN')}</span>
                              </div>
                              <div>
                                <span className="block text-[10px] text-zinc-500">Lead Time</span>
                                <span className="font-bold">{q.leadTimeHours} hrs</span>
                              </div>
                            </div>
                            <p className="text-[11px] text-zinc-600 dark:text-zinc-400">{q.notes}</p>
                          </div>
                          {q.status === 'submitted' && (
                            <div className="flex gap-2">
                              <button
                                type="button"
                                disabled={procBusy}
                                onClick={() => void handleAcceptQuote(q.id)}
                                className={`flex-1 rounded-md px-3 py-1.5 text-xs font-semibold cursor-pointer ${
                                  isExpired
                                    ? 'bg-rose-100 text-rose-900 hover:bg-rose-200'
                                    : 'bg-emerald-600 text-white hover:bg-emerald-700'
                                }`}
                              >
                                {isExpired ? 'Blocked (Expired)' : 'Accept & Order'}
                              </button>
                              <button
                                type="button"
                                disabled={procBusy}
                                onClick={() => void handleRejectQuote(q.id)}
                                className="rounded-md border border-zinc-300 px-2.5 py-1.5 text-xs font-semibold text-zinc-600 hover:bg-zinc-100 dark:border-zinc-700 dark:text-zinc-300 dark:hover:bg-zinc-800 cursor-pointer"
                              >
                                Reject
                              </button>
                            </div>
                          )}
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>

              {/* Confirmed Orders */}
              <div className="space-y-2">
                <h3 className="text-xs font-mono font-bold uppercase tracking-wider text-zinc-500">
                  Procurement Orders ({orders.length})
                </h3>
                {orders.length === 0 ? (
                  <div className="rounded-xl border border-dashed border-zinc-300 p-6 text-center text-xs text-zinc-500 dark:border-zinc-700">
                    Accept a valid quotation above to create a confirmed purchase order with full state-machine tracking.
                  </div>
                ) : (
                  <div className="space-y-3">
                    {orders.map((ord) => (
                      <div key={ord.id} className="rounded-xl border border-zinc-200 bg-white p-4 dark:border-zinc-800 dark:bg-[#111317] space-y-2">
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <div>
                            <span className="font-mono text-xs font-bold">{ord.orderNumber}</span>
                            <span className="ml-2 text-xs text-zinc-500">{ord.supplierName}</span>
                          </div>
                          <div className="flex items-center gap-2">
                            <span className="inline-flex items-center gap-1 rounded bg-emerald-100 px-2 py-0.5 text-[10px] font-bold uppercase text-emerald-900 dark:bg-emerald-950 dark:text-emerald-300">
                              <Truck className="h-3 w-3" /> {ord.status.replace('_', ' ')}
                            </span>
                            {ord.status !== 'delivered' && (
                              <button
                                type="button"
                                disabled={procBusy}
                                onClick={() => void handleAdvanceOrder(ord)}
                                className="rounded-md bg-[#09090B] px-3 py-1 text-[11px] font-semibold text-white hover:bg-zinc-800 dark:bg-[#B8F34A] dark:text-[#09090B] cursor-pointer"
                              >
                                Advance Status →
                              </button>
                            )}
                          </div>
                        </div>
                        <div className="text-xs text-zinc-600 dark:text-zinc-400">
                          {ord.partName} · Qty {ord.quantity} · ₹{ord.totalPriceInr.toLocaleString('en-IN')} · Delivery: {ord.deliveryDistrict}
                        </div>
                        {ord.auditTrail && ord.auditTrail.length > 0 && (
                          <div className="flex flex-wrap gap-2 pt-1 text-[10px] font-mono text-zinc-500">
                            {ord.auditTrail.map((ev, i) => (
                              <span key={i} className="inline-flex items-center gap-1">
                                <Clock className="h-2.5 w-2.5" /> {ev.event}
                              </span>
                            ))}
                          </div>
                        )}
                      </div>
                    ))}
                  </div>
                )}
              </div>

              <div className="flex items-center gap-2 text-[11px] text-zinc-500">
                <ShieldCheck className="h-3.5 w-3.5 text-emerald-600" />
                {isLiveFirestore
                  ? 'Live records above are persisted directly in Firestore with atomic quote acceptance, expiry validation, and security rules.'
                  : 'Every action above runs inside the isolated, server-signed demo sandbox and can be reset in one click without affecting production records.'}
              </div>
            </>
          )}
        </div>
      )}
    </div>
  );
}
