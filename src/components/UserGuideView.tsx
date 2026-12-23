import { useMemo, useState } from 'react';
import {
  ArrowRight,
  BookOpen,
  Box,
  Compass,
  Factory,
  FileText,
  Layers,
  Package,
  QrCode,
  Search,
  ShieldCheck,
  Truck,
  Wrench,
  Zap,
} from 'lucide-react';
import type { IndiqModuleId } from '../types/network';
import type { CommandView } from './CommandPaletteModal';

interface UserGuideViewProps {
  onNavigate: (view: CommandView) => void;
  onOpenNetworkModule: (moduleId: IndiqModuleId, rawQuery?: string) => void;
}

type GuideRoleId = 'maintenance' | 'buyer' | 'supplier' | 'logistics';

const ROLE_PLAYBOOKS: Record<
  GuideRoleId,
  {
    id: GuideRoleId;
    label: string;
    audience: string;
    goal: string;
    steps: Array<{
      step: string;
      title: string;
      detail: string;
      actionLabel: string;
      action: () => { type: 'view'; target: CommandView } | { type: 'module'; target: IndiqModuleId };
    }>;
  }
> = {
  maintenance: {
    id: 'maintenance',
    label: 'Maintenance Engineer',
    audience: 'Shop-floor shift engineers, plant heads, and breakdown mechanics',
    goal: 'Restore a stopped machine in minutes using verified specs, nearby spares, or specialist repair teams.',
    steps: [
      {
        step: '01',
        title: 'Scan machine QR tag or describe the broken part',
        detail:
          'At 2 AM on the shop floor, open Machine QR Tags or LineDown Intelligence. Type Hinglish notes (e.g. "200mm dome valve shaft aur 2 inch guide toot gaya"), upload a nameplate photo, or attach a PDF drawing.',
        actionLabel: 'Open LineDown Intelligence',
        action: () => ({ type: 'view', target: 'linedown' }),
      },
      {
        step: '02',
        title: 'Inspect hard-constraint compatibility & 3D/2D fitment',
        detail:
          'Review extracted bore, outer diameter, seal type (2RS vs ZZ), voltage, and pressure specs. Incompatible substitutes are blocked before dispatch.',
        actionLabel: 'Inspect 3D & 2D Assemblies',
        action: () => ({ type: 'view', target: 'catalog3d' }),
      },
      {
        step: '03',
        title: 'Place a 45-minute Express Hold or dispatch repair',
        detail:
          'Reserve verified nearby MIDC stock with an OTP gate pass for runner pickup, or use SERVICEGRAPH to locate hydraulic, motor, and spindle repair workshops.',
        actionLabel: 'Open Repair Network',
        action: () => ({ type: 'module', target: 'servicegraph' }),
      },
    ],
  },
  buyer: {
    id: 'buyer',
    label: 'Procurement Manager',
    audience: 'Industrial buyers, plant purchase desks, and store managers',
    goal: 'Consolidate spares, compare competing quotes with transparent provenance, and export GST-ready POs.',
    steps: [
      {
        step: '01',
        title: 'Search once with Unified Intent Search',
        detail:
          'Type what you need in plain English (part SKU, CNC machining job, unused factory stock, or corridor freight). INDIQ automatically routes your query to the right module.',
        actionLabel: 'Open Network Hub',
        action: () => ({ type: 'module', target: 'capacityx' }),
      },
      {
        step: '02',
        title: 'Audit suppliers with TRUSTMESH before awarding POs',
        detail:
          'Check every partner breakdown to separate Verified Facts (official directory, GST docs) from Supplier-Declared claims and unavailable fields.',
        actionLabel: 'Open TRUSTMESH Ledger',
        action: () => ({ type: 'module', target: 'trustmesh' }),
      },
      {
        step: '03',
        title: 'Manage multi-line Cart RFQs, quotes & Tally exports',
        detail:
          'Combine spares from all 6 plant departments in the Procurement Cart, send bulk RFQs, compare quotes, run gate QC checks, and download GST/Tally CSV PO files.',
        actionLabel: 'Open Buyer Workspace',
        action: () => ({ type: 'view', target: 'workspace' }),
      },
    ],
  },
  supplier: {
    id: 'supplier',
    label: 'Workshop & Supplier',
    audience: 'OEM dealers, CNC/VMC machine shops, fabrication jobbers, and surplus holders',
    goal: 'Turn idle machine hours, slow-moving spares, and open stock into qualified local RFQs.',
    steps: [
      {
        step: '01',
        title: 'Register your organization & publish capabilities',
        detail:
          'Submit your company KYC profile once and add your CNC, VMC, laser, welding, casting, or grinding envelope (±mm tolerance and supported alloys) to power both CAPACITYX and JOBBRIDGE.',
        actionLabel: 'Register Organization',
        action: () => ({ type: 'view', target: 'register-org' }),
      },
      {
        step: '02',
        title: 'Upload stock sheets or list excess raw materials',
        detail:
          'Paste messy WhatsApp/Excel stock lists into the Supplier CSV Digitizer or publish unused sealed spares and SS/EN19 offcuts on SURPLUSX.',
        actionLabel: 'List on SURPLUSX',
        action: () => ({ type: 'module', target: 'surplusx' }),
      },
      {
        step: '03',
        title: 'Respond within SLA countdown & lock quotes',
        detail:
          'Track live SLA countdown badges on incoming urgent RFQs in Seller Stock & Quotes, confirm exact shelf availability, and issue binding quotes.',
        actionLabel: 'Open Seller Workspace',
        action: () => ({ type: 'view', target: 'workspace' }),
      },
    ],
  },
  logistics: {
    id: 'logistics',
    label: 'Fleet & Logistics',
    audience: 'MIDC freight operators, tempo runners, and return-load hauliers',
    goal: 'Fill spare truck bed capacity along Maharashtra industrial corridors with verified factory loads.',
    steps: [
      {
        step: '01',
        title: 'List truck bed capacity & return-load corridors',
        detail:
          'Publish vehicle payload limits (1.2T pickup to 25T trailer), bed dimensions (L × W × H mm), and open return-load availability between Pune, Nashik, Thane, Nagpur, and Kolhapur.',
        actionLabel: 'Open LOADMESH',
        action: () => ({ type: 'module', target: 'loadmesh' }),
      },
      {
        step: '02',
        title: 'Match cargo tonnage and dimensions before quoting',
        detail:
          'LOADMESH validates cargo weight and bed dimensions automatically and shows straight-line corridor estimates so only fit vehicles quote.',
        actionLabel: 'View Freight RFQs',
        action: () => ({ type: 'module', target: 'loadmesh' }),
      },
    ],
  },
};

