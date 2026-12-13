# INDIQ 2.0 — Industrial Intelligence & 3D Supply Chain Platform

INDIQ 2.0 is an industrial discovery, supplier verification, and 3D component catalog platform built for Maharashtra's 36-district manufacturing ecosystem.

---

## For Customers & Industrial Buyers

- **36-District Maharashtra Coverage**: Explore verified industrial suppliers and MIDC industrial areas across all 36 official Maharashtra districts.
- **Interactive 3D Part Catalog**: Inspect 24 procedural 3D industrial components (valves, pumps, bearings, gearboxes, motors, and conveyor systems) directly in the browser.
- **Supplier Provenance & Contact Transparency**: Every supplier record is tagged with verification level, operating status, and source provenance—no fabricated coordinates or synthetic contacts.
- **Urgent Alert & Board**: Track surplus inventory, urgent procurement needs, and district-level industrial intelligence.

---

## For Clients & Enterprise Partners

- **Data Integrity**: Automated validation suite (`npm run validate`) enforces 12 integrity rules across 397+ company records, 95 MIDC areas, and 36 Udyam records.
- **Security & Access Control**: Firebase Firestore security rules linted with `@firebase/eslint-plugin-security-rules`.
- **Flexible Deployment**:
  - **Vercel**: Pre-configured via `vercel.json` (`npm run build` -> `dist` with SPA routing). Set `GEMINI_API_KEY` and `APP_URL` in Vercel Environment Variables.
  - **Docker**: Containerized production setup via `Dockerfile` and `docker-compose.yml`.

---

## For Developers

### Prerequisites
- Node.js 22+
- npm

### Quick Start
```bash
# Install dependencies
npm install

# Configure environment
cp .env.example .env
# Set GEMINI_API_KEY and APP_URL in .env

# Start development server
npm run dev
```

### Available Scripts
| Script | Description |
| :--- | :--- |
| `npm run dev` | Start Express + Vite dev server (`tsx server.ts`) |
| `npm run build` | Build production frontend bundle (`vite build`) |
| `npm run lint` | Run TypeScript typecheck (`tsc --noEmit`) |
| `npm run lint:rules` | Lint `firestore.rules` |
| `npm run validate` | Run 12-point dataset & 3D catalog integrity suite |
| `npm test` | Run Vitest unit & security tests |

### Documentation
- [Architecture](ARCHITECTURE.md) & [INDIQ 2.0 Architecture](INDIQ_2_0_ARCHITECTURE.md)
- [Product Spec](INDIQ_2_0_PRODUCT_SPEC.md)
- [Database Schema](DATABASE_SCHEMA.md) & [Database Documentation](DATABASE_DOCUMENTATION.md)
- [Deployment Guide](INDIQ_DEPLOYMENT_GUIDE.md)
- [Security Spec](security_spec.md)
