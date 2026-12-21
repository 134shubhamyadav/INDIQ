import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  limit,
  query,
  runTransaction,
  serverTimestamp,
  setDoc,
  Timestamp,
  updateDoc,
  where,
} from 'firebase/firestore';
import type {
  AppNotification,
  AuditLogEntry,
  CatalogPart,
  InventoryRecord,
  InventoryStatus,
  PartCategory,
  ProcurementCartItem,
  ProcurementOrder,
  QuotationRecord,
  RfqRecord,
  RfqStatus,
  SupplierAvailabilityConfirmation,
  SupplierVerificationLevel,
  SupplierVerificationOverride,
  SurplusRequestRecord,
  UserProfile,
  UserRole,
} from '../types/indiq';
import { auth, BOOTSTRAPPED_ADMIN_EMAIL, db, handleFirestoreError, OperationType } from './firebase';

function makeSafeId(prefix: string): string {
  const rand = Math.random().toString(36).slice(2, 10);
  return `${prefix}-${Date.now()}-${rand}`.replace(/[^a-zA-Z0-9_-]/g, '');
}

function clampStr(val: string | undefined, maxLen: number): string {
  return (val ?? '').trim().slice(0, maxLen);
}

function safeFiniteNumber(val: unknown, min: number, max: number, fallback: number): number {
  const num = Number(val);
  if (!Number.isFinite(num)) return fallback;
  return Math.max(min, Math.min(max, num));
}

function toIso(val: unknown): string {
  if (val instanceof Timestamp) return val.toDate().toISOString();
  if (typeof val === 'string') return val;
  return new Date().toISOString();
}

export function isUserAdmin(email?: string | null, role?: UserRole): boolean {
  return email?.toLowerCase() === BOOTSTRAPPED_ADMIN_EMAIL.toLowerCase() || role === 'admin';
}

// ==================== USER PROFILE ====================

export async function getUserProfile(uid: string): Promise<UserProfile | null> {
  const path = `users/${uid}`;
  try {
    const snap = await getDoc(doc(db, 'users', uid));
    if (!snap.exists()) return null;
    const d = snap.data();
    return {
      uid: d.uid,
      email: d.email,
      displayName: d.displayName,
      role: d.role as UserRole,
      organizationName: d.organizationName,
      district: d.district,
      industrialArea: d.industrialArea ?? '',
      phone: d.phone ?? '',
      createdAt: toIso(d.createdAt),
      updatedAt: toIso(d.updatedAt),
    };
  } catch (err) {
    handleFirestoreError(err, OperationType.GET, path);
  }
}

