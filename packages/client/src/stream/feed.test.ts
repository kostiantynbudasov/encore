import type { ChatItemDto } from '@encore/contracts';
import { isReactive } from 'vue';
import { describe, expect, it } from 'vitest';
import { type ChatItem, createFeed } from './feed';

function msg(id: string, second: number, extra: Partial<ChatItem> = {}): ChatItemDto {
  return {
    kind: 'message',
    id,
    text: id,
    streamId: 's1',
    userId: 'u',
    nickname: 'bob',
    createdAt: `2026-12-01T10:00:${String(second).padStart(2, '0')}Z`,
    ...extra,
  } as ChatItemDto;
}

/** A feed whose frame the test triggers by hand, and a count of writes to `items`. */
function manualFeed() {
  const frames: Array<() => void> = [];
  const feed = createFeed({ schedule: (flush) => frames.push(flush) });
  let writes = 0;
  const original = Object.getOwnPropertyDescriptor(Object.getPrototypeOf(feed.items), 'value')!;
  Object.defineProperty(feed.items, 'value', {
    get: () => original.get!.call(feed.items),
    set: (v) => {
      writes++;
      original.set!.call(feed.items, v);
    },
  });
  const frame = () => frames.splice(0).forEach((flush) => flush());
  return { feed, frame, writes: () => writes, scheduled: () => frames.length };
}

const ids = (feed: ReturnType<typeof createFeed>) => feed.items.value.map((i) => i.id);

describe('createFeed batching', () => {
  it('[NFR-PERF-03] applies a burst of live items in one write per frame', () => {
    const { feed, frame, writes, scheduled } = manualFeed();
    for (let i = 0; i < 100; i++) feed.confirm(msg(`m${i}`, i % 60));
    expect(scheduled()).toBe(1);
    expect(feed.items.value).toHaveLength(0);
    frame();
    expect(writes()).toBe(1);
    expect(feed.items.value).toHaveLength(100);
  });

  it('[NFR-PERF-03] keeps time order and drops duplicates within and across batches', () => {
    const { feed, frame } = manualFeed();
    feed.confirm(msg('b', 2));
    feed.confirm(msg('a', 1)); // late arrival
    feed.confirm(msg('b', 2)); // repeat
    frame();
    feed.confirm(msg('c', 3));
    feed.confirm(msg('a', 1));
    frame();
    expect(ids(feed)).toEqual(['a', 'b', 'c']);
  });

  it('[FR-CHAT-02] a confirmation in the batch replaces its pending line', () => {
    const { feed, frame } = manualFeed();
    feed.addPending(msg('pending:c-1', 5, { clientId: 'c-1' }));
    feed.confirm(msg('m1', 5, { clientId: 'c-1' }));
    expect(feed.items.value).toMatchObject([{ pending: true }]);
    frame();
    expect(feed.items.value).toMatchObject([{ id: 'm1', pending: false }]);
  });

  it('[FR-MOD-02] a deletion applies the queued items first, so it cannot be undone by them', () => {
    const { feed } = manualFeed();
    feed.confirm(msg('rude', 1));
    feed.removeMessage('rude');
    expect(ids(feed)).toEqual([]);
  });

  it('[NFR-PERF-03] keeps at most 200 lines', () => {
    const { feed, frame } = manualFeed();
    for (let i = 0; i < 250; i++) feed.confirm(msg(`m${String(i).padStart(3, '0')}`, 0));
    frame();
    expect(feed.items.value).toHaveLength(200);
    expect(feed.items.value[0]!.id).toBe('m050');
  });

  it('[NFR-PERF-03] lines are frozen, not reactive, and unchanged lines keep their identity', () => {
    const { feed, frame } = manualFeed();
    feed.confirm(msg('a', 1));
    frame();
    const first = feed.items.value[0]!;
    feed.confirm(msg('b', 2));
    frame();
    expect(Object.isFrozen(first)).toBe(true);
    expect(isReactive(first)).toBe(false);
    expect(feed.items.value[0]).toBe(first);
  });
});
