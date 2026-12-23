import fs from 'fs';
import path from 'path';
import { z } from 'zod';
import { INITIAL_DEMO_SUPPLIERS } from '../src/data/demoSuppliersAndInventory';
import { extractModuleCandidateFeatures } from '../src/lib/mlFeatures';
import type {
  ExpressHoldRecord,
  OrganizationProfile,
  ProcurementOrder,
  QuotationRecord,
  RfqRecord,
  SurplusRequestRecord,
} from '../src/types/indiq';
import type {
  MlEventCategory,
  MlOutcomeLabel,
  MlTransactionEntityType,
  MlVerificationStatus,
  StructuredMlEvent,
} from '../src/types/ml';
import type {
  CompanyResourceProfile,
  IndiqModuleId,
  LogisticsFleetListing,
  RepairServiceRequest,
  ServiceQuoteRecord,
  ServiceRfqRecord,
  SurplusExchangeItem,
} from '../src/types/network';
import {
  DurableMlStore,
  OutcomeConflictError,
  mlEventStore,
  pseudonymizeActorId,
  sanitizeQueryForMl,
} from './mlEventStore';

export interface NetworkOpsSnapshot {
  resources: CompanyResourceProfile[];
  surplusItems: SurplusExchangeItem[];
  repairRequests: RepairServiceRequest[];
  logisticsListings: LogisticsFleetListing[];
  serviceRfqs: ServiceRfqRecord[];
  serviceQuotes: ServiceQuoteRecord[];
}

export interface DemoProcurementSnapshot {
  rfqs: RfqRecord[];
  quotations: QuotationRecord[];
  orders: ProcurementOrder[];
}

export interface FirestoreDocumentLookupResult {
  exists: boolean;
  data?: Record<string, unknown>;
}

export type FirestoreDocFetcher = (
  collection: 'orders' | 'quotations' | 'rfqs' | 'surplusRequests' | 'organizations',
  docId: string,
  bearerToken: string
) => Promise<FirestoreDocumentLookupResult | null>;

export interface OutcomeVerificationContext {
  getLiveNetworkOps: () => NetworkOpsSnapshot;
  getDemoNetworkOps: () => NetworkOpsSnapshot;
  getLiveExpressHolds: () => ExpressHoldRecord[];
  getDemoExpressHolds: () => ExpressHoldRecord[];
  getLiveOrganizations: () => OrganizationProfile[];
  getDemoOrganizations: () => OrganizationProfile[];
  getDemoProcurement: () => DemoProcurementSnapshot;
  knownDirectoryCompanyIds?: Set<string>;
  fetchFirestoreDoc?: FirestoreDocFetcher;
  store?: DurableMlStore;
}

export const VerifiedOutcomeClaimSchema = z
  .object({
    entityType: z.enum([
      'order',
      'quotation',
      'rfq',
      'service_rfq',
      'service_quote',
      'repair_request',
      'express_hold',
      'surplus_request',
    ]),
    entityId: z.string().min(3).max(160).regex(/^[a-zA-Z0-9._:-]+$/),
    reportedOutcome: z.enum(['positive', 'negative', 'cancelled', 'disputed']),
    outcomeReason: z.string().max(300).optional(),
    module: z
      .enum([
        'partdna',
        'capacityx',
        'surplusx',
        'jobbridge',
        'servicegraph',
        'loadmesh',
        'trustmesh',
      ])
      .optional(),
    expectedSupplierId: z.string().max(160).optional(),
    expectedOrganizationId: z.string().max(160).optional(),
  })
  .strict();

export type VerifiedOutcomeClaimInput = z.infer<typeof VerifiedOutcomeClaimSchema>;

export interface OutcomeVerificationError extends Error {
  httpStatus: number;
  code: string;
}

function makeVerificationError(httpStatus: number, code: string, message: string): OutcomeVerificationError {
  const err = new Error(message) as OutcomeVerificationError;
  err.httpStatus = httpStatus;
  err.code = code;
  return err;
}

