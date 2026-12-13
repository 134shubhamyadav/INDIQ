import React, { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import { onAuthStateChanged, type User } from 'firebase/auth';
import { INITIAL_CATALOG_PARTS } from '../data/catalogParts';
import {
  INITIAL_DEMO_AUDIT_LOGS,
  INITIAL_DEMO_INVENTORY,
  INITIAL_DEMO_ORDERS,
  INITIAL_DEMO_QUOTATIONS,
  INITIAL_DEMO_RFQS,
  INITIAL_DEMO_SUPPLIERS,
  INITIAL_DEMO_SURPLUS_REQUESTS,
} from '../data/demoSuppliersAndInventory';
import { auth, logOut, signInWithGoogle } from '../lib/firebase';
import {
  createCustomPart,
  createInventoryItem,
  createProcurementOrder,
  createRfq,
  createSurplusRequest,
  deleteInventoryItem,
  fetchAuditLogs,
  fetchCustomParts,
  fetchLiveInventory,
  fetchLiveOrders,
  fetchLiveQuotations,
  fetchLiveRfqs,
  fetchLiveSurplusRequests,
  fetchSavedPartIds,
  fetchVerificationOverrides,
  isUserAdmin,
  respondToQuotation,
  setSupplierVerification,
  submitQuotation,
  toggleSavedPart,
  updateInventoryStock,
  updateOrderStatus,
  updateRfqStatus,
  updateSurplusRequestStatus,
  upsertUserProfile,
  getUserProfile,
} from '../lib/firestoreService';
import type {
  AuditLogEntry,
  CatalogPart,
  InventoryRecord,
  InventoryStatus,
  PartCategory,
  ProcurementOrder,
  QuotationRecord,
  RfqRecord,
  RfqStatus,
  SupplierProfile,
  SupplierVerificationLevel,
  SupplierVerificationOverride,
  SurplusRequestRecord,
  UserProfile,
  UserRole,
} from '../types/indiq';

export interface ToastMessage {
  id: string;
  tone: 'success' | 'info' | 'warning' | 'error';
  text: string;
}

interface IndiqContextValue {
  user: User | null;
  authReady: boolean;
  profile: UserProfile | null;
  isAdmin: boolean;
  activeRole: UserRole;
  setActiveRole: (role: UserRole) => void;
  darkMode: boolean;
  toggleDarkMode: () => void;
  loadingLive: boolean;

  catalogParts: CatalogPart[];
  suppliers: SupplierProfile[];
  inventory: InventoryRecord[];
  rfqs: RfqRecord[];
  quotations: QuotationRecord[];
  orders: ProcurementOrder[];
  surplusRequests: SurplusRequestRecord[];
  savedPartIds: string[];
  auditLogs: AuditLogEntry[];
  verificationOverrides: Record<string, SupplierVerificationOverride>;

  comparePartIds: string[];
  toggleComparePart: (partId: string) => void;
  clearCompare: () => void;

  toasts: ToastMessage[];
  notify: (text: string, tone?: ToastMessage['tone']) => void;
  dismissToast: (id: string) => void;

  handleGoogleSignIn: () => Promise<User | null>;
  handleSignOut: () => Promise<void>;
  refreshLiveData: () => Promise<void>;

  saveUserProfile: (input: {
    displayName: string;
    role: UserRole;
    organizationName: string;
    district: string;
    industrialArea: string;
    phone: string;
  }) => Promise<void>;

  toggleSavePart: (part: CatalogPart) => Promise<void>;

  addInventoryRecord: (input: {
    supplierId?: string;
    supplierName: string;
    supplierType: 'industrial_supplier' | 'authorized_dealer' | 'participating_factory' | 'repair_shop';
    partId: string;
    partSku: string;
    partName: string;
    category: PartCategory;
    quantity: number;
    unitPriceInr: number;
    moq: number;
    leadTimeHours: number;
    status: InventoryStatus;
    isSurplus: boolean;
    isShared: boolean;
    surplusCondition?: string;
    district: string;
    industrialAreaName: string;
  }) => Promise<InventoryRecord>;

  addSessionDemoInventory: (records: InventoryRecord[]) => void;

  updateInventoryRecord: (
    itemId: string,
    updates: {
      quantity: number;
      unitPriceInr: number;
      moq: number;
      leadTimeHours: number;
      status: InventoryStatus;
      isSurplus: boolean;
      isShared: boolean;
    }
  ) => Promise<void>;

  removeInventoryRecord: (itemId: string) => Promise<void>;

  addCatalogPart: (input: {
    name: string;
    sku: string;
    manufacturer: string;
    mpn: string;
    category: PartCategory;
    subType: string;
    description: string;
    dimensionsSummary: string;
    compatibilityNotes: string;
    referencePriceInr: number;
    moq: number;
    unit: string;
  }) => Promise<CatalogPart>;

  createNewRfq: (input: {
    partId: string;
    partSku: string;
    partName: string;
    category: PartCategory;
    quantity: number;
    urgency: 'standard' | 'urgent_24h' | 'breakdown_critical';
    targetDistrict: string;
    targetIndustrialArea: string;
    technicalNotes: string;
    status: 'draft' | 'submitted';
  }) => Promise<RfqRecord>;

  changeRfqStatus: (rfqId: string, status: RfqStatus, openMarketplace?: boolean) => Promise<void>;

  submitNewQuotation: (input: {
    rfqId: string;
    rfqNumber: string;
    partName: string;
    buyerUid: string;
    unitPriceInr: number;
    quantity: number;
    leadTimeHours: number;
    availabilityStatus: InventoryStatus;
    validUntil: string;
    notes: string;
  }) => Promise<QuotationRecord>;

  acceptQuotationAndOrder: (quote: QuotationRecord, rfq?: RfqRecord) => Promise<void>;
  rejectQuotation: (quoteId: string) => Promise<void>;
  advanceOrderStatus: (orderId: string, status: 'dispatched' | 'in_transit' | 'delivered') => Promise<void>;

  createNewSurplusRequest: (input: {
    inventoryId: string;
    partId: string;
    partName: string;
    partSku: string;
    holderSupplierId: string;
    holderFactoryName: string;
    holderUid?: string;
    requestedQty: number;
    urgency: 'urgent_24h' | 'breakdown_critical' | 'planned';
    notes: string;
  }) => Promise<SurplusRequestRecord>;

  changeSurplusStatus: (
    reqId: string,
    status: 'availability_confirmed' | 'transfer_arranged' | 'declined'
  ) => Promise<void>;

  verifySupplierLevel: (
    supplierId: string,
    level: SupplierVerificationLevel,
    notes: string
  ) => Promise<void>;
}

const IndiqContext = createContext<IndiqContextValue | null>(null);

export function IndiqProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [authReady, setAuthReady] = useState(false);
  const [profile, setProfile] = useState<UserProfile | null>(null);
  const [activeRole, setActiveRole] = useState<UserRole>('buyer');
  const [loadingLive, setLoadingLive] = useState(false);

  const [darkMode, setDarkMode] = useState<boolean>(() => {
    try {
      const saved = localStorage.getItem('indiq_theme');
      if (saved === 'dark') return true;
      if (saved === 'light') return false;
    } catch {
      // ignore
    }
    return false;
  });

  const [customParts, setCustomParts] = useState<CatalogPart[]>([]);
  const [liveInventory, setLiveInventory] = useState<InventoryRecord[]>([]);
  const [liveRfqs, setLiveRfqs] = useState<RfqRecord[]>([]);
  const [liveQuotations, setLiveQuotations] = useState<QuotationRecord[]>([]);
  const [liveOrders, setLiveOrders] = useState<ProcurementOrder[]>([]);
  const [sessionDemoInventory, setSessionDemoInventory] = useState<InventoryRecord[]>(() => {
    try {
      const raw = localStorage.getItem('indiq_session_inventory');
      return raw ? (JSON.parse(raw) as InventoryRecord[]) : [];
    } catch {
      return [];
    }
  });
  const [liveSurplusRequests, setLiveSurplusRequests] = useState<SurplusRequestRecord[]>([]);
  const [savedPartIds, setSavedPartIds] = useState<string[]>(() => {
    try {
      const raw = localStorage.getItem('indiq_saved_parts');
      return raw ? JSON.parse(raw) : ['part-brg-6205-2rs', 'part-hyd-seal-kit-pv2r'];
    } catch {
      return ['part-brg-6205-2rs'];
    }
  });
  const [liveAuditLogs, setLiveAuditLogs] = useState<AuditLogEntry[]>([]);
  const [verificationOverrides, setVerificationOverrides] = useState<
    Record<string, SupplierVerificationOverride>
  >({});

  const [comparePartIds, setComparePartIds] = useState<string[]>([
    'part-brg-6205-2rs',
    'part-brg-6205-zz',
    'part-brg-6205-2rs-c3',
  ]);
  const [toasts, setToasts] = useState<ToastMessage[]>([]);

  const isAdmin = useMemo(
    () => isUserAdmin(user?.email, profile?.role),
    [user?.email, profile?.role]
  );

  const toastTimersRef = useRef<Set<number>>(new Set());

  useEffect(() => {
    const timers = toastTimersRef.current;
    return () => {
      timers.forEach((timerId) => window.clearTimeout(timerId));
      timers.clear();
    };
  }, []);

  const notify = useCallback((text: string, tone: ToastMessage['tone'] = 'info') => {
    const id = `t-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
    setToasts((prev) => [...prev.slice(-3), { id, tone, text }]);
    const timerId = window.setTimeout(() => {
      toastTimersRef.current.delete(timerId);
      setToasts((prev) => prev.filter((t) => t.id !== id));
    }, 4500);
    toastTimersRef.current.add(timerId);
  }, []);

  const dismissToast = useCallback((id: string) => {
    setToasts((prev) => prev.filter((t) => t.id !== id));
  }, []);

  useEffect(() => {
    const root = document.documentElement;
    if (darkMode) {
      root.classList.add('dark');
      try {
        localStorage.setItem('indiq_theme', 'dark');
      } catch {
        // ignore
      }
    } else {
      root.classList.remove('dark');
      try {
        localStorage.setItem('indiq_theme', 'light');
      } catch {
        // ignore
      }
    }
  }, [darkMode]);

  const toggleDarkMode = useCallback(() => setDarkMode((prev) => !prev), []);

  const refreshLiveData = useCallback(async () => {
    const current = auth.currentUser;
    if (!current) return;
    setLoadingLive(true);
    try {
      const userProf = await getUserProfile(current.uid);
      setProfile(userProf);
      const adminFlag = isUserAdmin(current.email, userProf?.role);
      if (userProf?.role) {
        setActiveRole(adminFlag ? 'admin' : userProf.role);
      } else if (adminFlag) {
        setActiveRole('admin');
      }

      const [inv, rfqList, quoteList, ordList, srqList, savedIds, logs, overrides, cParts] =
        await Promise.all([
          fetchLiveInventory(current.uid).catch(() => []),
          fetchLiveRfqs(current.uid).catch(() => []),
          fetchLiveQuotations(current.uid).catch(() => []),
          fetchLiveOrders(current.uid).catch(() => []),
          fetchLiveSurplusRequests(current.uid).catch(() => []),
          fetchSavedPartIds(current.uid).catch(() => []),
          fetchAuditLogs(current.uid, adminFlag).catch(() => []),
          fetchVerificationOverrides().catch(() => ({})),
          fetchCustomParts().catch(() => []),
        ]);

      setLiveInventory(inv);
      setLiveRfqs(rfqList);
      setLiveQuotations(quoteList);
      setLiveOrders(ordList);
      setLiveSurplusRequests(srqList);
      setSavedPartIds(savedIds);
      setLiveAuditLogs(logs);
      setVerificationOverrides(overrides);
      setCustomParts(cParts);
    } catch (err) {
      console.error('Failed loading live INDIQ workspace data:', err);
    } finally {
      setLoadingLive(false);
    }
  }, []);

  useEffect(() => {
    const unsub = onAuthStateChanged(auth, (u) => {
      setUser(u);
      setAuthReady(true);
      if (u) {
        void refreshLiveData();
      } else {
        setProfile(null);
        setLiveInventory([]);
        setLiveRfqs([]);
        setLiveQuotations([]);
        setLiveOrders([]);
        setLiveSurplusRequests([]);
        setLiveAuditLogs([]);
      }
    });
    return () => unsub();
  }, [refreshLiveData]);

  const catalogParts = useMemo(() => {
    const seen = new Set<string>();
    const merged: CatalogPart[] = [];
    for (const p of [...customParts, ...INITIAL_CATALOG_PARTS]) {
      if (!seen.has(p.id)) {
        seen.add(p.id);
        merged.push(p);
      }
    }
    return merged;
  }, [customParts]);

  const suppliers = useMemo(() => {
    return INITIAL_DEMO_SUPPLIERS.map((s) => {
      const ov = verificationOverrides[s.id];
      if (!ov) return s;
      return {
        ...s,
        verificationLevel: ov.verificationLevel,
        lastVerifiedDate: ov.updatedAt.slice(0, 10),
      };
    });
  }, [verificationOverrides]);

  const inventory = useMemo(
    () => [...liveInventory, ...sessionDemoInventory, ...INITIAL_DEMO_INVENTORY],
    [liveInventory, sessionDemoInventory]
  );

  const rfqs = useMemo(() => [...liveRfqs, ...INITIAL_DEMO_RFQS], [liveRfqs]);

  const quotations = useMemo(
    () => [...liveQuotations, ...INITIAL_DEMO_QUOTATIONS],
    [liveQuotations]
  );

  const orders = useMemo(() => [...liveOrders, ...INITIAL_DEMO_ORDERS], [liveOrders]);

  const surplusRequests = useMemo(
    () => [...liveSurplusRequests, ...INITIAL_DEMO_SURPLUS_REQUESTS],
    [liveSurplusRequests]
  );

  const auditLogs = useMemo(
    () => [...liveAuditLogs, ...INITIAL_DEMO_AUDIT_LOGS],
    [liveAuditLogs]
  );

  const toggleComparePart = useCallback(
    (partId: string) => {
      setComparePartIds((prev) => {
        if (prev.includes(partId)) {
          return prev.filter((id) => id !== partId);
        }
        if (prev.length >= 4) {
          notify('Compare matrix supports up to 4 parts at once. Remove one to add another.', 'warning');
          return prev;
        }
        notify('Added part to technical comparison matrix.', 'success');
        return [...prev, partId];
      });
    },
    [notify]
  );

  const clearCompare = useCallback(() => setComparePartIds([]), []);

  const handleGoogleSignIn = useCallback(async () => {
    try {
      const cred = await signInWithGoogle();
      const u = cred.user;
      notify(`Signed in as ${u.displayName ?? u.email}`, 'success');
      return u;
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Google Sign-In failed.';
      notify(msg, 'error');
      return null;
    }
  }, [notify]);

  const handleSignOut = useCallback(async () => {
    await logOut();
    setActiveRole('buyer');
    notify('Signed out of INDIQ workspace.', 'info');
  }, [notify]);

  const saveUserProfile = useCallback(
    async (input: {
      displayName: string;
      role: UserRole;
      organizationName: string;
      district: string;
      industrialArea: string;
      phone: string;
    }) => {
      if (!user) throw new Error('Sign in required.');
      const saved = await upsertUserProfile({
        uid: user.uid,
        email: user.email ?? '',
        ...input,
      });
      setProfile(saved);
      setActiveRole(isUserAdmin(user.email, saved.role) ? 'admin' : saved.role);
      notify('Organization profile saved to Firestore.', 'success');
    },
    [user, notify]
  );

  const toggleSavePart = useCallback(
    async (part: CatalogPart) => {
      const currently = savedPartIds.includes(part.id);
      if (user) {
        const nowSaved = await toggleSavedPart(part, currently);
        setSavedPartIds((prev) =>
          nowSaved ? Array.from(new Set([...prev, part.id])) : prev.filter((id) => id !== part.id)
        );
        notify(nowSaved ? `Saved ${part.sku} to workspace.` : `Removed ${part.sku} from saved parts.`, 'info');
      } else {
        setSavedPartIds((prev) => {
          const next = currently ? prev.filter((id) => id !== part.id) : [...prev, part.id];
          try {
            localStorage.setItem('indiq_saved_parts', JSON.stringify(next));
          } catch {
            // ignore
          }
          return next;
        });
        notify(
          currently
            ? `Removed ${part.sku} locally.`
            : `Saved ${part.sku} locally (sign in to sync across devices).`,
          'info'
        );
      }
    },
    [savedPartIds, user, notify]
  );

  const addInventoryRecord = useCallback(
    async (input: Parameters<IndiqContextValue['addInventoryRecord']>[0]) => {
      const created = await createInventoryItem({
        ...input,
        supplierId: input.supplierId ?? user?.uid ?? 'live-supplier',
      });
      setLiveInventory((prev) => [created, ...prev]);
      notify(`Saved inventory record for ${created.partSku}.`, 'success');
      return created;
    },
    [user, notify]
  );

  const addSessionDemoInventory = useCallback(
    (records: InventoryRecord[]) => {
      if (records.length === 0) return;
      setSessionDemoInventory((prev) => {
        const next = [...records, ...prev].slice(0, 60);
        try {
          localStorage.setItem('indiq_session_inventory', JSON.stringify(next));
        } catch {
          // ignore quota errors
        }
        return next;
      });
      notify(`Added ${records.length} stock line(s) to your live cluster pool. Sign in to sync to Firestore.`, 'success');
    },
    [notify]
  );

  const updateInventoryRecord = useCallback(
    async (
      itemId: string,
      updates: Parameters<IndiqContextValue['updateInventoryRecord']>[1]
    ) => {
      await updateInventoryStock(itemId, updates);
      const now = new Date().toISOString();
      setLiveInventory((prev) =>
        prev.map((item) =>
          item.id === itemId ? { ...item, ...updates, lastConfirmedAt: now } : item
        )
      );
      notify('Inventory availability confirmed and updated.', 'success');
    },
    [notify]
  );

  const removeInventoryRecord = useCallback(
    async (itemId: string) => {
      await deleteInventoryItem(itemId);
      setLiveInventory((prev) => prev.filter((i) => i.id !== itemId));
      notify('Inventory record removed.', 'info');
    },
    [notify]
  );

  const addCatalogPart = useCallback(
    async (input: Parameters<IndiqContextValue['addCatalogPart']>[0]) => {
      const created = await createCustomPart(input);
      setCustomParts((prev) => [created, ...prev]);
      notify(`Added ${created.sku} to catalog.`, 'success');
      return created;
    },
    [notify]
  );

  const createNewRfq = useCallback(
    async (input: Parameters<IndiqContextValue['createNewRfq']>[0]) => {
      const created = await createRfq({
        ...input,
        buyerName: profile?.displayName ?? user?.displayName ?? 'Maintenance Lead',
        buyerOrg: profile?.organizationName ?? 'Maharashtra Manufacturing Plant',
      });
      setLiveRfqs((prev) => [created, ...prev]);
      notify(`Created ${created.rfqNumber} (${created.status}).`, 'success');
      return created;
    },
    [profile, user, notify]
  );

  const changeRfqStatus = useCallback(
    async (rfqId: string, status: RfqStatus, openMarketplace?: boolean) => {
      await updateRfqStatus(rfqId, status, openMarketplace);
      setLiveRfqs((prev) =>
        prev.map((r) => (r.id === rfqId ? { ...r, status, updatedAt: new Date().toISOString() } : r))
      );
      notify(`Updated RFQ status to ${status}.`, 'success');
    },
    [notify]
  );

  const submitNewQuotation = useCallback(
    async (input: Parameters<IndiqContextValue['submitNewQuotation']>[0]) => {
      const created = await submitQuotation({
        ...input,
        supplierName: profile?.organizationName ?? user?.displayName ?? 'Registered Industrial Supplier',
      });
      setLiveQuotations((prev) => [created, ...prev]);
      notify(`Quotation submitted for ${input.rfqNumber}.`, 'success');
      return created;
    },
    [profile, user, notify]
  );

  const acceptQuotationAndOrder = useCallback(
    async (quote: QuotationRecord, rfq?: RfqRecord) => {
      await respondToQuotation(quote.id, 'accepted');
      setLiveQuotations((prev) =>
        prev.map((q) => (q.id === quote.id ? { ...q, status: 'accepted' } : q))
      );
      if (rfq && !rfq.isDemo) {
        await updateRfqStatus(rfq.id, 'accepted', false);
        setLiveRfqs((prev) =>
          prev.map((r) => (r.id === rfq.id ? { ...r, status: 'accepted' } : r))
        );
      }
      const expected = new Date(Date.now() + Math.max(24, quote.leadTimeHours) * 3600 * 1000)
        .toISOString()
        .slice(0, 10);
      const order = await createProcurementOrder({
        rfqId: quote.rfqId,
        quotationId: quote.id,
        buyerOrg: profile?.organizationName ?? rfq?.buyerOrg ?? 'Maharashtra Plant',
        supplierUid: quote.supplierUid,
        supplierName: quote.supplierName,
        partId: rfq?.partId ?? 'part-brg-6205-2rs',
        partName: quote.partName,
        partSku: rfq?.partSku ?? 'INDQ-CUSTOM',
        quantity: quote.quantity,
        totalPriceInr: quote.totalPriceInr,
        deliveryDistrict: rfq?.targetDistrict ?? profile?.district ?? 'Pune',
        expectedDeliveryDate: expected,
      });
      setLiveOrders((prev) => [order, ...prev]);
      notify(`Quotation accepted · Created ${order.orderNumber}.`, 'success');
    },
    [profile, notify]
  );

  const rejectQuotation = useCallback(
    async (quoteId: string) => {
      await respondToQuotation(quoteId, 'rejected');
      setLiveQuotations((prev) =>
        prev.map((q) => (q.id === quoteId ? { ...q, status: 'rejected' } : q))
      );
      notify('Quotation rejected.', 'info');
    },
    [notify]
  );

  const advanceOrderStatus = useCallback(
    async (orderId: string, status: 'dispatched' | 'in_transit' | 'delivered') => {
      await updateOrderStatus(orderId, status);
      setLiveOrders((prev) =>
        prev.map((o) =>
          o.id === orderId ? { ...o, status, updatedAt: new Date().toISOString() } : o
        )
      );
      notify(`Order updated to ${status.replace('_', ' ')}.`, 'success');
    },
    [notify]
  );

  const createNewSurplusRequest = useCallback(
    async (input: Parameters<IndiqContextValue['createNewSurplusRequest']>[0]) => {
      const created = await createSurplusRequest({
        ...input,
        holderUid: input.holderUid ?? user?.uid ?? 'demo-holder',
        requesterOrg: profile?.organizationName ?? user?.displayName ?? 'Maharashtra Factory Unit',
        requesterDistrict: profile?.district ?? 'Pune',
      });
      setLiveSurplusRequests((prev) => [created, ...prev]);
      notify(`Sent surplus availability request to ${input.holderFactoryName}.`, 'success');
      return created;
    },
    [profile, user, notify]
  );

  const changeSurplusStatus = useCallback(
    async (
      reqId: string,
      status: 'availability_confirmed' | 'transfer_arranged' | 'declined'
    ) => {
      await updateSurplusRequestStatus(reqId, status);
      setLiveSurplusRequests((prev) =>
        prev.map((r) => (r.id === reqId ? { ...r, status } : r))
      );
      notify(`Surplus request marked ${status.replace('_', ' ')}.`, 'success');
    },
    [notify]
  );

  const verifySupplierLevel = useCallback(
    async (supplierId: string, level: SupplierVerificationLevel, notes: string) => {
      const override = await setSupplierVerification(supplierId, level, notes);
      setVerificationOverrides((prev) => ({ ...prev, [supplierId]: override }));
      notify(`Supplier verification updated to Level ${level}.`, 'success');
    },
    [notify]
  );

  const value: IndiqContextValue = {
    user,
    authReady,
    profile,
    isAdmin,
    activeRole,
    setActiveRole,
    darkMode,
    toggleDarkMode,
    loadingLive,
    catalogParts,
    suppliers,
    inventory,
    rfqs,
    quotations,
    orders,
    surplusRequests,
    savedPartIds,
    auditLogs,
    verificationOverrides,
    comparePartIds,
    toggleComparePart,
    clearCompare,
    toasts,
    notify,
    dismissToast,
    handleGoogleSignIn,
    handleSignOut,
    refreshLiveData,
    saveUserProfile,
    toggleSavePart,
    addInventoryRecord,
    addSessionDemoInventory,
    updateInventoryRecord,
    removeInventoryRecord,
    addCatalogPart,
    createNewRfq,
    changeRfqStatus,
    submitNewQuotation,
    acceptQuotationAndOrder,
    rejectQuotation,
    advanceOrderStatus,
    createNewSurplusRequest,
    changeSurplusStatus,
    verifySupplierLevel,
  };

  return <IndiqContext.Provider value={value}>{children}</IndiqContext.Provider>;
}

export function useIndiq(): IndiqContextValue {
  const ctx = useContext(IndiqContext);
  if (!ctx) throw new Error('useIndiq must be used inside IndiqProvider');
  return ctx;
}
