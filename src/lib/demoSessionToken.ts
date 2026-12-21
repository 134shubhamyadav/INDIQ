import crypto from 'crypto';
import type { DemoRoleId } from '../types/indiq';

/**
 * Server-issued, HMAC-SHA256 signed, short-lived Demo Session tokens.
 * Replaces spoofable client-supplied `X-INDIQ-Demo-Session` / `X-INDIQ-Demo-Role` headers.
 * Uses process.env.DEMO_SESSION_SECRET if configured, otherwise an ephemeral per-boot CSPRNG secret.
 */
const DEMO_SIGNING_SECRET =
  process.env.DEMO_SESSION_SECRET?.trim() || crypto.randomBytes(32).toString('hex');

export const DEMO_SESSION_TTL_MS = 2 * 60 * 60_000; // 2 hours
export const DEMO_TOKEN_PREFIX = 'indq_demo_';

export type DemoPermission =
  | 'read_sandbox'
  | 'search_parts'
  | 'create_rfq'
  | 'submit_quote'
  | 'accept_quote'
  | 'confirm_inventory'
  | 'manage_order'
  | 'create_hold'
  | 'advance_hold'
  | 'network_post'
  | 'register_org'
  | 'verify_demo_org'
  | 'moderate_demo_network'
  | 'reset_sandbox';

export interface ServerDemoAccount {
  roleId: DemoRoleId;
  username: string;
  displayName: string;
  workspaceRole: 'buyer' | 'supplier' | 'admin';
  organizationName: string;
  district: string;
  industrialArea: string;
  permissions: DemoPermission[];
}

export const SERVER_DEMO_ACCOUNTS: Record<DemoRoleId, ServerDemoAccount> = {
  industrial_buyer: {
    roleId: 'industrial_buyer',
    username: 'demo.buyer.industrial',
    displayName: 'Rajesh Deshmukh (Demo Buyer)',
    workspaceRole: 'buyer',
    organizationName: 'Sahyadri Foundry & Forgings (Demo Sandbox)',
    district: 'Kolhapur',
    industrialArea: 'Shiroli MIDC',
    permissions: [
      'read_sandbox',
      'search_parts',
      'create_rfq',
      'accept_quote',
      'manage_order',
      'create_hold',
      'advance_hold',
      'network_post',
      'register_org',
      'reset_sandbox',
    ],
  },
  procurement_manager: {
    roleId: 'procurement_manager',
    username: 'demo.procurement.plant',
    displayName: 'Snehal Kulkarni (Demo Procurement)',
    workspaceRole: 'buyer',
    organizationName: 'Marathwada Precision Assemblies (Demo Sandbox)',
    district: 'Chhatrapati Sambhajinagar',
    industrialArea: 'Waluj MIDC',
    permissions: [
      'read_sandbox',
      'search_parts',
      'create_rfq',
      'accept_quote',
      'manage_order',
      'create_hold',
      'advance_hold',
      'network_post',
      'register_org',
      'reset_sandbox',
    ],
  },
  supplier: {
    roleId: 'supplier',
    username: 'demo.supplier.stockist',
    displayName: 'Amit Joshi (Demo Supplier)',
    workspaceRole: 'supplier',
    organizationName: 'Berar Bearing & Valve Traders (Demo Sandbox)',
    district: 'Amravati',
    industrialArea: 'Nandgaon Peth MIDC',
    permissions: [
      'read_sandbox',
      'search_parts',
      'submit_quote',
      'confirm_inventory',
      'manage_order',
      'advance_hold',
      'network_post',
      'register_org',
      'reset_sandbox',
    ],
  },
  manufacturer: {
    roleId: 'manufacturer',
    username: 'demo.oem.nashik',
    displayName: 'Vikram Patil (Demo OEM)',
    workspaceRole: 'supplier',
    organizationName: 'Godavari Flow Control Systems (Demo Sandbox)',
    district: 'Nashik',
    industrialArea: 'Satpur MIDC',
    permissions: [
      'read_sandbox',
      'search_parts',
      'submit_quote',
      'confirm_inventory',
      'manage_order',
      'advance_hold',
      'network_post',
      'register_org',
      'reset_sandbox',
    ],
  },
  repair_shop: {
    roleId: 'repair_shop',
    username: 'demo.repair.workshop',
    displayName: 'Santosh Tiwari (Demo Repair Shop)',
    workspaceRole: 'supplier',
    organizationName: 'Wardha Valley Motor & Pump Rewind Works (Demo Sandbox)',
    district: 'Chandrapur',
    industrialArea: 'Chandrapur MIDC',
    permissions: [
      'read_sandbox',
      'search_parts',
      'submit_quote',
      'confirm_inventory',
      'manage_order',
      'advance_hold',
      'network_post',
      'register_org',
      'reset_sandbox',
    ],
  },
  org_admin: {
    roleId: 'org_admin',
    username: 'demo.orgadmin.konkan',
    displayName: 'Meera Nair (Demo Org Admin)',
    workspaceRole: 'supplier',
    organizationName: 'Konkan Process Industries (Demo Sandbox)',
    district: 'Ratnagiri',
    industrialArea: 'Lote Parshuram MIDC',
    permissions: [
      'read_sandbox',
      'search_parts',
      'create_rfq',
      'submit_quote',
      'accept_quote',
      'confirm_inventory',
      'manage_order',
      'create_hold',
      'advance_hold',
      'network_post',
      'register_org',
      'reset_sandbox',
    ],
  },
  platform_admin_sandbox: {
    roleId: 'platform_admin_sandbox',
    username: 'demo.admin.sandbox',
    displayName: 'INDIQ Evaluator (Admin Sandbox)',
    workspaceRole: 'admin',
    organizationName: 'INDIQ Platform Governance Sandbox',
    district: 'Ahilyanagar',
    industrialArea: 'Statewide 36-District Governance',
    permissions: [
      'read_sandbox',
      'search_parts',
      'create_rfq',
      'submit_quote',
      'accept_quote',
      'confirm_inventory',
      'manage_order',
      'create_hold',
      'advance_hold',
      'network_post',
      'register_org',
      'verify_demo_org',
      'moderate_demo_network',
      'reset_sandbox',
    ],
  },
};

