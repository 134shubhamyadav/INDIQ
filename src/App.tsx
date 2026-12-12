import { useEffect, useState } from 'react';
import { AnimatePresence, motion, useReducedMotion } from 'motion/react';
import {
  BarChart3,
  Bell,
  BellRing,
  Bookmark,
  Building2,
  ChevronDown,
  ClipboardCheck,
  Compass,
  Database,
  Factory,
  FileSearch,
  FileText,
  Home,
  Layers,
  LayoutDashboard,
  LogIn,
  LogOut,
  Map as MapIcon,
  Menu,
  Moon,
  Package,
  Scale,
  ScrollText,
  Search,
  Settings,
  ShieldCheck,
  Sun,
  Truck,
  X,
} from 'lucide-react';
import { AboutProvenanceView } from './components/AboutProvenanceView';
import { CreateRfqModal, PartDetailModal, SurplusRequestModal } from './components/ActionModals';
import { AdminDashboard, type AdminTab } from './components/AdminDashboard';
import { AuthOnboardingView } from './components/AuthOnboardingView';
import { BuyerDashboard, type BuyerTab } from './components/BuyerDashboard';
import { CommandPaletteModal, type CommandView } from './components/CommandPaletteModal';
import { DistrictIntelligenceDashboard } from './components/DistrictIntelligenceDashboard';
import { ErrorBoundary } from './components/ErrorBoundary';
import { IndustrialBoardView } from './components/IndustrialBoardView';
import { PartDiscoveryView } from './components/PartDiscoveryView';
import { PublicLanding } from './components/PublicLanding';
import { SpecParserView } from './components/SpecParserView';
import { SupplierDashboard, type SupplierTab } from './components/SupplierDashboard';
import { SupplierDirectoryView } from './components/SupplierDirectoryView';
import { TechnicalCompareView } from './components/TechnicalCompareView';
import { UrgentAlertCenter } from './components/UrgentAlertCenter';
import { IndiqProvider, useIndiq } from './context/IndiqContext';
import type { CatalogPart, NearbySupplierOffer } from './types/indiq';

type AppView = CommandView;

const MAIN_NAV_ITEMS: Array<{
  id: AppView;
  label: string;
  icon: typeof Home;
}> = [
  { id: 'board', label: 'Dashboard', icon: Home },
  { id: 'discover', label: 'Discover Parts', icon: Search },
  { id: 'districts', label: '36-District DB', icon: Database },
  { id: 'suppliers', label: 'Supplier Map', icon: Compass },
  { id: 'parser', label: 'AI Spec Parser', icon: FileSearch },
  { id: 'surplus', label: 'Factory Surplus', icon: Factory },
  { id: 'compare', label: 'Compare Specs', icon: Scale },
];

const OTHER_NAV_ITEMS: Array<{
  id: AppView;
  label: string;
  icon: typeof Home;
}> = [
  { id: 'alerts', label: 'Urgent Alerts', icon: BellRing },
  { id: 'workspace', label: 'Workspace', icon: Settings },
  { id: 'about', label: 'Provenance', icon: ShieldCheck },
];

