import type { GiftTransactionDto, LeaderboardEntryDto } from '@encore/contracts';
import { createFeed, createPendingActions } from '@encore/client';
import { FakeSocket } from '@encore/client/testing';
import { flushPromises } from '@vue/test-utils';
import { describe, expect, it, vi } from 'vitest';
import { createGifts } from './gifts';

function sent(overrides: Partial<GiftTransactionDto & { clientId: string }> = {}) {
  return {
    id: 't1',
    streamId: 's1',
    fromUserId: 'u-alice',
    nickname: 'alice',
    giftId: 'star' as const,
    amount: 50,
    createdAt: '2026-12-01T10:00:00Z',
    ...overrides,
  };
}

async function setup({
  balance = 1000,
  board = [] as LeaderboardEntryDto[],
  balanceAfterReconnect = undefined as number | undefined,
} = {}) {
  const socket = new FakeSocket();
  const feed = createFeed({ schedule: (flush) => flush() });
  const onError = vi.fn();
  const pending = createPendingActions({ socket: socket.typed, onError });
  const shown = { balance };
  let loadBalance = async () => balanceAfterReconnect ?? balance;
  const setBalanceAfterReconnect = (load: () => Promise<number>) => (loadBalance = load);
  let n = 0;
  const gifts = createGifts({
    socket: socket.typed,
    streamId: 's1',
    feed,
    pending,
    me: () => ({ id: 'u-alice', nickname: 'alice' }),
    serverBalance: () => balance,
    showBalance: (b) => (shown.balance = b),
    loadBalance: () => loadBalance(),
    loadLeaderboard: async () => board,
    newId: () => `g-${++n}`,
  });
  pending.start();
  gifts.start();
  await flushPromises();
  return { socket, feed, gifts, shown, onError, pending, setBalanceAfterReconnect };
}