export interface VerifiedDemoSession {
  sid: string;
  roleId: DemoRoleId;
  uid: string;
  email: string;
  username: string;
  displayName: string;
  workspaceRole: 'buyer' | 'supplier' | 'admin';
  organizationName: string;
  district: string;
  industrialArea: string;
  permissions: DemoPermission[];
  issuedAt: number;
  expiresAt: number;
}

const revokedSessionIds = new Set<string>();

function signPayload(encodedPayload: string): string {
  return crypto
    .createHmac('sha256', DEMO_SIGNING_SECRET)
    .update(encodedPayload)
    .digest('base64url');
}

export function issueDemoSessionToken(roleId: DemoRoleId): {
  token: string;
  session: VerifiedDemoSession;
} {
  const account = SERVER_DEMO_ACCOUNTS[roleId];
  const now = Date.now();
  const sid = crypto.randomBytes(12).toString('hex');
  const session: VerifiedDemoSession = {
    sid,
    roleId: account.roleId,
    uid: `demo-${account.roleId}`,
    email: `${account.username}@demo.indiq.invalid`,
    username: account.username,
    displayName: account.displayName,
    workspaceRole: account.workspaceRole,
    organizationName: account.organizationName,
    district: account.district,
    industrialArea: account.industrialArea,
    permissions: account.permissions,
    issuedAt: now,
    expiresAt: now + DEMO_SESSION_TTL_MS,
  };

  const encoded = Buffer.from(JSON.stringify(session), 'utf8').toString('base64url');
  const signature = signPayload(encoded);
  return {
    token: `${DEMO_TOKEN_PREFIX}${encoded}.${signature}`,
    session,
  };
}

export function verifyDemoSessionToken(rawToken: string): VerifiedDemoSession | null {
  if (!rawToken || !rawToken.startsWith(DEMO_TOKEN_PREFIX)) return null;
  const body = rawToken.slice(DEMO_TOKEN_PREFIX.length);
  const dotIdx = body.lastIndexOf('.');
  if (dotIdx <= 0) return null;

  const encoded = body.slice(0, dotIdx);
  const providedSig = body.slice(dotIdx + 1);
  if (!encoded || !providedSig) return null;

  const expectedSig = signPayload(encoded);
  const a = Buffer.from(providedSig, 'utf8');
  const b = Buffer.from(expectedSig, 'utf8');
  if (a.length !== b.length || !crypto.timingSafeEqual(a, b)) {
    return null;
  }

  try {
    const parsed = JSON.parse(
      Buffer.from(encoded, 'base64url').toString('utf8')
    ) as VerifiedDemoSession;
    if (!parsed || typeof parsed.sid !== 'string' || typeof parsed.roleId !== 'string') {
      return null;
    }
    if (revokedSessionIds.has(parsed.sid)) return null;
    if (typeof parsed.expiresAt !== 'number' || Date.now() > parsed.expiresAt) return null;
    const serverAccount = SERVER_DEMO_ACCOUNTS[parsed.roleId as DemoRoleId];
    if (!serverAccount) return null;

    // Always re-derive permissions and identity metadata from server catalog
    return {
      ...parsed,
      uid: `demo-${serverAccount.roleId}`,
      email: `${serverAccount.username}@demo.indiq.invalid`,
      username: serverAccount.username,
      displayName: serverAccount.displayName,
      workspaceRole: serverAccount.workspaceRole,
      organizationName: serverAccount.organizationName,
      district: serverAccount.district,
      industrialArea: serverAccount.industrialArea,
      permissions: serverAccount.permissions,
    };
  } catch {
    return null;
  }
}

export function revokeDemoSession(sid: string): void {
  if (revokedSessionIds.size > 5000) {
    revokedSessionIds.clear();
  }
  revokedSessionIds.add(sid);
}

export function hasDemoPermission(
  session: VerifiedDemoSession | null | undefined,
  permission: DemoPermission
): boolean {
  if (!session) return false;
  return session.permissions.includes(permission);
}

export function isValidDemoRoleId(raw: string): raw is DemoRoleId {
  return Object.prototype.hasOwnProperty.call(SERVER_DEMO_ACCOUNTS, raw);
}

export function verifyConfiguredDemoPasscode(provided?: string): boolean {
  const configuredPasscode = process.env.DEMO_SESSION_PASSCODE?.trim();
  // When no custom server secret is configured in preview, sandbox evaluation stays open
  // with explicit server-issued short-lived tokens (isolated strictly from production data).
  if (!configuredPasscode) return true;
  if (!provided) return false;
  const a = Buffer.from(provided.trim(), 'utf8');
  const b = Buffer.from(configuredPasscode, 'utf8');
  if (a.length !== b.length || a.length === 0) return false;
  return crypto.timingSafeEqual(a, b);
}
