import type { Role } from '@encore/contracts';
import type { NavigationGuard } from 'vue-router';
import type { SessionStore } from './session';

/** Only same-app paths are followed after sign-in, never another origin. */
export function redirectTarget(value: unknown): string {
  return typeof value === 'string' && value.startsWith('/') && !value.startsWith('//')
    ? value
    : '/';
}

/**
 * FR-AUTH-02, FR-AUTH-03: signed-out users go to `login`; a stored token is checked once;
 * with `role`, other users are signed out. Routes with `meta.public` are open.
 */
export function createAuthGuard(useSession: () => SessionStore, role?: Role): NavigationGuard {
  return async (to) => {
    const session = useSession();
    if (to.meta.public) {
      return session.isSignedIn && to.name === 'login' ? { name: 'home' } : true;
    }
    const toLogin = { name: 'login', query: { redirect: to.fullPath } };
    if (!session.isSignedIn) return toLogin;
    if (!session.user) {
      try {
        await session.refresh();
      } catch {
        // A 401 has signed the user out; other failures show on the page itself.
      }
      if (!session.isSignedIn) return toLogin;
    }
    if (role && session.user?.role !== role) {
      session.logout();
      return toLogin;
    }
    return true;
  };
}
