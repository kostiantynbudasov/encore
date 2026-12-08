import { clientCatalog, type ChatItem } from '@encore/client';
import { createAppI18n } from '@encore/i18n';
import { uiCatalog } from '@encore/ui';
import { config, flushPromises, mount, type VueWrapper } from '@vue/test-utils';
import { afterEach, describe, expect, it, onTestFinished, vi } from 'vitest';
import { webCatalog } from '../i18n';
import ChatPanel from './ChatPanel.vue';

type MessageLine = Extract<ChatItem, { kind: 'message' }>;

function msg(i: number): MessageLine {
  return {
    kind: 'message',
    id: `m${i}`,
    text: `message ${i}`,
    createdAt: '2026-12-01T10:00:00Z',
    streamId: 's1',
    userId: 'u',
    nickname: 'bob',
  };
}

/** jsdom has no layout, so the test sets scroll geometry by hand. */
function fakeScroll(
  el: HTMLElement,
  { scrollHeight, clientHeight }: { scrollHeight: number; clientHeight: number },
) {
  Object.defineProperty(el, 'scrollHeight', { configurable: true, value: scrollHeight });
  Object.defineProperty(el, 'clientHeight', { configurable: true, value: clientHeight });
}

function mountPanel(items: ChatItem[], blockedReason: string | null = null) {
  return mount(ChatPanel, { props: { items, status: 'ready', blockedReason } });
}

/** Mounts the panel with the user scrolled up, away from the newest line. */
async function scrolledUp(items: ChatItem[]) {
  const wrapper = mountPanel(items);
  const list = wrapper.get('[data-testid="chat-list"]');
  fakeScroll(list.element as HTMLElement, { scrollHeight: 1000, clientHeight: 300 });
  (list.element as HTMLElement).scrollTop = 100;
  await list.trigger('scroll');
  return wrapper;
}

/** Feeds lines one write at a time, the way the feed applies them (ADR-006). */
async function receive(wrapper: VueWrapper, ...writes: ChatItem[][]) {
  for (const items of writes) {
    await wrapper.setProps({ items });
    await flushPromises();
  }
}

const own = (clientId: string, pending: boolean, i: number): MessageLine => ({
  ...msg(i),
  id: pending ? `local-${clientId}` : `m${i}`,
  clientId,
  pending,
  userId: 'me',
  nickname: 'me',
});

