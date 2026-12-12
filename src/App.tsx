import { useState } from 'react';
import {
  BarChart3,
  BellRing,
  Bookmark,
  Building2,
  ClipboardCheck,
  Database,
  Factory,
  FileText,
  Layers,
  LayoutDashboard,
  LogOut,
  Map as MapIcon,
  Menu,
  Moon,
  Package,
  ScrollText,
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
import { DistrictIntelligenceDashboard } from './components/DistrictIntelligenceDashboard';
import { ErrorBoundary } from './components/ErrorBoundary';
import { PartDiscoveryView } from './components/PartDiscoveryView';
import { PublicLanding } from './components/PublicLanding';
import { SpecParserView } from './components/SpecParserView';
import { SupplierDashboard, type SupplierTab } from './components/SupplierDashboard';
import { SupplierDirectoryView } from './components/SupplierDirectoryView';
import { TechnicalCompareView } from './components/TechnicalCompareView';
import { UrgentAlertCenter } from './components/UrgentAlertCenter';
import { IndiqProvider, useIndiq } from './context/IndiqContext';
import type { CatalogPart, NearbySupplierOffer } from './types/indiq';

type AppView =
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

  const [view, setView] = useState<AppView>('landing');
  const [searchQuery, setSearchQuery] = useState('');
  const [searchDistrict, setSearchDistrict] = useState('All');
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [mobileSidebarOpen, setMobileSidebarOpen] = useState(false);

  const [buyerTab, setBuyerTab] = useState<BuyerTab>('overview');
  const [supplierTab, setSupplierTab] = useState<SupplierTab>('overview');
  const [adminTab, setAdminTab] = useState<AdminTab>('overview');

  const [inspectPart, setInspectPart] = useState<CatalogPart | null>(null);
  const [rfqPart, setRfqPart] = useState<CatalogPart | null>(null);
  const [alertPrefill, setAlertPrefill] = useState<{ part: CatalogPart; notes?: string } | null>(null);
  const [surplusTarget, setSurplusTarget] = useState<{
    part: CatalogPart;
    offer: NearbySupplierOffer;
  } | null>(null);

  const navigate = (next: AppView) => {
    setView(next);
    setMobileMenuOpen(false);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleHeroSearch = (q: string, dist?: string) => {
    setSearchQuery(q);
    setSearchDistrict(dist ?? 'All');
    navigate('discover');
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
    { id: 'orders', label: 'Procurement Orders', icon: Truck },
    { id: 'surplus', label: 'Factory Surplus', icon: Factory },
    { id: 'settings', label: 'Organization', icon: Settings },
  ];

  const supplierNav: Array<{ id: SupplierTab; label: string; icon: typeof LayoutDashboard }> = [
    { id: 'overview', label: 'Overview', icon: LayoutDashboard },
    { id: 'inventory', label: 'Inventory & CSV', icon: Package },
    { id: 'catalog', label: 'Add Catalog Part', icon: Layers },
    { id: 'rfqs', label: 'Incoming RFQs', icon: FileText },
    { id: 'quotations', label: 'Quotations', icon: ClipboardCheck },
    { id: 'orders', label: 'Dispatch Orders', icon: Truck },
    { id: 'analytics', label: 'Analytics', icon: BarChart3 },
    { id: 'profile', label: 'Supplier Profile', icon: Building2 },
  ];

  const adminNav: Array<{ id: AdminTab; label: string; icon: typeof LayoutDashboard }> = [
    { id: 'overview', label: 'Platform Overview', icon: LayoutDashboard },
    { id: 'districts', label: '36-District Intel DB', icon: MapIcon },
    { id: 'verification', label: 'Supplier Verification', icon: ShieldCheck },
    { id: 'quality', label: 'Data Freshness', icon: Database },
    { id: 'audit', label: 'Audit Logs', icon: ScrollText },
  ];

  return (
    <div className="min-h-screen flex flex-col bg-[#F8FAFC] dark:bg-[#0B1220] text-[#0F172A] dark:text-[#F8FAFC]">
      {/* Strict 3-Zone Top Navigation Bar */}
      <header className="sticky top-0 z-40 bg-white/95 dark:bg-[#0E1729]/95 backdrop-blur-md border-b border-slate-200 dark:border-slate-800">
        <div className="max-w-7xl mx-auto px-6 lg:px-8 h-16 flex items-center justify-between gap-8">
          {/* Zone 1: Single-element Brand Wordmark */}
          <button
            type="button"
            onClick={() => navigate('landing')}
            className="font-display text-xl font-extrabold tracking-tight text-[#0F2C59] dark:text-white whitespace-nowrap shrink-0 cursor-pointer"
          >
            INDIQ
          </button>

          {/* Zone 2: Primary Navigation Links */}
          <nav className="hidden md:flex items-center gap-6 text-sm font-medium text-slate-600 dark:text-slate-300">
            {[
              { id: 'discover' as AppView, label: 'Discover' },
              { id: 'parser' as AppView, label: 'Spec Parser' },
              { id: 'alerts' as AppView, label: 'Urgent Alerts' },
              { id: 'suppliers' as AppView, label: 'Suppliers' },
              { id: 'districts' as AppView, label: '36-District DB' },
              { id: 'compare' as AppView, label: 'Compare' },
            ].map((item) => (
              <button
                key={item.id}
                type="button"
                onClick={() => navigate(item.id)}
                className={`whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
                  view === item.id
                    ? 'text-[#0284C7] dark:text-[#38BDF8] font-semibold'
                    : 'hover:text-[#0F172A] dark:hover:text-white'
                }`}
              >
                {item.label}
              </button>
            ))}
          </nav>

          {/* Zone 3: Single Primary Action */}
          <div className="flex items-center gap-3 shrink-0">
            <button
              type="button"
              onClick={() => navigate(user ? 'workspace' : 'auth')}
              className="hidden sm:inline-flex items-center px-4 py-2 rounded-lg bg-[#0F2C59] hover:bg-[#173D7A] dark:bg-[#0284C7] dark:hover:bg-[#0369A1] text-white text-sm font-semibold whitespace-nowrap transition-colors cursor-pointer"
            >
              {user ? 'Workspace' : 'Sign In'}
            </button>
            <button
              type="button"
              onClick={() => setMobileMenuOpen((v) => !v)}
              aria-label="Toggle navigation menu"
              className="md:hidden p-2 rounded-lg text-slate-600 dark:text-slate-300 cursor-pointer"
            >
              {mobileMenuOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
            </button>
          </div>
        </div>

        {/* Mobile Drawer */}
        {mobileMenuOpen && (
          <div className="md:hidden border-t border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0E1729] px-6 py-4 space-y-2 text-sm">
            {[
              { id: 'discover' as AppView, label: 'Discover Parts' },
              { id: 'parser' as AppView, label: 'AI PDF & Spec Parser' },
              { id: 'alerts' as AppView, label: 'Urgent Downtime Alerts' },
              { id: 'suppliers' as AppView, label: 'Maharashtra Suppliers' },
              { id: 'districts' as AppView, label: '36-District Verified DB' },
              { id: 'surplus' as AppView, label: 'Factory Surplus' },
              { id: 'compare' as AppView, label: 'Technical Compare' },
              { id: 'about' as AppView, label: 'About & Provenance' },
              { id: (user ? 'workspace' : 'auth') as AppView, label: user ? 'Open Workspace' : 'Sign In' },
            ].map((item) => (
              <button
                key={item.id}
                type="button"
                onClick={() => navigate(item.id)}
                className="block w-full text-left py-2 font-medium text-slate-700 dark:text-slate-200 cursor-pointer"
              >
                {item.label}
              </button>
            ))}
          </div>
        )}
      </header>

      {/* Main Content */}
      <main className="flex-1">
        {view === 'landing' && (
          <PublicLanding onSearch={handleHeroSearch} onNavigate={(v) => navigate(v)} />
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
          <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-6">
            <DistrictIntelligenceDashboard readOnlyPublic={!isAdmin} />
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
          <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-6">
            <div className="flex flex-col lg:flex-row gap-6">
              {/* Workspace Sidebar */}
              <aside className="lg:w-64 shrink-0 space-y-4">
                <div className="p-4 rounded-xl bg-white dark:bg-[#111A2E] border border-slate-200 dark:border-slate-800 space-y-3">
                  <div className="flex items-center justify-between gap-2">
                    <div className="min-w-0">
                      <div className="text-xs font-semibold text-[#0F172A] dark:text-white truncate">
                        {profile?.organizationName ?? user?.displayName ?? 'Guest Preview'}
                      </div>
                      <div className="text-[11px] font-mono text-slate-500 truncate">
                        {user?.email ?? 'Sign in to sync Firestore'}
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={() => setMobileSidebarOpen((v) => !v)}
                      className="lg:hidden text-xs font-semibold text-[#0284C7] cursor-pointer"
                    >
                      {mobileSidebarOpen ? 'Hide' : 'Menu'}
                    </button>
                  </div>

                  {/* Role Switcher */}
                  <div className="grid grid-cols-3 gap-1 p-1 rounded-lg bg-slate-100 dark:bg-[#0B1220] text-[11px] font-semibold">
                    <button
                      type="button"
                      onClick={() => setActiveRole('buyer')}
                      className={`py-1.5 rounded-md transition-colors cursor-pointer ${
                        activeRole === 'buyer'
                          ? 'bg-white dark:bg-[#111A2E] text-[#0284C7] shadow-xs'
                          : 'text-slate-600 dark:text-slate-400'
                      }`}
                    >
                      Buyer
                    </button>
                    <button
                      type="button"
                      onClick={() => setActiveRole('supplier')}
                      className={`py-1.5 rounded-md transition-colors cursor-pointer ${
                        activeRole === 'supplier'
                          ? 'bg-white dark:bg-[#111A2E] text-[#0284C7] shadow-xs'
                          : 'text-slate-600 dark:text-slate-400'
                      }`}
                    >
                      Supplier
                    </button>
                    <button
                      type="button"
                      onClick={() => setActiveRole('admin')}
                      className={`py-1.5 rounded-md transition-colors cursor-pointer ${
                        activeRole === 'admin'
                          ? 'bg-white dark:bg-[#111A2E] text-[#0284C7] shadow-xs'
                          : 'text-slate-600 dark:text-slate-400'
                      }`}
                    >
                      Admin
                    </button>
                  </div>
                </div>

                {/* Role Navigation Items */}
                <div
                  className={`${
                    mobileSidebarOpen ? 'block' : 'hidden'
                  } lg:block p-2 rounded-xl bg-white dark:bg-[#111A2E] border border-slate-200 dark:border-slate-800 space-y-1`}
                >
                  {activeRole === 'buyer' &&
                    buyerNav.map((item) => {
                      const Icon = item.icon;
                      return (
                        <button
                          key={item.id}
                          type="button"
                          onClick={() => {
                            setBuyerTab(item.id);
                            setMobileSidebarOpen(false);
                          }}
                          className={`w-full flex items-center gap-2.5 px-3 py-2 rounded-lg text-xs font-medium transition-colors cursor-pointer ${
                            buyerTab === item.id
                              ? 'bg-[#0284C7]/10 text-[#0284C7] dark:text-[#38BDF8] font-semibold'
                              : 'text-slate-600 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800/60'
                          }`}
                        >
                          <Icon className="w-4 h-4 shrink-0" />
                          {item.label}
                        </button>
                      );
                    })}

                  {activeRole === 'supplier' &&
                    supplierNav.map((item) => {
                      const Icon = item.icon;
                      return (
                        <button
                          key={item.id}
                          type="button"
                          onClick={() => {
                            setSupplierTab(item.id);
                            setMobileSidebarOpen(false);
                          }}
                          className={`w-full flex items-center gap-2.5 px-3 py-2 rounded-lg text-xs font-medium transition-colors cursor-pointer ${
                            supplierTab === item.id
                              ? 'bg-[#0284C7]/10 text-[#0284C7] dark:text-[#38BDF8] font-semibold'
                              : 'text-slate-600 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800/60'
                          }`}
                        >
                          <Icon className="w-4 h-4 shrink-0" />
                          {item.label}
                        </button>
                      );
                    })}

                  {activeRole === 'admin' &&
                    adminNav.map((item) => {
                      const Icon = item.icon;
                      return (
                        <button
                          key={item.id}
                          type="button"
                          onClick={() => {
                            setAdminTab(item.id);
                            setMobileSidebarOpen(false);
                          }}
                          className={`w-full flex items-center gap-2.5 px-3 py-2 rounded-lg text-xs font-medium transition-colors cursor-pointer ${
                            adminTab === item.id
                              ? 'bg-[#0284C7]/10 text-[#0284C7] dark:text-[#38BDF8] font-semibold'
                              : 'text-slate-600 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800/60'
                          }`}
                        >
                          <Icon className="w-4 h-4 shrink-0" />
                          {item.label}
                        </button>
                      );
                    })}

                  <div className="pt-2 mt-2 border-t border-slate-200 dark:border-slate-800 space-y-1">
                    <button
                      type="button"
                      onClick={toggleDarkMode}
                      className="w-full flex items-center gap-2.5 px-3 py-2 rounded-lg text-xs font-medium text-slate-600 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800/60 cursor-pointer"
                    >
                      {darkMode ? <Sun className="w-4 h-4" /> : <Moon className="w-4 h-4" />}
                      {darkMode ? 'Light Theme' : 'Dark Theme'}
                    </button>
                    {user && (
                      <button
                        type="button"
                        onClick={() => void handleSignOut()}
                        className="w-full flex items-center gap-2.5 px-3 py-2 rounded-lg text-xs font-medium text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-950/30 cursor-pointer"
                      >
                        <LogOut className="w-4 h-4" />
                        Sign Out
                      </button>
                    )}
                  </div>
                </div>
              </aside>

              {/* Workspace Main Panel */}
              <div className="flex-1 min-w-0">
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
                    Tip: Switch to Buyer or Supplier tabs above to test procurement and inventory workflows.
                  </div>
                )}
              </div>
            </div>
          </div>
        )}
      </main>

      {/* Quiet Footer with Theme Switcher */}
      <footer className="border-t border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0E1729]">
        <div className="max-w-7xl mx-auto px-6 lg:px-8 py-8 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 text-xs text-slate-500 dark:text-slate-400">
          <div className="space-y-1">
            <div className="font-display font-bold text-sm text-[#0F172A] dark:text-white">
              INDIQ · Industrial Intelligence Network
            </div>
            <div>
              Maharashtra-first industrial spare-part discovery · MIDC zones officially referenced · Sample listings labeled DEMO
            </div>
          </div>
          <div className="flex items-center gap-5">
            <button
              type="button"
              onClick={() => navigate('about')}
              className="hover:text-[#0F172A] dark:hover:text-white cursor-pointer"
            >
              Data Provenance
            </button>
            <button
              type="button"
              onClick={toggleDarkMode}
              className="inline-flex items-center gap-1.5 hover:text-[#0F172A] dark:hover:text-white cursor-pointer"
            >
              {darkMode ? <Sun className="w-3.5 h-3.5" /> : <Moon className="w-3.5 h-3.5" />}
              {darkMode ? 'Light Mode' : 'Dark Mode'}
            </button>
          </div>
        </div>
      </footer>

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
          {toasts.map((t) => (
            <div
              key={t.id}
              className="pointer-events-auto flex items-center justify-between gap-3 px-4 py-3 rounded-xl bg-[#0F172A] dark:bg-white text-white dark:text-[#0F172A] text-xs font-medium shadow-lg"
            >
              <span>{t.text}</span>
              <button
                type="button"
                onClick={() => dismissToast(t.id)}
                className="opacity-70 hover:opacity-100 cursor-pointer"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            </div>
          ))}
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
