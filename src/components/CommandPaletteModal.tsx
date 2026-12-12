import { useEffect, useMemo, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import {
  ArrowRight,
  BellRing,
  Building2,
  Compass,
  Database,
  Factory,
  FileSearch,
  Home,
  LayoutDashboard,
  MapPin,
  Moon,
  Scale,
  Search,
  ShieldCheck,
  Sun,
  X,
} from 'lucide-react';
import { MAHARASHTRA_36_DISTRICTS } from '../data/maharashtraDistrictsMaster';

export type CommandView =
  | 'board'
  | 'landing'
  | 'discover'
  | 'parser'
  | 'alerts'
  | 'suppliers'
  | 'districts'
  | 'surplus'
  | 'compare'
  | 'about'
  | 'auth'
  | 'workspace';

interface CommandPaletteModalProps {
  open: boolean;
  onClose: () => void;
  onNavigate: (view: CommandView) => void;
  onOpenDistrict: (districtId: string) => void;
  onSearchPart: (query: string, district?: string) => void;
  onToggleDarkMode: () => void;
  darkMode: boolean;
  isSignedIn: boolean;
}

interface PaletteEntry {
  id: string;
  group: 'Navigation' | 'Quick Part Searches' | 'Maharashtra 36 Districts' | 'Preferences';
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
  onToggleDarkMode,
  darkMode,
  isSignedIn,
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
    const navEntries: PaletteEntry[] = [
      {
        id: 'nav-board',
        group: 'Navigation',
        title: 'Dashboard — Industrial Board',
        subtitle: 'Executive KPI distribution, AI Spec Orb, and top Maharashtra corridors',
        keywords: 'dashboard board home overview analytics kpi',
        icon: Home,
        action: () => onNavigate('board'),
      },
      {
        id: 'nav-landing',
        group: 'Navigation',
        title: 'Platform Showcase',
        subtitle: 'Public industrial capability showcase & division explorer',
        keywords: 'landing showcase bento marketing',
        icon: Home,
        action: () => onNavigate('landing'),
      },
      {
        id: 'nav-discover',
        group: 'Navigation',
        title: 'Discover Spare Parts',
        subtitle: '8-stage technical spec matching & nearby MIDC suppliers',
        keywords: 'discover search parts bearings motors seals valves',
        icon: Search,
        action: () => onNavigate('discover'),
      },
      {
        id: 'nav-districts',
        group: 'Navigation',
        title: '36-District Verified Database',
        subtitle: '397 verified industrial companies across all 36 Maharashtra districts',
        keywords: 'districts maharashtra database midc directory 36',
        icon: Database,
        action: () => onNavigate('districts'),
      },
      {
        id: 'nav-suppliers',
        group: 'Navigation',
        title: 'Interactive Supplier Map',
        subtitle: 'Geographic MIDC zone & supplier directory map',
        keywords: 'suppliers map directory midc clusters location',
        icon: Compass,
        action: () => onNavigate('suppliers'),
      },
      {
        id: 'nav-parser',
        group: 'Navigation',
        title: 'AI PDF & Spec Parser',
        subtitle: 'Upload engineering datasheets or paste breakdown notes',
        keywords: 'parser pdf ai specification datasheet extract',
        icon: FileSearch,
        action: () => onNavigate('parser'),
      },
      {
        id: 'nav-surplus',
        group: 'Navigation',
        title: 'Factory-to-Factory Surplus',
        subtitle: 'Unused sealed spares available from nearby plants',
        keywords: 'surplus factory idle inventory spares',
        icon: Factory,
        action: () => onNavigate('surplus'),
      },
      {
        id: 'nav-compare',
        group: 'Navigation',
        title: 'Technical Spec Compare',
        subtitle: 'Side-by-side dimensional & load rating comparison matrix',
        keywords: 'compare matrix dimensions specs',
        icon: Scale,
        action: () => onNavigate('compare'),
      },
      {
        id: 'nav-alerts',
        group: 'Navigation',
        title: 'Urgent Downtime Alerts',
        subtitle: 'Broadcast critical breakdown alerts to nearby suppliers',
        keywords: 'urgent alert downtime breakdown emergency broadcast',
        icon: BellRing,
        action: () => onNavigate('alerts'),
      },
      {
        id: 'nav-workspace',
        group: 'Navigation',
        title: isSignedIn ? 'Procurement Workspace' : 'Sign In / Workspace',
        subtitle: 'Buyer RFQs, Supplier inventory CSV, and Admin controls',
        keywords: 'workspace dashboard buyer supplier admin rfq orders',
        icon: LayoutDashboard,
        action: () => onNavigate(isSignedIn ? 'workspace' : 'auth'),
      },
      {
        id: 'nav-about',
        group: 'Navigation',
        title: 'Data Provenance & Verification Standards',
        subtitle: '6-level verification audit model and zero-fabrication rules',
        keywords: 'about provenance verification rules honesty',
        icon: ShieldCheck,
        action: () => onNavigate('about'),
      },
    ];

    const quickSearches: PaletteEntry[] = [
      {
        id: 'q-6205',
        group: 'Quick Part Searches',
        title: '6205-2RS Deep Groove Bearing in Pune',
        subtitle: '25 x 52 x 15 mm · Chakan / Pimpri-Chinchwad proximity',
        keywords: '6205 bearing skf fag pune chakan 25x52x15',
        icon: Search,
        action: () => onSearchPart('6205 bearing urgently in Pune', 'Pune'),
      },
      {
        id: 'q-motor',
        group: 'Quick Part Searches',
        title: '7.5 kW IE3 3-Phase Induction Motor',
        subtitle: '415V 50Hz B3 Foot Mounted · Maharashtra MIDC stock',
        keywords: 'motor 7.5kw ie3 induction siemens abb crompton',
        icon: Search,
        action: () => onSearchPart('7.5 kW IE3 induction motor', 'All'),
      },
      {
        id: 'q-gearbox',
        group: 'Quick Part Searches',
        title: 'NMRV050 Worm Gearbox 30:1 Ratio',
        subtitle: 'Aluminum housing IEC flange · industrial drive spares',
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

    const districtEntries: PaletteEntry[] = MAHARASHTRA_36_DISTRICTS.map((d) => ({
      id: `dist-${d.district_id}`,
      group: 'Maharashtra 36 Districts',
      title: `${String(d.sequence_order).padStart(2, '0')}. ${d.district_name}`,
      subtitle: `${d.division} Division · ${d.major_midc_zones.slice(0, 2).join(', ')}`,
      keywords: `${d.district_name} ${d.former_or_alt_name ?? ''} ${d.division} ${d.major_midc_zones.join(' ')}`,
      icon: MapPin,
      action: () => onOpenDistrict(d.district_id),
    }));

    const prefEntries: PaletteEntry[] = [
      {
        id: 'pref-theme',
        group: 'Preferences',
        title: darkMode ? 'Switch to Light Appearance' : 'Switch to Dark Appearance',
        subtitle: 'Toggle high-contrast industrial light/dark interface theme',
        keywords: 'theme dark light mode appearance',
        icon: darkMode ? Sun : Moon,
        action: () => onToggleDarkMode(),
      },
    ];

    return [...navEntries, ...quickSearches, ...districtEntries, ...prefEntries];
  }, [darkMode, isSignedIn, onNavigate, onOpenDistrict, onSearchPart, onToggleDarkMode]);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) {
      // Show compact curated default set: all nav + quick searches + top 6 districts + preferences
      return [
        ...allEntries.filter((e) => e.group === 'Navigation'),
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

  // Group filtered items preserving order
  const grouped = useMemo(() => {
    const order: PaletteEntry['group'][] = [
      'Navigation',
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
          className="fixed inset-0 z-50 flex items-start justify-center pt-[10vh] px-4 bg-slate-950/55 backdrop-blur-[3px]"
          onClick={onClose}
          role="dialog"
          aria-modal="true"
          aria-label="Global navigation and search command palette"
        >
          <motion.div
            initial={{ opacity: 0, scale: 0.97, y: -8 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.98, y: -6 }}
            transition={{ duration: 0.18, ease: [0.16, 1, 0.3, 1] }}
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-2xl rounded-xl bg-white dark:bg-[#0E172A] border border-slate-200 dark:border-slate-800 shadow-2xl overflow-hidden"
          >
            {/* Search Input Bar */}
            <div className="flex items-center gap-3 px-4 py-3.5 border-b border-slate-200 dark:border-slate-800">
              <Search className="w-4 h-4 text-slate-400 shrink-0" />
              <input
                ref={inputRef}
                type="text"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Jump to workspace, search any of 36 districts, or enter a part number..."
                className="flex-1 bg-transparent text-sm text-[#0F172A] dark:text-white placeholder:text-slate-400 focus:outline-none"
              />
              {query && (
                <button
                  type="button"
                  onClick={() => setQuery('')}
                  className="text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 p-1 cursor-pointer"
                  aria-label="Clear search"
                >
                  <X className="w-4 h-4" />
                </button>
              )}
              <button
                type="button"
                onClick={onClose}
                className="font-mono text-[11px] px-1.5 py-0.5 rounded border border-slate-200 dark:border-slate-700 text-slate-500 dark:text-slate-400 cursor-pointer"
              >
                ESC
              </button>
            </div>

            {/* Results List */}
            <div className="max-h-[58vh] overflow-y-auto p-2 space-y-3">
              {grouped.length === 0 ? (
                <div className="py-10 px-6 text-center space-y-3">
                  <Building2 className="w-7 h-7 mx-auto text-slate-400" />
                  <div className="text-sm font-medium text-slate-700 dark:text-slate-200">
                    No command matched "{query}"
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      onSearchPart(query.trim());
                      onClose();
                    }}
                    className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-[#0F2C59] dark:bg-[#0284C7] text-white text-xs font-semibold cursor-pointer"
                  >
                    Search Spare-Part Catalog for "{query}"
                    <ArrowRight className="w-3.5 h-3.5" />
                  </button>
                </div>
              ) : (
                grouped.map((sec) => (
                  <div key={sec.group}>
                    <div className="px-3 py-1.5 text-[11px] font-semibold text-slate-500 dark:text-slate-400">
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
                            className={`w-full flex items-center justify-between gap-3 px-3 py-2.5 rounded-lg text-left transition-colors duration-100 cursor-pointer ${
                              isActive
                                ? 'bg-slate-100 dark:bg-slate-800/80 text-[#0F172A] dark:text-white'
                                : 'text-slate-700 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800/40'
                            }`}
                          >
                            <div className="flex items-center gap-3 min-w-0">
                              <Icon
                                className={`w-4 h-4 shrink-0 ${
                                  isActive
                                    ? 'text-[#0284C7] dark:text-[#38BDF8]'
                                    : 'text-slate-400'
                                }`}
                              />
                              <div className="min-w-0">
                                <div className="text-sm font-medium truncate">{entry.title}</div>
                                <div className="text-xs text-slate-500 dark:text-slate-400 truncate">
                                  {entry.subtitle}
                                </div>
                              </div>
                            </div>
                            {isActive && (
                              <ArrowRight className="w-3.5 h-3.5 text-[#0284C7] dark:text-[#38BDF8] shrink-0" />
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
            <div className="px-4 py-2.5 border-t border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-[#0B1220] flex items-center justify-between text-[11px] text-slate-500 dark:text-slate-400">
              <div className="flex items-center gap-4">
                <span>
                  <span className="font-mono text-slate-700 dark:text-slate-300">↑↓</span> Navigate
                </span>
                <span>
                  <span className="font-mono text-slate-700 dark:text-slate-300">↵</span> Open
                </span>
                <span>
                  <span className="font-mono text-slate-700 dark:text-slate-300">ESC</span> Dismiss
                </span>
              </div>
              <span className="font-mono tabular-nums">36 Districts · 397 Verified Records</span>
            </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
