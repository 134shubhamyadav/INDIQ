import { useEffect, useMemo, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import {
  ArrowRight,
  BellRing,
  BookOpen,
  Box,
  Building2,
  Compass,
  Cpu,
  Database,
  Factory,
  FileSearch,
  Home,
  LayoutDashboard,
  Map as MapIcon,
  MapPin,
  Moon,
  QrCode,
  Scale,
  ScrollText,
  Search,
  ShieldCheck,
  Sun,
  Users,
  X,
  Zap,
} from 'lucide-react';
import { MAHARASHTRA_36_DISTRICTS } from '../data/maharashtraDistrictsMaster';
import type { AdminTab } from './AdminDashboard';

export type CommandView =
  | 'landing'
  | 'linedown'
  | 'modules'
  | 'pilot'
  | 'board'
  | 'discover'
  | 'catalog3d'
  | 'machines'
  | 'parser'
  | 'alerts'
  | 'suppliers'
  | 'districts'
  | 'surplus'
  | 'compare'
  | 'network'
  | 'register-org'
  | 'guide'
  | 'about'
  | 'auth'
  | 'workspace';

interface CommandPaletteModalProps {
  open: boolean;
  onClose: () => void;
  onNavigate: (view: CommandView) => void;
  onOpenDistrict: (districtId: string) => void;
  onSearchPart: (query: string, district?: string) => void;
  onOpenGovernance?: (tab: AdminTab) => void;
  onToggleDarkMode: () => void;
  darkMode: boolean;
  isSignedIn: boolean;
  isAdmin: boolean;
}

type PaletteGroup =
  | 'DISCOVER'
  | 'OPERATE'
  | 'GOVERN'
  | 'Quick Part Searches'
  | 'Maharashtra 36 Districts'
  | 'Preferences';

interface PaletteEntry {
  id: string;
  group: PaletteGroup;
  title: string;
  subtitle: string;
  keywords: string;
  icon: typeof Search;
  action: () => void;
}

export function CommandPaletteModal({
  open,
  onClose,
  onNavigate,
  onOpenDistrict,
  onSearchPart,
  onOpenGovernance,
  onToggleDarkMode,
  darkMode,
  isSignedIn,
  isAdmin,
}: CommandPaletteModalProps) {
  const [query, setQuery] = useState('');
  const [activeIndex, setActiveIndex] = useState(0);
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (open) {
      setQuery('');
      setActiveIndex(0);
      const timer = window.setTimeout(() => inputRef.current?.focus(), 30);
      return () => window.clearTimeout(timer);
    }
  }, [open]);

  const allEntries = useMemo<PaletteEntry[]>(() => {
    const discoverEntries: PaletteEntry[] = [
      {
        id: 'nav-landing',
        group: 'DISCOVER',
        title: 'INDIQ Public Homepage',
        subtitle: 'Interactive 3D assembly showcase, Maharashtra map, and verification overview',
        keywords: 'home landing showcase 3d overview',
        icon: Home,
        action: () => onNavigate('landing'),
      },
      {
        id: 'nav-guide',
        group: 'DISCOVER',
        title: 'Platform User Guide & Manual',
        subtitle: 'Role-based quick start, 7-module handbook, workflows & FAQ',
        keywords: 'guide manual help docs tutorial how to use onboarding handbook',
        icon: BookOpen,
        action: () => onNavigate('guide'),
      },
      {
        id: 'nav-linedown',
        group: 'DISCOVER',
        title: 'INDIQ LineDown Intelligence (6-Step Workflow)',
        subtitle: 'From machine breakdown to spec verification, hard-constraint compatibility, downtime cost & RFQ',
        keywords: 'linedown breakdown intelligence flagship workflow bearing failure rfq downtime',
        icon: Zap,
        action: () => onNavigate('linedown'),
      },
      {
        id: 'nav-modules',
        group: 'DISCOVER',
        title: '7-Module Network Hub (CAPACITYX · JOBBRIDGE · SERVICEGRAPH · LOADMESH · TRUSTMESH)',
        subtitle: 'Match manufacturing capacity, CNC job work, surplus stock, repair dispatch, freight loads & TrustMesh audits',
        keywords: 'capacityx jobbridge surplusx servicegraph loadmesh trustmesh cnc laser welding repair logistics truck',
        icon: Factory,
        action: () => onNavigate('modules'),
      },
      {
        id: 'nav-pilot',
        group: 'DISCOVER',
        title: 'Statewide Emergency Pickup Hub (36 Districts)',
        subtitle: 'Line-down 45m pickup holds, repair shops, messy register OCR across all Maharashtra MIDCs',
        keywords: 'emergency pickup hub midc maharashtra 36 districts line down hold repair shop register',
        icon: Zap,
        action: () => onNavigate('pilot'),
      },
      {
        id: 'nav-discover',
        group: 'DISCOVER',
        title: 'Spare Part Search & 8-Stage Match',
        subtitle: 'Technical specification matching across bearings, motors, seals, and drives',
        keywords: 'discover search parts bearings motors seals valves gearboxes',
        icon: Search,
        action: () => onNavigate('discover'),
      },
      {
        id: 'nav-catalog3d',
        group: 'DISCOVER',
        title: '3D Industrial Assembly Catalogue',
        subtitle: 'Exploded mechanical inspection across bearings, transmission, motors, pumps & valves',
        keywords: '3d catalog models exploded bearing motor pump gearbox valve compressor conveyor',
        icon: Box,
        action: () => onNavigate('catalog3d'),
      },
      {
        id: 'nav-machines',
        group: 'DISCOVER',
        title: 'Machine QR Tags & 2 AM Scan BOM',
        subtitle: 'Printable shop-floor machine QR stickers and instant breakdown spare BOM lookup',
        keywords: 'qr code machine sticker scan bom 2am asset tag dome valve maintenance',
        icon: QrCode,
        action: () => onNavigate('machines'),
      },
      {
        id: 'nav-suppliers',
        group: 'DISCOVER',
        title: 'Supplier Directory & MapLibre Map',
        subtitle: 'Interactive MIDC corridors, geographic filters, and supplier profiles',
        keywords: 'suppliers map directory midc clusters location',
        icon: Compass,
        action: () => onNavigate('suppliers'),
      },
      {
        id: 'nav-parser',
        group: 'DISCOVER',
        title: 'AI Specification & PDF Parser',
        subtitle: 'Extract tolerances and OEM codes from datasheets or breakdown notes',
        keywords: 'parser pdf ai specification datasheet extract',
        icon: FileSearch,
        action: () => onNavigate('parser'),
      },
      {
        id: 'nav-compare',
        group: 'DISCOVER',
        title: 'Engineering Part Comparison',
        subtitle: 'Side-by-side dimensional tolerance & rating comparison matrix',
        keywords: 'compare matrix dimensions specs',
        icon: Scale,
        action: () => onNavigate('compare'),
      },
      {
        id: 'nav-surplus',
        group: 'DISCOVER',
        title: 'Factory Surplus Marketplace',
        subtitle: 'Unused sealed spares available from neighboring Maharashtra plants',
        keywords: 'surplus factory idle inventory spares',
        icon: Factory,
        action: () => onNavigate('surplus'),
      },
      {
        id: 'nav-board',
        group: 'DISCOVER',
        title: 'Executive Industrial Board',
        subtitle: 'Statewide coverage distribution and corridor analytics overview',
        keywords: 'dashboard board overview analytics kpi',
        icon: LayoutDashboard,
        action: () => onNavigate('board'),
      },
    ];

    const operateEntries: PaletteEntry[] = [
      {
        id: 'nav-network',
        group: 'DISCOVER',
        title: 'INDIQ Industrial Network',
        subtitle: 'Industry-only procurement feed, urgent sourcing, surplus & machinery posts across 36 districts',
        keywords: 'network social feed community posts sourcing surplus machinery updates',
        icon: Users,
        action: () => onNavigate('network'),
      },
      {
        id: 'op-workspace',
        group: 'OPERATE',
        title: isSignedIn ? 'Buyer & Supplier Workspace' : 'Sign In / Procurement Workspace',
        subtitle: 'RFQs, quotations, procurement orders, and supplier CSV inventory',
        keywords: 'workspace dashboard buyer supplier rfq quotations orders inventory',
        icon: LayoutDashboard,
        action: () => onNavigate(isSignedIn ? 'workspace' : 'auth'),
      },
      {
        id: 'op-register-org',
        group: 'OPERATE',
        title: 'Register / Claim Industrial Organization',
        subtitle: 'Self-service factory, supplier, or repair workshop profile & verification intake',
        keywords: 'register claim organization factory supplier workshop onboarding profile kyc',
        icon: Building2,
        action: () => onNavigate('register-org'),
      },
      {
        id: 'op-alerts',
        group: 'OPERATE',
        title: 'Urgent Downtime Alerts',
        subtitle: 'Broadcast critical breakdown alerts to nearby MIDC suppliers',
        keywords: 'urgent alert downtime breakdown emergency broadcast',
        icon: BellRing,
        action: () => onNavigate('alerts'),
      },
    ];

    // Admin-only GOVERN commands (strictly hidden for public/non-admin users)
    const governEntries: PaletteEntry[] =
      isAdmin && onOpenGovernance
        ? [
            {
              id: 'gov-overview',
              group: 'GOVERN',
              title: 'Admin Governance Overview',
              subtitle: 'Platform metrics, queue status, and governance health',
              keywords: 'admin govern overview metrics',
              icon: LayoutDashboard,
              action: () => onOpenGovernance('overview'),
            },
            {
              id: 'gov-ml',
              group: 'GOVERN',
              title: 'ML Intelligence & Model Registry',
              subtitle: '7-module ML lifecycle status, dataset readiness, evaluation & drift telemetry',
              keywords: 'ml ai machine learning model training weights telemetry drift partdna trustmesh',
              icon: Cpu,
              action: () => onOpenGovernance('ml'),
            },
            {
              id: 'gov-districts-db',
              group: 'GOVERN',
              title: 'District Registry & Coverage',
              subtitle: 'Maharashtra industrial district records and quality monitoring',
              keywords: 'districts maharashtra database midc directory',
              icon: Database,
              action: () => onNavigate('districts'),
            },
            {
              id: 'gov-provenance',
              group: 'GOVERN',
              title: 'Verification & Data Provenance',
              subtitle: '6-level verification framework and audit standards',
              keywords: 'about provenance verification rules honesty',
              icon: ShieldCheck,
              action: () => onNavigate('about'),
            },
            {
              id: 'gov-verification',
              group: 'GOVERN',
              title: 'Supplier Verification Queue',
              subtitle: 'Review and promote supplier verification levels (L0–L5)',
              keywords: 'admin verification approve supplier kyc',
              icon: ShieldCheck,
              action: () => onOpenGovernance('verification'),
            },
            {
              id: 'gov-quality',
              group: 'GOVERN',
              title: 'Data Quality & Freshness',
              subtitle: 'Audit inventory freshness timestamps and unverified records',
              keywords: 'admin quality freshness data stale',
              icon: Database,
              action: () => onOpenGovernance('quality'),
            },
            {
              id: 'gov-districts',
              group: 'GOVERN',
              title: 'District Intelligence Governance',
              subtitle: 'Manage 36-district industrial records and exports',
              keywords: 'admin district governance maharashtra',
              icon: MapIcon,
              action: () => onOpenGovernance('districts'),
            },
            {
              id: 'gov-audit',
              group: 'GOVERN',
              title: 'Platform Audit Logs',
              subtitle: 'Immutable log of verification and administrative actions',
              keywords: 'admin audit logs security history',
              icon: ScrollText,
              action: () => onOpenGovernance('audit'),
            },
          ]
        : [];

    const quickSearches: PaletteEntry[] = [
      {
        id: 'q-6205',
        group: 'Quick Part Searches',
        title: '6205-2RS Deep Groove Bearing (All Districts)',
        subtitle: '25 × 52 × 15 mm · Available across all 36 Maharashtra districts',
        keywords: '6205 bearing skf fag maharashtra 25x52x15',
        icon: Search,
        action: () => onSearchPart('6205-2RS bearing', 'All'),
      },
      {
        id: 'q-motor',
        group: 'Quick Part Searches',
        title: '7.5 kW IE3 3-Phase Induction Motor',
        subtitle: '415 V 50 Hz B3 Foot Mounted · IEC 132M',
        keywords: 'motor 7.5kw ie3 induction siemens abb crompton',
        icon: Search,
        action: () => onSearchPart('7.5 kW IE3 induction motor', 'All'),
      },
      {
        id: 'q-gearbox',
        group: 'Quick Part Searches',
        title: 'NMRV050 Worm Gearbox 30:1 Ratio',
        subtitle: 'Aluminum housing IEC 71B5 flange · industrial drive spares',
        keywords: 'nmrv050 worm gearbox bonfiglioli 30:1',
        icon: Search,
        action: () => onSearchPart('NMRV050 worm gearbox 30:1', 'All'),
      },
      {
        id: 'q-seal',
        group: 'Quick Part Searches',
        title: 'Viton Hydraulic Pump Oil Seal',
        subtitle: 'High-temperature FKM lip seal · hydraulic maintenance',
        keywords: 'viton oil seal hydraulic pump fkm',
        icon: Search,
        action: () => onSearchPart('Hydraulic pump oil seal Viton', 'All'),
      },
    ];

    const districtEntries: PaletteEntry[] = [...MAHARASHTRA_36_DISTRICTS]
      .sort((a, b) => a.district_name.localeCompare(b.district_name))
      .map((d, idx) => ({
        id: `dist-${d.district_id}`,
        group: 'Maharashtra 36 Districts',
        title: `${String(idx + 1).padStart(2, '0')}. ${d.district_name}`,
        subtitle: `${d.division} Division · ${d.major_midc_zones.slice(0, 2).join(', ')}`,
        keywords: `${d.district_name} ${d.former_or_alt_name ?? ''} ${d.division} ${d.major_midc_zones.join(' ')}`,
        icon: MapPin,
        action: () => onOpenDistrict(d.district_id),
      }));

    const prefEntries: PaletteEntry[] = [
      {
        id: 'pref-theme',
        group: 'Preferences',
        title: darkMode ? 'Switch to Ivory Light Appearance' : 'Switch to Obsidian Dark Appearance',
        subtitle: 'Toggle INDIQ editorial monochrome light/dark theme',
        keywords: 'theme dark light mode appearance',
        icon: darkMode ? Sun : Moon,
        action: () => onToggleDarkMode(),
      },
    ];

    return [
      ...discoverEntries,
      ...operateEntries,
      ...governEntries,
      ...quickSearches,
      ...districtEntries,
      ...prefEntries,
    ];
  }, [darkMode, isSignedIn, isAdmin, onNavigate, onOpenDistrict, onOpenGovernance, onSearchPart, onToggleDarkMode]);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) {
      return [
        ...allEntries.filter((e) => e.group === 'DISCOVER'),
        ...allEntries.filter((e) => e.group === 'OPERATE'),
        ...allEntries.filter((e) => e.group === 'GOVERN'),
        ...allEntries.filter((e) => e.group === 'Quick Part Searches'),
        ...allEntries.filter((e) => e.group === 'Maharashtra 36 Districts').slice(0, 6),
        ...allEntries.filter((e) => e.group === 'Preferences'),
      ];
    }
    return allEntries
      .filter(
        (e) =>
          e.title.toLowerCase().includes(q) ||
          e.subtitle.toLowerCase().includes(q) ||
          e.keywords.toLowerCase().includes(q)
      )
      .slice(0, 18);
  }, [allEntries, query]);

  useEffect(() => {
    setActiveIndex(0);
  }, [query]);

  useEffect(() => {
    if (!open) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        onClose();
      } else if (e.key === 'ArrowDown') {
        e.preventDefault();
        setActiveIndex((prev) => (filtered.length > 0 ? (prev + 1) % filtered.length : 0));
      } else if (e.key === 'ArrowUp') {
        e.preventDefault();
        setActiveIndex((prev) =>
          filtered.length > 0 ? (prev - 1 + filtered.length) % filtered.length : 0
        );
      } else if (e.key === 'Enter') {
        e.preventDefault();
        const item = filtered[activeIndex];
        if (item) {
          item.action();
          onClose();
        } else if (query.trim()) {
          onSearchPart(query.trim());
          onClose();
        }
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [open, filtered, activeIndex, onClose, onSearchPart, query]);

  const grouped = useMemo(() => {
    const order: PaletteGroup[] = [
      'DISCOVER',
      'OPERATE',
      'GOVERN',
      'Quick Part Searches',
      'Maharashtra 36 Districts',
      'Preferences',
    ];
    return order
      .map((g) => ({
        group: g,
        items: filtered.filter((item) => item.group === g),
      }))
      .filter((sec) => sec.items.length > 0);
  }, [filtered]);

  let flatIndex = -1;

  return (
    <AnimatePresence>
      {open && (
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.14 }}
          className="fixed inset-0 z-50 flex items-start justify-center pt-[10vh] px-4 bg-[#09090B]/65 backdrop-blur-[2px]"
          onClick={onClose}
          role="dialog"
          aria-modal="true"
          aria-label="Global navigation and search command palette"
        >
          <motion.div
            initial={{ opacity: 0, scale: 0.98, y: -8 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.98, y: -6 }}
            transition={{ duration: 0.16, ease: [0.16, 1, 0.3, 1] }}
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-2xl rounded-lg bg-[#F4F4F2] dark:bg-[#09090B] border border-[#09090B]/18 dark:border-[#F4F4F2]/16 shadow-2xl overflow-hidden"
          >
            {/* Search Input Bar */}
            <div className="flex items-center gap-3 px-4 py-3.5 bg-white dark:bg-[#111114] border-b border-[#09090B]/10 dark:border-[#F4F4F2]/10">
              <Search className="w-4 h-4 text-zinc-400 shrink-0" />
              <input
                ref={inputRef}
                type="text"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Jump to DISCOVER / OPERATE, search 36 districts, or enter a part SKU..."
                className="flex-1 bg-transparent text-sm text-[#09090B] dark:text-[#F4F4F2] placeholder:text-zinc-400 focus:outline-none"
              />
              {query && (
                <button
                  type="button"
                  onClick={() => setQuery('')}
                  className="text-zinc-400 hover:text-[#09090B] dark:hover:text-[#F4F4F2] p-1 cursor-pointer"
                  aria-label="Clear search"
                >
                  <X className="w-4 h-4" />
                </button>
              )}
              <button
                type="button"
                onClick={onClose}
                className="font-mono text-[11px] px-1.5 py-0.5 rounded border border-[#09090B]/15 dark:border-[#F4F4F2]/15 text-zinc-500 dark:text-[#A1A1AA] cursor-pointer"
              >
                ESC
              </button>
            </div>

            {/* Results List */}
            <div className="max-h-[58vh] overflow-y-auto p-2 space-y-3 bg-white dark:bg-[#111114]">
              {grouped.length === 0 ? (
                <div className="py-10 px-6 text-center space-y-3">
                  <Building2 className="w-7 h-7 mx-auto text-zinc-400" />
                  <div className="text-sm font-medium text-[#09090B] dark:text-[#F4F4F2]">
                    No command matched &ldquo;{query}&rdquo;
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      onSearchPart(query.trim());
                      onClose();
                    }}
                    className="inline-flex items-center gap-2 px-4 py-2 rounded-md bg-[#B8F34A] text-[#09090B] text-xs font-semibold cursor-pointer"
                  >
                    Search Spare-Part Catalog for &ldquo;{query}&rdquo;
                    <ArrowRight className="w-3.5 h-3.5" />
                  </button>
                </div>
              ) : (
                grouped.map((sec) => (
                  <div key={sec.group}>
                    <div className="px-3 py-1.5 font-mono text-[10px] font-semibold tracking-wider text-zinc-500 dark:text-[#A1A1AA]">
                      {sec.group}
                    </div>
                    <div className="space-y-0.5">
                      {sec.items.map((entry) => {
                        flatIndex += 1;
                        const currentIdx = flatIndex;
                        const isActive = currentIdx === activeIndex;
                        const Icon = entry.icon;
                        return (
                          <button
                            key={entry.id}
                            type="button"
                            onMouseEnter={() => setActiveIndex(currentIdx)}
                            onClick={() => {
                              entry.action();
                              onClose();
                            }}
                            className={`w-full flex items-center justify-between gap-3 px-3 py-2.5 rounded-md text-left transition-colors duration-100 cursor-pointer ${
                              isActive
                                ? 'bg-[#09090B] text-[#F4F4F2] dark:bg-[#18181B] dark:text-[#F4F4F2]'
                                : 'text-[#09090B] dark:text-[#F4F4F2] hover:bg-[#F4F4F2] dark:hover:bg-[#18181B]/60'
                            }`}
                          >
                            <div className="flex items-center gap-3 min-w-0">
                              <Icon
                                className={`w-4 h-4 shrink-0 ${
                                  isActive
                                    ? 'text-[#B8F34A]'
                                    : 'text-zinc-400 dark:text-zinc-500'
                                }`}
                              />
                              <div className="min-w-0">
                                <div className="text-sm font-medium truncate">{entry.title}</div>
                                <div
                                  className={`text-xs truncate ${
                                    isActive
                                      ? 'text-zinc-300 dark:text-[#A1A1AA]'
                                      : 'text-zinc-500 dark:text-[#A1A1AA]'
                                  }`}
                                >
                                  {entry.subtitle}
                                </div>
                              </div>
                            </div>
                            {isActive && (
                              <ArrowRight className="w-3.5 h-3.5 text-[#B8F34A] shrink-0" />
                            )}
                          </button>
                        );
                      })}
                    </div>
                  </div>
                ))
              )}
            </div>

            {/* Quiet Keyboard Hint Footer */}
            <div className="px-4 py-2.5 border-t border-[#09090B]/10 dark:border-[#F4F4F2]/10 bg-[#F4F4F2] dark:bg-[#09090B] flex items-center justify-between text-[11px] font-mono text-zinc-500 dark:text-[#A1A1AA]">
              <div className="flex items-center gap-4">
                <span>↑↓ Navigate</span>
                <span>↵ Open</span>
                <span>ESC Dismiss</span>
              </div>
              <span className="tabular-nums">
                {isAdmin ? 'Admin · Full Governance Access' : 'All 36 Maharashtra Districts · Live Spares'}
              </span>
            </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
