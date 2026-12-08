import { createPinia, setActivePinia } from 'pinia';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { defineSessionStore } from './session';

const useSession = defineSessionStore({ storageKey: 'test.token', loginPath: '/auth/login' });

describe('session store', () => {
  beforeEach(() => {
    setActivePinia(createPinia());
    localStorage.clear();
  });
  afterEach(() => vi.unstubAllGlobals());

  it('[FR-AUTH-02] keeps the token across reloads and drops it on a 401', async () => {
    localStorage.setItem('test.token', 'stale');
    vi.stubGlobal(
      'fetch',
      vi.fn(
        async () =>
          new Response(JSON.stringify({ code: 'UNAUTHORIZED', message: 'x', requestId: 'r' }), {
            status: 401,
          }),
      ),
    );
    const session = useSession();
    expect(session.isSignedIn).toBe(true);
    await expect(session.refresh()).rejects.toThrow();
    expect(session.isSignedIn).toBe(false);
    expect(localStorage.getItem('test.token')).toBeNull();
  });

  it('[FR-AUTH-04] sign out removes the token', () => {
    localStorage.setItem('test.token', 'tok');
    const session = useSession();
    session.logout();
    expect(session.isSignedIn).toBe(false);
    expect(localStorage.getItem('test.token')).toBeNull();
  });
});
