import type { ModeratorLoginRequest } from '@encore/contracts';
import { defineSessionStore } from '@encore/client';

/** Moderator session (FR-AUTH-03). A separate token from the viewer app. */
export const useSessionStore = defineSessionStore<ModeratorLoginRequest>({
  storageKey: 'encore.admin.token',
  loginPath: '/auth/moderator-login',
});