const MODULE_CARDS: Array<{
  id: IndiqModuleId | 'linedown';
  code: string;
  name: string;
  purpose: string;
  exampleQuery: string;
  icon: typeof Search;
}> = [
  {
    id: 'partdna',
    code: 'PARTDNA',
    name: 'Spare Parts & Hard Compatibility',
    purpose:
      'Find exact industrial spares by SKU, dimensions, nameplate photo, or PDF drawing with strict mismatch blocking (seal type, bore, voltage, kW, DN pressure).',
    exampleQuery: '5 HP motor near Bhandup',
    icon: Search,
  },
  {
    id: 'capacityx',
    code: 'CAPACITYX',
    name: 'Manufacturing Capacity Network',
    purpose:
      'Find factories and CNC/foundry centers with open weekly machine hours, batch tolerances (±mm), and verified dimensional work envelopes.',
    exampleQuery: 'Batch CNC turning SS316 400mm Chakan',
    icon: Factory,
  },
  {
    id: 'jobbridge',
    code: 'JOBBRIDGE',
    name: 'Custom Job-Work & Fabrication',
    purpose:
      'Shares the unified capability graph with CAPACITYX for laser/plasma cutting, TIG/MIG welding, sheet metal bending, grinding, and heat treatment.',
    exampleQuery: 'CNC workshop in Chakan with stainless steel machining capability',
    icon: Layers,
  },
  {
    id: 'surplusx',
    code: 'SURPLUSX',
    name: 'Dead-Stock & Raw Material Exchange',
    purpose:
      'Buy or liquidate unused sealed MRO spares, excess stainless/alloy steel plates, and slow-moving factory inventory within the same MIDC cluster.',
    exampleQuery: 'Unused industrial bearings available in Pune',
    icon: Package,
  },
  {
    id: 'servicegraph',
    code: 'SERVICEGRAPH',
    name: 'Repair Triage & Technician Dispatch',
    purpose:
      'Log machine fault symptoms for an advisory safety checklist (not a final diagnosis) and dispatch hydraulic, motor, gearbox, or PLC specialists.',
    exampleQuery: 'Emergency hydraulic repair technician',
    icon: Wrench,
  },
  {
    id: 'loadmesh',
    code: 'LOADMESH',
    name: 'Freight & Return-Load Capacity',
    purpose:
      'Match cargo tonnage and dimensions against MIDC corridor trucks and shared return loads. Clearly marks straight-line distance estimates (no fake GPS).',
    exampleQuery: 'Transport for 2 tonnes from Bhosari to Nashik',
    icon: Truck,
  },
  {
    id: 'trustmesh',
    code: 'TRUSTMESH',
    name: 'Evidence-Backed Verification Ledger',
    purpose:
      'Separates Verified Facts (directory, GST, corroborated sites), Supplier-Declared capabilities, Platform metrics, and Unavailable data.',
    exampleQuery: 'Audit supplier verification evidence',
    icon: ShieldCheck,
  },
];

