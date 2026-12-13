import { auth } from './firebase';

export const DEMO_SESSION_STORAGE_KEY = 'indiq_active_demo_session_v2';

export interface StoredDemoSessionHeaderState {
  roleId: string;
  username: string;
  displayName: string;
  organizationName: string;
  district: string;
  industrialArea: string;
}

export function getActiveDemoSession(): StoredDemoSessionHeaderState | null {
  try {
    const raw = window.sessionStorage.getItem(DEMO_SESSION_STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as StoredDemoSessionHeaderState;
    if (!parsed || typeof parsed.roleId !== 'string' || !parsed.roleId) return null;
    return parsed;
  } catch {
    return null;
  }
}

export function setActiveDemoSessionStorage(session: StoredDemoSessionHeaderState | null): void {
  try {
    if (!session) {
      window.sessionStorage.removeItem(DEMO_SESSION_STORAGE_KEY);
    } else {
      window.sessionStorage.setItem(DEMO_SESSION_STORAGE_KEY, JSON.stringify(session));
    }
  } catch {
    // Ignore storage quota / sandbox restrictions
  }
}

/**
 * Authenticated fetch wrapper for INDIQ backend APIs.
 * - When a Firebase user is signed in, attaches `Authorization: Bearer <idToken>`.
 * - When an isolated Demo Sandbox account is active (and no Firebase user is signed in),
 *   attaches `X-INDIQ-Demo-Session: true` plus demo role/org context so the backend routes
 *   exclusively to the isolated demo sandbox without touching persistent production records.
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
    const demoSession = getActiveDemoSession();
    if (demoSession) {
      headers.set('X-INDIQ-Demo-Session', 'true');
      headers.set('X-INDIQ-Demo-Role', demoSession.roleId);
      headers.set('X-INDIQ-Demo-Org', demoSession.organizationName);
      headers.set('X-INDIQ-Demo-Actor', demoSession.displayName);
    }
  }

  return fetch(input, {
    ...init,
    headers,
  });
}