let cachedFirebaseProjectConfig: { projectId: string; databaseId: string } | null | undefined;
function getFirebaseProjectConfig(): { projectId: string; databaseId: string } | null {
  if (cachedFirebaseProjectConfig !== undefined) return cachedFirebaseProjectConfig;
  try {
    const cfgPath = path.resolve(process.cwd(), 'firebase-applet-config.json');
    if (!fs.existsSync(cfgPath)) {
      cachedFirebaseProjectConfig = null;
      return null;
    }
    const parsed = JSON.parse(fs.readFileSync(cfgPath, 'utf-8')) as {
      projectId?: string;
      firestoreDatabaseId?: string;
    };
    if (!parsed.projectId || !parsed.firestoreDatabaseId) {
      cachedFirebaseProjectConfig = null;
      return null;
    }
    cachedFirebaseProjectConfig = {
      projectId: parsed.projectId,
      databaseId: parsed.firestoreDatabaseId,
    };
    return cachedFirebaseProjectConfig;
  } catch {
    cachedFirebaseProjectConfig = null;
    return null;
  }
}

function decodeFirestoreValue(val: unknown): unknown {
  if (!val || typeof val !== 'object') return null;
  const v = val as Record<string, unknown>;
  if ('stringValue' in v) return String(v.stringValue ?? '');
  if ('integerValue' in v) return Number(v.integerValue);
  if ('doubleValue' in v) return Number(v.doubleValue);
  if ('booleanValue' in v) return Boolean(v.booleanValue);
  if ('timestampValue' in v) return String(v.timestampValue ?? '');
  if ('nullValue' in v) return null;
  if ('arrayValue' in v && v.arrayValue && typeof v.arrayValue === 'object') {
    const vals = (v.arrayValue as { values?: unknown[] }).values || [];
    return vals.map(decodeFirestoreValue);
  }
  if ('mapValue' in v && v.mapValue && typeof v.mapValue === 'object') {
    const fields = (v.mapValue as { fields?: Record<string, unknown> }).fields || {};
    const out: Record<string, unknown> = {};
    for (const [k, fv] of Object.entries(fields)) {
      out[k] = decodeFirestoreValue(fv);
    }
    return out;
  }
  return null;
}

export async function defaultFirestoreDocFetcher(
  collection: 'orders' | 'quotations' | 'rfqs' | 'surplusRequests' | 'organizations',
  docId: string,
  bearerToken: string
): Promise<FirestoreDocumentLookupResult | null> {
  const cfg = getFirebaseProjectConfig();
  if (!cfg || !bearerToken) return null;
  const safeDocId = encodeURIComponent(docId);
  const url = `https://firestore.googleapis.com/v1/projects/${encodeURIComponent(
    cfg.projectId
  )}/databases/${encodeURIComponent(cfg.databaseId)}/documents/${collection}/${safeDocId}`;
  try {
    const res = await fetch(url, {
      method: 'GET',
      headers: { Authorization: `Bearer ${bearerToken}` },
      signal: AbortSignal.timeout(4000),
    });
    if (res.status === 404) return { exists: false };
    if (res.status === 403 || res.status === 401) {
      throw makeVerificationError(403, 'firestore_forbidden', 'You are not authorized to access this transaction.');
    }
    if (!res.ok) return null;
    const raw = (await res.json()) as { fields?: Record<string, unknown> };
    const decoded: Record<string, unknown> = {};
    for (const [k, fv] of Object.entries(raw.fields || {})) {
      decoded[k] = decodeFirestoreValue(fv);
    }
    return { exists: true, data: decoded };
  } catch (err) {
    if ((err as OutcomeVerificationError)?.httpStatus === 403) throw err;
    return null;
  }
}

interface ResolvedEntity {
  entityType: MlTransactionEntityType;
  entityId: string;
  module: IndiqModuleId;
  eventCategory: MlEventCategory;
  groupId: string;
  rfqId?: string;
  orderId?: string;
  supplierId?: string;
  supplierUid?: string;
  organizationId?: string;
  participantUids: string[];
  businessStatus: string;
  district?: string | null;
  numericOutcome?: number | null;
  isDemo: boolean;
  hasConfirmedSupplier: boolean;
  verifiedSupplierRecord: boolean;
  gstVerified?: boolean;
  deterministicScore: number;
}

const SERVICE_MODULE_MAP: Record<ServiceRfqRecord['module'], IndiqModuleId> = {
  part: 'partdna',
  manufacturing: 'capacityx',
  surplus: 'surplusx',
  job_work: 'jobbridge',
  repair: 'servicegraph',
  logistics: 'loadmesh',
};

