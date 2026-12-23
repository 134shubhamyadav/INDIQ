# INDIQ — Platform User Guide & Operations Manual

> **INDIQ — Industrial Intelligence Network** · *Find. Match. Manufacture. Repair. Move.*

This guide explains what **INDIQ** is, who it is built for, and how to use each part of the platform—from a 2 AM machine breakdown to CNC job-work sourcing, surplus recovery, repair dispatch, corridor freight, and verified procurement.

---

## 1. What Is INDIQ?

INDIQ connects factories, industrial buyers, spare-parts stockists, CNC/fabrication workshops, maintenance engineers, repair technicians, and industrial transporters across all **36 districts and 95 MIDC zones of Maharashtra**.

Instead of browsing unstructured B2B classifieds, INDIQ routes real industrial tasks through **hard engineering compatibility rules** and **evidence-backed provenance**:

1. **PARTDNA** — Spare-part identification (text, Hinglish breakdown notes, nameplate photo, PDF drawing), 3D/2D inspection, and strict dimensional/seal compatibility validation.
2. **CAPACITYX** — Production machining capacity discovery matched by machine envelope (`L × W × H mm`), tightest tolerance (`±mm`), material grades, and open weekly hours.
3. **JOBBRIDGE** — Custom CNC, VMC, fiber laser cutting, coded welding, sheet metal bending, moulding, surface grinding, and heat treatment sharing the exact same non-duplicated provider record as CAPACITYX.
4. **SURPLUSX** — Local factory exchange for unused sealed spares, excess steel/alloy stock (`SS316L`, `EN19`), and dead-stock lots.
5. **SERVICEGRAPH** — Advisory symptom triage (always labeled advisory with safety LOTO steps) and breakdown repair technician matching.
6. **LOADMESH** — Freight and spare return-load matching across MIDC corridors by cargo weight (`kg`) and truck bed envelope.
7. **TRUSTMESH** — Transparent supplier verification ledger strictly separating **Verified Facts**, **Supplier-Declared Claims**, **Platform Metrics**, **Estimated Coordinates**, and **Unavailable Data**—while ensuring brand-new suppliers are never penalized for having zero prior order history.

---

## 2. Quick-Start by Role

### A. For Maintenance & Plant Engineers (Machine Breakdown)
1. **Scan QR or Open LineDown**:
   - On the shop floor, scan the equipment **Machine QR Tag** or open **LineDown Intelligence**.
   - Enter part SKU (`6205-2RS`, `4WE6`), plain/Hinglish breakdown notes (*"200mm dome valve ka operating shaft aur 2 inch guide toot gaya"*), attach a PDF blueprint, or upload a nameplate image.
2. **Verify Specs & Check Compatibility**:
   - Review explicit vs. inferred dimensions and confirm overrides if needed.
   - INDIQ blocks unsafe swaps (e.g., `2RS` rubber seal vs. `ZZ` metal shield, wrong bore ID, mismatched pressure rating).
3. **Inspect 3D & 2D Drawings**:
   - Use **3D Assemblies** side-by-side 3D + 2D blueprint view for bearings, pumps, motors, ash dome valves, operating shafts, 2" & 1.5" valve guides, valve body, and bonnet clearances.
4. **Reserve or Dispatch**:
   - Lock nearby MIDC counter stock using **45-Minute Express Hold** (receives a 1-time Pickup OTP for your runner).
   - Or open **SERVICEGRAPH** in the **7-Module Network Hub** to dispatch a hydraulic/motor/spindle repair workshop.

### B. For Procurement & Purchase Managers
1. **Unified Intent Search**:
   - Type plain requests in the landing router or Network Hub (e.g. `"5 HP motor near Bhandup"` or `"Transport for 2 tonnes from Bhosari to Nashik"`). INDIQ detects the target module and filters automatically.
2. **Audit Suppliers with TRUSTMESH**:
   - Click **TRUSTMESH Audit** on any partner to confirm whether GSTIN, ISO docs, and live stock are actually verified or merely self-declared.
3. **Multi-Line Procurement Cart & GST PO Export**:
   - Add parts across departments to the **Procurement Cart**, submit consolidated RFQs, compare quotes, run post-delivery micrometer QC checks in **Buyer Orders & RFQs**, and download GST/Tally CSV PO files.

### C. For Workshops, Factories & Spare Suppliers
1. **Register Your Organization**:
   - Open **Register Organization** to submit company profile, districts covered, and GST/ISO proof (`pending_review` until admin verification).
2. **Publish CNC / Job-Work Capabilities Once**:
   - In **7-Module Network Hub → CAPACITYX / JOBBRIDGE → Publish Machine Capability**, register processes, supported alloys, envelope size, and tolerance. One profile serves both modules automatically.
3. **Digitize Messy Stock & Answer Urgent RFQs**:
   - Use **Seller Stock & Quotes → Inventory & CSV** to import Excel/WhatsApp stock lists.
   - Watch **SLA Countdown Badges** on incoming urgent RFQs to prioritize critical breakdowns.

### D. For Fleet & Return-Load Carriers
1. Open **7-Module Network Hub → LOADMESH → Register Truck / Return Load**.
2. List vehicle capacity (`1.2T` pickup up to `25T` trailer), bed dimensions (`mm`), corridor route, and spare return capacity %.
3. Quote directly on matching freight RFQs inside the **Service RFQs** tab.

---

## 3. Trying INDIQ Safely Without Sign-Up (Demo Sandbox)

Click **Sign In** and select any of the **7 Demo Sandbox roles** (`Industrial Buyer`, `Purchase Manager`, `Supplier`, `Manufacturer`, `Repair Shop`, `Org Admin`, `Platform Admin Sandbox`):
- Runs via an in-memory server-signed demo session isolated from real production records.
- Click **Reset Demo** in the top banner anytime to restore clean initial demo data.
- **Important**: Demonstration suppliers and stock quantities are always clearly marked **Demo Sandbox** and must never be confused with verified live factory inventory.

---

## 4. Keyboard Shortcuts & Offline Reliability

- **`Cmd + K` / `Ctrl + K`**: Open **Command Search** from anywhere to jump to spares, all 36 Maharashtra districts, or modules.
- **PWA Offline Support**: Once loaded, **INDIQ** caches the spare-parts catalog, machine QR asset tags, 2D blueprints, and UI assets so shop-floor engineers in low-signal basements can still inspect BOMs and specs offline.