const FAQ_ENTRIES = [
  {
    q: 'What does INDIQ stand for and who is it built for?',
    a: 'INDIQ is an Industrial Intelligence Network ("Find. Match. Manufacture. Repair. Move.") built for factories, maintenance teams, machine shops, suppliers, repair workshops, and logistics providers across all 36 districts of Maharashtra.',
  },
  {
    q: 'How can I explore the platform right away without creating an account?',
    a: 'Open "Sign In" and launch any of the 7 Demo Sandbox roles (Industrial Buyer, Purchase Manager, Supplier, Manufacturer, Repair Shop, Org Admin). Your actions run in an isolated memory sandbox so you can test RFQs, quotes, 45m pickup holds, and capability listings safely.',
  },
  {
    q: 'What is the difference between Verified Directory Records and Demo Sandbox entries?',
    a: 'Real Maharashtra industrial companies (397 profiles across 36 districts / 95 MIDC zones) are labeled as verified directory or website-only records with zero fabricated stock. Demonstration suppliers, sample stock counts, and starter capability nodes carry an explicit "Demo Sandbox" label.',
  },
  {
    q: 'How does the AI/Unified Search avoid recommending the wrong spare part or workshop?',
    a: 'INDIQ uses hard engineering gates. If a bearing seal differs (2RS rubber vs ZZ metal shield), bore/OD differs, tolerance requested (±0.002 mm) is tighter than a CNC shop supports (±0.01 mm), or cargo exceeds truck payload, the candidate is explicitly rejected with exact reasons rather than hidden.',
  },
  {
    q: 'Does SERVICEGRAPH automatically diagnose broken machines?',
    a: 'No. SERVICEGRAPH provides advisory symptom categorization and LOTO inspection checklists to speed up workshop dispatch. Always perform physical inspection and lockout-tagout on the shop floor.',
  },
  {
    q: 'Can we print QR code stickers for machines on our shop floor?',
    a: 'Yes. Open "Machine QR Tags" to view or generate printable QR asset tags for critical plant machines. Scanning a sticker opens the exact spare BOM, 2D/3D drawings, and nearby open suppliers offline or online.',
  },
];

