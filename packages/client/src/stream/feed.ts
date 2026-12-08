import type { ChatItemDto } from '@encore/contracts';
import { shallowRef, type ShallowRef } from 'vue';

/** A feed line. Optimistic ones are `pending` until the server confirms them by `clientId`. */
export type ChatItem = ChatItemDto & { clientId?: string; pending?: boolean };

const MAX_ITEMS = 200;

/** Background tabs pause animation frames; a timer still flushes there, about once a second. */
const FLUSH_FALLBACK_MS = 250;

export const feedKey = (item: ChatItem): string => `${item.kind}:${item.id}`;

export function byTime(a: ChatItem, b: ChatItem): number {
  return a.createdAt.localeCompare(b.createdAt) || a.id.localeCompare(b.id);
}

/** Runs `flush` once before the next paint, or after a short timeout if no frame comes. */
export function nextFrame(flush: () => void): void {
  if (typeof requestAnimationFrame !== 'function') {
    queueMicrotask(flush);
    return;
  }
  let done = false;
  const run = (): void => {
    if (done) return;
    done = true;
    flush();
  };
  requestAnimationFrame(run);
  setTimeout(run, FLUSH_FALLBACK_MS);
}

/**
 * Feed items are immutable. Vue does not proxy a frozen object, so a feed of hundreds of
 * lines costs no reactive bookkeeping, and an unchanged line keeps its identity, which lets
 * the list skip it when it re-renders (ADR-006).
 */
const freeze = <T extends object>(value: T): Readonly<T> => Object.freeze(value);

/** Inserts into a list sorted by time. Live items are almost always newest: that is a push. */
function insertSorted(list: ChatItem[], item: ChatItem): boolean {
  const last = list.at(-1);
  if (!last || byTime(item, last) >= 0) {
    list.push(item);
    return true;
  }
  let low = 0;
  let high = list.length;
  while (low < high) {
    const mid = (low + high) >> 1;
    if (byTime(list[mid]!, item) <= 0) low = mid + 1;
    else high = mid;
  }
  list.splice(low, 0, item);
  return false;
}

export interface FeedOptions {
  /**
   * When to apply live items that arrived since the last flush. The default batches them
   * once per frame; tests pass `(flush) => flush()` to apply each one at once.
   */
  schedule?: (flush: () => void) => void;
}

/**
 * The chat timeline of one stream: messages and gifts together (FR-CHAT-01, FR-GIFT-02).
 *
 * Live items are merged by id, so a repeated event never duplicates; pending items stay last.
 * History replaces the confirmed items instead of being added to them: whatever happened
 * while the client was offline (a moderator deleting a message, say) is only visible in
 * the server's history, so stale local copies must go (FR-CHAT-06, FR-MOD-02).
 *
 * Batching (NFR-PERF-03, ADR-006): every WebSocket frame arrives as its own browser task,
 * so Vue would render the list once per message. Live items are queued instead and applied
 * together once per frame: one array, one render, however many messages arrived. Any other
 * change applies the queue first, so the order of events is kept.
 */
export function createFeed(options: FeedOptions = {}) {
  const schedule = options.schedule ?? nextFrame;
  const items: ShallowRef<readonly ChatItem[]> = shallowRef([]);

  let queue: ChatItem[] = [];
  let scheduled = false;

  /**
   * What arrived live while a history request was in flight. Those events may be newer
   * than the history snapshot, so they are applied on top of it.
   */
  let syncWindow: { confirmed: Set<string>; deleted: Set<string> } | null = null;

  function write(confirmed: readonly ChatItem[], pending: readonly ChatItem[]): void {
    items.value = freeze([...confirmed, ...pending].slice(-MAX_ITEMS));
  }

  /** Applies every queued live item in one write. */
  function flush(): void {
    scheduled = false;
    if (queue.length === 0) return;
    const batch = queue;
    queue = [];

    const confirmedNow = new Set(batch.flatMap((item) => (item.clientId ? [item.clientId] : [])));
    const pending = items.value.filter(
      (item) => item.pending && !(item.clientId && confirmedNow.has(item.clientId)),
    );
    const next = items.value.filter((item) => !item.pending);
    let index = new Map(next.map((item, i) => [feedKey(item), i]));

    for (const incoming of batch) {
      const item = freeze({ ...incoming, pending: false });
      const key = feedKey(item);
      syncWindow?.confirmed.add(key);
      const at = index.get(key);
      if (at !== undefined) {
        next[at] = item;
      } else if (insertSorted(next, item)) {
        index.set(key, next.length - 1);
      } else {
        index = new Map(next.map((it, i) => [feedKey(it), i]));
      }
    }
    write(next, pending);
  }

  /** Call right before (re)joining the stream; `replaceHistory` ends the window. */
  function beginSync(): void {
    flush();
    syncWindow = { confirmed: new Set(), deleted: new Set() };
  }

  /** The server's history becomes the timeline, plus whatever arrived live since `beginSync`. */
  function replaceHistory(history: ChatItem[]): void {
    flush();
    const since = syncWindow ?? { confirmed: new Set<string>(), deleted: new Set<string>() };
    syncWindow = null;
    const current = new Map(items.value.filter((i) => !i.pending).map((i) => [feedKey(i), i]));
    const next = new Map<string, ChatItem>();
    for (const item of history) {
      if (item.kind === 'message' && since.deleted.has(item.id)) continue;
      next.set(feedKey(item), freeze({ ...item, pending: false }));
    }
    for (const key of since.confirmed) {
      const live = current.get(key);
      if (live) next.set(key, live);
    }
    write(
      [...next.values()].sort(byTime),
      items.value.filter((item) => item.pending),
    );
  }

  function addPending(item: ChatItem): void {
    flush();
    items.value = freeze([...items.value, freeze({ ...item, pending: true })]);
  }

  function removePending(clientId: string): void {
    flush();
    items.value = freeze(
      items.value.filter((item) => !(item.pending && item.clientId === clientId)),
    );
  }

  /** A server item; it replaces the pending item with its clientId, if there is one. */
  function confirm(item: ChatItem): void {
    queue.push(item);
    if (!scheduled) {
      scheduled = true;
      schedule(flush);
    }
  }

  /** FR-MOD-02. */
  function removeMessage(id: string): void {
    flush();
    syncWindow?.deleted.add(id);
    syncWindow?.confirmed.delete(`message:${id}`);
    items.value = freeze(
      items.value.filter((item) => !(item.kind === 'message' && item.id === id)),
    );
  }

  return {
    items,
    beginSync,
    replaceHistory,
    addPending,
    confirm,
    removePending,
    removeMessage,
    /** Applies queued live items now. */
    flush,
  };
}

export type Feed = ReturnType<typeof createFeed>;
