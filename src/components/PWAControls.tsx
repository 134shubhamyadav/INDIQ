import React, { useCallback, useEffect, useState } from 'react';
import { CheckCircle2, Download, HardDriveDownload, RefreshCw, Trash2, WifiOff } from 'lucide-react';
import type { CatalogPart, SupplierProfile } from '../types/indiq';

interface BeforeInstallPromptEvent extends Event {
  prompt(): Promise<void>;
  userChoice: Promise<{ outcome: 'accepted' | 'dismissed' }>;
}

const OFFLINE_KIT_KEY = 'indiq_offline_kit_v1';

export interface OfflinePlantKitSnapshot {
  cachedAt: string;
  partsCount: number;
  contactsCount: number;
  bytesApprox: number;
  parts: Array<{
    id: string;
    sku: string;
    mpn: string;
    name: string;
    category: string;
    dimensionsSummary: string;
    estimatedPriceInr: number;
  }>;
  emergencyContacts: Array<{
    id: string;
    name: string;
    district: string;
    industrialArea: string;
    phone: string;
    specialties: string[];
  }>;
}

export function loadOfflinePlantKit(): OfflinePlantKitSnapshot | null {
  try {
    const raw = window.localStorage.getItem(OFFLINE_KIT_KEY);
    if (!raw) return null;
    return JSON.parse(raw) as OfflinePlantKitSnapshot;
  } catch {
    return null;
  }
}

export function saveOfflinePlantKit(
  parts: CatalogPart[],
  suppliers: SupplierProfile[]
): OfflinePlantKitSnapshot {
  const snapshot: OfflinePlantKitSnapshot = {
    cachedAt: new Date().toISOString(),
    partsCount: parts.length,
    contactsCount: suppliers.slice(0, 60).length,
    bytesApprox: 0,
    parts: parts.map((p) => ({
      id: p.id,
      sku: p.sku,
      mpn: p.mpn,
      name: p.name,
      category: p.category,
      dimensionsSummary: p.dimensionsSummary,
      estimatedPriceInr: p.referencePriceInr,
    })),
    emergencyContacts: suppliers
      .filter((s) => Boolean(s.contactPhone))
      .slice(0, 60)
      .map((s) => ({
        id: s.id,
        name: s.businessName,
        district: s.district,
        industrialArea: s.industrialAreaName,
        phone: s.contactPhone,
        specialties: s.categoriesSupplied.slice(0, 3),
      })),
  };
  const serialized = JSON.stringify(snapshot);
  snapshot.bytesApprox = serialized.length;
  try {
    window.localStorage.setItem(OFFLINE_KIT_KEY, JSON.stringify(snapshot));
  } catch {
    // Ignore storage quota errors silently
  }
  return snapshot;
}

export function clearOfflinePlantKit(): void {
  try {
    window.localStorage.removeItem(OFFLINE_KIT_KEY);
  } catch {
    // Ignore
  }
}

export function useOnlineStatus(): boolean {
  const [online, setOnline] = useState(() =>
    typeof navigator !== 'undefined' ? navigator.onLine : true
  );

  useEffect(() => {
    const handleOnline = () => setOnline(true);
    const handleOffline = () => setOnline(false);
    window.addEventListener('online', handleOnline);
    window.addEventListener('offline', handleOffline);
    return () => {
      window.removeEventListener('online', handleOnline);
      window.removeEventListener('offline', handleOffline);
    };
  }, []);

  return online;
}

export function usePWAInstall() {
  const [deferredPrompt, setDeferredPrompt] = useState<BeforeInstallPromptEvent | null>(null);
  const [isInstalled, setIsInstalled] = useState(false);

  useEffect(() => {
    if (window.matchMedia('(display-mode: standalone)').matches) {
      setIsInstalled(true);
      return;
    }

    const handleBeforeInstall = (e: Event) => {
      e.preventDefault();
      setDeferredPrompt(e as BeforeInstallPromptEvent);
    };

    const handleInstalled = () => {
      setIsInstalled(true);
      setDeferredPrompt(null);
    };

    window.addEventListener('beforeinstallprompt', handleBeforeInstall);
    window.addEventListener('appinstalled', handleInstalled);

    return () => {
      window.removeEventListener('beforeinstallprompt', handleBeforeInstall);
      window.removeEventListener('appinstalled', handleInstalled);
    };
  }, []);

  const promptInstall = useCallback(async () => {
    if (!deferredPrompt) return false;
    await deferredPrompt.prompt();
    const { outcome } = await deferredPrompt.userChoice;
    if (outcome === 'accepted') {
      setDeferredPrompt(null);
    }
    return outcome === 'accepted';
  }, [deferredPrompt]);

  return { canInstall: !!deferredPrompt && !isInstalled, isInstalled, promptInstall };
}

