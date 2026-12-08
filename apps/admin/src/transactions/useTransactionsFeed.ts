import { apiGet, toUserMessage } from '@encore/client';
import type { GiftTransactionDto, TransactionsPage } from '@encore/contracts';
import type { UserMessage } from '@encore/i18n';
import { ref } from 'vue';

export const FEED_PAGE_SIZE = 200;

export interface FeedFilters {
  streamId: string;
  nickname: string;
}

/**
 * FR-MOD-04: cursor-paginated transaction feed. Pages are fetched as the user
 * scrolls; a new filter starts over and ignores answers to the old one.
 */
export function useTransactionsFeed() {
  const rows = ref<GiftTransactionDto[]>([]);
  const total = ref<number | null>(null);
  const nextCursor = ref<string | null>(null);
  const loading = ref(false);
  const error = ref<UserMessage | null>(null);
  let generation = 0;
  let filters: FeedFilters = { streamId: '', nickname: '' };

  function query(cursor: string | null): string {
    const params = new URLSearchParams({ limit: String(FEED_PAGE_SIZE) });
    if (filters.streamId) params.set('streamId', filters.streamId);
    if (filters.nickname.trim()) params.set('nickname', filters.nickname.trim());
    if (cursor) params.set('cursor', cursor);
    return `/transactions?${params}`;
  }

  async function fetchPage(cursor: string | null): Promise<void> {
    const mine = ++generation;
    loading.value = true;
    error.value = null;
    try {
      const page = await apiGet<TransactionsPage>(query(cursor));
      if (mine !== generation) return; // A newer filter won.
      rows.value = cursor ? [...rows.value, ...page.items] : page.items;
      if (page.total !== undefined) total.value = page.total;
      nextCursor.value = page.nextCursor;
    } catch (e) {
      if (mine !== generation) return;
      error.value = toUserMessage(e);
    } finally {
      if (mine === generation) loading.value = false;
    }
  }

  function reset(next: FeedFilters): Promise<void> {
    filters = { ...next };
    rows.value = [];
    total.value = null;
    nextCursor.value = null;
    return fetchPage(null);
  }

  function loadMore(): Promise<void> {
    if (loading.value || !nextCursor.value) return Promise.resolve();
    return fetchPage(nextCursor.value);
  }

  return { rows, total, nextCursor, loading, error, reset, loadMore };
}
