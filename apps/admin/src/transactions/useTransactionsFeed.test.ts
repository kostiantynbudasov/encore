import { flushPromises } from '@vue/test-utils';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { useTransactionsFeed } from './useTransactionsFeed';

describe('useTransactionsFeed', () => {
  afterEach(() => vi.unstubAllGlobals());

  it('[FR-MOD-04] ignores a slow answer to an old filter', async () => {
    const resolvers: Array<(r: Response) => void> = [];
    vi.stubGlobal(
      'fetch',
      vi.fn(() => new Promise<Response>((resolve) => resolvers.push(resolve))),
    );
    const feed = useTransactionsFeed();

    void feed.reset({ streamId: '', nickname: 'old' });
    void feed.reset({ streamId: '', nickname: 'new' });
    const page = (nickname: string) =>
      new Response(
        JSON.stringify({
          items: [
            {
              id: nickname,
              streamId: 's',
              fromUserId: 'u',
              nickname,
              giftId: 'rose',
              amount: 10,
              createdAt: '2026-12-01T00:00:00Z',
            },
          ],
          nextCursor: null,
          total: 1,
        }),
      );
    resolvers[1]!(page('new'));
    await flushPromises();
    resolvers[0]!(page('old'));
    await flushPromises();

    expect(feed.rows.value.map((r) => r.nickname)).toEqual(['new']);
    expect(feed.loading.value).toBe(false);
  });

  it('[FR-ERR-02] shows a readable error', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn(
        async () =>
          new Response(JSON.stringify({ code: 'FORBIDDEN', message: 'x', requestId: 'r' }), {
            status: 403,
          }),
      ),
    );
    const feed = useTransactionsFeed();
    await feed.reset({ streamId: '', nickname: '' });
    expect(feed.error.value).toEqual({ key: 'common.errors.FORBIDDEN' });
  });
});
