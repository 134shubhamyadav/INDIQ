# INDIQ 2.0 — Engineering Transformation & Remediation Log

Chronological record of all architectural upgrades, security remediations, and feature implementations completed during the INDIQ 2.0 transformation.

## Phase 1: Backend Security, Persistence & API Hardening
- **Atomic File-Backed Runtime Store (`src/lib/runtimeStore.ts`):** Added write-through temp-file + atomic rename persistence (`data/indiq-runtime-state.json`) for production Express Holds, INDIQ Network posts, and Organization registrations, with 4 grounded demo network posts.
- **OTP Exposure Remediation (`server.ts`, `src/lib/runtimeStore.ts`, `src/components/ClusterPilotHubView.tsx`):** Eliminated raw `pickupOtp` exposure on `GET /api/express-holds` via `sanitizeHoldForList()`, returning `pickupOtpMasked: "INDQ-****"` while retaining one-time OTP return on `POST /api/express-holds` and requiring OTP entry at counter pickup.
- **Server-Side Auth & Demo Sandbox Isolation (`server.ts`, `src/lib/apiClient.ts`):** Created unified `apiFetch()` client attaching Firebase Bearer ID tokens or `X-INDIQ-Demo-Session` sandbox headers. Locked all mutating Express endpoints behind `requireVerifiedUserOrDemo`, routing demo traffic exclusively to isolated in-memory `demoSandboxState` with `POST /api/demo/reset`.
- **SSRF Enforcement Even in Demo (`server.ts`):** Enforced full `validateSafeWebhookUrl()` checks on `POST /api/alerts/broadcast` across both production and demo sessions.
- **Health & Graceful Shutdown (`server.ts`):** Upgraded `/api/health` to v2.0.0 (reporting 36 districts), added `/api/ready`, and registered `SIGTERM`/`SIGINT` graceful shutdown handlers.

## Phase 2: Multi-Tenant Firestore Schema & Rules Deployment
- **Expanded Blueprint (`firebase-blueprint.json`):** Added 5 multi-tenant collections (`organizations`, `procurementCarts`, `networkPosts` + `comments`, `networkFollows`, `notifications`) for 20 total collections.
- **Hardened & Deployed Security Rules (`firestore.rules`):** Added ownership, schema, immutability, and admin rules for all new collections, verified with `npm run lint:rules` (0 errors), and deployed live via `deploy_firebase`.
- **Firestore Client Services (`src/lib/firestoreService.ts`):** Added `fetchProcurementCart`, `saveProcurementCart`, `fetchNotifications`, `createNotification`, and `markNotificationRead`.

## Phase 3: Enterprise Authentication & 7-Role Demo Sandbox
- **Firebase Auth Expansion (`src/lib/firebase.ts`, `src/components/AuthOnboardingView.tsx`):** Added Email/Password sign-in, self-service registration with automatic verification email dispatch, verification resend banner, and password reset flow alongside Google Sign-In.
- **7-Role Isolated Demo Sandbox (`src/context/DemoContext.tsx`):** Implemented 7 documented sandbox roles (`industrial_buyer`, `procurement_manager`, `supplier`, `manufacturer`, `repair_shop`, `org_admin`, `platform_admin_sandbox`) using `INDIQ-DEMO-2026`, with 1-click launch, credential login, and live top sandbox banner with Reset/Exit controls.

## Phase 4: B2B Procurement Cart & Notifications Center
- **Cart State & Persistence (`src/context/CartContext.tsx`):** Built guest `localStorage` persistence that automatically merges with Cloud Firestore on login, MOQ support, Save for Later, and one-click multi-line RFQ creation.
- **UI Drawers (`src/components/ProcurementCartDrawer.tsx`, `src/components/NotificationsDrawer.tsx`):** Built slide-over B2B Cart and Notifications drawers accessible from both landing and workspace headers.
- **Cart Integration (`src/components/PartDiscoveryView.tsx`, `src/components/PublicLanding.tsx`, `src/components/ActionModals.tsx`):** Added Add-to-Cart buttons across part discovery cards, featured homepage spares, and part detail modals.

## Phase 5: INDIQ Industrial Network & Self-Service Organization Onboarding
- **INDIQ Network (`src/components/IndiqNetworkView.tsx`):** Built `@tanstack/react-query`-powered industry feed with tabs, all-36 district filtering, search, post composer, likes, bookmarks, clarification comments, follow orgs, report moderation, and "Submit Private Quote" handoff.
- **Organization Onboarding (`src/components/OrganizationOnboardingView.tsx`):** Built multi-location factory/supplier/workshop registration with live 0–100% completeness meter, server-enforced `pending_review` anti-spoofing, and Admin approval controls.

## Phase 6: Landing Page, 3D Inspection, TanStack Table & App Shell
- **Public Landing (`src/components/PublicLanding.tsx`):** Updated positioning (`"India's Industrial Network. One Connected Platform."`), added verified 36/95/397/174 stats strip, Cart actions, and INDIQ Network & Organization Onboarding sections.
- **3D Viewer (`src/components/three/Industrial3DCanvas.tsx`):** Added Fullscreen toggle (`Maximize2`/`Minimize2`) and `H` keyboard shortcut HUD toggle.
- **Enterprise Table (`src/components/DataTable.tsx`, `src/components/DistrictIntelligenceDashboard.tsx`):** Created reusable `@tanstack/react-table` v9 `DataTable` (sorting, filtering, column visibility, pagination) and integrated it into the 36-District Verified Companies Explorer.
- **App Shell (`src/App.tsx`, `src/components/CommandPaletteModal.tsx`):** Wired `QueryClientProvider` (with automatic cache clearing on account/demo switch), `DemoProvider`, `CartProvider`, Cart & Notification header triggers, Demo Sandbox banner, and lazy-loaded routes.

## Phase 7: DevOps, Automated Tests & Documentation
- Added `/.github/workflows/ci.yml`, multi-stage `/Dockerfile`, `/tests/indiq.test.ts` (7/7 passing), upgraded `/scripts/verifyApiAndSecurity.ts` (9/9 passing), and authored all 10 architecture, data, security, design, testing, deployment, and audit documents.
