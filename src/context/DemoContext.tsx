import React, { createContext, useCallback, useContext, useState } from 'react';
import {
  apiFetch,
  getActiveDemoSession,
  setInMemoryDemoSession,
  type ActiveDemoSessionState,
} from '../lib/apiClient';
import type { DemoAccountProfile, DemoRoleId } from '../types/indiq';

/**
 * Public catalog of isolated sandbox demo roles for evaluator UI display.
 * Authorization and session issuance are performed strictly by POST /api/demo/session;
 * no secrets or passcodes are validated on the client.
 */
export const SEEDED_DEMO_ACCOUNTS: DemoAccountProfile[] = [
  {
    roleId: 'industrial_buyer',
    username: 'demo.buyer.industrial',
    demoPasscode: '',
    displayName: 'Rajesh Deshmukh (Demo Buyer)',
    roleLabel: 'Industrial Buyer / Maintenance Lead',
    workspaceRole: 'buyer',
    organizationName: 'Sahyadri Foundry & Forgings (Demo Sandbox)',
    district: 'Kolhapur',
    industrialArea: 'Shiroli MIDC',
    capabilitiesSummary:
      'Emergency breakdown search, LineDown Intelligence, B2B cart, multi-line RFQs, Express Hold.',
  },
  {
    roleId: 'procurement_manager',
    username: 'demo.procurement.plant',
    demoPasscode: '',
    displayName: 'Snehal Kulkarni (Demo Procurement)',
    roleLabel: 'Plant Procurement Manager',
    workspaceRole: 'buyer',
    organizationName: 'Marathwada Precision Assemblies (Demo Sandbox)',
    district: 'Chhatrapati Sambhajinagar',
    industrialArea: 'Waluj MIDC',
    capabilitiesSummary:
      'Multi-supplier quote comparison, order status tracking, downtime exposure ranking.',
  },
  {
    roleId: 'supplier',
    username: 'demo.supplier.stockist',
    demoPasscode: '',
    displayName: 'Amit Joshi (Demo Supplier)',
    roleLabel: 'Spare Parts Dealer / Supplier (Demo)',
    workspaceRole: 'supplier',
    organizationName: 'Berar Bearing & Valve Traders (Demo Sandbox)',
    district: 'Amravati',
    industrialArea: 'Nandgaon Peth MIDC',
    capabilitiesSummary:
      'Respond to open RFQs, confirm live stock & lead time, post updates on INDIQ Network.',
  },
  {
    roleId: 'manufacturer',
    username: 'demo.oem.nashik',
    demoPasscode: '',
    displayName: 'Vikram Patil (Demo OEM)',
    roleLabel: 'OEM Component Manufacturer (Demo)',
    workspaceRole: 'supplier',
    organizationName: 'Godavari Flow Control Systems (Demo Sandbox)',
    district: 'Nashik',
    industrialArea: 'Satpur MIDC',
    capabilitiesSummary:
      'List industrial valve & actuator assemblies, share surplus plant stock, submit quotations.',
  },
  {
    roleId: 'repair_shop',
    username: 'demo.repair.workshop',
    demoPasscode: '',
    displayName: 'Santosh Tiwari (Demo Repair Shop)',
    roleLabel: 'Industrial Repair & Rewind Workshop (Demo)',
    workspaceRole: 'supplier',
    organizationName: 'Wardha Valley Motor & Pump Rewind Works (Demo Sandbox)',
    district: 'Chandrapur',
    industrialArea: 'Chandrapur MIDC',
    capabilitiesSummary:
      'Respond to breakdown help posts, confirm refurbished spares, fulfill urgent dispatch.',
  },
  {
    roleId: 'org_admin',
    username: 'demo.orgadmin.konkan',
    demoPasscode: '',
    displayName: 'Meera Nair (Demo Org Admin)',
    roleLabel: 'Organization Admin (Demo)',
    workspaceRole: 'supplier',
    organizationName: 'Konkan Process Industries (Demo Sandbox)',
    district: 'Ratnagiri',
    industrialArea: 'Lote Parshuram MIDC',
    capabilitiesSummary:
      'Self-service organization registration, multi-plant locations, verification submission.',
  },
  {
    roleId: 'platform_admin_sandbox',
    username: 'demo.admin.sandbox',
    demoPasscode: '',
    displayName: 'INDIQ Evaluator (Admin Sandbox)',
    roleLabel: 'Platform Admin (Isolated Sandbox)',
    workspaceRole: 'admin',
    organizationName: 'INDIQ Platform Governance Sandbox',
    district: 'Ahilyanagar',
    industrialArea: 'Statewide 36-District Governance',
    capabilitiesSummary:
      'Preview governance tools, 36-district registry, moderation & verification workflows safely.',
  },
];

