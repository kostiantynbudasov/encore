import { DomainError } from '../errors.js';
import { assertModerator } from '../policies.js';
import type { Clock, UserRepository } from '../ports.js';
import { assertBanMinutes } from '../validation.js';

export interface BanUserDeps {
  users: UserRepository;
  clock: Clock;
}

/** FR-MOD-03, NFR-SEC-02. Moderators cannot ban themselves or each other. */
export async function banUser(
  deps: BanUserDeps,
  input: { moderatorId: string; userId: string; minutes: number },
): Promise<{ userId: string; bannedUntil: Date }> {
  assertBanMinutes(input.minutes);
  const moderator = await deps.users.findById(input.moderatorId);
  assertModerator(moderator, 'ban users');

  const target = await deps.users.findById(input.userId);
  if (!target) throw new DomainError('NOT_FOUND', 'User not found.');
  if (target.role === 'moderator') {
    throw new DomainError('FORBIDDEN', 'Moderators cannot be banned.');
  }

  const bannedUntil = new Date(deps.clock.now().getTime() + input.minutes * 60_000);
  await deps.users.setBannedUntil(target.id, bannedUntil);
  return { userId: target.id, bannedUntil };
}
