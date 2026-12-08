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

describe('Streams and chat', () => {
  let t: TestApp;
  let streamId: string;
  const sockets: ClientSocket[] = [];
  const http = () => request(t.app.getHttpServer());

  async function viewer(nickname: string) {
    const session = await login(t.app, nickname);
    const socket = connect(t.url, session.token);
    sockets.push(socket);
    await connected(socket);
    return { ...session, socket };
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

  it('[FR-STREAM-01] lists streams for signed-in users only', async () => {
    await http().get('/api/streams').expect(401);
    const { token } = await login(t.app, 'alice');
    const res = await http()
      .get('/api/streams')
      .set('Authorization', `Bearer ${token}`)
      .expect(200);
    expect(res.body).toEqual([
      { id: streamId, title: 'Test stream', streamerName: 'nova', isLive: true },
    ]);
  });

  it('[FR-CHAT-01] history returns the last 50 feed items, messages and gifts, oldest first', async () => {
    const { token, user } = await login(t.app, 'alice');
    const base = Date.parse('2026-12-01T10:00:00Z');
    await t.prisma.message.createMany({
      data: Array.from({ length: 54 }, (_, i) => ({
        streamId,
        userId: user.id,
        text: `m${i}`,
        createdAt: new Date(base + i * 1000),
        deletedAt: i === 53 ? new Date() : null,
      })),
    });
    await t.prisma.giftTransaction.create({
      data: {
        streamId,
        fromUserId: user.id,
        giftId: 'rose',
        amount: 10,
        createdAt: new Date(base + 60_000),
      },
    });
    const res = await http()
      .get(`/api/streams/${streamId}/chat`)
      .set('Authorization', `Bearer ${token}`)
      .expect(200);
    expect(res.body).toHaveLength(50);
    expect(res.body[0]).toMatchObject({ kind: 'message', text: 'm4', nickname: 'alice' });
    expect(res.body.at(-2)).toMatchObject({ kind: 'message', text: 'm52' });
    expect(res.body.at(-1)).toMatchObject({ kind: 'gift', giftId: 'rose', nickname: 'alice' });
  });

  it('[FR-CHAT-01] history of an unknown stream is NOT_FOUND', async () => {
    const { token } = await login(t.app, 'alice');
    const res = await http()
      .get('/api/streams/00000000-0000-4000-8000-000000000000/chat')
      .set('Authorization', `Bearer ${token}`)
      .expect(404);
    expect(res.body.code).toBe('NOT_FOUND');
  });

  it('[FR-AUTH-02] a socket without a valid token is rejected', async () => {
    const socket = connect(t.url, 'bad-token');
    sockets.push(socket);
    await expect(connected(socket)).rejects.toThrow('UNAUTHORIZED');
  });

  it('[FR-STREAM-03] viewer count is unique users and updates on join and leave', async () => {
    const alice = await viewer('alice');
    expect(await alice.socket.emitWithAck('stream:join', { streamId })).toEqual({
      ok: true,
      viewers: 1,
    });

    const aliceTab2 = connect(t.url, alice.token);
    sockets.push(aliceTab2);
    await connected(aliceTab2);
    expect(await aliceTab2.emitWithAck('stream:join', { streamId })).toEqual({
      ok: true,
      viewers: 1,
    });

    const bob = await viewer('bob');
    const countAfterBob = next(alice.socket, 'viewers:count');
    await bob.socket.emitWithAck('stream:join', { streamId });
    expect(await countAfterBob).toEqual({ streamId, count: 2 });

    const countAfterLeave = next(alice.socket, 'viewers:count');
    bob.socket.disconnect();
    expect(await countAfterLeave).toEqual({ streamId, count: 1 });
  });

  it('[FR-STREAM-03] joining an unknown stream fails in the ack', async () => {
    const alice = await viewer('alice');
    const ack = await alice.socket.emitWithAck('stream:join', {
      streamId: '00000000-0000-4000-8000-000000000000',
    });
    expect(ack).toMatchObject({ ok: false, error: { code: 'NOT_FOUND' } });
  });

  it('[FR-CHAT-02] a message reaches everyone in the stream with the sender clientId', async () => {
    const alice = await viewer('alice');
    const bob = await viewer('bob');
    await alice.socket.emitWithAck('stream:join', { streamId });
    await bob.socket.emitWithAck('stream:join', { streamId });

    const atBob = next(bob.socket, 'chat:message');
    const atAlice = next(alice.socket, 'chat:message');
    alice.socket.emit('chat:send', { streamId, text: '  hello bob  ', clientId: 'c-1' });

    expect(await atBob).toMatchObject({
      text: 'hello bob',
      nickname: 'alice',
      streamId,
      clientId: 'c-1',
    });
    expect(await atAlice).toMatchObject({ clientId: 'c-1' });
  });

  it('[FR-CHAT-03] an empty or over-long message is rejected with the clientId', async () => {
    const alice = await viewer('alice');
    await alice.socket.emitWithAck('stream:join', { streamId });

    const empty = next(alice.socket, 'error');
    alice.socket.emit('chat:send', { streamId, text: '   ', clientId: 'c-empty' });
    expect(await empty).toMatchObject({ code: 'VALIDATION_ERROR', clientId: 'c-empty' });

    const long = next(alice.socket, 'error');
    alice.socket.emit('chat:send', { streamId, text: 'x'.repeat(301), clientId: 'c-long' });
    expect(await long).toMatchObject({ code: 'VALIDATION_ERROR', clientId: 'c-long' });
  });

  it('[FR-CHAT-04] the 6th message within 10 s is RATE_LIMITED', async () => {
    const alice = await viewer('alice');
    await alice.socket.emitWithAck('stream:join', { streamId });
    for (let i = 1; i <= 5; i++) {
      const echo = next(alice.socket, 'chat:message');
      alice.socket.emit('chat:send', { streamId, text: `m${i}`, clientId: `c-${i}` });
      await echo;
    }
    const error = next(alice.socket, 'error');
    alice.socket.emit('chat:send', { streamId, text: 'm6', clientId: 'c-6' });
    expect(await error).toMatchObject({ code: 'RATE_LIMITED', clientId: 'c-6' });
  });

  it('[FR-MOD-03] a banned user cannot chat', async () => {
    const alice = await viewer('alice');
    await t.prisma.user.update({
      where: { id: alice.user.id },
      data: { bannedUntil: new Date(Date.now() + 60_000) },
    });
    await alice.socket.emitWithAck('stream:join', { streamId });
    const error = next(alice.socket, 'error');
    alice.socket.emit('chat:send', { streamId, text: 'hi', clientId: 'c-b' });
    expect(await error).toMatchObject({ code: 'BANNED', clientId: 'c-b' });
  });

  it('[FR-STREAM-04] an offline stream can be watched but not chatted in', async () => {
    const offline = await t.prisma.stream.create({
      data: { title: 'Offline', streamerName: 'nova', isLive: false },
    });
    const alice = await viewer('alice');
    expect(await alice.socket.emitWithAck('stream:join', { streamId: offline.id })).toMatchObject({
      ok: true,
    });
    const error = next(alice.socket, 'error');
    alice.socket.emit('chat:send', { streamId: offline.id, text: 'hi', clientId: 'c-o' });
    expect(await error).toMatchObject({ code: 'STREAM_OFFLINE', clientId: 'c-o' });
  });

  it('[FR-STREAM-03] a moderator watching a stream is not counted as a viewer', async () => {
    await createModerator(t.prisma);
    const mod = await moderatorLogin(t.app);
    const alice = await viewer('alice');
    await alice.socket.emitWithAck('stream:join', { streamId });
    const modSocket = connect(t.url, mod.token);
    sockets.push(modSocket);
    await connected(modSocket);
    expect(await modSocket.emitWithAck('stream:join', { streamId })).toEqual({
      ok: true,
      viewers: 1,
    });
  });

  it('a message to a stream the socket has not joined is FORBIDDEN', async () => {
    const alice = await viewer('alice');
    const error = next(alice.socket, 'error');
    alice.socket.emit('chat:send', { streamId, text: 'hi', clientId: 'c-x' });
    expect(await error).toMatchObject({ code: 'FORBIDDEN', clientId: 'c-x' });
  });
});
