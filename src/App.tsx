import { lazy, Suspense, useEffect, useMemo, useState } from 'react';
import { QueryClient, QueryClientProvider, useQueryClient } from '@tanstack/react-query';
import { AnimatePresence, motion, useReducedMotion } from 'motion/react';
import {
  ArrowLeft,
  BarChart3,
  Bell,
  BellRing,
  Bookmark,
  BookOpen,
  Box,
  Building2,
  ClipboardCheck,
  Compass,
  Cpu,
  Database,
  Factory,
  FileSearch,
  FileText,
  FlaskConical,
  Layers,
  LayoutDashboard,
  Loader2,
  LogIn,
  LogOut,
  Map as MapIcon,
  Menu,
  Moon,
  Package,
  QrCode,
  RotateCcw,
  Scale,
  ScrollText,
  Search,
  Settings,
  ShieldCheck,
  ShoppingCart,
  Sun,
  Truck,
  Users,
  X,
  Zap,
} from 'lucide-react';
import { CreateRfqModal, PartDetailModal, SurplusRequestModal } from './components/ActionModals';
import type { AdminTab } from './components/AdminDashboard';
import type { BuyerTab } from './components/BuyerDashboard';
import { CommandPaletteModal, type CommandView } from './components/CommandPaletteModal';
import { ErrorBoundary } from './components/ErrorBoundary';
import { ExpressHoldModal } from './components/ExpressHoldModal';
import { NotificationsDrawer } from './components/NotificationsDrawer';
import { OfflineIndicator, PWAInstallButton } from './components/PWAControls';
import { ProcurementCartDrawer } from './components/ProcurementCartDrawer';
import { PublicLanding } from './components/PublicLanding';
import type { SupplierTab } from './components/SupplierDashboard';
import { Button, NavigationItem } from './components/ui/IndiqPrimitives';
import { CartProvider, useCart } from './context/CartContext';
import { DemoProvider, useDemo } from './context/DemoContext';
import { IndiqProvider, useIndiq } from './context/IndiqContext';
import { LocationProvider } from './context/LocationContext';
import { fetchNotifications, markNotificationRead } from './lib/firestoreService';
import type {
  AppNotification,
  CatalogPart,
  NearbySupplierOffer,
  PlantDepartment,
} from './types/indiq';

const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      staleTime: 30_000,
      retry: 1,
      refetchOnWindowFocus: false,
    },
  },
});

const AboutProvenanceView = lazy(() =>
  import('./components/AboutProvenanceView').then((m) => ({ default: m.AboutProvenanceView }))
);
const AdminDashboard = lazy(() =>
  import('./components/AdminDashboard').then((m) => ({ default: m.AdminDashboard }))
);
const AuthOnboardingView = lazy(() =>
  import('./components/AuthOnboardingView').then((m) => ({ default: m.AuthOnboardingView }))
);
const BuyerDashboard = lazy(() =>
  import('./components/BuyerDashboard').then((m) => ({ default: m.BuyerDashboard }))
);
const Catalog3DExplorerView = lazy(() =>
  import('./components/Catalog3DExplorerView').then((m) => ({ default: m.Catalog3DExplorerView }))
);
const ClusterPilotHubView = lazy(() =>
  import('./components/ClusterPilotHubView').then((m) => ({ default: m.ClusterPilotHubView }))
);
const DistrictIntelligenceDashboard = lazy(() =>
  import('./components/DistrictIntelligenceDashboard').then((m) => ({
    default: m.DistrictIntelligenceDashboard,
  }))
);
const IndiqNetworkView = lazy(() =>
  import('./components/IndiqNetworkView').then((m) => ({ default: m.IndiqNetworkView }))
);
const IndustrialBoardView = lazy(() =>
  import('./components/IndustrialBoardView').then((m) => ({ default: m.IndustrialBoardView }))
);
const OrganizationOnboardingView = lazy(() =>
  import('./components/OrganizationOnboardingView').then((m) => ({
    default: m.OrganizationOnboardingView,
  }))
);
const LineDownIntelligenceView = lazy(() =>
  import('./components/LineDownIntelligenceView').then((m) => ({
    default: m.LineDownIntelligenceView,
  }))
);
const NetworkModulesHub = lazy(() =>
  import('./components/NetworkModulesHub').then((m) => ({ default: m.NetworkModulesHub }))
);
import type { NetworkHubTab } from './components/NetworkModulesHub';
import type { IndiqModuleId } from './types/network';
const MachineQrHubView = lazy(() =>
  import('./components/MachineQrHubView').then((m) => ({ default: m.MachineQrHubView }))
);
const PartDiscoveryView = lazy(() =>
  import('./components/PartDiscoveryView').then((m) => ({ default: m.PartDiscoveryView }))
);
const SpecParserView = lazy(() =>
  import('./components/SpecParserView').then((m) => ({ default: m.SpecParserView }))
);
const SupplierDashboard = lazy(() =>
  import('./components/SupplierDashboard').then((m) => ({ default: m.SupplierDashboard }))
);
const SupplierDirectoryView = lazy(() =>
  import('./components/SupplierDirectoryView').then((m) => ({ default: m.SupplierDirectoryView }))
);
const TechnicalCompareView = lazy(() =>
  import('./components/TechnicalCompareView').then((m) => ({ default: m.TechnicalCompareView }))
);
const UrgentAlertCenter = lazy(() =>
  import('./components/UrgentAlertCenter').then((m) => ({ default: m.UrgentAlertCenter }))
);
const UserGuideView = lazy(() =>
  import('./components/UserGuideView').then((m) => ({ default: m.UserGuideView }))
);

function ViewLoadingFallback() {
  return (
    <div className="max-w-7xl mx-auto px-6 lg:px-8 py-20 flex flex-col items-center justify-center gap-3 text-zinc-500 dark:text-[#A1A1AA]">
      <Loader2 className="w-6 h-6 animate-spin text-[#09090B] dark:text-[#B8F34A]" />
      <span className="font-mono text-xs uppercase tracking-wider">Loading workspace view...</span>
    </div>
  );
}

type AppView = CommandView;

const LINE_DOWN_NAV: Array<{
  id: AppView;
  label: string;
  meta?: string;
  icon: typeof Search;
}> = [
  { id: 'linedown', label: 'LineDown Intelligence', meta: 'Core', icon: Zap },
  { id: 'modules', label: '7-Module Network Hub', meta: 'Net', icon: Factory },
  { id: 'discover', label: 'Find Spares', icon: Search },
  { id: 'suppliers', label: 'Nearby Map', icon: Compass },
  { id: 'pilot', label: 'Emergency Hub', icon: Factory },
];