export const PWAInstallButton: React.FC = () => {
  const { canInstall, promptInstall } = usePWAInstall();
  if (!canInstall) return null;

  return (
    <button
      type="button"
      onClick={promptInstall}
      title="Install INDIQ as an offline-ready shop-floor PWA"
      className="inline-flex items-center gap-1.5 rounded-lg border border-zinc-200 bg-zinc-50 px-2.5 py-1.5 text-xs font-medium text-zinc-800 hover:border-sky-600/40 hover:text-sky-700 dark:border-zinc-700 dark:bg-[#14171D] dark:text-zinc-200 dark:hover:border-[#B8F34A]/40 dark:hover:text-[#B8F34A] whitespace-nowrap shrink-0 cursor-pointer transition-colors"
    >
      <Download className="h-3.5 w-3.5" />
      <span>Install App</span>
    </button>
  );
};

export const OfflineIndicator: React.FC = () => {
  const online = useOnlineStatus();
  if (online) return null;

  return (
    <div
      role="status"
      aria-live="polite"
      className="flex items-center justify-center gap-2 bg-amber-500/15 border-b border-amber-500/30 px-4 py-1.5 text-xs font-medium text-amber-800 dark:text-amber-300"
    >
      <WifiOff className="h-3.5 w-3.5 shrink-0" />
      <span>
        Shop-Floor Offline Mode — Cached catalog parts, 2D diagrams, and emergency MIDC contacts stay accessible locally.
      </span>
    </div>
  );
};

interface OfflinePlantKitBarProps {
  parts: CatalogPart[];
  suppliers: SupplierProfile[];
  onNotify?: (msg: string, tone?: 'success' | 'info' | 'warning' | 'error') => void;
}

export const OfflinePlantKitBar: React.FC<OfflinePlantKitBarProps> = ({
  parts,
  suppliers,
  onNotify,
}) => {
  const online = useOnlineStatus();
  const [snapshot, setSnapshot] = useState<OfflinePlantKitSnapshot | null>(() =>
    loadOfflinePlantKit()
  );

  const handleCachePlantKit = () => {
    const next = saveOfflinePlantKit(parts, suppliers);
    setSnapshot(next);
    onNotify?.(
      `Cached ${next.partsCount} catalog parts and ${next.contactsCount} MIDC supplier contacts for offline shop-floor access.`,
      'success'
    );
  };

  const handleClear = () => {
    clearOfflinePlantKit();
    setSnapshot(null);
    onNotify?.('Cleared offline shop-floor plant cache.', 'info');
  };

  return (
    <div className="rounded-xl border border-zinc-200 bg-white p-4 dark:border-zinc-800 dark:bg-[#111317] flex flex-wrap items-center justify-between gap-3">
      <div className="space-y-0.5 min-w-0">
        <div className="flex items-center gap-2 text-xs font-semibold text-[#09090B] dark:text-[#F4F4F2]">
          <HardDriveDownload className="h-4 w-4 text-sky-700 dark:text-[#B8F34A] shrink-0" />
          <span>Shop-Floor Offline Plant Kit (MIDC Basement / Low-Signal Cache)</span>
          {!online && (
            <span className="font-mono text-[11px] text-amber-700 dark:text-amber-300">
              · Offline Active
            </span>
          )}
        </div>
        <p className="text-xs text-zinc-600 dark:text-zinc-400">
          {snapshot ? (
            <>
              <span className="inline-flex items-center gap-1 text-emerald-700 dark:text-[#B8F34A] font-medium">
                <CheckCircle2 className="h-3.5 w-3.5 inline" /> Ready offline:
              </span>{' '}
              <span className="font-mono tabular-nums">
                {snapshot.partsCount} parts · {snapshot.contactsCount} MIDC contacts ·{' '}
                {Math.max(1, Math.round(snapshot.bytesApprox / 1024))} KB
              </span>{' '}
              · Updated {new Date(snapshot.cachedAt).toLocaleTimeString()}
            </>
          ) : (
            'Cache your plant spare catalog and emergency MIDC phone numbers for zero-signal shop floors.'
          )}
        </p>
      </div>

      <div className="flex items-center gap-2 shrink-0">
        <button
          type="button"
          onClick={handleCachePlantKit}
          className="inline-flex items-center gap-1.5 rounded-lg bg-[#09090B] px-3 py-1.5 text-xs font-semibold text-[#F4F4F2] hover:bg-zinc-800 dark:bg-[#B8F34A] dark:text-[#09090B] dark:hover:bg-[#a6df3e] whitespace-nowrap cursor-pointer"
        >
          <RefreshCw className="h-3.5 w-3.5" />
          <span>{snapshot ? 'Refresh Offline Cache' : 'Cache Plant Kit Offline'}</span>
        </button>
        {snapshot && (
          <button
            type="button"
            onClick={handleClear}
            title="Clear offline plant kit cache"
            className="inline-flex items-center gap-1 rounded-lg border border-zinc-200 px-2.5 py-1.5 text-xs font-medium text-zinc-600 hover:text-red-600 dark:border-zinc-700 dark:text-zinc-400 dark:hover:text-red-400 whitespace-nowrap cursor-pointer"
          >
            <Trash2 className="h-3.5 w-3.5" />
            <span>Clear</span>
          </button>
        )}
      </div>
    </div>
  );
};
