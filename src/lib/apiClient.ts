import { auth } from './firebase';

export interface ActiveDemoSessionState {
  roleId: string;
  username: string;
  displayName: string;
  roleLabel: string;
  workspaceRole: 'buyer' | 'supplier' | 'admin';
  organizationName: string;
  district: string;
  industrialArea: string;
  expiresAt: string;
  permissions: string[];
}

/**
 * Signed demo session tokens are kept strictly in JavaScript memory
 * (never persisted in localStorage or sessionStorage).
 */
let inMemoryDemoToken: string | null = null;
let inMemoryDemoSession: ActiveDemoSessionState | null = null;

export function getActiveDemoToken(): string | null {
  return inMemoryDemoToken;
}

export function getActiveDemoSession(): ActiveDemoSessionState | null {
  if (!inMemoryDemoSession) return null;
  if (Date.parse(inMemoryDemoSession.expiresAt) <= Date.now()) {
    inMemoryDemoToken = null;
    inMemoryDemoSession = null;
    return null;
  }
  return inMemoryDemoSession;
}

export function setInMemoryDemoSession(
  token: string | null,
  session: ActiveDemoSessionState | null
): void {
  inMemoryDemoToken = token;
  inMemoryDemoSession = session;
}

/**
 * Authenticated fetch wrapper for INDIQ backend APIs.
 * - When a Firebase user is signed in, attaches `Authorization: Bearer <idToken>`.
 * - When an isolated server-issued Demo Sandbox session is active, attaches
 *   `Authorization: Bearer <signedDemoToken>` verified cryptographically server-side.
 * - Never sends spoofable role/org identity headers.
 */
export async function apiFetch(input: string, init: RequestInit = {}): Promise<Response> {
  const headers = new Headers(init.headers || {});
  if (!headers.has('Content-Type') && init.body && !(init.body instanceof FormData)) {
    headers.set('Content-Type', 'application/json');
  }

  const currentUser = auth.currentUser;
  if (currentUser) {
    try {
      const token = await currentUser.getIdToken();
      if (token) {
        headers.set('Authorization', `Bearer ${token}`);
      }
    } catch {
      // Proceed without token if token fetch fails; backend will enforce 401 on protected routes
    }
  } else {
    const demoToken = getActiveDemoToken();
    const demoSession = getActiveDemoSession();
    if (demoToken && demoSession) {
      headers.set('Authorization', `Bearer ${demoToken}`);
    }
  }

  return fetch(input, {
    ...init,
    headers,
  });
}
