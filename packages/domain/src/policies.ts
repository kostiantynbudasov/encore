import type { Stream, User } from './entities.js';
import { DomainError } from './errors.js';

export function isBanned(user: Pick<User, 'bannedUntil'>, now: Date): boolean {
  return user.bannedUntil !== null && user.bannedUntil.getTime() > now.getTime();
}

/** Chatting and gifting need a live stream and a user who is not banned (FR-MOD-03, FR-STREAM-04). */
export function assertCanParticipate(user: User, stream: Stream, now: Date): void {
  if (!stream.isLive) {
    throw new DomainError('STREAM_OFFLINE', 'This stream is offline.');
  }
  if (isBanned(user, now)) {
    throw new DomainError('BANNED', 'You are banned from this chat.', {
      bannedUntil: user.bannedUntil?.toISOString(),
    });
  }
}

/** NFR-SEC-02: the actor is loaded from storage, so a forged role in a token does not help. */
export function assertModerator(actor: User | null, action: string): asserts actor is User {
  if (!actor || actor.role !== 'moderator') {
    throw new DomainError('FORBIDDEN', `Only moderators can ${action}.`);
  }
}
