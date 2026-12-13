# INDIQ 2.0 — Open-Source Architecture & Dependency Evaluation

Every library adopted in INDIQ 2.0 was evaluated for license compatibility, bundle weight, maintenance health, TypeScript quality, and security posture (`bun audit`: **0 vulnerabilities across 541 packages**).

## 1. Core Stack & Library Selection Rationale
| Package | Version | License | Role in INDIQ 2.0 | Why Selected |
|---|---:|---|---|---|
| `react` / `react-dom` | `19.0.0` | MIT | UI runtime | Modern concurrent rendering, clean lazy loading & hooks |
| `typescript` | `~5.8.2` | Apache-2.0 | Type safety | Full end-to-end strict typing across frontend, backend & tests (`0` `tsc --noEmit` errors) |
| `tailwindcss` | `4.1.14` | MIT | Design system & layout | Zero-runtime CSS utility architecture with dark/light parity |
| `@tanstack/react-query` | `^5.108.7` | MIT | Server-state caching & mutations | Powers INDIQ Network feed & Organization Onboarding with automatic invalidation & cross-session cache clearing |
| `@tanstack/react-table` | `^9.3.1` | MIT | Headless enterprise data grid | Powers reusable `DataTable` component (sorting, filtering, column visibility, pagination) in the 36-District Registry |
| `three` | `^0.183.2` | MIT | 3D mechanical visualization | Powers 24 lazy-loaded procedural industrial assemblies with PBR studio IBL & explicit GPU disposal |
| `maplibre-gl` | `^5.23.0` | BSD-3-Clause | Interactive industrial map | Open-source WebGL vector map without proprietary per-load billing lock-in |
| `motion` | `^12.23.24` | MIT | Micro-interactions & drawers | Accessible reduced-motion-aware view and drawer transitions |
| `recharts` | `^3.8.1` | MIT | Governance & cluster charts | Responsive SVG charts for district quality and recovery analytics |
| `lucide-react` | `^0.546.0` | ISC | Iconography | Tree-shakable crisp industrial icon set (7.9 KB gzip) |
| `express` | `^4.21.2` | MIT | Backend API & SSR host | Proven, lightweight HTTP server for API proxies, auth gates & static serving |
| `zod` | `^4.3.6` | MIT | Schema validation | Strict runtime validation on all API request payloads |
| `firebase` | `^12.11.0` | Apache-2.0 | Auth & Firestore persistence | Real Google + Email/Password Auth and multi-tenant Cloud Firestore with deployed security rules |
| `vitest` | `^5.1.2` | MIT | Automated test runner | Fast TypeScript-native unit & security invariant test execution |

## 2. Rejected / Deferred Open-Source Patterns
- **Heavy UI Component Frameworks (MUI / Ant Design):** Rejected to keep visual identity distinct, lightweight, and consistent with INDIQ's technical engineering aesthetic.
- **Unvetted Third-Party Social Feed Templates:** Rejected in favor of a purpose-built industry-only network (`IndiqNetworkView`) enforcing strict RFQ/breakdown/surplus schemas and zero off-topic consumer noise.
- **Client-Side Secret/AI Key Storage:** Rejected; Gemini spec parsing runs strictly server-side with zero-cost deterministic fallback when `GEMINI_API_KEY` is absent.

## 3. Supply Chain Verification
- Executed `bun audit v1.4.5`: **0 known vulnerabilities found across 541 installed packages**.
- All runtime and dev dependencies carry permissive OSI-approved licenses (`MIT`, `Apache-2.0`, `BSD-3-Clause`, `ISC`).
