# INDIQ Database Schema

INDIQ persists live operational data in **Cloud Firestore** (governed by `firebase-blueprint.json` and `firestore.rules`) and also provides a reference **PostgreSQL 16 + `pg_trgm` + `pgvector`** schema for self-hosted deployments.

---

## 1. Active Cloud Firestore Collections (`firebase-blueprint.json`)

| Collection | Access Pattern | Key Fields |
|---|---|---|
| `users/{uid}` | Owner read/write; Admin read | `uid`, `email`, `displayName`, `role` (`buyer`/`supplier`/`admin`), `organizationName`, `district`, `industrialArea`, `phone`, `createdAt`, `updatedAt` |
| `admins/{uid}` | Admin read; server/bootstrapped managed | `email`, `grantedAt` |
| `inventoryItems/{itemId}` | Owner CRUD; Authenticated read when `isShared == true` | `ownerUid`, `supplierId`, `supplierName`, `supplierType`, `partId`, `partSku`, `partName`, `category`, `quantity`, `unitPriceInr`, `moq`, `leadTimeHours`, `status`, `isSurplus`, `isShared`, `surplusCondition`, `district`, `industrialAreaName`, `lastConfirmedAt` |
| `rfqs/{rfqId}` | Buyer owner CRUD; Authenticated read when `isOpenMarketplace == true` | `rfqNumber`, `buyerUid`, `buyerName`, `buyerOrg`, `partId`, `partSku`, `partName`, `category`, `quantity`, `urgency`, `targetDistrict`, `targetIndustrialArea`, `technicalNotes`, `status`, `isOpenMarketplace` |
| `quotations/{quoteId}` | Two-party (`buyerUid` / `supplierUid`) + Admin | `rfqId`, `rfqNumber`, `partName`, `buyerUid`, `supplierUid`, `supplierId`, `supplierName`, `unitPriceInr`, `quantity`, `totalPriceInr`, `leadTimeHours`, `availabilityStatus`, `validUntil`, `notes`, `status` |
| `orders/{orderId}` | Two-party (`buyerUid` / `supplierUid`) + Admin | `orderNumber`, `rfqId`, `quotationId`, `buyerUid`, `buyerOrg`, `supplierUid`, `supplierName`, `partId`, `partName`, `partSku`, `quantity`, `totalPriceInr`, `deliveryDistrict`, `status`, `expectedDeliveryDate` |
| `savedParts/{docId}` | Owner only (`{uid}_{partId}`) | `ownerUid`, `partId`, `partSku`, `partName`, `createdAt` |
| `surplusRequests/{reqId}` | Two-party (`requesterUid` / `holderUid`) + Admin | `inventoryId`, `partId`, `partName`, `partSku`, `requesterUid`, `requesterOrg`, `requesterDistrict`, `holderSupplierId`, `holderFactoryName`, `holderUid`, `requestedQty`, `urgency`, `notes`, `status` |
| `supplierVerifications/{supplierId}` | Admin write; Authenticated read when `isPublic == true` | `supplierId`, `verificationLevel` (1–5), `notes`, `reviewerEmail`, `isPublic`, `updatedAt` |
| `customParts/{partId}` | Creator/Admin write; Authenticated read when `isPublished == true` | `createdByUid`, `name`, `sku`, `manufacturer`, `mpn`, `category`, `subType`, `description`, `dimensionsSummary`, `compatibilityNotes`, `referencePriceInr`, `moq`, `unit`, `isPublished` |
| `auditLogs/{logId}` | Append-only create; Actor/Admin read; immutable (no update/delete) | `actorUid`, `actorEmail`, `action`, `entityType`, `entityId`, `summary`, `createdAt` |

---

## 2. Reference PostgreSQL + `pg_trgm` + `pgvector` DDL (Self-Hosted)

For teams deploying INDIQ on self-hosted PostgreSQL (see `docker-compose.yml`):

```sql
CREATE EXTENSION IF NOT EXISTS pg_trgm;
CREATE EXTENSION IF NOT EXISTS vector;

CREATE TABLE industrial_areas (
  id TEXT PRIMARY KEY,
  name TEXT NOT NULL,
  city TEXT NOT NULL,
  district TEXT NOT NULL,
  state TEXT NOT NULL DEFAULT 'Maharashtra',
  lat DOUBLE PRECISION NOT NULL,
  lng DOUBLE PRECISION NOT NULL,
  provenance TEXT NOT NULL,
  source_url TEXT NOT NULL,
  last_verified_date DATE NOT NULL
);

CREATE TABLE catalog_parts (
  id TEXT PRIMARY KEY,
  sku TEXT UNIQUE NOT NULL,
  mpn TEXT NOT NULL,
  alt_mpns TEXT[] NOT NULL DEFAULT '{}',
  name TEXT NOT NULL,
  manufacturer TEXT NOT NULL,
  category TEXT NOT NULL,
  specifications JSONB NOT NULL,
  embedding vector(96),
  provenance TEXT NOT NULL,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX idx_parts_mpn_trgm ON catalog_parts USING gin (mpn gin_trgm_ops);
CREATE INDEX idx_parts_name_trgm ON catalog_parts USING gin (name gin_trgm_ops);
CREATE INDEX idx_parts_specs_gin ON catalog_parts USING gin (specifications);
CREATE INDEX idx_parts_embedding_hnsw ON catalog_parts USING hnsw (embedding vector_cosine_ops);
```