export async function upsertUserProfile(input: {
  uid: string;
  email: string;
  displayName: string;
  role: UserRole;
  organizationName: string;
  district: string;
  industrialArea: string;
  phone: string;
}): Promise<UserProfile> {
  const path = `users/${input.uid}`;
  const isBootAdmin = input.email.toLowerCase() === BOOTSTRAPPED_ADMIN_EMAIL.toLowerCase();
  const safeRole: UserRole =
    input.role === 'admin' && !isBootAdmin ? 'buyer' : input.role;

  try {
    const ref = doc(db, 'users', input.uid);
    const existing = await getDoc(ref);
    if (!existing.exists()) {
      await setDoc(ref, {
        uid: input.uid,
        email: clampStr(input.email, 200),
        displayName: clampStr(input.displayName || 'INDIQ Member', 120),
        role: safeRole,
        organizationName: clampStr(input.organizationName || 'Maharashtra Manufacturing Unit', 160),
        district: clampStr(input.district || 'Pune', 80),
        industrialArea: clampStr(input.industrialArea, 140),
        phone: clampStr(input.phone, 40),
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    } else {
      await updateDoc(ref, {
        displayName: clampStr(input.displayName || 'INDIQ Member', 120),
        role: safeRole,
        organizationName: clampStr(input.organizationName || 'Maharashtra Manufacturing Unit', 160),
        district: clampStr(input.district || 'Pune', 80),
        industrialArea: clampStr(input.industrialArea, 140),
        phone: clampStr(input.phone, 40),
        updatedAt: serverTimestamp(),
      });
    }
    const now = new Date().toISOString();
    return { ...input, role: safeRole, createdAt: now, updatedAt: now };
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, path);
  }
}

// ==================== AUDIT LOGS ====================

export async function appendAuditLog(entry: {
  action: string;
  entityType: string;
  entityId: string;
  summary: string;
}): Promise<void> {
  const user = auth.currentUser;
  if (!user) return;
  const id = makeSafeId('aud');
  const path = `auditLogs/${id}`;
  try {
    await setDoc(doc(db, 'auditLogs', id), {
      actorUid: user.uid,
      actorEmail: clampStr(user.email ?? 'unknown@indiq.local', 200),
      action: clampStr(entry.action, 80),
      entityType: clampStr(entry.entityType, 60),
      entityId: clampStr(entry.entityId, 128),
      summary: clampStr(entry.summary, 500),
      createdAt: serverTimestamp(),
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.CREATE, path);
  }
}

export async function fetchAuditLogs(uid: string, admin: boolean): Promise<AuditLogEntry[]> {
  const path = 'auditLogs';
  try {
    const q = admin
      ? query(collection(db, 'auditLogs'), limit(50))
      : query(collection(db, 'auditLogs'), where('actorUid', '==', uid), limit(30));
    const snap = await getDocs(q);
    return snap.docs
      .map((d) => {
        const data = d.data();
        return {
          id: d.id,
          actorUid: data.actorUid,
          actorEmail: data.actorEmail,
          action: data.action,
          entityType: data.entityType,
          entityId: data.entityId,
          summary: data.summary,
          createdAt: toIso(data.createdAt),
          isDemo: false,
        };
      })
      .sort((a, b) => b.createdAt.localeCompare(a.createdAt));
  } catch (err) {
    handleFirestoreError(err, OperationType.LIST, path);
  }
}

// ==================== INVENTORY & SURPLUS ====================

export async function fetchLiveInventory(uid: string): Promise<InventoryRecord[]> {
  const path = 'inventoryItems';
  try {
    const sharedSnap = await getDocs(
      query(collection(db, 'inventoryItems'), where('isShared', '==', true), limit(50))
    );
    const ownSnap = await getDocs(
      query(collection(db, 'inventoryItems'), where('ownerUid', '==', uid), limit(50))
    );
    const map = new Map<string, InventoryRecord>();
    for (const snap of [sharedSnap, ownSnap]) {
      for (const d of snap.docs) {
        const data = d.data();
        map.set(d.id, {
          id: d.id,
          ownerUid: data.ownerUid,
          supplierId: data.supplierId,
          supplierName: data.supplierName,
          supplierType: data.supplierType,
          partId: data.partId,
          partSku: data.partSku,
          partName: data.partName,
          category: data.category as PartCategory,
          quantity: Number(data.quantity),
          unitPriceInr: Number(data.unitPriceInr),
          moq: Number(data.moq),
          leadTimeHours: Number(data.leadTimeHours),
          status: data.status as InventoryStatus,
          isSurplus: Boolean(data.isSurplus),
          surplusCondition: data.surplusCondition || undefined,
          district: data.district,
          industrialAreaName: data.industrialAreaName,
          lastConfirmedAt: data.lastConfirmedAt,
          provenance: 'supplier_submitted',
          isDemo: false,
        });
      }
    }
    return Array.from(map.values());
  } catch (err) {
    handleFirestoreError(err, OperationType.LIST, path);
  }
}

export async function createInventoryItem(input: {
  supplierId: string;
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
}): Promise<InventoryRecord> {
  const user = auth.currentUser;
  if (!user) throw new Error('Sign in required to save inventory.');
  const id = makeSafeId('inv');
  const path = `inventoryItems/${id}`;
  const confirmedAt = new Date().toISOString();

  try {
    await setDoc(doc(db, 'inventoryItems', id), {
      ownerUid: user.uid,
      supplierId: clampStr(input.supplierId || user.uid, 128).replace(/[^a-zA-Z0-9_-]/g, ''),
      supplierName: clampStr(input.supplierName, 160),
      supplierType: input.supplierType,
      partId: clampStr(input.partId, 128),
      partSku: clampStr(input.partSku, 80),
      partName: clampStr(input.partName, 200),
      category: clampStr(input.category, 60),
      quantity: safeFiniteNumber(input.quantity, 0, 1000000, 0),
      unitPriceInr: safeFiniteNumber(input.unitPriceInr, 0, 100000000, 0),
      moq: safeFiniteNumber(input.moq, 1, 100000, 1),
      leadTimeHours: safeFiniteNumber(input.leadTimeHours, 0, 8760, 24),
      status: input.status,
      isSurplus: Boolean(input.isSurplus),
      isShared: Boolean(input.isShared),
      surplusCondition: clampStr(input.surplusCondition ?? '', 40),
      district: clampStr(input.district, 80),
      industrialAreaName: clampStr(input.industrialAreaName, 140),
      lastConfirmedAt: confirmedAt,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });

    await appendAuditLog({
      action: input.isSurplus ? 'PUBLISH_SURPLUS' : 'ADD_INVENTORY',
      entityType: 'inventory',
      entityId: id,
      summary: `${input.supplierName} listed ${input.quantity} × ${input.partSku} at ₹${input.unitPriceInr}.`,
    });

    return {
      ...input,
      id,
      ownerUid: user.uid,
      surplusCondition: (input.surplusCondition || undefined) as InventoryRecord['surplusCondition'],
      lastConfirmedAt: confirmedAt,
      provenance: 'supplier_submitted',
      isDemo: false,
    };
  } catch (err) {
    handleFirestoreError(err, OperationType.CREATE, path);
  }
}

export async function updateInventoryStock(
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
): Promise<void> {
  const path = `inventoryItems/${itemId}`;
  try {
    await updateDoc(doc(db, 'inventoryItems', itemId), {
      quantity: safeFiniteNumber(updates.quantity, 0, 1000000, 0),
      unitPriceInr: safeFiniteNumber(updates.unitPriceInr, 0, 100000000, 0),
      moq: safeFiniteNumber(updates.moq, 1, 100000, 1),
      leadTimeHours: safeFiniteNumber(updates.leadTimeHours, 0, 8760, 24),
      status: updates.status,
      isSurplus: Boolean(updates.isSurplus),
      isShared: Boolean(updates.isShared),
      lastConfirmedAt: new Date().toISOString(),
      updatedAt: serverTimestamp(),
    });
    await appendAuditLog({
      action: 'UPDATE_INVENTORY',
      entityType: 'inventory',
      entityId: itemId,
      summary: `Confirmed stock qty=${updates.quantity}, status=${updates.status}, unit price=₹${updates.unitPriceInr}.`,
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, path);
  }
}

export async function deleteInventoryItem(itemId: string): Promise<void> {
  const path = `inventoryItems/${itemId}`;
  try {
    await deleteDoc(doc(db, 'inventoryItems', itemId));
  } catch (err) {
    handleFirestoreError(err, OperationType.DELETE, path);
  }
}

// ==================== RFQS ====================

export async function fetchLiveRfqs(uid: string): Promise<RfqRecord[]> {
  const path = 'rfqs';
  try {
    const ownSnap = await getDocs(query(collection(db, 'rfqs'), where('buyerUid', '==', uid), limit(50)));
    const openSnap = await getDocs(
      query(collection(db, 'rfqs'), where('isOpenMarketplace', '==', true), limit(50))
    );
    const map = new Map<string, RfqRecord>();
    for (const snap of [ownSnap, openSnap]) {
      for (const d of snap.docs) {
        const data = d.data();
        map.set(d.id, {
          id: d.id,
          rfqNumber: data.rfqNumber,
          buyerUid: data.buyerUid,
          buyerName: data.buyerName,
          buyerOrg: data.buyerOrg,
          partId: data.partId,
          partSku: data.partSku,
          partName: data.partName,
          category: data.category as PartCategory,
          quantity: Number(data.quantity),
          urgency: data.urgency,
          targetDistrict: data.targetDistrict,
          targetIndustrialArea: data.targetIndustrialArea,
          targetSupplierIds: [],
          technicalNotes: data.technicalNotes ?? '',
          status: data.status as RfqStatus,
          createdAt: toIso(data.createdAt),
          updatedAt: toIso(data.updatedAt),
          isDemo: false,
        });
      }
    }
    return Array.from(map.values()).sort((a, b) => b.createdAt.localeCompare(a.createdAt));
  } catch (err) {
    handleFirestoreError(err, OperationType.LIST, path);
  }
}

export async function createRfq(input: {
  buyerName: string;
  buyerOrg: string;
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
}): Promise<RfqRecord> {
  const user = auth.currentUser;
  if (!user) throw new Error('Sign in required to create an RFQ.');
  const id = makeSafeId('rfq');
  const rfqNumber = `RFQ-MH-${new Date().getFullYear()}-${String(Date.now()).slice(-4)}`;
  const path = `rfqs/${id}`;
  try {
    await setDoc(doc(db, 'rfqs', id), {
      rfqNumber,
      buyerUid: user.uid,
      buyerName: clampStr(input.buyerName, 120),
      buyerOrg: clampStr(input.buyerOrg, 160),
      partId: clampStr(input.partId, 128),
      partSku: clampStr(input.partSku, 80),
      partName: clampStr(input.partName, 200),
      category: clampStr(input.category, 60),
      quantity: Math.max(1, Math.min(100000, Number(input.quantity))),
      urgency: input.urgency,
      targetDistrict: clampStr(input.targetDistrict, 80),
      targetIndustrialArea: clampStr(input.targetIndustrialArea, 140),
      technicalNotes: clampStr(input.technicalNotes, 1200),
      status: input.status,
      isOpenMarketplace: input.status === 'submitted',
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    await appendAuditLog({
      action: 'CREATE_RFQ',
      entityType: 'rfq',
      entityId: id,
      summary: `Created ${rfqNumber} (${input.status}) for ${input.quantity} × ${input.partSku} in ${input.targetDistrict}.`,
    });
    const now = new Date().toISOString();
    return {
      ...input,
      id,
      rfqNumber,
      buyerUid: user.uid,
      targetSupplierIds: [],
      createdAt: now,
      updatedAt: now,
      isDemo: false,
    };
  } catch (err) {
    handleFirestoreError(err, OperationType.CREATE, path);
  }
}

export async function updateRfqStatus(rfqId: string, status: RfqStatus, openMarketplace?: boolean): Promise<void> {
  const path = `rfqs/${rfqId}`;
  try {
    const payload: Record<string, unknown> = { status, updatedAt: serverTimestamp() };
    if (openMarketplace !== undefined) payload.isOpenMarketplace = openMarketplace;
    await updateDoc(doc(db, 'rfqs', rfqId), payload);
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, path);
  }
}

// ==================== QUOTATIONS ====================

export async function fetchLiveQuotations(uid: string): Promise<QuotationRecord[]> {
  const path = 'quotations';
  try {
    const asBuyer = await getDocs(query(collection(db, 'quotations'), where('buyerUid', '==', uid), limit(50)));
    const asSupplier = await getDocs(query(collection(db, 'quotations'), where('supplierUid', '==', uid), limit(50)));
    const map = new Map<string, QuotationRecord>();
    for (const snap of [asBuyer, asSupplier]) {
      for (const d of snap.docs) {
        const data = d.data();
        map.set(d.id, {
          id: d.id,
          rfqId: data.rfqId,
          rfqNumber: data.rfqNumber,
          partName: data.partName,
          buyerUid: data.buyerUid,
          supplierUid: data.supplierUid,
          supplierId: data.supplierId,
          supplierName: data.supplierName,
          unitPriceInr: Number(data.unitPriceInr),
          quantity: Number(data.quantity),
          totalPriceInr: Number(data.totalPriceInr),
          leadTimeHours: Number(data.leadTimeHours),
          availabilityStatus: data.availabilityStatus as InventoryStatus,
          partId: data.partId ?? undefined,
          partSku: data.partSku ?? undefined,
          confirmedQuantity:
            data.confirmedQuantity !== undefined ? Number(data.confirmedQuantity) : Number(data.quantity),
          availabilityConfirmation: data.availabilityConfirmation ?? undefined,
          availabilityConfirmedAt: data.availabilityConfirmedAt ? toIso(data.availabilityConfirmedAt) : undefined,
          validUntil: data.validUntil,
          notes: data.notes ?? '',
          status: data.status,
          createdAt: toIso(data.createdAt),
          updatedAt: toIso(data.updatedAt),
          isDemo: false,
        });
      }
    }
    return Array.from(map.values()).sort((a, b) => b.createdAt.localeCompare(a.createdAt));
  } catch (err) {
    handleFirestoreError(err, OperationType.LIST, path);
  }
}

export async function submitQuotation(input: {
  rfqId: string;
  rfqNumber: string;
  partId?: string;
  partSku?: string;
  partName: string;
  buyerUid: string;
  supplierName: string;
  unitPriceInr: number;
  quantity: number;
  confirmedQuantity?: number;
  leadTimeHours: number;
  availabilityStatus: InventoryStatus;
  availabilityConfirmation?: SupplierAvailabilityConfirmation;
  availabilityConfirmedAt?: string;
  validUntil: string;
  notes: string;
}): Promise<QuotationRecord> {
  const user = auth.currentUser;
  if (!user) throw new Error('Sign in required to submit quotation.');
  const id = makeSafeId('qt');
  const safeUnitPrice = safeFiniteNumber(input.unitPriceInr, 0, 100000000, 0);
  const safeQuantity = safeFiniteNumber(input.quantity, 1, 100000, 1);
  const safeConfirmedQty =
    input.confirmedQuantity !== undefined
      ? safeFiniteNumber(input.confirmedQuantity, 0, 100000, safeQuantity)
      : safeQuantity;
  const effectiveBillableQty =
    input.availabilityConfirmation === 'unavailable' ? 0 : Math.max(1, safeConfirmedQty);
  const totalPriceInr = safeFiniteNumber(
    Math.round(safeUnitPrice * effectiveBillableQty),
    0,
    1000000000,
    0
  );
  const confirmedAtIso = input.availabilityConfirmedAt || new Date().toISOString();
  const path = `quotations/${id}`;
  try {
    await setDoc(doc(db, 'quotations', id), {
      rfqId: clampStr(input.rfqId, 128),
      rfqNumber: clampStr(input.rfqNumber, 40),
      ...(input.partId ? { partId: clampStr(input.partId, 128) } : {}),
      ...(input.partSku ? { partSku: clampStr(input.partSku, 80) } : {}),
      partName: clampStr(input.partName, 200),
      buyerUid: clampStr(input.buyerUid, 128),
      supplierUid: user.uid,
      supplierId: user.uid,
      supplierName: clampStr(input.supplierName, 160),
      unitPriceInr: safeUnitPrice,
      quantity: safeQuantity,
      confirmedQuantity: safeConfirmedQty,
      totalPriceInr,
      leadTimeHours: safeFiniteNumber(input.leadTimeHours, 0, 8760, 24),
      availabilityStatus: input.availabilityStatus,
      ...(input.availabilityConfirmation
        ? { availabilityConfirmation: input.availabilityConfirmation }
        : {}),
      availabilityConfirmedAt: confirmedAtIso,
      validUntil: clampStr(input.validUntil, 40),
      notes: clampStr(input.notes, 1000),
      status: 'submitted',
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    // Mark parent RFQ as quoted if it's an active Firestore RFQ
    if (!input.rfqId.startsWith('rfq-demo-')) {
      try {
        await updateDoc(doc(db, 'rfqs', input.rfqId), {
          status: 'quoted',
          updatedAt: serverTimestamp(),
        });
      } catch {
        // Ignore if RFQ already accepted/fulfilled
      }
    }
    await appendAuditLog({
      action: 'SUBMIT_QUOTATION',
      entityType: 'quotation',
      entityId: id,
      summary: `Quoted ₹${totalPriceInr} (${input.leadTimeHours}h lead · ${input.availabilityConfirmation ?? input.availabilityStatus}) on ${input.rfqNumber}.`,
    });
    const now = new Date().toISOString();
    return {
      ...input,
      id,
      supplierUid: user.uid,
      supplierId: user.uid,
      confirmedQuantity: safeConfirmedQty,
      availabilityConfirmedAt: confirmedAtIso,
      totalPriceInr,
      status: 'submitted',
      createdAt: now,
      updatedAt: now,
      isDemo: false,
    };
  } catch (err) {
    handleFirestoreError(err, OperationType.CREATE, path);
  }
}

export async function respondToQuotation(
  quoteId: string,
  status: 'accepted' | 'rejected'
): Promise<void> {
  const path = `quotations/${quoteId}`;
  try {
    await updateDoc(doc(db, 'quotations', quoteId), {
      status,
      updatedAt: serverTimestamp(),
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, path);
  }
}

export async function acceptQuotationAndCreateOrderTransaction(input: {
  quote: QuotationRecord;
  rfq?: RfqRecord;
  buyerOrg: string;
  deliveryDistrict: string;
  expectedDeliveryDate: string;
}): Promise<ProcurementOrder> {
  const user = auth.currentUser;
  if (!user) throw new Error('Sign in required to accept quotation and create order.');
  if (input.quote.buyerUid !== user.uid) {
    throw new Error('Only the RFQ buyer can accept this quotation.');
  }
  if (input.quote.availabilityConfirmation === 'unavailable' || input.quote.availabilityStatus === 'out_of_stock') {
    throw new Error('Cannot convert an unavailable quotation into a purchase order.');
  }
  const parsedExpiry = Date.parse(input.quote.validUntil);
  if (!Number.isNaN(parsedExpiry) && parsedExpiry <= Date.now()) {
    throw new Error('Quotation has expired and cannot be accepted. Request a refreshed quote.');
  }

  const orderId = makeSafeId('ord');
  const orderNumber = `PO-INDQ-${new Date().getFullYear()}-${String(Date.now()).slice(-4)}`;
  const quoteRef = doc(db, 'quotations', input.quote.id);
  const orderRef = doc(db, 'orders', orderId);
  const hasLiveRfq = Boolean(input.rfq && !input.rfq.isDemo && !input.quote.rfqId.startsWith('rfq-demo-'));
  const rfqRef = hasLiveRfq ? doc(db, 'rfqs', input.quote.rfqId) : null;

  const resolvedPartId = clampStr(input.rfq?.partId ?? input.quote.partId ?? 'custom-part', 128);
  const resolvedPartSku = clampStr(input.rfq?.partSku ?? input.quote.partSku ?? 'INDQ-CUSTOM', 80);
  const resolvedQty = safeFiniteNumber(
    input.quote.confirmedQuantity && input.quote.confirmedQuantity > 0
      ? input.quote.confirmedQuantity
      : input.quote.quantity,
    1,
    100000,
    1
  );
  const resolvedTotal = safeFiniteNumber(input.quote.totalPriceInr, 0, 1000000000, 0);

  try {
    await runTransaction(db, async (tx) => {
      const qSnap = await tx.get(quoteRef);
      if (!qSnap.exists()) {
        throw new Error('Quotation no longer exists.');
      }
      const qData = qSnap.data();
      if (qData.buyerUid !== user.uid) {
        throw new Error('Not authorized to accept this quotation.');
      }
      if (qData.status !== 'submitted') {
        throw new Error(`Quotation is already ${String(qData.status)} — cannot accept twice.`);
      }
      const txExpiry = typeof qData.validUntil === 'string' ? Date.parse(qData.validUntil) : NaN;
      if (!Number.isNaN(txExpiry) && txExpiry <= Date.now()) {
        throw new Error('Quotation has expired — cannot accept.');
      }

      if (rfqRef) {
        const rSnap = await tx.get(rfqRef);
        if (rSnap.exists() && rSnap.data().buyerUid === user.uid) {
          tx.update(rfqRef, {
            status: 'accepted',
            updatedAt: serverTimestamp(),
          });
        }
      }

      tx.update(quoteRef, {
        status: 'accepted',
        updatedAt: serverTimestamp(),
      });

      tx.set(orderRef, {
        orderNumber,
        rfqId: clampStr(input.quote.rfqId, 128),
        quotationId: clampStr(input.quote.id, 128),
        buyerUid: user.uid,
        buyerOrg: clampStr(input.buyerOrg, 160),
        supplierUid: clampStr(input.quote.supplierUid, 128),
        supplierName: clampStr(input.quote.supplierName, 160),
        partId: resolvedPartId,
        partName: clampStr(input.quote.partName, 200),
        partSku: resolvedPartSku,
        quantity: resolvedQty,
        totalPriceInr: resolvedTotal,
        deliveryDistrict: clampStr(input.deliveryDistrict, 80),
        status: 'confirmed',
        expectedDeliveryDate: clampStr(input.expectedDeliveryDate, 40),
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    });

    await appendAuditLog({
      action: 'ACCEPT_QUOTE_CREATE_ORDER',
      entityType: 'order',
      entityId: orderId,
      summary: `Accepted quotation ${input.quote.id} and atomically created ${orderNumber} (${resolvedQty} × ${resolvedPartSku}, ₹${resolvedTotal}).`,
    });

    const now = new Date().toISOString();
    return {
      id: orderId,
      orderNumber,
      rfqId: input.quote.rfqId,
      quotationId: input.quote.id,
      buyerUid: user.uid,
      buyerOrg: input.buyerOrg,
      supplierUid: input.quote.supplierUid,
      supplierName: input.quote.supplierName,
      partId: resolvedPartId,
      partName: input.quote.partName,
      partSku: resolvedPartSku,
      quantity: resolvedQty,
      totalPriceInr: resolvedTotal,
      deliveryDistrict: input.deliveryDistrict,
      status: 'confirmed',
      expectedDeliveryDate: input.expectedDeliveryDate,
      createdAt: now,
      updatedAt: now,
      isDemo: false,
    };
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, `orders/${orderId}`);
  }
}

// ==================== PROCUREMENT ORDERS ====================

export async function fetchLiveOrders(uid: string): Promise<ProcurementOrder[]> {
  const path = 'orders';
  try {
    const asBuyer = await getDocs(query(collection(db, 'orders'), where('buyerUid', '==', uid), limit(50)));
    const asSupplier = await getDocs(query(collection(db, 'orders'), where('supplierUid', '==', uid), limit(50)));
    const map = new Map<string, ProcurementOrder>();
    for (const snap of [asBuyer, asSupplier]) {
      for (const d of snap.docs) {
        const data = d.data();
        map.set(d.id, {
          id: d.id,
          orderNumber: data.orderNumber,
          rfqId: data.rfqId,
          quotationId: data.quotationId,
          buyerUid: data.buyerUid,
          buyerOrg: data.buyerOrg,
          supplierUid: data.supplierUid,
          supplierName: data.supplierName,
          partId: data.partId,
          partName: data.partName,
          partSku: data.partSku,
          quantity: Number(data.quantity),
          totalPriceInr: Number(data.totalPriceInr),
          deliveryDistrict: data.deliveryDistrict,
          status: data.status,
          expectedDeliveryDate: data.expectedDeliveryDate,
          createdAt: toIso(data.createdAt),
          updatedAt: toIso(data.updatedAt),
          isDemo: false,
        });
      }
    }
    return Array.from(map.values()).sort((a, b) => b.createdAt.localeCompare(a.createdAt));
  } catch (err) {
    handleFirestoreError(err, OperationType.LIST, path);
  }
}

export async function createProcurementOrder(input: {
  rfqId: string;
  quotationId: string;
  buyerOrg: string;
  supplierUid: string;
  supplierName: string;
  partId: string;
  partName: string;
  partSku: string;
  quantity: number;
  totalPriceInr: number;
  deliveryDistrict: string;
  expectedDeliveryDate: string;
}): Promise<ProcurementOrder> {
  const user = auth.currentUser;
  if (!user) throw new Error('Sign in required to place procurement order.');
  const id = makeSafeId('ord');
  const orderNumber = `PO-INDQ-${new Date().getFullYear()}-${String(Date.now()).slice(-4)}`;
  const path = `orders/${id}`;
  try {
    await setDoc(doc(db, 'orders', id), {
      orderNumber,
      rfqId: clampStr(input.rfqId, 128),
      quotationId: clampStr(input.quotationId, 128),
      buyerUid: user.uid,
      buyerOrg: clampStr(input.buyerOrg, 160),
      supplierUid: clampStr(input.supplierUid, 128),
      supplierName: clampStr(input.supplierName, 160),
      partId: clampStr(input.partId, 128),
      partName: clampStr(input.partName, 200),
      partSku: clampStr(input.partSku, 80),
      quantity: safeFiniteNumber(input.quantity, 1, 100000, 1),
      totalPriceInr: safeFiniteNumber(input.totalPriceInr, 0, 1000000000, 0),
      deliveryDistrict: clampStr(input.deliveryDistrict, 80),
      status: 'confirmed',
      expectedDeliveryDate: clampStr(input.expectedDeliveryDate, 40),
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    await appendAuditLog({
      action: 'CREATE_ORDER',
      entityType: 'order',
      entityId: id,
      summary: `Confirmed ${orderNumber} for ${input.quantity} × ${input.partSku} (₹${input.totalPriceInr}).`,
    });
    const now = new Date().toISOString();
    return {
      ...input,
      id,
      orderNumber,
      buyerUid: user.uid,
      status: 'confirmed',
      createdAt: now,
      updatedAt: now,
      isDemo: false,
    };
  } catch (err) {
    handleFirestoreError(err, OperationType.CREATE, path);
  }
}

export async function updateOrderStatus(
  orderId: string,
  status: 'dispatched' | 'in_transit' | 'delivered'
): Promise<void> {
  const path = `orders/${orderId}`;
  try {
    await updateDoc(doc(db, 'orders', orderId), {
      status,
      updatedAt: serverTimestamp(),
    });
    await appendAuditLog({
      action: 'UPDATE_ORDER_STATUS',
      entityType: 'order',
      entityId: orderId,
      summary: `Updated procurement order ${orderId} to ${status}.`,
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, path);
  }
}

// ==================== SAVED PARTS ====================

export async function fetchSavedPartIds(uid: string): Promise<string[]> {
  const path = 'savedParts';
  try {
    const snap = await getDocs(query(collection(db, 'savedParts'), where('ownerUid', '==', uid), limit(100)));
    return snap.docs.map((d) => String(d.data().partId));
  } catch (err) {
    handleFirestoreError(err, OperationType.LIST, path);
  }
}

export async function toggleSavedPart(part: CatalogPart, currentlySaved: boolean): Promise<boolean> {
  const user = auth.currentUser;
  if (!user) throw new Error('Sign in required to save spare parts.');
  const docId = `${user.uid}_${part.id}`.replace(/[^a-zA-Z0-9_-]/g, '').slice(0, 128);
  const path = `savedParts/${docId}`;
  try {
    if (currentlySaved) {
      await deleteDoc(doc(db, 'savedParts', docId));
      return false;
    }
    await setDoc(doc(db, 'savedParts', docId), {
      ownerUid: user.uid,
      partId: part.id,
      partSku: clampStr(part.sku, 80),
      partName: clampStr(part.name, 200),
      createdAt: serverTimestamp(),
    });
    return true;
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, path);
  }
}

// ==================== SURPLUS REQUESTS (FACTORY-TO-FACTORY) ====================

export async function fetchLiveSurplusRequests(uid: string): Promise<SurplusRequestRecord[]> {
  const path = 'surplusRequests';
  try {
    const asReq = await getDocs(
      query(collection(db, 'surplusRequests'), where('requesterUid', '==', uid), limit(50))
    );
    const asHolder = await getDocs(
      query(collection(db, 'surplusRequests'), where('holderUid', '==', uid), limit(50))
    );
    const map = new Map<string, SurplusRequestRecord>();
    for (const snap of [asReq, asHolder]) {
      for (const d of snap.docs) {
        const data = d.data();
        map.set(d.id, {
          id: d.id,
          inventoryId: data.inventoryId,
          partId: data.partId,
          partName: data.partName,
          partSku: data.partSku,
          requesterUid: data.requesterUid,
          requesterOrg: data.requesterOrg,
          requesterDistrict: data.requesterDistrict,
          holderSupplierId: data.holderSupplierId,
          holderFactoryName: data.holderFactoryName,
          requestedQty: Number(data.requestedQty),
          urgency: data.urgency,
          notes: data.notes ?? '',
          status: data.status,
          createdAt: toIso(data.createdAt),
          updatedAt: toIso(data.updatedAt),
          isDemo: false,
        });
      }
    }
    return Array.from(map.values()).sort((a, b) => b.createdAt.localeCompare(a.createdAt));
  } catch (err) {
    handleFirestoreError(err, OperationType.LIST, path);
  }
}

export async function createSurplusRequest(input: {
  inventoryId: string;
  partId: string;
  partName: string;
  partSku: string;
  requesterOrg: string;
  requesterDistrict: string;
  holderSupplierId: string;
  holderFactoryName: string;
  holderUid: string;
  requestedQty: number;
  urgency: 'urgent_24h' | 'breakdown_critical' | 'planned';
  notes: string;
}): Promise<SurplusRequestRecord> {
  const user = auth.currentUser;
  if (!user) throw new Error('Sign in required to send a factory surplus request.');
  const id = makeSafeId('srq');
  const path = `surplusRequests/${id}`;
  try {
    await setDoc(doc(db, 'surplusRequests', id), {
      inventoryId: clampStr(input.inventoryId, 128),
      partId: clampStr(input.partId, 128),
      partName: clampStr(input.partName, 200),
      partSku: clampStr(input.partSku, 80),
      requesterUid: user.uid,
      requesterOrg: clampStr(input.requesterOrg, 160),
      requesterDistrict: clampStr(input.requesterDistrict, 80),
      holderSupplierId: clampStr(input.holderSupplierId, 128),
      holderFactoryName: clampStr(input.holderFactoryName, 160),
      holderUid: clampStr(input.holderUid || user.uid, 128),
      requestedQty: Math.max(1, Math.min(10000, Number(input.requestedQty))),
      urgency: input.urgency,
      notes: clampStr(input.notes, 1000),
      status: 'requested',
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    await appendAuditLog({
      action: 'SURPLUS_REQUEST',
      entityType: 'surplus_request',
      entityId: id,
      summary: `Requested ${input.requestedQty} × ${input.partSku} surplus stock from ${input.holderFactoryName}.`,
    });
    const now = new Date().toISOString();
    return {
      ...input,
      id,
      requesterUid: user.uid,
      status: 'requested',
      createdAt: now,
      updatedAt: now,
      isDemo: false,
    };
  } catch (err) {
    handleFirestoreError(err, OperationType.CREATE, path);
  }
}

export async function updateSurplusRequestStatus(
  reqId: string,
  status: 'availability_confirmed' | 'transfer_arranged' | 'declined'
): Promise<void> {
  const path = `surplusRequests/${reqId}`;
  try {
    await updateDoc(doc(db, 'surplusRequests', reqId), {
      status,
      updatedAt: serverTimestamp(),
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, path);
  }
}

// ==================== ADMIN SUPPLIER VERIFICATIONS & CUSTOM PARTS ====================

export async function fetchVerificationOverrides(): Promise<Record<string, SupplierVerificationOverride>> {
  const path = 'supplierVerifications';
  try {
    const snap = await getDocs(
      query(collection(db, 'supplierVerifications'), where('isPublic', '==', true), limit(50))
    );
    const result: Record<string, SupplierVerificationOverride> = {};
    for (const d of snap.docs) {
      const data = d.data();
      result[d.id] = {
        supplierId: data.supplierId,
        verificationLevel: Number(data.verificationLevel) as SupplierVerificationLevel,
        notes: data.notes ?? '',
        reviewerEmail: data.reviewerEmail,
        updatedAt: toIso(data.updatedAt),
      };
    }
    return result;
  } catch (err) {
    handleFirestoreError(err, OperationType.LIST, path);
  }
}

export async function setSupplierVerification(
  supplierId: string,
  level: SupplierVerificationLevel,
  notes: string
): Promise<SupplierVerificationOverride> {
  const user = auth.currentUser;
  if (!user) throw new Error('Admin sign-in required.');
  const path = `supplierVerifications/${supplierId}`;
  try {
    await setDoc(doc(db, 'supplierVerifications', supplierId), {
      supplierId,
      verificationLevel: level,
      notes: clampStr(notes, 800),
      reviewerEmail: clampStr(user.email ?? '', 200),
      isPublic: true,
      updatedAt: serverTimestamp(),
    });
    await appendAuditLog({
      action: 'VERIFY_SUPPLIER',
      entityType: 'supplier',
      entityId: supplierId,
      summary: `Set supplier ${supplierId} verification to Level ${level}. Notes: ${notes.slice(0, 120)}`,
    });
    return {
      supplierId,
      verificationLevel: level,
      notes,
      reviewerEmail: user.email ?? '',
      updatedAt: new Date().toISOString(),
    };
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, path);
  }
}

export async function fetchCustomParts(): Promise<CatalogPart[]> {
  const path = 'customParts';
  try {
    const snap = await getDocs(
      query(collection(db, 'customParts'), where('isPublished', '==', true), limit(50))
    );
    return snap.docs.map((d) => {
      const data = d.data();
      return {
        id: d.id,
        name: data.name,
        sku: data.sku,
        manufacturer: data.manufacturer,
        mpn: data.mpn,
        altMpns: [],
        category: data.category as PartCategory,
        subType: data.subType,
        description: data.description,
        dimensionsSummary: data.dimensionsSummary,
        specifications: { summary: data.dimensionsSummary },
        compatibilityNotes: data.compatibilityNotes ?? '',
        compatiblePartIds: [],
        referencePriceInr: Number(data.referencePriceInr),
        moq: Number(data.moq),
        unit: data.unit,
        imageKey: 'schematic',
        provenance: 'supplier_submitted',
        sourceName: 'Supplier / Admin Catalog Entry',
        lastUpdated: toIso(data.updatedAt).slice(0, 10),
        isDemo: false,
      };
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.LIST, path);
  }
}

export async function createCustomPart(input: {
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
}): Promise<CatalogPart> {
  const user = auth.currentUser;
  if (!user) throw new Error('Sign in required to add a catalog part.');
  const id = makeSafeId('part');
  const path = `customParts/${id}`;
  try {
    await setDoc(doc(db, 'customParts', id), {
      createdByUid: user.uid,
      name: clampStr(input.name, 200),
      sku: clampStr(input.sku, 80),
      manufacturer: clampStr(input.manufacturer, 120),
      mpn: clampStr(input.mpn, 80),
      category: clampStr(input.category, 60),
      subType: clampStr(input.subType, 100),
      description: clampStr(input.description, 1000),
      dimensionsSummary: clampStr(input.dimensionsSummary, 200),
      compatibilityNotes: clampStr(input.compatibilityNotes, 800),
      referencePriceInr: safeFiniteNumber(input.referencePriceInr, 0, 100000000, 0),
      moq: safeFiniteNumber(input.moq, 1, 100000, 1),
      unit: clampStr(input.unit || 'pcs', 24),
      isPublished: true,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    await appendAuditLog({
      action: 'ADD_CATALOG_PART',
      entityType: 'part',
      entityId: id,
      summary: `Added catalog part ${input.sku} (${input.name}).`,
    });
    return {
      ...input,
      id,
      altMpns: [],
      specifications: { summary: input.dimensionsSummary },
      compatiblePartIds: [],
      imageKey: 'schematic',
      provenance: 'supplier_submitted',
      sourceName: 'Supplier / Admin Catalog Entry',
      lastUpdated: new Date().toISOString().slice(0, 10),
      isDemo: false,
    };
  } catch (err) {
    handleFirestoreError(err, OperationType.CREATE, path);
  }
}

// ==================== MAHARASHTRA 36-DISTRICT INTELLIGENCE DATABASE ====================

export async function syncDistrictProgressToFirestore(input: {
  districtId: string;
  districtName: string;
  sequenceOrder: number;
  phase: 1 | 2 | 3;
  status: 'pending' | 'in_progress' | 'paused' | 'completed' | 'needs_reverification';
  companiesImported: number;
  duplicatesDetected: number;
  outOfDistrictRejected: number;
  checkpointVersion: string;
  nextDistrictId: string | null;
}): Promise<void> {
  const user = auth.currentUser;
  if (!user) return;
  const safeId = input.districtId.replace(/[^a-zA-Z0-9_-]/g, '');
  const path = `districtResearchProgress/${safeId}`;
  try {
    await setDoc(doc(db, 'districtResearchProgress', safeId), {
      districtId: safeId,
      districtName: clampStr(input.districtName, 80),
      sequenceOrder: Math.max(1, Math.min(36, input.sequenceOrder)),
      phase: Math.max(1, Math.min(3, input.phase)),
      status: input.status,
      companiesImported: Math.max(0, input.companiesImported),
      duplicatesDetected: Math.max(0, input.duplicatesDetected),
      outOfDistrictRejected: Math.max(0, input.outOfDistrictRejected),
      checkpointVersion: clampStr(input.checkpointVersion, 64),
      nextDistrictId: clampStr(input.nextDistrictId ?? '', 64),
      updatedByEmail: clampStr(user.email ?? 'admin@indiq.local', 200),
      isPublic: true,
      updatedAt: serverTimestamp(),
    });
    await appendAuditLog({
      action: 'UPDATE_DISTRICT_CHECKPOINT',
      entityType: 'district_progress',
      entityId: safeId,
      summary: `Set ${input.districtName} (#${input.sequenceOrder}) status="${input.status}" (${input.companiesImported} companies).`,
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, path);
  }
}

export async function syncIndustrialCompanyToFirestore(input: {
  companyId: string;
  districtId: string;
  district: string;
  companyName: string;
  city: string;
  fullAddress: string;
  pincode: string | null;
  website: string | null;
  enterpriseSize: 'Micro' | 'Small' | 'Medium' | 'Large' | 'Unknown';
  businessCategory: string;
  manufacturingOrTrading: string;
  stockAvailability: 'unconfirmed' | 'confirmed_available' | 'confirmed_limited' | 'confirmed_unavailable';
  verificationLevel: number;
  confidenceScore: number;
  sourceName: string;
  sourceUrl: string;
  evidenceNotes: string;
}): Promise<void> {
  const user = auth.currentUser;
  if (!user) return;
  const safeId = input.companyId.replace(/[^a-zA-Z0-9_-]/g, '').slice(0, 128);
  const path = `industrialCompanies/${safeId}`;
  try {
    await setDoc(doc(db, 'industrialCompanies', safeId), {
      companyId: safeId,
      districtId: input.districtId.replace(/[^a-zA-Z0-9_-]/g, ''),
      district: clampStr(input.district, 80),
      companyName: clampStr(input.companyName, 200),
      city: clampStr(input.city, 100),
      fullAddress: clampStr(input.fullAddress, 500),
      pincode: clampStr(input.pincode ?? '', 12),
      website: clampStr(input.website ?? '', 300),
      enterpriseSize: input.enterpriseSize,
      businessCategory: clampStr(input.businessCategory, 140),
      manufacturingOrTrading: clampStr(input.manufacturingOrTrading, 80),
      stockAvailability: input.stockAvailability,
      verificationLevel: Math.max(1, Math.min(6, input.verificationLevel)),
      confidenceScore: Math.max(0, Math.min(100, input.confidenceScore)),
      sourceName: clampStr(input.sourceName, 200),
      sourceUrl: clampStr(input.sourceUrl, 400),
      evidenceNotes: clampStr(input.evidenceNotes, 1000),
      isPublic: true,
      updatedAt: serverTimestamp(),
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, path);
  }
}

export async function syncDuplicateDecisionToFirestore(input: {
  itemId: string;
  districtId: string;
  primaryCompanyId: string;
  candidateCompanyName: string;
  matchReason: string;
  similarityScore: number;
  status: 'pending_review' | 'kept_separate' | 'marked_subsidiary' | 'merged';
  reviewNotes: string;
}): Promise<void> {
  const user = auth.currentUser;
  if (!user) return;
  const safeId = input.itemId.replace(/[^a-zA-Z0-9_-]/g, '').slice(0, 128);
  const path = `duplicateReviewQueue/${safeId}`;
  try {
    await setDoc(doc(db, 'duplicateReviewQueue', safeId), {
      districtId: input.districtId.replace(/[^a-zA-Z0-9_-]/g, ''),
      primaryCompanyId: input.primaryCompanyId.replace(/[^a-zA-Z0-9_-]/g, ''),
      candidateCompanyName: clampStr(input.candidateCompanyName, 200),
      matchReason: clampStr(input.matchReason, 600),
      similarityScore: Math.max(0, Math.min(100, input.similarityScore)),
      status: input.status,
      reviewedByEmail: clampStr(user.email ?? '', 200),
      reviewNotes: clampStr(input.reviewNotes, 800),
      updatedAt: serverTimestamp(),
    });
    await appendAuditLog({
      action: 'RESOLVE_DUPLICATE_CANDIDATE',
      entityType: 'duplicate_review',
      entityId: safeId,
      summary: `Marked "${input.candidateCompanyName}" as ${input.status}.`,
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, path);
  }
}

export async function logDistrictImportJobToFirestore(input: {
  jobId: string;
  districtId: string;
  sourceLabel: string;
  totalRows: number;
  insertedCount: number;
  updatedCount: number;
  duplicateFlaggedCount: number;
  rejectedCount: number;
  status: 'completed' | 'completed_with_warnings' | 'failed';
}): Promise<void> {
  const user = auth.currentUser;
  if (!user) return;
  const safeId = input.jobId.replace(/[^a-zA-Z0-9_-]/g, '').slice(0, 128);
  const path = `districtImportJobs/${safeId}`;
  try {
    await setDoc(doc(db, 'districtImportJobs', safeId), {
      districtId: input.districtId.replace(/[^a-zA-Z0-9_-]/g, ''),
      sourceLabel: clampStr(input.sourceLabel, 240),
      triggeredByEmail: clampStr(user.email ?? 'admin@indiq.local', 200),
      totalRows: Math.max(0, input.totalRows),
      insertedCount: Math.max(0, input.insertedCount),
      updatedCount: Math.max(0, input.updatedCount),
      duplicateFlaggedCount: Math.max(0, input.duplicateFlaggedCount),
      rejectedCount: Math.max(0, input.rejectedCount),
      status: input.status,
      createdAt: serverTimestamp(),
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.CREATE, path);
  }
}

// ==================== B2B PROCUREMENT CART (USER-PRIVATE) ====================

export async function fetchProcurementCart(uid: string): Promise<{
  items: ProcurementCartItem[];
  deliveryDistrict: string;
  deliveryIndustrialArea: string;
} | null> {
  const path = `procurementCarts/${uid}`;
  try {
    const snap = await getDoc(doc(db, 'procurementCarts', uid));
    if (!snap.exists()) return null;
    const data = snap.data();
    let items: ProcurementCartItem[] = [];
    try {
      const parsed = JSON.parse(String(data.itemsJson || '[]'));
      if (Array.isArray(parsed)) items = parsed as ProcurementCartItem[];
    } catch {
      items = [];
    }
    return {
      items,
      deliveryDistrict: String(data.deliveryDistrict || 'Nagpur'),
      deliveryIndustrialArea: String(data.deliveryIndustrialArea || 'Hingna MIDC'),
    };
  } catch (err) {
    handleFirestoreError(err, OperationType.GET, path);
  }
}

export async function saveProcurementCart(input: {
  uid: string;
  items: ProcurementCartItem[];
  deliveryDistrict: string;
  deliveryIndustrialArea: string;
}): Promise<void> {
  const path = `procurementCarts/${input.uid}`;
  try {
    const serialized = JSON.stringify(input.items.slice(0, 50)).slice(0, 31500);
    await setDoc(doc(db, 'procurementCarts', input.uid), {
      ownerUid: input.uid,
      deliveryDistrict: clampStr(input.deliveryDistrict || 'Nagpur', 80),
      deliveryIndustrialArea: clampStr(input.deliveryIndustrialArea || 'Hingna MIDC', 140),
      itemsJson: serialized,
      itemCount: Math.max(0, Math.min(200, input.items.length)),
      updatedAt: serverTimestamp(),
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, path);
  }
}

// ==================== NOTIFICATIONS (USER-PRIVATE) ====================

export async function fetchNotifications(uid: string): Promise<AppNotification[]> {
  const path = 'notifications';
  try {
    const snap = await getDocs(
      query(collection(db, 'notifications'), where('recipientUid', '==', uid), limit(40))
    );
    return snap.docs
      .map((d) => {
        const data = d.data();
        return {
          id: d.id,
          recipientUid: data.recipientUid,
          category: data.category as AppNotification['category'],
          title: data.title,
          message: data.message,
          actionView: data.actionView || undefined,
          isRead: Boolean(data.isRead),
          createdAt: toIso(data.createdAt),
        };
      })
      .sort((a, b) => b.createdAt.localeCompare(a.createdAt));
  } catch (err) {
    handleFirestoreError(err, OperationType.LIST, path);
  }
}

export async function createNotification(input: {
  recipientUid: string;
  category: AppNotification['category'];
  title: string;
  message: string;
  actionView?: string;
}): Promise<AppNotification> {
  const id = makeSafeId('ntf');
  const path = `notifications/${id}`;
  try {
    await setDoc(doc(db, 'notifications', id), {
      recipientUid: clampStr(input.recipientUid, 128),
      category: input.category,
      title: clampStr(input.title, 160),
      message: clampStr(input.message, 600),
      actionView: clampStr(input.actionView ?? '', 60),
      isRead: false,
      createdAt: serverTimestamp(),
    });
    return {
      id,
      recipientUid: input.recipientUid,
      category: input.category,
      title: input.title,
      message: input.message,
      actionView: input.actionView,
      isRead: false,
      createdAt: new Date().toISOString(),
    };
  } catch (err) {
    handleFirestoreError(err, OperationType.CREATE, path);
  }
}

export async function markNotificationRead(notifId: string): Promise<void> {
  const path = `notifications/${notifId}`;
  try {
    await updateDoc(doc(db, 'notifications', notifId), { isRead: true });
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, path);
  }
}