function IndiqShell() {
  const {
    user,
    profile,
    isAdmin,
    activeRole,
    setActiveRole,
    darkMode,
    toggleDarkMode,
    toasts,
    dismissToast,
    handleSignOut,
  } = useIndiq();

  const prefersReduced = useReducedMotion();

  const [view, setView] = useState<AppView>('board');
  const [searchQuery, setSearchQuery] = useState('');
  const [searchDistrict, setSearchDistrict] = useState('All');
  const [focusedDistrictId, setFocusedDistrictId] = useState<string>('mh-pune');
  const [mobileRailOpen, setMobileRailOpen] = useState(false);
  const [commandOpen, setCommandOpen] = useState(false);

  const [buyerTab, setBuyerTab] = useState<BuyerTab>('overview');
  const [supplierTab, setSupplierTab] = useState<SupplierTab>('overview');
  const [adminTab, setAdminTab] = useState<AdminTab>('overview');

  const [inspectPart, setInspectPart] = useState<CatalogPart | null>(null);
  const [rfqPart, setRfqPart] = useState<CatalogPart | null>(null);
  const [alertPrefill, setAlertPrefill] = useState<{ part: CatalogPart; notes?: string } | null>(
    null
  );
  const [surplusTarget, setSurplusTarget] = useState<{
    part: CatalogPart;
    offer: NearbySupplierOffer;
  } | null>(null);

  // Global Cmd+K / Ctrl+K keyboard shortcut for Command Palette
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        setCommandOpen((prev) => !prev);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, []);

  const navigate = (next: AppView) => {
    setView(next);
    setMobileRailOpen(false);
    window.scrollTo({ top: 0, behavior: prefersReduced ? 'auto' : 'smooth' });
  };

  const handleHeroSearch = (q: string, dist?: string) => {
    setSearchQuery(q);
    setSearchDistrict(dist ?? 'All');
    navigate('discover');
  };

  const handleOpenDistrict = (districtId: string) => {
    setFocusedDistrictId(districtId);
    navigate('districts');
  };

  const handleOpenUrgentAlerts = (part: CatalogPart, notes?: string) => {
    setAlertPrefill({ part, notes });
    navigate('alerts');
  };

  const buyerNav: Array<{ id: BuyerTab; label: string; icon: typeof LayoutDashboard }> = [
    { id: 'overview', label: 'Overview', icon: LayoutDashboard },
    { id: 'alerts', label: 'Urgent Alerts', icon: BellRing },
    { id: 'saved', label: 'Saved Parts', icon: Bookmark },
    { id: 'rfqs', label: 'RFQs', icon: FileText },
    { id: 'quotations', label: 'Quotations', icon: ClipboardCheck },
    { id: 'orders', label: 'Orders', icon: Truck },
    { id: 'surplus', label: 'Surplus', icon: Factory },
    { id: 'settings', label: 'Organization', icon: Settings },
  ];

  const supplierNav: Array<{ id: SupplierTab; label: string; icon: typeof LayoutDashboard }> = [
    { id: 'overview', label: 'Overview', icon: LayoutDashboard },
    { id: 'inventory', label: 'Inventory & CSV', icon: Package },
    { id: 'catalog', label: 'Add Part', icon: Layers },
    { id: 'rfqs', label: 'Incoming RFQs', icon: FileText },
    { id: 'quotations', label: 'Quotations', icon: ClipboardCheck },
    { id: 'orders', label: 'Dispatch', icon: Truck },
    { id: 'analytics', label: 'Analytics', icon: BarChart3 },
    { id: 'profile', label: 'Profile', icon: Building2 },
  ];

  const adminNav: Array<{ id: AdminTab; label: string; icon: typeof LayoutDashboard }> = [
    { id: 'overview', label: 'Overview', icon: LayoutDashboard },
    { id: 'districts', label: '36-District DB', icon: MapIcon },
    { id: 'verification', label: 'Verification', icon: ShieldCheck },
    { id: 'quality', label: 'Freshness', icon: Database },
    { id: 'audit', label: 'Audit Logs', icon: ScrollText },
  ];

  const displayName = profile?.organizationName ?? user?.displayName ?? 'Guest Engineer';
  const displayHandle = user?.email ?? 'Sign in to sync workspace';
  const initials = displayName
    .split(' ')
    .slice(0, 2)
    .map((s) => s[0]?.toUpperCase() ?? '')
    .join('');

  const renderSidebarContent = () => (
    <div className="flex flex-col h-full bg-white dark:bg-[#111415]">
      {/* Brand Lockup */}
      <div className="h-[72px] px-5 flex items-center justify-between shrink-0">
        <button
          type="button"
          onClick={() => navigate('board')}
          className="inline-flex items-center gap-2.5 whitespace-nowrap shrink-0 cursor-pointer"
        >
          <span
            aria-hidden="true"
            className="w-8 h-8 rounded-full bg-[#111415] dark:bg-[#B8F92E] flex items-center justify-center shadow-xs"
          >
            <span className="w-3.5 h-3.5 rounded-full border-[2.5px] border-white dark:border-[#111415] relative">
              <span className="absolute -bottom-0.5 -right-0.5 w-1.5 h-1.5 rounded-full bg-[#B8F92E] dark:bg-[#111415]" />
            </span>
          </span>
          <span className="font-display text-lg font-bold tracking-tight text-[#111415] dark:text-white">
            INDIQ
          </span>
        </button>

        <button
          type="button"
          onClick={() => setMobileRailOpen(false)}
          aria-label="Close sidebar"
          className="lg:hidden p-1.5 rounded-lg text-slate-500 hover:text-slate-900 dark:hover:text-white cursor-pointer"
        >
          <X className="w-4 h-4" />
        </button>
      </div>

      {/* Main + Other Grouped Navigation */}
      <nav aria-label="Primary sidebar navigation" className="flex-1 overflow-y-auto px-4 py-2 space-y-6">
        {/* Group 1: Main */}
        <div className="space-y-1">
          <div className="px-3 pb-1.5 text-[11px] font-medium text-slate-400 dark:text-slate-500">
            Main
          </div>
          {MAIN_NAV_ITEMS.map((item) => {
            const Icon = item.icon;
            const isActive = view === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => navigate(item.id)}
                className={`w-full flex items-center gap-3 px-3.5 py-2.5 rounded-xl text-[13px] font-medium transition-all duration-150 whitespace-nowrap cursor-pointer ${
                  isActive
                    ? 'indiq-nav-active text-white font-semibold'
                    : 'text-slate-500 dark:text-slate-400 hover:text-[#111415] dark:hover:text-white hover:bg-slate-100/70 dark:hover:bg-white/[0.04]'
                }`}
              >
                <Icon
                  className={`w-4 h-4 shrink-0 ${
                    isActive ? 'text-white' : 'text-slate-400 dark:text-slate-500'
                  }`}
                />
                <span className="truncate">{item.label}</span>
              </button>
            );
          })}
        </div>

        {/* Group 2: Other */}
        <div className="space-y-1">
          <div className="px-3 pb-1.5 text-[11px] font-medium text-slate-400 dark:text-slate-500">
            Other
          </div>
          {OTHER_NAV_ITEMS.map((item) => {
            const Icon = item.icon;
            const isActive = view === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => navigate(item.id)}
                className={`w-full flex items-center gap-3 px-3.5 py-2.5 rounded-xl text-[13px] font-medium transition-all duration-150 whitespace-nowrap cursor-pointer ${
                  isActive
                    ? 'indiq-nav-active text-white font-semibold'
                    : 'text-slate-500 dark:text-slate-400 hover:text-[#111415] dark:hover:text-white hover:bg-slate-100/70 dark:hover:bg-white/[0.04]'
                }`}
              >
                <Icon
                  className={`w-4 h-4 shrink-0 ${
                    isActive ? 'text-white' : 'text-slate-400 dark:text-slate-500'
                  }`}
                />
                <span className="truncate">{item.label}</span>
              </button>
            );
          })}
        </div>

        {/* Contextual Workspace Sub-Tabs when inside Workspace */}
        {view === 'workspace' && (
          <div className="pt-3 border-t border-slate-100 dark:border-slate-800 space-y-2.5">
            <div className="px-2 text-[11px] font-medium text-slate-400 dark:text-slate-500">
              Active Role
            </div>
            <div className="grid grid-cols-3 gap-1 p-1 rounded-xl bg-slate-100 dark:bg-[#191E20] text-[11px] font-semibold">
              {(['buyer', 'supplier', 'admin'] as const).map((r) => (
                <button
                  key={r}
                  type="button"
                  onClick={() => setActiveRole(r)}
                  className={`py-1.5 rounded-lg capitalize transition-colors cursor-pointer ${
                    activeRole === r
                      ? 'bg-[#111415] dark:bg-[#B8F92E] text-white dark:text-[#111415]'
                      : 'text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
                  }`}
                >
                  {r}
                </button>
              ))}
            </div>

            <div className="space-y-0.5">
              {activeRole === 'buyer' &&
                buyerNav.map((tab) => {
                  const Icon = tab.icon;
                  return (
                    <button
                      key={tab.id}
                      type="button"
                      onClick={() => {
                        setBuyerTab(tab.id);
                        setMobileRailOpen(false);
                      }}
                      className={`w-full flex items-center gap-2.5 px-3 py-1.5 rounded-lg text-xs transition-colors cursor-pointer ${
                        buyerTab === tab.id
                          ? 'bg-[#E9FCA8]/70 dark:bg-[#243414] text-[#111415] dark:text-[#C5FA4B] font-semibold'
                          : 'text-slate-500 dark:text-slate-400 hover:text-[#111415] dark:hover:text-white'
                      }`}
                    >
                      <Icon className="w-3.5 h-3.5 shrink-0" />
                      <span className="truncate">{tab.label}</span>
                    </button>
                  );
                })}

              {activeRole === 'supplier' &&
                supplierNav.map((tab) => {
                  const Icon = tab.icon;
                  return (
                    <button
                      key={tab.id}
                      type="button"
                      onClick={() => {
                        setSupplierTab(tab.id);
                        setMobileRailOpen(false);
                      }}
                      className={`w-full flex items-center gap-2.5 px-3 py-1.5 rounded-lg text-xs transition-colors cursor-pointer ${
                        supplierTab === tab.id
                          ? 'bg-[#E9FCA8]/70 dark:bg-[#243414] text-[#111415] dark:text-[#C5FA4B] font-semibold'
                          : 'text-slate-500 dark:text-slate-400 hover:text-[#111415] dark:hover:text-white'
                      }`}
                    >
                      <Icon className="w-3.5 h-3.5 shrink-0" />
                      <span className="truncate">{tab.label}</span>
                    </button>
                  );
                })}

              {activeRole === 'admin' &&
                adminNav.map((tab) => {
                  const Icon = tab.icon;
                  return (
                    <button
                      key={tab.id}
                      type="button"
                      onClick={() => {
                        setAdminTab(tab.id);
                        setMobileRailOpen(false);
                      }}
                      className={`w-full flex items-center gap-2.5 px-3 py-1.5 rounded-lg text-xs transition-colors cursor-pointer ${
                        adminTab === tab.id
                          ? 'bg-[#E9FCA8]/70 dark:bg-[#243414] text-[#111415] dark:text-[#C5FA4B] font-semibold'
                          : 'text-slate-500 dark:text-slate-400 hover:text-[#111415] dark:hover:text-white'
                      }`}
                    >
                      <Icon className="w-3.5 h-3.5 shrink-0" />
                      <span className="truncate">{tab.label}</span>
                    </button>
                  );
                })}
            </div>
          </div>
        )}
      </nav>

      {/* Bottom Auth Action (mirrors clean "Log out" footer in reference) */}
      <div className="p-4 border-t border-slate-100 dark:border-slate-800/80 shrink-0">
        {user ? (
          <button
            type="button"
            onClick={() => void handleSignOut()}
            className="w-full flex items-center gap-2.5 px-3.5 py-2.5 rounded-xl text-[13px] font-medium text-slate-500 dark:text-slate-400 hover:text-rose-600 dark:hover:text-rose-400 hover:bg-rose-50/70 dark:hover:bg-rose-950/30 transition-colors cursor-pointer"
          >
            <LogOut className="w-4 h-4 shrink-0" />
            <span>Log out</span>
          </button>
        ) : (
          <button
            type="button"
            onClick={() => navigate('auth')}
            className="w-full flex items-center gap-2.5 px-3.5 py-2.5 rounded-xl text-[13px] font-medium text-slate-600 dark:text-slate-300 hover:text-[#111415] dark:hover:text-white hover:bg-slate-100/80 dark:hover:bg-white/[0.05] transition-colors cursor-pointer"
          >
            <LogIn className="w-4 h-4 shrink-0" />
            <span>Sign in</span>
          </button>
        )}
      </div>
    </div>
  );

  return (
    <div className="min-h-screen flex bg-[#F4F6F5] dark:bg-[#0A0C0D] text-[#111415] dark:text-[#F8FAFC]">
      {/* Desktop Persistent White Sidebar */}
      <aside className="hidden lg:flex lg:flex-col lg:w-[236px] shrink-0 sticky top-0 h-screen border-r border-slate-200/75 dark:border-slate-800/90">
        {renderSidebarContent()}
      </aside>

      {/* Mobile Slide-Over Sidebar Drawer */}
      <AnimatePresence>
        {mobileRailOpen && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.16 }}
            className="fixed inset-0 z-50 lg:hidden flex bg-black/45 backdrop-blur-[2px]"
            onClick={() => setMobileRailOpen(false)}
          >
            <motion.aside
              initial={prefersReduced ? false : { x: -250 }}
              animate={{ x: 0 }}
              exit={prefersReduced ? undefined : { x: -250 }}
              transition={{ duration: 0.2, ease: [0.16, 1, 0.3, 1] }}
              onClick={(e) => e.stopPropagation()}
              className="w-[252px] max-w-[85vw] h-full bg-white dark:bg-[#111415] shadow-2xl"
            >
              {renderSidebarContent()}
            </motion.aside>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Right Main Canvas (Top Utility Bar + Active View) */}
      <div className="flex-1 min-w-0 flex flex-col">
        {/* Signature Floating-Style Top Utility Bar */}
        <header className="sticky top-0 z-30 h-[72px] px-4 sm:px-6 lg:px-8 flex items-center justify-between gap-4 bg-[#F4F6F5]/90 dark:bg-[#0A0C0D]/90 backdrop-blur-md">
          {/* Left: Mobile Sidebar Trigger + Rounded Search Bar with Lime Shortcut */}
          <div className="flex items-center gap-3 flex-1 max-w-md min-w-0">
            <button
              type="button"
              onClick={() => setMobileRailOpen(true)}
              aria-label="Open navigation menu"
              className="lg:hidden inline-flex items-center justify-center w-10 h-10 rounded-full bg-white dark:bg-[#14181A] border border-slate-200/80 dark:border-slate-800 text-slate-700 dark:text-slate-200 shrink-0 cursor-pointer"
            >
              <Menu className="w-4 h-4" />
            </button>

            <button
              type="button"
              onClick={() => setCommandOpen(true)}
              className="flex-1 min-w-0 h-11 pl-4 pr-1.5 rounded-full bg-white dark:bg-[#14181A] border border-slate-200/75 dark:border-slate-800 hover:border-slate-300 dark:hover:border-slate-700 flex items-center justify-between gap-3 text-left transition-colors shadow-[0_1px_2px_rgba(0,0,0,0.03)] cursor-pointer"
            >
              <span className="inline-flex items-center gap-2.5 text-sm text-slate-400 truncate">
                <Search className="w-4 h-4 shrink-0" />
                <span className="truncate">Search parts, 36 districts...</span>
              </span>
              <span className="hidden sm:inline-flex items-center px-3 py-1.5 rounded-full bg-[#E6FD9A] dark:bg-[#243414] text-[#111415] dark:text-[#C5FA4B] font-mono text-[11px] font-semibold whitespace-nowrap shrink-0">
                ⌘ + K
              </span>
            </button>
          </div>

          {/* Right: Electric-Lime Theme Toggle + Urgent Alerts Bell + Profile */}
          <div className="flex items-center gap-2.5 shrink-0">
            {/* Tactile Theme Switch Capsule */}
            <div
              role="group"
              aria-label="Theme selector"
              className="inline-flex items-center p-1 rounded-full bg-white dark:bg-[#14181A] border border-slate-200/75 dark:border-slate-800 shadow-[0_1px_2px_rgba(0,0,0,0.03)]"
            >
              <button
                type="button"
                onClick={() => {
                  if (!darkMode) toggleDarkMode();
                }}
                aria-label="Switch to dark mode"
                className={`w-8 h-8 rounded-full flex items-center justify-center transition-colors cursor-pointer ${
                  darkMode
                    ? 'bg-[#B8F92E] text-[#111415]'
                    : 'text-slate-500 hover:text-[#111415]'
                }`}
              >
                <Moon className="w-4 h-4" />
              </button>
              <button
                type="button"
                onClick={() => {
                  if (darkMode) toggleDarkMode();
                }}
                aria-label="Switch to light mode"
                className={`w-8 h-8 rounded-full flex items-center justify-center transition-colors cursor-pointer ${
                  !darkMode
                    ? 'bg-[#B8F92E] text-[#111415]'
                    : 'text-slate-400 hover:text-white'
                }`}
              >
                <Sun className="w-4 h-4" />
              </button>
            </div>

            {/* Functional Urgent Alerts Shortcut */}
            <button
              type="button"
              onClick={() => navigate('alerts')}
              aria-label="Open Urgent Downtime Alerts"
              className={`w-10 h-10 rounded-full border flex items-center justify-center transition-colors cursor-pointer ${
                view === 'alerts'
                  ? 'bg-[#111415] dark:bg-[#B8F92E] border-[#111415] dark:border-[#B8F92E] text-white dark:text-[#111415]'
                  : 'bg-white dark:bg-[#14181A] border-slate-200/75 dark:border-slate-800 text-slate-700 dark:text-slate-200 hover:border-slate-300 dark:hover:border-slate-700'
              }`}
            >
              <Bell className="w-4 h-4" />
            </button>

            {/* User Profile Pill */}
            <button
              type="button"
              onClick={() => navigate(user ? 'workspace' : 'auth')}
              className="hidden sm:inline-flex items-center gap-2.5 pl-1.5 pr-3 py-1 rounded-full bg-white dark:bg-[#14181A] border border-slate-200/75 dark:border-slate-800 hover:border-slate-300 dark:hover:border-slate-700 transition-colors cursor-pointer"
            >
              <span className="w-8 h-8 rounded-full bg-[#111415] dark:bg-[#243414] text-white dark:text-[#C5FA4B] text-xs font-bold flex items-center justify-center shrink-0">
                {initials || 'IN'}
              </span>
              <span className="text-left leading-tight max-w-[130px] truncate">
                <span className="block text-xs font-semibold text-[#111415] dark:text-white truncate">
                  {displayName}
                </span>
                <span className="block text-[10px] text-slate-400 truncate">
                  {displayHandle}
                </span>
              </span>
              <ChevronDown className="w-3.5 h-3.5 text-slate-400 shrink-0" />
            </button>
          </div>
        </header>

        {/* Active Viewport Content */}
        <main className="flex-1 min-w-0 pb-10">
          <AnimatePresence mode="wait">
            <motion.div
              key={view}
              initial={prefersReduced ? false : { opacity: 0, y: 6 }}
              animate={{ opacity: 1, y: 0 }}
              exit={prefersReduced ? undefined : { opacity: 0 }}
              transition={{ duration: 0.16, ease: [0.16, 1, 0.3, 1] }}
            >
              {view === 'board' && (
                <IndustrialBoardView
                  onNavigate={(v) => navigate(v)}
                  onOpenDistrict={handleOpenDistrict}
                  onSearchPart={handleHeroSearch}
                />
              )}

              {view === 'landing' && (
                <PublicLanding
                  onSearch={handleHeroSearch}
                  onNavigate={(v) => navigate(v)}
                  onOpenDistrict={handleOpenDistrict}
                  onOpenCommandPalette={() => setCommandOpen(true)}
                />
              )}

              {view === 'discover' && (
                <PartDiscoveryView
                  initialQuery={searchQuery}
                  initialDistrict={searchDistrict}
                  surplusOnlyDefault={false}
                  onInspectPart={(p) => setInspectPart(p)}
                  onOpenRfq={(p) => setRfqPart(p)}
                  onOpenSurplusRequest={(part, offer) => setSurplusTarget({ part, offer })}
                  onOpenCompare={() => navigate('compare')}
                />
              )}

              {view === 'parser' && (
                <SpecParserView
                  onSendToDiscovery={handleHeroSearch}
                  onInspectPart={(p) => setInspectPart(p)}
                  onOpenRfq={(p) => setRfqPart(p)}
                  onBroadcastUrgent={handleOpenUrgentAlerts}
                />
              )}

              {view === 'alerts' && (
                <UrgentAlertCenter
                  prefillPart={alertPrefill?.part ?? null}
                  prefillNotes={alertPrefill?.notes ?? ''}
                />
              )}

              {view === 'surplus' && (
                <PartDiscoveryView
                  initialQuery=""
                  initialDistrict="All"
                  surplusOnlyDefault={true}
                  onInspectPart={(p) => setInspectPart(p)}
                  onOpenRfq={(p) => setRfqPart(p)}
                  onOpenSurplusRequest={(part, offer) => setSurplusTarget({ part, offer })}
                  onOpenCompare={() => navigate('compare')}
                />
              )}

              {view === 'suppliers' && (
                <SupplierDirectoryView onOpenRfq={(p) => setRfqPart(p)} />
              )}

              {view === 'districts' && (
                <div className="max-w-[1380px] mx-auto px-4 sm:px-6 lg:px-8 py-4">
                  <DistrictIntelligenceDashboard
                    readOnlyPublic={!isAdmin}
                    initialDistrictId={focusedDistrictId}
                  />
                </div>
              )}

              {view === 'compare' && (
                <TechnicalCompareView onOpenRfq={(p) => setRfqPart(p)} />
              )}

              {view === 'about' && <AboutProvenanceView />}

              {view === 'auth' && (
                <AuthOnboardingView onComplete={() => navigate('workspace')} />
              )}

              {view === 'workspace' && (
                <div className="max-w-[1380px] mx-auto px-4 sm:px-6 lg:px-8 py-4 space-y-4">
                  {/* Mobile Role Switcher */}
                  <div className="lg:hidden flex items-center p-2 rounded-2xl bg-white dark:bg-[#131718] border border-slate-200/80 dark:border-slate-800">
                    <div className="grid grid-cols-3 gap-1 p-1 rounded-xl bg-slate-100 dark:bg-[#0A0C0D] text-xs font-semibold flex-1">
                      {(['buyer', 'supplier', 'admin'] as const).map((r) => (
                        <button
                          key={r}
                          type="button"
                          onClick={() => setActiveRole(r)}
                          className={`py-1.5 rounded-lg capitalize cursor-pointer ${
                            activeRole === r
                              ? 'bg-[#111415] dark:bg-[#B8F92E] text-white dark:text-[#111415]'
                              : 'text-slate-500 dark:text-slate-400'
                          }`}
                        >
                          {r}
                        </button>
                      ))}
                    </div>
                  </div>

                  {activeRole === 'buyer' && (
                    <BuyerDashboard
                      activeTab={buyerTab}
                      onChangeTab={setBuyerTab}
                      onOpenDiscover={() => navigate('discover')}
                      onOpenRfq={(p) => setRfqPart(p)}
                      onOpenSurplusRequest={(part, offer) => setSurplusTarget({ part, offer })}
                    />
                  )}
                  {activeRole === 'supplier' && (
                    <SupplierDashboard activeTab={supplierTab} onChangeTab={setSupplierTab} />
                  )}
                  {activeRole === 'admin' && <AdminDashboard activeTab={adminTab} />}
                  {activeRole === 'admin' && !isAdmin && (
                    <div className="mt-4 text-xs text-slate-500">
                      Switch to Buyer or Supplier roles in the sidebar to test procurement and
                      inventory workflows.
                    </div>
                  )}
                </div>
              )}
            </motion.div>
          </AnimatePresence>
        </main>
      </div>

      {/* Global Command Palette (Cmd+K / Ctrl+K) */}
      <CommandPaletteModal
        open={commandOpen}
        onClose={() => setCommandOpen(false)}
        onNavigate={(v) => navigate(v)}
        onOpenDistrict={handleOpenDistrict}
        onSearchPart={handleHeroSearch}
        onToggleDarkMode={toggleDarkMode}
        darkMode={darkMode}
        isSignedIn={Boolean(user)}
      />

      {/* Global Interactive Modals */}
      {inspectPart && (
        <PartDetailModal
          part={inspectPart}
          onClose={() => setInspectPart(null)}
          onOpenRfq={(p) => setRfqPart(p)}
          onOpenSurplusRequest={(part, offer) => setSurplusTarget({ part, offer })}
        />
      )}

      {rfqPart && (
        <CreateRfqModal
          part={rfqPart}
          onClose={() => setRfqPart(null)}
          onOpenAlertCenter={handleOpenUrgentAlerts}
        />
      )}

      {surplusTarget && (
        <SurplusRequestModal
          part={surplusTarget.part}
          offer={surplusTarget.offer}
          onClose={() => setSurplusTarget(null)}
        />
      )}

      {/* Toast Notifications */}
      {toasts.length > 0 && (
        <div className="fixed bottom-4 right-4 z-50 space-y-2 max-w-sm w-full pointer-events-none">
          <AnimatePresence>
            {toasts.map((t) => (
              <motion.div
                key={t.id}
                initial={prefersReduced ? false : { opacity: 0, y: 12, scale: 0.98 }}
                animate={{ opacity: 1, y: 0, scale: 1 }}
                exit={prefersReduced ? undefined : { opacity: 0, y: 6, scale: 0.98 }}
                transition={{ duration: 0.18 }}
                className="pointer-events-auto flex items-center justify-between gap-3 px-4 py-3 rounded-2xl bg-[#111415] dark:bg-white text-white dark:text-[#111415] text-xs font-medium shadow-lg"
              >
                <span>{t.text}</span>
                <button
                  type="button"
                  onClick={() => dismissToast(t.id)}
                  className="opacity-70 hover:opacity-100 cursor-pointer"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              </motion.div>
            ))}
          </AnimatePresence>
        </div>
      )}
    </div>
  );
}

export default function App() {
  return (
    <ErrorBoundary>
      <IndiqProvider>
        <IndiqShell />
      </IndiqProvider>
    </ErrorBoundary>
  );
}
