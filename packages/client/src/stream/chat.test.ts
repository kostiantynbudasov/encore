import type { ChatItemDto } from '@encore/contracts';
import { flushPromises } from '@vue/test-utils';
import { describe, expect, it, vi } from 'vitest';
import { FakeSocket } from '../testing/fake-socket';
import { createChat, JOIN_TIMEOUT_MS } from './chat';
import { createFeed } from './feed';
import { createPendingActions } from './pending-actions';

function msg(id: string, text: string, second: number, streamId = 's1'): ChatItemDto {
  return {
    kind: 'message',
    id,
    text,
    streamId,
    userId: 'u-bob',
    nickname: 'bob',
    createdAt: `2026-12-01T10:00:0${second}Z`,
  };
}

async function setup(history: ChatItemDto[] = []) {
  const socket = new FakeSocket();
  socket.joinAck = { ok: true, viewers: 3 };
  const onError = vi.fn();
  const loadHistory = vi.fn(async () => [...history]);
  const feed = createFeed({ schedule: (flush) => flush() });
  const pending = createPendingActions({ socket: socket.typed, onError });
  let n = 0;
  const chat = createChat({
    socket: socket.typed,
    streamId: 's1',
    feed,
    pending,
    me: () => ({ id: 'u-alice', nickname: 'alice' }),
    loadHistory,
    onError,
    newId: () => `c-${++n}`,
  });
  pending.start();
  chat.start();
  await flushPromises();
  return { socket, chat, feed, onError, loadHistory, history };
}

const texts = (feed: ReturnType<typeof createFeed>) =>
  feed.items.value.map((item) => (item.kind === 'message' ? item.text : item.giftId));

