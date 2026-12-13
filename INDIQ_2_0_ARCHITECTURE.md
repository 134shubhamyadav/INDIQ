# INDIQ 2.0 — System Architecture

## 1. High-Level Topology
INDIQ 2.0 is a full-stack TypeScript single-page application paired with a hardened Node.js / Express API server and Google Cloud Firestore + Firebase Authentication.

```
Browser (React 19 + Vite + Tailwind CSS v4)
 ├── React Query (@tanstack/react-query) -> INDIQ Network & Organization APIs
 ├── TanStack Table (@tanstack/react-table v9) -> Verified 36-District Company Registry
 ├── Context Providers -> LocationProvider -> IndiqProvider -> DemoProvider -> CartProvider
 ├── Lazy-Loaded View Chunks -> Three.js (24 3D models), MapLibre GL, Recharts, Dashboards
 ├── Firebase Web SDK -> Auth (Google + Email/Password) & Firestore (20 multi-tenant collections)
 └── apiClient.ts (apiFetch) -> Attaches Firebase Bearer ID Token OR X-INDIQ-Demo-Session headers
         │
         ▼
Express 4 Server (server.ts, Port 3000)
 ├── Security Middleware -> Helmet-equivalent headers, rate limiters, strict Zod validation
 ├── Auth Middleware -> Firebase token verification (Identity Toolkit) + Admin email gate
 ├── Demo Sandbox Isolation -> Routes X-INDIQ-Demo-Session writes to in-memory demoSandboxState
 ├── Atomic Persistence -> src/lib/runtimeStore.ts -> data/indiq-runtime-state.json (tmp + rename)
 ├── Domain Engines -> 8-Stage Part Matching, Messy Register Parser, Gemini Spec Parser, SSRF Webhook Guard
 └── Health & Lifecycle -> GET /api/health, GET /api/ready, graceful SIGTERM/SIGINT shutdown
```

## 2. Frontend Architecture
- **Provider Hierarchy (`src/App.tsx`):** `ErrorBoundary` -> `QueryClientProvider` -> `LocationProvider` -> `IndiqProvider` -> `DemoProvider` -> `CartProvider` -> `IndiqShell`.
- **Cross-Account Cache Isolation:** `queryClient.clear()` executes automatically whenever `user?.uid` or `activeDemoAccount?.roleId` changes, preventing cached feed or organization records from crossing user/sandbox boundaries.
- **Code Splitting:** Every secondary route (`IndiqNetworkView`, `OrganizationOnboardingView`, `DistrictIntelligenceDashboard`, `Catalog3DExplorerView`, `BuyerDashboard`, `SupplierDashboard`, `AdminDashboard`, etc.) uses `React.lazy` + `Suspense`. Three.js, MapLibre GL, Recharts, Firebase, and Motion are split into dedicated vendor chunks.
- **Persistent Global Drawers:** `ProcurementCartDrawer`, `NotificationsDrawer`, `CommandPaletteModal` (`Cmd/Ctrl+K`), and `PartDetailModal` are mounted at shell level so users can add parts to cart or check notifications from both the public homepage and inside any workspace.

## 3. Backend API Surface (`server.ts`)
| Route Group | Key Endpoints | Auth / Isolation Policy |
|---|---|---|
| Health & Readiness | `GET /api/health`, `GET /api/ready` | Public |
| Matching & Parsers | `POST /api/parts/match`, `POST /api/specs/parse`, `POST /api/inventory/parse-messy` | Public read / rate-limited |
| Express Holds | `GET /api/express-holds`, `POST /api/express-holds`, `PATCH /api/express-holds/:id` | Mutations require verified user or Demo Session; `GET` strips raw `pickupOtp` |
| Urgent Broadcasts | `POST /api/alerts/broadcast` | Verified user or Demo Session; SSRF allowlist & private-IP DNS guard enforced even in demo |
| INDIQ Network | `GET/POST /api/network/posts`, `POST .../like`, `POST .../comments`, `POST .../report`, `POST .../moderate` | Writes require verified user or Demo Session; isolated per sandbox; moderation requires Admin |
| Organizations | `GET/POST /api/organizations`, `POST/PATCH /api/organizations/:id/verify` | Self-registration forces `pending_review`; verification requires Admin (or Demo Admin for demo orgs only) |
| Maharashtra 36-District DB | `GET /api/maharashtra-db/*`, `POST .../status`, `POST .../import-csv`, `GET .../export` | Public read & CSV/JSON export (formula-escaped); mutations strictly require Firebase Platform Admin |
| Demo Reset | `POST /api/demo/reset` | Only permitted inside active Demo Session; never modifies `data/indiq-runtime-state.json` |

## 4. Cloud Firestore Multi-Tenant Data Model (`firebase-blueprint.json`)
Database ID: `ai-studio-19ddee8b-5d54-49c3-b417-44b75aae121d`.
20 collections governed by deployed `firestore.rules` (validated with `eslint firestore.rules`, 0 errors):
- Core Marketplace: `users`, `suppliers`, `catalogParts`, `inventory`, `rfqs`, `quotations`, `orders`, `surplusRequests`, `savedParts`, `auditLogs`
- Maharashtra Intelligence: `maharashtraDistricts`, `districtProgress`, `industrialCompanies`, `districtImportJobs`, `duplicateReviewQueue`
- INDIQ 2.0 Multi-Tenant Extensions: `organizations`, `procurementCarts`, `networkPosts` (with `comments` subcollection), `networkFollows`, `notifications`

## 5. Runtime Persistence & Fault Tolerance
- Production server mutations (`expressHolds`, `networkPosts`, `organizations`) persist atomically via temp-file write + rename (`data/indiq-runtime-state.json`) in `src/lib/runtimeStore.ts`.
- Demo Sandbox sessions write exclusively to `demoSandboxState` in memory and can be reset cleanly via `POST /api/demo/reset`.
- Graceful shutdown handlers (`SIGTERM`, `SIGINT`) close the HTTP server cleanly before process exit.
