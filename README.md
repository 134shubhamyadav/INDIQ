# INDIQ — Industrial Intelligence Network

**Tagline:** *Find. Match. Source.*

INDIQ is a Maharashtra-first B2B industrial spare-parts discovery, technical specification matching, supplier intelligence, factory-to-factory surplus discovery, and procurement coordination platform.

---

## Key Capabilities

1. **8-Stage Spare-Part Matching Engine**: Matches SKUs, OEM/alternative MPNs, synonym expansions, `pg_trgm`-equivalent trigram similarity, 3D mm dimensions (`25x52x15`), 96-dimensional hashed semantic vectors, compatibility validation, and Haversine Maharashtra proximity ranking—with optional server-side Gemini structured query parsing and 100% deterministic local fallback.
2. **Maharashtra MIDC Location Intelligence**: Interactive MapLibre GL JS map anchored to 16 officially referenced MIDC industrial corridors across Pune, Pimpri-Chinchwad, Chakan, Talegaon, Mumbai, Thane, Navi Mumbai, Taloja, Ambernath, Nashik, Sinnar, Chhatrapati Sambhajinagar (Waluj), Nagpur (Butibori), and Kolhapur.
3. **100+ Structured Industrial Spare Parts Across 15 Categories**: Bearings, Motors, Pumps, Gearboxes, Belts & Pulleys, Hydraulic Components, Pneumatic Components, Industrial Valves, Electrical Components, Sensors, Filters, Fasteners, Couplings, Compressors, and Machine Accessories.
4. **Factory-to-Factory Surplus Network**: Participating factories can publish unused sealed spares and coordinate urgent breakdown transfer requests.
5. **Role-Based Workspaces (RBAC)**:
   - **Buyer / Factory**: Saved components, RFQ creation & lifecycle, quotation comparison & acceptance (auto-generates procurement orders), delivery confirmation, and surplus discovery.
   - **Supplier / Dealer**: Inventory management with stock freshness timestamps, bulk CSV upload (`/api/inventory/parse-csv`), custom catalog submission, incoming RFQ quoting, order dispatch tracking, and Recharts analytics.
   - **Admin**: Platform supply distribution analytics, manual Supplier Verification Levels 1–5 (persisted to Firestore), stale stock (>14d) data quality audit, and immutable audit logs.
6. **Strict Data Provenance**: Officially referenced MIDC geographic coordinates are separated cleanly from bundled synthetic `DEMO` suppliers, prices, stock quantities, and sample RFQs.

---

## Local Development

```bash
npm install
npm run dev
```

The unified Express + Vite server runs on `http://localhost:3000`.

### Environment Variables

See `.env.example`:
- `GEMINI_API_KEY` *(optional)* — enables server-side structured natural-language query parsing on `POST /api/parts/match`. When omitted, the deterministic multi-stage engineering matcher runs with zero degradation.
- `APP_URL` — runtime host URL.

### Free-Tier & Self-Hosting Notes
- **Authentication & Persistence**: Firebase Auth (Google Sign-In) + Cloud Firestore with hardened security rules (`firestore.rules`).
- **Map Basemaps**: MapLibre GL JS using OpenStreetMap / CARTO Voyager raster tiles (zero API key required).
- **Self-Hosted PostgreSQL + pgvector Reference**: A `docker-compose.yml` is included for local PostgreSQL 16 + `pgvector` + `pg_trgm` deployments (see `DATABASE_SCHEMA.md`).
