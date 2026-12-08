import { flushPromises, mount } from '@vue/test-utils';
import { describe, expect, it } from 'vitest';
import type { ChatItem } from '@encore/client';
import ChatPanel from './ChatPanel.vue';

function msg(i: number): ChatItem {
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