interface DemoSessionApiResponse {
  token: string;
  session: ActiveDemoSessionState;
}

interface DemoContextValue {
  activeDemoAccount: DemoAccountProfile | null;
  activeDemoPermissions: string[];
  isDemoMode: boolean;
  isStartingDemo: boolean;
  demoError: string | null;
  seededAccounts: DemoAccountProfile[];
  loginAsDemoRole: (roleId: DemoRoleId) => Promise<DemoAccountProfile | null>;
  loginWithDemoCredentials: (
    username: string,
    passcode: string
  ) => Promise<{ ok: boolean; error?: string; account?: DemoAccountProfile }>;
  exitDemoMode: () => Promise<void>;
  resetDemoSandbox: () => Promise<boolean>;
  demoResetCount: number;
}

const DemoContext = createContext<DemoContextValue | null>(null);

export function DemoProvider({ children }: { children: React.ReactNode }) {
  const [activeDemoAccount, setActiveDemoAccount] = useState<DemoAccountProfile | null>(() => {
    const active = getActiveDemoSession();
    if (!active) return null;
    return SEEDED_DEMO_ACCOUNTS.find((a) => a.roleId === active.roleId) ?? null;
  });
  const [activeDemoPermissions, setActiveDemoPermissions] = useState<string[]>(() => {
    return getActiveDemoSession()?.permissions ?? [];
  });
  const [isStartingDemo, setIsStartingDemo] = useState(false);
  const [demoError, setDemoError] = useState<string | null>(null);
  const [demoResetCount, setDemoResetCount] = useState(0);

  const requestServerDemoSession = useCallback(
    async (payload: {
      roleId?: DemoRoleId;
      username?: string;
      passcode?: string;
    }): Promise<{ ok: boolean; error?: string; account?: DemoAccountProfile }> => {
      setIsStartingDemo(true);
      setDemoError(null);
      try {
        const res = await fetch('/api/demo/session', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(payload),
        });
        const body = (await res.json().catch(() => ({}))) as Partial<DemoSessionApiResponse> & {
          error?: string;
        };
        if (!res.ok || !body.token || !body.session) {
          const message = body.error || 'Could not start sandbox demo session.';
          setDemoError(message);
          return { ok: false, error: message };
        }
        setInMemoryDemoSession(body.token, body.session);
        const matched =
          SEEDED_DEMO_ACCOUNTS.find((a) => a.roleId === body.session!.roleId) ?? {
            roleId: body.session.roleId as DemoRoleId,
            username: body.session.username,
            demoPasscode: '',
            displayName: body.session.displayName,
            roleLabel: body.session.roleLabel,
            workspaceRole: body.session.workspaceRole,
            organizationName: body.session.organizationName,
            district: body.session.district,
            industrialArea: body.session.industrialArea,
            capabilitiesSummary: 'Isolated server-signed sandbox session.',
          };
        setActiveDemoAccount(matched);
        setActiveDemoPermissions(body.session.permissions ?? []);
        return { ok: true, account: matched };
      } catch {
        const message = 'Network error starting sandbox demo session.';
        setDemoError(message);
        return { ok: false, error: message };
      } finally {
        setIsStartingDemo(false);
      }
    },
    []
  );

  const loginAsDemoRole = useCallback(
    async (roleId: DemoRoleId): Promise<DemoAccountProfile | null> => {
      const result = await requestServerDemoSession({ roleId });
      return result.ok && result.account ? result.account : null;
    },
    [requestServerDemoSession]
  );

  const loginWithDemoCredentials = useCallback(
    async (username: string, passcode: string) => {
      return requestServerDemoSession({
        username: username.trim(),
        passcode: passcode.trim(),
      });
    },
    [requestServerDemoSession]
  );

  const exitDemoMode = useCallback(async () => {
    try {
      await apiFetch('/api/demo/session', { method: 'DELETE' });
    } catch {
      // Clear local session regardless of network failure
    }
    setInMemoryDemoSession(null, null);
    setActiveDemoAccount(null);
    setActiveDemoPermissions([]);
    setDemoError(null);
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
        activeDemoPermissions,
        isDemoMode: Boolean(activeDemoAccount),
        isStartingDemo,
        demoError,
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
