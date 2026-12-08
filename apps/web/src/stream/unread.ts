import { byTime, feedKey, type ChatItem } from '@encore/client';
import { readonly, ref } from 'vue';

/** FR-CHAT-08: a screen reader hears the count at most this often. */
export const ANNOUNCE_EVERY_MS = 3_000;

/**
 * How many feed lines arrived while the user was scrolled up (FR-CHAT-07, ADR-007).
 *
 * Every line from someone else counts, messages and gifts alike. Own lines do not: a
 * pending line, or its confirmation, which carries the `clientId` the pending line had.
 *
 * A counted line that a moderator deletes stops counting. A counted line that drops out
 * of the front of the full feed (200 lines) still counts: the user did miss it. The two
 * are told apart by time: the feed is sorted, so a line pushed out is older than the
 * oldest line left, while a deleted line is not.
 *
 * At the bottom, `seenAll` only keeps a reference to the array, so following a busy chat
 * costs nothing per frame. The keys are collected once, when the first line arrives
 * after the user scrolled up.
 *
 * The count changes with every line, but a screen reader hears it at most once per
 * `ANNOUNCE_EVERY_MS` (FR-CHAT-08). The first change is announced at once. Later changes
 * wait for the end of the interval, and then the latest count is announced.
 */
export function createUnreadCounter() {
  const count = ref(0);
  /** The count a screen reader should hear; 0 means nothing to announce. */
  const announced = ref(0);

  /** Everything on screen when the user left the bottom. Read lazily, see `update`. */
  let baseline: readonly ChatItem[] = [];
  /** Keys of the lines already accounted for, or null while only `baseline` is known. */
  let seen: Set<string> | null = null;
  /** The lines counted so far that are still on screen, by key. */
  let unread = new Map<string, ChatItem>();
  /** `clientId`s of own lines that were seen pending. */
  const own = new Set<string>();

  let lastAnnouncedAt = Number.NEGATIVE_INFINITY;
  let timer: ReturnType<typeof setTimeout> | undefined;

  function announce(): void {
    timer = undefined;
    lastAnnouncedAt = Date.now();
    announced.value = count.value;
  }

  function scheduleAnnouncement(): void {
    if (timer !== undefined) return;
    const wait = lastAnnouncedAt + ANNOUNCE_EVERY_MS - Date.now();
    if (wait <= 0) announce();
    else timer = setTimeout(announce, wait);
  }

  function cancelAnnouncement(): void {
    clearTimeout(timer);
    timer = undefined;
  }

  /** The user sees the newest line: nothing is unread. */
  function seenAll(items: readonly ChatItem[]): void {
    baseline = items;
    seen = null;
    unread = new Map();
    count.value = 0;
    announced.value = 0;
    cancelAnnouncement();
  }

  /** The feed changed while the user is scrolled up. */
  function update(items: readonly ChatItem[]): void {
    const known = seen ?? keysOf(baseline);
    const next = new Set<string>();
    const stillUnread = new Map<string, ChatItem>();
    let added = 0;
    let oldest: ChatItem | undefined;
    for (const item of items) {
      if (item.pending) {
        if (item.clientId) own.add(item.clientId);
        continue;
      }
      oldest ??= item;
      const key = feedKey(item);
      next.add(key);
      if (known.has(key)) {
        if (unread.has(key)) stillUnread.set(key, item);
        continue;
      }
      if (item.clientId && own.has(item.clientId)) {
        own.delete(item.clientId);
        continue;
      }
      added += 1;
      stillUnread.set(key, item);
    }
    let deleted = 0;
    for (const [key, item] of unread) {
      if (stillUnread.has(key)) continue;
      const pushedOut = oldest !== undefined && byTime(item, oldest) < 0;
      if (!pushedOut) deleted += 1;
    }
    // Only keys still on screen: a line that dropped out of the feed never comes back.
    seen = next;
    unread = stillUnread;
    if (added === deleted) return;
    count.value += added - deleted;
    if (count.value > 0) {
      scheduleAnnouncement();
    } else {
      cancelAnnouncement();
      announced.value = 0;
    }
  }

  function keysOf(items: readonly ChatItem[]): Set<string> {
    const keys = new Set<string>();
    for (const item of items) {
      if (item.pending) {
        if (item.clientId) own.add(item.clientId);
      } else {
        keys.add(feedKey(item));
      }
    }
    return keys;
  }

  return {
    count: readonly(count),
    announced: readonly(announced),
    seenAll,
    update,
    /** Stops a pending announcement, when the chat is unmounted. */
    dispose: cancelAnnouncement,
  };
}