function isKnownSupplierId(
  supplierId: string | undefined,
  ctx: OutcomeVerificationContext,
  isDemo: boolean
): boolean {
  if (!supplierId || !supplierId.trim()) return false;
  if (isDemo) {
    const demoNet = ctx.getDemoNetworkOps();
    const demoOrgs = ctx.getDemoOrganizations();
    if (demoNet.resources.some((r) => r.id === supplierId)) return true;
    if (demoNet.logisticsListings.some((l) => l.id === supplierId)) return true;
    if (demoOrgs.some((o) => o.id === supplierId)) return true;
    if (INITIAL_DEMO_SUPPLIERS.some((s) => s.id === supplierId)) return true;
    return false;
  }
  const liveNet = ctx.getLiveNetworkOps();
  const liveOrgs = ctx.getLiveOrganizations();
  if (liveNet.resources.some((r) => r.id === supplierId)) return true;
  if (liveNet.logisticsListings.some((l) => l.id === supplierId)) return true;
  if (liveOrgs.some((o) => o.id === supplierId)) return true;
  if (ctx.knownDirectoryCompanyIds?.has(supplierId)) return true;
  return false;
}

function getCallerOwnedOrgIds(
  callerUid: string,
  orgs: OrganizationProfile[],
  net: NetworkOpsSnapshot
): Set<string> {
  const owned = new Set<string>();
  for (const org of orgs) {
    if (org.ownerUid === callerUid) {
      owned.add(org.id);
      if (org.claimedCompanyId) owned.add(org.claimedCompanyId);
    }
  }
  for (const res of net.resources) {
    if (res.ownerUid === callerUid) {
      owned.add(res.id);
      if (res.linkedOrgId) owned.add(res.linkedOrgId);
    }
  }
  for (const log of net.logisticsListings) {
    if (log.ownerUid === callerUid) owned.add(log.id);
  }
  return owned;
}

