# INDIQ 2.0 — UI/UX Design System & Accessibility Specification

## 1. Visual Identity & Color Architecture
INDIQ 2.0 uses a high-contrast industrial drafting aesthetic designed for bright shop-floor tablets and dark control-room monitors alike:
- **Light Surface Palette:** Warm technical paper background `#F4F4F2`, crisp card surfaces `#FFFFFF`, primary ink `#09090B`, muted technical labels `#52525B`, subtle hairline dividers `rgba(9, 9, 11, 0.10)`.
- **Dark Surface Palette:** Deep anodized charcoal `#09090B`, elevated control cards `#111317`, primary ink `#F4F4F2`, muted labels `#A1A1AA`, hairline borders `rgba(244, 244, 242, 0.12)`.
- **Primary Signal Accent:** Industrial volt-lime `#B8F34A` paired exclusively with dark ink `#09090B` (high contrast ratio > 12:1) for primary CTAs, active inspection callouts, and key metrics.

## 2. Typography & Numeric Discipline
- **Editorial Display (`font-editorial` / `font-display`):** Tight-tracked headings (`-0.025em`) for clear visual hierarchy on the public homepage (`"India's Industrial Network. One Connected Platform."`) and workspace headers.
- **Technical Monospace (`font-mono` + `tabular-nums`):** Enforced across SKUs, MPNs, bore/flange dimensions, distances (km), pickup ETAs (minutes), INR currency values, LGD district codes, and pagination counters so columns never jitter on live updates.

## 3. Layout, Navigation & Component Grammar
- **3-Zone Top Navigation Bar (`64px`):** Brand lockup + focused navigation links (`Find Spares`, `INDIQ Network`, `Nearby Hub`, `Nearby Map`, `Register Org`) + utility controls (`⌘K` Command Search, Procurement Cart badge, Notifications Bell badge, Light/Dark toggle, Workspace/Sign In button). Admin governance links are strictly hidden from non-admin users.
- **Demo Sandbox Banner:** Whenever a user launches any of the 7 seeded sandbox roles, a high-visibility dark top banner identifies the active role, confirms production database isolation, and offers 1-click `Reset Demo` and `Exit Demo`.
- **Slide-Over Drawers:** `ProcurementCartDrawer` (multi-line quantities, MOQ checks, Save for Later, consolidated RFQ checkout) and `NotificationsDrawer` (All/Unread filter, Mark All Read, workspace deep links) slide smoothly without losing page scroll context.
- **Reusable Enterprise Grid (`DataTable.tsx`):** Powered by `@tanstack/react-table` v9 with sortable column headers, global filter input, toggleable column visibility menu, rows-per-page selector (`10 / 20 / 50`), and keyboard-accessible pagination controls.
- **Interactive 3D Viewport (`Industrial3DCanvas.tsx`):** Clean dark/light studio frame with raycasted sub-component inspection, exploded assembly slider, projected callout labels, **Fullscreen toggle** (`Maximize2`/`Minimize2`), and **`H` keyboard shortcut** to hide/show HUD overlays cleanly (ignored while typing in inputs).

## 4. Accessibility & Motion Safety
- All drawers, modals, icon buttons, search fields, and selects include explicit `aria-label` or associated `<label>` attributes.
- Reduced-motion preference (`useReducedMotion()` from `motion/react`) disables slide/fade motion and switches scroll navigation from smooth to instant.
- Keyboard shortcuts: `Cmd/Ctrl+K` opens the global Command Palette; `H` toggles 3D HUD visibility; `Esc` closes modals and drawers.
- Zero `window.alert` or `window.open` calls; all feedback renders through accessible inline messages and dismissible toasts.
