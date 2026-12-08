import { describe, expect, it } from 'vitest';
import {
  FakeClock,
  InMemoryLedger,
  InMemoryStreams,
  InMemoryUsers,
  makeStream,
  makeUser,
  StubRateLimiter,
} from '../testing/fakes.js';
import { sendGift } from './send-gift.js';

function setup({ user = {}, stream = {} } = {}) {
  const clock = new FakeClock();
  const users = new InMemoryUsers([makeUser(user)]);
  const ledger = new InMemoryLedger(users, clock);
  const rateLimiter = new StubRateLimiter();
  const streams = new InMemoryStreams([makeStream(stream)]);
  return { deps: { users, streams, ledger, rateLimiter, clock }, users, ledger, rateLimiter };
}

let nextClientId = 0;
const send = (
  deps: ReturnType<typeof setup>['deps'],
  giftId = 'star',
  clientId = `c-${++nextClientId}`,
) => sendGift(deps, { userId: 'u-alice', streamId: 's1', giftId, clientId });

describe('sendGift', () => {
  it('[FR-GIFT-03] debits the catalog price and returns the new balance', async () => {
    const { deps, ledger } = setup();
    const result = await send(deps);
    expect(result.balance).toBe(950);
    expect(result.transaction).toMatchObject({ giftId: 'star', amount: 50, nickname: 'alice' });
    expect(ledger.transactions).toHaveLength(1);
  });

  it('[FR-GIFT-04] rejects a gift the user cannot afford and keeps the balance', async () => {
    const { deps, users } = setup({ user: { balance: 40 } });
    await expect(send(deps)).rejects.toMatchObject({ code: 'INSUFFICIENT_FUNDS' });
    expect(users.byId.get('u-alice')?.balance).toBe(40);
  });

  it('[FR-GIFT-06] rejects a gift over the rate limit without debiting', async () => {
    const { deps, ledger, rateLimiter } = setup();
    rateLimiter.allow = false;
    await expect(send(deps)).rejects.toMatchObject({ code: 'RATE_LIMITED' });
    expect(ledger.transactions).toHaveLength(0);
  });

  it('[FR-MOD-03] rejects gifts from a banned user', async () => {
    const { deps } = setup({ user: { bannedUntil: new Date('2026-12-01T13:00:00Z') } });
    await expect(send(deps)).rejects.toMatchObject({ code: 'BANNED' });
  });

  it('[FR-STREAM-04] rejects gifts to an offline stream', async () => {
    const { deps } = setup({ stream: { isLive: false } });
    await expect(send(deps)).rejects.toMatchObject({ code: 'STREAM_OFFLINE' });
  });

  it('[NFR-SEC-01] rejects an unknown gift id', async () => {
    const { deps } = setup();
    await expect(send(deps, 'yacht')).rejects.toMatchObject({ code: 'VALIDATION_ERROR' });
  });

  it('[FR-GIFT-08] a replay with the same clientId returns the first gift and debits once', async () => {
    const { deps, ledger, rateLimiter } = setup();
    const first = await send(deps, 'star', 'same');
    // The replay is answered before the rate limit: the gift already went through.
    rateLimiter.allow = false;
    const again = await send(deps, 'star', 'same');
    expect(first.replayed).toBe(false);
    expect(again).toMatchObject({ replayed: true, balance: 950 });
    expect(again.transaction.id).toBe(first.transaction.id);
    expect(ledger.transactions).toHaveLength(1);
  });
});