async function resolveTransactionEntity(params: {
  entityType: MlTransactionEntityType;
  entityId: string;
  isDemo: boolean;
  bearerToken?: string;
  ctx: OutcomeVerificationContext;
}): Promise<ResolvedEntity | null> {
  const { entityType, entityId, isDemo, bearerToken, ctx } = params;
  const fetcher = ctx.fetchFirestoreDoc ?? defaultFirestoreDocFetcher;
  const net = isDemo ? ctx.getDemoNetworkOps() : ctx.getLiveNetworkOps();
  const holds = isDemo ? ctx.getDemoExpressHolds() : ctx.getLiveExpressHolds();

  if (entityType === 'service_rfq') {
    const rfq = net.serviceRfqs.find((r) => r.id === entityId);
    if (!rfq || Boolean(rfq.isDemo) !== isDemo) return null;
    const mod = SERVICE_MODULE_MAP[rfq.module] ?? 'capacityx';
    const acceptedQuote = net.serviceQuotes.find((q) => q.rfqId === rfq.id && q.status === 'accepted');
    const supplierId = acceptedQuote?.providerId ?? rfq.targetProviderIds[0];
    const participants = [rfq.buyerUid];
    if (acceptedQuote?.providerUid) participants.push(acceptedQuote.providerUid);
    return {
      entityType,
      entityId: rfq.id,
      module: mod,
      eventCategory: 'transaction',
      groupId: rfq.id,
      rfqId: rfq.id,
      supplierId,
      supplierUid: acceptedQuote?.providerUid,
      organizationId: rfq.buyerOrg,
      participantUids: participants,
      businessStatus: rfq.status,
      district: rfq.targetDistrict,
      numericOutcome: acceptedQuote?.quotedPriceInr ?? null,
      isDemo,
      hasConfirmedSupplier: Boolean(supplierId),
      verifiedSupplierRecord: Boolean(acceptedQuote) || isKnownSupplierId(supplierId, ctx, isDemo),
      deterministicScore: 80,
    };
  }

  if (entityType === 'service_quote') {
    const quote = net.serviceQuotes.find((q) => q.id === entityId);
    if (!quote || Boolean(quote.isDemo) !== isDemo) return null;
    const rfq = net.serviceRfqs.find((r) => r.id === quote.rfqId);
    if (!rfq) return null;
    const mod = SERVICE_MODULE_MAP[quote.module] ?? 'capacityx';
    return {
      entityType,
      entityId: quote.id,
      module: mod,
      eventCategory: 'quotation',
      groupId: rfq.id,
      rfqId: rfq.id,
      supplierId: quote.providerId,
      supplierUid: quote.providerUid,
      organizationId: quote.providerId,
      participantUids: [rfq.buyerUid, quote.providerUid],
      businessStatus: quote.status,
      district: rfq.targetDistrict,
      numericOutcome: quote.quotedPriceInr,
      isDemo,
      hasConfirmedSupplier: true,
      verifiedSupplierRecord: isKnownSupplierId(quote.providerId, ctx, isDemo),
      deterministicScore: 82,
    };
  }

  if (entityType === 'repair_request') {
    const rep = net.repairRequests.find((r) => r.id === entityId);
    if (!rep || Boolean(rep.isDemo) !== isDemo) return null;
    const supplierId = rep.targetProviderIds[0];
    return {
      entityType,
      entityId: rep.id,
      module: 'servicegraph',
      eventCategory: 'transaction',
      groupId: rep.id,
      rfqId: rep.id,
      supplierId,
      organizationId: rep.requesterOrg,
      participantUids: [rep.requesterUid],
      businessStatus: rep.status,
      district: rep.district,
      isDemo,
      hasConfirmedSupplier: Boolean(supplierId),
      verifiedSupplierRecord: isKnownSupplierId(supplierId, ctx, isDemo),
      deterministicScore: 76,
    };
  }

  if (entityType === 'express_hold') {
    const hold = holds.find((h) => h.id === entityId);
    if (!hold || Boolean(hold.isDemo) !== isDemo) return null;
    const participants: string[] = [];
    if ((hold as ExpressHoldRecord & { requesterUid?: string }).requesterUid) {
      participants.push(String((hold as ExpressHoldRecord & { requesterUid?: string }).requesterUid));
    }
    return {
      entityType,
      entityId: hold.id,
      module: 'partdna',
      eventCategory: 'transaction',
      groupId: hold.id,
      orderId: hold.id,
      supplierId: hold.supplierId,
      organizationId: hold.requesterOrg,
      participantUids: participants,
      businessStatus: hold.status,
      district: hold.supplierDistrict,
      numericOutcome: hold.pickupEtaMinutes / 60,
      isDemo,
      hasConfirmedSupplier: Boolean(hold.supplierId),
      verifiedSupplierRecord: isKnownSupplierId(hold.supplierId, ctx, isDemo),
      deterministicScore: 84,
    };
  }

  // Demo procurement entities (strictly isolated when isDemo === true)
  if (isDemo) {
    const demoProc = ctx.getDemoProcurement();
    if (entityType === 'rfq') {
      const rfq = demoProc.rfqs.find((r) => r.id === entityId);
      if (!rfq) return null;
      return {
        entityType,
        entityId: rfq.id,
        module: 'partdna',
        eventCategory: 'rfq',
        groupId: rfq.id,
        rfqId: rfq.id,
        supplierId: rfq.targetSupplierIds[0],
        organizationId: rfq.buyerOrg,
        participantUids: [rfq.buyerUid],
        businessStatus: rfq.status,
        district: rfq.targetDistrict,
        isDemo: true,
        hasConfirmedSupplier: rfq.targetSupplierIds.length > 0,
        verifiedSupplierRecord: isKnownSupplierId(rfq.targetSupplierIds[0], ctx, true),
        deterministicScore: 76,
      };
    }
    if (entityType === 'quotation') {
      const q = demoProc.quotations.find((x) => x.id === entityId);
      if (!q) return null;
      return {
        entityType,
        entityId: q.id,
        module: 'partdna',
        eventCategory: 'quotation',
        groupId: q.rfqId,
        rfqId: q.rfqId,
        supplierId: q.supplierId,
        supplierUid: q.supplierUid,
        organizationId: q.supplierId,
        participantUids: [q.buyerUid, q.supplierUid],
        businessStatus: q.status,
        numericOutcome: q.leadTimeHours,
        isDemo: true,
        hasConfirmedSupplier: true,
        verifiedSupplierRecord: isKnownSupplierId(q.supplierId, ctx, true),
        deterministicScore: 84,
      };
    }
    if (entityType === 'order') {
      const ord = demoProc.orders.find((o) => o.id === entityId);
      if (!ord) return null;
      const linkedQuote = demoProc.quotations.find((q) => q.id === ord.quotationId);
      return {
        entityType,
        entityId: ord.id,
        module: 'trustmesh',
        eventCategory: 'transaction',
        groupId: ord.rfqId || ord.id,
        rfqId: ord.rfqId,
        orderId: ord.id,
        supplierId: linkedQuote?.supplierId || ord.supplierUid,
        supplierUid: ord.supplierUid,
        organizationId: ord.buyerOrg,
        participantUids: [ord.buyerUid, ord.supplierUid],
        businessStatus: ord.status,
        district: ord.deliveryDistrict,
        numericOutcome: ord.totalPriceInr,
        isDemo: true,
        hasConfirmedSupplier: true,
        verifiedSupplierRecord: Boolean(linkedQuote) || isKnownSupplierId(ord.supplierUid, ctx, true),
        deterministicScore: 88,
      };
    }
    return null;
  }

  // Production Firestore-backed procurement entities (orders, quotations, rfqs, surplusRequests)
  if (!bearerToken) return null;
  const collMap: Partial<Record<MlTransactionEntityType, 'orders' | 'quotations' | 'rfqs' | 'surplusRequests'>> = {
    order: 'orders',
    quotation: 'quotations',
    rfq: 'rfqs',
    surplus_request: 'surplusRequests',
  };
  const coll = collMap[entityType];
  if (!coll) return null;
  const fsDoc = await fetcher(coll, entityId, bearerToken);
  if (!fsDoc || !fsDoc.exists || !fsDoc.data) return null;
  const d = fsDoc.data;

  if (entityType === 'order') {
    const orderData = d as Partial<ProcurementOrder>;
    if (!orderData.buyerUid || !orderData.supplierUid || !orderData.status) return null;
    const sid = orderData.supplierUid;
    return {
      entityType,
      entityId,
      module: 'trustmesh',
      eventCategory: 'transaction',
      groupId: String(orderData.rfqId || entityId),
      rfqId: orderData.rfqId ? String(orderData.rfqId) : undefined,
      orderId: entityId,
      supplierId: sid,
      supplierUid: sid,
      organizationId: orderData.buyerOrg ? String(orderData.buyerOrg) : undefined,
      participantUids: [String(orderData.buyerUid), String(orderData.supplierUid)],
      businessStatus: String(orderData.status),
      district: orderData.deliveryDistrict ? String(orderData.deliveryDistrict) : null,
      numericOutcome: typeof orderData.totalPriceInr === 'number' ? orderData.totalPriceInr : null,
      isDemo: false,
      hasConfirmedSupplier: true,
      verifiedSupplierRecord: true, // Bound to Firestore-verified quotation/order supplierUid
      deterministicScore: 88,
    };
  }

  if (entityType === 'quotation') {
    const qData = d as Partial<QuotationRecord>;
    if (!qData.buyerUid || !qData.supplierUid || !qData.supplierId || !qData.rfqId || !qData.status) return null;
    return {
      entityType,
      entityId,
      module: 'partdna',
      eventCategory: 'quotation',
      groupId: String(qData.rfqId),
      rfqId: String(qData.rfqId),
      supplierId: String(qData.supplierId),
      supplierUid: String(qData.supplierUid),
      organizationId: String(qData.supplierId),
      participantUids: [String(qData.buyerUid), String(qData.supplierUid)],
      businessStatus: String(qData.status),
      numericOutcome: typeof qData.leadTimeHours === 'number' ? qData.leadTimeHours : null,
      isDemo: false,
      hasConfirmedSupplier: true,
      verifiedSupplierRecord: true,
      deterministicScore: 82,
    };
  }

  if (entityType === 'rfq') {
    const rData = d as Partial<RfqRecord>;
    if (!rData.buyerUid || !rData.status) return null;
    return {
      entityType,
      entityId,
      module: 'partdna',
      eventCategory: 'rfq',
      groupId: entityId,
      rfqId: entityId,
      organizationId: rData.buyerOrg ? String(rData.buyerOrg) : undefined,
      participantUids: [String(rData.buyerUid)],
      businessStatus: String(rData.status),
      district: rData.targetDistrict ? String(rData.targetDistrict) : null,
      isDemo: false,
      hasConfirmedSupplier: false,
      verifiedSupplierRecord: false,
      deterministicScore: 72,
    };
  }

  if (entityType === 'surplus_request') {
    const sr = d as Partial<SurplusRequestRecord & { holderUid?: string }>;
    if (!sr.requesterUid || !sr.holderUid || !sr.status) return null;
    return {
      entityType,
      entityId,
      module: 'surplusx',
      eventCategory: 'transaction',
      groupId: entityId,
      supplierId: sr.holderSupplierId ? String(sr.holderSupplierId) : String(sr.holderUid),
      supplierUid: String(sr.holderUid),
      organizationId: sr.requesterOrg ? String(sr.requesterOrg) : undefined,
      participantUids: [String(sr.requesterUid), String(sr.holderUid)],
      businessStatus: String(sr.status),
      district: sr.requesterDistrict ? String(sr.requesterDistrict) : null,
      isDemo: false,
      hasConfirmedSupplier: Boolean(sr.holderSupplierId || sr.holderUid),
      verifiedSupplierRecord: true,
      deterministicScore: 78,
    };
  }

  return null;
}