export function UserGuideView({ onNavigate, onOpenNetworkModule }: UserGuideViewProps) {
  const [selectedRole, setSelectedRole] = useState<GuideRoleId>('maintenance');
  const [faqFilter, setFaqFilter] = useState('');

  const activePlaybook = ROLE_PLAYBOOKS[selectedRole];

  const filteredFaqs = useMemo(() => {
    const q = faqFilter.trim().toLowerCase();
    if (!q) return FAQ_ENTRIES;
    return FAQ_ENTRIES.filter(
      (item) => item.q.toLowerCase().includes(q) || item.a.toLowerCase().includes(q)
    );
  }, [faqFilter]);

  const handleTrigger = (action: () => { type: 'view'; target: CommandView } | { type: 'module'; target: IndiqModuleId }) => {
    const res = action();
    if (res.type === 'view') onNavigate(res.target);
    else onOpenNetworkModule(res.target);
  };

  return (
    <div className="max-w-[1200px] mx-auto px-4 sm:px-6 lg:px-8 py-8 space-y-12">
      {/* 1. Editorial Header */}
      <header className="space-y-4 pb-8 border-b border-[#09090B]/12 dark:border-[#F4F4F2]/12">
        <div className="flex flex-wrap items-center gap-2 text-xs font-mono text-zinc-500 dark:text-[#A1A1AA]">
          <BookOpen className="w-3.5 h-3.5 text-[#09090B] dark:text-[#B8F34A]" />
          <span>INDIQ Platform Manual</span>
          <span aria-hidden="true">·</span>
          <span>Find. Match. Manufacture. Repair. Move.</span>
        </div>

        <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-6">
          <div className="space-y-3 max-w-3xl">
            <h1 className="font-display text-3xl sm:text-4xl font-bold tracking-tight text-[#09090B] dark:text-[#F4F4F2] [text-wrap:balance]">
              How to use INDIQ: complete guide for factories, suppliers, and maintenance teams.
            </h1>
            <p className="text-sm sm:text-base text-zinc-600 dark:text-[#A1A1AA] leading-relaxed">
              INDIQ connects Maharashtra manufacturing hubs so you never lose hours searching fragmented
              directories during a machine breakdown, CNC job-work overflow, surplus liquidation, or corridor freight booking.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2.5 shrink-0">
            <button
              type="button"
              onClick={() => onNavigate('linedown')}
              className="px-4 py-2 rounded-md bg-[#09090B] dark:bg-[#B8F34A] text-[#F4F4F2] dark:text-[#09090B] text-xs font-semibold inline-flex items-center gap-2 whitespace-nowrap hover:opacity-90 cursor-pointer"
            >
              <Zap className="w-3.5 h-3.5" />
              <span>Start Breakdown Workflow</span>
            </button>
            <button
              type="button"
              onClick={() => onNavigate('auth')}
              className="px-4 py-2 rounded-md border border-[#09090B]/20 dark:border-[#F4F4F2]/20 bg-white dark:bg-[#111114] text-xs font-semibold text-[#09090B] dark:text-[#F4F4F2] whitespace-nowrap hover:border-[#09090B]/45 cursor-pointer"
            >
              Try Demo Sandbox
            </button>
          </div>
        </div>
      </header>

      {/* 2. Role-Based Interactive Onboarding */}
      <section className="space-y-5">
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
          <div>
            <h2 className="font-display text-xl sm:text-2xl font-bold text-[#09090B] dark:text-[#F4F4F2]">
              01. Choose your role to see your exact workflow
            </h2>
            <p className="text-xs sm:text-sm text-zinc-600 dark:text-[#A1A1AA] mt-1">
              {activePlaybook.audience} — {activePlaybook.goal}
            </p>
          </div>

          <div
            role="tablist"
            aria-label="Select your industrial role"
            className="inline-flex flex-wrap gap-1 p-1 rounded-md bg-white dark:bg-[#111114] border border-[#09090B]/12 dark:border-[#F4F4F2]/12"
          >
            {(Object.values(ROLE_PLAYBOOKS)).map((role) => {
              const active = selectedRole === role.id;
              return (
                <button
                  key={role.id}
                  type="button"
                  role="tab"
                  aria-selected={active}
                  onClick={() => setSelectedRole(role.id)}
                  className={`px-3 py-1.5 rounded text-xs font-semibold whitespace-nowrap transition-colors cursor-pointer ${
                    active
                      ? 'bg-[#09090B] dark:bg-[#B8F34A] text-[#F4F4F2] dark:text-[#09090B]'
                      : 'text-zinc-600 dark:text-[#A1A1AA] hover:text-[#09090B] dark:hover:text-[#F4F4F2]'
                  }`}
                >
                  {role.label}
                </button>
              );
            })}
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          {activePlaybook.steps.map((item) => (
            <div
              key={item.step}
              className="rounded-md border border-[#09090B]/12 dark:border-[#F4F4F2]/12 bg-white dark:bg-[#111114] p-5 flex flex-col justify-between gap-4"
            >
              <div className="space-y-2">
                <span className="font-mono text-xs font-semibold text-zinc-500 dark:text-[#B8F34A] tabular-nums">
                  Step {item.step}
                </span>
                <h3 className="text-base font-bold text-[#09090B] dark:text-[#F4F4F2]">
                  {item.title}
                </h3>
                <p className="text-xs text-zinc-600 dark:text-[#A1A1AA] leading-relaxed">
                  {item.detail}
                </p>
              </div>
              <button
                type="button"
                onClick={() => handleTrigger(item.action)}
                className="inline-flex items-center justify-between gap-2 px-3 py-2 rounded border border-[#09090B]/15 dark:border-[#F4F4F2]/15 text-xs font-semibold text-[#09090B] dark:text-[#F4F4F2] hover:border-[#09090B] dark:hover:border-[#B8F34A] transition-colors cursor-pointer"
              >
                <span>{item.actionLabel}</span>
                <ArrowRight className="w-3.5 h-3.5" />
              </button>
            </div>
          ))}
        </div>
      </section>

      {/* 3. All 7 INDIQ Modules Explained */}
      <section className="space-y-5 pt-4 border-t border-[#09090B]/10 dark:border-[#F4F4F2]/10">
        <div>
          <h2 className="font-display text-xl sm:text-2xl font-bold text-[#09090B] dark:text-[#F4F4F2]">
            02. What each INDIQ module does
          </h2>
          <p className="text-xs sm:text-sm text-zinc-600 dark:text-[#A1A1AA] mt-1">
            All seven modules share one user account, one 36-district MIDC geography, and one unified RFQ workflow.
          </p>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {MODULE_CARDS.map((mod) => {
            const Icon = mod.icon;
            return (
              <div
                key={mod.code}
                className="rounded-md border border-[#09090B]/12 dark:border-[#F4F4F2]/12 bg-white dark:bg-[#111114] p-5 flex flex-col justify-between gap-4"
              >
                <div className="space-y-2">
                  <div className="flex items-center justify-between text-xs font-mono text-zinc-500 dark:text-[#A1A1AA]">
                    <span className="font-semibold text-[#09090B] dark:text-[#B8F34A]">{mod.code}</span>
                    <Icon className="w-4 h-4 shrink-0" />
                  </div>
                  <h3 className="text-base font-bold text-[#09090B] dark:text-[#F4F4F2]">{mod.name}</h3>
                  <p className="text-xs text-zinc-600 dark:text-[#A1A1AA] leading-relaxed">{mod.purpose}</p>
                </div>

                <div className="space-y-2.5 pt-2 border-t border-[#09090B]/10 dark:border-[#F4F4F2]/10">
                  <div className="text-[11px] font-mono text-zinc-500 dark:text-[#A1A1AA] truncate">
                    Try query: &ldquo;{mod.exampleQuery}&rdquo;
                  </div>
                  <button
                    type="button"
                    onClick={() =>
                      mod.id === 'partdna'
                        ? onNavigate('discover')
                        : onOpenNetworkModule(mod.id as IndiqModuleId, mod.exampleQuery)
                    }
                    className="w-full py-2 px-3 rounded bg-[#F4F4F2] dark:bg-[#18181B] hover:bg-[#09090B] dark:hover:bg-[#B8F34A] text-[#09090B] dark:text-[#F4F4F2] hover:text-[#F4F4F2] dark:hover:text-[#09090B] text-xs font-semibold inline-flex items-center justify-between transition-colors cursor-pointer"
                  >
                    <span>Open {mod.code}</span>
                    <ArrowRight className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      </section>

      {/* 4. Essential Tools & Shortcuts Quick Reference */}
      <section className="space-y-4 pt-4 border-t border-[#09090B]/10 dark:border-[#F4F4F2]/10">
        <h2 className="font-display text-xl sm:text-2xl font-bold text-[#09090B] dark:text-[#F4F4F2]">
          03. Shop-floor &amp; engineering tools reference
        </h2>
        <div className="overflow-x-auto rounded-md border border-[#09090B]/12 dark:border-[#F4F4F2]/12 bg-white dark:bg-[#111114]">
          <table className="w-full text-left text-xs border-collapse min-w-[640px]">
            <thead>
              <tr className="border-b border-[#09090B]/10 dark:border-[#F4F4F2]/10 bg-[#F4F4F2] dark:bg-[#18181B] font-mono text-zinc-500">
                <th className="p-3">Tool</th>
                <th className="p-3">Best Used When</th>
                <th className="p-3">How It Works</th>
                <th className="p-3 text-right">Shortcut</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#09090B]/10 dark:divide-[#F4F4F2]/10">
              <tr>
                <td className="p-3 font-semibold text-[#09090B] dark:text-[#F4F4F2] inline-flex items-center gap-2">
                  <QrCode className="w-3.5 h-3.5 shrink-0" /> Machine QR Tags
                </td>
                <td className="p-3 text-zinc-600 dark:text-[#A1A1AA]">2 AM shift breakdown on floor equipment</td>
                <td className="p-3 text-zinc-600 dark:text-[#A1A1AA]">Scan printed machine sticker for instant spare BOM &amp; 1-click overhaul RFQ</td>
                <td className="p-3 text-right">
                  <button
                    type="button"
                    onClick={() => onNavigate('machines')}
                    className="font-mono text-[11px] font-semibold underline cursor-pointer"
                  >
                    Open QR Tags
                  </button>
                </td>
              </tr>
              <tr>
                <td className="p-3 font-semibold text-[#09090B] dark:text-[#F4F4F2] inline-flex items-center gap-2">
                  <Box className="w-3.5 h-3.5 shrink-0" /> 3D Assemblies &amp; 2D Drawings
                </td>
                <td className="p-3 text-zinc-600 dark:text-[#A1A1AA]">Verifying valve shafts, 2&Prime;/1.5&Prime; guides, body &amp; bonnet clearances</td>
                <td className="p-3 text-zinc-600 dark:text-[#A1A1AA]">Side-by-side interactive 3D exploded model + 2D orthographic blueprint</td>
                <td className="p-3 text-right">
                  <button
                    type="button"
                    onClick={() => onNavigate('catalog3d')}
                    className="font-mono text-[11px] font-semibold underline cursor-pointer"
                  >
                    Open 3D Explorer
                  </button>
                </td>
              </tr>
              <tr>
                <td className="p-3 font-semibold text-[#09090B] dark:text-[#F4F4F2] inline-flex items-center gap-2">
                  <Compass className="w-3.5 h-3.5 shrink-0" /> Nearby 36-District Map
                </td>
                <td className="p-3 text-zinc-600 dark:text-[#A1A1AA]">Finding stockists within 5–100 km across 95 MIDC zones</td>
                <td className="p-3 text-zinc-600 dark:text-[#A1A1AA]">GPS/manual cluster selector ranks active dealers and repair bays by distance</td>
                <td className="p-3 text-right">
                  <button
                    type="button"
                    onClick={() => onNavigate('suppliers')}
                    className="font-mono text-[11px] font-semibold underline cursor-pointer"
                  >
                    Open Map
                  </button>
                </td>
              </tr>
              <tr>
                <td className="p-3 font-semibold text-[#09090B] dark:text-[#F4F4F2] inline-flex items-center gap-2">
                  <FileText className="w-3.5 h-3.5 shrink-0" /> Command Search
                </td>
                <td className="p-3 text-zinc-600 dark:text-[#A1A1AA]">Jumping anywhere in the app from any screen</td>
                <td className="p-3 text-zinc-600 dark:text-[#A1A1AA]">Press Cmd+K (Mac) or Ctrl+K (Windows/Linux) to search parts, districts &amp; tools</td>
                <td className="p-3 text-right font-mono text-[11px] text-zinc-500">Cmd / Ctrl + K</td>
              </tr>
            </tbody>
          </table>
        </div>
      </section>

      {/* 5. Searchable FAQ & Data Honesty Rules */}
      <section className="space-y-4 pt-4 border-t border-[#09090B]/10 dark:border-[#F4F4F2]/10">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <h2 className="font-display text-xl sm:text-2xl font-bold text-[#09090B] dark:text-[#F4F4F2]">
              04. Common questions &amp; data transparency
            </h2>
            <p className="text-xs sm:text-sm text-zinc-600 dark:text-[#A1A1AA] mt-0.5">
              Quick answers on how verified registries, demo mode, and engineering checks work.
            </p>
          </div>
          <input
            type="text"
            value={faqFilter}
            onChange={(e) => setFaqFilter(e.target.value)}
            placeholder="Filter questions (e.g. demo, QR, safety)..."
            className="w-full sm:w-72 px-3 py-2 rounded-md border border-[#09090B]/15 dark:border-[#F4F4F2]/15 bg-white dark:bg-[#111114] text-xs text-[#09090B] dark:text-[#F4F4F2]"
          />
        </div>

        {filteredFaqs.length === 0 ? (
          <div className="p-6 rounded-md border border-[#09090B]/12 dark:border-[#F4F4F2]/12 bg-white dark:bg-[#111114] text-xs text-zinc-500">
            No manual entries match &ldquo;{faqFilter}&rdquo;. Clear the search box to see all topics.
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {filteredFaqs.map((faq) => (
              <div
                key={faq.q}
                className="rounded-md border border-[#09090B]/12 dark:border-[#F4F4F2]/12 bg-white dark:bg-[#111114] p-5 space-y-2"
              >
                <h3 className="text-sm font-bold text-[#09090B] dark:text-[#F4F4F2]">{faq.q}</h3>
                <p className="text-xs text-zinc-600 dark:text-[#A1A1AA] leading-relaxed">{faq.a}</p>
              </div>
            ))}
          </div>
        )}
      </section>
    </div>
  );
}
