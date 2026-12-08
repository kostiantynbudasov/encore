import type { GiftTransactionDto, TransactionsPage } from '@encore/contracts';
import { flushPromises, mount } from '@vue/test-utils';
import { createPinia, setActivePinia } from 'pinia';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import TransactionsView from './TransactionsView.vue';

const TOTAL = 10_000;

function row(i: number): GiftTransactionDto {
  return {
    id: `t${i}`,
    streamId: 's1',
    fromUserId: 'u1',
    nickname: `viewer_${i % 40}`,
    giftId: 'rose',
    amount: 10,
    createdAt: new Date(Date.UTC(2026, 11, 1) - i * 60_000).toISOString(),
  };
}

/** A fake API over 10,000 rows with real cursor semantics. */
function fakeApi() {
  const calls: URL[] = [];
  const fetch = vi.fn(async (input: string) => {
    const url = new URL(input, 'http://test');
    calls.push(url);
    if (url.pathname === '/api/streams') {
      return new Response(
        JSON.stringify([{ id: 's1', title: 'Synthwave', streamerName: 'n', isLive: true }]),
      );
    }
    const limit = Number(url.searchParams.get('limit'));
    const start = Number(url.searchParams.get('cursor') ?? 0);
    const end = Math.min(start + limit, TOTAL);
    const page: TransactionsPage = {
      items: Array.from({ length: end - start }, (_, k) => row(start + k)),
      nextCursor: end < TOTAL ? String(end) : null,
      ...(start === 0 ? { total: TOTAL } : {}),
    };
    return new Response(JSON.stringify(page));
  });
  return { fetch, calls };
}

/** jsdom has no layout: give elements a viewport-sized box so the virtualizer has room. */
function fakeLayout() {
  const proto = HTMLElement.prototype;
  const spies = [
    vi.spyOn(proto, 'offsetHeight', 'get').mockReturnValue(600),
    vi.spyOn(proto, 'offsetWidth', 'get').mockReturnValue(900),
    vi.spyOn(proto, 'clientHeight', 'get').mockReturnValue(600),
  ];
  return () => spies.forEach((s) => s.mockRestore());
}

describe('TransactionsView', () => {
  let restoreLayout: () => void;
  beforeEach(() => {
    setActivePinia(createPinia());
    restoreLayout = fakeLayout();
  });
  afterEach(() => restoreLayout());
  afterEach(() => {
    vi.unstubAllGlobals();
    vi.useRealTimers();
  });

  it('[FR-MOD-04][NFR-PERF-01] keeps fewer than 100 rows in the DOM out of 10,000', async () => {
    const api = fakeApi();
    vi.stubGlobal('fetch', api.fetch);
    const wrapper = mount(TransactionsView, { attachTo: document.body });
    await flushPromises();

    expect(wrapper.text()).toContain('10,000 transactions');
    expect(wrapper.get('[role="table"]').attributes('aria-rowcount')).toBe('10001');
    const rendered = wrapper.findAll('.scroller [role="row"]');
    expect(rendered.length).toBeGreaterThan(0);
    expect(rendered.length).toBeLessThan(100);
    expect(rendered[0]!.text()).toContain('Synthwave');
    wrapper.unmount();
  });

  it('[FR-MOD-04] loads the next page with the cursor when scrolled near the end', async () => {
    const api = fakeApi();
    vi.stubGlobal('fetch', api.fetch);
    const wrapper = mount(TransactionsView, { attachTo: document.body });
    await flushPromises();
    const pagesBefore = api.calls.filter((u) => u.pathname === '/api/transactions').length;

    const scroller = wrapper.get('[data-testid="feed-scroller"]').element as HTMLElement;
    scroller.scrollTop = 180 * 36;
    scroller.dispatchEvent(new Event('scroll'));
    await flushPromises();

    const pages = api.calls.filter((u) => u.pathname === '/api/transactions');
    expect(pages.length).toBe(pagesBefore + 1);
    expect(pages.at(-1)!.searchParams.get('cursor')).toBe('200');
    const rows = wrapper.findAll('.scroller [role="row"]');
    expect(rows.length).toBeLessThan(100);
    expect(rows.some((r) => r.attributes('aria-rowindex') === String(180 + 2))).toBe(true);
    wrapper.unmount();
  });

  it('[FR-MOD-04] filters by sender and stream after a short pause', async () => {
    vi.useFakeTimers();
    const api = fakeApi();
    vi.stubGlobal('fetch', api.fetch);
    const wrapper = mount(TransactionsView, { attachTo: document.body });
    await flushPromises();

    await wrapper.get('input').setValue('viewer_1');
    await wrapper.get('select').setValue('s1');
    vi.advanceTimersByTime(300);
    await flushPromises();

    const last = api.calls.filter((u) => u.pathname === '/api/transactions').at(-1)!;
    expect(last.searchParams.get('nickname')).toBe('viewer_1');
    expect(last.searchParams.get('streamId')).toBe('s1');
    expect(last.searchParams.get('cursor')).toBeNull();
    wrapper.unmount();
  });
});
