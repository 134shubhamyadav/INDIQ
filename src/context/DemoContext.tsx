import React, { createContext, useCallback, useContext, useEffect, useState } from 'react';
import { apiFetch, getActiveDemoSession, setActiveDemoSessionStorage } from '../lib/apiClient';
import type { DemoAccountProfile, DemoRoleId } from '../types/indiq';

export const SEEDED_DEMO_ACCOUNTS: DemoAccountProfile[] = [
  {
    roleId: 'industrial_buyer',
    username: 'demo.buyer.industrial',
    demoPasscode: 'INDIQ-DEMO-2026',
    displayName: 'Rajesh Deshmukh (Demo Buyer)',
    roleLabel: 'Industrial Buyer / Maintenance Lead',
    workspaceRole: 'buyer',
    organizationName: 'Sahyadri Foundry & Forgings (Demo Sandbox)',
    district: 'Kolhapur',
    industrialArea: 'Shiroli MIDC',
    capabilitiesSummary: 'Emergency breakdown search, B2B cart, multi-line RFQs, Express Hold, INDIQ Network.',
  },
  {
    roleId: 'procurement_manager',
    username: 'demo.procurement.plant',
    demoPasscode: 'INDIQ-DEMO-2026',
    displayName: 'Snehal Kulkarni (Demo Procurement)',
    roleLabel: 'Plant Procurement Manager',
    workspaceRole: 'buyer',
    organizationName: 'Marathwada Precision Assemblies (Demo Sandbox)',
    district: 'Chhatrapati Sambhajinagar',
    industrialArea: 'Waluj MIDC',
    capabilitiesSummary: 'Multi-supplier quote comparison, purchase order tracking, surplus transfer requests.',
  },
  {
    roleId: 'supplier',
    username: 'demo.supplier.stockist',
    demoPasscode: 'INDIQ-DEMO-2026',
    displayName: 'Amit Joshi (Demo Supplier)',
    roleLabel: 'Verified Spare Parts Dealer / Supplier',
    workspaceRole: 'supplier',
    organizationName: 'Berar Bearing & Valve Traders (Demo Sandbox)',
    district: 'Amravati',
    industrialArea: 'Nandgaon Peth MIDC',
    capabilitiesSummary: 'Respond to open RFQs, update live stock sheets, post product launches on INDIQ Network.',
  },
  {
    roleId: 'manufacturer',
    username: 'demo.oem.nashik',
    demoPasscode: 'INDIQ-DEMO-2026',
    displayName: 'Vikram Patil (Demo OEM)',
    roleLabel: 'OEM Component Manufacturer',
    workspaceRole: 'supplier',
    organizationName: 'Godavari Flow Control Systems (Demo Sandbox)',
    district: 'Nashik',
    industrialArea: 'Satpur MIDC',
    capabilitiesSummary: 'List industrial valve & actuator assemblies, share surplus plant stock, engage buyers.',
  },
  {
    roleId: 'repair_shop',
    username: 'demo.repair.workshop',
    demoPasscode: 'INDIQ-DEMO-2026',
    displayName: 'Santosh Tiwari (Demo Repair Shop)',
    roleLabel: 'Industrial Repair & Rewind Workshop',
    workspaceRole: 'supplier',
    organizationName: 'Wardha Valley Motor & Pump Rewind Works (Demo Sandbox)',
    district: 'Chandrapur',
    industrialArea: 'Chandrapur MIDC',
    capabilitiesSummary: 'Respond to breakdown help posts, hold refurbished spares, fulfill urgent dispatch.',
  },
  {
    roleId: 'org_admin',
    username: 'demo.orgadmin.konkan',
    demoPasscode: 'INDIQ-DEMO-2026',
    displayName: 'Meera Nair (Demo Org Admin)',
    roleLabel: 'Organization Admin',
    workspaceRole: 'supplier',
    organizationName: 'Konkan Process Industries (Demo Sandbox)',
    district: 'Ratnagiri',
    industrialArea: 'Lote Parshuram MIDC',
    capabilitiesSummary: 'Self-service organization registration, multi-plant locations, verification submission.',
  },
  {
    roleId: 'platform_admin_sandbox',
    username: 'demo.admin.sandbox',
    demoPasscode: 'INDIQ-DEMO-2026',
    displayName: 'INDIQ Evaluator (Admin Sandbox)',
    roleLabel: 'Platform Admin (Isolated Sandbox)',
    workspaceRole: 'admin',
    organizationName: 'INDIQ Platform Governance Sandbox',
    district: 'Ahilyanagar',
    industrialArea: 'Statewide 36-District Governance',
    capabilitiesSummary: 'Preview governance tools, 36-district registry, moderation & verification workflows safely.',
  },
];

