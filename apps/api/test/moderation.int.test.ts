import type { GiftTransactionDto, TransactionsPage } from '@encore/contracts';
import request from 'supertest';
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import {
  type ClientSocket,
  connect,
  connected,
  createModerator,
  createStream,
  createTestApp,
  login,
  moderatorLogin,
  next,
  resetDatabase,
  type TestApp,
} from './helpers.js';

describe('Moderation', () => {
  let t: TestApp;
  let streamId: string;
  const sockets: ClientSocket[] = [];
  const http = () => request(t.app.getHttpServer());

  async function socketFor(token: string, join = true) {
    const socket = connect(t.url, token);
    sockets.push(socket);
    await connected(socket);
    if (join) await socket.emitWithAck('stream:join', { streamId });
    return socket;
  }

  beforeAll(async () => {
    t = await createTestApp();
  });
  afterAll(() => t.close());
  beforeEach(async () => {
    await resetDatabase(t.prisma);
    streamId = (await createStream(t.prisma)).id;
    await createModerator(t.prisma, 'mod');
  });
  afterEach(() => {
    sockets.splice(0).forEach((s) => s.disconnect());
  });

  it('[FR-MOD-02] a deleted message disappears for everyone and from history', async () => {
    const mod = await moderatorLogin(t.app);
    const alice = await login(t.app, 'alice');
    const modSocket = await socketFor(mod.token);
    const aliceSocket = await socketFor(alice.token);

    const posted = next(modSocket, 'chat:message');
    aliceSocket.emit('chat:send', { streamId, text: 'rude words', clientId: 'c-1' });
    const message = await posted;

    const deletedAtAlice = next(aliceSocket, 'chat:deleted');
    modSocket.emit('mod:delete', { messageId: message.id });
    expect(await deletedAtAlice).toEqual({ streamId, messageId: message.id });

    const history = await http()
      .get(`/api/streams/${streamId}/chat`)
      .set('Authorization', `Bearer ${alice.token}`)
      .expect(200);
    expect(history.body).toEqual([]);
  });

  it('[FR-MOD-03] a ban reaches every tab of the viewer and locks chat and gifts at once', async () => {
    const mod = await moderatorLogin(t.app);
    const alice = await login(t.app, 'alice');
    const modSocket = await socketFor(mod.token);
    const tab1 = await socketFor(alice.token);
    const tab2 = await socketFor(alice.token, false);

    const banned1 = next(tab1, 'user:banned');
    const banned2 = next(tab2, 'user:banned');
    const confirmed = next(modSocket, 'user:banned');
    modSocket.emit('mod:ban', { userId: alice.user.id, minutes: 5 });

    const event = await banned1;
    expect(event.userId).toBe(alice.user.id);
    const minutesLeft = (Date.parse(event.bannedUntil) - Date.now()) / 60_000;
    expect(minutesLeft).toBeGreaterThan(4.9);
    expect(minutesLeft).toBeLessThanOrEqual(5);
    expect(await banned2).toEqual(event);
    expect(await confirmed).toEqual(event);

    const chatError = next(tab1, 'error');
    tab1.emit('chat:send', { streamId, text: 'hi', clientId: 'c-1' });
    expect(await chatError).toMatchObject({ code: 'BANNED' });
    const giftError = next(tab1, 'error');
    tab1.emit('gift:send', { streamId, giftId: 'rose', clientId: 'g-1' });
    expect(await giftError).toMatchObject({ code: 'BANNED' });
  });

  it('[NFR-SEC-02] moderation events from a viewer socket are FORBIDDEN', async () => {
    const alice = await login(t.app, 'alice');
    const bob = await login(t.app, 'bob');
    const aliceSocket = await socketFor(alice.token);

    const error = next(aliceSocket, 'error');
    aliceSocket.emit('mod:ban', { userId: bob.user.id, minutes: 5 });
    expect(await error).toMatchObject({ code: 'FORBIDDEN' });

    const stored = await t.prisma.user.findUniqueOrThrow({ where: { id: bob.user.id } });
    expect(stored.bannedUntil).toBeNull();
  });

  it('[FR-MOD-03][NFR-SEC-01] rejects ban durations outside 1–1440 minutes', async () => {
    const mod = await moderatorLogin(t.app);
    const alice = await login(t.app, 'alice');
    const modSocket = await socketFor(mod.token);
    const error = next(modSocket, 'error');
    modSocket.emit('mod:ban', { userId: alice.user.id, minutes: 0 });
    expect(await error).toMatchObject({ code: 'VALIDATION_ERROR' });
  });

  describe('transaction feed', () => {
    async function seedTransactions(count: number) {
      const alice = await login(t.app, 'alice');
      const bob = await login(t.app, 'bob');
      const other = await createStream(t.prisma, 'Other stream');
      const base = Date.parse('2026-12-01T00:00:00Z');
      await t.prisma.giftTransaction.createMany({
        data: Array.from({ length: count }, (_, i) => ({
          streamId: i % 3 === 0 ? other.id : streamId,
          fromUserId: i % 2 === 0 ? alice.user.id : bob.user.id,
          giftId: 'rose',
          amount: 10,
          // Pairs share a timestamp, so the (createdAt, id) tie-break is exercised.
          createdAt: new Date(base + Math.floor(i / 2) * 1000),
        })),
      });
      return { otherStreamId: other.id };
    }

    async function page(token: string, query: Record<string, string | number>) {
      const res = await http()
        .get('/api/transactions')
        .query(query)
        .set('Authorization', `Bearer ${token}`)
        .expect(200);
      return res.body as TransactionsPage;
    }

    it('[NFR-SEC-02] is for moderators only', async () => {
      const alice = await login(t.app, 'alice');
      const res = await http()
        .get('/api/transactions')
        .set('Authorization', `Bearer ${alice.token}`)
        .expect(403);
      expect(res.body.code).toBe('FORBIDDEN');
    });

    it('[FR-MOD-04] pages through every row newest first, without gaps or duplicates', async () => {
      await seedTransactions(250);
      const mod = await moderatorLogin(t.app);
      const seen: GiftTransactionDto[] = [];
      let cursor: string | null = null;
      let first = true;
      do {
        const p: TransactionsPage = await page(mod.token, {
          limit: 100,
          ...(cursor ? { cursor } : {}),
        });
        if (first) expect(p.total).toBe(250);
        else expect(p.total).toBeUndefined();
        first = false;
        seen.push(...p.items);
        cursor = p.nextCursor;
      } while (cursor);

      expect(seen).toHaveLength(250);
      expect(new Set(seen.map((r) => r.id)).size).toBe(250);
      const times = seen.map((r) => Date.parse(r.createdAt));
      expect(times).toEqual([...times].sort((a, b) => b - a));
    });

    it('[FR-MOD-04] filters by stream and by sender nickname prefix', async () => {
      const { otherStreamId } = await seedTransactions(30);
      const mod = await moderatorLogin(t.app);
      const byStream = await page(mod.token, { streamId: otherStreamId, limit: 500 });
      expect(byStream.total).toBe(10);
      expect(byStream.items.every((r) => r.streamId === otherStreamId)).toBe(true);

      const byNick = await page(mod.token, { nickname: 'AL', limit: 500 });
      expect(byNick.total).toBe(15);
      expect(byNick.items.every((r) => r.nickname === 'alice')).toBe(true);
    });

    it('[NFR-SEC-01] rejects a malformed cursor and out-of-range limit', async () => {
      const mod = await moderatorLogin(t.app);
      for (const query of [{ cursor: 'garbage' }, { limit: 0 }, { limit: 501 }]) {
        const res = await http()
          .get('/api/transactions')
          .query(query)
          .set('Authorization', `Bearer ${mod.token}`)
          .expect(400);
        expect(res.body.code).toBe('VALIDATION_ERROR');
      }
    });
  });
});
