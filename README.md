# INDIQ — Nearby Industrial Spare-Parts Network

**Tagline:** *Find. Match. Source.*

INDIQ helps factories, maintenance teams, dealers, and repair workshops across Maharashtra industrial corridors (such as MIHAN, Hingna, Butibori, Chakan, Bhosari, and MIDC clusters) locate nearby spare parts within minutes to cut costly line downtime.

---

## Verified Capabilities

1. **Live GPS & Radius Spare-Parts Search (5–100 km)**: Auto-detects the buyer's current location (with Nagpur MIHAN / Hingna fallback and manual hub selector), filters nearby factories, authorized dealers, and repair shops by a 5–100 km slider, and estimates gate-to-gate pickup time.
2. **6 Plant Departments & 18 Industrial Categories**: Covers Ash Handling Plant (Dome/Knife Valves, Slurry Pumps, Airlocks), Process Valves & Piping, Rotating Equipment (Bearings, Motors, Pumps, Gearboxes), Electrical/Instrumentation/Hydraulics/Pneumatics, Material Handling, and Boiler/Steam/Baghouse Utility spares.
3. **Visual Engineering Specs per Part**: Studio product photography, per-part 2D dimensional SVG engineering blueprints with fitment checklists, and 24 lazy-loaded interactive 3D procedural assemblies.
4. **8-Stage Specification Matching & Messy Register Digitizer**: Matches SKUs, cross-reference MPNs, synonyms, trigram similarity, 3D mm dimensions (`25x52x15`), hashed semantic vectors, and distance—plus messy text/WhatsApp/spreadsheet stock parsing (`POST /api/inventory/parse-messy`) and optional server-side Gemini parsing/OCR when `GEMINI_API_KEY` is configured.
5. **Express 2-Hour Holds & Urgent Breakdown Broadcasts**: 4-step pickup handshake (`requested → confirmed_held → runner_dispatched → picked_up_line_restored`) enforced with server-side state-machine and Gate-Pass OTP checks, plus SSRF-hardened free webhook broadcasts (`ntfy.sh`, CallMeBot, TextBelt, Slack/Discord/Make/Zapier, and direct `wa.me` / `sms:` links).
6. **Role-Based Workspaces & Governance**:
   - **Buyer / Plant**: Saved spares, RFQs, quotation comparison & acceptance, procurement orders, and factory-to-factory surplus requests persisted to Cloud Firestore.
   - **Supplier / Workshop**: Stock & surplus listings, CSV & messy-register import, incoming RFQ quoting, order dispatch tracking, and analytics.
   - **Admin**: Supplier verification levels (1–5), stale-stock auditing, 36-district / 95-MIDC industrial coverage governance, and immutable Firestore audit logs.

---

## Local Development & Verification

```bash
npm install
npm run dev
```

The unified Express + Vite server runs on `http://localhost:3000`.

### Scripts
- `npm run dev` — Run Express + Vite middleware dev server on port 3000
- `npm run build` — Production Vite client bundle (`dist/`)
- `npm run start` — Production Express server serving `dist/` + `/api/*`
- `npm run lint` — TypeScript strict type-checking (`tsc --noEmit`)
- `npm run lint:rules` — Firebase Security Rules ESLint validation
- `npm run validate` — Automated 12-check data integrity & 3D catalogue validation suite

### Environment Variables

See `.env.example`:
- `GEMINI_API_KEY` *(optional)* — Enables server-side Gemini structured query parsing and photo OCR on stock registers. Core deterministic matching works 100% locally without it.
- `WEBHOOK_SIGNING_SECRET` *(optional)* — Stable HMAC-SHA256 signing secret for outbound custom webhooks.
- `APP_URL` — Public application URL.

### Architecture & Persistence Notes
- **Persistent User Data**: Firebase Auth (Google Sign-In) + Cloud Firestore secured by `firestore.rules` (enforcing strict schema validation, PII isolation, and role checks).
- **Volatile Server-Memory Preview State**: Express Hold records (`/api/express-holds`) and admin district-table edits (`/api/maharashtra-db/*`) currently live in Express server memory and reset on server restart. For multi-instance production deployment, back those endpoints with Firestore or PostgreSQL (reference schema in `DATABASE_SCHEMA.md`).
