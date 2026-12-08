import type { GiftTransaction } from '../entities.js';
import { DomainError } from '../errors.js';
import { findGift } from '../gifts.js';
import { assertCanParticipate } from '../policies.js';
import type { Clock, GiftLedger, RateLimiter, StreamRepository, UserRepository } from '../ports.js';

export interface SendGiftDeps {
  users: UserRepository;
  streams: StreamRepository;
  ledger: GiftLedger;
  rateLimiter: RateLimiter;
  clock: Clock;
}

/**
 * FR-GIFT-03..06, FR-MOD-03, FR-STREAM-04. The price always comes from the catalog.
 *
 * Idempotent per `clientId` (FR-GIFT-08): a client that lost the answer sends the same gift
 * again, and gets the first result back without a second debit. The replay is answered
 * before the rate limit and the other checks, because the gift already went through.
 */
export async function sendGift(
  deps: SendGiftDeps,
  input: { userId: string; streamId: string; giftId: string; clientId: string },
): Promise<{ transaction: GiftTransaction; balance: number; replayed: boolean }> {
  const gift = findGift(input.giftId);
  if (!gift) throw new DomainError('VALIDATION_ERROR', `Unknown gift "${input.giftId}".`);

  const earlier = await deps.ledger.findByClientId(input.userId, input.clientId);
  if (earlier) return earlier;

  const [user, stream] = await Promise.all([
    deps.users.findById(input.userId),
    deps.streams.findById(input.streamId),
  ]);
  if (!user) throw new DomainError('UNAUTHORIZED', 'Unknown user.');
  if (!stream) throw new DomainError('NOT_FOUND', 'Stream not found.');
  assertCanParticipate(user, stream, deps.clock.now());
  if (!deps.rateLimiter.tryConsume(user.id)) {
    throw new DomainError('RATE_LIMITED', 'You are sending gifts too fast.');
  }

  const result = await deps.ledger.recordGift({
    fromUserId: user.id,
    streamId: stream.id,
    giftId: gift.id,
    amount: gift.price,
    clientId: input.clientId,
  });
  if (!result.ok) {
    throw new DomainError('INSUFFICIENT_FUNDS', `Not enough coins for ${gift.name}.`);
  }
  return { transaction: result.transaction, balance: result.balance, replayed: result.replayed };
}
