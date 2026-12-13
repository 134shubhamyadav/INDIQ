<div align="center">

<!-- Animated Hero Banner -->
<img src="https://capsule-render.vercel.app/api?type=waving&color=0:0f172a,50:1e3a8a,100:0284c7&height=220&section=header&text=INDIQ&fontSize=72&fontColor=ffffff&animation=fadeIn&fontAlignY=38&desc=Industrial%20Intelligence%20%26%203D%20Supply%20Chain%20Platform&descAlignY=62&descSize=18" width="100%" alt="INDIQ Banner" />

<!-- Animated Typing SVG -->
<a href="https://github.com/134shubhamyadav/INDIQ">
  <img src="https://readme-typing-svg.demolab.com?font=JetBrains+Mono&weight=600&size=20&duration=3000&pause=1000&color=38BDF8&center=true&vCenter=true&width=720&lines=36+Maharashtra+Districts+%E2%80%A2+397%2B+Verified+Suppliers;24+Interactive+3D+Industrial+CAD+Components;Real-Time+MIDC+Cluster+%26+Surplus+Inventory+Intelligence;Zero+Fabricated+Coordinates+%E2%80%A2+100%25+Provenance+Audited" alt="INDIQ Capabilities" />
</a>

<br/>

<!-- Status & Tech Badges -->
![TypeScript](https://img.shields.io/badge/TypeScript-5.x-3178C6?style=for-the-badge&logo=typescript&logoColor=white)
![React](https://img.shields.io/badge/React-19-61DAFB?style=for-the-badge&logo=react&logoColor=black)
![Three.js](https://img.shields.io/badge/Three.js-3D%20Engine-000000?style=for-the-badge&logo=threedotjs&logoColor=white)
![MapLibre](https://img.shields.io/badge/MapLibre-GIS-396CB2?style=for-the-badge&logo=mapbox&logoColor=white)
![Vite](https://img.shields.io/badge/Vite-8.4-646CFF?style=for-the-badge&logo=vite&logoColor=white)
![Firebase](https://img.shields.io/badge/Firebase-Firestore-FFCA28?style=for-the-badge&logo=firebase&logoColor=black)
![Vercel](https://img.shields.io/badge/Vercel-Ready-000000?style=for-the-badge&logo=vercel&logoColor=white)

</div>

---

## What is **INDIQ**?

**INDIQ** is a next-generation industrial intelligence, supplier discovery, and interactive 3D component catalog platform engineered for **Maharashtra's 36-district manufacturing ecosystem**.

---

## For Customers & Industrial Buyers

<table>
  <tr>
    <td width="50%" valign="top">
      <h3>Interactive 3D Part Explorer</h3>
      <p>Inspect <b>24 procedural 3D industrial components</b>—valves, slurry pumps, precision bearings, gearboxes, motors, and conveyor systems—with real-time orbit, cutaway inspection, and GPU memory management.</p>
    </td>
    <td width="50%" valign="top">
      <h3>36-District Maharashtra GIS</h3>
      <p>Navigate all <b>36 official Maharashtra districts</b> (LGD State Code 27) and <b>95 MIDC industrial areas</b> across 7 classifications with MapLibre GL vector mapping.</p>
    </td>
  </tr>
  <tr>
    <td width="50%" valign="top">
      <h3>Verified Supplier Provenance</h3>
      <p>Browse <b>397+ industrial companies</b> with strict verification levels, operating status, and source URLs. Zero fabricated coordinates or synthetic contacts.</p>
    </td>
    <td width="50%" valign="top">
      <h3>Urgent Alerts & Surplus Board</h3>
      <p>Discover surplus warehouse inventory, urgent procurement RFQs, and district-level supply chain bottlenecks in real time.</p>
    </td>
  </tr>
</table>

---

## For Clients & Enterprise Partners

- **12-Point Automated Data Integrity**: Every dataset update is verified by `npm run validate` across 36 districts, 397 companies, 95 MIDC areas, and 36 Udyam records.
- **Enterprise Security**: Firestore security rules are continuously linted with `@firebase/eslint-plugin-security-rules`.
- **Cloud-Native Deployment**:
  - **Vercel**: Pre-configured via `vercel.json` (`npm run build` -> `dist` with SPA routing). Set `GEMINI_API_KEY` and `APP_URL` in Vercel Environment Variables.
  - **Docker**: Production-ready containerization via `Dockerfile` and `docker-compose.yml`.

### System Architecture

```mermaid
flowchart LR
    U["Industrial Buyer / Supplier"] --> UI["React 19 + Tailwind CSS"]
    UI --> GIS["MapLibre GL (36 Districts / 95 MIDC)"]
    UI --> 3D["Three.js Procedural 3D Engine (24 Models)"]
    UI --> API["Express + Vite Server"]
    API --> DB["Firebase Firestore + Security Rules"]
    API --> VAL["12-Point Data Integrity Suite"]
```

---

## For Developers

### Quick Start

```bash
# 1. Clone the repository
git clone https://github.com/134shubhamyadav/INDIQ.git
cd INDIQ

# 2. Install dependencies
npm install

# 3. Configure environment
cp .env.example .env
# Set GEMINI_API_KEY and APP_URL in .env

# 4. Start development server
npm run dev
```

### Scripts Reference

| Command | Purpose |
| :--- | :--- |
| `npm run dev` | Start Express + Vite dev server (`tsx server.ts`) |
| `npm run build` | Build production bundle (`vite build`) |
| `npm run lint` | Run TypeScript typecheck (`tsc --noEmit`) |
| `npm run lint:rules` | Lint `firestore.rules` |
| `npm run validate` | Run 12-point dataset & 3D catalog integrity suite |
| `npm test` | Run Vitest unit & security test suite |

### Documentation Index

- [Architecture](ARCHITECTURE.md) & [System Architecture](INDIQ_2_0_ARCHITECTURE.md)
- [Product Specification](INDIQ_2_0_PRODUCT_SPEC.md)
- [Database Schema](DATABASE_SCHEMA.md) & [Database Documentation](DATABASE_DOCUMENTATION.md)
- [Deployment Guide](INDIQ_DEPLOYMENT_GUIDE.md)
- [Security Specification](security_spec.md)

---

<div align="center">
  <img src="https://capsule-render.vercel.app/api?type=waving&color=0:0284c7,50:1e3a8a,100:0f172a&height=100&section=footer" width="100%" alt="INDIQ Footer" />
</div>
