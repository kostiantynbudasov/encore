import request from 'supertest';
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import type { GiftLedger } from '@encore/domain';
import { GIFT_LEDGER } from '../src/infrastructure/tokens.js';
import {
  type ClientSocket,
  connect,
  connected,
  createStream,
  createTestApp,
  login,
  next,
  resetDatabase,
  type TestApp,
} from './helpers.js';

describe('Gifts', () => {
  let t: TestApp;
  let streamId: string;
  const sockets: ClientSocket[] = [];

  async function viewer(nickname: string, { join = true } = {}) {
    const session = await login(t.app, nickname);
    const socket = connect(t.url, session.token);
    sockets.push(socket);
    await connected(socket);
    if (join) await socket.emitWithAck('stream:join', { streamId });
    return { ...session, socket };
  }

  async function setBalance(userId: string, balance: number) {
    await t.prisma.user.update({ where: { id: userId }, data: { balance } });
  }

  beforeAll(async () => {
    t = await createTestApp();
  });
  afterAll(() => t.close());
  beforeEach(async () => {
    await resetDatabase(t.prisma);
    streamId = (await createStream(t.prisma)).id;
  });
  afterEach(() => {
    sockets.splice(0).forEach((s) => s.disconnect());
  });

  it('[FR-GIFT-03] broadcasts the gift to the room and the new balance to every tab of the sender', async () => {
    const alice = await viewer('alice');
    const aliceTab2 = await viewer('alice', { join: false });
    const bob = await viewer('bob');

    const atBob = next(bob.socket, 'gift:sent');
    const balanceTab1 = next(alice.socket, 'balance:updated');
    const balanceTab2 = next(aliceTab2.socket, 'balance:updated');
    alice.socket.emit('gift:send', { streamId, giftId: 'star', clientId: 'g-1' });

    expect(await atBob).toMatchObject({
      giftId: 'star',
      amount: 50,
      nickname: 'alice',
      streamId,
      clientId: 'g-1',
    });
    expect(await balanceTab1).toEqual({ balance: 950 });
    expect(await balanceTab2).toEqual({ balance: 950 });
    const stored = await t.prisma.user.findUniqueOrThrow({ where: { id: alice.user.id } });
    expect(stored.balance).toBe(950);
  });

  it('[FR-GIFT-04] rejects a gift the sender cannot afford, with its clientId, and keeps the balance', async () => {
    const alice = await viewer('alice');
    await setBalance(alice.user.id, 40);
    const error = next(alice.socket, 'error');
    alice.socket.emit('gift:send', { streamId, giftId: 'star', clientId: 'g-poor' });
    expect(await error).toMatchObject({ code: 'INSUFFICIENT_FUNDS', clientId: 'g-poor' });
    const stored = await t.prisma.user.findUniqueOrThrow({ where: { id: alice.user.id } });
    expect(stored.balance).toBe(40);
    expect(await t.prisma.giftTransaction.count()).toBe(0);
  });

  it('[FR-GIFT-06] a second gift within 1 s is RATE_LIMITED', async () => {
    const alice = await viewer('alice');
    const first = next(alice.socket, 'balance:updated');
    alice.socket.emit('gift:send', { streamId, giftId: 'rose', clientId: 'g-1' });
    await first;
    const error = next(alice.socket, 'error');
    alice.socket.emit('gift:send', { streamId, giftId: 'rose', clientId: 'g-2' });
    expect(await error).toMatchObject({ code: 'RATE_LIMITED', clientId: 'g-2' });
  });

  it('[FR-MOD-03] a banned user cannot send gifts', async () => {
    const alice = await viewer('alice');
    await t.prisma.user.update({
      where: { id: alice.user.id },
      data: { bannedUntil: new Date(Date.now() + 60_000) },
    });
    const error = next(alice.socket, 'error');
    alice.socket.emit('gift:send', { streamId, giftId: 'rose', clientId: 'g-b' });
    expect(await error).toMatchObject({ code: 'BANNED', clientId: 'g-b' });
  });

  it('[NFR-SEC-01] an unknown gift id is a VALIDATION_ERROR', async () => {
    const alice = await viewer('alice');
    const error = next(alice.socket, 'error');
    alice.socket.emit('gift:send', { streamId, giftId: 'yacht' as 'rose', clientId: 'g-x' });
    expect(await error).toMatchObject({ code: 'VALIDATION_ERROR', clientId: 'g-x' });
  });

  it('[FR-GIFT-07] pushes the updated top 5 to the room after each gift', async () => {
    const alice = await viewer('alice');
    const bob = await viewer('bob');
    const board = next(bob.socket, 'leaderboard:updated');
    alice.socket.emit('gift:send', { streamId, giftId: 'cake', clientId: 'g-1' });
    expect(await board).toEqual({
      streamId,
      entries: [{ userId: alice.user.id, nickname: 'alice', total: 100 }],
    });
  });

  it('[FR-GIFT-07] REST leaderboard: top 5 by total, ties by nickname', async () => {
    const { token } = await login(t.app, 'zed');
    const names = ['carol', 'alice', 'bob', 'dave', 'erin', 'frank'];
    const totals = [300, 100, 100, 50, 40, 10];
    for (const [i, nickname] of names.entries()) {
      const user = await t.prisma.user.create({
        data: { nickname, nicknameKey: nickname, balance: 0 },
      });
      await t.prisma.giftTransaction.create({
        data: { streamId, fromUserId: user.id, giftId: 'rose', amount: totals[i]! },
      });
    }
    const res = await request(t.app.getHttpServer())
      .get(`/api/streams/${streamId}/leaderboard`)
      .set('Authorization', `Bearer ${token}`)
      .expect(200);
    expect(res.body.map((e: { nickname: string; total: number }) => [e.nickname, e.total])).toEqual(
      [
        ['carol', 300],
        ['alice', 100],
        ['bob', 100],
        ['dave', 50],
        ['erin', 40],
      ],
    );
  });

  it('[NFR-DATA-01][FR-GIFT-05] 10 concurrent 50-coin gifts on 100 coins: exactly 2 succeed', async () => {
    const { user } = await login(t.app, 'alice');
    await setBalance(user.id, 100);
    // Straight at the ledger: the rate limiter would otherwise hide the race.
    const ledger = t.app.get<GiftLedger>(GIFT_LEDGER);
    const results = await Promise.all(
      Array.from({ length: 10 }, (_, i) =>
        ledger.recordGift({
          fromUserId: user.id,
          streamId,
          giftId: 'star',
          amount: 50,
          clientId: `race-${i}`,
        }),
      ),
    );
    expect(results.filter((r) => r.ok)).toHaveLength(2);
    expect(results.filter((r) => !r.ok)).toHaveLength(8);
    const stored = await t.prisma.user.findUniqueOrThrow({ where: { id: user.id } });
    expect(stored.balance).toBe(0);
    expect(await t.prisma.giftTransaction.count({ where: { fromUserId: user.id } })).toBe(2);
  });

  it('[FR-GIFT-08] 5 concurrent copies of one clientId: one debit, every copy gets that gift', async () => {
    const { user } = await login(t.app, 'alice');
    const ledger = t.app.get<GiftLedger>(GIFT_LEDGER);
    const results = await Promise.all(
      Array.from({ length: 5 }, () =>
        ledger.recordGift({
          fromUserId: user.id,
          streamId,
          giftId: 'star',
          amount: 50,
          clientId: 'same',
        }),
      ),
    );
    const ids = new Set(results.map((r) => (r.ok ? r.transaction.id : 'failed')));
    expect(ids.size).toBe(1);
    expect(ids.has('failed')).toBe(false);
    expect(results.filter((r) => r.ok && !r.replayed)).toHaveLength(1);
    const stored = await t.prisma.user.findUniqueOrThrow({ where: { id: user.id } });
    expect(stored.balance).toBe(950);
    expect(await t.prisma.giftTransaction.count({ where: { fromUserId: user.id } })).toBe(1);
  });

  it('[FR-GIFT-08] a replayed gift:send answers only the sender, without a second debit', async () => {
    const alice = await viewer('alice');
    const bob = await viewer('bob');
    const firstBalance = next(alice.socket, 'balance:updated');
    const bobFirst = next(bob.socket, 'gift:sent');
    alice.socket.emit('gift:send', { streamId, giftId: 'star', clientId: 'g-1' });
    expect(await firstBalance).toEqual({ balance: 950 });
    await bobFirst;

    const bobHeard = next(bob.socket, 'gift:sent', 500).then(
      () => true,
      () => false,
    );
    const replayed = next(alice.socket, 'gift:sent');
    const replayBalance = next(alice.socket, 'balance:updated');
    // Within the 1 s rate limit on purpose: a replay must not be rate limited.
    alice.socket.emit('gift:send', { streamId, giftId: 'star', clientId: 'g-1' });
    expect(await replayed).toMatchObject({ clientId: 'g-1', amount: 50 });
    expect(await replayBalance).toEqual({ balance: 950 });
    expect(await bobHeard).toBe(false);
    expect(await t.prisma.giftTransaction.count()).toBe(1);
  });
});