interface DemoContextValue {
  activeDemoAccount: DemoAccountProfile | null;
  isDemoMode: boolean;
  seededAccounts: DemoAccountProfile[];
  loginAsDemoRole: (roleId: DemoRoleId) => DemoAccountProfile;
  loginWithDemoCredentials: (username: string, passcode: string) => { ok: boolean; error?: string; account?: DemoAccountProfile };
  exitDemoMode: () => void;
  resetDemoSandbox: () => Promise<boolean>;
  demoResetCount: number;
}

const DemoContext = createContext<DemoContextValue | null>(null);

export function DemoProvider({ children }: { children: React.ReactNode }) {
  const [activeDemoAccount, setActiveDemoAccount] = useState<DemoAccountProfile | null>(() => {
    const stored = getActiveDemoSession();
    if (!stored) return null;
    return SEEDED_DEMO_ACCOUNTS.find((a) => a.roleId === stored.roleId) ?? null;
  });
  const [demoResetCount, setDemoResetCount] = useState(0);

  useEffect(() => {
    if (!activeDemoAccount) {
      setActiveDemoSessionStorage(null);
      return;
    }
    setActiveDemoSessionStorage({
      roleId: activeDemoAccount.roleId,
      username: activeDemoAccount.username,
      displayName: activeDemoAccount.displayName,
      organizationName: activeDemoAccount.organizationName,
      district: activeDemoAccount.district,
      industrialArea: activeDemoAccount.industrialArea,
    });
  }, [activeDemoAccount]);

  const loginAsDemoRole = useCallback((roleId: DemoRoleId): DemoAccountProfile => {
    const account =
      SEEDED_DEMO_ACCOUNTS.find((a) => a.roleId === roleId) ?? SEEDED_DEMO_ACCOUNTS[0];
    setActiveDemoAccount(account);
    setActiveDemoSessionStorage({
      roleId: account.roleId,
      username: account.username,
      displayName: account.displayName,
      organizationName: account.organizationName,
      district: account.district,
      industrialArea: account.industrialArea,
    });
    return account;
  }, []);

  const loginWithDemoCredentials = useCallback(
    (username: string, passcode: string) => {
      const normalizedUser = username.trim().toLowerCase();
      const found = SEEDED_DEMO_ACCOUNTS.find(
        (acc) => acc.username.toLowerCase() === normalizedUser
      );
      if (!found) {
        return {
          ok: false,
          error: 'Demo username not found. Pick any seeded account below or use its exact demo username.',
        };
      }
      if (passcode.trim() !== found.demoPasscode) {
        return {
          ok: false,
          error: `Invalid demo passcode. Use ${found.demoPasscode} for sandbox accounts.`,
        };
      }
      const activated = loginAsDemoRole(found.roleId);
      return { ok: true, account: activated };
    },
    [loginAsDemoRole]
  );

  const exitDemoMode = useCallback(() => {
    setActiveDemoAccount(null);
    setActiveDemoSessionStorage(null);
  }, []);

  const resetDemoSandbox = useCallback(async (): Promise<boolean> => {
    try {
      const res = await apiFetch('/api/demo/reset', { method: 'POST' });
      if (res.ok) {
        setDemoResetCount((c) => c + 1);
        return true;
      }
      return false;
    } catch {
      return false;
    }
  }, []);

  return (
    <DemoContext.Provider
      value={{
        activeDemoAccount,
        isDemoMode: Boolean(activeDemoAccount),
        seededAccounts: SEEDED_DEMO_ACCOUNTS,
        loginAsDemoRole,
        loginWithDemoCredentials,
        exitDemoMode,
        resetDemoSandbox,
        demoResetCount,
      }}
    >
      {children}
    </DemoContext.Provider>
  );
}

export function useDemo(): DemoContextValue {
  const ctx = useContext(DemoContext);
  if (!ctx) throw new Error('useDemo must be used inside DemoProvider');
  return ctx;
}