describe('ChatPanel', () => {
  it('[FR-CHAT-05] follows new messages while the user is at the bottom', async () => {
    const wrapper = mountPanel([msg(1)]);
    const list = wrapper.get('[data-testid="chat-list"]').element as HTMLElement;
    fakeScroll(list, { scrollHeight: 1000, clientHeight: 300 });
    await wrapper.setProps({ items: [msg(1), msg(2)] });
    await flushPromises();
    expect(list.scrollTop).toBe(1000);
    expect(wrapper.find('.new-messages').exists()).toBe(false);
  });

  it('[FR-CHAT-05] pauses when scrolled up and offers a "New messages" button', async () => {
    const wrapper = mountPanel([msg(1)]);
    const list = wrapper.get('[data-testid="chat-list"]').element as HTMLElement;
    fakeScroll(list, { scrollHeight: 1000, clientHeight: 300 });
    list.scrollTop = 100;
    await wrapper.get('[data-testid="chat-list"]').trigger('scroll');

    await wrapper.setProps({ items: [msg(1), msg(2)] });
    await flushPromises();
    expect(list.scrollTop).toBe(100);

    const button = wrapper.get('.new-messages');
    await button.trigger('click');
    expect(list.scrollTop).toBe(1000);
    expect(wrapper.find('.new-messages').exists()).toBe(false);
  });

  it('[FR-CHAT-05][NFR-PERF-03] keeps following when the feed is full and its length stays the same', async () => {
    const full = Array.from({ length: 200 }, (_, i) => msg(100 + i));
    const wrapper = mountPanel(full);
    const list = wrapper.get('[data-testid="chat-list"]').element as HTMLElement;
    fakeScroll(list, { scrollHeight: 5000, clientHeight: 300 });
    // One new line in, the oldest out: still 200 lines.
    await wrapper.setProps({ items: [...full.slice(1), msg(300)] });
    await flushPromises();
    expect(list.scrollTop).toBe(5000);
  });

  it('[FR-CHAT-07] counts messages from another viewer on the button while scrolled up', async () => {
    const wrapper = await scrolledUp([msg(1)]);
    await receive(
      wrapper,
      [msg(1), msg(2)],
      [msg(1), msg(2), msg(3)],
      [msg(1), msg(2), msg(3), msg(4)],
    );
    expect(wrapper.get('.new-messages').text()).toBe('3 new messages ↓');
  });

  it('[FR-CHAT-07] does not count own pending messages or their confirmations', async () => {
    const wrapper = await scrolledUp([msg(1)]);
    await receive(
      wrapper,
      [msg(1), own('c1', true, 50)],
      // Another viewer's line goes before the own pending one, which stays last.
      [msg(1), msg(2), own('c1', true, 50)],
      [msg(1), msg(2), own('c1', false, 3)],
    );
    expect(wrapper.get('.new-messages').text()).toBe('1 new message ↓');
  });

  it('[FR-CHAT-07] lowers the count when a moderator deletes an unread message', async () => {
    const wrapper = await scrolledUp([msg(1)]);
    await receive(wrapper, [msg(1), msg(2), msg(3), msg(4)]);
    expect(wrapper.get('.new-messages').text()).toBe('3 new messages ↓');
    await receive(wrapper, [msg(1), msg(2), msg(4)]);
    expect(wrapper.get('.new-messages').text()).toBe('2 new messages ↓');
    await receive(wrapper, [msg(1)]);
    expect(wrapper.find('.new-messages').exists()).toBe(false);
  });

  it('[FR-CHAT-07] resets the count and hides the button on scrolling to the bottom', async () => {
    const wrapper = await scrolledUp([msg(1)]);
    await receive(wrapper, [msg(1), msg(2)], [msg(1), msg(2), msg(3)]);
    const list = wrapper.get('[data-testid="chat-list"]');
    (list.element as HTMLElement).scrollTop = 700;
    await list.trigger('scroll');
    expect(wrapper.find('.new-messages').exists()).toBe(false);

    (list.element as HTMLElement).scrollTop = 100;
    await list.trigger('scroll');
    await receive(wrapper, [msg(1), msg(2), msg(3), msg(4)]);
    expect(wrapper.get('.new-messages').text()).toBe('1 new message ↓');
  });

  it('[FR-CHAT-07] resets the count and hides the button when it is clicked', async () => {
    const wrapper = await scrolledUp([msg(1)]);
    await receive(wrapper, [msg(1), msg(2)], [msg(1), msg(2), msg(3)]);
    await wrapper.get('.new-messages').trigger('click');
    expect(wrapper.find('.new-messages').exists()).toBe(false);

    const list = wrapper.get('[data-testid="chat-list"]');
    (list.element as HTMLElement).scrollTop = 100;
    await list.trigger('scroll');
    await receive(wrapper, [msg(1), msg(2), msg(3), msg(4)]);
    expect(wrapper.get('.new-messages').text()).toBe('1 new message ↓');
  });

  it('[FR-CHAT-07][NFR-I18N-02] uses the Arabic plural form for 1, 2, 3 and 11', async () => {
    const i18n = createAppI18n([uiCatalog, clientCatalog, webCatalog]);
    await i18n.setLocale('ar');
    // In place of the English plugin from test-setup, not next to it.
    const english = config.global.plugins;
    config.global.plugins = [i18n.plugin];
    onTestFinished(async () => {
      config.global.plugins = english;
      await i18n.setLocale('en');
    });
    const num = (value: number) => new Intl.NumberFormat('ar').format(value);
    const lines = Array.from({ length: 12 }, (_, i) => msg(i + 1));
    const wrapper = await scrolledUp(lines.slice(0, 1));
    const label = () => wrapper.get('.new-messages').text();

    await receive(wrapper, lines.slice(0, 2));
    expect(label()).toBe('رسالة جديدة واحدة ↓');
    await receive(wrapper, lines.slice(0, 3));
    expect(label()).toBe('رسالتان جديدتان ↓');
    await receive(wrapper, lines.slice(0, 4));
    expect(label()).toBe(`${num(3)} رسائل جديدة ↓`);
    await receive(wrapper, lines.slice(0, 12));
    expect(label()).toBe(`${num(11)} رسالة جديدة ↓`);
    expect(wrapper.get('.new-messages').attributes('aria-label')).toBe('رسائل جديدة');
  });

  it('[FR-CHAT-08] keeps the button’s accessible name stable while the count changes', async () => {
    const wrapper = await scrolledUp([msg(1)]);
    await receive(wrapper, [msg(1), msg(2)]);
    const first = wrapper.get('.new-messages');
    expect(first.text()).toBe('1 new message ↓');
    expect(first.attributes('aria-label')).toBe('New messages');

    await receive(wrapper, [msg(1), msg(2), msg(3)], [msg(1), msg(2), msg(3), msg(4)]);
    const later = wrapper.get('.new-messages');
    expect(later.text()).toBe('3 new messages ↓');
    // A focused control whose name changes is re-read by some screen readers on every frame.
    expect(later.attributes('aria-label')).toBe('New messages');
  });

  describe('screen reader announcement', () => {
    afterEach(() => {
      vi.useRealTimers();
    });

    it('[FR-CHAT-08] announces the count politely, at most once per 3 s', async () => {
      vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout', 'Date'] });
      const wrapper = await scrolledUp([msg(1)]);
      const live = wrapper.get('[data-testid="chat-unread-status"]');
      expect(live.attributes('aria-live')).toBe('polite');
      expect(live.attributes('role')).toBe('status');
      expect(live.text()).toBe('');

      await receive(wrapper, [msg(1), msg(2)]);
      expect(live.text()).toBe('1 new message');

      vi.advanceTimersByTime(500);
      await receive(wrapper, [msg(1), msg(2), msg(3)], [msg(1), msg(2), msg(3), msg(4)]);
      // The button follows every message; the announcement waits.
      expect(wrapper.get('.new-messages').text()).toBe('3 new messages ↓');
      expect(live.text()).toBe('1 new message');

      vi.advanceTimersByTime(2_500);
      await flushPromises();
      expect(live.text()).toBe('3 new messages');

      await wrapper.get('.new-messages').trigger('click');
      expect(live.text()).toBe('');
    });
  });

  it('[FR-CHAT-03] blocks sending empty and over-long messages and shows the counter', async () => {
    const wrapper = mountPanel([]);
    const input = wrapper.get('#chat-input');
    const button = wrapper.get('button[type="submit"]');
    expect(button.attributes('disabled')).toBeDefined();
    await input.setValue('x'.repeat(301));
    expect(wrapper.get('#chat-counter').text()).toBe('-1');
    expect(button.attributes('disabled')).toBeDefined();
    await input.setValue('hello');
    expect(button.attributes('disabled')).toBeUndefined();
    await wrapper.get('form').trigger('submit');
    expect(wrapper.emitted('send')).toEqual([['hello']]);
    expect((input.element as HTMLInputElement).value).toBe('');
  });

  it('[FR-MOD-03][FR-CHAT-06] locks the input and explains why', () => {
    const wrapper = mountPanel([], 'You are banned from chat until 12:30.');
    expect(wrapper.get('#chat-input').attributes('disabled')).toBeDefined();
    expect(wrapper.text()).toContain('You are banned from chat until 12:30.');
  });
});
