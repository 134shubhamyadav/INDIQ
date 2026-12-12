# INDIQ GitHub Repository Audit

All 8 requested repositories were researched prior to implementation to evaluate license compatibility, maintenance status, reusable patterns, dataset provenance, and redistribution boundaries. None were blindly cloned.

---

| Repository | License | Maintenance Status | Reusable Capabilities Identified | INDIQ Implementation Decision |
|---|---|---|---|---|
| `maplibre/maplibre-gl-js` | BSD 3-Clause | Active (OpenJS / MapLibre ecosystem) | Hardware-accelerated interactive WebGL/raster map rendering, popups, markers, zero vendor lock-in | **Adopted directly** as npm package `maplibre-gl` in `src/components/SupplierMap.tsx` with CARTO/OSM raster tiles. |
| `pgvector/pgvector` | PostgreSQL / MIT-compatible | Active | HNSW / IVFFlat cosine similarity vector search in PostgreSQL | **Adopted architecturally** in `docker-compose.yml` (`pgvector/pgvector:pg16`) and `DATABASE_SCHEMA.md`, paired with local 96-dim hashed cosine vector matching in `src/lib/matchingEngine.ts`. |
| `Kiranism/next-shadcn-dashboard-starter` | MIT | Active | Collapsible sidebar dashboard layout, RBAC workspace patterns, responsive analytics cards | **Pattern reference only** — adapted into Vite + React 19 + Tailwind v4 role-based Buyer/Supplier/Admin workspaces without Next.js lock-in. |
| `magicuidesign/magicui` | MIT (open-source core); Commercial (Pro) | Active | Micro-interaction patterns and clean layout transitions | **Pattern reference only** — avoided Pro assets and animation bloat to maintain strict B2B industrial visual restraint. |
| `arihantcodes/spectrum-ui` | Apache 2.0 | Active | Accessible Tailwind component primitives and data table ergonomics | **Pattern reference only** — built lean zero-pill Tailwind v4 primitives directly in INDIQ components. |
| `ImVylo/partsdesk` | Open source (check repo license before redistribution) | Niche / lightweight | Spare-parts inventory catalog layout, AI search UX patterns, technician wiki concepts | **Pattern reference only** — designed INDIQ's 15-category ISO/DIN technical specification schema and 8-stage matcher from scratch. |
| `Infraste03/B2B-Parts-Rec` | Research / academic (dataset hosted via Zenodo/GitHub) | Research benchmark | B2B industrial procurement recommendation framing (order history + co-occurrence signals) | **Research reference only** — did not redistribute external order datasets; built provenance-labeled synthetic Maharashtra demo workflows instead. |
| `VictorBauler/BearingDatasets` | MIT (code); underlying vibration datasets retain original academic licenses | Research repository | Standard bearing taxonomy & failure/maintenance context (e.g., deep groove 6205 series) | **Domain reference only** — used standard ISO 15 metric bearing geometry (`6205`, `6206`, `6305`, `6308`, etc.) without bundling large acoustic/vibration archives. |
