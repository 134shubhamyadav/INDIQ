# INDIQ 2.0 Data Provenance Taxonomy

Every supplier, company profile, catalog item, and inventory record in INDIQ is classified into one of seven explicit provenance tiers defined in `src/lib/dataProvenance.ts`:

| Tier Key | Display Label | Real Stock? | Direct Contact Verified? | Meaning |
| :--- | :--- | :---: | :---: | :--- |
| `verified_company` | Verified Company Profile | No | Varies | Company existence verified from an official or public source. **Does not imply confirmed spare-part inventory.** |
| `verified_supplier` | Verified Supplier | No | Yes | Supplier account verified via onboarding review. Stock must still be confirmed per item. |
| `supplier_confirmed_inventory` | Supplier-Confirmed Stock | Yes (time-bound) | Yes | Inventory explicitly confirmed with quantity, price, and `lastConfirmedAt` timestamp. Freshness degrades after 3 and 14 days. |
| `unverified_directory` | Unverified Directory Listing | No | No | Public directory listing pending verification. Never ranked as confirmed stock. |
| `synthetic_demo_supplier` | Demo Supplier (Synthetic) | No | No | Generated supplier profile used strictly for sandbox evaluation. Quality ratings and ISO tags are labeled **Simulated demo metrics**. |
| `synthetic_demo_inventory` | Demo Inventory (Synthetic) | No | No | Generated stock row for testing search/RFQ workflows. Never presented as live warehouse availability. |
| `reference_catalog` | Reference Catalog Spec | N/A | N/A | Engineering specification reference record. Always verify OEM datasheet/drawing before installation. |

## Current Dataset Audit Snapshot

- **Reference Catalog**: 174 part records (`reference_catalog`)
- **Maharashtra Districts**: 36 official districts (LGD State Code 27)
- **Operational Search Hubs**: 70 areas (`MAHARASHTRA_INDUSTRIAL_AREAS`)
- **MIDC Registry Entries**: 95 records (`MIDC_INDUSTRIAL_AREAS_REGISTRY`)
- **Directory Company Profiles**: 397 profiles (16 direct contacts, 306 website-only, 0 geocoded)
- **Synthetic Demo Suppliers**: 117 profiles (`synthetic_demo_supplier`)
- **Synthetic Demo Inventory**: 1,104 rows (`synthetic_demo_inventory`)

## Freshness Policy

- **Confirmed recently**: ≤ 3 days since `lastConfirmedAt`
- **Needs confirmation**: 4–14 days since `lastConfirmedAt`
- **Stale**: > 14 days since `lastConfirmedAt` (ranked below fresh stock with explicit warning)
- **Unknown / Out of stock**: Missing timestamp or quantity ≤ 0
