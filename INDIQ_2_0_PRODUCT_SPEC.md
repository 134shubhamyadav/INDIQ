# INDIQ 2.0 — Product Specification

## 1. Product Positioning
**Headline:** India's Industrial Network. One Connected Platform.

INDIQ 2.0 connects manufacturing plants, maintenance leads, procurement managers, industrial spare-parts dealers, OEM manufacturers, and local repair workshops across all **36 official Maharashtra districts** and **95 mapped MIDC industrial areas**. It solves acute factory line-down delays by combining GPS-radius spare discovery, 2D dimension blueprints, 3D procedural component inspection, multi-line B2B procurement carts, 45-minute Gate-Pass OTP express holds, self-service organization onboarding, and an industry-only social network.

## 2. Target Personas & Multi-Tenant Roles
| Role | Primary Workflows | Workspace Scope |
|---|---|---|
| Industrial Buyer / Maintenance Lead | GPS radius search (5–100 km), 8-stage spec matching, 2D blueprint & 3D assembly inspection, 45-min Express Hold, urgent downtime broadcasts | Buyer Workspace + INDIQ Network |
| Plant Procurement Manager | Multi-line B2B Procurement Cart, Save for Later, consolidated RFQ dispatch, supplier quote comparison, PO tracking, surplus transfer requests | Buyer Workspace + Procurement Cart |
| Spare Parts Dealer / Supplier | Live CSV / messy register stock ingestion, incoming RFQ response, quotation builder, order dispatch, INDIQ Network product launches | Supplier Workspace |
| OEM Component Manufacturer | Catalog publishing, technical spec matching, direct private quotes from INDIQ Network RFQ discussions | Supplier Workspace |
| Repair & Rewind Workshop | Local breakdown recovery support, seal/bearing reconditioning holds, corridor availability updates | Supplier Workspace |
| Organization Admin | Self-service factory/supplier profile registration, multi-location plant units, capability & certification management | Organization Onboarding + Workspace |
| Platform Governance Admin | Verification queue (`pending_review` -> `verified`/`rejected`), 36-district LGD quality audit, duplicate resolution, network moderation | Admin Governance Dashboard |

## 3. Core Modules Delivered in INDIQ 2.0
1. **GPS-Aware Spare Discovery & 8-Stage Matching Engine:** Searches **174 catalog spare parts** across **6 plant departments** (Ash Handling Plant, Process Valves & Piping, Rotating Equipment, Electrical/Hydraulics/Pneumatics, Material Handling, Boiler/Steam/Utility) with studio photography and exact 2D orthographic dimension blueprints.
2. **B2B Procurement Cart & Multi-Line RFQ Workflow:** Persistent slide-over cart supporting guest `localStorage` persistence, automatic merge/sync to Cloud Firestore upon sign-in, MOQ validation, per-line engineering notes, Save for Later, district delivery selection across all 36 districts, and one-click multi-line RFQ creation.
3. **INDIQ Industrial Network (`IndiqNetworkView`):** Industry-only feed powered by `@tanstack/react-query` featuring post categories (`rfq_request`, `breakdown_help`, `product_launch`, `capacity_available`, `update`), all-36 district filtering, search, likes, bookmarks, structured clarification threads, follow organizations, moderation reporting, and direct "Submit Private Quote" handoff.
4. **Self-Service Organization Registration & Verification (`OrganizationOnboardingView`):** Multi-location industrial unit onboarding with live completeness scoring (0–100%). Every submission enters `pending_review` strictly on the server—never auto-verified—and requires Platform Admin approval.
5. **Enterprise Auth + Isolated 7-Role Demo Sandbox:** Firebase Google & Email/Password authentication with automated verification emails and password resets, paired with 7 documented sandbox demo roles (`INDIQ-DEMO-2026`) that execute in an isolated runtime state and never touch production records.
6. **45-Minute Line-Down Express Hold & Gate-Pass OTP:** Counter hold workflow with server-enforced finite state machine (`requested` -> `confirmed_held` -> `runner_dispatched` -> `picked_up_line_restored`), masked OTPs on list endpoints (`INDQ-****`), and one-time OTP verification at counter pickup.
7. **Interactive 3D Mechanical Assemblies (`Industrial3DCanvas`):** 24 lazy-loaded procedural Three.js mechanical assemblies (124 sub-components) with PBR studio IBL, raycasted part selection, exploded view slider, projected 3D labels, Fullscreen inspection toggle, and `H` keyboard HUD toggle.
8. **36-District Maharashtra Intelligence Registry:** TanStack Table sortable/paginated company directory backed by provenance-tracked verification levels (L0–L6), MIDC area registry, Udyam MSME placeholder tracking (zero fabrication), and duplicate review queue.

## 4. Zero-Fabrication & Honesty Principles
- All 397 real industrial company records across 36 districts carry source URLs, verification levels, and batch observation dates; 0 coordinates are fabricated (`lat/lng` remain `null` until officially geocoded).
- Demo accounts, demo suppliers, and sandbox posts are explicitly labeled and strictly isolated from production Firestore collections and persistent server files.