export interface VerifiedOutcomeSubmissionResult {
  event: StructuredMlEvent;
  verificationStatus: MlVerificationStatus;
  trainingEligible: boolean;
  storedForProductionTraining: boolean;
}

export async function verifyAndRecordBusinessOutcome(params: {
  claim: VerifiedOutcomeClaimInput;
  caller: {
    uid: string;
    isAdmin: boolean;
    isDemoSession: boolean;
    demoRoleId?: string;
    bearerToken?: string;
  };
  ctx: OutcomeVerificationContext;
}): Promise<VerifiedOutcomeSubmissionResult> {
  const { claim, caller, ctx } = params;
  const store = ctx.store ?? mlEventStore;

  const cleanReason = claim.outcomeReason ? sanitizeQueryForMl(claim.outcomeReason).trim() : '';
  if (
    (claim.reportedOutcome === 'negative' ||
      claim.reportedOutcome === 'cancelled' ||
      claim.reportedOutcome === 'disputed') &&
    cleanReason.length < 5
  ) {
    throw makeVerificationError(
      400,
      'reason_required',
      `An explicit outcomeReason (minimum 5 characters) is required when reporting "${claim.reportedOutcome}".`
    );
  }

  const resolved = await resolveTransactionEntity({
    entityType: claim.entityType,
    entityId: claim.entityId,
    isDemo: caller.isDemoSession,
    bearerToken: caller.bearerToken,
    ctx,
  });

  if (!resolved) {
    throw makeVerificationError(
      404,
      'transaction_not_found',
      `Referenced ${claim.entityType} "${claim.entityId}" does not exist in your accessible ${
        caller.isDemoSession ? 'demo sandbox' : 'production'
      } scope.`
    );
  }

  // Enforce module consistency
  if (claim.module && claim.module !== resolved.module) {
    throw makeVerificationError(
      400,
      'module_mismatch',
      `Module mismatch: entity "${claim.entityId}" belongs to "${resolved.module}", not "${claim.module}".`
    );
  }

  // Never trust client overrides for supplier/organization — reject mismatched references
  if (
    claim.expectedSupplierId &&
    resolved.supplierId &&
    claim.expectedSupplierId.trim() !== resolved.supplierId
  ) {
    throw makeVerificationError(
      400,
      'supplier_mismatch',
      'Submitted supplier reference does not match verified server-side transaction record.'
    );
  }
  if (
    claim.expectedOrganizationId &&
    resolved.organizationId &&
    claim.expectedOrganizationId.trim() !== resolved.organizationId
  ) {
    throw makeVerificationError(
      403,
      'organization_mismatch',
      'Submitted organization reference does not match verified transaction organization.'
    );
  }

  // Verify caller authorization & organization/transaction association
  const net = caller.isDemoSession ? ctx.getDemoNetworkOps() : ctx.getLiveNetworkOps();
  const orgs = caller.isDemoSession ? ctx.getDemoOrganizations() : ctx.getLiveOrganizations();
  const ownedIds = getCallerOwnedOrgIds(caller.uid, orgs, net);

  const isDirectParticipant = resolved.participantUids.includes(caller.uid);
  const isOwnedOrgOrSupplier =
    (resolved.supplierId ? ownedIds.has(resolved.supplierId) : false) ||
    (resolved.organizationId ? ownedIds.has(resolved.organizationId) : false);
  const isDemoAdmin = caller.isDemoSession && caller.demoRoleId === 'platform_admin_sandbox';
  const isDemoSeedActorMatch =
    caller.isDemoSession &&
    (caller.demoRoleId === 'industrial_buyer' ||
      caller.demoRoleId === 'procurement_manager' ||
      caller.demoRoleId === 'supplier' ||
      caller.demoRoleId === 'manufacturer' ||
      caller.demoRoleId === 'repair_shop' ||
      caller.demoRoleId === 'org_admin') &&
    (resolved.participantUids.length === 0 ||
      resolved.participantUids.some((u) => u.startsWith('demo:')));

  if (
    !caller.isAdmin &&
    !isDemoAdmin &&
    !isDirectParticipant &&
    !isOwnedOrgOrSupplier &&
    !isDemoSeedActorMatch
  ) {
    throw makeVerificationError(
      403,
      'unauthorized_transaction_actor',
      'Forbidden: you are not a verified buyer, supplier, or associated organization on this transaction.'
    );
  }

  // Validate outcome claim against actual server-side business status (Phase 2 & Phase 3)
  let verificationStatus: MlVerificationStatus = 'verified';
  const statusLower = resolved.businessStatus.toLowerCase();

  if (claim.reportedOutcome === 'positive') {
    const allowedPositive =
      (resolved.entityType === 'order' && statusLower === 'delivered') ||
      ((resolved.entityType === 'quotation' || resolved.entityType === 'service_quote') &&
        statusLower === 'accepted') ||
      (resolved.entityType === 'service_rfq' &&
        (statusLower === 'accepted' || statusLower === 'completed' || statusLower === 'fulfilled')) ||
      (resolved.entityType === 'rfq' && (statusLower === 'accepted' || statusLower === 'fulfilled')) ||
      (resolved.entityType === 'repair_request' && statusLower === 'completed') ||
      (resolved.entityType === 'express_hold' && statusLower === 'picked_up_line_restored') ||
      (resolved.entityType === 'surplus_request' && statusLower === 'transfer_arranged');

    if (!allowedPositive) {
      throw makeVerificationError(
        409,
        'invalid_positive_state',
        `Cannot record a positive outcome for ${resolved.entityType} in "${resolved.businessStatus}" state.`
      );
    }
    if (!resolved.hasConfirmedSupplier || !resolved.verifiedSupplierRecord) {
      verificationStatus = 'manual_verification_required';
    }
  } else if (claim.reportedOutcome === 'negative') {
    // CRITICAL RULE: Never interpret unanswered/submitted RFQs or open requests without a provider as negative outcomes!
    if (
      (resolved.entityType === 'rfq' ||
        resolved.entityType === 'service_rfq' ||
        resolved.entityType === 'repair_request') &&
      statusLower === 'submitted'
    ) {
      throw makeVerificationError(
        409,
        'unanswered_rfq_not_negative',
        'An unanswered or submitted RFQ/request cannot be labeled as a negative supplier outcome.'
      );
    }
    if (statusLower === 'cancelled') {
      throw makeVerificationError(
        409,
        'use_cancelled_label',
        'Cancelled transactions must be recorded as "cancelled", not "negative".'
      );
    }
    const verifiableNegativeState =
      ((resolved.entityType === 'quotation' || resolved.entityType === 'service_quote') &&
        statusLower === 'rejected') ||
      (resolved.entityType === 'surplus_request' && statusLower === 'declined') ||
      (resolved.entityType === 'order' &&
        ['confirmed', 'dispatched', 'in_transit', 'delivered'].includes(statusLower));

    if (!verifiableNegativeState || !resolved.hasConfirmedSupplier || !resolved.verifiedSupplierRecord) {
      verificationStatus = 'manual_verification_required';
    }
  } else if (claim.reportedOutcome === 'cancelled') {
    const canCancel =
      statusLower === 'cancelled' ||
      statusLower === 'declined' ||
      ((resolved.entityType === 'rfq' ||
        resolved.entityType === 'service_rfq' ||
        resolved.entityType === 'express_hold') &&
        statusLower !== 'delivered' &&
        statusLower !== 'picked_up_line_restored');
    if (!canCancel) {
      throw makeVerificationError(
        409,
        'invalid_cancellation_state',
        `Cannot report cancellation for ${resolved.entityType} in "${resolved.businessStatus}" state.`
      );
    }
  } else if (claim.reportedOutcome === 'disputed') {
    verificationStatus = 'disputed';
  }

  // Derive deterministic server-side feature vector (NEVER trust client features!)
  const features = extractModuleCandidateFeatures(resolved.module, {
    candidateId: resolved.supplierId || resolved.entityId,
    eligible: true,
    deterministicScore: resolved.deterministicScore,
    verifiedIdentity: resolved.verifiedSupplierRecord,
    gstVerified: resolved.gstVerified,
    isNewSupplier: !resolved.verifiedSupplierRecord,
  });

  const txKey = `${resolved.module}:${resolved.entityType}:${resolved.entityId}:${resolved.supplierId || 'none'}`;
  const isBinaryLabel = claim.reportedOutcome === 'positive' || claim.reportedOutcome === 'negative';
  const trainingEligible =
    !resolved.isDemo && verificationStatus === 'verified' && isBinaryLabel;

  let outcomeStatus: MlOutcomeLabel = claim.reportedOutcome;
  if (claim.reportedOutcome === 'disputed') {
    outcomeStatus = 'disputed';
  }

  try {
    const recorded = store.recordEvent(
      {
        recordKind: outcomeStatus === 'disputed' ? 'outcome_dispute' : 'verified_outcome',
        eventCategory: resolved.eventCategory,
        eventType: `verified_${resolved.entityType}_outcome`,
        module: resolved.module,
        actorPseudoId: pseudonymizeActorId(caller.uid),
        groupId: resolved.groupId,
        transactionKey: txKey,
        sourceEntityType: resolved.entityType,
        sourceEntityId: resolved.entityId,
        organizationId: resolved.organizationId,
        rfqId: resolved.rfqId,
        orderId: resolved.orderId,
        supplierId: resolved.supplierId,
        features,
        outcomeStatus,
        verificationStatus,
        businessStatus: resolved.businessStatus,
        trainingEligible,
        numericOutcome: resolved.numericOutcome ?? null,
        outcomeReason: cleanReason || `${resolved.entityType}:${resolved.businessStatus}`,
        backendUsed: 'deterministic_ts',
        district: resolved.district ?? null,
        isDemo: resolved.isDemo,
      },
      { enforceOutcomeUniqueness: true }
    );

    return {
      event: recorded,
      verificationStatus,
      trainingEligible,
      storedForProductionTraining: trainingEligible,
    };
  } catch (err) {
    if (err instanceof OutcomeConflictError) {
      throw makeVerificationError(err.httpStatus, err.code, err.message);
    }
    throw err;
  }
}

