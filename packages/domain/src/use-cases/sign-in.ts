import { STARTING_BALANCE } from '../constants.js';
import type { User } from '../entities.js';
import { DomainError } from '../errors.js';
import type { AccessCodeVerifier, UserRepository } from '../ports.js';
import { assertNickname } from '../validation.js';

/** FR-AUTH-01: the first sign-in with a nickname creates a viewer with the starting balance. */
export async function signInViewer(
  deps: { users: UserRepository },
  input: { nickname: string },
): Promise<User> {
  const nickname = input.nickname.trim();
  assertNickname(nickname);
  return deps.users.findOrCreateViewer({ nickname, balance: STARTING_BALANCE });
}

/** FR-AUTH-03: moderators exist already; they prove it with the shared access code. */
export async function signInModerator(
  deps: { users: UserRepository; accessCode: AccessCodeVerifier },
  input: { nickname: string; accessCode: string },
): Promise<User> {
  const user = await deps.users.findByNickname(input.nickname.trim());
  // Checked even when the user is unknown, so timing does not reveal which part was wrong.
  const codeOk = deps.accessCode.verify(input.accessCode);
  if (!user || user.role !== 'moderator' || !codeOk) {
    throw new DomainError('FORBIDDEN', 'Wrong moderator nickname or access code.');
  }
  return user;
}
