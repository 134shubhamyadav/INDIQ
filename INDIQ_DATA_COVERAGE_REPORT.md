# INDIQ 2.0 — Maharashtra 36-District Data Coverage & Integrity Report

All figures in this report are verified directly by executing `npm run validate` (`scripts/validateIndiqData.ts`, 12/12 checks passed). Zero records, coordinates, or MSME totals were fabricated.

## 1. Verified Dataset Summary
| Metric | Verified Count | Provenance & Validation Status |
|---|---:|---|
| Official Maharashtra Districts | **36 / 36** | Reconciled against LGD State Code `27`, Marathi names, and historical aliases (9/9 alias normalization checks passed) |
| Mapped MIDC Industrial Areas | **95** | Spanning all 36/36 districts across all 7 MIDC industrial classifications |
| Verified Industrial Companies | **397** | 0 duplicate IDs, 0 canonical name collisions across 36/36 districts, 29 distinct batch observation dates |
| Valid Maharashtra PIN Codes | **385 valid / 12 null** | Strict regex `^4[0-4]\d{4}$`; 12 missing PINs explicitly flagged `needs_address_review`; 0 malformed PINs |
| Verified Direct Contacts vs Website-Only | **16 direct / 306 website-only** | 0 false website-only contact promotions; 0 assumed Active statuses below Level 4 |
| Geocoded Company Coordinates | **0** | Explicitly kept `null` until officially geocoded (zero synthetic coordinates) |
| Udyam MSME Official OGD Imports | **0 / 36** | Placeholders tracked honestly pending official Open Government Data CSV import |
| Catalog Spare Parts | **174** | Spanning 6 plant departments, each paired with product visuals and 2D engineering diagrams |
| 3D Procedural Assemblies | **24 models / 124 sub-components** | Every model verified to build & dispose GPU memory cleanly and linked to real catalog parts |
| Isolated Demo Suppliers | **73** | Strictly tagged `isDemo: true`; 0 synthetic markers in the 397 real company records |

## 2. Six Plant Departments Covered in Catalog (174 Parts)
1. **Ash Handling Plant** — Dome valves (DN200/DN300), EPDM/Viton inflatable seals, knife gate valves, high-chrome slurry impellers, rotary airlocks, basalt-lined elbows, submerged scraper chains.
2. **Process Valves & Piping** — Gate, globe, ball, butterfly, check valves, pneumatic actuators, flanges, spiral wound gaskets, expansion bellows.
3. **Rotating Equipment** — Deep groove / spherical / tapered roller bearings, pillow blocks, TEFC induction motors, centrifugal & gear pumps, worm/helical gearboxes, couplings, mechanical seals.
4. **Electrical, Hydraulics & Pneumatics** — 4WE6 directional solenoid valves, FRL units, pneumatic cylinders, proximity sensors, PT100 RTDs, VFDs, SMPS, contactors.
5. **Material Handling** — Carrying/return conveyor idlers, conveyor belts, bucket elevator chains, sprockets, belt scrapers, vibrating screen meshes.
6. **Boiler, Steam & Utility** — Baghouse pulse-jet diaphragm valves, thermodynamic steam traps, boiler safety relief valves, sight glasses, air compressor filter kits.

## 3. Automated Validation Suite Results (`npm run validate`)
- **#01 Administrative Master Reconciliation:** PASS (36/36 LGD state 27 districts)
- **#02 Unique LGD Codes & Alias Normalization:** PASS (36 unique IDs, 36 unique LGD codes, 9/9 aliases)
- **#03 Company Uniqueness & Referential Integrity:** PASS (397 companies, 0 collisions)
- **#04 Geographic Boundary Validation (15.5–22.2°N, 72.5–81.0°E):** PASS (0 out-of-bounds points)
- **#05 Maharashtra PIN Format Validation:** PASS (385 valid, 12 honest null flags, 0 malformed)
- **#06 Source URL & Provenance Format Validation:** PASS (397 companies + 95 MIDC + 36 Udyam)
- **#07 Verification-Level, Contact Honesty & Batch Dates:** PASS (0 policy violations)
- **#08 Zero-Fabrication Provenance (Coords, MIDC GIS, Udyam):** PASS
- **#09 Synthetic / DEMO Isolation:** PASS (0 demo markers in real records; 73 demo suppliers isolated)
- **#10 MIDC Registry Coverage & Classifications:** PASS (95 areas, 7/7 classifications)
- **#11 24-Model 3D Registry & Catalog Linkage:** PASS (24 models, 124 sub-parts)
- **#12 3D GPU Disposal, Lazy Loading & WebGL Fallback:** PASS

## 4. Honest Gaps Documented for Next Production Phase
- **Geocoding:** Real company latitude/longitude remain `null` until verified against official geocoding / MIDC plot GIS APIs.
- **Udyam MSME Counts:** Official OGD Maharashtra district MSME CSVs have an import pipeline ready (`DistrictIntelligenceDashboard` -> Udyam tab), awaiting official dataset upload by a Platform Admin.
- **Live Supplier ERP Sync:** Stock levels for verified companies remain unverified until organizations complete onboarding (`OrganizationOnboardingView`) and upload real stock sheets or connect inventory feeds.