export async function canCallerDisputeEvent(params: {
  targetEvent: StructuredMlEvent;
  caller: {
    uid: string;
    isAdmin: boolean;
    isDemoSession: boolean;
    demoRoleId?: string;
    bearerToken?: string;
  };
  ctx: OutcomeVerificationContext;
}): Promise<boolean> {
  const { targetEvent, caller, ctx } = params;
  if (caller.isAdmin) return true;
  if (caller.isDemoSession && caller.demoRoleId === 'platform_admin_sandbox') return true;
  if (targetEvent.isDemo !== caller.isDemoSession) return false;

  // Match actor pseudonym directly
  if (targetEvent.actorPseudoId === pseudonymizeActorId(caller.uid)) return true;

  // Or check verified transaction participants if entity info is available
  if (targetEvent.sourceEntityType && targetEvent.sourceEntityId) {
    try {
      const resolved = await resolveTransactionEntity({
        entityType: targetEvent.sourceEntityType,
        entityId: targetEvent.sourceEntityId,
        isDemo: caller.isDemoSession,
        bearerToken: caller.bearerToken,
        ctx,
      });
      if (!resolved) return false;
      if (resolved.participantUids.includes(caller.uid)) return true;
      const net = caller.isDemoSession ? ctx.getDemoNetworkOps() : ctx.getLiveNetworkOps();
      const orgs = caller.isDemoSession ? ctx.getDemoOrganizations() : ctx.getLiveOrganizations();
      const owned = getCallerOwnedOrgIds(caller.uid, orgs, net);
      if (resolved.supplierId && owned.has(resolved.supplierId)) return true;
      if (resolved.organizationId && owned.has(resolved.organizationId)) return true;
    } catch {
      return false;
    }
  }
  return false;
}
