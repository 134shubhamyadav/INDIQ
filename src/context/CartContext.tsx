import React, { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import { fetchProcurementCart, saveProcurementCart } from '../lib/firestoreService';
import type { CatalogPart, ProcurementCartItem } from '../types/indiq';
import { useIndiq } from './IndiqContext';
import { useDemo } from './DemoContext';

const LOCAL_CART_KEY = 'indiq_b2b_cart_v2';
const LOCAL_SAVED_FOR_LATER_KEY = 'indiq_b2b_cart_saved_v2';

export function mergeCartItems(
  primary: ProcurementCartItem[],
  secondary: ProcurementCartItem[]
): ProcurementCartItem[] {
  const byKey = new Map<string, ProcurementCartItem>();
  for (const item of [...primary, ...secondary]) {
    const key = `${item.partId}::${item.preferredSupplierId ?? ''}`;
    const existing = byKey.get(key);
    if (existing) {
      byKey.set(key, {
        ...existing,
        quantity: Math.min(100000, existing.quantity + item.quantity),
        notes: existing.notes || item.notes,
      });
    } else {
      byKey.set(key, { ...item });
    }
  }
  return Array.from(byKey.values());
}

export function computeCartSummary(items: ProcurementCartItem[]) {
  const totalLines = items.length;
  const totalUnits = items.reduce((sum, i) => sum + Math.max(1, i.quantity), 0);
  const estimatedSubtotalInr = items.reduce(
    (sum, i) => sum + Math.max(1, i.quantity) * Math.max(0, i.referencePriceInr),
    0
  );
  return { totalLines, totalUnits, estimatedSubtotalInr };
}

export interface CartRfqFailure {
  itemId: string;
  partName: string;
  reason: string;
}

export interface CartRfqSubmissionResult {
  submittedCount: number;
  rfqNumbers: string[];
  succeededItemIds: string[];
  failedItems: CartRfqFailure[];
}

export function retainFailedCartItems(
  currentItems: ProcurementCartItem[],
  succeededItemIds: string[]
): ProcurementCartItem[] {
  const succeededSet = new Set(succeededItemIds);
  return currentItems.filter((item) => !succeededSet.has(item.id));
}

interface CartContextValue {
  items: ProcurementCartItem[];
  savedForLater: ProcurementCartItem[];
  isDrawerOpen: boolean;
  openDrawer: () => void;
  closeDrawer: () => void;
  deliveryDistrict: string;
  setDeliveryDistrict: (district: string) => void;
  deliveryIndustrialArea: string;
  setDeliveryIndustrialArea: (area: string) => void;
  totalLines: number;
  totalUnits: number;
  estimatedSubtotalInr: number;
  addPartToCart: (
    part: CatalogPart,
    options?: {
      quantity?: number;
      preferredSupplierId?: string;
      preferredSupplierName?: string;
      notes?: string;
      openAfterAdd?: boolean;
    }
  ) => void;
  updateItemQuantity: (itemId: string, quantity: number) => void;
  updateItemNotes: (itemId: string, notes: string) => void;
  removeItem: (itemId: string) => void;
  moveToSavedForLater: (itemId: string) => void;
  moveSavedToCart: (itemId: string) => void;
  removeSavedItem: (itemId: string) => void;
  clearCart: () => void;
  submittingCartRfq: boolean;
  submitCartAsRfqs: (
    urgency: 'standard' | 'urgent_24h' | 'breakdown_critical'
  ) => Promise<CartRfqSubmissionResult>;
}

const CartContext = createContext<CartContextValue | null>(null);

export function CartProvider({ children }: { children: React.ReactNode }) {
  const { user, profile, createNewRfq, notify } = useIndiq();
  const { isDemoMode, activeDemoAccount } = useDemo();

  const [items, setItems] = useState<ProcurementCartItem[]>(() => {
    try {
      const raw = localStorage.getItem(LOCAL_CART_KEY);
      return raw ? (JSON.parse(raw) as ProcurementCartItem[]) : [];
    } catch {
      return [];
    }
  });

  const [savedForLater, setSavedForLater] = useState<ProcurementCartItem[]>(() => {
    try {
      const raw = localStorage.getItem(LOCAL_SAVED_FOR_LATER_KEY);
      return raw ? (JSON.parse(raw) as ProcurementCartItem[]) : [];
    } catch {
      return [];
    }
  });

  const [isDrawerOpen, setIsDrawerOpen] = useState(false);
  const [deliveryDistrict, setDeliveryDistrict] = useState<string>('Ahilyanagar');
  const [deliveryIndustrialArea, setDeliveryIndustrialArea] = useState<string>('');
  const [submittingCartRfq, setSubmittingCartRfq] = useState(false);

  const syncedUidRef = useRef<string | null>(null);
  const submittingRef = useRef(false);

  // Sync default district from user profile or active demo account
  useEffect(() => {
    if (profile?.district) {
      setDeliveryDistrict(profile.district);
      if (profile.industrialArea) setDeliveryIndustrialArea(profile.industrialArea);
    } else if (activeDemoAccount?.district) {
      setDeliveryDistrict(activeDemoAccount.district);
      setDeliveryIndustrialArea(activeDemoAccount.industrialArea);
    }
  }, [profile?.district, profile?.industrialArea, activeDemoAccount?.district, activeDemoAccount?.industrialArea]);

  // Persist guest/active cart locally
  useEffect(() => {
    try {
      localStorage.setItem(LOCAL_CART_KEY, JSON.stringify(items));
    } catch {
      // ignore storage quota errors
    }
  }, [items]);

  useEffect(() => {
    try {
      localStorage.setItem(LOCAL_SAVED_FOR_LATER_KEY, JSON.stringify(savedForLater));
    } catch {
      // ignore
    }
  }, [savedForLater]);

  // On Firebase sign-in: merge guest localStorage cart with Firestore cloud cart
  useEffect(() => {
    if (!user) {
      syncedUidRef.current = null;
      return;
    }
    if (syncedUidRef.current === user.uid) return;
    syncedUidRef.current = user.uid;

    let cancelled = false;
    (async () => {
      try {
        const remote = await fetchProcurementCart(user.uid);
        if (cancelled) return;
        if (remote) {
          setItems((prev) => {
            const merged = mergeCartItems(remote.items, prev);
            void saveProcurementCart({
              uid: user.uid,
              items: merged,
              deliveryDistrict: remote.deliveryDistrict || deliveryDistrict,
              deliveryIndustrialArea: remote.deliveryIndustrialArea || deliveryIndustrialArea,
            }).catch(() => {});
            return merged;
          });
          if (remote.deliveryDistrict) setDeliveryDistrict(remote.deliveryDistrict);
          if (remote.deliveryIndustrialArea) setDeliveryIndustrialArea(remote.deliveryIndustrialArea);
        } else if (items.length > 0) {
          void saveProcurementCart({
            uid: user.uid,
            items,
            deliveryDistrict,
            deliveryIndustrialArea,
          }).catch(() => {});
        }
      } catch {
        // Non-fatal; localStorage keeps cart intact
      }
    })();

    return () => {
      cancelled = true;
    };
  }, [user]);

  // Push cart updates to Firestore when signed in
  const persistCloud = useCallback(
    (nextItems: ProcurementCartItem[], dist = deliveryDistrict, area = deliveryIndustrialArea) => {
      if (!user) return;
      void saveProcurementCart({
        uid: user.uid,
        items: nextItems,
        deliveryDistrict: dist,
        deliveryIndustrialArea: area,
      }).catch(() => {});
    },
    [user, deliveryDistrict, deliveryIndustrialArea]
  );

  const openDrawer = useCallback(() => setIsDrawerOpen(true), []);
  const closeDrawer = useCallback(() => setIsDrawerOpen(false), []);

  const addPartToCart: CartContextValue['addPartToCart'] = useCallback(
    (part, options) => {
      const qty = Math.max(part.moq || 1, options?.quantity ?? part.moq ?? 1);
      const supplierId = options?.preferredSupplierId;
      const supplierName = options?.preferredSupplierName;
      const itemId = `${part.id}__${supplierId || 'open'}`;

      setItems((prev) => {
        const existing = prev.find((i) => i.id === itemId);
        let next: ProcurementCartItem[];
        if (existing) {
          next = prev.map((i) =>
            i.id === itemId
              ? {
                  ...i,
                  quantity: Math.min(100000, i.quantity + qty),
                  notes: options?.notes ? options.notes : i.notes,
                }
              : i
          );
        } else {
          const newItem: ProcurementCartItem = {
            id: itemId,
            partId: part.id,
            partSku: part.sku,
            partName: part.name,
            manufacturer: part.manufacturer,
            category: part.category,
            unit: part.unit,
            moq: part.moq || 1,
            quantity: qty,
            referencePriceInr: part.referencePriceInr,
            preferredSupplierId: supplierId,
            preferredSupplierName: supplierName,
            notes: options?.notes ?? '',
            addedAt: new Date().toISOString(),
          };
          next = [newItem, ...prev];
        }
        persistCloud(next);
        return next;
      });

      notify(`Added ${qty} × ${part.sku} to Procurement Cart.`, 'success');
      if (options?.openAfterAdd) {
        setIsDrawerOpen(true);
      }
    },
    [notify, persistCloud]
  );

  const updateItemQuantity = useCallback(
    (itemId: string, quantity: number) => {
      const clamped = Math.max(1, Math.min(100000, Math.round(quantity) || 1));
      setItems((prev) => {
        const next = prev.map((i) => (i.id === itemId ? { ...i, quantity: clamped } : i));
        persistCloud(next);
        return next;
      });
    },
    [persistCloud]
  );

  const updateItemNotes = useCallback(
    (itemId: string, notes: string) => {
      setItems((prev) => {
        const next = prev.map((i) => (i.id === itemId ? { ...i, notes: notes.slice(0, 400) } : i));
        persistCloud(next);
        return next;
      });
    },
    [persistCloud]
  );

  const removeItem = useCallback(
    (itemId: string) => {
      setItems((prev) => {
        const next = prev.filter((i) => i.id !== itemId);
        persistCloud(next);
        return next;
      });
    },
    [persistCloud]
  );

  const moveToSavedForLater = useCallback(
    (itemId: string) => {
      setItems((prev) => {
        const target = prev.find((i) => i.id === itemId);
        if (target) {
          setSavedForLater((s) => [target, ...s.filter((x) => x.id !== itemId)]);
        }
        const next = prev.filter((i) => i.id !== itemId);
        persistCloud(next);
        return next;
      });
      notify('Moved line item to Saved for Later.', 'info');
    },
    [notify, persistCloud]
  );

  const moveSavedToCart = useCallback(
    (itemId: string) => {
      setSavedForLater((prev) => {
        const target = prev.find((i) => i.id === itemId);
        if (target) {
          setItems((curr) => {
            const next = mergeCartItems([target], curr);
            persistCloud(next);
            return next;
          });
        }
        return prev.filter((i) => i.id !== itemId);
      });
    },
    [persistCloud]
  );

  const removeSavedItem = useCallback((itemId: string) => {
    setSavedForLater((prev) => prev.filter((i) => i.id !== itemId));
  }, []);

  const clearCart = useCallback(() => {
    setItems([]);
    persistCloud([]);
  }, [persistCloud]);

  const submitCartAsRfqs: CartContextValue['submitCartAsRfqs'] = useCallback(
    async (urgency) => {
      if (items.length === 0 || submittingRef.current) {
        return { submittedCount: 0, rfqNumbers: [], succeededItemIds: [], failedItems: [] };
      }
      if (!user && !isDemoMode) {
        notify('Sign in or activate a Demo Sandbox role to submit multi-line RFQs.', 'warning');
        return { submittedCount: 0, rfqNumbers: [], succeededItemIds: [], failedItems: [] };
      }

      submittingRef.current = true;
      setSubmittingCartRfq(true);
      const rfqNumbers: string[] = [];
      const succeededItemIds: string[] = [];
      const failedItems: CartRfqFailure[] = [];

      const safeDistrict = deliveryDistrict.trim() || 'Ahilyanagar';
      const safeArea = deliveryIndustrialArea.trim() || `${safeDistrict} Industrial Area`;
      const snapshot = [...items];

      try {
        if (user) {
          for (const item of snapshot) {
            try {
              const created = await createNewRfq({
                partId: item.partId,
                partSku: item.partSku,
                partName: item.partName,
                category: item.category,
                quantity: Math.max(1, item.quantity),
                urgency,
                targetDistrict: safeDistrict,
                targetIndustrialArea: safeArea,
                technicalNotes: [
                  item.preferredSupplierName ? `Preferred supplier: ${item.preferredSupplierName}.` : '',
                  item.notes || 'Submitted via INDIQ Procurement Cart.',
                ]
                  .filter(Boolean)
                  .join(' '),
                status: 'submitted',
              });
              rfqNumbers.push(created.rfqNumber);
              succeededItemIds.push(item.id);
            } catch (err) {
              failedItems.push({
                itemId: item.id,
                partName: item.partName,
                reason: err instanceof Error ? err.message : 'Submission failed — retry this line.',
              });
            }
          }
        } else {
          // Isolated Demo Sandbox multi-line RFQ simulation (does not touch production Firestore)
          const year = new Date().getFullYear();
          snapshot.forEach((item, idx) => {
            rfqNumbers.push(`RFQ-DEMO-${year}-${String(Date.now() + idx).slice(-4)}`);
            succeededItemIds.push(item.id);
          });
          notify(
            `Demo Sandbox: Submitted ${rfqNumbers.length} multi-line RFQ(s) for ${activeDemoAccount?.organizationName ?? 'Demo Org'} (${rfqNumbers.join(', ')}).`,
            'success'
          );
        }

        // Remove ONLY lines that actually succeeded; keep failed lines in cart for one-click retry
        if (succeededItemIds.length > 0) {
          setItems((prev) => {
            const remaining = retainFailedCartItems(prev, succeededItemIds);
            persistCloud(remaining);
            return remaining;
          });
        }

        if (failedItems.length > 0 && succeededItemIds.length > 0) {
          notify(
            `${succeededItemIds.length} RFQ(s) submitted; ${failedItems.length} line(s) failed and remain in cart for retry.`,
            'warning'
          );
        } else if (failedItems.length > 0) {
          notify(
            `Could not submit ${failedItems.length} cart line(s). Review error details and retry.`,
            'error'
          );
        }

        return {
          submittedCount: rfqNumbers.length,
          rfqNumbers,
          succeededItemIds,
          failedItems,
        };
      } finally {
        submittingRef.current = false;
        setSubmittingCartRfq(false);
      }
    },
    [
      items,
      user,
      isDemoMode,
      notify,
      createNewRfq,
      deliveryDistrict,
      deliveryIndustrialArea,
      activeDemoAccount?.organizationName,
      persistCloud,
    ]
  );

  const summary = useMemo(() => computeCartSummary(items), [items]);

  return (
    <CartContext.Provider
      value={{
        items,
        savedForLater,
        isDrawerOpen,
        openDrawer,
        closeDrawer,
        deliveryDistrict,
        setDeliveryDistrict,
        deliveryIndustrialArea,
        setDeliveryIndustrialArea,
        ...summary,
        addPartToCart,
        updateItemQuantity,
        updateItemNotes,
        removeItem,
        moveToSavedForLater,
        moveSavedToCart,
        removeSavedItem,
        clearCart,
        submittingCartRfq,
        submitCartAsRfqs,
      }}
    >
      {children}
    </CartContext.Provider>
  );
}

export function useCart(): CartContextValue {
  const ctx = useContext(CartContext);
  if (!ctx) throw new Error('useCart must be used inside CartProvider');
  return ctx;
}