describe('createGifts', () => {
  it('[FR-GIFT-02] deducts the price and shows a pending gift before the server answers', async () => {
    const { socket, feed, gifts, shown } = await setup();
    expect(gifts.send('star')).toBeNull();
    expect(shown.balance).toBe(950);
    expect(feed.items.value).toMatchObject([{ kind: 'gift', giftId: 'star', pending: true }]);
    expect(socket.emits('gift:send')).toEqual([
      { streamId: 's1', giftId: 'star', clientId: 'g-1' },
    ]);
  });

  it('[FR-GIFT-03] confirms the gift and takes the server balance as the truth', async () => {
    const { socket, feed, gifts, shown } = await setup();
    gifts.send('star');
    socket.server('gift:sent', sent({ clientId: 'g-1' }));
    socket.server('balance:updated', { balance: 940 });
    expect(feed.items.value).toMatchObject([{ id: 't1', pending: false }]);
    expect(shown.balance).toBe(940);
    expect(gifts.inFlightCount.value).toBe(0);
  });

  it('[FR-GIFT-03] a server update for one gift keeps the deduction of another still in flight', async () => {
    const { socket, gifts, shown } = await setup();
    gifts.send('star'); // g-1: 50
    gifts.send('cake'); // g-2: 100
    expect(shown.balance).toBe(850);
    socket.server('gift:sent', sent({ clientId: 'g-1' }));
    socket.server('balance:updated', { balance: 950 });
    expect(shown.balance).toBe(850); // 950 confirmed − 100 still in flight
  });

  it('[FR-GIFT-04] rolls back balance and feed on rejection and reports the reason', async () => {
    const { socket, feed, gifts, shown, onError } = await setup();
    gifts.send('crown');
    expect(shown.balance).toBe(500);
    const error = { code: 'INSUFFICIENT_FUNDS', message: 'nope', clientId: 'g-1' } as const;
    socket.server('error', error);
    expect(shown.balance).toBe(1000);
    expect(feed.items.value).toHaveLength(0);
    expect(onError).toHaveBeenCalledWith(error);
  });

  it('[FR-GIFT-01] does not send a gift the user cannot afford', async () => {
    const { socket, gifts, shown } = await setup({ balance: 40 });
    expect(gifts.send('star')).toEqual({
      key: 'web.gifts.notEnough',
      params: { gift: { key: 'ui.gifts.star' } },
    });
    expect(shown.balance).toBe(40);
    expect(socket.emits('gift:send')).toHaveLength(0);
  });

  it('[FR-GIFT-02] shows gifts from other viewers without touching my balance', async () => {
    const { socket, feed, shown } = await setup();
    socket.server('gift:sent', sent({ id: 't9', fromUserId: 'u-bob', nickname: 'bob' }));
    expect(feed.items.value).toMatchObject([{ id: 't9', kind: 'gift', nickname: 'bob' }]);
    expect(shown.balance).toBe(1000);
  });

  it('[FR-GIFT-07] loads the leaderboard and applies live updates for this stream only', async () => {
    const board = [{ userId: 'u-bob', nickname: 'bob', total: 300 }];
    const { socket, gifts } = await setup({ board });
    expect(gifts.leaderboard.value).toEqual(board);
    const updated = [{ userId: 'u-alice', nickname: 'alice', total: 500 }, ...board];
    socket.server('leaderboard:updated', { streamId: 's1', entries: updated });
    socket.server('leaderboard:updated', { streamId: 's2', entries: [] });
    expect(gifts.leaderboard.value).toEqual(updated);
  });

  it('[FR-CHAT-06] re-reads the balance on reconnect when no gift is in flight', async () => {
    const { socket, shown } = await setup({ balanceAfterReconnect: 950 });
    socket.server('disconnect');
    socket.server('connect');
    await flushPromises();
    expect(shown.balance).toBe(950);
  });

  it('[FR-GIFT-08] keeps an unanswered gift through a disconnect and replays it with the same clientId', async () => {
    const { socket, feed, gifts, shown, pending } = await setup({ balanceAfterReconnect: 950 });
    gifts.send('star');
    socket.server('disconnect');
    expect(shown.balance).toBe(950);
    expect(feed.items.value).toMatchObject([{ pending: true, clientId: 'g-1' }]);

    socket.server('connect');
    await flushPromises();
    pending.replay(); // The chat calls this once the stream is rejoined.
    expect(socket.emits('gift:send')).toEqual([
      { streamId: 's1', giftId: 'star', clientId: 'g-1' },
      { streamId: 's1', giftId: 'star', clientId: 'g-1' },
    ]);
    // The server had recorded it before the drop: it answers with the same gift.
    socket.server('gift:sent', sent({ clientId: 'g-1' }));
    socket.server('balance:updated', { balance: 950 });
    expect(shown.balance).toBe(950);
    expect(feed.items.value).toMatchObject([{ id: 't1', pending: false }]);
  });

  it('[FR-GIFT-08] a replay the server rejects rolls back, then the balance is re-read', async () => {
    const { socket, feed, gifts, shown, pending } = await setup({ balanceAfterReconnect: 1000 });
    gifts.send('star');
    socket.server('disconnect');
    socket.server('connect');
    await flushPromises();
    pending.replay();
    socket.server('error', { code: 'STREAM_OFFLINE', message: 'off', clientId: 'g-1' });
    await flushPromises();
    expect(feed.items.value).toHaveLength(0);
    expect(shown.balance).toBe(1000);
  });

  it('[FR-CHAT-06] an HTTP balance read never overwrites a newer balance:updated', async () => {
    const { socket, shown, setBalanceAfterReconnect } = await setup();
    let answer: (balance: number) => void = () => {};
    setBalanceAfterReconnect(() => new Promise((resolve) => (answer = resolve)));
    socket.server('disconnect');
    socket.server('connect');
    socket.server('balance:updated', { balance: 700 });
    answer(800); // read before the push, answered after it
    await flushPromises();
    expect(shown.balance).toBe(700);
  });
});
