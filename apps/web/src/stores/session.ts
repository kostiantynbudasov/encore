import type { LoginRequest } from '@encore/contracts';
import { defineSessionStore } from '@encore/client';

/** Viewer session (FR-AUTH-01, FR-AUTH-02, FR-AUTH-04). */
export const useSessionStore = defineSessionStore<LoginRequest>({
  storageKey: 'encore.token',
  loginPath: '/auth/login',
});
