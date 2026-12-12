# INDIQ Firestore Security Specification (Phase 0 TDD)

## 1. Core Data Invariants
1. **Global Default Deny**: Any unmatched path defaults to `allow read, write: if false;`.
2. **PII Isolation (`/users/{userId}`)**: User profiles containing emails and phone numbers are strictly readable/writable only by `request.auth.uid == userId` or verified admins. Blanket `isSignedIn()` reads or list queries are forbidden.
3. **No Self-Assigned Admin Escalation**: On `/users/{userId}` create or update, non-admin users can only hold `role in ['buyer', 'supplier']`. Only verified bootstrapped admin (`134shubhamyadav@gmail.com` with `email_verified == true`) or UIDs present in `/admins/{uid}` satisfy `isAdmin()`.
4. **Explicit Sharing Only (`/inventoryItems/{itemId}`)**: Factory inventory with `isShared == false` is strictly private to `ownerUid` and admins. Only items with `isShared == true` are discoverable via list/get by signed-in users.
5. **Two-Party Commercial Confidentiality (`/quotations`, `/orders`, `/surplusRequests`)**: Quotations and procurement orders are strictly readable only by the participating `buyerUid`, `supplierUid`, or `isAdmin()`.
6. **Terminal State Locking**: Once an RFQ reaches `fulfilled` or `cancelled`, a Quotation reaches `accepted` or `rejected`, or an Order reaches `delivered`, non-admin updates are blocked.
7. **Immutable Audit Trail (`/auditLogs`)**: Audit logs are append-only (`update` and `delete` strictly denied) and require `actorUid == request.auth.uid`.
8. **Temporal Integrity & Path Hardening**: Every single-doc operation validates `isValidId(docId)` (`^[a-zA-Z0-9_\-]+$`, max 128 chars). All `createdAt` and `updatedAt` timestamps must equal `request.time`.

## 2. The "Dirty Dozen" Adversarial Payloads (Must Return PERMISSION_DENIED)
1. **Admin Privilege Escalation**: Buyer attempts `create /users/{uid}` with `role: "admin"`.
2. **Shadow Field Injection**: Supplier sends `create /inventoryItems/inv1` with extra ghost field `isVerified: true`.
3. **Unverified Email Spoofing**: Attacker with `email: "134shubhamyadav@gmail.com"` and `email_verified: false` tries to write `/supplierVerifications/sup-demo-pune-01`.
4. **Cross-User PII Read**: Signed-in user B tries `get /users/{userA}`.
5. **Private Factory Inventory Leak**: Signed-in user B tries `get /inventoryItems/private1` where `isShared == false` and `ownerUid == userA`.
6. **Owner Spoofing on RFQ**: User B tries `create /rfqs/rfq1` with `buyerUid: userA`.
7. **Terminal State Tampering**: Buyer tries to update an RFQ already in `status: "fulfilled"`.
8. **Audit Log Deletion**: Any user (even admin) tries `delete /auditLogs/log1` or `update /auditLogs/log1`.
9. **Path ID Poisoning**: Attacker writes to `/savedParts/` with a 500-character document ID containing special characters (`$../../`).
10. **Client Timestamp Forgery**: Buyer creates `/rfqs/rfq2` with backdated `createdAt` instead of `request.time`.
11. **Value Poisoning on Status Update**: Supplier updates `/orders/ord1` setting `status: 9999` (number instead of allowed string enum).
12. **Quotation Eavesdropping**: Unrelated user C tries `get /quotations/q1` between buyer A and supplier B.
