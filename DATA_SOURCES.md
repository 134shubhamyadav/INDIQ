# INDIQ Data Sources & Provenance Policy

INDIQ enforces strict separation between officially sourced public geographic/statistical references, user-submitted live records, and synthetic evaluation datasets.

---

## 1. Provenance Taxonomy

Every entity in INDIQ carries an explicit `provenance` classification:

| Provenance Tag | Meaning |
|---|---|
| `officially_sourced` | Referenced directly from public Indian government portals (MIDC GIS, data.gov.in, MoSPI). |
| `independently_verified` | Manually verified by an INDIQ Admin reviewer (Levels 3–5) with audit log trail. |
| `supplier_submitted` | Entered live by an authenticated user via the Supplier/Buyer workspace or CSV importer. |
| `unverified` | Registered record awaiting manual verification (Level 1–2). |
| `synthetic_demo` | Explicitly labeled `DEMO` evaluation records bundled so search, comparison, map, and RFQ workflows can be evaluated immediately without fabricating real businesses. |

---

## 2. Official Maharashtra Sources Researched

1. **MIDC GIS Portal (`https://gis.midcindia.org/MIDCGISPortal/`)**
   - Used to anchor the 16 priority Maharashtra industrial corridors (`src/data/maharashtraAreas.ts`): Chakan, Pimpri-Chinchwad/Bhosari, Talegaon, Ranjangaon, Andheri/SEEPZ, Wagle Estate (Thane), TTC Navi Mumbai, Taloja, Ambernath, Satpur/Ambad (Nashik), Sinnar, Waluj, Shendra, Butibori, Hingna, and Shiroli/Gokul Shirgaon (Kolhapur).
   - No proprietary boundary polygons or personal contact records were scraped.
2. **Open Government Data Platform India — Udyam MSME Registration (`https://data.gov.in/catalog/udyam-registration-msme-registration`)**
   - License: Government Open Data License – India (GODL-India).
   - Used for district-level industrial sector alignment across Maharashtra.
3. **MoSPI Annual Survey of Industries (`https://microdata.gov.in/nada/index.php/catalog/asi`)**
   - Used as macroeconomic reference for Maharashtra's manufacturing sector composition (automotive, engineering, pharmaceuticals, hydraulics, plastics, food processing).
4. **Maharashtra Industrial Directory (`https://www.maharashtradirectory.com/`)**
   - Inspected as category taxonomy reference only. No business listings, phone numbers, or emails were scraped, respecting website terms and data privacy.

---

## 3. Honesty & Anti-Fabrication Guarantees

- **No invented real businesses**: All 20 bundled sample suppliers and factories use clearly synthetic names and `DEMO` markers.
- **No false "live stock" claims**: Every inventory item tracks `lastConfirmedAt` and computes freshness dynamically (`Confirmed today`, `Confirmed Xd ago`, or `Stale (>14d — re-verify)`).
- **No false compatibility certification**: Dimensional matches without confirmed seal/clearance specs explicitly warn the engineer to verify tolerances before installation.
- **No auto-verified badges**: Verification Levels 1–5 require explicit Admin action persisted in Firestore `supplierVerifications`.
