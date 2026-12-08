import { describe, expect, it } from 'vitest';
import {
  FakeClock,
  InMemoryMessages,
  InMemoryStreams,
  InMemoryUsers,
  makeStream,
  makeUser,
  StubRateLimiter,
} from '../testing/fakes.js';
import { postMessage } from './post-message.js';

function setup({ user = {}, stream = {} } = {}) {
  const clock = new FakeClock();
  const users = new InMemoryUsers([makeUser(user)]);
  const messages = new InMemoryMessages(users, clock);
  const rateLimiter = new StubRateLimiter();
  const streams = new InMemoryStreams([makeStream(stream)]);
  return { deps: { users, streams, messages, rateLimiter, clock }, messages, clock, rateLimiter };
}

const post = (deps: ReturnType<typeof setup>['deps'], text = 'hi', streamId = 's1') =>
  postMessage(deps, { userId: 'u-alice', streamId, text });

describe('postMessage', () => {
  it('[FR-CHAT-02] stores a trimmed message with the author nickname', async () => {
    const { deps, messages } = setup();
    expect(await post(deps, ' hello ')).toMatchObject({ text: 'hello', nickname: 'alice' });
    expect(messages.items).toHaveLength(1);
  });

  it('[FR-CHAT-04] rejects a message over the rate limit', async () => {
    const { deps, rateLimiter } = setup();
    rateLimiter.allow = false;
    await expect(post(deps)).rejects.toMatchObject({ code: 'RATE_LIMITED' });
  });

  it('[FR-MOD-03] rejects messages from a banned user until the ban expires', async () => {
    const { deps, clock } = setup({ user: { bannedUntil: new Date('2026-12-01T12:01:00Z') } });
    await expect(post(deps)).rejects.toMatchObject({ code: 'BANNED' });
    clock.advance(60_001);
    await expect(post(deps)).resolves.toBeDefined();
  });

  it('[FR-STREAM-04] rejects messages to an offline or unknown stream', async () => {
    const { deps } = setup({ stream: { isLive: false } });
    await expect(post(deps)).rejects.toMatchObject({ code: 'STREAM_OFFLINE' });
    await expect(post(deps, 'hi', 'nope')).rejects.toMatchObject({ code: 'NOT_FOUND' });
  });
});
