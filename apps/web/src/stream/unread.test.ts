import type { ChatItem } from '@encore/client';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { ANNOUNCE_EVERY_MS, createUnreadCounter } from './unread';

function line(i: number, extra: Partial<ChatItem> = {}): ChatItem {
  return Object.freeze({
    kind: 'message',
    id: `m${i}`,
    text: `message ${i}`,
    createdAt: `2026-12-01T10:00:${String(i % 60).padStart(2, '0')}Z`,
    streamId: 's1',
    userId: 'other',
    nickname: 'bob',
    ...extra,
  }) as ChatItem;
}

const pendingLine = (clientId: string): ChatItem =>
  line(999, { id: `pending-${clientId}`, clientId, pending: true, userId: 'me' });

describe('createUnreadCounter', () => {
  beforeEach(() => {
    vi.useFakeTimers();
  });
  afterEach(() => {
    vi.useRealTimers();
  });

  it('[FR-CHAT-07] counts the lines that arrive after the user left the bottom', () => {
    const unread = createUnreadCounter();
    const seen = [line(1), line(2)];
    unread.seenAll(seen);
    unread.update([...seen, line(3)]);
    unread.update([...seen, line(3), line(4), line(5)]);
    expect(unread.count.value).toBe(3);
  });

  it('[FR-CHAT-07] counts each line once, however often the array is rewritten', () => {
    const unread = createUnreadCounter();
    unread.seenAll([line(1)]);
    unread.update([line(1), line(2)]);
    unread.update([line(1), line(2)]);
    // A deletion rewrites the array without adding anything.
    unread.update([line(2)]);
    expect(unread.count.value).toBe(1);
  });

  it('[FR-CHAT-07] skips own pending lines and their confirmations', () => {
    const unread = createUnreadCounter();
    // Sent at the bottom, still pending when the user scrolls up.
    unread.seenAll([line(1), pendingLine('c1')]);
    unread.update([line(1), pendingLine('c1'), pendingLine('c2')]);
    // Both confirmed by the server, with the clientId the client chose.
    unread.update([
      line(1),
      line(2, { clientId: 'c1', userId: 'me' }),
      line(3, { clientId: 'c2', userId: 'me' }),
      line(4),
    ]);
    // Only the other viewer's line counts.
    expect(unread.count.value).toBe(1);
  });

  it('[FR-CHAT-07] counts another viewer’s line, even one that carries a clientId', () => {
    const unread = createUnreadCounter();
    unread.seenAll([line(1)]);
    unread.update([line(1), line(2, { clientId: 'someone-else' })]);
    expect(unread.count.value).toBe(1);
  });

  it('[FR-CHAT-07] counts a line inserted before an own pending line', () => {
    const unread = createUnreadCounter();
    unread.seenAll([line(1), pendingLine('c1')]);
    // Pending lines stay last in the feed, so the newest line is not the last one.
    unread.update([line(1), line(2), pendingLine('c1')]);
    expect(unread.count.value).toBe(1);
  });

  it('[FR-CHAT-07][NFR-PERF-03] keeps counting when the feed is full and drops its oldest line', () => {
    const unread = createUnreadCounter();
    const full = Array.from({ length: 200 }, (_, i) => line(i));
    unread.seenAll(full);
    unread.update([...full.slice(1), line(200)]);
    unread.update([...full.slice(2), line(200), line(201)]);
    expect(unread.count.value).toBe(2);
  });

  it('[FR-CHAT-07] a deleted unread line no longer counts', () => {
    const unread = createUnreadCounter();
    unread.seenAll([line(1)]);
    unread.update([line(1), line(2), line(3), line(4)]);
    // A moderator deletes line 3.
    unread.update([line(1), line(2), line(4)]);
    expect(unread.count.value).toBe(2);
  });

  it('[FR-CHAT-07] deleting every unread line hides the count and its announcement', () => {
    const unread = createUnreadCounter();
    unread.seenAll([line(1)]);
    unread.update([line(1), line(2)]);
    expect(unread.announced.value).toBe(1);
    unread.update([line(1)]);
    expect(unread.count.value).toBe(0);
    expect(unread.announced.value).toBe(0);
    vi.advanceTimersByTime(ANNOUNCE_EVERY_MS);
    expect(unread.announced.value).toBe(0);
  });

  it('[FR-CHAT-07] an unread line that drops out of a full feed still counts', () => {
    const unread = createUnreadCounter();
    const full = Array.from({ length: 200 }, (_, i) => line(i));
    unread.seenAll(full);
    const arrived = Array.from({ length: 203 }, (_, i) => line(200 + i));
    unread.update([...full.slice(3), ...arrived.slice(0, 3)]);
    // 200 more lines push the first 3 unread ones out of the 200-line feed.
    unread.update(arrived.slice(3));
    expect(unread.count.value).toBe(203);
  });

  it('[FR-CHAT-07] seenAll resets the count to 0', () => {
    const unread = createUnreadCounter();
    unread.seenAll([line(1)]);
    unread.update([line(1), line(2)]);
    unread.seenAll([line(1), line(2)]);
    expect(unread.count.value).toBe(0);
    unread.update([line(1), line(2), line(3)]);
    expect(unread.count.value).toBe(1);
  });

  it('[FR-CHAT-08] announces at once, then at most once per 3 s, with the latest count', () => {
    expect(ANNOUNCE_EVERY_MS).toBe(3_000);
    const unread = createUnreadCounter();
    const base = [line(1)];
    unread.seenAll(base);
    unread.update([...base, line(2)]);
    expect(unread.announced.value).toBe(1);

    const more = [...base, line(2), line(3), line(4), line(5)];
    vi.advanceTimersByTime(1_000);
    unread.update(more.slice(0, 3));
    vi.advanceTimersByTime(1_000);
    unread.update(more);
    expect(unread.count.value).toBe(4);
    expect(unread.announced.value).toBe(1);

    vi.advanceTimersByTime(999);
    expect(unread.announced.value).toBe(1);
    vi.advanceTimersByTime(1);
    expect(unread.announced.value).toBe(4);

    // Quiet for over 3 s: the next line is announced at once again.
    vi.advanceTimersByTime(5_000);
    unread.update([...more, line(6)]);
    expect(unread.announced.value).toBe(5);
  });

  it('[FR-CHAT-08] stops announcing when the count is reset', () => {
    const unread = createUnreadCounter();
    unread.seenAll([line(1)]);
    unread.update([line(1), line(2)]);
    unread.update([line(1), line(2), line(3)]);
    expect(unread.announced.value).toBe(1);
    unread.seenAll([line(1), line(2), line(3)]);
    expect(unread.announced.value).toBe(0);
    vi.advanceTimersByTime(ANNOUNCE_EVERY_MS);
    expect(unread.announced.value).toBe(0);
  });

  it('[FR-CHAT-08] dispose cancels a pending announcement', () => {
    const unread = createUnreadCounter();
    unread.seenAll([line(1)]);
    unread.update([line(1), line(2)]);
    unread.update([line(1), line(2), line(3)]);
    unread.dispose();
    vi.advanceTimersByTime(ANNOUNCE_EVERY_MS);
    expect(unread.announced.value).toBe(1);
  });
});