describe('createChat', () => {
  it('[FR-CHAT-01] joins the stream first, then loads history with gifts', async () => {
    const gift: ChatItemDto = {
      kind: 'gift',
      id: 't1',
      streamId: 's1',
      fromUserId: 'u-bob',
      nickname: 'bob',
      giftId: 'rose',
      amount: 10,
      createdAt: '2026-12-01T10:00:02Z',
    };
    const { socket, chat, feed } = await setup([msg('m1', 'hi', 1), gift]);
    expect(socket.emitted[0]).toEqual(['stream:join', { streamId: 's1' }]);
    expect(texts(feed)).toEqual(['hi', 'rose']);
    expect(chat.viewers.value).toBe(3);
    expect(chat.status.value).toBe('ready');
  });

  it('[FR-CHAT-02] shows my message at once as pending, then confirms it by clientId', async () => {
    const { socket, chat, feed } = await setup();
    expect(chat.send('  hello  ')).toBeNull();
    expect(feed.items.value).toMatchObject([{ text: 'hello', pending: true, clientId: 'c-1' }]);
    expect(socket.emits('chat:send')).toEqual([{ streamId: 's1', text: 'hello', clientId: 'c-1' }]);

    socket.server('chat:message', { ...msg('m9', 'hello', 0), clientId: 'c-1' });
    expect(feed.items.value).toMatchObject([{ id: 'm9', pending: false }]);
  });

  it('[FR-CHAT-02] adds messages from others in this stream only', async () => {
    const { socket, feed } = await setup();
    socket.server('chat:message', msg('m1', 'yo', 0));
    socket.server('chat:message', msg('x', 'elsewhere', 1, 's2'));
    expect(texts(feed)).toEqual(['yo']);
  });

  it('[FR-CHAT-03] does not send an empty or over-long message', async () => {
    const { socket, chat, feed } = await setup();
    expect(chat.send('   ')).toEqual({
      key: 'common.validation.MESSAGE_EMPTY',
      params: { rule: 'MESSAGE_EMPTY' },
    });
    expect(chat.send('x'.repeat(301))).toEqual({
      key: 'common.validation.MESSAGE_TOO_LONG',
      params: { rule: 'MESSAGE_TOO_LONG', max: 300 },
    });
    expect(socket.emits('chat:send')).toHaveLength(0);
    expect(feed.items.value).toHaveLength(0);
  });

  it('[FR-CHAT-04] rolls back the pending message and reports the error', async () => {
    const { socket, chat, feed, onError } = await setup();
    chat.send('spam');
    const error = { code: 'RATE_LIMITED', message: 'Too fast', clientId: 'c-1' } as const;
    socket.server('error', error);
    expect(feed.items.value).toHaveLength(0);
    expect(onError).toHaveBeenCalledWith(error);
  });

  it('[FR-CHAT-06] drops unanswered messages on disconnect, then re-joins and merges history without duplicates', async () => {
    const { socket, chat, feed, loadHistory, history } = await setup([msg('m1', 'a', 1)]);
    socket.server('chat:message', msg('m2', 'b', 2));
    chat.send('lost?');
    socket.server('disconnect');
    expect(texts(feed)).toEqual(['a', 'b']);

    history.push(msg('m2', 'b', 2), msg('m3', 'c', 3));
    socket.server('connect');
    await flushPromises();
    expect(loadHistory).toHaveBeenCalledTimes(2);
    expect(socket.emits('stream:join')).toHaveLength(2);
    expect(feed.items.value.map((m) => m.id)).toEqual(['m1', 'm2', 'm3']);
  });

  it('[FR-CHAT-06][FR-MOD-02] a message deleted while offline is gone after the reconnect', async () => {
    const { socket, feed, history } = await setup([msg('m1', 'ok', 1), msg('m2', 'rude', 2)]);
    socket.server('disconnect');
    // A moderator deletes m2 meanwhile: the client never sees `chat:deleted`.
    history.splice(1, 1, msg('m3', 'later', 3));
    socket.server('connect');
    await flushPromises();
    expect(feed.items.value.map((m) => m.id)).toEqual(['m1', 'm3']);
  });

  it('[FR-CHAT-06] keeps live events that arrive while history loads, on top of the snapshot', async () => {
    const { socket, feed, loadHistory } = await setup([msg('m1', 'a', 1), msg('m2', 'b', 2)]);
    let release: (items: ChatItemDto[]) => void = () => {};
    loadHistory.mockImplementationOnce(() => new Promise((resolve) => (release = resolve)));

    socket.server('connect');
    await flushPromises();
    // The snapshot below was taken before these two live events.
    socket.server('chat:message', msg('m3', 'c', 3));
    socket.server('chat:deleted', { streamId: 's1', messageId: 'm1' });
    release([msg('m1', 'a', 1), msg('m2', 'b', 2)]);
    await flushPromises();
    expect(feed.items.value.map((m) => m.id)).toEqual(['m2', 'm3']);
  });

  it('[FR-CHAT-06] a join with no acknowledgement times out and offers a retry', async () => {
    const socket = new FakeSocket();
    socket.joinTimesOut = true;
    const feed = createFeed({ schedule: (flush) => flush() });
    const chat = createChat({
      socket: socket.typed,
      streamId: 's1',
      feed,
      pending: createPendingActions({ socket: socket.typed, onError: vi.fn() }),
      me: () => null,
      loadHistory: vi.fn(async () => []),
      onError: vi.fn(),
    });
    chat.start();
    await flushPromises();
    expect(socket.timeouts).toEqual([JOIN_TIMEOUT_MS]);
    expect(chat.status.value).toBe('error');

    socket.joinTimesOut = false;
    await chat.retry();
    expect(chat.status.value).toBe('ready');
  });

  it('[FR-STREAM-03] tracks the viewer count for this stream', async () => {
    const { socket, chat } = await setup();
    socket.server('viewers:count', { streamId: 's1', count: 7 });
    socket.server('viewers:count', { streamId: 's2', count: 99 });
    expect(chat.viewers.value).toBe(7);
  });

  it('[FR-MOD-02] removes a message a moderator deleted', async () => {
    const { socket, feed } = await setup([msg('m1', 'ok', 1), msg('m2', 'rude', 2)]);
    socket.server('chat:deleted', { streamId: 's1', messageId: 'm2' });
    socket.server('chat:deleted', { streamId: 's2', messageId: 'm1' });
    expect(feed.items.value.map((m) => m.id)).toEqual(['m1']);
  });

  it('[FR-STREAM-03] leaves the stream and stops listening', async () => {
    const { socket, chat, feed } = await setup();
    chat.stop();
    expect(socket.emits('stream:leave')).toEqual([{ streamId: 's1' }]);
    socket.server('chat:message', msg('m1', 'late', 0));
    expect(feed.items.value).toHaveLength(0);
  });
});
