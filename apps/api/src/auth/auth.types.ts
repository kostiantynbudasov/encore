import type { Role } from '@encore/domain';

/** Who is calling, as proven by the session token. */
export interface AuthUser {
  id: string;
  role: Role;
}
