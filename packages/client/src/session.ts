import type {
  LoginRequest,
  LoginResponse,
  ModeratorLoginRequest,
  UserDto,
} from '@encore/contracts';
import { defineStore } from 'pinia';
import { computed, ref } from 'vue';
import { apiGet, apiPost, configureHttp } from './http';

function readToken(key: string): string | null {
  try {
    return localStorage.getItem(key);
  } catch {
    return null;
  }
}

function writeToken(key: string, token: string | null): void {
  try {
    if (token) localStorage.setItem(key, token);
    else localStorage.removeItem(key);
  } catch {
    // Storage can be blocked (private mode); the session then lasts until reload.
  }
}

/**
 * Session store factory (FR-AUTH-01..04). Web and Admin keep separate tokens and
 * sign in through different endpoints, but share everything else.
 */
export function defineSessionStore<
  Credentials extends LoginRequest | ModeratorLoginRequest,
>(options: { storageKey: string; loginPath: string }) {
  return defineStore('session', () => {
    const token = ref<string | null>(readToken(options.storageKey));
    const user = ref<UserDto | null>(null);
    const isSignedIn = computed(() => token.value !== null);

    function logout(): void {
      token.value = null;
      user.value = null;
      writeToken(options.storageKey, null);
    }

    configureHttp({ getToken: () => token.value, onUnauthorized: logout });

    async function login(credentials: Credentials): Promise<void> {
      const res = await apiPost<LoginResponse>(options.loginPath, credentials);
      token.value = res.token;
      user.value = res.user;
      writeToken(options.storageKey, res.token);
    }

    /** Loads the profile for the stored token. A 401 signs the user out (see configureHttp). */
    async function refresh(): Promise<UserDto> {
      user.value = await apiGet<UserDto>('/me');
      return user.value;
    }

    function patchUser(patch: Partial<Pick<UserDto, 'balance' | 'bannedUntil'>>): void {
      if (user.value) user.value = { ...user.value, ...patch };
    }

    return { token, user, isSignedIn, login, logout, refresh, patchUser };
  });
}

/** What shared code needs from either app's session store. */
export interface SessionStore {
  readonly token: string | null;
  readonly user: UserDto | null;
  readonly isSignedIn: boolean;
  refresh(): Promise<UserDto>;
  logout(): void;
}