const INTELLIGENCE_NAV: Array<{
  id: AppView;
  label: string;
  meta?: string;
  icon: typeof Search;
}> = [
  { id: 'machines', label: 'Machine QR Tags', meta: '2 AM', icon: QrCode },
  { id: 'parser', label: 'Spec Finder', icon: FileSearch },
  { id: 'compare', label: 'Compare Parts', icon: Scale },
  { id: 'catalog3d', label: '3D Assemblies', icon: Box },
  { id: 'network', label: 'INDIQ Network', icon: Users },
  { id: 'alerts', label: 'Urgent Alerts', icon: BellRing },
  { id: 'guide', label: 'User Guide', icon: BookOpen },
];

const PUBLIC_TOP_LINKS: Array<{ id: AppView; label: string }> = [
  { id: 'linedown', label: 'LineDown' },
  { id: 'modules', label: 'Network Hub' },
  { id: 'discover', label: 'Find Spares' },
  { id: 'suppliers', label: 'Nearby Map' },
  { id: 'guide', label: 'User Guide' },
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
    notify,
    catalogParts,
    suppliers,
    inventory,
    createNewRfq,
  } = useIndiq();

  const {
    activeDemoAccount,
    isDemoMode,
    exitDemoMode,
    resetDemoSandbox,
  } = useDemo();

  const { openDrawer: openCartDrawer, totalUnits: cartTotalUnits } = useCart();
  const rqClient = useQueryClient();
  const prefersReduced = useReducedMotion();

  const canAccessAdmin = isAdmin || activeDemoAccount?.roleId === 'platform_admin_sandbox';
  const isAuthenticatedOrDemo = Boolean(user || isDemoMode);

  const initialScannedMachineId = useMemo(() => {
    if (typeof window === 'undefined') return null;
    return new URLSearchParams(window.location.search).get('machine');
  }, []);

  // Default to the public B2B editorial homepage, or auto-open scanned machine QR tag
  const [view, setView] = useState<AppView>(() =>
    initialScannedMachineId ? 'machines' : 'landing'
  );
  const [scannedMachineId, setScannedMachineId] = useState<string | null>(initialScannedMachineId);
  const [searchQuery, setSearchQuery] = useState('');
  const [searchDistrict, setSearchDistrict] = useState('All');
  const [searchDepartment, setSearchDepartment] = useState<PlantDepartment | 'All'>('All');
  const [focusedDistrictId, setFocusedDistrictId] = useState<string>('mh-ahilyanagar');
  const [mobileRailOpen, setMobileRailOpen] = useState(false);
  const [commandOpen, setCommandOpen] = useState(false);
  const [notificationsOpen, setNotificationsOpen] = useState(false);
  const [notifications, setNotifications] = useState<AppNotification[]>([]);
  const [resettingDemo, setResettingDemo] = useState(false);

  const [buyerTab, setBuyerTab] = useState<BuyerTab>('overview');
  const [supplierTab, setSupplierTab] = useState<SupplierTab>('overview');
  const [adminTab, setAdminTab] = useState<AdminTab>('overview');
  const [networkHubTab, setNetworkHubTab] = useState<NetworkHubTab>('capacity');
  const [networkHubQuery, setNetworkHubQuery] = useState('');

  const [inspectPart, setInspectPart] = useState<CatalogPart | null>(null);
  const [rfqPart, setRfqPart] = useState<CatalogPart | null>(null);
  const [alertPrefill, setAlertPrefill] = useState<{ part: CatalogPart; notes?: string } | null>(
    null
  );
  const [surplusTarget, setSurplusTarget] = useState<{
    part: CatalogPart;
    offer: NearbySupplierOffer;
  } | null>(null);
  const [expressHoldTarget, setExpressHoldTarget] = useState<{
    part: CatalogPart;
    offer: NearbySupplierOffer;
    hourlyDowntimeInr?: number;
  } | null>(null);
  const [expressHoldRefreshKey, setExpressHoldRefreshKey] = useState(0);

  // Clear cached React Query results whenever user identity or demo sandbox role switches
  useEffect(() => {
    rqClient.clear();
  }, [user?.uid, activeDemoAccount?.roleId, rqClient]);

  // Sync workspace role when switching into a Demo Sandbox role
  useEffect(() => {
    if (activeDemoAccount) {
      setActiveRole(activeDemoAccount.workspaceRole);
    }
  }, [activeDemoAccount, setActiveRole]);

  // Enforce RBAC if a non-admin session lands on admin role
  useEffect(() => {
    if (!canAccessAdmin && activeRole === 'admin') {
      setActiveRole('buyer');
    }
  }, [canAccessAdmin, activeRole, setActiveRole]);

  // Load notifications for authenticated users or isolated demo sessions
  useEffect(() => {
    let active = true;
    if (isDemoMode && activeDemoAccount) {
      setNotifications([
        {
          id: 'demo-notif-1',
          recipientUid: `demo:${activeDemoAccount.roleId}`,
          category: 'system',
          title: `Demo Sandbox Active: ${activeDemoAccount.roleLabel}`,
          message: `All writes for ${activeDemoAccount.organizationName} are isolated from production Maharashtra records.`,
          isRead: false,
          actionView: 'network',
          createdAt: new Date().toISOString(),
        },
        {
          id: 'demo-notif-2',
          recipientUid: `demo:${activeDemoAccount.roleId}`,
          category: 'rfq',
          title: 'Multi-Line B2B Procurement Cart Ready',
          message: 'Add spare parts across 6 plant departments and submit consolidated RFQs in one step.',
          isRead: false,
          actionView: 'discover',
          createdAt: new Date(Date.now() - 1000 * 60 * 12).toISOString(),
        },
      ]);
      return;
    }
    if (!user) {
      setNotifications([]);
      return;
    }
    void fetchNotifications(user.uid)
      .then((list) => {
        if (active) setNotifications(list);
      })
      .catch(() => {
        if (active) setNotifications([]);
      });
    return () => {
      active = false;
    };
  }, [user, isDemoMode, activeDemoAccount]);

  const unreadNotifCount = useMemo(
    () => notifications.filter((n) => !n.isRead).length,
    [notifications]
  );

  const handleMarkNotificationRead = async (id: string) => {
    setNotifications((prev) => prev.map((n) => (n.id === id ? { ...n, isRead: true } : n)));
    if (user && !isDemoMode) {
      try {
        await markNotificationRead(id);
      } catch {
        // Optimistic update stays visible locally
      }
    }
  };

  const handleMarkAllNotificationsRead = async () => {
    const unreadIds = notifications.filter((n) => !n.isRead).map((n) => n.id);
    setNotifications((prev) => prev.map((n) => ({ ...n, isRead: true })));
    if (user && !isDemoMode) {
      await Promise.allSettled(unreadIds.map((id) => markNotificationRead(id)));
    }
  };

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

  const openOperateWorkspace = (role: 'buyer' | 'supplier') => {
    setActiveRole(role);
    navigate('workspace');
  };

  const openGovernanceTab = (tab: AdminTab) => {
    if (!canAccessAdmin) return;
    setActiveRole('admin');
    setAdminTab(tab);
    navigate('workspace');
  };

  const handleHeroSearch = (q: string, dist?: string) => {
    setSearchQuery(q);
    setSearchDistrict(dist ?? 'All');
    setSearchDepartment('All');
    navigate('discover');
  };

  const handleSelectDepartment = (dept: PlantDepartment | 'All') => {
    setSearchDepartment(dept);
    setSearchQuery('');
    setSearchDistrict('All');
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

  const handleOpenNetworkModule = (moduleId: IndiqModuleId, rawQuery?: string) => {
    if (moduleId === 'partdna') {
      handleHeroSearch(rawQuery || '', 'All');
      return;
    }
    const tabMap: Record<Exclude<IndiqModuleId, 'partdna'>, NetworkHubTab> = {
      capacityx: 'capacity',
      jobbridge: 'jobwork',
      surplusx: 'surplus',
      servicegraph: 'service',
      loadmesh: 'logistics',
      trustmesh: 'trustmesh',
    };
    setNetworkHubTab(tabMap[moduleId]);
    setNetworkHubQuery(rawQuery || '');
    navigate('modules');
  };

  const handleResetDemoSandbox = async () => {
    setResettingDemo(true);
    const ok = await resetDemoSandbox();
    rqClient.invalidateQueries();
    setExpressHoldRefreshKey((k) => k + 1);
    setResettingDemo(false);
    notify(ok ? 'Demo sandbox data reset cleanly.' : 'Could not reset demo sandbox.', ok ? 'success' : 'error');
  };

  const buyerSubTabs: Array<{ id: BuyerTab; label: string; icon: typeof LayoutDashboard }> = [
    { id: 'overview', label: 'Overview', icon: LayoutDashboard },
    { id: 'rfqs', label: 'RFQs', icon: FileText },
    { id: 'quotations', label: 'Quotations', icon: ClipboardCheck },
    { id: 'orders', label: 'Orders', icon: Truck },
    { id: 'alerts', label: 'Urgent Alerts', icon: BellRing },
    { id: 'saved', label: 'Saved Parts', icon: Bookmark },
    { id: 'surplus', label: 'Surplus Requests', icon: Factory },
    { id: 'settings', label: 'Organization', icon: Settings },
  ];

  const supplierSubTabs: Array<{ id: SupplierTab; label: string; icon: typeof LayoutDashboard }> = [
    { id: 'overview', label: 'Overview', icon: LayoutDashboard },
    { id: 'inventory', label: 'Inventory & CSV', icon: Package },
    { id: 'catalog', label: 'Add Part', icon: Layers },
    { id: 'rfqs', label: 'Incoming RFQs', icon: FileText },
    { id: 'quotations', label: 'Quotations', icon: ClipboardCheck },
    { id: 'orders', label: 'Dispatch Orders', icon: Truck },
    { id: 'analytics', label: 'Analytics', icon: BarChart3 },
    { id: 'profile', label: 'Supplier Profile', icon: Building2 },
  ];

  const governItems: Array<{ id: AdminTab; label: string; icon: typeof LayoutDashboard }> = [
    { id: 'overview', label: 'Admin Overview', icon: LayoutDashboard },
    { id: 'ml', label: 'ML Intelligence', icon: Cpu },
    { id: 'verification', label: 'Supplier Verification', icon: ShieldCheck },
    { id: 'quality', label: 'Data Quality', icon: Database },
    { id: 'districts', label: 'District Governance', icon: MapIcon },
    { id: 'audit', label: 'Audit Logs', icon: ScrollText },
  ];

  const displayName =
    activeDemoAccount?.displayName ??
    profile?.organizationName ??
    user?.displayName ??
    'Guest Engineer';
  const displayHandle =
    activeDemoAccount?.username ?? user?.email ?? 'Sign in or launch demo';
  const initials = displayName
    .split(' ')
    .slice(0, 2)
    .map((s) => s[0]?.toUpperCase() ?? '')
    .join('');

  const BrandMark = ({ onClick }: { onClick: () => void }) => (
    <button
      type="button"
      onClick={onClick}
      className="inline-flex items-center gap-2.5 whitespace-nowrap shrink-0 cursor-pointer"
    >
      <span
        aria-hidden="true"
        className="w-7 h-7 rounded-[4px] bg-[#09090B] dark:bg-[#B8F34A] flex items-center justify-center"
      >
        <span className="w-3 h-3 border-2 border-[#B8F34A] dark:border-[#09090B]" />
      </span>
      <span className="font-display text-base font-bold tracking-tight text-[#09090B] dark:text-[#F4F4F2]">
        INDIQ
      </span>
    </button>
  );

  const DemoSandboxBanner = () =>
    isDemoMode && activeDemoAccount ? (
      <div
        role="status"
        className="w-full bg-[#09090B] dark:bg-[#141712] text-[#F4F4F2] border-b border-[#B8F34A]/35 px-4 py-2 text-xs"
      >
        <div className="max-w-[1400px] mx-auto flex flex-wrap items-center justify-between gap-2">
          <div className="flex flex-wrap items-center gap-2 min-w-0">
            <FlaskConical className="w-3.5 h-3.5 text-[#B8F34A] shrink-0" />
            <span className="font-mono text-[11px] font-semibold text-[#B8F34A]">
              DEMO SANDBOX
            </span>
            <span className="truncate text-zinc-200">
              {activeDemoAccount.roleLabel} · {activeDemoAccount.organizationName} ({activeDemoAccount.district})
            </span>
            <span className="hidden md:inline text-zinc-400">
              · Production database isolated
            </span>
          </div>
          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              disabled={resettingDemo}
              onClick={() => void handleResetDemoSandbox()}
              className="inline-flex items-center gap-1 px-2.5 py-1 rounded border border-zinc-700 hover:border-[#B8F34A] text-[11px] font-mono text-zinc-200 hover:text-[#B8F34A] cursor-pointer disabled:opacity-50"
            >
              <RotateCcw className="w-3 h-3" />
              {resettingDemo ? 'Resetting...' : 'Reset Demo'}
            </button>
            <button
              type="button"
              onClick={() => {
                exitDemoMode();
                notify('Exited Demo Sandbox mode.', 'info');
              }}
              className="px-2.5 py-1 rounded bg-[#B8F34A] text-[#09090B] text-[11px] font-semibold hover:opacity-90 cursor-pointer"
            >
              Exit Demo
            </button>
          </div>
        </div>
      </div>
    ) : null;

  const CartTriggerButton = () => (
    <button
      type="button"
      onClick={openCartDrawer}
      aria-label={`Open procurement cart (${cartTotalUnits} items)`}
      className="relative w-9 h-9 rounded-md bg-white dark:bg-[#111114] border border-[#09090B]/12 dark:border-[#F4F4F2]/12 flex items-center justify-center text-[#09090B] dark:text-[#F4F4F2] hover:border-[#09090B]/35 dark:hover:border-[#B8F34A]/50 transition-colors cursor-pointer"
    >
      <ShoppingCart className="w-4 h-4" />
      {cartTotalUnits > 0 && (
        <span className="absolute -top-1.5 -right-1.5 min-w-[18px] h-[18px] px-1 rounded-full bg-[#09090B] dark:bg-[#B8F34A] text-[#B8F34A] dark:text-[#09090B] font-mono text-[10px] font-bold flex items-center justify-center tabular-nums">
          {cartTotalUnits > 99 ? '99+' : cartTotalUnits}
        </span>
      )}
    </button>
  );

  const NotificationsTriggerButton = () => (
    <button
      type="button"
      onClick={() => setNotificationsOpen(true)}
      aria-label={`Open notifications (${unreadNotifCount} unread)`}
      className="relative w-9 h-9 rounded-md bg-white dark:bg-[#111114] border border-[#09090B]/12 dark:border-[#F4F4F2]/12 flex items-center justify-center text-[#09090B] dark:text-[#F4F4F2] hover:border-[#09090B]/35 dark:hover:border-[#B8F34A]/50 transition-colors cursor-pointer"
    >
      <Bell className="w-4 h-4" />
      {unreadNotifCount > 0 && (
        <span className="absolute -top-1.5 -right-1.5 min-w-[18px] h-[18px] px-1 rounded-full bg-rose-600 text-white font-mono text-[10px] font-bold flex items-center justify-center tabular-nums">
          {unreadNotifCount > 9 ? '9+' : unreadNotifCount}
        </span>
      )}
    </button>
  );

  const renderSidebarContent = () => (
    <div className="flex flex-col h-full bg-white dark:bg-[#0D0D10]">
      {/* Brand Lockup */}
      <div className="h-[64px] px-4 flex items-center justify-between border-b border-[#09090B]/10 dark:border-[#F4F4F2]/10 shrink-0">
        <BrandMark onClick={() => navigate('landing')} />
        <button
          type="button"
          onClick={() => setMobileRailOpen(false)}
          aria-label="Close sidebar"
          className="lg:hidden p-1.5 rounded-md text-zinc-500 hover:text-[#09090B] dark:hover:text-[#F4F4F2] cursor-pointer"
        >
          <X className="w-4 h-4" />
        </button>
      </div>

      {/* Back to Public Homepage */}
      <div className="px-3 pt-3">
        <button
          type="button"
          onClick={() => navigate('landing')}
          className="w-full flex items-center gap-2 px-3 py-1.5 rounded-md font-mono text-[11px] text-zinc-500 dark:text-[#A1A1AA] hover:text-[#09090B] dark:hover:text-[#B8F34A] hover:bg-[#09090B]/[0.04] dark:hover:bg-[#F4F4F2]/[0.04] transition-colors cursor-pointer"
        >
          <ArrowLeft className="w-3.5 h-3.5" />
          Public Homepage
        </button>
      </div>

      {/* Focused Navigation Groups */}
      <nav aria-label="INDIQ application navigation" className="flex-1 overflow-y-auto px-3 py-4 space-y-5">
        {/* GROUP 1: CORE WORKFLOW */}
        <div className="space-y-1">
          <div className="px-3 pb-1 font-mono text-[10px] font-semibold tracking-wider text-zinc-400 dark:text-zinc-500">
            CORE WORKFLOW
          </div>
          {LINE_DOWN_NAV.map((item) => (
            <NavigationItem
              key={item.id}
              icon={item.icon}
              label={item.label}
              meta={item.meta}
              active={view === item.id}
              onClick={() => navigate(item.id)}
            />
          ))}
        </div>

        {/* GROUP 2: TOOLS & NETWORK */}
        <div className="space-y-1">
          <div className="px-3 pb-1 font-mono text-[10px] font-semibold tracking-wider text-zinc-400 dark:text-zinc-500">
            TOOLS &amp; NETWORK
          </div>
          {INTELLIGENCE_NAV.map((item) => (
            <NavigationItem
              key={item.id}
              icon={item.icon}
              label={item.label}
              meta={item.meta}
              active={view === item.id}
              onClick={() => navigate(item.id)}
            />
          ))}
        </div>

        {/* GROUP 3: MY WORKSPACE */}
        <div className="space-y-1">
          <div className="px-3 pb-1 font-mono text-[10px] font-semibold tracking-wider text-zinc-400 dark:text-zinc-500">
            MY WORKSPACE
          </div>
          <NavigationItem
            icon={FileText}
            label="Buyer Orders & RFQs"
            active={view === 'workspace' && activeRole === 'buyer'}
            onClick={() => openOperateWorkspace('buyer')}
          />
          <NavigationItem
            icon={Package}
            label="Seller Stock & Quotes"
            active={view === 'workspace' && activeRole === 'supplier'}
            onClick={() => openOperateWorkspace('supplier')}
          />
          <NavigationItem
            icon={Building2}
            label="Register Organization"
            active={view === 'register-org'}
            onClick={() => navigate('register-org')}
          />

          {/* Contextual Buyer/Supplier Sub-Navigation */}
          {view === 'workspace' && activeRole === 'buyer' && (
            <div className="mt-2 ml-3 pl-3 border-l border-[#09090B]/12 dark:border-[#F4F4F2]/12 space-y-0.5">
              {buyerSubTabs.map((tab) => {
                const Icon = tab.icon;
                const active = buyerTab === tab.id;
                return (
                  <button
                    key={tab.id}
                    type="button"
                    onClick={() => {
                      setBuyerTab(tab.id);
                      setMobileRailOpen(false);
                    }}
                    className={`w-full flex items-center gap-2 px-2.5 py-1.5 rounded text-xs transition-colors cursor-pointer ${
                      active
                        ? 'bg-[#B8F34A]/25 dark:bg-[#B8F34A]/15 text-[#09090B] dark:text-[#B8F34A] font-semibold'
                        : 'text-zinc-500 dark:text-[#A1A1AA] hover:text-[#09090B] dark:hover:text-[#F4F4F2]'
                    }`}
                  >
                    <Icon className="w-3.5 h-3.5 shrink-0" />
                    <span className="truncate">{tab.label}</span>
                  </button>
                );
              })}
            </div>
          )}

          {view === 'workspace' && activeRole === 'supplier' && (
            <div className="mt-2 ml-3 pl-3 border-l border-[#09090B]/12 dark:border-[#F4F4F2]/12 space-y-0.5">
              {supplierSubTabs.map((tab) => {
                const Icon = tab.icon;
                const active = supplierTab === tab.id;
                return (
                  <button
                    key={tab.id}
                    type="button"
                    onClick={() => {
                      setSupplierTab(tab.id);
                      setMobileRailOpen(false);
                    }}
                    className={`w-full flex items-center gap-2 px-2.5 py-1.5 rounded text-xs transition-colors cursor-pointer ${
                      active
                        ? 'bg-[#B8F34A]/25 dark:bg-[#B8F34A]/15 text-[#09090B] dark:text-[#B8F34A] font-semibold'
                        : 'text-zinc-500 dark:text-[#A1A1AA] hover:text-[#09090B] dark:hover:text-[#F4F4F2]'
                    }`}
                  >
                    <Icon className="w-3.5 h-3.5 shrink-0" />
                    <span className="truncate">{tab.label}</span>
                  </button>
                );
              })}
            </div>
          )}
        </div>

        {/* GROUP 4: ADMIN — Strictly rendered ONLY for authenticated Admins or Demo Admin Sandbox */}
        {canAccessAdmin && (
          <div className="space-y-1 pt-2 border-t border-[#09090B]/10 dark:border-[#F4F4F2]/10">
            <div className="px-3 pb-1 flex items-center justify-between font-mono text-[10px] font-semibold tracking-wider text-zinc-400 dark:text-zinc-500">
              <span>ADMIN</span>
              <span className="text-[#4D7C0F] dark:text-[#B8F34A]">
                {isDemoMode ? 'SANDBOX' : 'GOVERN'}
              </span>
            </div>
            {governItems.map((item) => (
              <NavigationItem
                key={item.id}
                icon={item.icon}
                label={item.label}
                active={view === 'workspace' && activeRole === 'admin' && adminTab === item.id}
                onClick={() => openGovernanceTab(item.id)}
              />
            ))}
            <NavigationItem
              icon={Database}
              label="District Registry"
              active={view === 'districts'}
              onClick={() => navigate('districts')}
            />
            <NavigationItem
              icon={ShieldCheck}
              label="Data Provenance"
              active={view === 'about'}
              onClick={() => navigate('about')}
            />
          </div>
        )}
      </nav>

      {/* Bottom Auth Footer */}
      <div className="p-3 border-t border-[#09090B]/10 dark:border-[#F4F4F2]/10 shrink-0">
        {user ? (
          <button
            type="button"
            onClick={() => void handleSignOut()}
            className="w-full flex items-center gap-2.5 px-3 py-2 rounded-md text-xs font-medium text-zinc-600 dark:text-[#A1A1AA] hover:text-rose-600 dark:hover:text-rose-400 hover:bg-rose-500/10 transition-colors cursor-pointer"
          >
            <LogOut className="w-4 h-4 shrink-0" />
            <span>Sign out</span>
          </button>
        ) : isDemoMode ? (
          <button
            type="button"
            onClick={() => {
              exitDemoMode();
              navigate('auth');
            }}
            className="w-full flex items-center gap-2.5 px-3 py-2 rounded-md text-xs font-medium text-[#09090B] dark:text-[#B8F34A] bg-[#B8F34A]/20 border border-[#B8F34A]/40 hover:bg-[#B8F34A]/30 transition-colors cursor-pointer"
          >
            <LogOut className="w-4 h-4 shrink-0" />
            <span>Switch Demo / Sign In</span>
          </button>
        ) : (
          <button
            type="button"
            onClick={() => navigate('auth')}
            className="w-full flex items-center gap-2.5 px-3 py-2 rounded-md text-xs font-medium text-[#09090B] dark:text-[#F4F4F2] bg-[#F4F4F2] dark:bg-[#18181B] border border-[#09090B]/10 dark:border-[#F4F4F2]/10 hover:border-[#09090B]/35 dark:hover:border-[#B8F34A]/50 transition-colors cursor-pointer"
          >
            <LogIn className="w-4 h-4 shrink-0" />
            <span>Sign in / Demo</span>
          </button>
        )}
      </div>
    </div>
  );

  const GlobalModalsAndDrawers = (
    <>
      <CommandPaletteModal
        open={commandOpen}
        onClose={() => setCommandOpen(false)}
        onNavigate={(v) => navigate(v)}
        onOpenDistrict={handleOpenDistrict}
        onSearchPart={handleHeroSearch}
        onOpenGovernance={openGovernanceTab}
        onToggleDarkMode={toggleDarkMode}
        darkMode={darkMode}
        isSignedIn={isAuthenticatedOrDemo}
        isAdmin={canAccessAdmin}
      />

      <ProcurementCartDrawer
        onNavigateAuth={() => navigate('auth')}
        onNavigateRfqs={() => {
          setActiveRole('buyer');
          setBuyerTab('rfqs');
          navigate('workspace');
        }}
      />

      <NotificationsDrawer
        isOpen={notificationsOpen}
        onClose={() => setNotificationsOpen(false)}
        notifications={notifications}
        onMarkRead={(id) => void handleMarkNotificationRead(id)}
        onMarkAllRead={() => void handleMarkAllNotificationsRead()}
        onNavigateView={(target) => {
          setNotificationsOpen(false);
          navigate(target as AppView);
        }}
      />

      {inspectPart && (
        <PartDetailModal
          part={inspectPart}
          onClose={() => setInspectPart(null)}
          onOpenRfq={(p) => setRfqPart(p)}
          onOpenSurplusRequest={(part, offer) => setSurplusTarget({ part, offer })}
          onOpenExpressHold={(part, offer) => setExpressHoldTarget({ part, offer })}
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

      {expressHoldTarget && (
        <ExpressHoldModal
          part={expressHoldTarget.part}
          offer={expressHoldTarget.offer}
          defaultHourlyDowntimeInr={expressHoldTarget.hourlyDowntimeInr}
          onClose={() => setExpressHoldTarget(null)}
          onHoldCreated={() => setExpressHoldRefreshKey((k) => k + 1)}
        />
      )}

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
                className="pointer-events-auto flex items-center justify-between gap-3 px-4 py-3 rounded-md bg-[#09090B] dark:bg-[#F4F4F2] text-[#F4F4F2] dark:text-[#09090B] text-xs font-medium shadow-lg border border-[#F4F4F2]/12"
              >
                <span>{t.text}</span>
                <button
                  type="button"
                  onClick={() => dismissToast(t.id)}
                  aria-label="Dismiss notification"
                  className="opacity-70 hover:opacity-100 cursor-pointer"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              </motion.div>
            ))}
          </AnimatePresence>
        </div>
      )}
    </>
  );

  /* ==================== PUBLIC EDITORIAL SHELL (LANDING VIEW) ==================== */
  if (view === 'landing') {
    return (
      <div className="min-h-screen flex flex-col bg-[#F4F4F2] dark:bg-[#09090B] text-[#09090B] dark:text-[#F4F4F2]">
        <OfflineIndicator />
        <DemoSandboxBanner />

        {/* Clean 3-Zone Editorial Top Bar (Zero Admin Links Exposed Publicly) */}
        <header className="sticky top-0 z-40 h-[64px] border-b border-[#09090B]/10 dark:border-[#F4F4F2]/10 bg-[#F4F4F2]/92 dark:bg-[#09090B]/92 backdrop-blur-md">
          <div className="max-w-[1400px] mx-auto h-full px-4 sm:px-6 lg:px-8 flex items-center justify-between gap-4">
            <div className="flex items-center gap-6 min-w-0">
              <BrandMark onClick={() => navigate('landing')} />
              <nav aria-label="Public platform navigation" className="hidden lg:flex items-center gap-1">
                {PUBLIC_TOP_LINKS.map((link) => (
                  <button
                    key={link.id}
                    type="button"
                    onClick={() => navigate(link.id)}
                    className="px-3 py-1.5 rounded-md text-xs font-medium text-zinc-600 dark:text-[#A1A1AA] hover:text-[#09090B] dark:hover:text-[#F4F4F2] hover:bg-[#09090B]/[0.05] dark:hover:bg-[#F4F4F2]/[0.06] transition-colors whitespace-nowrap cursor-pointer"
                  >
                    {link.label}
                  </button>
                ))}
              </nav>
            </div>

            <div className="flex items-center gap-2 shrink-0">
              <PWAInstallButton />

              <button
                type="button"
                onClick={() => setCommandOpen(true)}
                aria-label="Open command search"
                className="hidden sm:inline-flex items-center gap-2 px-3 py-1.5 rounded-md bg-white dark:bg-[#111114] border border-[#09090B]/12 dark:border-[#F4F4F2]/12 text-xs text-zinc-500 dark:text-[#A1A1AA] hover:text-[#09090B] dark:hover:text-[#F4F4F2] transition-colors cursor-pointer"
              >
                <Search className="w-3.5 h-3.5" />
                <span>Search</span>
              </button>

              <CartTriggerButton />
              <NotificationsTriggerButton />

              <button
                type="button"
                onClick={toggleDarkMode}
                aria-label={darkMode ? 'Switch to light mode' : 'Switch to dark mode'}
                className="w-9 h-9 rounded-md bg-white dark:bg-[#111114] border border-[#09090B]/12 dark:border-[#F4F4F2]/12 flex items-center justify-center text-zinc-700 dark:text-[#F4F4F2] hover:border-[#09090B]/35 dark:hover:border-[#B8F34A]/50 transition-colors cursor-pointer"
              >
                {darkMode ? <Sun className="w-4 h-4" /> : <Moon className="w-4 h-4" />}
              </button>

              <Button
                variant="primary"
                size="sm"
                onClick={() => navigate(isAuthenticatedOrDemo ? 'workspace' : 'auth')}
              >
                {isAuthenticatedOrDemo ? 'Workspace' : 'Sign In'}
              </Button>

              <button
                type="button"
                onClick={() => setMobileRailOpen(true)}
                aria-label="Open navigation menu"
                className="lg:hidden w-9 h-9 rounded-md bg-white dark:bg-[#111114] border border-[#09090B]/12 dark:border-[#F4F4F2]/12 flex items-center justify-center cursor-pointer"
              >
                <Menu className="w-4 h-4" />
              </button>
            </div>
          </div>
        </header>

        {/* Mobile Public Drawer */}
        <AnimatePresence>
          {mobileRailOpen && (
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              transition={{ duration: 0.15 }}
              className="fixed inset-0 z-50 lg:hidden flex bg-[#09090B]/55"
              onClick={() => setMobileRailOpen(false)}
            >
              <motion.aside
                initial={prefersReduced ? false : { x: -260 }}
                animate={{ x: 0 }}
                exit={prefersReduced ? undefined : { x: -260 }}
                transition={{ duration: 0.18, ease: [0.16, 1, 0.3, 1] }}
                onClick={(e) => e.stopPropagation()}
                className="w-[260px] max-w-[85vw] h-full bg-white dark:bg-[#0D0D10] shadow-2xl"
              >
                {renderSidebarContent()}
              </motion.aside>
            </motion.div>
          )}
        </AnimatePresence>

        <main className="flex-1 min-w-0">
          <PublicLanding
            onSearch={handleHeroSearch}
            onSelectDepartment={handleSelectDepartment}
            onNavigate={(v) => navigate(v)}
            onOpenNetworkModule={handleOpenNetworkModule}
            onOpenDistrict={handleOpenDistrict}
            onOpenCommandPalette={() => setCommandOpen(true)}
            onInspectPart={(p) => setInspectPart(p)}
            onOpenRfq={(p) => setRfqPart(p)}
          />
        </main>

        {GlobalModalsAndDrawers}
      </div>
    );
  }

  /* ==================== APPLICATION SHELL (DISCOVER / NETWORK / OPERATE / GOVERN) ==================== */
  return (
    <div className="min-h-screen flex flex-col bg-[#F4F4F2] dark:bg-[#09090B] text-[#09090B] dark:text-[#F4F4F2]">
      <OfflineIndicator />
      <DemoSandboxBanner />

      <div className="flex-1 flex min-h-0">
        {/* Desktop Persistent Sidebar */}
        <aside className="hidden lg:flex lg:flex-col lg:w-[248px] shrink-0 sticky top-0 h-screen border-r border-[#09090B]/10 dark:border-[#F4F4F2]/10">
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
              className="fixed inset-0 z-50 lg:hidden flex bg-[#09090B]/55"
              onClick={() => setMobileRailOpen(false)}
            >
              <motion.aside
                initial={prefersReduced ? false : { x: -260 }}
                animate={{ x: 0 }}
                exit={prefersReduced ? undefined : { x: -260 }}
                transition={{ duration: 0.2, ease: [0.16, 1, 0.3, 1] }}
                onClick={(e) => e.stopPropagation()}
                className="w-[260px] max-w-[85vw] h-full bg-white dark:bg-[#0D0D10] shadow-2xl"
              >
                {renderSidebarContent()}
              </motion.aside>
            </motion.div>
          )}
        </AnimatePresence>

        {/* Right Main Canvas */}
        <div className="flex-1 min-w-0 flex flex-col">
          {/* Disciplined Top Utility Bar */}
          <header className="sticky top-0 z-30 h-[64px] px-4 sm:px-6 lg:px-8 flex items-center justify-between gap-4 border-b border-[#09090B]/10 dark:border-[#F4F4F2]/10 bg-[#F4F4F2]/92 dark:bg-[#09090B]/92 backdrop-blur-md">
            <div className="flex items-center gap-3 flex-1 max-w-md min-w-0">
              <button
                type="button"
                onClick={() => setMobileRailOpen(true)}
                aria-label="Open navigation menu"
                className="lg:hidden inline-flex items-center justify-center w-9 h-9 rounded-md bg-white dark:bg-[#111114] border border-[#09090B]/12 dark:border-[#F4F4F2]/12 text-[#09090B] dark:text-[#F4F4F2] shrink-0 cursor-pointer"
              >
                <Menu className="w-4 h-4" />
              </button>

              <button
                type="button"
                onClick={() => setCommandOpen(true)}
                className="flex-1 min-w-0 h-9 px-3 rounded-md bg-white dark:bg-[#111114] border border-[#09090B]/12 dark:border-[#F4F4F2]/12 hover:border-[#09090B]/35 dark:hover:border-[#B8F34A]/50 flex items-center justify-between gap-3 text-left transition-colors cursor-pointer"
              >
                <span className="inline-flex items-center gap-2 text-xs text-zinc-500 dark:text-[#A1A1AA] truncate">
                  <Search className="w-3.5 h-3.5 shrink-0" />
                  <span className="truncate">Search parts, dome valves, bearings, or specs...</span>
                </span>
              </button>
            </div>

            <div className="flex items-center gap-2 shrink-0">
              <PWAInstallButton />
              <CartTriggerButton />
              <NotificationsTriggerButton />

              <button
                type="button"
                onClick={toggleDarkMode}
                aria-label={darkMode ? 'Switch to light appearance' : 'Switch to dark appearance'}
                className="w-9 h-9 rounded-md bg-white dark:bg-[#111114] border border-[#09090B]/12 dark:border-[#F4F4F2]/12 flex items-center justify-center text-[#09090B] dark:text-[#F4F4F2] hover:border-[#09090B]/35 dark:hover:border-[#B8F34A]/50 transition-colors cursor-pointer"
              >
                {darkMode ? <Sun className="w-4 h-4" /> : <Moon className="w-4 h-4" />}
              </button>

              <button
                type="button"
                onClick={() => navigate(isAuthenticatedOrDemo ? 'workspace' : 'auth')}
                className="hidden sm:inline-flex items-center gap-2.5 pl-1.5 pr-3 py-1 rounded-md bg-white dark:bg-[#111114] border border-[#09090B]/12 dark:border-[#F4F4F2]/12 hover:border-[#09090B]/35 dark:hover:border-[#B8F34A]/50 transition-colors cursor-pointer"
              >
                <span className="w-7 h-7 rounded-[4px] bg-[#09090B] dark:bg-[#18181B] text-[#B8F34A] font-mono text-[11px] font-semibold flex items-center justify-center shrink-0">
                  {initials || 'IN'}
                </span>
                <span className="text-left leading-tight max-w-[130px] truncate">
                  <span className="block text-xs font-semibold text-[#09090B] dark:text-[#F4F4F2] truncate">
                    {displayName}
                  </span>
                  <span className="block text-[10px] font-mono text-zinc-500 dark:text-[#A1A1AA] truncate">
                    {displayHandle}
                  </span>
                </span>
              </button>
            </div>
          </header>

          {/* Active Viewport Content */}
          <main className="flex-1 min-w-0 pb-12">
            <Suspense fallback={<ViewLoadingFallback />}>
              <AnimatePresence mode="wait">
                <motion.div
                  key={view}
                  initial={prefersReduced ? false : { opacity: 0, y: 6 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={prefersReduced ? undefined : { opacity: 0 }}
                  transition={{ duration: 0.16, ease: [0.16, 1, 0.3, 1] }}
                >
                  {view === 'pilot' && (
                    <ClusterPilotHubView
                      onOpenExpressHold={(part, offer, hourlyDowntimeInr) =>
                        setExpressHoldTarget({ part, offer, hourlyDowntimeInr })
                      }
                      onInspectPart={(p) => setInspectPart(p)}
                      onOpenUrgentBroadcast={() => navigate('alerts')}
                      onNavigateDirectory={() => navigate('suppliers')}
                      onNavigateMaharashtraDb={() => navigate('districts')}
                      expressHoldRefreshKey={expressHoldRefreshKey}
                    />
                  )}

                  {view === 'board' && (
                    <IndustrialBoardView
                      onNavigate={(v) => navigate(v)}
                      onOpenDistrict={handleOpenDistrict}
                      onSearchPart={handleHeroSearch}
                    />
                  )}

                  {view === 'discover' && (
                    <PartDiscoveryView
                      initialQuery={searchQuery}
                      initialDepartment={searchDepartment}
                      initialDistrict={searchDistrict}
                      surplusOnlyDefault={false}
                      onInspectPart={(p) => setInspectPart(p)}
                      onOpenRfq={(p) => setRfqPart(p)}
                      onOpenSurplusRequest={(part, offer) => setSurplusTarget({ part, offer })}
                      onOpenExpressHold={(part, offer) => setExpressHoldTarget({ part, offer })}
                      onOpenCompare={() => navigate('compare')}
                    />
                  )}

                  {view === 'network' && (
                    <IndiqNetworkView
                      onOpenPart={(p) => setInspectPart(p)}
                      onOpenRfq={(p) => {
                        if (p) setRfqPart(p);
                        else navigate('discover');
                      }}
                      onNavigateAuth={() => navigate('auth')}
                    />
                  )}

                  {view === 'register-org' && (
                    <OrganizationOnboardingView onNavigateAuth={() => navigate('auth')} />
                  )}

                  {view === 'catalog3d' && (
                    <Catalog3DExplorerView
                      onInspectPart={(p) => setInspectPart(p)}
                      onOpenRfq={(p) => setRfqPart(p)}
                      onOpenSearch={(q) => handleHeroSearch(q, 'All')}
                    />
                  )}

                  {view === 'linedown' && (
                    <LineDownIntelligenceView
                      onOpenExpressHold={(part, offer, hourlyDowntimeInr) =>
                        setExpressHoldTarget({ part, offer, hourlyDowntimeInr })
                      }
                      onInspectPart={(p) => setInspectPart(p)}
                      onOpenAuth={() => navigate('auth')}
                    />
                  )}

                  {view === 'modules' && (
                    <NetworkModulesHub
                      initialTab={networkHubTab}
                      initialQuery={networkHubQuery}
                      onNavigatePartDna={(q) => handleHeroSearch(q || '', 'All')}
                      onNavigateAuth={() => navigate('auth')}
                    />
                  )}

                  {view === 'machines' && (
                    <MachineQrHubView
                      catalogParts={catalogParts}
                      suppliers={suppliers}
                      inventory={inventory}
                      initialMachineId={scannedMachineId}
                      onInspectPart={(partId) => {
                        const found = catalogParts.find((p) => p.id === partId);
                        if (found) setInspectPart(found);
                      }}
                      onSendBomRfq={async (machine, parts) => {
                        if (!isAuthenticatedOrDemo) {
                          notify('Sign in or switch to a Demo account to broadcast a breakdown BOM RFQ.', 'warning');
                          navigate('auth');
                          return;
                        }
                        try {
                          const leadPart = parts[0];
                          if (!leadPart) return;
                          await createNewRfq({
                            partId: leadPart.id,
                            partSku: leadPart.sku,
                            partName: `${machine.assetCode} BOM Kit (${parts.length} parts: ${parts.map((p) => p.sku).slice(0, 3).join(', ')})`,
                            category: leadPart.category,
                            quantity: parts.length,
                            urgency: 'breakdown_critical',
                            targetDistrict: machine.district,
                            targetIndustrialArea: machine.plantLocation,
                            technicalNotes: `2 AM QR Scan BOM Breakdown Request for ${machine.assetCode} (${machine.machineName} · ${machine.oemModel}). Parts: ${parts.map((p) => `${p.sku} (${p.mpn})`).join('; ')}`,
                            status: 'submitted',
                          });
                          setScannedMachineId(machine.id);
                          notify(`Broadcast emergency BOM RFQ for ${machine.assetCode} to verified ${machine.district} suppliers.`, 'success');
                          setActiveRole('buyer');
                          setBuyerTab('rfqs');
                          navigate('workspace');
                        } catch (err) {
                          notify(err instanceof Error ? err.message : 'Unable to send breakdown BOM RFQ.', 'error');
                        }
                      }}
                      onNotify={notify}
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
                      onOpenExpressHold={(part, offer) => setExpressHoldTarget({ part, offer })}
                      onOpenCompare={() => navigate('compare')}
                    />
                  )}

                  {view === 'suppliers' && (
                    <SupplierDirectoryView onOpenRfq={(p) => setRfqPart(p)} />
                  )}

                  {view === 'districts' && (
                    <div className="max-w-[1380px] mx-auto px-4 sm:px-6 lg:px-8 py-6">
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

                  {view === 'guide' && (
                    <UserGuideView
                      onNavigate={(v) => navigate(v)}
                      onOpenNetworkModule={handleOpenNetworkModule}
                    />
                  )}

                  {view === 'auth' && (
                    <AuthOnboardingView onComplete={() => navigate('workspace')} />
                  )}

                  {view === 'workspace' && (
                    <div className="max-w-[1380px] mx-auto px-4 sm:px-6 lg:px-8 py-6 space-y-4">
                      {/* Mobile Role Switcher */}
                      <div className="lg:hidden flex items-center p-1.5 rounded-lg bg-white dark:bg-[#111114] border border-[#09090B]/12 dark:border-[#F4F4F2]/12">
                        <div
                          className={`grid ${
                            canAccessAdmin ? 'grid-cols-3' : 'grid-cols-2'
                          } gap-1 flex-1 text-xs font-mono`}
                        >
                          {(canAccessAdmin
                            ? (['buyer', 'supplier', 'admin'] as const)
                            : (['buyer', 'supplier'] as const)
                          ).map((r) => (
                            <button
                              key={r}
                              type="button"
                              onClick={() => setActiveRole(r)}
                              className={`py-1.5 rounded-md capitalize cursor-pointer ${
                                activeRole === r
                                  ? 'bg-[#09090B] dark:bg-[#B8F34A] text-[#F4F4F2] dark:text-[#09090B] font-semibold'
                                  : 'text-zinc-500 dark:text-[#A1A1AA]'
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
                      {activeRole === 'admin' && canAccessAdmin && (
                        <AdminDashboard activeTab={adminTab} />
                      )}
                    </div>
                  )}
                </motion.div>
              </AnimatePresence>
            </Suspense>
          </main>
        </div>
      </div>

      {GlobalModalsAndDrawers}
    </div>
  );
}

export default function App() {
  return (
    <ErrorBoundary>
      <QueryClientProvider client={queryClient}>
        <LocationProvider>
          <IndiqProvider>
            <DemoProvider>
              <CartProvider>
                <IndiqShell />
              </CartProvider>
            </DemoProvider>
          </IndiqProvider>
        </LocationProvider>
      </QueryClientProvider>
    </ErrorBoundary>
  );
}
