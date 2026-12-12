/**
 * INDIQ Firestore Security Rules Verification Suite (Phase 0 TDD)
 * Designed for execution against the Firebase Emulator Suite (`@firebase/rules-unit-testing`).
 * Verifies all "Dirty Dozen" adversarial payloads return PERMISSION_DENIED.
 */

export interface DirtyDozenTestCase {
  id: number;
  name: string;
  collection: string;
  operation: 'get' | 'list' | 'create' | 'update' | 'delete';
  auth: { uid: string; email: string; email_verified: boolean } | null;
  payload?: Record<string, unknown>;
  expected: 'PERMISSION_DENIED';
  mitigationRule: string;
}

export const DIRTY_DOZEN_CASES: DirtyDozenTestCase[] = [
  {
    id: 1,
    name: 'Admin Privilege Escalation on Registration',
    collection: 'users/attacker-uid',
    operation: 'create',
    auth: { uid: 'attacker-uid', email: 'buyer@factory.example', email_verified: true },
    payload: { uid: 'attacker-uid', role: 'admin' },
    expected: 'PERMISSION_DENIED',
    mitigationRule: "incoming().role in ['buyer', 'supplier'] || isAdmin()",
  },
  {
    id: 2,
    name: 'Shadow Field Injection on Inventory',
    collection: 'inventoryItems/inv-shadow-1',
    operation: 'create',
    auth: { uid: 'sup-1', email: 'sup@example.com', email_verified: true },
    payload: { ownerUid: 'sup-1', isVerified: true },
    expected: 'PERMISSION_DENIED',
    mitigationRule: 'isValidInventoryItem() strict keys().hasOnly([...])',
  },
  {
    id: 3,
    name: 'Unverified Email Spoofing of Bootstrapped Admin',
    collection: 'supplierVerifications/sup-demo-pune-01',
    operation: 'create',
    auth: { uid: 'spoof-uid', email: '134shubhamyadav@gmail.com', email_verified: false },
    payload: { supplierId: 'sup-demo-pune-01', verificationLevel: 5 },
    expected: 'PERMISSION_DENIED',
    mitigationRule: 'isVerified() mandates request.auth.token.email_verified == true',
  },
  {
    id: 4,
    name: 'Cross-User PII Read Attempt',
    collection: 'users/victim-uid',
    operation: 'get',
    auth: { uid: 'other-uid', email: 'other@example.com', email_verified: true },
    expected: 'PERMISSION_DENIED',
    mitigationRule: 'allow get: if isValidId(userId) && (isOwner(userId) || isAdmin())',
  },
  {
    id: 5,
    name: 'Private Factory Inventory Access Leak',
    collection: 'inventoryItems/private-factory-stock',
    operation: 'get',
    auth: { uid: 'rival-buyer', email: 'rival@example.com', email_verified: true },
    expected: 'PERMISSION_DENIED',
    mitigationRule: 'existing().isShared == true || existing().ownerUid == request.auth.uid',
  },
  {
    id: 6,
    name: 'Buyer Identity Spoofing on RFQ Create',
    collection: 'rfqs/rfq-spoof-1',
    operation: 'create',
    auth: { uid: 'attacker', email: 'a@example.com', email_verified: true },
    payload: { buyerUid: 'victim-buyer' },
    expected: 'PERMISSION_DENIED',
    mitigationRule: 'incoming().buyerUid == request.auth.uid',
  },
  {
    id: 7,
    name: 'Terminal State Tampering on Fulfilled RFQ',
    collection: 'rfqs/rfq-fulfilled-1',
    operation: 'update',
    auth: { uid: 'buyer-1', email: 'b@example.com', email_verified: true },
    payload: { status: 'draft' },
    expected: 'PERMISSION_DENIED',
    mitigationRule: "!(existing().status in ['fulfilled', 'cancelled'])",
  },
  {
    id: 8,
    name: 'Audit Log Deletion / Tampering',
    collection: 'auditLogs/log-1',
    operation: 'delete',
    auth: { uid: 'admin-uid', email: '134shubhamyadav@gmail.com', email_verified: true },
    expected: 'PERMISSION_DENIED',
    mitigationRule: 'allow update: if false; allow delete: if false;',
  },
  {
    id: 9,
    name: 'Document ID Poisoning with Illegal Characters',
    collection: 'savedParts/../../evil$id',
    operation: 'create',
    auth: { uid: 'buyer-1', email: 'b@example.com', email_verified: true },
    expected: 'PERMISSION_DENIED',
    mitigationRule: "isValidId(savedId) enforces ^[a-zA-Z0-9_\\-]+$ and <= 128 chars",
  },
  {
    id: 10,
    name: 'Backdated Client Timestamp Forgery',
    collection: 'rfqs/rfq-time-1',
    operation: 'create',
    auth: { uid: 'buyer-1', email: 'b@example.com', email_verified: true },
    payload: { createdAt: '2020-01-01T00:00:00Z' },
    expected: 'PERMISSION_DENIED',
    mitigationRule: 'incoming().createdAt == request.time',
  },
  {
    id: 11,
    name: 'Value Poisoning on Order Status Field',
    collection: 'orders/ord-1',
    operation: 'update',
    auth: { uid: 'supplier-1', email: 's@example.com', email_verified: true },
    payload: { status: 9999 },
    expected: 'PERMISSION_DENIED',
    mitigationRule: 'isValidOrder(incoming()) wraps entire update block',
  },
  {
    id: 12,
    name: 'Third-Party Eavesdropping on Commercial Quotation',
    collection: 'quotations/qt-private-1',
    operation: 'get',
    auth: { uid: 'competitor-uid', email: 'comp@example.com', email_verified: true },
    expected: 'PERMISSION_DENIED',
    mitigationRule: 'existing().buyerUid == request.auth.uid || existing().supplierUid == request.auth.uid',
  },
];
